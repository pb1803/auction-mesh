# Squad optimization (C++20)

## Goal
DraftArena's native C++ branch-and-bound optimizer maximizes a **simulated total roster rating**, under remaining budget, maximum slots and minimum role counts across batter, bowler, all-rounder and wicketkeeper categories. It breaks equal-score ties by lower credit cost.

This is deterministic constrained combinatorial optimization, **not an AI/ML predictive model** and not based on real athletes.

## Implemented
- C++ solver: \`packages/engine/src/optimizer.cpp\`
- Input: \`Candidate { id, role, price, performance_score }\` and \`SquadConstraints\`
- Output: feasible flag, optimal simulated score, price, player IDs and nodes explored
- Exact branch-and-bound with budget, roster-capacity, role-deficit and optimistic score-bound pruning
- Guardrail: at most **24 candidates** per run. API returns a clear error instead of silently approximating larger searches.
- Authenticated, real API integration: \`GET /api/rooms/:code/recommendations\`; Next.js strategy panel displays results.

## Independent validation
The evaluator in [evals/optimizer_evaluation.cpp](../evals/optimizer_evaluation.cpp) generates 100 synthetic, deterministic pools (8–12 candidates; fixed random seed 20261223), compares the production exact solver with an independent exhaustive oracle and reports a simple greedy heuristic. The successful GitHub Actions evaluation confirmed **100/100** exact-vs-exhaustive matches; greedy was feasible in **65** cases and matched exact score and tie-breaking cost in **11**.

This is bounded synthetic validation, not an accuracy metric or proof for every 24-player pool. Review [evaluation methodology](../evals/README.md).

\`\`\`bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel 2
ctest --test-dir build --output-on-failure
./build/packages/engine/optimizer_evaluation > optimizer-100-cases.csv
\`\`\`

## Scope and trade-offs
Worst-case subset selection is exponential. This optimizer chooses **exactness for a small candidate pool** rather than misleadingly presenting a scalable solution for thousands of players. Upgrades might include better pruning, constraint preprocessing or documented approximations for large pools. Do not claim real-match win prediction.
