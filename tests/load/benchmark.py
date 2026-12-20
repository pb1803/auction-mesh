#!/usr/bin/env python3
"""Reproducible, local-only baseline and upgraded API latency/correctness benchmark.

This is NOT a hosted traffic generator. It creates isolated fictional test rooms,
sends bounded synthetic requests and checks financial invariants on the same runner.
"""
import argparse
import concurrent.futures
import json
import math
import os
import statistics
import time
import urllib.error
import urllib.request

def request(base,method,path,data=None,token=None):
    headers={"Content-Type":"application/json"}
    if token:headers["Authorization"]="Bearer "+token
    body=None if data is None else json.dumps(data).encode()
    operation=urllib.request.Request(base+path,data=body,headers=headers,method=method)
    started=time.perf_counter()
    try:
        with urllib.request.urlopen(operation,timeout=15) as response:
            status=response.status
            value=json.load(response)
    except urllib.error.HTTPError as exc:
        status=exc.code
        value=json.loads(exc.read())
    return status,value,(time.perf_counter()-started)*1000

def must(answer,status):
    assert answer[0]==status,f"HTTP {status} expected: {answer}"
    return answer[1]

def summarize(samples,wall):
    ordered=sorted(samples)
    count=len(samples)
    assert count>0
    return {
      "count":count,"p50_ms":round(statistics.median(ordered),3),
      "p95_ms":round(ordered[math.ceil(.95*count)-1],3),
      "mean_ms":round(statistics.mean(ordered),3),
      "max_ms":round(max(ordered),3),
      "throughput_rps":round(count/wall,2)
    }

def bench(base,label):
    for _ in range(100):
        try:
            if request(base,"GET","/api/ready")[0]==200:break
        except (OSError,ValueError):pass
        time.sleep(.2)
    else:raise AssertionError("Benchmark server not ready")
    host=must(request(base,"POST","/api/rooms",{"displayName":"Load Host","teamName":"Load Host Team"}),200)
    guest=must(request(base,"POST","/api/rooms/join",{
      "roomCode":host["roomCode"],"displayName":"Load Guest","teamName":"Load Guest Team"}),200)
    route="/api/rooms/"+host["roomCode"]
    token=host["token"]
    initial=must(request(base,"GET",route,token=token),200)
    first=next(p for p in initial["players"] if p["basePrice"]==100)
    must(request(base,"POST",route+"/nominate",{"playerId":first["id"]},token=token),200)

    # Sustained, authenticated cached/uncached snapshots on twelve threads.
    for _ in range(15):must(request(base,"GET",route,token=token),200)
    reads=[]
    begin=time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        tasks=[pool.submit(request,base,"GET",route,None,token) for _ in range(240)]
        for result in concurrent.futures.as_completed(tasks):
            status,body,latency=result.result()
            assert status==200 and body["roomCode"]==host["roomCode"]
            reads.append(latency)
    read_wall=time.perf_counter()-begin

    # Thirty *accepted* consecutive bids between different teams.
    bids=[]
    bidder_ids=[]
    begin=time.perf_counter()
    for i in range(30):
        bidder=guest if i%2==0 else host
        status,body,latency=request(base,"POST",route+"/bid",
              {"amount":100+10*i},bidder["token"])
        assert status==200 and body["event"]=="bid_accepted",(i,status,body)
        bids.append(latency);bidder_ids.append(bidder["teamId"])
    bid_wall=time.perf_counter()-begin
    must(request(base,"POST",route+"/close",{},token),200)
    settled=must(request(base,"GET",route,token=token),200)
    bought=next(p for p in settled["players"] if p["id"]==first["id"])
    assert bought["teamId"]==bidder_ids[-1] and bought["sold"]
    winner=next(t for t in settled["teams"] if t["id"]==bidder_ids[-1])
    assert winner["budget"]==1000-390,winner
    loser=next(t for t in settled["teams"] if t["id"]!=bidder_ids[-1])
    assert loser["budget"]==1000,loser

    # Contended same-price auction: exactly one accepted, one rejected.
    next_player=next(p for p in settled["players"] if not p["auctioned"])
    must(request(base,"POST",route+"/nominate",{"playerId":next_player["id"]},token),200)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        a=pool.submit(request,base,"POST",route+"/bid",
                 {"amount":next_player["basePrice"]},host["token"])
        b=pool.submit(request,base,"POST",route+"/bid",
                 {"amount":next_player["basePrice"]},guest["token"])
        attempts=[a.result(),b.result()]
    assert sorted(status for status,_,_ in attempts)==[200,409],attempts
    state=must(request(base,"GET",route,token=token),200)
    assert state["leadingBid"]==next_player["basePrice"]
    must(request(base,"POST",route+"/close",{},token),200)
    final=must(request(base,"GET",route,token=token),200)
    assert sum(p["sold"] for p in final["players"])==2
    return {
      "label":label,
      "environment":"GitHub Actions Ubuntu 24.04; local PostgreSQL; synthetic 2-team room",
      "snapshot_get_12_workers":summarize(reads,read_wall),
      "accepted_bid_sequential":summarize(bids,bid_wall),
      "accepted_bids":len(bids),
      "contention":{"accepted":1,"rejected":1},
      "settlement_budget_correct":True,
      "note":"Requests include HTTP and database time. Sequential bids are not concurrent throughput."
    }

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--base",default="http://127.0.0.1:8088")
    parser.add_argument("--label",required=True)
    parser.add_argument("--output",required=True)
    args=parser.parse_args()
    result=bench(args.base,args.label)
    with open(args.output,"w",encoding="utf-8") as f:json.dump(result,f,indent=2)
    print(json.dumps(result,indent=2),flush=True)

if __name__=="__main__":
    main()
