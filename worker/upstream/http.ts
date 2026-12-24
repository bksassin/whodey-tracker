// Shared upstream fetch: fixed User-Agent, 10 s timeout, bounded exponential backoff on
// 429/5xx, and a per-host circuit breaker after repeated 403s (ESPN's edge blocks some UAs).
// IMPORTANT: send no custom headers beyond UA/Accept/Accept-Encoding — ESPN 403s preflight-y requests.

export const DEFAULT_UA = 'Mozilla/5.0 (compatible; FootballFanApp/0.1)'
const TIMEOUT_MS = 10_000
const MAX_RETRIES = 2
const BREAKER_THRESHOLD = 3
const BREAKER_OPEN_MS = 15 * 60 * 1000

export interface UpstreamEnv {
  UPSTREAM_USER_AGENT?: string
}

export class UpstreamError extends Error {
  constructor(
    message: string,
    public status: number,
    public url: string,
  ) {
    super(message)
    this.name = 'UpstreamError'
  }
}

const breaker = new Map<string, { consecutive403: number; openUntil: number }>()

export function breakerState() {
  return Object.fromEntries([...breaker].map(([h, s]) => [h, { ...s, open: s.openUntil > Date.now() }]))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Alternate ESPN host serving the same site API paths; null when there is no known fallback. */
export function fallbackUrl(url: string): string | null {
  const u = new URL(url)
  if (u.host === 'site.api.espn.com') {
    u.host = 'site.web.api.espn.com'
    return u.toString()
  }
  return null
}

export async function fetchUpstream(
  url: string,
  env: UpstreamEnv,
  accept = 'application/json',
): Promise<Response> {
  const host = new URL(url).host
  const b = breaker.get(host)
  if (b && b.openUntil > Date.now()) {
    throw new UpstreamError(`circuit open for ${host}`, 503, url)
  }
  const headers = {
    'User-Agent': env.UPSTREAM_USER_AGENT || DEFAULT_UA,
    Accept: accept,
    'Accept-Encoding': 'gzip',
  }
  let lastErr: unknown = null
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) await sleep(250 * 2 ** (attempt - 1) + Math.random() * 100)
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(url, { headers, signal: ctl.signal })
      if (res.status === 403) {
        // ESPN's edge sometimes 403s a burst on site.api; the same path on site.web.api usually
        // still answers. Try it once before counting the 403 toward the breaker.
        const alt = fallbackUrl(url)
        if (alt) {
          const altRes = await fetch(alt, { headers, signal: ctl.signal }).catch(() => null)
          if (altRes && altRes.ok) {
            breaker.delete(host)
            return altRes
          }
        }
      }
      if (res.status === 403) {
        const s = breaker.get(host) ?? { consecutive403: 0, openUntil: 0 }
        s.consecutive403++
        if (s.consecutive403 >= BREAKER_THRESHOLD) s.openUntil = Date.now() + BREAKER_OPEN_MS
        breaker.set(host, s)
        throw new UpstreamError('upstream 403', 403, url)
      }
      breaker.delete(host)
      if (res.status === 429 || res.status >= 500) {
        lastErr = new UpstreamError(`upstream ${res.status}`, res.status, url)
        continue
      }
      if (!res.ok) throw new UpstreamError(`upstream ${res.status}`, res.status, url)
      return res
    } catch (err) {
      if (err instanceof UpstreamError && (err.status === 403 || (err.status >= 400 && err.status < 500 && err.status !== 429))) throw err
      lastErr = err instanceof UpstreamError ? err : new UpstreamError(err instanceof Error ? err.message : String(err), 504, url)
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr instanceof UpstreamError ? lastErr : new UpstreamError('upstream failed', 502, url)
}

export async function fetchJson(url: string, env: UpstreamEnv): Promise<unknown> {
  const res = await fetchUpstream(url, env)
  return res.json()
}

export async function fetchText(url: string, env: UpstreamEnv, accept = 'text/plain'): Promise<string> {
  const res = await fetchUpstream(url, env, accept)
  return res.text()
}
