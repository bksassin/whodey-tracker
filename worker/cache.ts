// Isolate-memory cache with TTL, in-flight coalescing and stale fallback.
// Optionally mirrors entries into the Workers Cache API (`caches.default`) when it exists,
// so a cold isolate in the same colo can still answer quickly. Under Node (vite dev, Firebase
// Cloud Functions) `caches` is undefined and only the in-memory map is used (per instance,
// lost on cold start).

export interface CacheResult<T> {
  value: T
  fetchedAt: number // epoch ms when the value was produced
  expiresAt: number // epoch ms when this copy stops being fresh (HTTP max-age must not outlive it)
  stale: boolean // true when served past TTL because the fetcher failed
  hit: boolean // true when no upstream call was made for this request
}

interface Entry {
  value: unknown
  fetchedAt: number
  expiresAt: number
}

export const MAX_STALE_MS = 6 * 60 * 60 * 1000 // serve stale up to 6 h when upstream fails
/**
 * Per-team entries (32 teams, ~17 small odds entries each) need far more than one team did. Reads
 * refresh an entry's place, so the least recently used one goes first.
 */
const MAX_ENTRIES = 1500

const store = new Map<string, Entry>()
const inflight = new Map<string, Promise<CacheResult<unknown>>>()
const stats = { hits: 0, misses: 0, stale: 0, coalesced: 0, errors: 0, edgeHits: 0 }

const EDGE_PREFIX = 'https://cache.internal/whodey/'

// `caches.default` is a Workers-only extension of CacheStorage.
function edgeCache(): Cache | null {
  if (typeof caches === 'undefined') return null
  const c = (caches as unknown as { default?: Cache }).default
  return c ?? null
}

async function edgeGet(key: string): Promise<Entry | null> {
  const c = edgeCache()
  if (!c) return null
  try {
    const res = await c.match(EDGE_PREFIX + encodeURIComponent(key))
    if (!res) return null
    return (await res.json()) as Entry
  } catch {
    return null
  }
}

async function edgePut(key: string, entry: Entry): Promise<void> {
  const c = edgeCache()
  if (!c) return
  try {
    // Keep the edge copy for the whole stale window; freshness is decided by entry.expiresAt.
    const res = new Response(JSON.stringify(entry), {
      headers: { 'content-type': 'application/json', 'cache-control': `max-age=${MAX_STALE_MS / 1000}` },
    })
    await c.put(EDGE_PREFIX + encodeURIComponent(key), res)
  } catch {
    /* edge cache is best-effort */
  }
}

function remember(key: string, entry: Entry) {
  if (store.size >= MAX_ENTRIES && !store.has(key)) {
    // Drop the least recently used (Map preserves insertion order; hits re-insert).
    const first = store.keys().next().value
    if (first !== undefined) store.delete(first)
  }
  store.delete(key)
  store.set(key, entry)
}

/**
 * Return a cached value or produce a new one.
 * `ttlSeconds` may be a function of the produced value (e.g. live game TTL depends on state).
 * If the fetcher throws and a copy younger than MAX_STALE_MS exists, the stale copy is returned.
 */
export async function cached<T>(
  key: string,
  ttlSeconds: number | ((value: T) => number),
  fetcher: () => Promise<T>,
  now: () => number = Date.now,
): Promise<CacheResult<T>> {
  let entry = store.get(key)
  if (!entry) {
    const edge = await edgeGet(key)
    if (edge) {
      entry = edge
      remember(key, edge)
      stats.edgeHits++
    }
  }
  if (entry && entry.expiresAt > now()) {
    stats.hits++
    store.delete(key)
    store.set(key, entry)
    return { value: entry.value as T, fetchedAt: entry.fetchedAt, expiresAt: entry.expiresAt, stale: false, hit: true }
  }

  const pending = inflight.get(key)
  if (pending) {
    stats.coalesced++
    return pending as Promise<CacheResult<T>>
  }

  stats.misses++
  const previous = entry
  const p = (async (): Promise<CacheResult<T>> => {
    try {
      const value = await fetcher()
      const t = now()
      const ttl = typeof ttlSeconds === 'function' ? ttlSeconds(value) : ttlSeconds
      const fresh: Entry = { value, fetchedAt: t, expiresAt: t + ttl * 1000 }
      remember(key, fresh)
      void edgePut(key, fresh)
      return { value, fetchedAt: t, expiresAt: fresh.expiresAt, stale: false, hit: false }
    } catch (err) {
      stats.errors++
      if (previous && now() - previous.fetchedAt <= MAX_STALE_MS) {
        stats.stale++
        return { value: previous.value as T, fetchedAt: previous.fetchedAt, expiresAt: previous.expiresAt, stale: true, hit: true }
      }
      throw err
    } finally {
      inflight.delete(key)
    }
  })()
  inflight.set(key, p as Promise<CacheResult<unknown>>)
  return p
}

export function cacheStats() {
  return { ...stats, entries: store.size, inflight: inflight.size }
}

/** Test helper. */
export function clearCache() {
  store.clear()
  inflight.clear()
  for (const k of Object.keys(stats) as (keyof typeof stats)[]) stats[k] = 0
}
