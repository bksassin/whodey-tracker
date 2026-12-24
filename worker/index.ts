// Who Dey Tracker API Worker (Hono). Serves /api/* from ESPN (unofficial) with nflverse and
// Bengals.com RSS. Runs in three places, so keep it free of Workers-only APIs (or guard them):
//   - Cloudflare Worker (wrangler.jsonc; static assets via Workers Assets)
//   - Firebase Cloud Function on Node 22 (functions/src/index.ts, behind Hosting `/api/**` rewrite)
//   - Vite dev server, via the `devApi()` middleware (vite.config.ts)
import { Hono, type Context } from 'hono'
import { cacheStats } from './cache'
import { breakerState, UpstreamError, type UpstreamEnv } from './upstream/http'
import { fixtureNames, loadFixture } from './fixtures'
import type { FixtureRoute } from '../fixtures/index'
import { getBracket } from './services'
import { FIRST_BRACKET_SEASON } from './adapters/bracket'
import { findGame, getInjuries, getLeagueGames, getLive, getNews, getOdds, getOddsHistory, getPregame, getRoster, getSchedule, getSeason, getStandings, TTL, type Sourced } from './services'
import { emptyOddsResponse } from './adapters/odds'
import { emptyPregame } from './adapters/pregame'
import type { CacheResult } from './cache'
import { liveGameSchema } from '../src/lib/schemas'
import { replayIndex, replayLiveGame, replayParamsFrom } from './replay'
import { pushRoutes } from './push/routes'
import type { PushEnv } from './push/sender'
import type { NativePushEnv } from './push/native'
import { apiCors } from './cors'
import { DEFAULT_TEAM_ID, teamById } from '../src/lib/teams'

export const VERSION = '0.1.0'

/** In-progress game: browsers never reuse it, shared caches (Firebase CDN) for at most 10 s. */
export const LIVE_IN_PROGRESS_CACHE = 'public, max-age=0, s-maxage=10'

type Env = UpstreamEnv & {
  /** "true" enables ?sim= fixtures on a deployed Worker (preview only; never set in wrangler.jsonc). */
  ALLOW_FIXTURES?: string
  /** Web Push storage + sender, injected by the Node hosts (Firebase Function, Vite dev). Absent on Cloudflare: alerts off. */
  PUSH?: PushEnv
  /** Android app (FCM) token storage + sender, injected by the Node hosts. Absent on Cloudflare: native alerts off (503). */
  NATIVE_PUSH?: NativePushEnv
}
type C = Context<{ Bindings: Env }>

const app = new Hono<{ Bindings: Env }>()

// CORS for the Android app (origin https://localhost) and `Vary: Origin` on every /api answer.
app.use('/api/*', apiCors)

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

/**
 * Success response. `public` + `max-age` lets browsers and shared caches (Firebase Hosting CDN,
 * which only caches function responses marked public) reuse it for as long as our own copy stays
 * fresh, at most `ttl`. (A fixed max-age would let browsers sit on a copy we kept for only a
 * minute, e.g. the standings right after a final.) `cacheControl`
 * overrides that, e.g. for an in-progress game: browsers always revalidate, the CDN holds 10 s.
 */
function ok<T>(r: CacheResult<Sourced<T>>, ttl: number, cacheControl?: string): Response {
  const maxAge = Math.max(5, Math.min(ttl, Math.ceil((r.expiresAt - Date.now()) / 1000)))
  const headers: Record<string, string> = {
    'cache-control': r.stale ? 'public, max-age=30' : (cacheControl ?? `public, max-age=${maxAge}`),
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
function sim(c: C, route: FixtureRoute, eventId?: string): Response | null {
  const name = c.req.query('sim')
  if (!name) return null
  if (!fixturesAllowed(c.env, c.req.url)) return json({ error: 'fixtures disabled', status: 404 }, 404, { 'cache-control': 'no-store' })
  const shift = c.req.query('simShift') !== '0'
  let hit = loadFixture(name, route, shift)
  if (!hit && route === 'odds') {
    // Fixtures without odds.json answer with an empty season of lines (not a 404).
    const sched = loadFixture(name, 'schedule', shift)
    const season = (sched?.body as { season?: number } | undefined)?.season
    if (sched && typeof season === 'number') hit = { ...sched, body: emptyOddsResponse(season, new Date().toISOString()) }
  }
  if (route === 'pregame' && eventId) {
    // One pregame.json per fixture, for one game; any other game (or a fixture without one) gets an empty answer.
    const body = hit?.body as { eventId?: string } | undefined
    if (!hit || body?.eventId !== eventId) {
      const any = loadFixture(name, 'season', shift)
      if (any) hit = { ...any, body: emptyPregame(eventId, new Date().toISOString(), 'No test data for this game') }
    }
  }
  if (!hit) return json({ error: `unknown fixture '${name}' for ${route}`, status: 404, fixtures: fixtureNames() }, 404)
  return json(hit.body, 200, {
    'cache-control': 'no-store',
    'x-data-source': `fixture:${hit.name}`,
    'x-fixture': 'TEST FIXTURE',
    'x-fixture-now': hit.anchor,
    'x-fetched-at': new Date().toISOString(),
  })
}

/**
 * `?team=<ESPN id>` → that team; absent → the default team (installs from before teams existed);
 * anything else → null (400, before any upstream call or cache entry).
 */
function teamParam(c: C): string | null {
  const q = c.req.query('team')
  if (q === undefined) return DEFAULT_TEAM_ID
  return teamById(q) ? q : null
}
const badTeam = () => json({ error: 'unknown team', status: 400 }, 400, { 'cache-control': 'no-store' })

function currentSeasonGuess(now = new Date()): number {
  // NFL seasons start in August/September; Jan–Jul belong to the previous season year.
  return now.getUTCMonth() < 7 ? now.getUTCFullYear() - 1 : now.getUTCFullYear()
}

/** A route whose only input is the team: fixture, then `?team=` check, then `run`. */
function teamRoute(route: FixtureRoute, run: (env: Env, team: string) => Promise<Response>) {
  return async (c: C): Promise<Response> => {
    const s = sim(c, route)
    if (s) return s
    const team = teamParam(c)
    if (!team) return badTeam()
    return run(c.env ?? {}, team).catch(errorResponse)
  }
}

app.get('/api/season', async (c) => sim(c, 'season') ?? getSeason(c.env ?? {}).then((r) => ok(r, TTL.season), errorResponse))

app.get('/api/schedule', async (c) => {
  const s = sim(c, 'schedule')
  if (s) return s
  const team = teamParam(c)
  if (!team) return badTeam()
  const q = c.req.query('season')
  const season = q ? Number(q) : currentSeasonGuess()
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return json({ error: 'bad season', status: 400 }, 400)
  return getSchedule(c.env ?? {}, season, team).then((r) => ok(r, TTL.schedule), errorResponse)
})

// Betting lines, information only (ESPN core odds, DraftKings). Season defaults to the current one.
app.get('/api/odds', async (c) => {
  const s = sim(c, 'odds')
  if (s) return s
  const team = teamParam(c)
  if (!team) return badTeam()
  const env = c.env ?? {}
  const q = c.req.query('season')
  const season = q ? Number(q) : await getSeason(env).then((r) => r.value.data.year, () => currentSeasonGuess())
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return json({ error: 'bad season', status: 400 }, 400)
  return getOdds(env, season, team).then((r) => ok(r, TTL.odds), errorResponse)
})

app.get('/api/standings', async (c) => sim(c, 'standings') ?? getStandings(c.env ?? {}).then((r) => ok(r, TTL.standings), errorResponse))

// Every NFL game of a season (nflverse games.csv, ESPN abbreviations). Season defaults to the current one.
app.get('/api/league-games', async (c) => {
  const s = sim(c, 'league-games')
  if (s) return s
  const env = c.env ?? {}
  const q = c.req.query('season')
  const season = q ? Number(q) : await getSeason(env).then((r) => r.value.data.year, () => currentSeasonGuess())
  if (!Number.isInteger(season) || season < 2000 || season > 2100) return json({ error: 'bad season', status: 400 }, 400)
  return getLeagueGames(env, season).then((r) => ok(r, TTL.leagueGames), errorResponse)
})

// Playoff bracket for any season since 2002 (?season=YYYY; default this season).
app.get('/api/bracket', async (c) => {
  const s = sim(c, 'bracket')
  if (s) return s
  const env = c.env ?? {}
  const q = c.req.query('season')
  if (q && !(Number(q) >= FIRST_BRACKET_SEASON)) return json({ error: 'bad season', status: 400 }, 400)
  const current = await getSeason(env).then((r) => r.value.data.year, () => currentSeasonGuess())
  const season = q ? Number(q) : current
  if (!Number.isInteger(season) || season < FIRST_BRACKET_SEASON || season > current) return json({ error: 'bad season', status: 400 }, 400)
  return getBracket(env, season).then((r) => ok(r, Math.min(TTL.bracket(r.value.data), 3600)), errorResponse)
})

// The team's closing lines since 1999 (nflverse games.csv; information only). Parsed once per 12 h fill.
app.get('/api/odds-history', teamRoute('odds-history', (env, team) => getOddsHistory(env, team).then((r) => ok(r, TTL.oddsHistoryHttp))))

app.get('/api/live/:eventId', async (c) => {
  const s = sim(c, 'live')
  if (s) return s
  const id = c.req.param('eventId') ?? ''
  if (!/^\d{6,12}$/.test(id)) return json({ error: 'bad event id', status: 400 }, 400)
  const team = teamParam(c)
  if (!team) return badTeam()
  const rp = replayParamsFrom({ replayStart: c.req.query('replayStart'), replaySpeed: c.req.query('replaySpeed'), replayAt: c.req.query('replayAt') })
  if (rp) {
    // REPLAY: the real final (same cached service path, breaker included), time-shifted play by play.
    return getLive(c.env ?? {}, id, team).then((r) => {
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
  return getLive(c.env ?? {}, id, team).then(
    (r) => ok(r, TTL.live(r.value.data), r.value.data.state === 'in' ? LIVE_IN_PROGRESS_CACHE : undefined),
    errorResponse,
  )
})

// Pre-game info for one of the team's games (current or previous season): curated venue, Open-Meteo
// kickoff-hour weather, ESPN FPI predictor. TTL depends on the game (see TTL.pregame).
app.get('/api/pregame/:eventId', async (c) => {
  const id = c.req.param('eventId') ?? ''
  if (!/^\d{6,12}$/.test(id)) return json({ error: 'bad event id', status: 400 }, 400)
  const s = sim(c, 'pregame', id)
  if (s) return s
  const team = teamParam(c)
  if (!team) return badTeam()
  const env = c.env ?? {}
  try {
    const season = await getSeason(env).then((r) => r.value.data.year, () => currentSeasonGuess())
    const game = await findGame(env, id, season, team)
    if (!game) return json({ error: 'unknown event', status: 404 }, 404, { 'cache-control': 'no-store' })
    const r = await getPregame(env, game)
    return ok(r, r.value.ttl)
  } catch (e) {
    return errorResponse(e)
  }
})

app.get('/api/news', teamRoute('news', (env, team) => getNews(env, team).then((r) => ok(r, TTL.news))))

app.get('/api/injuries', teamRoute('injuries', (env, team) => getInjuries(env, team).then((r) => ok(r, TTL.injuries))))

// The team's roster (active, IR/out, suspended, practice squad) with regular-season team leaders. No photos.
app.get('/api/roster', teamRoute('roster', (env, team) => getRoster(env, team).then((r) => ok(r, TTL.rosterAfterGame))))

app.get('/api/health', (c) =>
  json({ ok: true, version: VERSION, cache: cacheStats(), breakers: breakerState(), fixtures: fixtureNames(), time: new Date().toISOString() }, 200, {
    'cache-control': 'no-store',
  }),
)

// Game alerts (Web Push): /api/push/config, /subscribe, /unsubscribe, /test. See worker/push/.
app.route('/api/push', pushRoutes)

app.all('/api/*', () => json({ error: 'not found', status: 404 }, 404))

app.onError((err) => errorResponse(err))

export default app
