# AuctionMesh — engineering development plan
Updated: 2026-12-17

## Product
Real-time, multiplayer auction for fictional cricket athletes, with virtual budgets and intelligent squad optimization. Built as a computer science engineering portfolio system, not a gambling/payment service.

## Architecture
- Next.js 15 frontend on Vercel (`apps/web`).
- Native C++20 Drogon REST and WebSocket backend on Render Docker (`apps/server`).
- Independent modern C++ rules engine and exact branch-and-bound optimizer (`packages/engine`).
- PostgreSQL 17 database on Neon Singapore; versioned SQL migrations (`database/`).
- GitHub Actions unit, frontend build, PostgreSQL multiplayer integration and Docker runtime tests.

## Technical invariants
1. Server-authoritative bids; participant's team ID always derived from session, never request body.
2. Nomination, closing and finish are host-only; joining permitted only in lobby, up to eight franchises.
3. PostgreSQL `SELECT ... FOR UPDATE` serializes all mutations within a room.
4. Bid acceptance, budget deduction, sale settlement and ordered event append are atomic.
5. Member credentials are generated with cryptographic randomness; only SHA-256 digests reside in database.
6. WebSocket connections require matching Origin and one-time 60-second tickets.
7. Browser reconnect fetches persistent room snapshot; events support cursor replay.
8. C++ exact optimizer respects available credits, roster slots and role minimums.

## Milestones
- [x] M0 Repository and documentation.
- [x] M1 Standalone C++20 auction engine + tests.
- [x] M2 Drogon HTTP and WebSocket server.
- [x] M3 Next.js responsive frontend.
- [x] M4 Durable Neon Postgres state with migrations 001/002.
- [x] M5 Room membership, server-issued bearer sessions, host authorization.
- [x] M6 Real Postgres integration tests and WebSocket fanout.
- [x] M7 Personal exact C++ squad optimization and frontend recommendations.
- [x] M8 Docker Compose and production Docker runtime smoke CI.
- [x] M9 Vercel project and production frontend deployment ready.
- [ ] M10 Verify live Render backend and hosted API (do not mark done before verified).
- [ ] M11 Security hardening, deeper load testing, session/host recovery, monitoring.
- [ ] M12 Final visual refinements and interview demo script.

## Acceptance criteria
- Eight different franchises can join, ninth rejected.
- Host permissions and invalid/duplicate bids blocked.
- Eight concurrent bids of equal amount yield exactly one accepted winner.
- Two WebSocket clients see live join and bid snapshots.
- Restarted API recovers the same room, budget, player and version from PostgreSQL.
- C++ engine + optimizer, frontend, integration, and Docker jobs all green.
- Render /api/ready connects to Neon, and production browser create/join/bid works before proclaiming deployment completed.

## Constraints and future work
The single Render instance broadcasts events only to its local WebSocket clients. Horizontal scaling requires cross-instance pub/sub. Free hosting cold starts can delay room recovery, and Neon has usage quotas. Browser per-tab session identity has no email login or host account recovery. IP rate limiting is currently per-process. No server-enforced countdown yet. Optimizer intentionally supports at most 24 remaining candidates. Respect cost limits; no paid tier required for portfolio demonstration.
