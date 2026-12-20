# DraftArena / AuctionMesh — architecture (Redis release)

> DraftArena is the product; its existing GitHub repository, API service and deployed site retain the AuctionMesh name.

\`\`\`mermaid
flowchart LR
  B1["Browser A • franchise"] <-->|HTTPS / WSS| V["Vercel • Next.js frontend"]
  B2["Browser B • franchise"] <-->|HTTPS / WSS| V
  V -->|"REST /api proxy"| A["C++ Drogon instance A"]
  B1 <-->|"WSS room snapshots"| A
  B2 <-->|"WSS room snapshots"| B["C++ Drogon instance B"]
  A <-->|"versioned room reads, SELECT FOR UPDATE"| PG[("PostgreSQL • Neon source of truth")]
  B <-->|"same database transactions"| PG
  A <-->|"Cache, rate-limit, presence"| R[("Redis • ephemeral")]
  B <-->|"Cache, rate-limit, presence"| R
  A <-.->|"Redis Pub/Sub • version notices"| B
  A --> O["C++20 exact squad optimizer"]
  B --> O
  PG -->|"durable ordered room_events"| E["Replay / reconnect"]
\`\`\`

## Canonical state
**PostgreSQL wins every correctness decision**. Rooms contain status, current player, leader, leading bid, monotonically increasing event version, and an absolute \`lot_deadline\` timestamp. Accepted bids and idempotency claims are inserted in the *same transaction* after locking the room row. Closing a lot deducts the winning budget and marks the player sold in one transaction; a second concurrent close cannot allocate the player again.

\`room_events(room_id,seq)\` is the durable ordered event log. Authentication, room membership and bearer token hashes are also in PostgreSQL.

## Redis responsibilities (optional runtime)
Redis is not an event source or transaction database.

1. **Versioned snapshot cache:** \`auctionmesh:v1:snapshot:{room}\`; 15-second TTL. The API first verifies the PostgreSQL room version and consumes a cached snapshot only when equal. A monotonic Lua compare-and-set prevents a slower old result from overwriting a newer cached version.
2. **Versioned leaderboard cache:** \`auctionmesh:v1:leaderboard:{room}\`, same 15-second TTL/version protection.
3. **Inter-instance notifications:** \`auctionmesh:v1:events\` Pub/Sub receives \`origin|room|version\` after the SQL transaction commits. Each instance ignores its own notification and reads PostgreSQL for the newest state before notifying its own sockets. Notifications are **at most once**; they are not the recovery log.
4. **Participant presence:** \`auctionmesh:v1:presence:{room}:{team}\`, expires after 45 seconds; sockets send heartbeat every 15 seconds. Temporary absence is not an identity or authorization decision.
5. **Atomic request limits:** Redis Lua increments a hashed scope/identity counter with a 60-second TTL. Creation/join, bid and WebSocket ticket endpoints use Redis when present and a conservative per-process limiter when absent.

## Recovery strategy
- Redis cache unavailable or stale: read PostgreSQL directly; never reuse stale state.
- Redis Pub/Sub unavailable: local WebSocket updates still work. Browser reconnects with a new PostgreSQL-backed one-time ticket and fetches a fresh persisted snapshot; connected browsers additionally reconcile from SQL every 20 seconds.
- Redis rate-limit unavailable: use in-process conservative fallback; backend still validates tokens and bids.
- Server restart: sessions, accepted bids, budgets, lots and deadlines survive in PostgreSQL. Every instance's expiry worker finds expired rooms and attempts settlement under \`FOR UPDATE\`; only one transaction can settle an active lot.
- Redis message ordering: browser discards snapshots older than its current version.
- A second backend instance is supported when *both instances share Redis and PostgreSQL*; without Redis, each instance still works but cannot immediately fan out to a socket on another instance.

## Deployment
Current production stack: Vercel frontend, Render Free C++20 service, Neon PostgreSQL, and free Render Key Value (Valkey 8, Redis-compatible) named `auctionmesh-ephemeral-redis`. The Redis host is configured as a private Singapore-region network endpoint, not a publicly reachable Redis server. The production smoke verified Redis-backed presence, WSS bid flow, PostgreSQL-owned deadline and transactional settlement. Local Docker Compose and CI also run real Redis.

Render private Key Value connections are unauthenticated by default and inaccessible from the public internet; optionally enable internal ACL authentication. Only connect a trusted private-network Redis TCP endpoint through \`REDIS_HOST\`/\`REDIS_PORT\` and server-only \`REDIS_PASSWORD\`/\`REDIS_USERNAME\`. This build does **not** negotiate \`rediss://\` TLS; do not transmit credentials to a Redis server across the public internet in plaintext. Native TLS or a secure private tunnel is required before using an external TLS-only provider.

## Deliberately open engineering work
- Hosting a private Redis service is complete; proving **multi-instance WSS on multiple hosted C++ instances** remains open (covered in local CI).
- Native Redis TLS support for TLS-only free providers.
- DB connection pooling, metrics/observability, and high-load backpressure.
- User account/host recovery, configurable auction pools and rules.
- Full rule unification between \`packages/engine\` and the SQL-backed transactional store.
