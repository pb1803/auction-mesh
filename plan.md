# AuctionMesh — milestones and scope

Last updated: 2026-12-17

## Product outcome
A polished, demonstrable private cricket-style multiplayer auction (no real money), with reliable concurrent bids and C++20 optimization.

## Core architecture
- Next.js 15, React 19, Radix/shadcn-style UI + Tailwind CSS v4 on Vercel.
- Native C++20 Drogon REST and WebSocket service on Render Free.
- PostgreSQL row-level lock transactions and ordered room events on Neon PostgreSQL 17.
- Independent C++20 auction rules library and exact branch-and-bound optimizer.
- GitHub Actions unit, full-stack integration, Docker runtime and production HTTPS/WSS tests.

## Implemented and verified
- [x] M0 repository and developer tooling.
- [x] M1 C++ auction rule engine and tests.
- [x] M2 C++ Drogon backend with REST & WebSockets.
- [x] M3 initial Next.js UI and typed room API integration.
- [x] M4 Neon Postgres persistence, migrations, sessions and room authorization.
- [x] M5 authoritative bid/settlement with SQL room-row locking and versioned events.
- [x] M6 eight concurrent bidders, one winner, live room broadcasts and restart recovery.
- [x] M7 exact C++ squad optimization accessible from API and frontend.
- [x] M8 Docker Compose, production Docker build and smoke tests.
- [x] M9 Vercel frontend and Render backend live, Neon readiness 200.
- [x] M10 hosted HTTPS+WSS room, nomination, bidding, sale and optimizer smoke test.
- [x] M11 frontend v2 redesign: light indigo/orange theme, reusable Radix components, mobile nav, player market, analytics, richer bidding and exportable results.

## Open milestones
- [x] M12a Public Chromium desktop + 390px responsive browser flow, screenshots and dark mode.
- [ ] M12b Tablet, real-device mobile browser, keyboard accessibility and offline/reconnect acceptance.
- [ ] M13 Server-authoritative lot countdown and configurable auction/game settings.
- [ ] M14 Host recovery, player import and configurable roles/teams.
- [ ] M15 Concurrency load, security scanning, observability, recovery drills and benchmarks.
- [ ] M16 Interview deliverables: architecture, performance charts, demo script, portfolio write-up.

## Invariants
1. Only backend accepts bids; client cannot nominate another team or assign a winner.
2. The host alone nominates, closes and finishes lots.
3. Every mutation locks a PostgreSQL room row and commits state+event atomically.
4. Membership bearer tokens are generated with CSPRNG and only hashed digests are persisted.
5. WebSocket tickets are one-use, short-lived and checked against browser Origin.
6. Clients re-fetch DB state on reconnect/restart.
7. Squad solver respects remaining budget, slots and role minimums.
8. Guests enter only during lobby and no room exceeds eight teams.

## High-impact engineering improvements
Use the same auction rule code in both standalone \`packages/engine\` and SQL-backed server; add a server-owned timer instead of trusting browser clocks; implement persisted host recovery; introduce controlled load testing and metrics. Maintain the free hosting budget and avoid real-money functionality.

For implementation granularity see [CHECKLIST.md](CHECKLIST.md).


## 2026-12-20: Redis/reliability milestones
- [x] Add a separate optional RedisBridge C++ infrastructure adapter.
- [x] PostgreSQL-version-validated snapshot and leaderboard caches.
- [x] Multi-instance committed room notifications using Redis Pub/Sub.
- [x] Socket heartbeat presence with expiring keys.
- [x] Bid and sensitive-route rate limiting with a local outage fallback.
- [x] Persisted SQL-backed lot deadlines and exactly-once auto settlement.
- [x] Transactional idempotency claims on accepted bids.
- [x] Third additive migration, indexes, multi-node/Redis-failure CI tests.
- [x] Reproducible baseline-vs-Redis performance workload with raw artifacts.
- [x] Configure Render Free Key Value on a private Singapore network and verify single-instance production Redis behavior.
- [ ] Verify multiple hosted Render instances with shared Redis (CI already verifies multi-instance behavior).
- [ ] Pool PostgreSQL connections and benchmark before/after changes.
- [ ] Add native Redis TLS, stronger observability and security/soak testing.

See [CHECKLIST.md](CHECKLIST.md) for the detailed master backlog and [docs/redis.md](docs/redis.md) for consistency invariants.
