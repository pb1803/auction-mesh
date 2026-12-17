# AuctionMesh — development status (2026-12-17)

## Verified working
- [x] C++20 auction engine, validator and exact branch-and-bound optimizer unit tests.
- [x] Native Drogon room API, one-use WebSocket tickets, guest/host membership.
- [x] PostgreSQL transactions on Neon, persistent budgets, sold players and event versions.
- [x] Eight-way simultaneous-bid integration test: exactly one accepted bidder.
- [x] Live WebSocket fanout test for teams joining, nominations, bids and settlement.
- [x] Process-restart test verifies persistent room, roster and event state.
- [x] Render Free Docker deployment marked live (service auctionmesh-api-pb1803).
- [x] Vercel production frontend ready at https://auction-mesh.vercel.app.
- [x] Vercel /api/health and /api/ready both returned HTTP 200, including Neon connection.
- [x] Hosted production smoke successfully created room, joined guest, received WSS snapshots, placed bid, closed sale and retrieved optimizer.
- [x] Responsive v2 frontend: Tailwind v4, Radix components, Sonner, Recharts and branded light/indigo/orange theme.
- [x] Live/final roster strength ranking, best-value acquisition, results sharing and CSV export.
- [x] Frontend TypeScript and Next.js production build passed.
- [x] GitHub four-job CI green on latest verified code in run 50075872823.
- [x] Chromium automated browser acceptance passed in run 50075872866: two participants, desktop and 390px responsive, nominated player, live bid, settlement, analytics, final results and dark mode.
- [x] Nine browser screenshots downloaded and visually inspected; remaining tablet and mobile Safari checks are manual.

## Verified tool references
- Current four-job CI: https://github.com/pb1803/auction-mesh/actions/runs/50075872823
- Desktop/mobile responsive Chromium acceptance: https://github.com/pb1803/auction-mesh/actions/runs/50075872866
- Hosted public flow: https://github.com/pb1803/auction-mesh/actions/runs/50073302145

## Known limitations
- Guest identity lasts for a browser session; no account recovery.
- Host manually closes lots; no server-authoritative countdown.
- Players are fictional and pool is initially seeded; no custom CSV import.
- In-memory per-IP limiter, not central rate limiting.
- Single-instance WSS fanout only, not cross-replica.
- Standalone C++ rule engine isn't yet the only production rule source.
- Browser screenshots at desktop and phone-width Chromium are verified; keyboard/accessibility, tablet, and real Android/iOS mobile Safari QA remain.
- Deeper security, throughput, backup/restore, monitoring and benchmarking remain.

See [CHECKLIST.md](CHECKLIST.md) for remaining work, [docs/ui-design-system.md](docs/ui-design-system.md) for frontend implementation and [plan.md](plan.md) for milestones.
