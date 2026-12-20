# DraftArena / AuctionMesh — resume bullets (verified only)

Select 3 of these 4 bullets for a company-specific resume. Hosted Redis presence has been verified on Render's free private Key Value service. Do not claim multi-instance *production* deployment, multi-region uptime, or percentage latency improvements; the current two-instance Redis coordination test runs in CI.

1. **Built a C++20 real-time multiplayer auction backend** with Drogon, PostgreSQL row-level locks and atomic bid/settlement transactions, protecting player ownership and franchise budgets under simultaneous bidding.

2. **Implemented Redis-based real-time coordination** using version-checked, TTL-backed snapshot/leaderboard caches, cross-instance Pub/Sub, expiring participant presence and Lua-atomic rate limiting, with graceful PostgreSQL/local fallbacks when Redis is unavailable.

3. **Engineered reliable auction state recovery** with durable event sequencing, server-owned PostgreSQL lot deadlines, exactly-once transactional lot settlement and SQL-backed idempotency keys for retried bid requests.

4. **Developed a C++ branch-and-bound squad optimizer and Next.js dashboard** with WebSocket live bidding, visual franchise analytics, player scouting and exportable leaderboards; automated verification covers an eight-franchise auction, two backend instances, Redis failures and restarts.

## Interview explanation
**Why PostgreSQL?** Strong transactions, foreign keys, row-level locking, owner/budget durability and durable event history. If Redis disappears, an accepted SQL bid remains accepted.

**Why Redis?** Low-latency ephemeral state and notifications shared between instances. TTLs make temporary presence and cache bounded; Lua supplies atomic increment/expiry and versioned CAS. Pub/Sub is deliberately not a durable log.

**How is concurrency safe?** Each room mutation takes \`SELECT ... FOR UPDATE\`. A competing bid observes the previous committed leader/current amount before it can be accepted. The sale, budget deduction, player allocation and event increment occur in a single transaction. Redis cannot override the decision.

**What data structures/algorithms?** Hash tables for franchise/player/session mappings and WebSocket rooms, C++ mutex protection for in-process structures, SQL indexes and a branch-and-bound exact combinatorial squad optimizer with role and budget pruning.

**How was it tested?** GitHub Actions builds engine/frontend/backend/Docker, runs PostgreSQL+Redis integration with two Redis-connected nodes and a Redis-unavailable node, checks eight concurrent bidders and verifies persistence across restarts. A separate local before/after benchmark collects bid latency and read throughput. Report numbers only after the artifact is produced.
