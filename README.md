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
