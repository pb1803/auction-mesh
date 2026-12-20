# AuctionMesh
**Real-time multiplayer auction studio · C++20 + PostgreSQL + WebSockets + Next.js**

[Open live application](https://auction-mesh.vercel.app) ·
[Repository](https://github.com/pb1803/auction-mesh) ·
[Master checklist](CHECKLIST.md) ·
[Engineering plan](plan.md) ·
[Frontend design system](docs/ui-design-system.md)

AuctionMesh is an engineering portfolio project demonstrating live auctions, database transaction isolation, server-authenticated room membership, WebSocket event fanout, exact constrained optimization and a polished responsive product interface.

The game uses **fictional athletes and virtual credits**. No payments or real-money wagering.

## Stack
| Layer | Technology |
|---|---|
| Domain engine and optimizer | C++20, CMake, exact branch-and-bound |
| HTTP/WebSocket backend | C++20, Drogon, libpq, OpenSSL |
| Database | Neon PostgreSQL 17, SQL migrations |
| Frontend | Next.js 15, TypeScript, React 19, Tailwind CSS v4 |
| UI library | Radix UI, locally owned shadcn-style primitives, CVA, Sonner, Recharts, Lucide |
| Testing | C++ unit tests, HTTP+WebSocket integration, multi-client concurrency, process restart, Docker smoke |
| Hosting | Vercel Hobby, Render Free (Singapore), Neon Free (Singapore) |

## Features currently working
- Create a private auction and invite other participants with room code or link.
- Join one of up to eight competing franchises; authenticated host has exclusive nomination/closure privileges.
- View player scouting catalog, rating and position filters, and real-time nominations.
- Bid with a clear minimum increment; backend validates roster capacity, ownership and budgets.
- Record winning bids, player sales and budget settlement atomically in PostgreSQL transactions.
- Recover state after reconnect and API restart, retaining event version history.
- Compare team budgets, rosters and live auction spend.
- Inspect provisional/final rankings and notable acquisitions; export standings to CSV.
- Use exact C++ branch-and-bound optimizer to select a role-constrained squad within available credits.
- Switch between desktop/mobile dashboards and optional dark mode.
- Production HTTPS and WSS flow is covered by a public smoke test.

## Architecture
\`\`\`mermaid
flowchart TD
  User[Web browser] -->|HTTPS REST| V[Vercel Next.js]
  V -->|API rewrite| R[Render Free Drogon C++20 server]
  User <-->|Secure room WebSockets| R
  R -->|PostgreSQL row-lock transactions| N[(Neon PostgreSQL)]
  R -->|Constrained recommendations| O[C++20 exact optimizer]
\`\`\`
The standalone C++ rule engine is independently tested; integration of that library into the persistence adapter is a future refactoring milestone.

## Run locally using Docker
Install Docker + Docker Compose, then:
\`\`\`bash
git clone https://github.com/pb1803/auction-mesh.git
cd auction-mesh
docker compose up --build
\`\`\`
Open **http://localhost:3000**.

The first launch initializes PostgreSQL through \`database/001_init.sql\` and \`database/002_sessions.sql\`. Only delete the local Docker volume if you explicitly want to discard demo data:
\`\`\`bash
docker compose down -v
\`\`\`

## Manual development
See [docs/development.md](docs/development.md). Backend uses \`DATABASE_URL\`, \`APP_ORIGIN\`, \`AUCTIONMESH_BIND\`, \`PORT\`; frontend uses \`API_ORIGIN\` and \`NEXT_PUBLIC_WS_URL\`. Copy example environment files and configure your own local secrets. **Do not place a Neon password or bearer token into GitHub.**

## Tests
- \`ctest --test-dir build --output-on-failure\` — C++ engine and optimizer.
- \`tests/integration/test_rooms.py\` — eight-member room, competing bids, host permissions, WSS broadcast and event ordering against a PostgreSQL test container.
- \`tests/integration/check_restart.py\` — API restart preserves room state.
- \`docker build -f apps/server/Dockerfile -t auctionmesh-api .\` — production Docker package.
- \`tests/production_smoke.py\` — actual hosted Vercel → Render → Neon HTTPS/WSS test.

CI references: [expanded backend & Docker](https://github.com/pb1803/auction-mesh/actions/runs/50032030556),
[UI build](https://github.com/pb1803/auction-mesh/actions/runs/50073003086),
[hosted smoke](https://github.com/pb1803/auction-mesh/actions/runs/50073302145).

## Next engineering milestones
See [CHECKLIST.md](CHECKLIST.md) for a prioritized, complete master checklist. Highest-value outstanding work: server-owned auction timers, host recovery, custom player pools and auction configuration, stronger rate limiting and load tests, accessible browser/mobile QA, final results screen and a recorded interview demo.

## Free hosting notes
Render Free may suspend idle instances, so reconnecting clients can see a cold start; Neon has resource/compute quotas; Vercel Hobby is suitable for this personal portfolio application. These are not paid production uptime guarantees.


## Redis & PostgreSQL upgrade (December 2026)
Redis is an optional coordination layer, **not** the source of auction truth.

| Responsibility | PostgreSQL | Redis |
|---|---|---|
| Accepted bids, winners, budgets, sessions | **Authoritative** SQL transaction + row lock | Never authoritative |
| Current player, deadline, live room view | Authoritative and versioned | 15s version-checked snapshot cache |
| Leaderboard | Deterministic from persisted players | 15s version-checked cache |
| Cross-instance WebSockets | Durable room_events and reconnect snapshots | Best-effort Pub/Sub notice after commit |
| Participant presence | Verified room membership | 45s heartbeat TTL |
| Request throttling | Final auth and validity checks | Lua-atomic 60s counters; local fallback |

The server now stores an absolute SQL \`lot_deadline\`, expires lots automatically under a PostgreSQL lock and accepts optional \`Idempotency-Key\` headers for safe bid retries. Browser clients reconcile PostgreSQL state on reconnect, ignore older WebSocket versions and refresh presence every 15 seconds.

**Run with Redis for free locally:** \`docker compose up --build\` starts PostgreSQL, Redis, the C++ API and Next.js. Existing Docker database volumes require the additive migration:
\`\`\`bash
docker compose exec -T db psql -U auctionmesh -d auctionmesh < database/003_redis_coordination.sql
\`\`\`
No existing working files or production data need to be reset.

**Production status (20 Dec 2026):** Vercel frontend, Render Free C++ backend, Neon PostgreSQL and a free, volatile Render Key Value (Valkey 8 / Redis protocol) instance are connected. The Redis service is in Render's private Singapore network; no public TCP or Redis password was exposed. The hosted production smoke verified Redis-backed presence, server-owned lot deadlines, idempotent bids, WSS fanout, atomic PostgreSQL settlement and leaderboard data. Only one backend instance is hosted; cross-instance fanout was exercised in CI.

**Engineering details:** [Architecture](docs/architecture.md) · [Redis failure model](docs/redis.md) · [API & idempotency](docs/api.md) · [Local setup](docs/development.md) · [Resume bullets](docs/resume-achievements.md)

**Verification:** [Final multi-instance Redis CI](https://github.com/pb1803/auction-mesh/actions/runs/50597896630) · [Hosted Redis production smoke](https://github.com/pb1803/auction-mesh/actions/runs/50598194699) · [Initial benchmark](https://github.com/pb1803/auction-mesh/actions/runs/50597503493) · [Repeated benchmark](https://github.com/pb1803/auction-mesh/actions/runs/50597896624)

The first bounded local benchmark (one CI run, not a production performance claim) observed snapshot GET median **50.18 → 41.45 ms**, p95 **141.90 → 135.90 ms**, throughput **189.99 → 198.34 req/s**. Sequential accepted-bid median was **19.90 → 21.94 ms** (slower) while p95 was **106.28 → 65.02 ms** (lower). View raw artifacts before using figures in a resume.


**Benchmark repeatability:** A second CI comparison observed snapshot throughput 219.58 → 235.51 req/s, but snapshot p50 41.832 → 43.446 ms and accepted-bid p50 15.041 → 15.843 ms were slower. Measurements vary across runner loads; these are not production SLAs or statistically validated speedups.
