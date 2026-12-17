# Persistence and identity model

- **Room state**: `rooms` is the serialization point. Every bid, nomination or close acquires `SELECT ... FOR UPDATE` on the room row inside a transaction.
- **Participants**: `users`, `teams`, `member_sessions`. A session is a cryptographically random 256-bit secret returned *once*. Only a SHA-256 digest is stored. Each room is a separate trust boundary.
- **Host authorization**: only the host user for that room can nominate, close or finish. The bidding team is resolved from the authenticated session, never supplied by the browser.
- **Players**: `auctioned` is set once a lot closes even if it is unsold; `sold_to_team_id` and `sold_price` are persisted atomically alongside the budget deduction.
- **Event sequence**: a room version increments within the same transaction that inserts a new `room_events` row. `room_id,seq` uniqueness protects ordering.
- **WebSocket**: REST-authenticated clients issue one-use, 60-second tickets. Raw long-lived sessions never appear in socket URL query strings. Only authenticated sockets receive room snapshots.
- **Durability**: REST operations commit to Neon *before* WebSocket broadcasts. After restart, a REST fetch reconstructs the current room state from PostgreSQL.
- **Scope**: one Render instance initially. PostgreSQL protects bid integrity even with multiple instances, but WebSocket fanout between different server instances would require pub/sub.
- **Credentials**: PostgreSQL connection URL only in `DATABASE_URL` environment variables. Never place it in GitHub.
