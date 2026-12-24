// /api/*?team=: every team-specific route answers for the team asked, and one team's saved copy is
// never handed to another. Upstream is mocked with real samples (docs/research/samples).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from './index'
import { clearCache } from './cache'
import { leagueJustPlayed } from './adapters/espn'
import { TEAMS } from '../src/lib/teams'

const J = (f: string) => JSON.parse(readFileSync(resolve('docs/research/samples', f), 'utf8'))
const SCHEDULE = J('espn-schedule-2026-reg.json')
const KC_AT_CIN = '401873119'
let calls: string[] = []

/** One item naming the team in the URL, so a mixed-up cache is visible in the answer. */
const news = (id: string) => ({ articles: [{ id: `n${id}`, headline: `News for team ${id}`, published: '2026-12-23T12:00Z', links: { web: { href: `https://www.espn.com/${id}` } } }] })
const injuries = (id: string) => ({ injuries: [{ status: 'Out', date: '2026-12-23T12:00Z', athlete: { displayName: `Player ${id}`, position: { abbreviation: 'QB' } } }] })

function upstream(url: string): unknown {
  const u = new URL(url)
  const team = u.searchParams.get('team')
  if (u.pathname.endsWith('/news') && team) return news(team)
  if (u.pathname.endsWith('/injuries') && team) return injuries(team)
  // The Bengals' real schedule: each team keeps only the games it plays in, from its own side.
  if (/\/teams\/\w+\/schedule$/.test(u.pathname)) return u.searchParams.get('seasontype') === '2' ? SCHEDULE : { events: [] }
  if (u.pathname.endsWith('/summary')) return J(`espn-summary-${KC_AT_CIN}.json`)
  if (u.pathname.includes(`/events/${KC_AT_CIN}/`) && u.pathname.includes('/odds')) return J(`espn-core-odds-${KC_AT_CIN}-final.json`)
  return null
}

beforeEach(() => {
  clearCache()
  calls = []
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input)
    calls.push(url)
    const club = /^https:\/\/www\.(\w+\.com)\/rss\/news$/.exec(url)?.[1]
    if (club) {
      if (club === 'chiefs.com') return new Response('', { status: 404 })
      return new Response(`<rss><channel><item><title>From ${club}</title><link>https://www.${club}/news/a</link><pubDate>Wed, 23 Dec 2026 12:00:00 GMT</pubDate></item></channel></rss>`)
    }
    const body = upstream(url)
    return body === null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const get = async (path: string) => {
  const res = await app.request(`https://example.test${path}`)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { status: res.status, headers: res.headers, body: (await res.json()) as any }
}

describe('?team=', () => {
  it.each(['schedule', 'odds', 'odds-history', 'news', 'injuries', 'roster', `live/${KC_AT_CIN}`, `pregame/${KC_AT_CIN}`])(
    '/api/%s rejects an unknown team before calling anyone',
    async (route) => {
      for (const bad of ['999', 'cin', '', '4;drop']) {
        const r = await get(`/api/${route}?team=${encodeURIComponent(bad)}`)
        expect(r.status).toBe(400)
        expect(r.headers.get('cache-control')).toBe('no-store')
      }
      expect(calls).toEqual([])
    },
  )

  it('keeps each team’s injuries and news apart, and no team means the Bengals', async () => {
    for (const route of ['injuries', 'news']) {
      const cin = await get(`/api/${route}?team=4`)
      const pit = await get(`/api/${route}?team=23`)
      const chi = await get(`/api/${route}?team=3`)
      expect(JSON.stringify(cin.body)).toMatch(/team 4|Player 4/)
      expect(JSON.stringify(pit.body)).toMatch(/team 23|Player 23/)
      expect(JSON.stringify(chi.body)).toMatch(/team 3|Player 3/)
      expect(JSON.stringify(pit.body)).not.toMatch(/team 4|Player 4|Bengals/)
      // Cached now: still the right one for each, and the old URL is the Bengals' copy.
      expect((await get(`/api/${route}?team=23`)).body).toEqual(pit.body)
      expect((await get(`/api/${route}`)).body).toEqual(cin.body)
    }
  })

  it('each team reads only its own club’s feed', async () => {
    for (const [id, club] of [['4', 'bengals.com'], ['23', 'steelers.com'], ['3', 'chicagobears.com']] as const) {
      calls = []
      const { body } = await get(`/api/news?team=${id}`)
      expect(calls.filter((u) => u.includes('/rss/news'))).toEqual([`https://www.${club}/rss/news`])
      expect(body.find((n: { source: string }) => n.source === club).title).toBe(`From ${club}`)
      expect(body.some((n: { source: string }) => n.source === 'espn')).toBe(true)
    }
  })

  it('ESPN alone when the club offers no feed, or its feed is down', async () => {
    const bills = await get('/api/news?team=2')
    expect(calls.some((u) => u.includes('/rss/news'))).toBe(false)
    const chiefs = await get('/api/news?team=12')
    for (const r of [bills, chiefs]) {
      expect(r.status).toBe(200)
      expect(r.body.length).toBeGreaterThan(0)
      expect(r.body.every((n: { source: string }) => n.source === 'espn')).toBe(true)
    }
  })

  it('schedules are from each team’s own side', async () => {
    const cin = await get('/api/schedule?season=2026&team=4')
    const pit = await get('/api/schedule?season=2026&team=23')
    expect(calls.some((u) => u.includes('/teams/pit/schedule'))).toBe(true)
    expect(cin.body.games.length).toBeGreaterThan(pit.body.games.length)
    expect(pit.body.games.length).toBeGreaterThan(0)
    for (const g of pit.body.games) {
      expect(g.opponent.abbr).toBe('CIN')
      const twin = cin.body.games.find((x: { id: string }) => x.id === g.id)
      expect(twin.isHome).toBe(!g.isHome)
      if (g.result) expect(twin.result).toBe({ W: 'L', L: 'W', T: 'T' }[g.result as 'W' | 'L' | 'T'])
    }
  })

  it('the same game’s line settles from each side: one covers, the other does not', async () => {
    const pick = (r: { body: { games: { gameId: string }[] } }) => r.body.games.find((g) => g.gameId === KC_AT_CIN) as unknown as { bengalsLine: number; result: { ats: string; total: string; finalMargin: number } }
    const cin = pick(await get('/api/odds?season=2026&team=4'))
    const kc = pick(await get('/api/odds?season=2026&team=12'))
    expect(kc.bengalsLine).toBe(-cin.bengalsLine)
    expect(kc.result.finalMargin).toBe(-cin.result.finalMargin)
    expect([cin.result.ats, kc.result.ats].sort()).toEqual(['cover', 'loss'])
    expect(kc.result.total).toBe(cin.result.total)
  })

  it('both teams’ fans share one live lookup', async () => {
    const cin = await get(`/api/live/${KC_AT_CIN}?team=4`)
    const kc = await get(`/api/live/${KC_AT_CIN}?team=12`)
    expect(calls.filter((u) => u.includes('/summary'))).toHaveLength(1)
    const { broadcasts: a, ...cinRest } = cin.body
    const { broadcasts: b, ...kcRest } = kc.body
    expect(kcRest).toEqual(cinRest)
    expect(a.length).toBeGreaterThan(0)
    expect(b.length).toBeGreaterThan(0)
  })
})

describe('HTTP max-age', () => {
  it('never outlives our own copy (a stale browser copy would defeat the after-game re-checks)', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-23T12:00:00Z') })
    try {
      expect((await get('/api/injuries?team=23')).headers.get('cache-control')).toBe('public, max-age=3600')
      vi.setSystemTime(Date.parse('2026-12-23T12:50:00Z'))
      expect((await get('/api/injuries?team=23')).headers.get('cache-control')).toBe('public, max-age=600')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('leagueJustPlayed', () => {
  const H = 3_600_000
  const t = Date.parse('2026-12-20T18:00:00Z')
  const board = (state: string) => ({ events: [{ date: '2026-12-20T18:00Z', status: { type: { state } } }] })
  it('is true for a few hours after any final, not before, during or the next day', () => {
    expect(leagueJustPlayed(board('post'), t + 4 * H, 6 * H)).toBe(true)
    expect(leagueJustPlayed(board('in'), t + 2 * H, 6 * H)).toBe(false)
    expect(leagueJustPlayed(board('pre'), t - H, 6 * H)).toBe(false)
    expect(leagueJustPlayed(board('post'), t + 20 * H, 6 * H)).toBe(false)
    expect(leagueJustPlayed({}, t, 6 * H)).toBe(false)
  })
})

describe('odds history of teams that moved', () => {
  it('includes their games under the old abbreviation', async () => {
    const { oddsHistoryFromNflverse } = await import('./adapters/nflverse')
    const { nflverseAbbrs } = await import('../src/lib/teams')
    const csv = ['game_id,season,game_type,week,gameday,gametime,away_team,away_score,home_team,home_score,spread_line,total_line', '2015_01_CIN_OAK,2015,REG,1,2015-09-13,16:25,CIN,33,OAK,13,-3,43.5', '2025_02_LAC_LV,2025,REG,2,2025-09-15,22:00,LAC,20,LV,9,-3.5,46.5', '2016_01_SD_KC,2016,REG,1,2016-09-11,13:00,SD,27,KC,33,6.5,46'].join('\n')
    const lv = oddsHistoryFromNflverse(csv, 't', '13')
    expect(lv.games.map((g) => [g.season, g.opponentAbbr, g.home, g.result])).toEqual([[2015, 'CIN', true, 'L'], [2025, 'LAC', true, 'L']])
    expect(oddsHistoryFromNflverse(csv, 't', '24').games.map((g) => g.season)).toEqual([2016, 2025])
    expect(TEAMS.filter((x) => nflverseAbbrs(x).length > 1).map((x) => x.abbr).sort()).toEqual(['LAC', 'LAR', 'LV'])
  })
})
