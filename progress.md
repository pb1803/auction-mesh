# AuctionMesh — current verified progress
Date: 2026-12-17

## Implemented
- C++20 auction rules library with validation and mutex-based event sequence in standalone unit tests.
- C++20 exact branch-and-bound optimizer, budget and role constraints.
- Drogon REST + authenticated room WebSockets; host-only nomination/settlement/finish.
- Persistent PostgreSQL rooms, member sessions, franchises, bids, auction events; SQL transactions lock room rows before mutations.
- 256-bit session tokens held only in browser tab, SHA-256 hashed database session records, 60-second one-use WebSocket tickets.
- Neon `auctionmesh` project in Singapore with both schema migrations applied and restricted `auctionmesh_app` role verified.
- Responsive Next.js create/join/dashboard, live updates, catalog, events and squad recommendations.
- Local Docker Compose configuration, Dockerfile for API and frontend, GitHub Actions.
- Vercel project `auction-mesh` production frontend READY at https://auction-mesh.vercel.app.
- Render Free service `auctionmesh-api-pb1803` linked to Neon; hosted health not yet verified.
- CI run 50031275375 (commit 8808d560): all engine, frontend, server integration and Docker runtime smoke jobs passed.

## Additional tests in next commit
- Eight concurrent bidders, lobby capacity, live joining broadcast and after-process-restart persistence are added. Their status must be verified in the new CI run.

## Caveats
- No hosted end-to-end browser test yet; backend Render build may still be in progress.
- Guest sessions are not recoverable across browser tab closure.
- Single-process room WebSocket fanout; no cross-instance pub/sub.
- Simplified in-process IP throttling, no comprehensive external security audit.
- Server timer automation and advanced load testing remain future tasks.
