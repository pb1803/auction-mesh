# DraftArena / AuctionMesh

**A real-time multiplayer sports auction platform with a transactional C++20 backend, Redis-coordinated WebSockets and exact squad optimization.**

[Live demo](https://auction-mesh.vercel.app) · [Architecture](docs/architecture.md) · [Reproducible evaluations](evals/README.md) · [Local setup](docs/development.md) · [Engineering checklist](CHECKLIST.md) · [Interview demo guide](docs/interview-guide.md)

DraftArena is the product name; **AuctionMesh** is the existing repository and deployed-service name. The product lets a host organize a private auction, invite up to seven other franchises, nominate fictional players, and settle competing bids against a shared virtual-credit budget. A C++ branch-and-bound algorithm recommends legal squads based on remaining credits and role constraints.

**This is a simulated engineering demo:** fictional player names, synthetic performance ratings and virtual credits. No payments, real-money bidding or real match predictions.

## Preview

**Verified live application:** [auction-mesh.vercel.app](https://auction-mesh.vercel.app). No Vercel or Render login is required to visit the site.

![Actual deployed DraftArena landing page captured by Playwright](docs/screenshots/landing-desktop.png)

| Auction dashboard | Mobile bidding |
|---|---|
| ![Actual desktop auction dashboard](docs/screenshots/overview-desktop.png) | ![Actual 390px mobile bidding screen](docs/screenshots/after-bid-mobile.png) |

![Actual franchise results screen](docs/screenshots/results-desktop.png)

These are **real Playwright screenshots** captured from the deployed site by the [browser acceptance workflow](.github/workflows/browser-ui.yml), not design mockups. All five preview images are committed under [docs/screenshots/](docs/screenshots/) from a successful hosted-browser acceptance run; they are not generated mockups.

## Why this project?

A live auction has difficult correctness constraints: two concurrent bids must agree on ordering; a player must have at most one winner; a franchise cannot spend more than its balance; accepted bids must survive a process restart. DraftArena uses **PostgreSQL transactions as the authority** and Redis only for disposable coordination, not for auction decisions.

### Verified MVP capabilities

- Private room creation, invitations and up to eight franchises with room-scoped membership tokens.
- Host-only nomination and auction settlement; PostgreSQL-authoritative countdown deadline and automatic lot closure.
- Authenticated REST bidding, server-side minimum increment / roster / budget checks, durable events and idempotent request replay.
- WebSocket live room updates, 15-second online presence heartbeats, client reconnection and version-based reconciliation.
- Redis-compatible 15-second version-checked snapshot/leaderboard caches, Pub/Sub fanout, presence and Lua-based request limits.
- Exact C++20 constrained squad optimizer, player scouting, team analytics, results, CSV export and light/dark responsive dashboard.
- Automated native C++ tests, PostgreSQL + Redis integration, three-backend outage tests, browser E2E, Docker smoke, hosted HTTPS/WSS test and synthetic performance benchmarks.

## Architecture and correctness

\`\`\`mermaid
flowchart TB
    U["Host and franchise browsers"] -->|"Next.js HTTPS"| V["Vercel frontend"]
    V -->|"REST API"| S["Drogon C++20 API on Render"]
    U <-->|"Authenticated WSS snapshots"| S
    S <-->|"ACID transactions, FOR UPDATE"| P[("Neon PostgreSQL 17")]
    S <-->|"Ephemeral cache, presence, rate limits"| R[("Render Key Value / Valkey — Redis protocol")]
    S -.->|"Pub/Sub after commit"| R
    S --> E["C++20 branch-and-bound optimizer"]
    P --> L["room_events: durable ordered history"]
\`\`\`

1. A client sends a bid with a room bearer token and optional \`Idempotency-Key\`.
2. The C++ service authenticates the membership in PostgreSQL and locks the room row with \`SELECT ... FOR UPDATE\`.
3. It validates the current player, deadline, increment, remaining team credits, roster limit and idempotency record.
4. It commits the accepted bid, current leader, monotonic room version, event and idempotency record in one database transaction.
5. **Only after the commit**, it broadcasts the authoritative snapshot and publishes a best-effort Redis notification. Final settlement changes player ownership and team budget atomically.
6. On Redis failure, caching and cross-node broadcasts degrade, but PostgreSQL remains authoritative. Clients fetch persisted state after reconnect.

**Redis is deliberately not a durable event store.** See [Redis consistency model](docs/redis.md), [persistence](docs/persistence.md), and [API contract](docs/api.md).

## Evaluation and results

Evaluation focuses on **correctness before performance**. All benchmark players, budgets and scores are synthetic, and single-run CPU/network timings are not production SLAs.

### Exact optimizer validation

| Test | Verified result |
|---|---:|
| Seeded cases: 8–12 candidate players | 100 |
| Exact C++ solver vs independent exhaustive search | **100/100 matched** |
| Simple greedy comparator yielded feasible squads | 65/100 |
| Greedy matched exact objective *and* cost | 11 cases |

Each test compares feasibility, highest total simulated rating and lower-cost tie-break. The independent oracle enumerates at most 4,096 subsets per case. Fixed seed: \`20261223\`. The CI run exports a 100-row per-case CSV, including solver execution time and explored nodes. This is bounded validation of the exact solver, not ML model accuracy.

### Reproducible API performance comparison

Two GitHub Actions runs compared the earlier PostgreSQL-only server with the Redis-enabled server on an Ubuntu runner. Each build used **240 authenticated GETs across 12 workers, 30 sequential accepted bids**, two contending bids and budget assertions.

| Measurement | Earlier baseline | Redis-enabled | Evaluation |
|---|---:|---:|---|
| Run 1 — Snapshot GET p50 | 50.184 ms | 41.450 ms | Observed faster |
| Run 1 — Snapshot GET throughput | 189.99 req/s | 198.34 req/s | Observed higher |
| Run 1 — Accepted bid p50 | 19.904 ms | 21.944 ms | Observed slower |
| Run 2 — Snapshot GET p50 | 41.832 ms | 43.446 ms | Observed slower |
| Run 2 — Snapshot GET throughput | 219.58 req/s | 235.51 req/s | Observed higher |
| Run 2 — Accepted bid p50 | 15.041 ms | 15.843 ms | Observed slower |

**Interpretation:** These runs do **not** justify claiming a universal latency improvement; runner variability is material and writes incur additional coordination. The Redis design primarily addresses distributed messaging, temporary data and reliability.

- [Benchmark run 1 and raw artifacts](https://github.com/pb1803/auction-mesh/actions/runs/50597503493)
- [Benchmark run 2 and raw artifacts](https://github.com/pb1803/auction-mesh/actions/runs/50597896624)
- [Optimizer methodology](evals/README.md) · [Measured results](evals/RESULTS.md) · [Optimizer CI evidence](https://github.com/pb1803/auction-mesh/actions/runs/51303583492)

### Correctness and deployment tests

| Scope | Verification |
|---|---|
| C++ engine, optimizer, backend, frontend and Docker | [Latest CI workflow](https://github.com/pb1803/auction-mesh/actions/workflows/ci.yml) |
| Eight-person auction, concurrent bidding and state restart recovery | [PostgreSQL integration suite](tests/integration/) |
| Two Redis-connected servers, Redis outage, TTL presence, Pub/Sub and expiry | [Redis integration suite](tests/integration/test_redis.py) |
| Hosted Vercel + Render + Neon + Redis: HTTPS, WSS, bidding and settlement | [Successful production smoke](https://github.com/pb1803/auction-mesh/actions/runs/50598194699) |
| Actual desktop/mobile-width create/join/bid/results flow | [Successful final Chromium browser run](https://github.com/pb1803/auction-mesh/actions/runs/51304550611) |

**Limitations of the evidence:** Small synthetic auction rooms, no published code-coverage percentage, no hosted multi-instance test, no long-duration soak test and no real-device Safari test.

## Stack

| Area | Implemented technology | Responsibility |
|---|---|---|
| Core engine | C++20, STL, CMake | Auction rules, data structures, exact branch-and-bound |
| API + real time | C++20, Drogon, WebSockets, OpenSSL | Authenticated live auction commands and broadcasts |
| Durable database | PostgreSQL 17 (Neon), libpq | ACID bidding, foreign keys, concurrency locks, event log |
| Distributed coordination | Render Key Value (Valkey / Redis protocol), hiredis | Optional TTL caching, Pub/Sub, participant presence, Lua request limits |
| Frontend | Next.js 15, React 19, TypeScript | Player scouting, auction control, team ranking, bidding |
| Interface | Tailwind CSS v4, Radix UI, Recharts, Sonner, Lucide | Accessible primitives, charts, notifications and responsive UI |
| Delivery + tests | Docker, GitHub Actions, Playwright, Python | Reproducible integration, performance comparison and public smoke |

## Getting started

**Prerequisites:** Docker Desktop with Compose v2; sufficient memory to build the C++ API and Next.js frontend.

\`\`\`bash
git clone https://github.com/pb1803/auction-mesh.git
cd auction-mesh
docker compose up --build
\`\`\`

Open [http://localhost:3000](http://localhost:3000). The API is at [http://localhost:8080/api/ready](http://localhost:8080/api/ready). Docker Compose creates disposable-development PostgreSQL and Redis instances and applies migrations \`001\`, \`002\` and \`003\` **when the Postgres volume is first created**.

For an existing local database volume, apply migration 003 without deleting saved rooms:

\`\`\`bash
docker compose exec -T db psql -U auctionmesh -d auctionmesh < database/003_redis_coordination.sql
\`\`\`

\`\`\`bash
docker compose exec redis redis-cli PING  # Expect PONG
\`\`\`

Do not run \`docker compose down -v\` unless you intend to erase your local Postgres data. API environment variables are documented in [apps/server/.env.example](apps/server/.env.example), frontend variables in [apps/web/.env.example](apps/web/.env.example). Redis is optional to application correctness; the production Redis instance is reachable via private Render networking, **not** a public Redis port.

### Build and run native tests

\`\`\`bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --parallel 2
ctest --test-dir build --output-on-failure
./build/packages/engine/optimizer_evaluation > optimizer-100-cases.csv
\`\`\`

Building the backend outside Docker additionally requires Drogon, hiredis, OpenSSL, PostgreSQL development headers and the other native libraries listed in the [server Dockerfile](apps/server/Dockerfile).

### First-time demo (3–5 minutes)

1. Open the live application in a normal browser and select **Launch my auction**. Enter a host display name and franchise name.
2. Copy the displayed room code or invitation link. Open a separate incognito window (or another device), select **Join auction**, and create a competing franchise.
3. From the host dashboard, open **Player market**, inspect role/rating/price, and nominate an available player.
4. Observe the server-controlled countdown in both sessions. Place a bid from the guest, and optionally outbid it from the host or another participant.
5. The host can close the lot, or the deadline will automatically settle it. Check player ownership, franchise budgets and the activity log.
6. Run **Squad optimizer** and inspect simulated ratings and budget constraints. Open **Results** to see rankings, share the table or export CSV.
7. Refresh both windows to demonstrate state recovery and presence synchronization.

All players and scores are fictional. API responses and error codes are documented in [docs/api.md](docs/api.md).

## Repository structure

\`\`\`text
apps/
  server/src/                 # Drogon API, PostgreSQL store, Redis bridge
  web/src/                    # Next.js pages, hooks, reusable UI
database/                     # 001–003 additive PostgreSQL migrations
packages/engine/              # Standalone auction engine and exact optimizer
tests/
  integration/                # Concurrent bids, Redis, restart and WebSockets
  load/                       # Before/after HTTP benchmark scripts
  production_smoke.py         # Hosted HTTPS and WSS acceptance
evals/
  optimizer_evaluation.cpp    # Seeded exact-vs-brute-force assessment
  README.md                   # Evaluation methodology and commands
docs/                         # Architecture, Redis, API, setup, interview notes
.github/workflows/            # CI, browser E2E, production smoke and benchmarks
CHECKLIST.md                  # Implemented, partial and future enhancements
\`\`\`

## Current status and honest limitations

**Working MVP:** Host/guest room lifecycle, role-limited roster auction, PostgreSQL-authoritative bidding, persistent deadlines, reconciliation, optimizer and results. Automated tests cover major success and failure paths.

**Not completed:** Account-based host recovery across devices; configurable player imports and auction rules; professional accessibility audit; real Android/iOS Safari evaluation; hosted multi-instance horizontal scale; PostgreSQL connection pooling; comprehensive adversarial/load-soak evaluation. The solver intentionally limits shortlist input to **24 candidates**. Render Free may sleep or cold-start after inactivity.

**Future work:** Authenticated host recovery, customizable tournaments, observability, real-device and security tests, connection pooling and additional benchmarks. See [CHECKLIST.md](CHECKLIST.md). No unrelated AI/ML model is claimed.

## License and acknowledgments

No open-source license has been selected or added to this repository. **Do not assume permission to redistribute or reuse the source code** without authorization from the repository owner. No third-party athlete photos, paid datasets or real-world performance results are bundled. The interface uses the dependencies listed in \`apps/web/package.json\` under their respective upstream licenses.
