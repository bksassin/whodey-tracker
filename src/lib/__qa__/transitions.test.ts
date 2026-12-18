// QA (independent review, 2026-12-18): dashboard mode transitions driven by the real fixtures.
// Former "BUG:" tests (it.fails) were flipped to plain `it` in the fix pass. See docs/QA-REPORT.md.
import { describe, it, expect } from 'vitest'
import type { Game, LiveGame, Schedule, SeasonInfo } from '../types'
import { followGame, resolveDashboardMode } from '../season'
import pregameSchedule from '../../../fixtures/gameday-pregame/schedule.json'
import pregameSeason from '../../../fixtures/gameday-pregame/season.json'
import q2Live from '../../../fixtures/gameday-live-q2-redzone/live.json'
import finalLive from '../../../fixtures/gameday-final-ot/live.json'
import offSchedule from '../../../fixtures/offseason-march/schedule.json'
import offSeason from '../../../fixtures/offseason-march/season.json'

const ET = 'America/New_York'
const CAR_ID = '401873129' // CIN @ CAR, Sun 2026-12-20 18:00Z (1:00 PM ET)
const sched = pregameSchedule as unknown as Schedule
const season = pregameSeason as unknown as SeasonInfo
const at = (iso: string) => Date.parse(iso)

/** Re-point a fixture live feed at the CAR game so it lines up with the pregame schedule. */
function liveFor(src: unknown, patch: Partial<LiveGame> = {}): LiveGame {
  const l = structuredClone(src) as LiveGame
  return { ...l, gameId: CAR_ID, ...patch }
}
function withGame(s: Schedule, id: string, patch: Partial<Game>): Schedule {
  return { ...s, games: s.games.map((g) => (g.id === id ? { ...g, ...patch } : g)) }
}
const carFinal = withGame(sched, CAR_ID, { state: 'post', status: 'final', homeScore: 20, awayScore: 30, result: 'W' })

describe('one game day, step by step (Eastern viewer, CIN @ CAR)', () => {
  it('09:00 ET -> gameday / pregame', () => {
    const s = resolveDashboardMode({ now: at('2026-12-20T14:00:00Z'), tz: ET, schedule: sched, season })
    expect(s.mode).toBe('gameday')
    expect(s.phase).toBe('pregame')
    expect(s.game?.id).toBe(CAR_ID)
  })
  it('after kickoff, live feed state "in" -> gameday / live', () => {
    const live = liveFor(q2Live, { state: 'in', status: 'in_progress' })
    const s = resolveDashboardMode({ now: at('2026-12-20T18:58:00Z'), tz: ET, schedule: sched, season, live })
    expect(s.mode).toBe('gameday')
    expect(s.phase).toBe('live')
  })
  it('16:20 ET live feed final (schedule not yet refreshed) -> gameday / postgame', () => {
    const live = liveFor(finalLive, { lastUpdatedUpstream: '2026-12-20T21:15:00Z' })
    const s = resolveDashboardMode({ now: at('2026-12-20T21:20:00Z'), tz: ET, schedule: sched, season, live })
    expect(s.mode).toBe('gameday')
    expect(s.phase).toBe('postgame')
    expect(s.nextGame?.id).not.toBe(CAR_ID)
  })
  it('23:59 ET still postgame', () => {
    const s = resolveDashboardMode({ now: at('2026-12-21T04:59:00Z'), tz: ET, schedule: carFinal, season })
    expect(s.mode).toBe('gameday')
    expect(s.phase).toBe('postgame')
  })
  it('next day 00:01 ET -> regular, next game = Week 16 @ IND', () => {
    const s = resolveDashboardMode({ now: at('2026-12-21T05:01:00Z'), tz: ET, schedule: carFinal, season })
    expect(s.mode).toBe('regular')
    expect(s.nextGame?.week).toBe(16)
    expect(s.lastGame?.id).toBe(CAR_ID)
  })
  it('postponed game on its scheduled day never triggers game day', () => {
    const p = withGame(sched, CAR_ID, { status: 'postponed', statusDetail: 'Postponed' })
    const s = resolveDashboardMode({ now: at('2026-12-20T15:00:00Z'), tz: ET, schedule: p, season })
    expect(s.mode).toBe('regular')
    expect(s.nextGame?.id).not.toBe(CAR_ID)
  })
})

describe('late games crossing midnight (Week 17 BAL, Thu 8:15 PM ET = 2027-01-01T01:15Z)', () => {
  const BAL_ID = '401873156'
  it('with the live feed: overtime still "in" at 00:30 ET stays game day', () => {
    const live = liveFor(q2Live, { gameId: BAL_ID, state: 'in', status: 'in_progress', period: 5 })
    const s = resolveDashboardMode({ now: at('2027-01-01T05:30:00Z'), tz: ET, schedule: sched, season, live })
    expect(s.mode).toBe('gameday')
    expect(s.phase).toBe('live')
  })
  // useDashboard pass 1 (followGame) decides which game to follow. The schedule copy can still say
  // state 'pre' during the game; after local midnight the game is no longer "today" (fixed M3).
  it('pass-1 (schedule only, still "pre") at 00:30 ET keeps following the game', () => {
    expect(resolveDashboardMode({ now: at('2027-01-01T05:30:00Z'), tz: ET, schedule: sched, season }).mode).toBe('regular')
    expect(followGame({ now: at('2027-01-01T05:30:00Z'), tz: ET, schedule: sched, season })?.id).toBe(BAL_ID)
  })
  it('overtime past local midnight: cached live "in" keeps the game followed and game day live', () => {
    const now = at('2027-01-01T05:45:00Z') // 12:45 AM ET Fri, OT still going
    const live = liveFor(q2Live, { gameId: BAL_ID, state: 'in', status: 'in_progress', period: 5, overtime: true })
    const g = followGame({ now, tz: ET, schedule: sched, season, live })
    expect(g?.id).toBe(BAL_ID)
    const s = resolveDashboardMode({ now, tz: ET, schedule: sched, season, live })
    expect([s.mode, s.phase, s.game?.id]).toEqual(['gameday', 'live', BAL_ID])
  })
  it('even long after the 6 h window, a live "in" feed keeps the game followed', () => {
    const live = liveFor(q2Live, { gameId: BAL_ID, state: 'in', status: 'delayed' })
    expect(followGame({ now: at('2027-01-01T09:00:00Z'), tz: ET, schedule: sched, season, live })?.id).toBe(BAL_ID)
  })
  it('the next morning with no live data, nothing is followed', () => {
    expect(followGame({ now: at('2027-01-01T14:00:00Z'), tz: ET, schedule: sched, season })).toBeNull()
  })
  it('London viewer: same game kicks off 01:15 GMT Jan 1 -> game day is Jan 1 there', () => {
    const s = resolveDashboardMode({ now: at('2026-12-31T23:30:00Z'), tz: 'Europe/London', schedule: sched, season })
    expect(s.mode).toBe('regular') // still Dec 31 in London
    const s2 = resolveDashboardMode({ now: at('2027-01-01T00:30:00Z'), tz: 'Europe/London', schedule: sched, season })
    expect(s2.mode).toBe('gameday')
    expect(s2.game?.id).toBe(BAL_ID)
  })
})

describe('season-level transitions', () => {
  it('regular -> offseason when every game is final and nothing is scheduled', () => {
    const s = resolveDashboardMode({
      now: at('2026-03-15T14:00:00Z'),
      tz: ET,
      schedule: offSchedule as unknown as Schedule,
      season: offSeason as unknown as SeasonInfo,
    })
    expect(s.mode).toBe('offseason')
    expect(s.nextGame).toBeNull()
  })
  it('offseason -> regular when a preseason game is 20 days away', () => {
    const base = offSchedule as unknown as Schedule
    const pre: Game = { ...base.games[0]!, id: 'pre1', seasonType: 'pre', week: 1, weekLabel: 'Preseason Week 1', date: '2026-08-13T23:00:00.000Z', state: 'pre', status: 'scheduled', homeScore: null, awayScore: null, result: null }
    const s = resolveDashboardMode({
      now: at('2026-07-24T23:00:00Z'),
      tz: ET,
      schedule: { ...base, games: [...base.games, pre] },
      season: { ...(offSeason as unknown as SeasonInfo), currentType: 'off' },
    })
    expect(s.mode).toBe('regular')
    expect(s.reason).toBe('Preseason')
  })
  it('still offseason when the preseason game is 22 days away', () => {
    const base = offSchedule as unknown as Schedule
    const pre: Game = { ...base.games[0]!, id: 'pre1', seasonType: 'pre', week: 1, date: '2026-08-13T23:00:00.000Z', state: 'pre', status: 'scheduled', homeScore: null, awayScore: null, result: null }
    const s = resolveDashboardMode({ now: at('2026-07-22T23:00:00Z'), tz: ET, schedule: { ...base, games: [...base.games, pre] }, season: { ...(offSeason as unknown as SeasonInfo), currentType: 'off' } })
    expect(s.mode).toBe('offseason')
  })
  it('playoffPending when seed <= 7 after Week 18 with no postseason game listed', () => {
    const all = sched.games.map((g) => (g.seasonType === 'reg' ? { ...g, state: 'post' as const, status: 'final' as const, result: 'W' as const, timeValid: true } : g))
    const s = resolveDashboardMode({
      now: at('2027-01-12T15:00:00Z'),
      tz: ET,
      schedule: { ...sched, games: all, record: { ...sched.record!, playoffSeed: 3 } },
      season: { ...season, currentType: 'post', currentWeek: 1 },
    })
    expect(s.mode).toBe('regular')
    expect(s.playoffPending).toBe(true)
    expect(s.reason).toMatch(/Playoffs/)
  })
  it('no playoffPending when seed 9', () => {
    const all = sched.games.map((g) => (g.seasonType === 'reg' ? { ...g, state: 'post' as const, status: 'final' as const } : g))
    const s = resolveDashboardMode({
      now: at('2027-01-12T15:00:00Z'),
      tz: ET,
      schedule: { ...sched, games: all, record: { ...sched.record!, playoffSeed: 9 } },
      season: { ...season, currentType: 'post', currentWeek: 1 },
    })
    expect(s.playoffPending).toBe(false)
    expect(s.mode).toBe('offseason')
  })
  it('null schedule does not throw', () => {
    expect(() => resolveDashboardMode({ now: Date.now(), tz: ET, schedule: null, season: null })).not.toThrow()
  })
  it('game with status "unknown" is treated as upcoming, not dropped', () => {
    const u = withGame(sched, CAR_ID, { status: 'unknown' })
    const s = resolveDashboardMode({ now: at('2026-12-18T15:00:00Z'), tz: ET, schedule: u, season })
    expect(s.nextGame?.id).toBe(CAR_ID)
  })
})
