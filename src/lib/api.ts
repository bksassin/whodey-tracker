// Client-side API contract. The Worker (worker/) implements these routes and returns
// exactly the domain types in ./types. Keep this file tiny: it is the seam between UI and data.
// Every response is validated with the shared zod schemas so a version-skewed or proxied
// response becomes a query error (last good data is kept) instead of a render crash.
/** Structural: works with the zod/mini schemas without importing zod's types here. */
type Schema<T> = { safeParse: (x: unknown) => { success: true; data: T } | { success: false } }
import type { InjuryItem, LeagueGames, LiveGame, NewsItem, OddsHistory, OddsResponse, PregameInfo, PushConfig, PushPrefs, Bracket, Roster, Schedule, SeasonInfo, Standings } from './types'
import { replayQuery, type ReplayState } from './replay'
import { API_BASE } from './native'
import {
  injuryListSchema,
  leagueGamesSchema,
  liveGameSchema,
  newsListSchema,
  oddsHistorySchema,
  oddsResponseSchema,
  pregameInfoSchema,
  pushConfigSchema,
  pushOkSchema,
  bracketSchema,
  rosterSchema,
  scheduleSchema,
  seasonInfoSchema,
  standingsSchema,
} from './schemas'

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public url: string,
  ) {
    super(message)
    this.name = 'ApiRequestError'
  }
}

/** Per-request timeout: a hung request must never stall polling (QA M1). */
export const REQUEST_TIMEOUT_MS = 10_000

/** Combine the caller's signal (TanStack cancellation) with our timeout signal. */
function combineSignals(a: AbortSignal | undefined, b: AbortSignal): AbortSignal {
  if (!a) return b
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([a, b])
  const ctl = new AbortController()
  const abort = (s: AbortSignal) => () => ctl.abort(s.reason)
  if (a.aborted) ctl.abort(a.reason)
  else if (b.aborted) ctl.abort(b.reason)
  else {
    a.addEventListener('abort', abort(a), { once: true })
    b.addEventListener('abort', abort(b), { once: true })
  }
  return ctl.signal
}

async function getJson<T>(path: string, schema: Schema<T>, signal?: AbortSignal): Promise<T> {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(new DOMException('timeout', 'TimeoutError')), REQUEST_TIMEOUT_MS)
  let res: Response
  let body: unknown
  try {
    res = await fetch(API_BASE + path, { signal: combineSignals(signal, timeout.signal), headers: { accept: 'application/json' } })
    if (!res.ok) throw new ApiRequestError(`${res.status} ${res.statusText}`, res.status, path)
    body = await res.json()
  } catch (err) {
    // Our timeout fired (and the caller did not cancel): report it as a retryable request error.
    if (timeout.signal.aborted && !signal?.aborted) throw new ApiRequestError('timeout', 0, path)
    throw err
  } finally {
    clearTimeout(timer)
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new ApiRequestError('bad response shape', res.status, path)
  return parsed.data
}

/** POST a JSON body; non-2xx throws ApiRequestError with the status (e.g. 404, 429, 503). */
async function postJson<T>(path: string, payload: unknown, schema: Schema<T>, signal?: AbortSignal, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(new DOMException('timeout', 'TimeoutError')), timeoutMs)
  let res: Response
  let body: unknown
  try {
    res = await fetch(API_BASE + path, {
      method: 'POST',
      signal: combineSignals(signal, timeout.signal),
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new ApiRequestError(`${res.status} ${res.statusText}`, res.status, path)
    body = await res.json()
  } catch (err) {
    if (timeout.signal.aborted && !signal?.aborted) throw new ApiRequestError('timeout', 0, path)
    throw err
  } finally {
    clearTimeout(timer)
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new ApiRequestError('bad response shape', res.status, path)
  return parsed.data
}

/** Simulation mode: `?sim=<fixture>` loads labelled fixtures instead of live data (dev/QA only). */
export function simFixture(): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('sim')
}
function withSim(path: string): string {
  const sim = simFixture()
  if (!sim) return path
  return path + (path.includes('?') ? '&' : '?') + 'sim=' + encodeURIComponent(sim)
}

// Team routes always name the team (`?team=<ESPN id>`); the server answers for the Bengals without it.
const forTeam = (teamId: string) => `team=${encodeURIComponent(teamId)}`

export const api = {
  season: (signal?: AbortSignal) => getJson<SeasonInfo>(withSim('/api/season'), seasonInfoSchema, signal),
  schedule: (teamId: string, season: number, signal?: AbortSignal) =>
    getJson<Schedule>(withSim(`/api/schedule?${forTeam(teamId)}&season=${season}`), scheduleSchema, signal),
  /** The default team's division, AFC, NFC, all 32 teams, and ESPN FPI (null when unavailable). */
  standings: (signal?: AbortSignal) => getJson<Standings>(withSim('/api/standings'), standingsSchema, signal),
  /** Every NFL game of the season (nflverse; ESPN team abbreviations). */
  leagueGames: (season: number, signal?: AbortSignal) =>
    getJson<LeagueGames>(withSim(`/api/league-games?season=${season}`), leagueGamesSchema, signal),
  /** `replay` applies only when it targets this game (REPLAY mode, src/lib/replay.ts). */
  live: (teamId: string, gameId: string, signal?: AbortSignal, replay?: ReplayState | null) => {
    const path = `/api/live/${encodeURIComponent(gameId)}?${forTeam(teamId)}`
    const rq = replay && replay.gameId === gameId ? `&${replayQuery(replay)}` : ''
    return getJson<LiveGame>(withSim(path + rq), liveGameSchema, signal)
  },
  news: (teamId: string, signal?: AbortSignal) => getJson<NewsItem[]>(withSim(`/api/news?${forTeam(teamId)}`), newsListSchema, signal),
  injuries: (teamId: string, signal?: AbortSignal) => getJson<InjuryItem[]>(withSim(`/api/injuries?${forTeam(teamId)}`), injuryListSchema, signal),
  /** The team's roster (ESPN) with regular-season team leaders. */
  roster: (teamId: string, signal?: AbortSignal) => getJson<Roster>(withSim(`/api/roster?${forTeam(teamId)}`), rosterSchema, signal),
  /** Playoff bracket (ESPN) for a season since 2002, with that season's seeds. */
  bracket: (season: number, signal?: AbortSignal) => getJson<Bracket>(withSim(`/api/bracket?season=${season}`), bracketSchema, signal),
  /** Betting lines for the season (information only). */
  odds: (teamId: string, season: number, signal?: AbortSignal) => getJson<OddsResponse>(withSim(`/api/odds?${forTeam(teamId)}&season=${season}`), oddsResponseSchema, signal),
  /** Every game of the team since 1999 with nflverse closing lines (information only). */
  oddsHistory: (teamId: string, signal?: AbortSignal) => getJson<OddsHistory>(withSim(`/api/odds-history?${forTeam(teamId)}`), oddsHistorySchema, signal),
  /** Venue, kickoff-hour weather (Open-Meteo) and ESPN FPI predictor for one of the team's games. */
  pregame: (teamId: string, eventId: string, signal?: AbortSignal) =>
    getJson<PregameInfo>(withSim(`/api/pregame/${encodeURIComponent(eventId)}?${forTeam(teamId)}`), pregameInfoSchema, signal),
  // Game alerts (Web Push). Never sent with ?sim=: subscriptions are real.
  /** Whether the server can send alerts, and its VAPID public key (applicationServerKey). */
  pushConfig: (signal?: AbortSignal) => getJson<PushConfig>('/api/push/config', pushConfigSchema, signal),
  /** Save (or update the prefs of) this browser's subscription. */
  pushSubscribe: (subscription: PushSubscriptionJSON, prefs: PushPrefs, teamId: string) =>
    postJson('/api/push/subscribe', { subscription, prefs, teamId }, pushOkSchema),
  /** Forget a subscription (idempotent). */
  pushUnsubscribe: (endpoint: string) => postJson('/api/push/unsubscribe', { endpoint }, pushOkSchema),
  // Game alerts in the Android app (FCM token instead of a Web Push subscription; same prefs and rules).
  /** Save (or update the prefs of) this phone's FCM token. */
  nativePushSubscribe: (token: string, prefs: PushPrefs, teamId: string) => postJson('/api/push/native/subscribe', { token, prefs, teamId }, pushOkSchema),
  /** Forget a token (idempotent). */
  nativePushUnsubscribe: (token: string) => postJson('/api/push/native/unsubscribe', { token }, pushOkSchema),
}
