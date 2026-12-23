# DraftArena / AuctionMesh — interview and demo guide

## Resume title
**DraftArena — Real-Time Multiplayer Sports Auction & Exact Squad Optimizer**

**Verified stack:** C++20, Drogon, CMake, PostgreSQL 17 / libpq, Redis-protocol Valkey / hiredis, WebSockets, Next.js 15, React 19, TypeScript, Tailwind CSS 4, Docker, GitHub Actions, Playwright.

## Three concise resume bullets
- Engineered a **C++20 Drogon real-time auction backend** with PostgreSQL row locks, atomic player/budget settlement, authenticated WebSockets and idempotent bid processing under simultaneous requests.
- Integrated **Redis-compatible coordination** for version-checked state caches, Pub/Sub, TTL participant presence and Lua-atomic rate limits, with PostgreSQL-authoritative recovery across Redis failure and backend restart.
- Built an **exact branch-and-bound C++ squad optimizer** and interactive Next.js auction dashboard; verified **100/100** deterministic optimizer cases against independent exhaustive search and tested two-instance WebSocket fanout, bidding and recovery.

> Accuracy boundaries: no AI-trained model, real-money payments, hosted multi-instance test, quantified production latency gains or real-world player-performance prediction is claimed.

## 30-second explanation

“DraftArena is a multiplayer sports auction simulator. One person creates an auction and other teams join through a code. Everyone sees live bids over WebSockets and can acquire fictional athletes with a fixed virtual budget. The backend is C++20 with Drogon. PostgreSQL transactions and row-level locks ensure only one team wins a player and budgets cannot go negative. Redis handles ephemeral state, presence and distributed notifications, while a C++ branch-and-bound solver recommends legal squads. I tested the live workflow, Redis outages, simultaneous bidding and the optimizer against an independent exhaustive reference.”

## Two-minute technical explanation

“Clients use Next.js and TypeScript. The front end is a host/guest dashboard with scouting, bid controls, an auction countdown, analytics and CSV results. A room-scoped bearer token authenticates requests. For each mutation, Drogon opens a PostgreSQL transaction and locks the room row with SELECT FOR UPDATE, then checks the deadline, roster size, minimum bid increment and remaining team budget. It inserts an accepted bid and room event in the same transaction; closing a lot also transfers ownership and deducts credits atomically. A unique idempotency key prevents duplicate accepted bids after network retries.

After PostgreSQL commits, the server notifies local WebSockets and publishes a room/version hint on Redis Pub/Sub. Redis does not decide the winner. Redis stores short-lived snapshots, leaderboards, heartbeat presence and rate limits, all of which can be safely rebuilt or bypassed after an outage. Browser clients fetch the latest room state after reconnection and reject lower-version snapshots.

For squad recommendations, the native C++ exact solver explores candidate include/exclude branches, pruning by role deficit, remaining credits and optimistic score. It supports up to 24 candidates; it is not a machine-learning predictor. I wrote a deterministic evaluation with 100 small pools and an independent exhaustive oracle; all cases agreed on the optimal score, feasibility and tie-breaking cost. The service runs on Render with Neon Postgres, a private free Redis-protocol Key Value instance, and a Vercel frontend. Two-instance Redis fanout has been exercised in CI, not in production.”

## The hardest engineering decision: SQL truth vs Redis speed

**Trade-off:** Accepting a bid through Redis cache or Pub/Sub could reduce some coordination overhead, but creates stale-state races, possible lost notifications, duplicate wins and complicated recovery. The chosen system uses a **PostgreSQL room-level lock** as the sole authority, storing the accepted bid, ownership decisions and ordered event history durably. Redis is disposable and best effort. This adds SQL transactions and potentially increases some bid latencies, but correctness under contention and after Redis failure is more important than claiming an unproven throughput win.

## Five likely interviewer questions

1. **How do you stop two teams from winning the same player?** Room row locks serialize operations; settlement, sale assignment and budget deduction commit in one PostgreSQL transaction. A second close sees the room reset and fails.
2. **Why use Redis if PostgreSQL already handles rooms?** Redis only accelerates disposable snapshots and manages presence, rate limits and cross-instance Pub/Sub. It is not required for durable accepted bids.
3. **What if Pub/Sub loses an event?** Each socket obtains a fresh snapshot after reconnect, and connected clients periodically reconcile against versioned PostgreSQL state. The room_events table is the durable event history.
4. **How is the optimization algorithm exact?** It enumerates feasible include/exclude combinations, pruning impossible or inferior subtrees; a 100-case deterministic independent brute-force reference verified the objective and tie-break for bounded inputs. Worst-case complexity remains exponential.
5. **What would you change for 1,000 concurrent users?** First measure PostgreSQL query cost and connection count, add pooled connections and load/soak tests, tune indexes and backpressure, then validate multi-instance production hosting. Avoid asserting results that have not been measured.

## Recruiter-friendly live demo

- **0:00–0:30:** Open [live app](https://auction-mesh.vercel.app), describe the problem and show the landing page.
- **0:30–1:00:** Create a room and open a second incognito session to join as a different franchise.
- **1:00–2:00:** Nominate a player, show countdown, bid from both clients, settle, point out updated budget and ownership.
- **2:00–2:30:** Run the C++ squad optimizer, explain role/budget constraints, then show results and CSV.
- **2:30–3:00:** Show [architecture](architecture.md), [optimizer evaluation](../evals/RESULTS.md) and [CI](https://github.com/pb1803/auction-mesh/actions/workflows/ci.yml).

### Demo limitations to disclose
Render Free can cold-start; if an old session expires, create a fresh isolated room. The host session persists in the current browser's session storage, not a cross-device user account. All credits and player ratings are fictional. Do not run high-volume load tests against the live free hosting.
