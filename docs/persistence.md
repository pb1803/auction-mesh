# PostgreSQL persistence, Redis coordination and session identity

The PostgreSQL room row is the serialization point. Every accepted bid, nomination and settlement takes \`SELECT ... FOR UPDATE\` inside one SQL transaction.

- \`rooms\`: host identity, phase, player, current leader, amount, monotonic version and server-owned absolute \`lot_deadline\`.
- \`users\`, \`teams\`, \`member_sessions\`: cryptographically random bearer tokens are returned to the client; only SHA-256 digests are stored in PostgreSQL. A token grants access to one room/franchise.
- \`players\`: \`auctioned\` marks completed lots (including unsold); \`sold_to_team_id\` and \`sold_price\` are stored with the budget deduction in one transaction.
- \`bids\`: authoritative bid history. Each accepted bid updates the locked room leader and writes a durable \`room_events\` row in the same transaction.
- \`bid_requests\`: optional \`Idempotency-Key\` records; same logical bid retry gives the prior accepted version, while a different amount with the same key gives HTTP 409.
- \`room_events(room_id,seq)\`: per-room ordered durable log. Redis Pub/Sub **does not** replace this log.
- \`ws_tickets\`: single-use 60-second WebSocket connection tickets. Raw long-lived room tokens are not embedded in WebSocket URLs.

### Why PostgreSQL controls settlement
Concurrent API instances lock the same room before validation. The accepted final leader is only settled once: team budget deduction, player assignment, room reset and event sequence all commit atomically. Every instance's expiry worker can detect a lot past its deadline; the lock makes concurrent expiry attempts safe.

### Redis is disposable
Render Key Value (Valkey/Redis protocol) stores 15-second version-guarded snapshots and leaderboards, 45-second presence heartbeats and expiring Lua-atomic rate-limit keys. Its Pub/Sub channel only hints that a committed version exists. After a reconnect, a client gets a new ticket and fresh PostgreSQL state; periodically it reconciles even if a Pub/Sub message is missed. Failed Redis requests fall back to SQL reads and per-process rate limiting.

### Verified deployment and caveats
The current production deployment is one Render C++ server, Neon PostgreSQL, one private Render Key Value instance and Vercel frontend. Two C++ instances sharing Redis are verified in GitHub Actions, but production multi-instance hosting is not claimed. Free services can cold-start. Native Redis TLS for external providers, database connection pooling and persistent host account recovery remain future improvements.

See [architecture](architecture.md), [Redis failure modes](redis.md), [database migrations](../database/) and [evaluation methodology](../evals/README.md).
