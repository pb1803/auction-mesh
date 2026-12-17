# Squad optimizer

AuctionMesh includes an exact branch-and-bound solver written in modern C++.

Input: candidate ID, role, integer price and hypothetical performance score.
Constraints: maximum budget, maximum slots and minimum counts for four cricket roles.
Objective: maximize total performance, breaking score ties in favor of lower cost.

The solver explores include/exclude branches and prunes by:
- infeasible role deficits,
- the remaining budget,
- available slots,
- optimistic remaining-score bound.

For predictable interview demonstrations it accepts at most 24 candidates; this is deliberately not advertised as a scalable production optimizer. Source: `packages/engine/src/optimizer.cpp`. Unit tests cover feasible and infeasible squads.

Later: expose an authenticated API endpoint, capture performance scores in the database and benchmark against greedy heuristics.
