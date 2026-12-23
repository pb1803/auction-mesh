# AuctionMesh — Master completion checklist

> Status updated 23 December 2026. Checked boxes indicate implemented milestones with source/test evidence; this checklist is not a production-readiness certification.
> This document is the source of truth for remaining engineering work.

## Phase A — Functional core (complete)
- [x] Initialize owned GitHub monorepo with C++20, Next.js and documentation.
- [x] Implement and unit-test authoritative auction rules in C++20.
- [x] Implement and unit-test exact branch-and-bound squad optimizer.
- [x] Build Drogon REST API and room-scoped WebSocket server.
- [x] Persist player sales, budgets, sessions and room event sequence in PostgreSQL.
- [x] Serialize simultaneous bids and settlements with room-level SQL row locks.
- [x] Validate bid increments, franchise budget and roster capacity.
- [x] Implement host-only nomination, lot closing and auction completion.
- [x] Allow 2–8 franchise owners per private room, lobby-only joining.
- [x] Create room-scoped 256-bit session tokens; store hashes, not plaintext.
- [x] Use short-lived, single-use WebSocket authentication tickets.
- [x] Verify event fanout, eight simultaneous bids and persistent restart recovery.
- [x] Expose squad optimizer API and frontend recommendation view.

## Phase B — Deployment and verification (complete)
- [x] Apply three additive database migrations to existing Neon project (PostgreSQL 17, Singapore).
- [x] Create restricted read/write PostgreSQL application role.
- [x] Package complete local development stack with Docker Compose.
- [x] Compile and smoke-test production Drogon Docker image in CI.
- [x] Deploy Next.js site to Vercel: https://auction-mesh.vercel.app.
- [x] Deploy C++20 Docker service to Render Free in Singapore.
- [x] Confirm Vercel landing page returns HTTP 200.
- [x] Confirm /api/health and /api/ready return HTTP 200 via Vercel proxy.
- [x] Test public create/join/nominations, host authorization, bids, settlement and optimizer over HTTPS.
- [x] Test live WebSocket frames over WSS with both host and guest.
- [x] Verify latest expanded 8-player/restart CI integration tests and prior full Docker CI run.

## Phase C — Frontend v2 (first implementation complete)
- [x] Remove former green-oriented UI and apply a distinct neutral/indigo/orange sports-analytics theme.
- [x] Install Tailwind CSS v4, Radix primitives and shadcn-style local UI components.
- [x] Add responsive entrance screen with create/join and invite-link prefill.
- [x] Add desktop sidebar and mobile navigation.
- [x] Build dramatic live auction player spotlight and bid controls.
- [x] Add custom bid dialog and toast feedback.
- [x] Add sortable/searchable player catalog with role filters and profile dialogs.
- [x] Add franchise standings and rosters with spend/utilization indicators.
- [x] Add Recharts budget and roster analytics.
- [x] Add live/final results ranking, shareable summaries and CSV export.
- [x] Add C++ optimizer strategy panel, room share modal and event activity feed.
- [x] Add light theme by default and optional dark theme.
- [x] Complete Next.js production build/typecheck.
- [x] Review real browser screenshots at desktop (1440px) and phone-width responsive (390px) layouts.
- [x] Automate public browser room creation, franchise joining, player nomination, bidding, settlement, analytics, results and dark theme in Chromium.
- [ ] Review tablet-width screenshots and test real Android/iOS touch devices.
- [ ] Complete keyboard navigation, focus sequence and screen reader audit.
- [ ] Test Chrome, Firefox, Edge and mobile Safari manually.
- [ ] Test degraded networks, Render cold starts and background-tab recovery.
- [ ] Add interaction tests for key frontend user journeys.

## Phase D — Product completeness (next priorities)
- [ ] Integrate standalone C++ domain engine rules directly into the SQL-backed API to avoid duplicated rule implementations.
- [x] Implement PostgreSQL-authoritative lot deadlines, a frontend countdown and transactional automatic lot closure.
- [ ] Add configurable franchise budgets, roster size, bid increments and role constraints.
- [ ] Add host-managed player pool creation, CSV import and validation.
- [ ] Add persistent account/recovery flow for room hosts and invited participants.
- [ ] Add host controls for pause/resume, auction reset/abort and audit-safe state changes.
- [ ] Add richer franchise roster views and multi-team comparison.
- [x] Add final results view with rankings, best-value picks and shareable summary.
- [ ] Add server-side pagination/limits for large event and player pools.
- [ ] Improve empty/loading/error/reconnect interfaces using tested designs.
- [x] Validate current exact optimizer against independent exhaustive search and a simple greedy comparator on 100 seeded cases (future customizable constraints remain open).

## Phase E — Interview-ready quality gate
- [ ] Concurrency/load test at 8 users and simulated 50–200 simultaneous requests.
- [ ] Test auth abuse, WebSocket origin rejection, rate limits and input fuzzing.
- [ ] Implement durable application logs, request IDs and basic performance dashboard.
- [ ] Implement backup/restore drill and migration rollback procedure.
- [ ] Lock dependency versions, review vulnerabilities and add CI security scanning.
- [ ] Measure latency, database query cost, cold start and memory usage on free tiers.
- [x] Create Mermaid architecture diagram, fictional demo workflow and recruiter/interview walkthrough.
- [x] Write professional README case study: race serialization, SQL locks, optimization complexity, Redis trade-offs and verified evaluation results.
- [x] Public-hosted HTTPS/WSS end-to-end acceptance test.
- [x] Chromium desktop + phone-width responsive acceptance test.
- [ ] Final accessibility, real-device mobile browser and load/security acceptance checks.

## Optional advanced roadmap
- [ ] Operate multiple hosted C++ server replicas and verify Redis Pub/Sub production fanout (two-instance CI is already passing).
- [ ] Spectator-only view, replay timeline and exportable auction history.
- [ ] Conflict-free draft queue and configurable nomination policy.
- [ ] Live presentation mode with projector-friendly auction stage.

## Hosting boundaries
Vercel Hobby frontend; Render Free C++ Docker backend; Neon Free PostgreSQL.
The free tiers can sleep and have usage limits. No paid infrastructure is required for the current demonstration, but uptime and scaling are not guaranteed.
The auction uses fictional players and virtual credits only; no betting, actual payouts or real-money transactions.

## Verified browser evidence
- [x] [Browser UI suite](https://github.com/pb1803/auction-mesh/actions/runs/50075872866) — desktop and 390px responsive Chromium, room entry, host nomination, guest bidding, settlement, analytics, results and dark mode. Nine screenshot artifacts are attached to the run.
- [x] [Four-job baseline CI](https://github.com/pb1803/auction-mesh/actions/runs/50075872823) — C++ engine, server integration, frontend production build and Docker smoke all green.
- [x] [Hosted production smoke](https://github.com/pb1803/auction-mesh/actions/runs/50073302145) — public Vercel/Render/Neon HTTPS and WSS end-to-end tests green.


## Phase F — Redis coordination and reliability (2026-12-20)
- [x] Inspect existing GitHub monorepo and preserve working C++/PostgreSQL/Next.js implementation.
- [x] Add optional C++ hiredis coordination abstraction with server-only environment configuration.
- [x] Implement version-checked, monotonic, TTL-backed room snapshot caching.
- [x] Cache read-heavy leaderboards with the same PostgreSQL version guard.
- [x] Implement Redis Pub/Sub post-commit notices to multiple C++ WebSocket instances.
- [x] Add expiring online presence keys and authenticated live presence endpoint.
- [x] Add Redis Lua-atomic rate limiting with conservative local fallback on outage.
- [x] Add PostgreSQL-driven absolute lot deadlines and automatic exactly-once settlement.
- [x] Add bid idempotency keys persisted atomically with successful bids.
- [x] Add required indexes and additive database migration 003.
- [x] Verify two C++ backend instances, WebSocket fanout, Redis outages, and versioned state recovery.
- [x] Verify rate limits, participant presence, expiry, duplicate submissions and budget conservation.
- [x] Add reproducible before/after synthetic latency and throughput benchmarks; retain raw data artifacts.
- [x] Preserve light/indigo/orange frontend and add countdown and reconnect reconciliation.
- [x] Update architecture, Redis failure contract, API/setup docs and verified resume bullets.
- [x] Provision free Redis-protocol compatible Render Key Value on the internal Singapore network and connect it to the C++ backend.
- [x] Verify real production Redis presence, WSS, idempotency, expiry metadata and leaderboard in hosted smoke test.
- [ ] Demonstrate cross-instance Pub/Sub with multiple hosted C++ instances (tested on two instances in CI).
- [ ] Add native Redis TLS if the chosen provider is TLS-only.
- [ ] Benchmark under several runs with varying concurrency, host cold-starts and load patterns.
- [ ] Introduce PostgreSQL connection pooling and measured SQL query improvements.
- [ ] Support configurable auction durations and host pause/resume.
- [ ] Extend security, frontend accessibility and cross-browser tests.
- [ ] Unify standalone C++ rule engine and transactional SQL-backed runtime validations.


## Phase G — Resume MVP finalization (2026-12-23)
- [x] Audit current repository, CI, public deployment and known limitations without recreating working code.
- [x] Extend C++ optimization evaluation with 100 seeded cases and a separate exhaustive-search reference.
- [x] Record verified 100/100 exact solver oracle agreement; include transparent greedy comparator.
- [x] Publish reproducible CMake/CTest evaluation, per-case CSV CI artifact and methodology under evals/.
- [x] Document both measured Redis before/after benchmark runs, including slower write-path observations.
- [x] Replace stale README with project positioning, system diagram, evaluation, setup, usage, architecture and limitations.
- [x] Correct outdated optimizer and persistence documentation.
- [x] Prepare a concise resume package, interview explanations and questions.
- [x] Capture actual hosted landing/dashboard/mobile/results images and publish five persistent PNGs in docs/screenshots/.
- [x] Re-run real hosted desktop/390px browser test, including post-settlement SQL recovery, with green result.
- [x] Re-run C++ engine, backend integration, frontend and Docker CI on final code.
- [ ] Run formal accessibility/security audits, real-device Safari and cross-browser testing (not MVP blockers).
- [ ] Acquire stable long-running hosting / observability for production-grade uptime (not needed for a free-tier demo).
