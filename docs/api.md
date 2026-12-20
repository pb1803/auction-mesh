# DraftArena / AuctionMesh API contract (Redis release)

## Session authentication
\`POST /api/rooms\` creates a private room; \`POST /api/rooms/join\` adds another participant in lobby phase only. Returns room code, room-scoped token and team ID. Tokens are 256-bit random strings; only SHA-256 digests are stored in PostgreSQL.

Every room endpoint requires \`Authorization: Bearer <session_token>\`.

| Verb | Route | Authorization / semantics |
|---|---|---|
| GET | \`/api/health\` | Process liveness (no forced Neon wake-up) |
| GET | \`/api/ready\` | PostgreSQL readiness |
| GET | \`/api/rooms/:code\` | Authenticated versioned public room snapshot + private \`me\` |
| GET | \`/api/rooms/:code/events?after=N\` | Durable PostgreSQL event cursor, up to 200 records |
| GET | \`/api/rooms/:code/leaderboard\` | Versioned simulated rating-based team ranking |
| GET | \`/api/rooms/:code/presence\` | Recently active teams; \`source\` is \`redis\` or \`local_only\` |
| GET | \`/api/rooms/:code/recommendations\` | Exact C++ optimization within budget and role constraints |
| POST | \`/api/rooms/:code/nominate\` | Host only; body \`{"playerId":"<uuid>"}\`; starts absolute SQL deadline |
| POST | \`/api/rooms/:code/bid\` | Body \`{"amount":120}\`; team is derived from token |
| POST | \`/api/rooms/:code/close\` | Host only; settles lot atomically |
| POST | \`/api/rooms/:code/finish\` | Host only; closes auction |
| POST | \`/api/rooms/:code/ws-ticket\` | Issues 60-second, one-use WebSocket ticket |

## Bid idempotency
Clients SHOULD send a unique \`Idempotency-Key\` of 1–80 alphanumeric, dash, underscore or dot characters for each *logical* bid. Reuse the same key only when retrying the same amount.

- First accepted bid: response \`{"ok":true,"event":"bid_accepted","version":N}\`.
- Retry same key and amount: HTTP 200 with the same version plus \`"replayed":true\`; **no new bid or event**.
- Retry same key with different amount: HTTP 409 \`idempotency_conflict\`.
- Expired lot: HTTP 409 \`lot_expired\`, or \`no_active_lot\` if already automatically settled.

The idempotency record and winning bid are committed in one SQL transaction. Redis is not used for determining duplicates.

## Snapshot fields
Existing fields remain unchanged. Added: \`lotDeadline\` (ISO-8601 UTC string, or null). The browser displays a local countdown but the SQL deadline is authoritative. WebSocket frames remain \`{"type":"snapshot","data":{...}}\`.

## WebSocket reliability
The browser issues a one-use ticket and connects to \`/ws?ticket=...\` via WSS. The service verifies \`Origin\` against APP_ORIGIN. The browser sends plain text \`ping\` every 15 seconds; the server touches a 45-second Redis presence key when available. No auction mutation is allowed over WebSockets.

After disconnect, the client fetches the latest persisted room snapshot and obtains a new ticket. While connected it reconciles from SQL every 20 seconds, so missed Pub/Sub notifications cannot silently corrupt its view. The UI ignores snapshots with an older room version.

## Rate limits
With Redis connected: a fixed 60-second window per hashed request identity (20 entry actions/IP, 50 bids/session, 30 WS-ticket requests/session). With Redis unavailable: the same ceilings are enforced locally per process and source is not shared across nodes.

## Errors
\`401 unauthorized\`, \`403 host_only\`, \`404 not_found\`, \`409 already_leading / bid_too_low / insufficient_budget / lot_expired / no_active_lot / idempotency_conflict\`, \`429 rate_limited\`, \`503 database_unavailable\`. Error bodies contain stable \`code\` and \`message\` fields; no credentials are included.
