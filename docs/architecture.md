# AuctionMesh architecture

```mermaid
flowchart TD
  Browser[Next.js frontend on Vercel] -->|HTTPS REST proxy| API[C++ Drogon on Render]
  Browser <-->|Authenticated WSS ticket + snapshot| API
  API -->|Transactions and room row locks| Database[(Neon PostgreSQL)]
  API -->|Optimize roster| Optimizer[C++20 branch-and-bound]
  Engine[Independent C++20 AuctionEngine] -.->|Shared domain concepts and tested rules| API
```

## Identity and authorization
The host generates a room and receives its own secret. Participants join only before auction begins and receive room-scoped secrets; each has a linked team. Server does not trust client-supplied team IDs and checks host authority for nominate/close/finish. Bearer tokens are SHA-256 hashed in PostgreSQL. Socket tickets are single-use, short-lived and require trusted Origin.

## Transactions and event correctness
A mutating request begins PostgreSQL transaction, validates room membership, locks the room row `FOR UPDATE`, verifies current lot, budget, role and phase, inserts transaction updates and increments room version plus event, then commits. Bid and settlement compete safely under row locking. A room event is pushed over sockets only after commit.

## Network and recovery
Frontend proxies REST to Render via Next.js rewrite, while browser WSS connects directly to Render. Reconnect retrieves persisted snapshot. Cursor-based events support recovery. Host/participant identity is per browser tab via sessionStorage. Initial service uses one instance; cross-instance fanout will need message broker.

## Deployment and resource use
Vercel Hobby for Next.js; Render Free Docker for the C++ API; Neon Free for PostgreSQL. Render /api/health checks liveness without continually waking Neon; /api/ready checks PostgreSQL connection. Use restricted DB role for app traffic and keep DATABASE_URL as server-only environment variable.
