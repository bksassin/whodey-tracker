// Adapter tests against the real research samples (ESPN, nflverse, Bengals.com RSS).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fpiFromEspn, gamesFromSchedule, injuriesFromEspn, liveGameFromSummary, scoringPlaysFrom, recordFromEspn, seasonFromScoreboard, standingsFromEspn } from './espn'
import { espnAbbr, leagueGamesFromNflverse, scheduleFromNflverse, parseCsv } from './nflverse'
import { newsFromRss, mergeNews } from './rss'
import { CLUB_SITES } from '../../src/lib/clubSites'
import { scheduleSchema, liveGameSchema, standingsSchema, leagueGamesSchema, teamFpiSchema } from '../../src/lib/schemas'
import { TEAMS } from '../../src/lib/teams'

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

describe('standings: NFC, league and FPI', () => {
  const fpiPages = () => [J('espn-core-powerindex.json'), J('espn-core-powerindex-page2.json')]

  it('FPI from the two powerindex pages: 32 teams, 0-100 percentages, no bye field', () => {
    const fpi = fpiFromEspn(fpiPages())
    expect(Object.keys(fpi)).toHaveLength(32)
    expect(fpi['25']).toMatchObject({ fpi: 8.677, fpiRank: 1, projectedWins: 15.491, projectedLosses: 1.505, playoffPct: 100, divisionPct: 100, confChampPct: 76, titlePct: 39.8, byePct: null, lastUpdated: '2026-12-18T16:06:00.000Z' })
    const cin = fpi['4']!
    expect(cin.playoffPct).toBe(99)
    expect(cin.divisionPct).toBe(74.9)
    for (const v of Object.values(fpi)) expect(teamFpiSchema.safeParse(v).success).toBe(true)
  })

  it('FPI probabilities given as 0-1 are scaled to 0-100', () => {
    const page = { items: [{ team: { $ref: 'http://x/teams/4?lang=en' }, predictives: [{ name: 'fpi', value: 1 }, { name: 'probmakeplayoffs', value: 0.5 }, { name: 'probwintitle', value: 0.012 }] }] }
    expect(fpiFromEspn([page])['4']).toMatchObject({ playoffPct: 50, titlePct: 1.2, fpiRank: null, lastUpdated: null })
  })

  it('AFC + NFC + FPI: 16 + 16 by seed, 32 league rows, clinchers and eliminated dates', () => {
    const fpi = fpiFromEspn(fpiPages())
    const s = standingsFromEspn(J('espn-siteweb-standings-afc-2026-12-19.json'), 'x', { nfc: J('espn-siteweb-standings-nfc-2026-12-19.json'), fpi })
    expect(s.conference).toHaveLength(16)
    expect(s.nfc).toHaveLength(16)
    expect(s.nfc.map((r) => r.playoffSeed)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1))
    expect(s.nfc.every((r) => r.conference === 'NFC')).toBe(true)
    expect(s.league).toHaveLength(32)
    expect(new Set(s.league.map((r) => r.team.id)).size).toBe(32)
    for (const r of s.league) expect(TEAMS.find((t) => t.id === r.team.id)).toMatchObject({ conference: r.conference, division: r.division })
    expect(s.division.map((r) => r.team.abbr)).toHaveLength(4)
    for (const abbr of ['MIA', 'TEN', 'LAC']) {
      const r = s.conference.find((x) => x.team.abbr === abbr)!
      expect(r.clincher).toEqual({ code: 'e', description: 'Eliminated from Playoff Contention' })
    }
    expect(s.conference.find((r) => r.team.abbr === 'MIA')!.eliminatedDate).toBe('2026-12-06')
    expect(s.nfc.find((r) => r.team.abbr === 'SF')).toMatchObject({ playoffSeed: 1, clincher: { code: 'z' }, eliminatedDate: null })
    expect(s.nfc.find((r) => r.team.abbr === 'ARI')!.eliminatedDate).toBe('2026-12-07')
    expect(s.conference.find((r) => r.team.abbr === 'CIN')!.playoffSeed).toBe(4)
    expect(s.fpi?.['4']?.playoffPct).toBe(99)
    expect(standingsSchema.safeParse(s).success).toBe(true)
  })

  it('NFC failure keeps the AFC response working (nfc [], league = AFC, fpi null)', () => {
    const s = standingsFromEspn(J('espn-siteweb-standings-afc-2026-12-19.json'), 'x', { nfc: null })
    expect(s.nfc).toEqual([])
    expect(s.league).toHaveLength(16)
    expect(s.fpi).toBeNull()
    expect(standingsSchema.safeParse(s).success).toBe(true)
  })
})

describe('nflverse league games', () => {
  it('maps nflverse abbreviations to ESPN', () => {
    expect(['LA', 'WAS', 'JAX', 'LV', 'CIN', 'OAK'].map(espnAbbr)).toEqual(['LAR', 'WSH', 'JAX', 'LV', 'CIN', 'OAK'])
  })

  it('2026 season: 272 regular games, ESPN abbreviations, finals, kickoffs', () => {
    const lg = leagueGamesFromNflverse(T('nflverse-games-2026.csv'), 2026, 'x')
    expect(lg).toMatchObject({ season: 2026, source: 'nflverse' })
    expect(lg.games).toHaveLength(272)
    expect(lg.games.every((g) => g.seasonType === 'regular')).toBe(true)
    const espnAbbrs = new Set(TEAMS.map((t) => t.abbr))
    for (const g of lg.games) {
      expect(espnAbbrs.has(g.homeAbbr)).toBe(true)
      expect(espnAbbrs.has(g.awayAbbr)).toBe(true)
      expect(g.final).toBe(g.homeScore !== null && g.awayScore !== null)
    }
    const abbrs = new Set(lg.games.flatMap((g) => [g.homeAbbr, g.awayAbbr]))
    expect(abbrs.has('LAR') && abbrs.has('WSH') && !abbrs.has('LA') && !abbrs.has('WAS')).toBe(true)
    const kc = lg.games.find((g) => g.id === '401873119')!
    expect(kc).toMatchObject({ homeAbbr: 'CIN', awayAbbr: 'KC', final: true, homeScore: 30, awayScore: 20 })
    const car = lg.games.find((g) => g.id === '401873129')!
    expect(car).toMatchObject({ week: 15, homeAbbr: 'CAR', awayAbbr: 'CIN', final: false, homeScore: null, kickoff: '2026-12-20T18:00:00.000Z' })
    // Weeks ascend; each team plays 17 games.
    expect(lg.games.map((g) => g.week)).toEqual([...lg.games.map((g) => g.week)].sort((a, b) => a - b))
    for (const t of TEAMS) expect(lg.games.filter((g) => g.homeAbbr === t.abbr || g.awayAbbr === t.abbr)).toHaveLength(17)
    expect(leagueGamesSchema.safeParse(lg).success).toBe(true)
  })

  it('postseason game types map to post weeks 1-4 and EDT kickoffs convert', () => {
    const csv = [
      'game_id,season,game_type,week,gameday,gametime,away_team,away_score,home_team,home_score,espn',
      '2025_19_LA_WAS,2025,WC,19,2026-01-10,16:30,LA,27,WAS,24,111',
      '2025_22_JAX_SF,2025,SB,22,2026-02-08,18:30,JAX,,SF,,',
      '2025_01_LV_NE,2025,REG,1,2025-09-07,13:00,LV,20,NE,13,222',
      '2024_01_X_Y,2024,REG,1,2024-09-07,13:00,KC,1,BAL,2,333',
    ].join('\n')
    const lg = leagueGamesFromNflverse(csv, 2025, 'x')
    expect(lg.games.map((g) => [g.id, g.seasonType, g.week, g.awayAbbr, g.homeAbbr, g.final])).toEqual([
      ['222', 'regular', 1, 'LV', 'NE', true],
      ['111', 'post', 1, 'LAR', 'WSH', true],
      ['2025_22_JAX_SF', 'post', 4, 'JAX', 'SF', false],
    ])
    expect(lg.games[0]!.kickoff).toBe('2025-09-07T17:00:00.000Z')
    expect(lg.games[1]!.kickoff).toBe('2026-01-10T21:30:00.000Z')
    expect(leagueGamesSchema.safeParse(lg).success).toBe(true)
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
    const items = newsFromRss(T('rss-bengals-rss-news.xml'), CLUB_SITES['4']!)
    expect(items.length).toBe(16) // sample file is truncated mid-item 17
    expect(items[0]!.title).toMatch(/Tee Higgins/)
    expect(items[0]!.source).toBe('bengals.com')
    expect(items[0]!.summary).not.toMatch(/<|CDATA/)
    const merged = mergeNews([items, items], 30)
    expect(merged).toHaveLength(16)
  })
})
