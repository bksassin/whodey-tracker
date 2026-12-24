// Route data producers: upstream fetch → adapter → zod-validated domain object, cached.
// Team-specific producers take `teamId` (default DEFAULT_TEAM_ID, the Bengals) and MUST put it in
// their cache key: a key without the team would hand one team's data to another team's fans.
// League-wide data (season, standings, league games, bracket) and per-game data that reads the same
// for both sides (live, pregame, kickoff weather) is shared.
import type { Bracket, Game, GameOdds, KickoffWeather, LeagueGames, OddsHistory, LiveGame, NewsItem, InjuryItem, OddsResponse, PregameInfo, Predictor, Roster, Schedule, SeasonInfo, Standings, TeamFpi } from '../src/lib/types'
import { RECENT_GAME_MS, recentlyPlayed, scheduleCatchingUp, STATS_LAG_MS } from '../src/lib/afterGame'
import { DEFAULT_TEAM_ID } from '../src/lib/teams'
import {
  gameOddsSchema,
  injuryListSchema,
  leagueGamesSchema,
  oddsHistorySchema,
  oddsResponseSchema,
  pregameInfoSchema,
  bracketSchema,
  rosterSchema,
  liveGameSchema,
  newsListSchema,
  scheduleSchema,
  seasonInfoSchema,
  standingsSchema,
} from '../src/lib/schemas'
import { cached, type CacheResult } from './cache'
import { espn } from './upstream/espn'
import { nflverse } from './upstream/nflverse'
import { rss } from './upstream/rss'
import { UpstreamError, type UpstreamEnv } from './upstream/http'
import {
  bothSidesFromScoreboard,
  gamesFromSchedule,
  injuriesFromEspn,
  leagueJustPlayed,
  liveBroadcastsFor,
  liveGameFromSummary,
  newsFromEspn,
  recordFromEspn,
  seasonFromScoreboard,
  standingsFromEspn,
  fpiFromEspn,
} from './adapters/espn'
import { leagueGamesFromNflverse, oddsHistoryFromNflverse, scheduleFromNflverse } from './adapters/nflverse'
import { overlaySeason } from './adapters/odds-history-overlay'
import { buildOddsResponse, oddsFromEspn } from './adapters/odds'
import { mergeNews, newsFromRss } from './adapters/rss'
import { clubFeed } from '../src/lib/clubSites'
import { buildPregame, planWeather, predictorFromEspn, venueForGame, weatherFromOpenMeteo } from './adapters/pregame'
import { openMeteo } from './upstream/openmeteo'
import { bracketComplete, bracketFromEspn } from './adapters/bracket'
import { depthFromEspn, joinLeaders, leaderFromAthlete, rawLeadersFromEspn, rosterFromEspn, type LeaderAthlete, type RawLeader } from './adapters/roster'
import { arr, type Raw } from './adapters/util'

export const TTL = {
  season: 3600,
  schedule: 900,
  standings: 600,
  /** ESPN FPI (own cache entry; a failure only nulls `fpi` in /api/standings). */
  fpi: 6 * 3600,
  leagueGames: 3600,
  /** The team's closing-line history since 1999 (nflverse; one parse per fill). */
  oddsHistory: 12 * 3600,
  /** nflverse games.csv (~2 MB, whole league): shared so several teams' histories need one download. */
  gamesCsv: 900,
  /** Playoff bracket: a finished season never changes (30 days); live games 1 min; otherwise 15 min. */
  bracket: (b: Bracket) => (bracketComplete(b) ? 30 * 86400 : b.games.some((g) => g.state === 'in') ? 60 : 900),
  /** Merged view (nflverse + this season from ESPN/Open-Meteo); short so new finals appear the same day. */
  oddsHistoryMerged: 900,
  /** Browser/CDN max-age for /api/odds-history. */
  oddsHistoryHttp: 900,
  news: 900,
  injuries: 900, // who sits out is announced about 90 minutes before kickoff
  /** Roster and team leaders (ESPN); rosters move a few times a week. */
  roster: 6 * 3600,
  /** Roster served without leaders (leaders call failed): retry sooner. */
  rosterPartial: 1800,
  /** Within 24 h of the team's kickoff: season leaders update late, so check every 30 min. */
  rosterAfterGame: 1800,
  live: (g: LiveGame) => (g.state === 'in' ? 15 : g.state === 'pre' ? 60 : 3600),
  /** Whole /api/odds response; 5 min while a game is in progress or some games failed. */
  odds: 900,
  oddsShort: 300,
  /** Per-game odds in the worker cache: finals rarely change, so ~17 upstream calls happen rarely. */
  oddsGame: (g: Game, found: boolean) => (g.state === 'post' ? (found ? 7 * 86400 : 86400) : g.state === 'in' ? 300 : 900),
  /**
   * Pre-game info: final 7 days (1 day while the weather archive has not caught up), upcoming
   * within 48 h (or in progress) 30 min, further out 3 h; 5 min when a call failed.
   */
  pregame: (g: Game, p: { degraded: boolean; weatherPending: boolean }, now = Date.now()) =>
    p.degraded ? 300 : g.state === 'post' ? (p.weatherPending ? 86400 : 7 * 86400) : Date.parse(g.date) - now <= 48 * 3600_000 ? 1800 : 3 * 3600,
} as const

export interface Sourced<T> {
  data: T
  source: string
}

/** Validate against the domain schema; a mismatch means the adapter/upstream drifted. */
function validate<T>(schema: { safeParse: (x: unknown) => { success: boolean; data?: unknown; error?: unknown } }, value: T, what: string): T {
  const r = schema.safeParse(value)
  if (!r.success) {
    console.error(`[contract] ${what} failed validation`, r.error)
    throw new UpstreamError(`${what}: upstream shape changed`, 502, what)
  }
  return r.data as T
}

const nowIso = () => new Date().toISOString()

/** The whole-league nflverse games file, shared by every team's schedule fallback and odds history. */
const gamesCsv = (env: UpstreamEnv): Promise<string> => cached('nflverse:games-csv', TTL.gamesCsv, () => nflverse.gamesCsv(env)).then((r) => r.value)

/**
 * This week's NFL games from both sides, for the alert watcher. One small request covers the whole
 * league; re-read every minute around a game, else every 5.
 */
export function getNflGames(env: UpstreamEnv): Promise<CacheResult<Game[]>> {
  const ttl = (games: Game[]) => {
    const now = Date.now()
    return games.some((g) => g.state === 'in' || (g.state === 'pre' && Date.parse(g.date) - now <= 45 * 60_000)) ? 60 : 300
  }
  return cached('nfl-games', ttl, async () => bothSidesFromScoreboard(await espn.scoreboard(env)))
}

export function getSeason(env: UpstreamEnv): Promise<CacheResult<Sourced<SeasonInfo>>> {
  return cached('season', TTL.season, async () => {
    const sb = await espn.scoreboard(env)
    return { data: validate(seasonInfoSchema, seasonFromScoreboard(sb, nowIso()), 'season'), source: 'espn' }
  })
}

async function espnSchedule(env: UpstreamEnv, season: number, teamId: string): Promise<Schedule> {
  const [pre, reg, post, team] = await Promise.allSettled([
    espn.teamSchedule(env, season, 1, teamId),
    espn.teamSchedule(env, season, 2, teamId),
    espn.teamSchedule(env, season, 3, teamId),
    espn.team(env, teamId),
  ])
  if (reg.status === 'rejected') throw reg.reason
  const regRaw = reg.value as Raw
  const games: Game[] = [
    ...(pre.status === 'fulfilled' ? gamesFromSchedule(pre.value, 'pre', teamId) : []),
    ...gamesFromSchedule(regRaw, 'reg', teamId),
    ...(post.status === 'fulfilled' ? gamesFromSchedule(post.value, 'post', teamId) : []),
  ]
  // De-duplicate by id (defensive: ESPN has returned overlapping season types before).
  const byId = new Map(games.map((g) => [g.id, g]))
  const sorted = [...byId.values()].sort((a, b) => a.date.localeCompare(b.date))
  // The team endpoint always describes the CURRENT season; only use it for that season.
  const requestedIsCurrent = Number(regRaw?.season?.year) === season
  const teamRaw = team.status === 'fulfilled' && requestedIsCurrent ? team.value : null
  const byeWeek = typeof regRaw?.byeWeek === 'number' && regRaw.byeWeek > 0 ? regRaw.byeWeek : null
  if (!arr(regRaw?.events).length) throw new UpstreamError('espn schedule empty', 502, 'schedule')
  return {
    season,
    byeWeek,
    record: requestedIsCurrent ? recordFromEspn(regRaw, teamRaw) : recordFromEspn({ team: {} }, null),
    games: sorted,
    source: 'espn',
    fetchedAt: nowIso(),
  }
}

export function getSchedule(env: UpstreamEnv, season: number, teamId: string = DEFAULT_TEAM_ID): Promise<CacheResult<Sourced<Schedule>>> {
  return cached(`schedule:${teamId}:${season}`, (v: Sourced<Schedule>) => (scheduleCatchingUp(v.data) ? 60 : TTL.schedule), async () => {
    try {
      const s = await espnSchedule(env, season, teamId)
      return { data: validate(scheduleSchema, s, 'schedule'), source: 'espn' }
    } catch (espnErr) {
      // Fallback: nflverse games.csv (regular + postseason only, no TV, no preseason).
      console.warn('[schedule] ESPN failed, falling back to nflverse', espnErr)
      const csv = await gamesCsv(env)
      const s = scheduleFromNflverse(csv, season, Date.now(), nowIso(), teamId)
      if (!s.games.length) throw espnErr
      return { data: validate(scheduleSchema, s, 'schedule(nflverse)'), source: 'nflverse' }
    }
  })
}

/** ESPN FPI by team id for `season` (1-2 core calls), cached 6 h on its own. */
export function getFpi(env: UpstreamEnv, season: number): Promise<CacheResult<Record<string, TeamFpi>>> {
  return cached(`fpi:${season}`, TTL.fpi, async () => {
    const first = (await espn.powerIndex(env, season)) as Raw
    const pages: Raw[] = [first]
    const count = Number(first?.pageCount) || 1
    if (count > 1) pages.push(await espn.powerIndex(env, season, 2))
    const fpi = fpiFromEspn(pages)
    if (!Object.keys(fpi).length) throw new UpstreamError('espn fpi empty', 502, 'fpi')
    return fpi
  })
}

export function getStandings(env: UpstreamEnv): Promise<CacheResult<Sourced<Standings>>> {
  // Shared by every team. A partial copy (NFC or FPI missing) is kept only 2 min so the gap heals
  // quickly; for a few hours after any game goes final, 1 min, because ESPN's standings lag finals.
  let justPlayed = false
  return cached('standings', (v: Sourced<Standings>) => (justPlayed ? 60 : v.data.nfc.length && v.data.fpi ? TTL.standings : 120), async () => {
    const [afc, nfc, board] = await Promise.allSettled([espn.standingsAfc(env), espn.standingsNfc(env), espn.scoreboard(env)])
    if (afc.status === 'rejected') throw afc.reason
    if (nfc.status === 'rejected') console.warn('[standings] NFC failed', nfc.reason)
    const base = standingsFromEspn(afc.value, nowIso())
    const fpi = await getFpi(env, base.season).then(
      (r) => r.value,
      (e) => {
        console.warn('[standings] FPI failed', e)
        return null
      },
    )
    const s = standingsFromEspn(afc.value, base.fetchedAt, { nfc: nfc.status === 'fulfilled' ? nfc.value : null, fpi })
    const source = ['espn', nfc.status === 'rejected' ? '(no nfc)' : '', fpi ? '+fpi' : ''].join('')
    justPlayed = board.status === 'fulfilled' && leagueJustPlayed(board.value as Raw, Date.now(), RECENT_GAME_MS)
    return { data: validate(standingsSchema, s, 'standings'), source }
  })
}

/**
 * Playoff bracket for `season`: ESPN postseason weeks 1-5 (Pro Bowl dropped) plus that season's
 * AFC/NFC standings for the seeds. A missing week or conference only leaves that part out.
 */
export function getBracket(env: UpstreamEnv, season: number): Promise<CacheResult<Sourced<Bracket>>> {
  return cached(`bracket:v2:${season}`, (v: Sourced<Bracket>) => TTL.bracket(v.data), async () => {
    const weeks = await Promise.allSettled([1, 2, 3, 4, 5].map((w) => espn.postseasonWeek(env, season, w)))
    const boards = weeks.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
    if (!boards.length) throw weeks[0]?.status === 'rejected' ? weeks[0].reason : new UpstreamError('espn postseason empty', 502, 'bracket')
    const [afc, nfc] = await Promise.allSettled([espn.standingsFor(env, season, 8), espn.standingsFor(env, season, 7)])
    const b = bracketFromEspn(
      season,
      boards,
      afc.status === 'fulfilled' ? afc.value : null,
      nfc.status === 'fulfilled' ? nfc.value : null,
      nowIso(),
    )
    const partial = boards.length < 5 || afc.status === 'rejected' || nfc.status === 'rejected'
    return { data: validate(bracketSchema, b, 'bracket'), source: partial ? 'espn(partial)' : 'espn' }
  })
}

/** Every NFL game of `season` from nflverse games.csv (results for the whole league). */
export function getLeagueGames(env: UpstreamEnv, season: number): Promise<CacheResult<Sourced<LeagueGames>>> {
  return cached(`league-games:${season}`, TTL.leagueGames, async () => {
    const csv = await gamesCsv(env)
    const lg = leagueGamesFromNflverse(csv, season, nowIso())
    if (!lg.games.length) throw new UpstreamError(`nflverse has no games for ${season}`, 502, 'league-games')
    return { data: validate(leagueGamesSchema, lg, 'league-games'), source: 'nflverse' }
  })
}

/** Every regular-season and playoff game of the team since 1999 with nflverse closing lines. */
function getOddsHistoryBase(env: UpstreamEnv, teamId: string): Promise<CacheResult<Sourced<OddsHistory>>> {
  return cached(`odds-history:${teamId}`, TTL.oddsHistory, async () => {
    const csv = await gamesCsv(env)
    const h = oddsHistoryFromNflverse(csv, nowIso(), teamId)
    if (!h.games.length) throw new UpstreamError('nflverse has no games for the team', 502, 'odds-history')
    return { data: validate(oddsHistorySchema, h, 'odds-history'), source: 'nflverse' }
  })
}

/**
 * Kickoff-hour weather for one final game, weather only (no predictor call). Archive first,
 * forecast API while the archive lags. Null for domes, unknown venues or when Open-Meteo has nothing yet.
 */
function getKickoffWeather(env: UpstreamEnv, game: Game): Promise<CacheResult<{ weather: KickoffWeather | null }>> {
  return cached(`kickoff-weather:${game.id}`, (v: { weather: KickoffWeather | null }) => (v.weather ? 30 * 86400 : 6 * 3600), async () => {
    const venue = venueForGame(game)
    const plan = planWeather(game, venue, Date.now())
    if (plan.fetch !== 'archive' || !venue || !plan.day || venue.roof !== 'outdoor') return { weather: null }
    const get = async (kind: 'forecast' | 'archive') => weatherFromOpenMeteo(await openMeteo.hourly(env, kind, venue.lat, venue.lon, plan.day!), game.date, false)
    const weather = (await get('archive').catch(() => null)) ?? (await get('forecast').catch(() => null))
    return { weather }
  })
}

/**
 * Odds history with the current season's gaps filled: ESPN scores and DraftKings lines where
 * nflverse has not caught up yet, Open-Meteo kickoff weather for outdoor finals. Any part that
 * fails leaves the nflverse rows as they are.
 */
export function getOddsHistory(env: UpstreamEnv, teamId: string = DEFAULT_TEAM_ID): Promise<CacheResult<Sourced<OddsHistory>>> {
  return cached(`odds-history:merged:${teamId}`, TTL.oddsHistoryMerged, async () => {
    const base = (await getOddsHistoryBase(env, teamId)).value.data
    try {
      const season = (await getSeason(env)).value.data.year
      const sched = (await getSchedule(env, season, teamId)).value.data
      const games = sched.games.filter((g) => g.seasonType !== 'pre' && g.status !== 'canceled')
      const odds = await getOdds(env, season, teamId).then((r) => r.value.data.games, () => null)
      const finals = games.filter((g) => g.state === 'post')
      const rows = new Map(base.games.filter((r) => r.season === season).map((r) => [r.id, r]))
      const needWeather = finals.filter((g) => {
        const r = rows.get(g.id)
        return r && r.tempF == null && r.windMph == null && r.roof !== 'dome' && r.roof !== 'closed'
      })
      const weatherList = await mapLimit(needWeather, 2, (g) => getKickoffWeather(env, g).then((r) => r.value.weather, () => null))
      const weather = new Map(needWeather.map((g, i) => [g.id, weatherList[i] ?? null]))
      const roof = new Map(games.map((g) => [g.id, venueForGame(g)?.roof ?? null]))
      const { history, counts } = overlaySeason(base, { season, games, odds, weather, roof }, teamId)
      const touched = counts.scores + counts.lines + counts.weather > 0
      return { data: validate(oddsHistorySchema, history, 'odds-history'), source: touched ? 'nflverse+espn+open-meteo' : 'nflverse' }
    } catch (e) {
      console.warn('[odds-history] season overlay failed; serving nflverse only', e)
      return { data: base, source: 'nflverse' }
    }
  })
}

/** A live game plus its TV list from each side (everything else reads the same for both teams' fans). */
type LiveEntry = Sourced<LiveGame> & { tv: Record<string, LiveGame['broadcasts']> }

/**
 * One game, live or final. One shared copy (and one upstream poll) however many teams' fans watch
 * it; `teamId` only picks which side's local TV listings are returned.
 */
export async function getLive(env: UpstreamEnv, eventId: string, teamId: string = DEFAULT_TEAM_ID): Promise<CacheResult<Sourced<LiveGame>>> {
  const r = await cached(
    `live:${eventId}`,
    (v: LiveEntry) => TTL.live(v.data),
    async (): Promise<LiveEntry> => {
      const sum = (await espn.summary(env, eventId)) as Raw
      const comp = arr(sum?.header?.competitions)[0]
      const state = comp?.status?.type?.state ?? sum?.meta?.gameState
      let coreSit: Raw | null = null
      // Only hit the core situation resource while live and when the summary lacks one.
      if (state === 'in' && !comp?.situation) {
        coreSit = await espn.coreSituation(env, eventId).catch((e) => {
          console.warn('[live] core situation failed', e)
          return null
        })
      }
      // '' = a team that isn't playing: the neutral view, both sides' local listings.
      const live = validate(liveGameSchema, liveGameFromSummary(sum, coreSit, nowIso(), ''), 'live')
      const tv = Object.fromEntries([live.home.id, live.away.id].map((id) => [id, liveBroadcastsFor(sum, id)]))
      return { data: live, source: 'espn', tv }
    },
  )
  const { data, source, tv } = r.value
  return { ...r, value: { data: tv[teamId] ? { ...data, broadcasts: tv[teamId] } : data, source } }
}

/**
 * The team's news: ESPN for every team, plus the club's own feed where its terms offer one
 * (src/lib/clubSites.ts).
 */
export function getNews(env: UpstreamEnv, teamId: string = DEFAULT_TEAM_ID): Promise<CacheResult<Sourced<NewsItem[]>>> {
  return cached(`news:${teamId}`, TTL.news, async () => {
    const site = clubFeed(teamId)
    const [club, espnNews] = await Promise.allSettled([site ? rss.clubNews(env, site) : Promise.resolve(null), espn.news(env, teamId)])
    if (espnNews.status === 'rejected' && (club.status === 'rejected' || club.value === null)) throw espnNews.reason
    const lists: NewsItem[][] = []
    const sources: string[] = []
    if (site && club.status === 'fulfilled' && club.value !== null) {
      lists.push(newsFromRss(club.value, site))
      sources.push(site.domain)
    }
    if (espnNews.status === 'fulfilled') {
      lists.push(newsFromEspn(espnNews.value))
      sources.push('espn')
    }
    return { data: validate(newsListSchema, mergeNews(lists, 30), 'news'), source: sources.join('+') }
  })
}

export function getInjuries(env: UpstreamEnv, teamId: string = DEFAULT_TEAM_ID): Promise<CacheResult<Sourced<InjuryItem[]>>> {
  return cached(`injuries:${teamId}`, TTL.injuries, async () => {
    const raw = await espn.injuries(env, teamId)
    return { data: validate(injuryListSchema, injuriesFromEspn(raw, teamId), 'injuries'), source: 'espn' }
  })
}

/** Run `fn` over `items` with at most `limit` in flight; results keep input order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i] as T, i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

/** One game's odds from `teamId`'s side (settled results depend on it), cached by game state (final 7 days, live 5 min, upcoming 15 min). Null = no line listed. */
function getGameOdds(env: UpstreamEnv, g: Game, teamId: string): Promise<GameOdds | null> {
  return cached(
    `odds:game:${teamId}:${g.id}`,
    (v: GameOdds | null) => TTL.oddsGame(g, v !== null),
    async () => {
      let raw: unknown
      try {
        raw = await espn.odds(env, g.id)
      } catch (e) {
        if (e instanceof UpstreamError && e.status === 404) return null
        throw e
      }
      const o = oddsFromEspn(raw, g, nowIso())
      return o ? validate(gameOddsSchema, o, `odds:${g.id}`) : null
    },
  ).then((r) => r.value)
}

/**
 * Betting lines (information only) for every regular-season and playoff game of `season`,
 * settled against the schedule's scores. Per-game failures drop that game (and shorten the
 * TTL); if every game fails the error propagates so the cache can serve a stale copy.
 */
export function getOdds(env: UpstreamEnv, season: number, teamId: string = DEFAULT_TEAM_ID): Promise<CacheResult<Sourced<OddsResponse>>> {
  let short = false
  return cached(
    `odds:${teamId}:${season}`,
    () => (short ? TTL.oddsShort : TTL.odds),
    async () => {
      const sched = (await getSchedule(env, season, teamId)).value.data
      const games = sched.games.filter((g) => g.seasonType !== 'pre' && g.status !== 'canceled')
      let failed = 0
      let firstErr: unknown = null
      const list = await mapLimit(games, 2, (g) =>
        getGameOdds(env, g, teamId).catch((e) => {
          failed++
          firstErr ??= e
          console.warn(`[odds] game ${g.id} failed`, e)
          return null
        }),
      )
      if (games.length > 0 && failed === games.length) throw firstErr
      short = failed > 0 || games.some((g) => g.state === 'in')
      const byId = new Map(games.map((g, i) => [g.id, list[i] ?? null]))
      const resp = buildOddsResponse(season, sched.games, byId, nowIso())
      return { data: validate(oddsResponseSchema, resp, 'odds'), source: failed ? 'espn(partial)' : 'espn' }
    },
  )
}

/** The team's game with ESPN event id `eventId` in the current season's schedule, else the previous season's. */
export async function findGame(env: UpstreamEnv, eventId: string, currentSeason: number, teamId: string = DEFAULT_TEAM_ID): Promise<Game | null> {
  for (const season of [currentSeason, currentSeason - 1]) {
    const sched = await getSchedule(env, season, teamId).then(
      (r) => r.value.data,
      (e) => {
        if (season === currentSeason) throw e
        return null
      },
    )
    const g = sched?.games.find((x) => x.id === eventId)
    if (g) return g
  }
  return null
}

export type SourcedPregame = Sourced<PregameInfo> & { ttl: number }

/**
 * Venue (curated table), kickoff-hour weather (Open-Meteo forecast, or archive for finals with
 * a forecast-API fallback while the archive lags) and the ESPN FPI predictor for one game.
 * Weather and predictor failures null that part (and shorten the TTL); they never fail the route.
 */
export function getPregame(env: UpstreamEnv, game: Game): Promise<CacheResult<SourcedPregame>> {
  return cached(`pregame:${game.id}`, (v: SourcedPregame) => v.ttl, async () => {
    const now = Date.now()
    const venue = venueForGame(game)
    const plan = planWeather(game, venue, now)
    let degraded = false
    let weatherPending = false
    let weather: KickoffWeather | null = null
    let weatherFailed = false
    if (plan.fetch && venue && plan.day) {
      const tryKind = async (kind: 'forecast' | 'archive', isForecast: boolean) =>
        weatherFromOpenMeteo(await openMeteo.hourly(env, kind, venue.lat, venue.lon, plan.day!), game.date, isForecast)
      try {
        if (plan.fetch === 'archive') {
          weather = await tryKind('archive', false).catch((e) => {
            console.warn(`[pregame] archive weather failed for ${game.id}`, e)
            return null
          })
          if (!weather) {
            // The archive lags a few days; the forecast API still serves recent past hours.
            weatherPending = true
            weather = await tryKind('forecast', false)
          }
        } else {
          weather = await tryKind('forecast', true)
        }
      } catch (e) {
        console.warn(`[pregame] weather failed for ${game.id}`, e)
        weather = null
      }
      if (!weather) {
        weatherFailed = true
        degraded = true
      }
    }
    let predictor: Predictor | null = null
    try {
      predictor = predictorFromEspn(await espn.predictor(env, game.id), game)
    } catch (e) {
      if (!(e instanceof UpstreamError && e.status === 404)) {
        console.warn(`[pregame] predictor failed for ${game.id}`, e)
        degraded = true
      }
    }
    const info = buildPregame(game, plan, venue, { weather, weatherFailed, predictor }, nowIso())
    const source = [weather ? 'open-meteo' : '', predictor ? 'espn' : ''].filter(Boolean).join('+') || 'none'
    return { data: validate(pregameInfoSchema, info, 'pregame'), source, ttl: TTL.pregame(game, { degraded, weatherPending }, now) }
  })
}

/** Regular-season team leaders: the top player id per shown category, plus names for leaders no longer on the roster. */
interface LeadersEntry {
  season: number
  leaders: RawLeader[]
  athletes: Record<string, LeaderAthlete | null>
}

/**
 * ESPN core team leaders for `season` (regular season), cached 6 h on its own. Before Week 1 the
 * new season has no leaders (404 or empty): last season's are used instead, labelled by `season`.
 * Leaders not in `rosterIds` (released or traded) get one core athlete lookup each.
 */
export function getRosterLeaders(
  env: UpstreamEnv,
  season: number,
  rosterIds: Set<string>,
  afterGame = false,
  teamId: string = DEFAULT_TEAM_ID,
): Promise<CacheResult<LeadersEntry>> {
  return cached(`roster-leaders:${teamId}:${season}`, afterGame ? TTL.rosterAfterGame : TTL.roster, async () => {
    let found: { season: number; leaders: RawLeader[] } | null = null
    let lastErr: unknown = null
    for (const s of [season, season - 1]) {
      try {
        const leaders = rawLeadersFromEspn(await espn.teamLeaders(env, s, 2, teamId))
        if (leaders.length) {
          found = { season: s, leaders }
          break
        }
      } catch (e) {
        // 404 = no leaders for that season yet; anything else is a real failure.
        if (!(e instanceof UpstreamError && e.status === 404)) lastErr = e
      }
    }
    if (!found) throw lastErr ?? new UpstreamError('espn team leaders empty', 502, 'roster-leaders')
    const hit = found
    const missing = [...new Set(hit.leaders.map((l) => l.playerId))].filter((id) => !rosterIds.has(id))
    const athletes: Record<string, LeaderAthlete | null> = {}
    const looked = await Promise.allSettled(missing.map((id) => espn.coreAthlete(env, hit.season, id)))
    looked.forEach((r, i) => {
      athletes[missing[i]!] = r.status === 'fulfilled' ? leaderFromAthlete(r.value) : null
    })
    return { ...hit, athletes }
  })
}

/** The team's roster (ESPN, 6 h) with regular-season team leaders. A leaders failure keeps the roster (leaders []) for 30 min. */
export function getRoster(env: UpstreamEnv, teamId: string = DEFAULT_TEAM_ID): Promise<CacheResult<Sourced<Roster>>> {
  // The day after a game ESPN's season leaders catch up late: re-check every 30 min instead of 6 h.
  let afterGame = false
  return cached(`roster:${teamId}`, (v: Sourced<Roster>) => (!v.data.leaders.length ? TTL.rosterPartial : afterGame ? TTL.rosterAfterGame : TTL.roster), async () => {
    const raw = await espn.roster(env, teamId)
    const fetchedAt = nowIso()
    const base = rosterFromEspn(raw, fetchedAt)
    if (!base.players.length) throw new UpstreamError('espn roster empty', 502, 'roster')
    const sched = await getSchedule(env, base.season, teamId).then((r) => r.value.data, () => null)
    afterGame = recentlyPlayed(sched, Date.now(), STATS_LAG_MS)
    const entry = await getRosterLeaders(env, base.season, new Set(base.players.map((p) => p.id)), afterGame, teamId).then(
      (r) => r.value,
      (e) => {
        console.warn('[roster] leaders failed', e)
        return null
      },
    )
    const leaders = entry ? joinLeaders(entry.leaders, base.players, entry.athletes) : []
    // Depth chart orders each position (starter first). Optional: without it players sort by number.
    const depth = await cached(`roster-depth:${teamId}:${base.season}`, TTL.roster, async () => depthFromEspn(await espn.depthChart(env, base.season, teamId))).then(
      (r) => r.value,
      (e) => {
        console.warn('[roster] depth chart failed', e)
        return undefined
      },
    )
    const roster = rosterFromEspn(raw, fetchedAt, { leaders, leadersSeason: entry?.season ?? null, source: 'espn', depth })
    return { data: validate(rosterSchema, roster, 'roster'), source: leaders.length ? 'espn' : 'espn(no leaders)' }
  })
}
