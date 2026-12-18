// Who Dey Tracker API Worker (Hono). Serves /api/* from ESPN (unofficial) with nflverse and
// Bengals.com RSS; static assets are served by Workers Assets (wrangler.jsonc).
// Also loaded in dev by the Vite `devApi()` middleware (vite.config.ts) — keep it Node-safe.
import { Hono, type Context } from 'hono'
import { cacheStats } from './cache'
import { breakerState, UpstreamError, type UpstreamEnv } from './upstream/http'
import { fixtureNames, loadFixture } from './fixtures'
import type { FixtureRoute } from '../fixtures/index'
import { getInjuries, getLive, getNews, getSchedule, getSeason, getStandings, TTL, type Sourced } from './services'
import type { CacheResult } from './cache'
import { liveGameSchema } from '../src/lib/schemas'
import { replayIndex, replayLiveGame, replayParamsFrom } from './replay'

export const VERSION = '0.1.0'

type Env = UpstreamEnv & {
  /** "true" enables ?sim= fixtures on a deployed Worker (preview only; never set in wrangler.jsonc). */
  ALLOW_FIXTURES?: string
}
type C = Context<{ Bindings: Env }>

const app = new Hono<{ Bindings: Env }>()

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  })
}

function errorResponse(err: unknown): Response {
  if (err instanceof UpstreamError) {
    return json({ error: err.message, status: err.status }, 502, { 'cache-control': 'no-store' })
  }
  console.error('[api] unexpected error', err)
  return json({ error: 'internal error', status: 500 }, 500, { 'cache-control': 'no-store' })
}

function ok<T>(r: CacheResult<Sourced<T>>, ttl: number): Response {
  const headers: Record<string, string> = {
    'cache-control': `public, max-age=${r.stale ? 30 : ttl}`,
    'x-data-source': r.value.source,
    'x-fetched-at': new Date(r.fetchedAt).toISOString(),
  }
  if (r.stale) headers['x-stale'] = '1'
  return json(r.value.data, 200, headers)
}

/** Fixtures are served only when explicitly allowed, or to a local/dev host. */
export function fixturesAllowed(env: { ALLOW_FIXTURES?: string } | undefined, url: string): boolean {
  if (env?.ALLOW_FIXTURES === 'true') return true
  const host = new URL(url).hostname
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.local')
}

/** `?sim=<fixture>` short-circuit. Returns null when no sim param is present. */
function sim(c: C, route: FixtureRoute): Response | null {
  const name = c.req.query('sim')
  if (!name) return null
  if (!fixturesAllowed(c.env, c.req.url)) return json({ error: 'fixtures disabled', status: 404 }, 404, { 'cache-control': 'no-store' })
  const hit = loadFixture(name, route, c.req.query('simShift') !== '0')
  if (!hit) return json({ error: `unknown fixture '${name}' for ${route}`, status: 404, fixtures: fixtureNames() }, 404)
  return json(hit.body, 200, {
    'cache-control': 'no-store',
    'x-data-source': `fixture:${hit.name}`,
    'x-fixture': 'TEST FIXTURE',
    'x-fixture-now': hit.anchor,
    'x-fetched-at': new Date().toISOString(),
  })
}

function currentSeasonGuess(now = new Date()): number {
  // NFL seasons start in August/September; Jan–Jul belong to the previous season year.
  return now.getUTCMonth() < 7 ? now.getUTCFullYear() - 1 : now.getUTCFullYear()
}

app.get('/api/season', async (c) => sim(c, 'season') ?? getSeason(c.env ?? {}).then((r) => ok(r, TTL.season), errorResponse))

app.get('/api/schedule', async (c) => {
  const s = sim(c, 'schedule')
  if (s) return s
  const q = c.req.query('season')
  const season = q ? Number(q) : currentSeasonGuess()
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return json({ error: 'bad season', status: 400 }, 400)
  return getSchedule(c.env ?? {}, season).then((r) => ok(r, TTL.schedule), errorResponse)
})

app.get('/api/standings', async (c) => sim(c, 'standings') ?? getStandings(c.env ?? {}).then((r) => ok(r, TTL.standings), errorResponse))

app.get('/api/live/:eventId', async (c) => {
  const s = sim(c, 'live')
  if (s) return s
  const id = c.req.param('eventId') ?? ''
  if (!/^\d{6,12}$/.test(id)) return json({ error: 'bad event id', status: 400 }, 400)
  const rp = replayParamsFrom({ replayStart: c.req.query('replayStart'), replaySpeed: c.req.query('replaySpeed'), replayAt: c.req.query('replayAt') })
  if (rp) {
    // REPLAY: the real final (same cached service path, breaker included), time-shifted play by play.
    return getLive(c.env ?? {}, id).then((r) => {
      const final = r.value.data
      if (final.state !== 'post') return json({ error: 'replay needs a finished game', status: 409 }, 409, { 'cache-control': 'no-store' })
      const total = final.drives.reduce((n, d) => n + d.plays.length, 0)
      const now = Date.now()
      const body = replayLiveGame(final, replayIndex(total, rp, now), {
        speed: rp.speed,
        paused: rp.at !== null,
        fetchedAt: new Date(now).toISOString(),
      })
      const v = liveGameSchema.safeParse(body)
      if (!v.success) return json({ error: 'replay build failed', status: 500 }, 500, { 'cache-control': 'no-store' })
      return json(v.data, 200, {
        'cache-control': 'no-store',
        'x-data-source': `${r.value.source}+replay`,
        'x-replay': 'REPLAY',
        'x-fetched-at': new Date(r.fetchedAt).toISOString(),
      })
    }, errorResponse)
  }
  return getLive(c.env ?? {}, id).then((r) => ok(r, TTL.live(r.value.data)), errorResponse)
})

app.get('/api/news', async (c) => sim(c, 'news') ?? getNews(c.env ?? {}).then((r) => ok(r, TTL.news), errorResponse))

app.get('/api/injuries', async (c) => sim(c, 'injuries') ?? getInjuries(c.env ?? {}).then((r) => ok(r, TTL.injuries), errorResponse))

app.get('/api/health', (c) =>
  json({ ok: true, version: VERSION, cache: cacheStats(), breakers: breakerState(), fixtures: fixtureNames(), time: new Date().toISOString() }, 200, {
    'cache-control': 'no-store',
  }),
)

app.all('/api/*', () => json({ error: 'not found', status: 404 }, 404))

app.onError((err) => errorResponse(err))

export default app
