import { describe, it, expect } from 'vitest'
import type { Game, LiveGame, Schedule, SeasonInfo } from './types'
import { DEFAULT_TEAM_ID, teamByAbbr, teamById, teamRef } from './teams'
import { flexLabel, isKickoffTBD, lastCompletedGame, liveIntervalMs, nextGame, resolveDashboardMode } from './season'
import { easternToUtcIso, isEasternDst } from './eastern'

const ET = 'America/New_York'
const PT = 'America/Los_Angeles'
const CIN = teamRef(teamById(DEFAULT_TEAM_ID)!)
const opp = (abbr: string) => teamRef(teamByAbbr(abbr)!)

let n = 0
function game(p: Partial<Game> & { date: string }): Game {
  const home = p.home ?? CIN
  const away = p.away ?? opp('KC')
  const isHome = home.id === CIN.id
  return {
    id: p.id ?? `g${++n}`,
    season: 2026,
    seasonType: 'reg',
    week: 10,
    weekLabel: `Week ${p.week ?? 10}`,
    timeValid: true,
    state: 'pre',
    status: 'scheduled',
    statusDetail: '',
    home,
    away,
    homeScore: null,
    awayScore: null,
    venue: null,
    neutralSite: false,
    broadcasts: [],
    isHome,
    opponent: isHome ? away : home,
    result: null,
    overtime: false,
    ...p,
  }
}
const final = (date: string, extra: Partial<Game> = {}): Game =>
  game({ date, state: 'post', status: 'final', statusDetail: 'Final', homeScore: 24, awayScore: 17, result: 'W', ...extra })

function schedule(games: Game[], extra: Partial<Schedule> = {}): Schedule {
  return { season: 2026, byeWeek: 6, record: null, games, source: 'fixture', fetchedAt: '2026-12-01T00:00:00Z', ...extra }
}
const regSeason: SeasonInfo = { year: 2026, currentType: 'reg', currentWeek: 15, phases: [], fetchedAt: '' }
const at = (iso: string) => Date.parse(iso)

function live(p: Partial<LiveGame> & { gameId: string }): LiveGame {
  return {
    state: 'in',
    status: 'in_progress',
    statusDetail: '',
    period: 2,
    clock: '5:12',
    home: CIN,
    away: opp('KC'),
    homeScore: 10,
    awayScore: 7,
    homeLinescores: [],
    awayLinescores: [],
    homeRecord: null,
    awayRecord: null,
    situation: null,
    scoringPlays: [],
    drives: [],
    teamStats: [],
    playerStats: [],
    leaders: [],
    winProbabilityHome: null,
    venue: null,
    broadcasts: [],
    attendance: null,
    overtime: false,
    lastUpdatedUpstream: null,
    fetchedAt: '',
    ...p,
  }
}

describe('resolveDashboardMode', () => {
  const last = final('2026-12-13T18:00:00Z', { id: 'last', week: 14 })
  const next = game({ id: 'next', week: 15, date: '2026-12-20T18:00:00Z', home: opp('CAR'), away: CIN })
  const s = schedule([last, next])

  it('regular week (Tuesday between games)', () => {
    const r = resolveDashboardMode({ now: at('2026-12-15T17:00:00Z'), tz: ET, schedule: s, season: regSeason })
    expect(r.mode).toBe('regular')
    expect(r.phase).toBeNull()
    expect(r.nextGame?.id).toBe('next')
    expect(r.lastGame?.id).toBe('last')
  })

  it('game day before kickoff', () => {
    const r = resolveDashboardMode({ now: at('2026-12-20T15:00:00Z'), tz: ET, schedule: s, season: regSeason })
    expect(r).toMatchObject({ mode: 'gameday', phase: 'pregame' })
    expect(r.game?.id).toBe('next')
  })

  it('game day during the game (live feed overrides schedule)', () => {
    const r = resolveDashboardMode({
      now: at('2026-12-20T19:00:00Z'),
      tz: ET,
      schedule: s,
      season: regSeason,
      live: live({ gameId: 'next' }),
    })
    expect(r).toMatchObject({ mode: 'gameday', phase: 'live' })
  })

  it('game day after the final, until local midnight', () => {
    const wk16 = game({ week: 16, date: '2026-12-26T21:30:00Z' })
    const done = schedule([last, { ...next, state: 'post', status: 'final', result: 'W' }, wk16])
    const evening = resolveDashboardMode({ now: at('2026-12-21T03:00:00Z'), tz: ET, schedule: done, season: regSeason }) // 10 PM ET
    expect(evening).toMatchObject({ mode: 'gameday', phase: 'postgame' })
    const nextDay = resolveDashboardMode({ now: at('2026-12-21T06:00:00Z'), tz: ET, schedule: done, season: regSeason }) // 1 AM ET
    expect(nextDay.mode).toBe('regular')
  })

  it('overtime past midnight stays live', () => {
    const late = game({ id: 'snf', date: '2026-11-16T01:20:00Z', state: 'in', status: 'in_progress' }) // Sun 8:20 PM ET
    const r = resolveDashboardMode({ now: at('2026-11-16T05:10:00Z'), tz: ET, schedule: schedule([late]), season: regSeason }) // 12:10 AM Mon
    expect(r).toMatchObject({ mode: 'gameday', phase: 'live' })
    expect(r.game?.id).toBe('snf')
  })

  it('a game that ended after midnight is postgame that day', () => {
    const late = final('2026-11-16T01:20:00Z', { id: 'snf' })
    const r = resolveDashboardMode({
      now: at('2026-11-16T06:00:00Z'),
      tz: ET,
      schedule: schedule([late, game({ date: '2026-11-22T18:00:00Z' })]),
      season: regSeason,
      live: live({ gameId: 'snf', state: 'post', status: 'final', lastUpdatedUpstream: '2026-11-16T05:20:00Z' }),
    })
    expect(r).toMatchObject({ mode: 'gameday', phase: 'postgame' })
  })

  it('postponed game never triggers game day', () => {
    const p = schedule([last, { ...next, status: 'postponed', statusDetail: 'Postponed' }])
    const r = resolveDashboardMode({ now: at('2026-12-20T15:00:00Z'), tz: ET, schedule: p, season: regSeason })
    expect(r.mode).not.toBe('gameday')
    expect(r.nextGame).toBeNull()
  })

  it('bye week is regular season', () => {
    const wk5 = final('2026-10-11T17:00:00Z', { week: 5 })
    const wk7 = game({ week: 7, date: '2026-10-25T17:00:00Z' })
    const r = resolveDashboardMode({
      now: at('2026-10-18T16:00:00Z'),
      tz: ET,
      schedule: schedule([wk5, wk7]),
      season: { ...regSeason, currentWeek: 6 },
    })
    expect(r.mode).toBe('regular')
    expect(r.reason).toBe('Bye week')
    expect(r.nextGame?.week).toBe(7)
  })

  it('offseason in March', () => {
    const r = resolveDashboardMode({
      now: at('2027-03-15T14:00:00Z'),
      tz: ET,
      schedule: schedule([final('2027-01-10T18:00:00Z', { week: 18 })]),
      season: { ...regSeason, currentType: 'off', currentWeek: null },
    })
    expect(r.mode).toBe('offseason')
    expect(r.nextGame).toBeNull()
  })

  it('preseason approaching within 21 days switches back to regular', () => {
    const pre = game({ seasonType: 'pre', week: 2, weekLabel: 'Preseason Week 1', date: '2027-08-13T23:00:00Z' })
    const off = { ...regSeason, currentType: 'off' as const, currentWeek: null }
    const far = resolveDashboardMode({ now: at('2027-07-01T12:00:00Z'), tz: ET, schedule: schedule([pre]), season: off })
    expect(far.mode).toBe('offseason')
    const near = resolveDashboardMode({ now: at('2027-07-30T12:00:00Z'), tz: ET, schedule: schedule([pre]), season: off })
    expect(near.mode).toBe('regular')
    expect(near.reason).toBe('Preseason')
  })

  it('playoffs pending after Week 18 with a seed', () => {
    const wk18 = final('2027-01-10T18:00:00Z', { week: 18 })
    const r = resolveDashboardMode({
      now: at('2027-01-11T15:00:00Z'),
      tz: ET,
      schedule: schedule([wk18], {
        record: { wins: 12, losses: 5, ties: 0, summary: '12-5', streak: null, playoffSeed: 3, divisionRecord: null, standingSummary: null },
      }),
      season: { ...regSeason, currentType: 'reg', currentWeek: 18 },
    })
    expect(r).toMatchObject({ mode: 'regular', playoffPending: true, reason: 'Playoffs: matchup TBD' })
  })

  it('TBD kickoff (midnight-ET placeholder) is game day on the Eastern date, even west of Eastern', () => {
    const tbd = game({ id: 'tbd', week: 18, date: '2027-01-10T05:00:00Z', timeValid: false, statusDetail: '1/10 - TBD' })
    // 9 PM PT Saturday Jan 9 is still Jan 9 in LA: not game day yet.
    const satNight = resolveDashboardMode({ now: at('2027-01-10T05:00:00Z'), tz: PT, schedule: schedule([tbd]), season: regSeason })
    expect(satNight.mode).toBe('regular')
    const sunday = resolveDashboardMode({ now: at('2027-01-10T17:00:00Z'), tz: PT, schedule: schedule([tbd]), season: regSeason })
    expect(sunday).toMatchObject({ mode: 'gameday', phase: 'pregame' })
    expect(isKickoffTBD(tbd)).toBe(true)
    expect(flexLabel(tbd, at('2027-01-01T00:00:00Z'))).toBe('Time TBD')
  })
})

describe('helpers', () => {
  it('nextGame / lastCompletedGame', () => {
    const a = final('2026-12-13T18:00:00Z', { id: 'a' })
    const b = game({ id: 'b', date: '2026-12-20T18:00:00Z' })
    const c = game({ id: 'c', date: '2026-12-26T21:30:00Z' })
    const s = schedule([c, a, b])
    expect(nextGame(s, at('2026-12-15T00:00:00Z'))?.id).toBe('b')
    expect(lastCompletedGame(s, at('2026-12-15T00:00:00Z'))?.id).toBe('a')
    expect(nextGame(null, 0)).toBeNull()
  })

  it('flexLabel', () => {
    const sunday = game({ week: 10, date: '2026-11-15T18:00:00Z' })
    expect(flexLabel(sunday, at('2026-10-20T00:00:00Z'))).toBe('Flex window') // 26 days out
    expect(flexLabel(sunday, at('2026-11-10T00:00:00Z'))).toBeNull() // 5 days out
    const late = game({ week: 16, date: '2026-12-27T18:00:00Z' })
    expect(flexLabel(late, at('2026-12-18T00:00:00Z'))).toBe('Flex window') // 9 days > 6
    const thursday = game({ week: 17, date: '2027-01-01T01:15:00Z' }) // Thu 8:15 PM ET
    expect(flexLabel(thursday, at('2026-12-01T00:00:00Z'))).toBeNull()
    expect(flexLabel(game({ week: 3, date: '2026-09-27T17:00:00Z' }), at('2026-08-01T00:00:00Z'))).toBeNull()
  })

  it('liveIntervalMs', () => {
    expect(liveIntervalMs(null)).toBe(false)
    expect(liveIntervalMs(live({ gameId: 'x', state: 'pre', status: 'scheduled' }))).toBe(false)
    expect(liveIntervalMs(live({ gameId: 'x' }))).toBe(20_000)
    expect(liveIntervalMs(live({ gameId: 'x', status: 'halftime' }))).toBe(60_000)
    expect(
      liveIntervalMs(
        live({
          gameId: 'x',
          situation: {
            possessionTeamId: '4', down: 1, distance: 7, yardLine: 93, yardsToEndzone: 7, downDistanceText: '1st & Goal at KC 7',
            possessionText: 'KC 7', isRedZone: true, homeTimeouts: 2, awayTimeouts: 2, lastPlayText: null,
          },
        }),
      ),
    ).toBe(15_000)
  })
})

describe('nflverse Eastern → UTC conversion (DST)', () => {
  it('EDT in September, EST in December', () => {
    expect(easternToUtcIso('2026-09-13', '13:00')).toBe('2026-09-13T17:00:00.000Z')
    expect(easternToUtcIso('2026-12-20', '13:00')).toBe('2026-12-20T18:00:00.000Z')
    expect(easternToUtcIso('2026-12-31', '20:15')).toBe('2027-01-01T01:15:00.000Z')
  })
  it('fall-back weekend: Sat Oct 31 is EDT, Sun Nov 1 1 PM is EST', () => {
    expect(easternToUtcIso('2026-10-31', '20:00')).toBe('2026-11-01T00:00:00.000Z')
    expect(easternToUtcIso('2026-11-01', '13:00')).toBe('2026-11-01T18:00:00.000Z') // nflverse TEN@CIN row
    expect(isEasternDst(2026, 11, 1, 1)).toBe(true)
    expect(isEasternDst(2026, 11, 1, 2)).toBe(false)
  })
  it('spring-forward: second Sunday of March 2027 is Mar 14', () => {
    expect(isEasternDst(2027, 3, 14, 1)).toBe(false)
    expect(isEasternDst(2027, 3, 14, 3)).toBe(true)
    expect(isEasternDst(2027, 3, 7, 12)).toBe(false)
  })
  it('missing time falls back to midnight Eastern', () => {
    expect(easternToUtcIso('2027-01-10', '')).toBe('2027-01-10T05:00:00.000Z')
  })
})
