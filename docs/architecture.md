# Architecture

```mermaid
flowchart TD
  Browser[Next.js browser client] -->|HTTPS REST| API[C++ Drogon server]
  Browser <-->|WSS events| API
  API --> Engine[C++20 AuctionEngine]
  API -.->|planned persistence| Neon[(Neon PostgreSQL)]
```

## Room life cycle
Lobby -> nomination -> repeated bid acceptance -> sale/unsold -> next lot -> completed.

## Consistency
Single-process engine serializes transitions with a mutex. Each event has a monotonic sequence. Later database-backed deployment must execute each bid and settlement under a PostgreSQL row lock / transaction to prevent inconsistencies across instances.

## Security
Current adapter is a **development prototype** and deliberately binds to localhost by default. It has no verified authentication or host authority; do not expose publicly. Production stage requires verified identities, authorization, strict origin policies, room-scoped tokens, rate limits and durable state.

## Failure behavior
A disconnect does not cancel a lot. Clients fetch a fresh snapshot on reconnect. The prototype stores state in RAM and loses it on process restart; durable recovery is M4.
