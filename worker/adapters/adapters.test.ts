// Adapter tests against the real research samples (ESPN, nflverse, Bengals.com RSS).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gamesFromSchedule, injuriesFromEspn, liveGameFromSummary, scoringPlaysFrom, recordFromEspn, seasonFromScoreboard, standingsFromEspn } from './espn'
import { scheduleFromNflverse, parseCsv } from './nflverse'
import { newsFromRss, mergeNews } from './rss'
import { scheduleSchema, liveGameSchema, standingsSchema } from '../../src/lib/schemas'

const dir = join(__dirname, '../../docs/research/samples')
const J = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const T = (f: string) => readFileSync(join(dir, f), 'utf8')

describe('ESPN adapters', () => {
  it('season from scoreboard calendar', () => {
    const s = seasonFromScoreboard(J('espn-scoreboard.json'), 'x')
    expect(s).toMatchObject({ year: 2026, currentType: 'reg', currentWeek: 15 })
    expect(s.phases.map((p) => p.type)).toEqual(['pre', 'reg', 'post', 'off'])
  })

  it('schedule: 17 regular games, statuses, TBD, OT, broadcasts', () => {
    const raw = J('espn-schedule-2026-reg.json')
    const games = gamesFromSchedule(raw, 'reg')
    expect(games).toHaveLength(17)
    const car = games.find((g) => g.id === '401873129')!
    expect(car).toMatchObject({ isHome: false, state: 'pre', status: 'scheduled', homeScore: null, weekLabel: 'Week 15' })
    expect(car.opponent.abbr).toBe('CAR')
    expect(car.broadcasts).toEqual([{ network: 'Fox', kind: 'tv' }])
    expect(games.find((g) => g.week === 18)!.timeValid).toBe(false)
    expect(games.find((g) => g.week === 8)!).toMatchObject({ overtime: true, result: 'W' })
    expect(games.find((g) => g.week === 17)!.broadcasts[0]).toEqual({ network: 'Prime Video', kind: 'streaming' })
    const rec = recordFromEspn(raw, J('espn-team.json'))
    expect(rec).toMatchObject({ summary: '9-4', playoffSeed: 4, streak: 'W1', standingSummary: '1st in AFC North', divisionRecord: '2-2' })
    expect(scheduleSchema.safeParse({ season: 2026, byeWeek: 6, record: rec, games, source: 'espn', fetchedAt: 'x' }).success).toBe(true)
  })

  it('preseason labels and broadcasts', () => {
    const pre = gamesFromSchedule(J('espn-schedule-2026-pre.json'), 'pre')
    expect(pre.map((g) => g.weekLabel)).toEqual(['Preseason Week 1', 'Preseason Week 2', 'Preseason Week 3'])
    expect(pre[0]!.broadcasts.map((b) => b.network)).toEqual(['Bengals Preseason TV Network'])
  })

  it('standings: AFC North in ESPN order, conference by seed', () => {
    const s = standingsFromEspn(J('espn-standings-group8.json'), 'x')
    expect(s.division.map((r) => r.team.abbr)).toEqual(['CIN', 'CLE', 'PIT', 'BAL'])
    expect(s.conference).toHaveLength(16)
    expect(s.conference[0]!.playoffSeed).toBe(1)
    expect(s.division[0]).toMatchObject({ wins: 9, losses: 4, playoffSeed: 4, streak: 'W1', divisionRecord: '2-2', conferenceRecord: '6-3' })
    expect(s.conference.find((r) => r.team.abbr === 'MIA')!.clincher?.description).toMatch(/Eliminated/)
    expect(standingsSchema.safeParse(s).success).toBe(true)
  })

  it('final game summary', () => {
    const l = liveGameFromSummary(J('espn-summary-401873119.json'), null, 'x')
    expect(l).toMatchObject({ state: 'post', status: 'final', homeScore: 30, awayScore: 20, situation: null, attendance: 66501 })
    expect(l.homeLinescores).toEqual([3, 10, 7, 10])
    expect(l.drives).toHaveLength(19)
    expect(l.drives[0]!.current).toBe(false)
    expect(l.scoringPlays.length).toBeGreaterThan(0)
    expect(l.teamStats.find((t) => t.name === 'totalYards')).toBeTruthy()
    expect(l.playerStats.find((c) => c.name === 'passing')!.columns[0]).toBe('C/ATT')
    expect(l.winProbabilityHome).toBe(1)
    expect(liveGameSchema.safeParse(l).success).toBe(true)
  })

  it('scoring plays credit the scoring team, not the drive (CIN fumble-return TD on a KC drive)', () => {
    const raw = J('espn-siteweb-summary-401873119.json')
    const l = liveGameFromSummary(raw, null, 'x')
    const fumble = l.scoringPlays.find((p) => /Fumble Recovery/.test(p.text))!
    expect(fumble).toMatchObject({ teamId: '4', type: 'TD', homeScore: 30, awayScore: 20 })
    // It sits on a KC (12) drive.
    expect(l.drives.find((d) => d.plays.some((p) => p.id === fumble.id))!.teamId).toBe('12')
    // Without ESPN's team ref, the score delta decides.
    const stripped = raw.scoringPlays.map((p: Record<string, unknown>) => ({ ...p, team: undefined }))
    const fallback = scoringPlaysFrom(stripped, '4', '12')
    expect(fallback.map((p) => p.teamId)).toEqual(l.scoringPlays.map((p) => p.teamId))
  })

  it('pregame summary', () => {
    const l = liveGameFromSummary(J('espn-summary-401873129-pregame.json'), null, 'x')
    expect(l).toMatchObject({ state: 'pre', status: 'scheduled', drives: [], winProbabilityHome: null })
  })

  it('live summary with sparse/unknown situation never throws', () => {
    const raw = J('espn-summary-401873119.json')
    raw.header.competitions[0].status = { period: 3, displayClock: '7:00', type: { name: 'STATUS_WEIRD', state: 'in' } }
    raw.header.competitions[0].situation = { down: 2, distance: 5, yardLine: 30, possession: '12' }
    const l = liveGameFromSummary(raw, null, 'x')
    expect(l.status).toBe('in_progress')
    expect(l.situation).toMatchObject({ possessionTeamId: '12', down: 2, yardsToEndzone: 30, homeTimeouts: null })
    expect(() => liveGameFromSummary({}, null, 'x')).not.toThrow()
  })

  it('injuries drop Active entries and editorial comments', () => {
    const inj = injuriesFromEspn(J('espn-injuries-team4.json'))
    expect(inj.length).toBe(4)
    expect(inj.every((i) => i.status !== 'Active')).toBe(true)
    expect(JSON.stringify(inj)).not.toMatch(/Comment/)
  })
})

describe('nflverse adapter', () => {
  it('parses quoted CSV', () => {
    expect(parseCsv('a,"b,""c""",d\r\n1,2,3\n')).toEqual([['a', 'b,"c"', 'd'], ['1', '2', '3']])
  })
  it('2026 CIN schedule with DST-correct kickoffs', () => {
    const s = scheduleFromNflverse(T('nflverse-games-2025-2026.csv'), 2026, Date.parse('2026-12-18T12:00:00Z'), 'x')
    expect(s.source).toBe('nflverse')
    expect(s.games).toHaveLength(17)
    expect(s.byeWeek).toBe(6)
    expect(s.record?.summary).toBe('9-4')
    const car = s.games.find((g) => g.id === '401873129')!
    expect(car.date).toBe('2026-12-20T18:00:00.000Z')
    expect(s.games.find((g) => g.week === 1)!.date).toBe('2026-09-13T17:00:00.000Z')
    expect(s.games.find((g) => g.week === 8)!).toMatchObject({ overtime: true, date: '2026-11-01T18:00:00.000Z' })
    expect(s.games.find((g) => g.week === 9)!.neutralSite).toBe(true)
    expect(s.games.find((g) => g.week === 18)!.timeValid).toBe(false)
    expect(scheduleSchema.safeParse(s).success).toBe(true)
  })
})

describe('RSS adapter', () => {
  it('parses Bengals.com feed and merges with dedupe', () => {
    const items = newsFromRss(T('rss-bengals-rss-news.xml'))
    expect(items.length).toBe(16) // sample file is truncated mid-item 17
    expect(items[0]!.title).toMatch(/Tee Higgins/)
    expect(items[0]!.source).toBe('bengals.com')
    expect(items[0]!.summary).not.toMatch(/<|CDATA/)
    const merged = mergeNews([items, items], 30)
    expect(merged).toHaveLength(16)
  })
})
