# Verified evaluation summary (23 December 2026)

All numbers below are obtained from the actual GitHub Actions job logs; synthetic workload, not real-world validation.

## Exact optimizer correctness
- **CI run:** [51303583492](https://github.com/pb1803/auction-mesh/actions/runs/51303583492)
- **Cases:** 100 deterministic generated candidate pools, 8–12 players each
- **Oracle:** independent exhaustive subset enumerator (up to 4096 subsets)
- **Solver matches oracle:** **100 / 100** (feasibility, score and minimum-cost tie-break)
- **Greedy feasible:** **65 / 100**; matched both exact score and cost on **11** cases
- **Seed:** 20261223
- **Observed mean solver execution time from one CI run:** 1.85014 µs/case; no claim of stable production performance
- **Raw result file:** \`optimizer-100-case-results\` artifact from the workflow

## Existing backend benchmark (two independent CI comparisons)

| Metric | Baseline run 1 | Redis run 1 | Baseline run 2 | Redis run 2 |
|---|---:|---:|---:|---:|
| Snapshot GET p50 ms | 50.184 | 41.450 | 41.832 | 43.446 |
| Snapshot GET p95 ms | 141.898 | 135.901 | 116.207 | 105.982 |
| Snapshot GET throughput req/s | 189.99 | 198.34 | 219.58 | 235.51 |
| Accepted bid p50 ms | 19.904 | 21.944 | 15.041 | 15.843 |
| Accepted bid p95 ms | 106.281 | 65.019 | 18.690 | 16.515 |
| Sequential accepted bid throughput req/s | 35.67 | 34.44 | 64.99 | 62.77 |

Measured in:
- [GitHub Actions benchmark 50597503493](https://github.com/pb1803/auction-mesh/actions/runs/50597503493)
- [GitHub Actions benchmark 50597896624](https://github.com/pb1803/auction-mesh/actions/runs/50597896624)

**Interpretation:** Snapshot throughput was higher in both observations; accepted-bid p50 was worse in both observations. These two tests do not establish a statistically significant production speedup. Workload is synthetic, single-room, local PostgreSQL, 240 GETs/12 workers and 30 sequential accepted bids. The contest and budget checks passed.

## Reproduction

\`\`\`bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel 2
ctest --test-dir build --output-on-failure
./build/packages/engine/optimizer_evaluation > optimizer-100-cases.csv
\`\`\`

Use the GitHub Actions "Before and after backend benchmark" workflow for the full comparison; see [README](README.md) for environment and configuration. Do not rerun the benchmark against a public free-tier production endpoint.

This file records observed values; methodology and limitations are in [evals/README.md](README.md).
