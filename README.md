# AuctionMesh
### A real-time multiplayer auction and exact squad optimization platform

A **computer science engineering portfolio project** built around server-authoritative concurrency, PostgreSQL transactions, WebSocket fanout, C++20 algorithms, and a polished Next.js interface. The demo uses fictional cricket athletes and **virtual credits only**; no gambling or payments.

## Tech stack
| Layer | Technology |
| --- | --- |
| Authoritative engine and optimizer | C++20, CMake, branch-and-bound |
| API and WebSocket server | C++20, Drogon, libpq, OpenSSL |
| Frontend | Next.js, React, TypeScript, CSS |
| Durable state and room events | PostgreSQL 17 / Neon |
| Dev and CI | Docker Compose, GitHub Actions |
| Planned hosted services | Vercel + Render Free + Neon Free |

## What works
- Create a room and share an 8-character invite code with other players.
- Join a franchise before bidding starts (2–8 teams per room).
- Host-only nominations, closing lots and finishing an auction.
- Server-authoritative bidding with a minimum increment, budgets and roster limits.
- Atomic PostgreSQL row locking serializes concurrent bids and sale settlement.
- Authenticated sessions are randomly generated; only SHA-256 digests are stored.
- WebSocket subscribers require one-time, short-lived tickets and a trusted browser origin.
- Reconnect fetches the persisted current snapshot; versioned events support replay.
- C++ branch-and-bound squad optimizer recommends role-balanced candidates within budget.
- GitHub Actions compiles backend/frontend and exercises concurrent bidding and WebSocket fanout.

## Quick start: Docker Compose
Install Docker Desktop or Docker Engine with Compose, then from this repo:
\`\`\`bash
docker compose up --build
\`\`\`
Open [http://localhost:3000](http://localhost:3000). This starts a local PostgreSQL instance, the C++ server and Next.js. The initial schema is loaded automatically into a new Docker volume.

To reset **only your local development database**:
\`\`\`bash
docker compose down -v
\`\`\`

## Manual development
1. Run PostgreSQL 17; apply \`database/001_init.sql\` then \`database/002_sessions.sql\`.
2. Set \`DATABASE_URL\`, \`APP_ORIGIN=http://localhost:3000\`, \`PORT=8080\` and \`AUCTIONMESH_BIND=127.0.0.1\`.
3. Install CMake, a C++20 compiler, Drogon development dependencies, PostgreSQL headers and OpenSSL headers.
4. Build with \`cmake -S . -B build -DAUCTIONMESH_BUILD_SERVER=ON && cmake --build build --parallel\`.
5. Run \`./build/auctionmesh_server\`.
6. In \`apps/web\`, set \`API_ORIGIN\` and \`NEXT_PUBLIC_WS_URL\` from \`.env.example\`, then \`npm install && npm run dev\`.

## Tests
\`\`\`bash
cmake -S . -B build
cmake --build build --parallel
ctest --test-dir build --output-on-failure
\`\`\`
GitHub Actions also starts a real PostgreSQL test service and executes \`tests/integration/test_rooms.py\`, including simultaneous bids and a pair of live WebSocket connections.

## Security model
- Clients cannot supply the bidder's team ID; the server resolves identity from the bearer session.
- Host-only commands enforce authorization on every request.
- The room row is locked \`FOR UPDATE\` in a SQL transaction before modifying bids, budgets, lots or events.
- Credentials only belong in server environment variables, never source control or browser bundles.
- \`APP_ORIGIN\` controls accepted WebSocket origins. The Next.js server proxies REST requests.
- Room creation/joining has basic per-IP throttling for this single-instance demo.
- No anonymous direct database access is configured.

## Current limitations
This is a portfolio-grade **single-server** architecture, not a globally distributed system. Cross-instance WebSocket pub/sub, user account recovery, strong abuse prevention beyond a simple in-process limiter, automated database backup drills and large-scale load tests are future work. The optimizer handles up to 24 available players exactly.

Refer to [plan.md](plan.md), [progress.md](progress.md), [API docs](docs/api.md), [persistence design](docs/persistence.md) and [optimizer details](docs/optimizer.md).
