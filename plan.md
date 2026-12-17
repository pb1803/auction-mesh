# AuctionMesh — implementation plan
Updated: 2026-12-17

## Product
Real-time multiplayer cricket-style auction with host-controlled rooms, budgets, player nominations, authoritative bids, event replay, and post-auction squad comparison. This is a software engineering portfolio project, not a betting or real-money product.

## Architecture
- apps/web: Next.js App Router, TypeScript, CSS.
- apps/server: Drogon C++20 REST/WebSocket adapter.
- packages/engine: independent C++20 game rules library.
- database: PostgreSQL DDL and seed workflow.
- CI: GitHub Actions build and run C++ engine tests and build frontend.

## Domain invariants
1. All bid validation happens server-side; clients never assign winners.
2. The current bid must exceed previous bid by minimum increment and fit bidder budget.
3. Team cannot bid beyond roster capacity; one bid wins when the host closes the lot.
4. A member cannot bid against their own leading bid.
5. A sold player cannot be auctioned again.
6. Concurrent requests are serialized by a mutex, generating monotonic event sequence numbers.
7. Client reconnect uses room snapshots; persistence and multi-instance fan-out are subsequent stages.

## Milestones
- [x] M0 repository and docs
- [x] M1 independent C++ auction engine, tests
- [x] M2 REST/WebSocket server adapter skeleton
- [x] M3 responsive Next.js frontend foundation
- [ ] M4 persistent room/session state with Neon PostgreSQL (schema committed)
- [ ] M5 server-side identity/authentication and authorization
- [ ] M6 actual realtime multi-client integration tests
- [ ] M7 constrained optimization algorithm and benchmark
- [ ] M8 deployment and end-to-end demo

## First engineering review
Check C++ build + tests in GitHub Actions, frontend build, WebSocket event contracts, and database transaction design. Only provision Render/Vercel/Neon after green CI.

## Security requirements
Never trust client-submitted owner/admin privileges. Add room member sessions and server-issued credentials before internet exposure. Define explicit origins, TLS and rate limits. Use PostgreSQL transactions and unique constraints before production deployment.

## Non-goals
Payments, gambling, real player likenesses, LLM predictions, Kubernetes, complex microservice deployment.
