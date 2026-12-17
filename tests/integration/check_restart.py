#!/usr/bin/env python3
"""Assert persisted auction state after stopping and restarting the API process."""
import json
import time
import urllib.request
import urllib.error

with open("/tmp/auctionmesh-restart.json", encoding="utf-8") as f:
    saved = json.load(f)
req = urllib.request.Request(
    "http://127.0.0.1:8080/api/rooms/" + saved["roomCode"],
    headers={"Authorization": "Bearer " + saved["token"]})
for _ in range(40):
    try:
        with urllib.request.urlopen(req, timeout=4) as response:
            room=json.load(response)
        break
    except (OSError, urllib.error.HTTPError, ValueError):
        time.sleep(0.25)
else:
    raise AssertionError("Restarted API did not become available")
assert room["phase"] == "complete", room["phase"]
assert room["version"] == saved["version"]
assert len(room["teams"]) == 8
assert sum(p["sold"] for p in room["players"]) == 1
assert sum(p["auctioned"] for p in room["players"]) == 2
assert room["events"]
print("PERSISTENCE PASS: 8 franchises, sold players and event version survived process restart")
