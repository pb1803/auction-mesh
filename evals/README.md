# Evaluation methodology — DraftArena / AuctionMesh

This project evaluates **functional correctness first**. All athletes and performance scores are fictional. Measurements are from synthetic, bounded workloads, not real tournaments or a production SLA.

## 1. Exact squad optimizer vs exhaustive reference

- Source: \`evals/optimizer_evaluation.cpp\`; C++20, built by the normal CMake project.
- Reproduction:
  \`\`\`bash
  cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
  cmake --build build --parallel 2
  ctest --test-dir build --output-on-failure
  ./build/packages/engine/optimizer_evaluation > optimizer-100-cases.csv
  \`\`\`
- Deterministic PRNG: \`std::mt19937(20261223)\`. One hundred synthetic cases, 8–12 candidates each; candidate role rotates across four roles, integer prices 15–110, simulated score 1–99, budget 90–400, squad limit 4–6 and minimum one of each role.
- **Reference oracle:** a separate, straightforward exhaustive enumerator checks at most 2^12 = 4,096 candidate subsets. Compares exact feasibility, maximum score and lower-cost tie-breaker against the production branch-and-bound algorithm.
- **Greedy reference:** fills required role slots with lowest-cost candidates, then greedily takes remaining athletes by score/credit ratio. This is a deliberately simple baseline, *not* a claim that all heuristics are inferior.
- Outputs per-case CSV: feasibility, cost, simulated objective value, greedy baseline, nodes explored and measured solver execution time. CI uploads the raw CSV artifact under \`optimizer-100-case-results\`.
- Interpretation: a passing test means the two independent algorithms agree on these 100 small generated inputs; it does not prove performance or completeness for all possible 24-player inputs.

## 2. PostgreSQL-only vs Redis-coordinated API comparison

- Scripts: \`tests/load/benchmark.py\`, \`tests/load/compare.py\`.
- Workflow: \`.github/workflows/backend-benchmark.yml\`.
- Baseline: commit \`d465dcaaa2013dff05175c27cb33e5442ecede19\` built on the **same GitHub Actions Ubuntu runner** as the latest C++ server.
- Environment: disposable PostgreSQL 17 for each build, disposable Redis/Valkey-compatible server, HTTP on localhost. Run with \`workflow_dispatch\` or changes to the benchmark implementation.
- Workload **per build**: 240 authenticated room GETs with 12 workers after 15 warm-up requests; 30 sequential accepted bids; one pair of contested equal-price bids; settlement and budget assertions.
- Reported measurements: median, 95th-percentile, mean, maximum latency and wall-clock throughput. Raw JSON and a Markdown comparison are uploaded as \`auctionmesh-before-after-benchmarks\`.
- Limits: small repeated synthetic workload; one room, one CI VM; free provider cold starts and network performance are excluded. Variability across workflow runs matters. Sequential accepted-bid throughput must **not** be called concurrent bid throughput.

## 3. Integration, recovery and browser acceptance

- \`tests/integration/test_rooms.py\`: eight participants, authorization, competing bids, WebSocket distribution and durable event sequence.
- \`tests/integration/test_redis.py\`: two Redis-connected backend processes, a third Redis-outage process, presence, rate limits, idempotency keys, expiring lots, cache version protection and reconnection.
- \`tests/integration/check_restart.py\`: durable PostgreSQL-backed room and sale state survives server restart.
- \`tests/production_smoke.py\`: public HTTPS/WSS functional smoke on Vercel + Render + Neon + hosted Redis-compatible Key Value.
- \`apps/web/tests/ui-smoke.mjs\`: Chromium 1440px desktop + 390px viewport create/join/nominate/bid/close, analytics, results and theme toggle. CI captures actual screenshots.
- CI runs all applicable assertions; absence of a reported coverage percentage means no coverage tooling is configured, **not** 100% code coverage.

## Known evaluation limitations

Test data are fictional and not representative of a large commercial auction; host/owner recovery is not supported beyond the existing browser session. Real-device mobile Safari, screen-reader, load-soak, distributed hosted multi-instance, database connection-pool saturation, memory peak and adversarial security tests remain to be carried out. Neither Redis caching nor the optimizer should be described as AI/ML training.
