# DraftArena / AuctionMesh — engineering status

Updated: 2026-12-20

## Implemented and CI verified
- PostgreSQL-authoritative C++20 Drogon backend, authenticated room access, simultaneous bidding, atomic budget/player settlement, ordered room events and exactly one owner per sold player.
- Exact C++20 branch-and-bound squad optimizer, React/Next.js frontend, responsive light indigo/orange design, WebSockets and analytics.
- Hosted Vercel → Render → Neon HTTPS/WSS end-to-end smoke test previously passed.
- New RedisBridge optional hiredis backend coordination: version-checked 15s room cache, version-checked leaderboard, inter-instance Redis Pub/Sub (after PostgreSQL commit), 45s participant presence, Lua-based limits with local fallback.
- Persisted absolute lot expiry and automatic SQL-locked settlement; PostgreSQL idempotency keys for duplicate bid retries.
- New migration 003 applied successfully to Neon auctionmesh database.
- Local Compose brings up PostgreSQL+Redis+C++ API+Next.js; no existing database wipe.
- CI run 50597364842: all C++ engine, frontend, server integration and production Docker jobs PASSED.
- Multi-process integration verifies 8 simultaneous competitors, 2 Redis-connected servers, Redis-unreachable third server, duplicate bids, leaderboards, presence, expiries, shared limits, restart persistence and WSS fanout.
- Bounded before/after CI benchmark 50597503493 passed and saved machine-readable results. See below.

## Benchmark (one local GitHub Actions run; preliminary, not production figures)
| Operation | Previous PostgreSQL-only | Redis-enabled |
|---|---:|---:|
| Snapshot GET p50 | 50.184 ms | 41.45 ms |
| Snapshot GET p95 | 141.898 ms | 135.901 ms |
| Snapshot GET throughput | 189.99 req/s | 198.34 req/s |
| Accepted bid p50 | 19.904 ms | 21.944 ms |
| Accepted bid p95 | 106.281 ms | 65.019 ms |
| Sequential accepted-bid throughput | 35.67 req/s | 34.44 req/s |

Workload: 240 authenticated GET requests at 12 workers, plus 30 sequential accepted bids, two contending equal-price bids, budget consistency assertions. Results are from **one** run; p50 bid latency worsened, so do not claim universal latency improvement.

## Production configuration
- Frontend stays Vercel, C++ service stays Render, authoritative database stays Neon.
- Migration 003 applied, backward compatible with earlier server versions.
- No hosted Redis endpoint has been provisioned or configured; Render continues PostgreSQL-only mode safely.
- Local + CI Redis integrations are real, compiled and exercised, not just dependencies.

## Remaining priorities
- Secure hosted Redis (private network / TLS support); verify multi-instance production with live WSS.
- Connection pooling, stronger benchmark repeatability, rate-limit proxy identity handling and operational metrics.
- User account recovery, custom player pools, configurable auction/timer controls, enhanced client QA.
- Standalone C++ engine and persistent SQL rule consolidation.

Source of truth: [CHECKLIST.md](CHECKLIST.md), [docs/redis.md](docs/redis.md), [docs/architecture.md](docs/architecture.md).
