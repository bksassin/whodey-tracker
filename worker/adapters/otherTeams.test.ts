// Server adapters run for a team other than the Bengals (`teamId` parameter; routes still serve
// the default team until Phase 2). Real research samples.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gamesFromSchedule, injuriesFromEspn } from './espn'
import { oddsHistoryFromNflverse, scheduleFromNflverse } from './nflverse'
import { oddsFromEspn } from './odds'
import { overlaySeason, teamSpreadFromEspn } from './odds-history-overlay'
import { espn } from '../upstream/espn'
import { teamLineOf } from '../../src/lib/odds'
import type { Game, GameOdds, OddsHistory } from '../../src/lib/types'

const dir = join(__dirname, '../../docs/research/samples')
const J = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const T = (f: string) => readFileSync(join(dir, f), 'utf8')

describe('schedules from the Steelers’ side', () => {
  it('ESPN: a schedule event belongs to the team that plays in it', () => {
    // The Bengals' 2026 schedule has both CIN-PIT games; read as the Steelers they flip sides.
    const pit = gamesFromSchedule(J('espn-schedule-2026-reg.json'), 'reg', '23')
    expect(pit.map((g) => [g.id, g.isHome, g.opponent.abbr, g.result])).toEqual([
      ['401872950', true, 'CIN', 'W'],
      ['401873064', false, 'CIN', 'L'],
    ])
    const cin = gamesFromSchedule(J('espn-schedule-2026-reg.json'), 'reg')
    const same = cin.find((g) => g.id === '401872950')!
    expect(same).toMatchObject({ isHome: false, result: 'L' })
    expect(same.opponent.abbr).toBe('PIT')
  })

  it('nflverse fallback schedule for the Steelers', () => {
    const s = scheduleFromNflverse(T('nflverse-games-2025-2026.csv'), 2026, Date.parse('2026-12-18T12:00:00Z'), 'x', '23')
    expect(s.games).toHaveLength(17)
    expect(s.byeWeek).toBe(9)
    expect(s.record?.summary).toBe('8-5')
    expect(s.games.every((g) => g.home.id === '23' || g.away.id === '23')).toBe(true)
    expect(s.games.every((g) => g.isHome === (g.home.id === '23'))).toBe(true)
  })
})

describe('injuries for another team (league-wide shape)', () => {
  it('keeps only that team’s list', () => {
    const pit = injuriesFromEspn(J('espn-injuries.json'), '23')
    expect(pit).toHaveLength(7)
    expect(pit.map((i) => i.name)).toContain('Chris Boswell')
    expect(injuriesFromEspn(J('espn-injuries.json'))).toHaveLength(4) // default: the Bengals
  })
})

describe('odds from the schedule team’s side', () => {
  const NEXT = J('espn-core-odds-401873129-upcoming.json') // CIN @ CAR
  const cinGame = gamesFromSchedule(J('espn-schedule-2026-reg.json'), 'reg').find((g) => g.id === '401873129')!
  // The same game as the Panthers' schedule would list it.
  const carGame: Game = { ...cinGame, isHome: true, opponent: cinGame.away }

  it('the headline line is signed for whoever the schedule belongs to', () => {
    const cin = oddsFromEspn(NEXT, cinGame, 'x')!
    const car = oddsFromEspn(NEXT, carGame, 'x')!
    expect(cin.bengalsLine).toBe(-3.5)
    expect(car.bengalsLine).toBe(3.5)
    expect(teamLineOf({ favoriteTeamId: '4', spread: 3.5, total: null }, '29')).toBe(3.5)
  })

  it('ESPN spread and odds-history overlay for another team', () => {
    const o = { close: { favoriteTeamId: '4', spread: 3.5, total: 44 }, current: null, open: null, bengalsLine: -3.5, homeMoneyline: 150, awayMoneyline: -180 } as unknown as GameOdds
    expect(teamSpreadFromEspn(o)).toBe(-3.5)
    expect(teamSpreadFromEspn(o, '29')).toBe(3.5)
    const history = {
      team: 'CAR',
      seasons: { from: 2026, to: 2026 },
      games: [{ id: 'g1', season: 2026, home: true, bengalsScore: null, oppScore: null, margin: null, result: null, spread: null, total: null, moneyline: null, overtime: false, roof: 'dome' }],
      fetchedAt: 'x',
      source: 'nflverse',
    } as unknown as OddsHistory
    const g = { id: 'g1', state: 'post', home: { id: '29' }, away: { id: '4' }, homeScore: 17, awayScore: 24, overtime: false } as unknown as Game
    const { history: h } = overlaySeason(history, { season: 2026, games: [g], odds: [{ ...o, gameId: 'g1' }], weather: new Map(), roof: new Map() }, '29')
    expect(h.games[0]).toMatchObject({ bengalsScore: 17, oppScore: 24, margin: -7, result: 'L', spread: 3.5, moneyline: 150, ats: 'miss' })
  })
})

describe('odds history from the Steelers’ side', () => {
  const csv = T('nflverse-games-CIN-vs-PIT-recent.csv')
  it('mirrors the Bengals rows: spread, margin, result and favorite flip', () => {
    const cin = oddsHistoryFromNflverse(csv, 'x')
    const pit = oddsHistoryFromNflverse(csv, 'x', '23')
    expect(cin.team).toBe('CIN')
    expect(pit.team).toBe('PIT')
    expect(pit.games.map((g) => g.id)).toEqual(cin.games.map((g) => g.id))
    for (const p of pit.games) {
      const c = cin.games.find((g) => g.id === p.id)!
      expect(p.home).toBe(!c.home)
      expect(p.opponentAbbr).toBe('CIN')
      expect(p.spread).toBe(c.spread == null ? null : c.spread === 0 ? 0 : -c.spread)
      expect(p.margin).toBe(c.margin == null ? null : -c.margin)
    }
    expect(pit.games.find((g) => g.id === '401772941')).toMatchObject({ home: false, spread: -5.5, favorite: 'bengals', moneyline: -245, bengalsScore: 31, oppScore: 33, result: 'L', ats: 'miss', qb: 'Aaron Rodgers', coach: 'Mike Tomlin' })
  })
})

describe('ESPN team URLs', () => {
  afterEach(() => vi.restoreAllMocks())
  const urls = async (calls: (() => Promise<unknown>)[]) => {
    const seen: string[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (u) => {
      seen.push(String(u))
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })
    })
    for (const c of calls) await c()
    return seen
  }

  it('default team: the same URLs as before', async () => {
    expect(
      await urls([
        () => espn.teamSchedule({}, 2026, 2),
        () => espn.team({}),
        () => espn.news({}),
        () => espn.injuries({}),
        () => espn.roster({}),
        () => espn.teamLeaders({}, 2026),
        () => espn.depthChart({}, 2026),
      ]),
    ).toEqual([
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/cin/schedule?season=2026&seasontype=2',
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/cin',
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?team=4&limit=20',
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries?team=4',
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/4/roster',
      'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/types/2/teams/4/leaders',
      'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/teams/4/depthcharts',
    ])
  })

  it('another team', async () => {
    expect(
      await urls([
        () => espn.teamSchedule({}, 2026, 2, '3'),
        () => espn.team({}, '3'),
        () => espn.injuries({}, '3'),
        () => espn.roster({}, '3'),
        () => espn.teamLeaders({}, 2026, 2, '3'),
        () => espn.depthChart({}, 2026, '3'),
      ]),
    ).toEqual([
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/chi/schedule?season=2026&seasontype=2',
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/chi',
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries?team=3',
      'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/3/roster',
      'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/types/2/teams/3/leaders',
      'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/teams/3/depthcharts',
    ])
  })
})
