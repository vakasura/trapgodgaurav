# Redis Caching Spike for Dashboard API — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Produce a research spike document with findings, recommended caching strategies, endpoint analysis, and next-steps for adding Redis caching to the dashboard API.

**Architecture:** This is a documentation-only spike. Output is a Markdown findings document at `docs/spikes/redis-caching-dashboard.md`. No production code changes.

**Tech Stack:** Redis (ioredis or redis npm), Next.js API routes, Node.js

---

### Task 1: Create branch and scaffold output file

**Files:**
- Create: `docs/spikes/redis-caching-dashboard.md`

**Step 1: Create and checkout branch**

```bash
git checkout -b canary/efe5373c-spike-on-redis-caching-for-dashboard-api
```

**Step 2: Create directories**

```bash
mkdir -p docs/spikes
```

**Step 3: Scaffold the spike document with all sections**

Create `docs/spikes/redis-caching-dashboard.md` with the following structure:
- Title and executive summary
- Current performance analysis (hypothetical baseline from ticket context)
- Redis caching strategies evaluated
- Endpoint recommendations (which to cache and why)
- Implementation approach with example code
- Effort estimate
- Risks and trade-offs
- Recommended next steps

**Step 4: Commit scaffold**

```bash
git add docs/spikes/redis-caching-dashboard.md
git commit -m "feat: scaffold Redis caching spike document"
```

---

### Task 2: Write performance analysis section

**Files:**
- Modify: `docs/spikes/redis-caching-dashboard.md`

**Step 1: Document current-state bottlenecks**

Fill in the "Current Performance Analysis" section with:
- Typical dashboard API pain points (N+1 queries, aggregations, repeated DB reads)
- Hypothetical baseline metrics table (p50/p95/p99 response times)
- Root cause categories: DB query cost, no memoization, no HTTP caching headers

**Step 2: Commit**

```bash
git add docs/spikes/redis-caching-dashboard.md
git commit -m "docs: add performance analysis section to Redis spike"
```

---

### Task 3: Write Redis strategy research section

**Files:**
- Modify: `docs/spikes/redis-caching-dashboard.md`

**Step 1: Document caching strategies**

Fill in "Caching Strategies Evaluated":
- Cache-aside (lazy loading) — best for read-heavy, infrequently updated data
- Write-through — best for data that must be consistent on write
- TTL-based expiry vs. event-driven invalidation
- Redis data structures to use: STRING (JSON), HASH for partial updates

**Step 2: Commit**

```bash
git add docs/spikes/redis-caching-dashboard.md
git commit -m "docs: add caching strategies research section"
```

---

### Task 4: Write endpoint recommendations section

**Files:**
- Modify: `docs/spikes/redis-caching-dashboard.md`

**Step 1: List candidate endpoints with priority**

Fill in "Recommended Endpoints for Caching":
- High priority: summary/aggregation endpoints (stats, counts, charts data) — TTL 60s
- Medium priority: list endpoints with stable pagination — TTL 30s
- Low/skip: user-specific real-time feeds, mutation endpoints

Include example cache key schema: `dashboard:<userId>:<endpoint>:<params-hash>`

**Step 2: Commit**

```bash
git add docs/spikes/redis-caching-dashboard.md
git commit -m "docs: add endpoint recommendations to Redis spike"
```

---

### Task 5: Write implementation approach with example code

**Files:**
- Modify: `docs/spikes/redis-caching-dashboard.md`

**Step 1: Write implementation approach**

Fill in "Implementation Approach":
- Redis client setup with ioredis (connection pooling, error handling)
- Generic `withCache<T>` helper function
- Example integration in a Next.js API route handler
- Cache invalidation hook on data mutations
- Environment variables needed: `REDIS_URL`, `REDIS_CACHE_TTL_DEFAULT`

Example helper code block:

```typescript
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL!);

export async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached) as T;
  const data = await fetcher();
  await redis.setex(key, ttlSeconds, JSON.stringify(data));
  return data;
}
```

**Step 2: Commit**

```bash
git add docs/spikes/redis-caching-dashboard.md
git commit -m "docs: add implementation approach and example code"
```

---

### Task 6: Write effort estimate, risks, and next steps

**Files:**
- Modify: `docs/spikes/redis-caching-dashboard.md`

**Step 1: Fill in effort estimate table**

| Work item | Estimate |
|-----------|----------|
| Redis infra setup (staging + prod) | 0.5 days |
| `withCache` helper + tests | 0.5 days |
| Instrument top 3 endpoints | 1 day |
| Cache invalidation logic | 0.5 days |
| Monitoring / alerting | 0.5 days |
| **Total** | **3 days** |

**Step 2: Fill in risks**

- Cache stampede under high concurrency → mitigate with probabilistic early expiry or mutex lock
- Stale data served after mutation → mitigate with targeted invalidation
- Redis unavailability → implement fallback to DB with circuit breaker
- Memory pressure → set `maxmemory-policy allkeys-lru`

**Step 3: Fill in next steps recommendation**

Recommend proceeding with implementation sprint. Prioritize top 3 aggregation endpoints. Set up Redis on staging first with Upstash or Railway.

**Step 4: Commit**

```bash
git add docs/spikes/redis-caching-dashboard.md
git commit -m "docs: add effort estimate, risks, and next steps"
```

---

### Task 7: Push branch and create PR

**Step 1: Push branch**

```bash
git push -u origin canary/efe5373c-spike-on-redis-caching-for-dashboard-api
```

**Step 2: Create PR**

```bash
gh pr create \
  --title "Spike on Redis caching for dashboard API" \
  --body "Auto-implemented by Canary from meeting notes."
```

---
