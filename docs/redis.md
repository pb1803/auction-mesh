# Redis integration: keys, consistency and failure behavior

This document is the maintenance contract for \`apps/server/src/redis_bridge.{hpp,cpp}\`.

## Why Redis?
A 100%-PostgreSQL approach is safe for the existing single instance. Redis adds measurable use cases only in **caching, cross-instance fanout, ephemeral presence, and per-identity rate limiting**. It does not replace PostgreSQL or the event log. A separate Redis dependency is optional to keep the zero-paid-service local build reproducible.

| Key or channel | Data | Retention | Consistency |
|---|---|---|---|
| \`auctionmesh:v1:snapshot:{code}\` | JSON snapshot + SQL version | 15s TTL | Read only after comparing SQL version. Lua CAS writes monotonic versions. |
| \`auctionmesh:v1:leaderboard:{code}\` | JSON standings + SQL version | 15s TTL | Same SQL version guard. |
| \`auctionmesh:v1:presence:{code}:{teamId}\` | Recent heartbeat | 45s TTL | Advisory only; not membership validation. |
| \`auctionmesh:v1:limit:{hash}\` | Atomic rolling fixed-window count | 60s TTL | Lua INCR + initial EXPIRE, fallback local limiter. |
| \`auctionmesh:v1:events\` | Pub/Sub room/version notices | None | At-most-once; SQL room_events is the durable log. |

## Transaction ordering
\`\`\`mermaid
sequenceDiagram
  participant C as HTTP client
  participant S as C++ API
  participant P as PostgreSQL
  participant R as Redis
  participant W as Remote WebSocket node
  C->>S: Bid(amount, Idempotency-Key)
  S->>R: Redis rate limit; local fallback
  S->>P: BEGIN, authenticate, SELECT room FOR UPDATE
  S->>P: Check replay key, deadline, budget, minimum increment
  S->>P: INSERT bid + UPDATE leader + INSERT room_event + optional idempotency record
  S->>P: COMMIT
  P-->>S: Committed
  S-->>C: Accepted or idempotent replay
  S->>P: Read committed snapshot
  S-->>C: Local WebSocket snapshot
  S->>R: PUBLISH room + version (best effort)
  R-->>W: Pub/Sub notification
  W->>P: Read latest canonical snapshot
  W-->>C: Remote WebSocket snapshot
\`\`\`

A rate-limit result is *never* a statement that the bid is valid; the SQL transaction alone decides. A duplicate idempotency key with the same amount returns the original accepted version and does not publish a second event. The same key with another amount returns HTTP 409.

## Configuration
\`\`\`
REDIS_HOST=redis           # Optional; omitted means PostgreSQL-only mode
REDIS_PORT=6379            # TCP; default 6379
REDIS_USERNAME=            # Optional Redis ACL username
REDIS_PASSWORD=            # Optional; server side only
AUCTION_LOT_SECONDS=60     # Server-owned lot expiry, range 5..300
\`\`\`

Security: \`REDIS_HOST\` must resolve to a trusted private address. Native TLS is not yet implemented, so never expose an unauthenticated instance or send credentials over plain public TCP. Avoid using Redis for any passwords, session bearer tokens or financial truth. Rate limiter keys contain only SHA-256-derived opaque identities.

## Outage and restart behavior
- Missing REDIS_HOST: RedisBridge is disabled; PostgreSQL and local WebSockets work.
- Redis unavailable: temporary rate limits fall back to a process-local counter; cache misses read SQL; presence is labeled \`local_only\`.
- Redis restored: short-lived cache and presence refill. Client reconciliation requests still verify SQL room version.
- Process stopped: no Redis dependency for durable recovery. Expiry workers on live or restarted instances settle overdue lots in SQL.
- Provider quota: cache TTL and key prefixes are bounded; configure Redis memory eviction for ephemeral data.

## Tests
\`tests/integration/test_redis.py\` starts three API nodes: two connected to Redis and one with an intentionally unreachable Redis port. Verifies Pub/Sub fanout, presence, idempotency, leaderboards, expiry, budget conservation, outage fallback and shared rate limits. The CI runner uses disposable PostgreSQL and Redis services.


## Verified hosted deployment (20 December 2026)
Render Free Key Value `auctionmesh-ephemeral-redis` in Singapore runs Valkey 8, a Redis-protocol compatible in-memory engine. It uses the private Render network and volatile storage. The hosted acceptance test [50598194699](https://github.com/pb1803/auction-mesh/actions/runs/50598194699) passed Redis-backed team presence, PostgreSQL deadline, idempotent bid replay, WSS fanout, atomic settlement and leaderboard. The API still handles Redis outages through the local fallback. Horizontal scaling is validated with two instances in CI, **not** on the single-instance free Render production service.
