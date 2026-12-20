#!/usr/bin/env python3
"""Verify the actual public Vercel -> Render -> Neon flow with HTTPS and secure WebSockets.

Creates one isolated test room with fictional athletes. It does not use credentials
from CI secrets; bearer tokens stay in memory and are not printed.
"""
import base64
import json
import os
import socket
import ssl
import time
import urllib.error
import urllib.request

BASE=os.environ.get("AUCTIONMESH_PUBLIC_URL","https://auction-mesh.vercel.app").rstrip("/")
WS_HOST=os.environ.get("AUCTIONMESH_WS_HOST","auctionmesh-api-pb1803.onrender.com")
ORIGIN=BASE

def http(method,path,body=None,token=None,timeout=65,extra_headers=None):
    headers={"Content-Type":"application/json","Accept":"application/json"}
    if token:
        headers["Authorization"]="Bearer "+token
    headers.update(extra_headers or {})
    request=urllib.request.Request(
        BASE+path,
        data=json.dumps(body).encode() if body is not None else None,
        headers=headers,method=method)
    try:
        with urllib.request.urlopen(request,timeout=timeout) as response:
            return response.status,json.load(response)
    except urllib.error.HTTPError as failure:
        raw=failure.read().decode(errors="replace")
        try:
            payload=json.loads(raw)
        except ValueError:
            payload={"message":"Non-JSON error from public endpoint"}
        return failure.code,payload

def expect(status,payload,code):
    if status!=code:
        raise AssertionError("Expected HTTP "+str(code)+" but received "+str(status)+": "+str(payload))

def ready():
    errors=[]
    for attempt in range(4):
        try:
            status,payload=http("GET","/api/ready",timeout=65)
            if status==200 and payload.get("ok") is True:
                return
            errors.append("HTTP "+str(status))
        except (OSError,ValueError) as exc:
            errors.append(type(exc).__name__)
        time.sleep(min(15,(attempt+1)*4))
    raise AssertionError("Public API did not pass readiness: "+", ".join(errors))

class SecureSocket:
    def __init__(self,ticket):
        tcp=socket.create_connection((WS_HOST,443),timeout=25)
        self.sock=ssl.create_default_context().wrap_socket(tcp,server_hostname=WS_HOST)
        self.sock.settimeout(25)
        key=base64.b64encode(os.urandom(16)).decode()
        headers="\r\n".join([
          "GET /ws?ticket="+ticket+" HTTP/1.1",
          "Host: "+WS_HOST,
          "Upgrade: websocket",
          "Connection: Upgrade",
          "Sec-WebSocket-Key: "+key,
          "Sec-WebSocket-Version: 13",
          "Origin: "+ORIGIN,"",""
        ])
        self.sock.sendall(headers.encode())
        buffer=bytearray()
        while b"\r\n\r\n" not in buffer:
            chunk=self.sock.recv(4096)
            if not chunk:
                raise AssertionError("WebSocket handshake disconnected")
            buffer.extend(chunk)
        response,fragment=bytes(buffer).split(b"\r\n\r\n",1)
        if b"101" not in response.split(b"\r\n")[0]:
            raise AssertionError("Secure WebSocket upgrade rejected: "+response.split(b"\r\n")[0].decode(errors="replace"))
        self.buffer=bytearray(fragment)

    def take(self,n):
        while len(self.buffer)<n:
            chunk=self.sock.recv(65536)
            if not chunk:
                raise AssertionError("WebSocket connection closed unexpectedly")
            self.buffer.extend(chunk)
        data=bytes(self.buffer[:n])
        del self.buffer[:n]
        return data

    def receive(self):
        while True:
            a,b=self.take(2)
            opcode=a&0xF
            length=b&0x7F
            if length==126:
                length=int.from_bytes(self.take(2),"big")
            elif length==127:
                length=int.from_bytes(self.take(8),"big")
            payload=self.take(length)
            if opcode==8:
                raise AssertionError("Server closed secure WebSocket")
            if opcode==1:
                message=json.loads(payload)
                if message.get("type")=="snapshot":
                    return message["data"]

    def close(self):
        try:self.sock.close()
        except OSError:pass

def main():
    ready()
    print("PASS: Vercel -> Render -> Neon readiness (HTTPS)")
    s,host=http("POST","/api/rooms",{
       "displayName":"Production Smoke Host",
       "teamName":"Smoke Comets"
    })
    expect(s,host,200)
    code=host["roomCode"]
    route="/api/rooms/"+code
    s,guest=http("POST","/api/rooms/join",{
       "roomCode":code,
       "displayName":"Production Smoke Guest",
       "teamName":"Smoke Meteors"
    })
    expect(s,guest,200)
    s,room=http("GET",route,token=host["token"])
    expect(s,room,200)
    assert len(room["players"])==12
    assert len(room["teams"])==2
    assert room["me"]["isHost"] is True
    assert room.get("lotDeadline") is None
    selected=room["players"][0]

    s,denied=http("POST",route+"/nominate",{"playerId":selected["id"]},guest["token"])
    expect(s,denied,403)
    tickets=[]
    for participant in (host,guest):
        s,result=http("POST",route+"/ws-ticket",{},participant["token"])
        expect(s,result,200)
        tickets.append(result["ticket"])
    sockets=[SecureSocket(ticket) for ticket in tickets]
    try:
        for client in sockets:
            initial=client.receive()
            assert initial["roomCode"]==code
        s,presence=http("GET",route+"/presence",token=host["token"])
        expect(s,presence,200)
        assert presence["source"]=="redis",presence
        assert set(presence["onlineTeamIds"])=={host["teamId"],guest["teamId"]},presence
        s,nomination=http("POST",route+"/nominate",{"playerId":selected["id"]},host["token"])
        expect(s,nomination,200)
        for client in sockets:
            update=client.receive()
            assert update["activePlayerId"]==selected["id"]
            assert update.get("lotDeadline"),"Missing persisted auction deadline"
        request_key="production-smoke-bid-1"
        s,accepted=http("POST",route+"/bid",{"amount":selected["basePrice"]},guest["token"],
                        extra_headers={"Idempotency-Key":request_key})
        expect(s,accepted,200)
        s,replay=http("POST",route+"/bid",{"amount":selected["basePrice"]},guest["token"],
                      extra_headers={"Idempotency-Key":request_key})
        expect(s,replay,200)
        assert replay.get("replayed") is True and replay["version"]==accepted["version"]
        for client in sockets:
            update=client.receive()
            assert update["leaderTeamId"]==guest["teamId"]
        s,settled=http("POST",route+"/close",{},host["token"])
        expect(s,settled,200)
        for client in sockets:
            update=client.receive()
            assert update["activePlayerId"] is None
    finally:
        for client in sockets:
            client.close()
    s,final=http("GET",route,token=host["token"])
    expect(s,final,200)
    bought=[p for p in final["players"] if p["id"]==selected["id"]]
    assert bought and bought[0]["sold"] and bought[0]["teamId"]==guest["teamId"]
    assert final["leaderTeamId"] is None
    assert next(t for t in final["teams"] if t["id"]==guest["teamId"])["budget"]==1000-selected["basePrice"]
    s,events=http("GET",route+"/events?after=0",token=guest["token"])
    expect(s,events,200)
    seqs=[e["sequence"] for e in events]
    assert seqs==sorted(seqs) and len(set(seqs))==len(seqs)
    s,strategy=http("GET",route+"/recommendations",token=guest["token"])
    expect(s,strategy,200)
    assert "feasible" in strategy
    s,board=http("GET",route+"/leaderboard",token=guest["token"])
    expect(s,board,200)
    assert board["version"]==final["version"]
    assert board["standings"][0]["teamId"]==guest["teamId"]
    print("PASS: hosted Redis presence, SQL deadline, idempotent bids, WSS fanout, sale and cached leaderboard")
    print("Production smoke completed. Test data is isolated in its own room.")

if __name__=="__main__":
    main()
