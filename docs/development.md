# Development and reproducible local setup

## Prerequisites
- Docker Desktop / Docker Compose v2
- Node 22 if running Next.js outside Docker
- CMake, C++20, Drogon, OpenSSL, hiredis, PostgreSQL client headers when compiling C++ outside Docker

## Run the full stack
\`\`\`bash
git clone https://github.com/pb1803/auction-mesh.git
cd auction-mesh
docker compose up --build
\`\`\`
Open \`http://localhost:3000\`. API \`http://localhost:8080/api/ready\`; PostgreSQL listens on local 5432; Redis is available **only inside the Compose network**, not exposed to the host. This is intentionally not a public Redis endpoint.

To confirm Redis is healthy:
\`\`\`bash
docker compose exec redis redis-cli PING
\`\`\`
To start the API without Redis, omit REDIS_HOST from its environment and point DATABASE_URL to the Postgres instance. The application must remain functional, but inter-instance Pub/Sub and globally consistent presence/limits are disabled.

### Existing local database volume
Postgres \`/docker-entrypoint-initdb.d\` scripts only execute on first volume creation. If your local database was initialized before migration 003, apply it **without deleting your data**:
\`\`\`bash
docker compose exec -T db psql -U auctionmesh -d auctionmesh < database/003_redis_coordination.sql
\`\`\`
Do **not** run \`docker compose down -v\` unless you explicitly want to destroy local test data.

## API examples
Create a room:
\`\`\`bash
curl -s -X POST http://localhost:8080/api/rooms \
  -H 'Content-Type: application/json' \
  -d '{"displayName":"Host Owner","teamName":"Demo Falcons"}'
\`\`\`
Save the returned bearer token **locally and privately**; it grants franchise control. Use \`Authorization: Bearer <token>\` on room endpoints. Bids can include \`Idempotency-Key: <unique-opaque-key>\` to make retries safe.

## CI + benchmark
- \`.github/workflows/ci.yml\`: C++ unit, frontend typecheck/build, PostgreSQL+Redis integration with 3 API processes, and production Docker smoke.
- \`tests/integration/test_rooms.py\`: competing bids, room capacity, WebSocket fanout.
- \`tests/integration/test_redis.py\`: cross-instance Redis, expiry, replay, presence, limits and outage mode.
- \`tests/integration/check_restart.py\`: persists room/sale/events after a new process starts.
- \`.github/workflows/backend-benchmark.yml\`: compares baseline commit \`d465dcaaa\` (PostgreSQL only) against current Redis-enabled C++ on the same CI runner; emits JSON and a Markdown comparison. No benchmark speedup should be claimed until observed data is available.
- \`tests/load/benchmark.py\`: 240 authenticated reads (12 workers), 30 sequential accepted bids, two concurrent contested bids and settlement checks.

## Security
- Never commit live DATABASE_URL, REDIS_PASSWORD, bearer tokens or CI secrets.
- Redis is used only over trusted private TCP in this build. No native \`rediss://\` TLS support yet.
- Render Free sleeps after inactivity, which can delay reconnects. PostgreSQL state is unaffected; delayed lots are settled when an instance resumes.


## Current free hosted Redis
A free, non-persistent Render Key Value instance `auctionmesh-ephemeral-redis` now exists in the same Singapore workspace and network as the C++ Render API. The backend has `REDIS_HOST` and `REDIS_PORT` set as server-only configuration. The instance is not reachable from the public internet and is intentionally used only for ephemeral cache, Pub/Sub, rate limits and presence. Do not store winning bids or money amounts as authoritative Redis values.
