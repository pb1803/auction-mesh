# AuctionMesh HTTP + WebSocket contract (v0.2)

## Authentication
Room creation and joining return a random bearer token. Only a digest is saved in PostgreSQL.
Do **not** expose the token in logs, URLs or public documents. Store it per browser session.

\`\`\`
POST /api/rooms
  {"displayName":"Alex", "teamName":"Falcons"}
  -> {"roomCode":"A41BE39F","token":"<secret>","teamId":"<uuid>","isHost":true}

POST /api/rooms/join
  {"roomCode":"A41BE39F","displayName":"Sam", "teamName":"Titans"}
  -> {"roomCode":"A41BE39F","token":"<secret>","teamId":"<uuid>","isHost":false}
\`\`\`

All room methods below require Authorization: Bearer <session_token>.

- GET /api/rooms/:code — room snapshot, with \`me.teamId\`, \`me.isHost\`.
- GET /api/rooms/:code/events?after=N — up to 200 room events after cursor.
- POST /api/rooms/:code/nominate {"playerId":"<uuid>"} — host only.
- POST /api/rooms/:code/bid {"amount":100} — bids for authenticated member's own team.
- POST /api/rooms/:code/close {} — host only.
- POST /api/rooms/:code/finish {} — host only.
- POST /api/rooms/:code/ws-ticket {} — issue a single-use ticket valid for 60 seconds.
- GET /api/health — process liveness (does not wake Neon).
- GET /api/ready — database connectivity on demand.

## WebSocket
Connect to \`ws://localhost:8080/ws?ticket=<ephemeral_ticket>\` (or WSS in deployment).
The URL includes a **one-use ticket**, never the bearer token.
Origin must exactly match APP_ORIGIN. First frame is a room snapshot.
After committed mutations the server sends \`{"type":"snapshot","data":{...}}\`.
Socket commands cannot modify auction state.
An HTTP snapshot fetch recovers the current version after disconnect or server restart.

## Consistency and scope
Each room mutation takes a PostgreSQL row lock and updates state, budgets, bids and
the room event sequence within one transaction. The initial deployment is one
server instance; cross-instance WebSocket pub/sub is not yet implemented.
