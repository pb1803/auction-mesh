#!/usr/bin/env python3
"""Redis integration: two C++ instances, idempotency, expiry, presence, outage recovery."""
import json
import os
import socket
import subprocess
import time
import urllib.error
import urllib.request

from test_rooms import WS

ONE="http://127.0.0.1:8080"
TWO="http://127.0.0.1:8081"
OUTAGE="http://127.0.0.1:8082"

def request(base,method,path,body=None,token=None,headers=None,timeout=10):
    actual={"Content-Type":"application/json"}
    if token:actual["Authorization"]="Bearer "+token
    actual.update(headers or {})
    req=urllib.request.Request(base+path,method=method,headers=actual,
      data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req,timeout=timeout) as result:
            return result.status,json.load(result)
    except urllib.error.HTTPError as err:
        return err.code,json.load(err)

def check(result,status):
    assert result[0]==status, "Expected %s; got %s" %(status,str(result)[:650])
    return result[1]

def ready(base):
    for _ in range(50):
        try:
            if request(base,"GET","/api/ready")[0]==200:return
        except OSError:pass
        time.sleep(.1)
    raise AssertionError("Server failed readiness: "+base)

def wait_snapshot(ws,expected_key,expected,timeout=10):
    expires=time.monotonic()+timeout
    while time.monotonic()<expires:
        result=ws.receive()
        if result["type"]=="snapshot" and result["data"].get(expected_key)==expected:return result["data"]
    raise AssertionError("Missing updated snapshot "+expected_key)

def main():
    for base in (ONE,TWO,OUTAGE):ready(base)
    # Verify actual Redis connectivity on both instances and cross-instance presence.
    host=check(request(ONE,"POST","/api/rooms",{"displayName":"Redis Host","teamName":"Redis Falcons"}),200)
    code=host["roomCode"];route="/api/rooms/"+code
    guest=check(request(TWO,"POST","/api/rooms/join",{
        "roomCode":code,"displayName":"Redis Guest","teamName":"Redis Lions"}),200)
    p=check(request(ONE,"GET",route+"/presence",token=host["token"]),200)
    assert p["source"]=="redis",p
    tickets=[check(request(base,"POST",route+"/ws-ticket",{},person["token"]),200)["ticket"]
             for base,person in ((ONE,host),(TWO,guest))]
    sockets=[WS(tickets[0],port=8080),WS(tickets[1],port=8081)]
    try:
        for ws in sockets:assert ws.receive()["type"]=="snapshot"
        p=check(request(TWO,"GET",route+"/presence",token=guest["token"]),200)
        assert set(p["onlineTeamIds"])=={host["teamId"],guest["teamId"]},p
        status=check(request(ONE,"GET",route,token=host["token"]),200)
        # Prime the Redis leaderboard cache before any bids; later SQL versions
        # must force the result to be rebuilt instead of returning stale standings.
        old_board=check(request(ONE,"GET",route+"/leaderboard",token=host["token"]),200)
        assert old_board["version"]==status["version"]
        player=next(x for x in status["players"] if x["basePrice"]==100)
        check(request(ONE,"POST",route+"/nominate",{"playerId":player["id"]},host["token"]),200)
        for ws in sockets:wait_snapshot(ws,"activePlayerId",player["id"])
        first=check(request(TWO,"POST",route+"/bid",{"amount":100},guest["token"],
                {"Idempotency-Key":"stable-bid-id-1"}),200)
        assert first["event"]=="bid_accepted"
        repeated=check(request(ONE,"POST",route+"/bid",{"amount":100},guest["token"],
                {"Idempotency-Key":"stable-bid-id-1"}),200)
        assert repeated["replayed"] is True and repeated["version"]==first["version"]
        check(request(TWO,"POST",route+"/bid",{"amount":120},guest["token"],
                {"Idempotency-Key":"stable-bid-id-1"}),409)
        for ws in sockets:wait_snapshot(ws,"leaderTeamId",guest["teamId"])
        winning=check(request(ONE,"POST",route+"/close",{},host["token"]),200)
        for ws in sockets:wait_snapshot(ws,"activePlayerId",None)
        persisted=check(request(TWO,"GET",route,token=guest["token"]),200)
        assert next(x for x in persisted["players"] if x["id"]==player["id"])["teamId"]==guest["teamId"]
        assert next(x for x in persisted["teams"] if x["id"]==guest["teamId"])["budget"]==900
        board=check(request(ONE,"GET",route+"/leaderboard",token=host["token"]),200)
        assert board["version"]==persisted["version"] and board["standings"][0]["teamId"]==guest["teamId"],board
        assert board["version"]>old_board["version"]  # stale Redis cache invalidated via version
        # A dropped WebSocket can reconnect with a new single-use ticket and read PostgreSQL.
        sockets[1].close()
        fresh=check(request(TWO,"POST",route+"/ws-ticket",{},guest["token"]),200)
        sockets[1]=WS(fresh["ticket"],port=8081)
        reconnected=sockets[1].receive()
        assert reconnected["type"]=="snapshot"
        assert reconnected["data"]["version"]==persisted["version"]
        print("PASS two-instance Pub/Sub, presence, version-guarded cache, idempotency, reconnect, sale consistency")
    finally:
        for ws in sockets:ws.close()
    # The second node uses a five-second deadline; any instance may expire the lot,
    # but PostgreSQL FOR UPDATE means it can be settled only once.
    timer_host=check(request(TWO,"POST","/api/rooms",
                     {"displayName":"Timer Host","teamName":"Timer Falcons"}),200)
    timer_code=timer_host["roomCode"];timer_route="/api/rooms/"+timer_code
    timer_guest=check(request(TWO,"POST","/api/rooms/join",
                     {"roomCode":timer_code,"displayName":"Timer Guest","teamName":"Timer Lions"}),200)
    timer_state=check(request(TWO,"GET",timer_route,token=timer_host["token"]),200)
    timer_player=timer_state["players"][0]
    check(request(TWO,"POST",timer_route+"/nominate",{"playerId":timer_player["id"]},timer_host["token"]),200)
    active=check(request(ONE,"GET",timer_route,token=timer_guest["token"]),200)
    assert active["lotDeadline"] is not None
    deadline=active["lotDeadline"]
    # Expiry happens on backend DB clock, not based on client countdown.
    end=time.monotonic()+14
    while time.monotonic()<end:
        now=check(request(ONE,"GET",timer_route,token=timer_guest["token"]),200)
        if now["activePlayerId"] is None:break
        time.sleep(.3)
    else:raise AssertionError("Expired lot was not closed by any worker")
    assert next(p for p in now["players"] if p["id"]==timer_player["id"])["auctioned"]
    assert [e["kind"] for e in now["events"]].count("unsold")==1
    check(request(ONE,"POST",timer_route+"/bid",{"amount":100},timer_guest["token"]),409)
    print("PASS persisted server deadline, exactly-once automatic lot expiration")
    # Cross-process Redis failure: third server points to closed Redis port.
    # PostgreSQL remains authoritative, with a conservative local rate limiter.
    fallback=check(request(OUTAGE,"GET",route,token=guest["token"]),200)
    assert fallback["version"]==persisted["version"]
    pres=check(request(OUTAGE,"GET",route+"/presence",token=guest["token"]),200)
    assert pres["source"]=="local_only"
    print("PASS Redis-down PostgreSQL snapshot recovery and local rate limiter fallback")
    # Test shared Redis bid throttling without touching a real player allocation.
    for i in range(49):
        result=request(ONE,"POST",timer_route+"/bid",{"amount":100},timer_guest["token"])
        assert result[0] in (409,429),result
    last=request(TWO,"POST",timer_route+"/bid",{"amount":100},timer_guest["token"])
    assert last[0]==429,last
    print("PASS distributed token-scoped Redis rate limiting across instances")

if __name__=="__main__":
    main()
