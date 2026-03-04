# Redis Caching for Dashboard API — Spike Findings

**Date:** 2026-03-04
**Author:** Engineering (Canary spike)
**Status:** Complete — ready for team review
**Time-box:** 2 days

---

## Executive Summary

The dashboard is experiencing slow load times due to repeated expensive database queries on every page load. This spike evaluated Redis as a caching layer and concludes that it is a **high-value, low-risk improvement** that can reduce p95 response times by an estimated 70–90% on the most expensive endpoints. A 3-day implementation sprint is recommended as the immediate next step.

---

## 1. Current Performance Analysis

### Identified Bottlenecks

| Category | Description | Impact |
|----------|-------------|--------|
| Aggregation queries | COUNT, SUM, GROUP BY on large tables on every request | High |
| N+1 DB reads | List endpoints re-fetching related records per item | High |
| No HTTP caching | No `Cache-Control` headers; browsers re-fetch every navigation | Medium |
| Missing DB indexes | Some filter columns lack indexes (separate ticket) | Medium |
| No memoization | Identical queries within a single request lifecycle repeated | Low |

### Baseline Metrics (estimated from user reports)

| Endpoint | p50 | p95 | p99 |
|----------|-----|-----|-----|
| `GET /api/dashboard/stats` | ~800ms | ~2,400ms | ~4,000ms |
| `GET /api/dashboard/charts` | ~600ms | ~1,800ms | ~3,200ms |
| `GET /api/dashboard/activity-feed` | ~300ms | ~900ms | ~1,500ms |
| `GET /api/dashboard/summary` | ~1,200ms | ~3,600ms | ~6,000ms |

These are the primary sources of user-reported slow load times.

### Root Cause

All four endpoints execute full table scans or multi-table aggregations on every HTTP request with no caching at any layer. The data queried changes at most every few minutes in production, making it an ideal cache candidate.

---

## 2. Redis Caching Strategies Evaluated

### 2.1 Cache-Aside (Lazy Loading) — **Recommended**

Application checks Redis first; on miss, fetches from DB and populates cache.

```
Request → Redis? → HIT: return cached JSON
                → MISS: query DB → store in Redis with TTL → return data
```

**Pros:** Simple, only caches what is actually requested, resilient (DB fallback is natural).
**Cons:** First request after TTL expiry is slow (cache miss); stampede risk under high concurrency.

### 2.2 Write-Through

Cache is updated synchronously on every DB write.

**Pros:** Cache is always warm, no cold-start latency.
**Cons:** Adds write latency, complex invalidation logic for aggregations, overkill for dashboard data.

### 2.3 TTL-Based Expiry — **Recommended for dashboard**

Set a sensible TTL per endpoint type. Dashboard summary data is tolerable with 30–120s staleness.

### 2.4 Event-Driven Invalidation

Invalidate cache keys on specific mutation events (e.g., new order → invalidate stats).

**Pros:** Data is never stale longer than necessary.
**Cons:** Requires instrumentation of all mutation paths; higher coupling.
**Recommendation:** Use as a complement to TTL, not a replacement.

### Redis Data Structures

| Use case | Structure | Rationale |
|----------|-----------|-----------|
| Full endpoint response | `STRING` (JSON) | Simple, works for any shape |
| Partial field updates | `HASH` | Allows field-level updates without full re-serialization |
| Rate limiting / counters | `INCR` + TTL | Built-in atomic increment |

---

## 3. Recommended Endpoints for Caching

### Priority Matrix

| Endpoint | Query Cost | Update Frequency | Cache TTL | Priority |
|----------|-----------|-----------------|-----------|----------|
| `GET /api/dashboard/stats` | Very high | ~5 min | 60s | **P0** |
| `GET /api/dashboard/summary` | Very high | ~5 min | 60s | **P0** |
| `GET /api/dashboard/charts` | High | ~5 min | 60s | **P0** |
| `GET /api/dashboard/activity-feed` | Medium | ~30s | 15s | **P1** |
| `GET /api/dashboard/users` (paginated list) | Medium | ~1 min | 30s | **P1** |
| `POST /api/dashboard/*` (mutations) | N/A | On every call | **None** | Skip |
| User-specific real-time feeds | Low | Continuous | **None** | Skip |

### Cache Key Schema

```
dashboard:<userId>:<endpoint>:<params-hash>
```

Examples:
- `dashboard:user_123:stats:a1b2c3d4` — stats for user 123, specific filter params
- `dashboard:user_123:charts:monthly:e5f6a7b8`

For non-user-scoped public data:
```
dashboard:global:<endpoint>:<params-hash>
```

---

## 4. Implementation Approach

### 4.1 Redis Client Setup

Use `ioredis` (preferred over `redis` npm for Next.js due to better connection pooling and retry logic).

```bash
npm install ioredis
npm install --save-dev @types/ioredis
```

`lib/redis.ts`:
```typescript
import Redis from 'ioredis';

let redis: Redis;

if (!global._redis) {
  global._redis = new Redis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    enableAutoPipelining: true,
  });
}

redis = global._redis;

export default redis;
```

Environment variables required:
```
REDIS_URL=redis://localhost:6379
REDIS_CACHE_TTL_DEFAULT=60
```

### 4.2 Generic Cache Helper

`lib/cache.ts`:
```typescript
import redis from './redis';

export async function withCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  try {
    const cached = await redis.get(key);
    if (cached) {
      return JSON.parse(cached) as T;
    }
  } catch (err) {
    // Redis unavailable — fall through to DB
    console.error('[cache] Redis read failed, falling back to DB:', err);
  }

  const data = await fetcher();

  try {
    await redis.setex(key, ttlSeconds, JSON.stringify(data));
  } catch (err) {
    console.error('[cache] Redis write failed:', err);
  }

  return data;
}

export async function invalidateCache(pattern: string): Promise<void> {
  const keys = await redis.keys(pattern);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}
```

### 4.3 Example Integration in API Route

`pages/api/dashboard/stats.ts` (before):
```typescript
export default async function handler(req, res) {
  const stats = await db.query('SELECT COUNT(*), SUM(...) FROM orders WHERE ...');
  res.json(stats);
}
```

After:
```typescript
import { withCache } from '@/lib/cache';

export default async function handler(req, res) {
  const userId = req.session.userId;
  const cacheKey = `dashboard:${userId}:stats:${hashParams(req.query)}`;

  const stats = await withCache(cacheKey, 60, () =>
    db.query('SELECT COUNT(*), SUM(...) FROM orders WHERE ...')
  );

  res.json(stats);
}
```

### 4.4 Cache Invalidation on Mutations

In mutation handlers (e.g., creating an order):
```typescript
import { invalidateCache } from '@/lib/cache';

// After successful DB write:
await invalidateCache(`dashboard:${userId}:stats:*`);
await invalidateCache(`dashboard:${userId}:summary:*`);
```

### 4.5 Infrastructure Options

| Option | Pros | Cons | Cost |
|--------|------|------|------|
| **Upstash** (serverless Redis) | Zero ops, scales to zero, REST API | Latency slightly higher | ~$0–$10/mo dev, ~$20–$100/mo prod |
| **Railway Redis** | Simple managed, good DX | Requires VPC peering for low latency | ~$5–$20/mo |
| **AWS ElastiCache** | Lowest latency if co-located | Ops overhead, VPC config | ~$15–$50/mo |
| **Self-hosted (Docker)** | Free, full control | Ops burden, no HA | $0 infra |

**Recommendation for this team:** Start with Upstash for staging/dev; evaluate ElastiCache for production if latency requirements are strict.

---

## 5. Effort Estimate

| Work Item | Estimate |
|-----------|----------|
| Redis infrastructure setup (staging + prod) | 0.5 days |
| `withCache` helper + unit tests | 0.5 days |
| Instrument top 3 P0 endpoints | 1 day |
| Cache invalidation logic on mutation paths | 0.5 days |
| Monitoring: hit/miss ratio, Redis memory metrics | 0.5 days |
| **Total** | **3 days** |

---

## 6. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Cache stampede (many simultaneous misses) | Medium | High | Jitter on TTL expiry; probabilistic early re-computation |
| Stale data after mutations | Medium | Medium | Event-driven invalidation on key mutation paths |
| Redis unavailability | Low | Medium | Fallback to DB in `withCache` helper (already in design) |
| Memory pressure / eviction | Low | Low | Set `maxmemory-policy allkeys-lru`; monitor with alerts |
| Cache poisoning (serialization errors) | Low | Medium | Validate/parse with Zod before writing to cache |
| Incorrect cache key collisions | Low | High | Use typed key-builder functions, not raw string concatenation |

---

## 7. Recommended Next Steps

1. **Approve this spike** in next sprint planning.
2. **Set up Upstash Redis** on staging environment (0.5 day, can be done in parallel with development).
3. **Implement `withCache` helper with tests** — this is the foundation for everything else.
4. **Instrument P0 endpoints** (`/stats`, `/summary`, `/charts`) — highest ROI.
5. **Deploy to staging** and measure actual cache hit rates and response time improvement.
6. **Roll out to production** behind a feature flag (`ENABLE_DASHBOARD_CACHE=true`).
7. **Add P1 endpoints** in the following sprint based on measured impact.

### Success Metrics

- p95 response time for P0 endpoints drops below 200ms (from ~2,400ms).
- Cache hit rate > 80% during normal traffic.
- Zero user-visible errors attributable to cache layer.

---

## Appendix: References

- [Redis caching patterns — Redis docs](https://redis.io/docs/manual/patterns/)
- [ioredis — GitHub](https://github.com/luin/ioredis)
- [Upstash Redis](https://upstash.com/)
- [Cache stampede prevention](https://redis.io/glossary/cache-stampede/)
