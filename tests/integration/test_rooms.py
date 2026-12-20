#!/usr/bin/env python3
"""Integration: authenticated HTTP, concurrent bids, persistent state and WebSocket fanout."""
import base64
import concurrent.futures
import json
import os
import socket
import time
import urllib.error
import urllib.request

BASE = os.getenv("TEST_API_ORIGIN", "http://127.0.0.1:8080")

def call(method, path, body=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            return response.status, json.loads(response.read())
    except urllib.error.HTTPError as exc:
        return exc.code, json.loads(exc.read())

class WS:
    def __init__(self, ticket, port=8080):
        self.sock = socket.create_connection(("127.0.0.1", port), timeout=5)
        self.sock.settimeout(6)
        key = base64.b64encode(os.urandom(16)).decode()
        handshake = "\r\n".join([
            "GET /ws?ticket=" + ticket + " HTTP/1.1",
            "Host: 127.0.0.1:" + str(port),
            "Connection: Upgrade",
            "Upgrade: websocket",
            "Sec-WebSocket-Version: 13",
            "Sec-WebSocket-Key: " + key,
            "Origin: http://localhost:3000",
            "", ""
        ])
        self.sock.sendall(handshake.encode())
        received = bytearray()
        while b"\r\n\r\n" not in received:
            received.extend(self.sock.recv(4096))
        head, frame = bytes(received).split(b"\r\n\r\n", 1)
        assert b"101" in head.split(b"\r\n")[0], head.decode(errors="replace")
        self.buffer = bytearray(frame)

    def take(self, n):
        while len(self.buffer) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise AssertionError("Socket closed before complete frame")
            self.buffer.extend(chunk)
        data = bytes(self.buffer[:n])
        del self.buffer[:n]
        return data

    def receive(self):
        while True:
            first, second = self.take(2)
            opcode = first & 15
            length = second & 127
            if length == 126:
                length = int.from_bytes(self.take(2), "big")
            elif length == 127:
                length = int.from_bytes(self.take(8), "big")
            if second & 0x80:
                mask = self.take(4)
                payload = bytes(b ^ mask[i % 4] for i, b in enumerate(self.take(length)))
            else:
                payload = self.take(length)
            if opcode == 1:
                return json.loads(payload.decode())
            if opcode == 8:
                raise AssertionError("WebSocket closed unexpectedly")

    def close(self):
        self.sock.close()

def assert_status(result, code):
    assert result[0] == code, f"Expected HTTP {code}, got {result!r}"

def main():
    for _ in range(50):
        try:
            if call("GET", "/api/health")[1]["ok"]:
                break
        except (OSError, ValueError):
            pass
        time.sleep(.2)
    else:
        raise AssertionError("API did not become ready")

    status, host = call("POST", "/api/rooms", {"displayName": "Host One", "teamName": "Falcons"})
    assert_status((status, host), 200)
    code = host["roomCode"]
    host_token = host["token"]
    assert len(code) == 8 and len(host_token) == 64

    status, guest = call("POST", "/api/rooms/join", {
        "roomCode": code, "displayName": "Guest Two", "teamName": "Titans"
    })
    assert_status((status, guest), 200)
    guest_token = guest["token"]
    route = "/api/rooms/" + code
    assert_status(call("GET", route), 401)
    assert_status(call("GET", route, token="abc"), 401)
    assert_status(call("POST", route + "/nominate", {"playerId": "unknown"}, guest_token), 403)

    state = call("GET", route, token=host_token)[1]
    assert state["me"]["isHost"] is True
    assert len(state["teams"]) == 2 and len(state["players"]) == 12
    first_player = next(p for p in state["players"] if p["basePrice"] == 100)
    assert_status(call("GET", route + "/recommendations"), 401)
    status, proposal = call("GET", route + "/recommendations", token=host_token)
    assert_status((status, proposal), 200)
    assert proposal["feasible"], proposal
    assert proposal["totalCost"] <= 1000 and proposal["totalScore"] > 0
    assert len(proposal["selected"]) >= 10


    tickets = []
    for token in (host_token, guest_token):
        status, response = call("POST", route + "/ws-ticket", {}, token)
        assert_status((status, response), 200)
        tickets.append(response["ticket"])
    ws_host, ws_guest = WS(tickets[0]), WS(tickets[1])
    try:
        for ws in (ws_host, ws_guest):
            initial = ws.receive()
            assert initial["type"] == "snapshot"
            assert initial["data"]["roomCode"] == code

        all_tokens = [host_token, guest_token]
        all_teams = [host["teamId"], guest["teamId"]]
        for index in range(2, 8):
            join_status, member = call("POST", "/api/rooms/join", {
                "roomCode": code, "displayName": f"Member {index}",
                "teamName": f"Franchise {index}"
            })
            assert_status((join_status, member), 200)
            all_tokens.append(member["token"])
            all_teams.append(member["teamId"])
            for ws in (ws_host, ws_guest):
                joined = ws.receive()
                assert joined["type"] == "snapshot"
                assert len(joined["data"]["teams"]) == index + 1
        assert len(call("GET", route, token=host_token)[1]["teams"]) == 8
        assert_status(call("POST", "/api/rooms/join", {
            "roomCode": code, "displayName": "Ninth Person", "teamName": "Ninth Team"
        }), 409)
        assert_status(call("POST", route + "/nominate",
                           {"playerId": first_player["id"]}, host_token), 200)
        for ws in (ws_host, ws_guest):
            assert ws.receive()["data"]["activePlayerId"] == first_player["id"]
        # Eight parallel bids of the same amount: exactly one committed winner.
        def bid(token):
            return call("POST", route + "/bid", {"amount": 100, "teamId": "forged"}, token)
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            futures = [pool.submit(bid, token) for token in all_tokens]
            results = [f.result() for f in futures]
        assert sorted(r[0] for r in results) == [200]+[409]*7, results
        winning_index = next(i for i, r in enumerate(results) if r[0] == 200)
        winning_team = all_teams[winning_index]

        # Each successful bid produces one ordered snapshot notification.
        for ws in (ws_host, ws_guest):
            updated = ws.receive()
            assert updated["type"] == "snapshot"
            assert updated["data"]["leaderTeamId"] == winning_team

        assert_status(call("POST", route + "/close", {}, guest_token), 403)
        assert_status(call("POST", route + "/close", {}, host_token), 200)
        for ws in (ws_host, ws_guest):
            assert ws.receive()["data"]["activePlayerId"] is None
        after = call("GET", route, token=guest_token)[1]
        assert after["phase"] == "bidding"
        assert next(p for p in after["players"] if p["id"] == first_player["id"])["teamId"] == winning_team
        assert next(t for t in after["teams"] if t["id"] == winning_team)["budget"] == 900
        assert_status(call("POST", route + "/nominate", {"playerId": first_player["id"]},host_token), 409)
        assert_status(call("POST", "/api/rooms/join",
                           {"roomCode":code,"displayName":"Late Guest","teamName":"Late"},),409)
    finally:
        ws_host.close()
        ws_guest.close()

    state = call("GET", route, token=host_token)[1]
    another = next(p for p in state["players"] if not p["auctioned"])
    assert_status(call("POST", route + "/nominate", {"playerId": another["id"]}, host_token), 200)
    assert_status(call("POST", route + "/close", {}, host_token), 200)
    assert_status(call("POST", route + "/nominate", {"playerId": another["id"]}, host_token), 409)
    assert_status(call("POST", route + "/finish", {}, guest_token), 403)
    assert_status(call("POST", route + "/finish", {}, host_token), 200)

    finished = call("GET", route, token=host_token)[1]
    assert finished["phase"] == "complete"
    events = call("GET", route + "/events?after=0", token=host_token)[1]
    seq = [e["sequence"] for e in events]
    assert seq == list(range(1, len(seq) + 1)), seq
    assert finished["version"] == len(seq)
    with open("/tmp/auctionmesh-restart.json", "w", encoding="utf-8") as recorded:
        json.dump({"roomCode": code, "token": host_token, "version": finished["version"]}, recorded)
    print("Integration PASS: 8 clients, host authorization, atomic bids, WS fanout, event replay and durable rows")

if __name__ == "__main__":
    main()
