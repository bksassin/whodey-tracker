// Route data producers: upstream fetch → adapter → zod-validated domain object, cached.
import type { Game, LiveGame, NewsItem, InjuryItem, Schedule, SeasonInfo, Standings } from '../src/lib/types'
import {
  injuryListSchema,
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
  gamesFromSchedule,
  injuriesFromEspn,
  liveGameFromSummary,
  newsFromEspn,
  recordFromEspn,
  seasonFromScoreboard,
  standingsFromEspn,
} from './adapters/espn'
import { scheduleFromNflverse } from './adapters/nflverse'
import { mergeNews, newsFromRss } from './adapters/rss'
import { arr, type Raw } from './adapters/util'

export const TTL = {
  season: 3600,
  schedule: 900,
  standings: 600,
  news: 900,
  injuries: 3600,
  live: (g: LiveGame) => (g.state === 'in' ? 15 : g.state === 'pre' ? 60 : 3600),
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

export function getSeason(env: UpstreamEnv): Promise<CacheResult<Sourced<SeasonInfo>>> {
  return cached('season', TTL.season, async () => {
    const sb = await espn.scoreboard(env)
    return { data: validate(seasonInfoSchema, seasonFromScoreboard(sb, nowIso()), 'season'), source: 'espn' }
  })
}

async function espnSchedule(env: UpstreamEnv, season: number): Promise<Schedule> {
  const [pre, reg, post, team] = await Promise.allSettled([
    espn.teamSchedule(env, season, 1),
    espn.teamSchedule(env, season, 2),
    espn.teamSchedule(env, season, 3),
    espn.team(env),
  ])
  if (reg.status === 'rejected') throw reg.reason
  const regRaw = reg.value as Raw
  const games: Game[] = [
    ...(pre.status === 'fulfilled' ? gamesFromSchedule(pre.value, 'pre') : []),
    ...gamesFromSchedule(regRaw, 'reg'),
    ...(post.status === 'fulfilled' ? gamesFromSchedule(post.value, 'post') : []),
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

export function getSchedule(env: UpstreamEnv, season: number): Promise<CacheResult<Sourced<Schedule>>> {
  return cached(`schedule:${season}`, TTL.schedule, async () => {
    try {
      const s = await espnSchedule(env, season)
      return { data: validate(scheduleSchema, s, 'schedule'), source: 'espn' }
    } catch (espnErr) {
      // Fallback: nflverse games.csv (regular + postseason only, no TV, no preseason).
      console.warn('[schedule] ESPN failed, falling back to nflverse', espnErr)
      const csv = await nflverse.gamesCsv(env)
      const s = scheduleFromNflverse(csv, season, Date.now(), nowIso())
      if (!s.games.length) throw espnErr
      return { data: validate(scheduleSchema, s, 'schedule(nflverse)'), source: 'nflverse' }
    }
  })
}

export function getStandings(env: UpstreamEnv): Promise<CacheResult<Sourced<Standings>>> {
  return cached('standings', TTL.standings, async () => {
    const raw = await espn.standingsAfc(env)
    return { data: validate(standingsSchema, standingsFromEspn(raw, nowIso()), 'standings'), source: 'espn' }
  })
}

export function getLive(env: UpstreamEnv, eventId: string): Promise<CacheResult<Sourced<LiveGame>>> {
  return cached(
    `live:${eventId}`,
    (v: Sourced<LiveGame>) => TTL.live(v.data),
    async () => {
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
      const live = liveGameFromSummary(sum, coreSit, nowIso())
      return { data: validate(liveGameSchema, live, 'live'), source: 'espn' }
    },
  )
}

export function getNews(env: UpstreamEnv): Promise<CacheResult<Sourced<NewsItem[]>>> {
  return cached('news', TTL.news, async () => {
    const [club, espnNews] = await Promise.allSettled([rss.bengalsNews(env), espn.news(env)])
    if (club.status === 'rejected' && espnNews.status === 'rejected') throw club.reason
    const lists: NewsItem[][] = []
    const sources: string[] = []
    if (club.status === 'fulfilled') {
      lists.push(newsFromRss(club.value))
      sources.push('bengals.com')
    }
    if (espnNews.status === 'fulfilled') {
      lists.push(newsFromEspn(espnNews.value))
      sources.push('espn')
    }
    return { data: validate(newsListSchema, mergeNews(lists, 30), 'news'), source: sources.join('+') }
  })
}

export function getInjuries(env: UpstreamEnv): Promise<CacheResult<Sourced<InjuryItem[]>>> {
  return cached('injuries', TTL.injuries, async () => {
    const raw = await espn.injuries(env)
    return { data: validate(injuryListSchema, injuriesFromEspn(raw), 'injuries'), source: 'espn' }
  })
}
