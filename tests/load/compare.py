#!/usr/bin/env python3
"""Print unmodified observed CI results; never imply improvement without evidence."""
import json
import sys
before=json.load(open(sys.argv[1],encoding="utf-8"))
after=json.load(open(sys.argv[2],encoding="utf-8"))
print("| Metric | Before: PostgreSQL-only | After: Redis enabled | Change |")
print("|---|---:|---:|---:|")
for category in ("snapshot_get_12_workers","accepted_bid_sequential"):
    for key in ("p50_ms","p95_ms","throughput_rps"):
        a,b=before[category][key],after[category][key]
        delta=(b-a)/a*100 if a else 0
        print(f"| {category} {key} | {a} | {b} | {delta:+.2f}% |")
assert all(x["settlement_budget_correct"] for x in (before,after))
assert all(x["contention"]=={"accepted":1,"rejected":1} for x in (before,after))
print("Correctness PASS on both builds. Differences are observations from one CI run, not a statistically validated speedup.")
