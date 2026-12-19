// Synthetic mini-league: one 8-team conference with two divisions (East E1-E4, West W1-W4),
// one wild card (3 playoff teams), plus an NFC filler club N1 used only to pad records
// without touching head-to-head, division or conference records.
import { describe, expect, it } from 'vitest'
import { conferenceSeeds, roadToPlayoffs } from './engine'
import type { EngineGame, EngineInput, EngineTeam } from './types'

const team = (id: string, division: EngineTeam['division'], conference: EngineTeam['conference'] = 'AFC'): EngineTeam => ({
  id,
  abbr: id,
  name: id,
  conference,
  division,
})
const TEAMS: EngineTeam[] = [
  ...['E1', 'E2', 'E3', 'E4'].map((id) => team(id, 'East')),
  ...['W1', 'W2', 'W3', 'W4'].map((id) => team(id, 'West')),
  team('N1', 'East', 'NFC'),
]

let seq = 0
/** played game; `winner` is home, away or 'tie' */
function played(week: number, home: string, away: string, winner: string): EngineGame {
  const hs = winner === home ? 24 : winner === 'tie' ? 17 : 10
  const as = winner === away ? 24 : winner === 'tie' ? 17 : 10
  return { id: `g${++seq}`, week, homeId: home, awayId: away, homeScore: hs, awayScore: as, final: true }
}
const upcoming = (week: number, home: string, away: string): EngineGame => ({
  id: `${away}@${home}-w${week}`,
  week,
  homeId: home,
  awayId: away,
  homeScore: null,
  awayScore: null,
  final: false,
})
/** n filler games against N1 (won or lost) starting at `week` */
const filler = (t: string, n: number, result: 'win' | 'loss', week = 10): EngineGame[] =>
  Array.from({ length: n }, (_, i) => played(week + i, t, 'N1', result === 'win' ? t : 'N1'))

const input = (games: EngineGame[], focusTeamId = 'E1', currentWeek = 7): EngineInput => ({
  season: 2026,
  teams: TEAMS,
  games,
  focusTeamId,
  currentWeek,
  wildCards: 1,
})
const westFiller = [...filler('W1', 6, 'win'), ...filler('W2', 1, 'win'), ...filler('W3', 1, 'win'), ...filler('W4', 1, 'win')]

describe('division tiebreakers (final standings)', () => {
  it('head-to-head decides a two-club division tie', () => {
    const games = [
      played(1, 'E2', 'E1', 'E2'),
      played(2, 'E1', 'E2', 'E2'),
      played(3, 'E1', 'E3', 'E1'),
      played(4, 'E3', 'E1', 'E1'),
      played(5, 'E1', 'E4', 'E1'),
      played(6, 'E4', 'E1', 'E1'),
      played(3, 'E2', 'E3', 'E2'),
      played(4, 'E3', 'E2', 'E3'),
      played(5, 'E2', 'E4', 'E2'),
      played(6, 'E4', 'E2', 'E4'),
      ...westFiller,
    ]
    const seeds = conferenceSeeds(input(games), 'AFC')
    const e1 = seeds.find((s) => s.teamId === 'E1')!
    const e2 = seeds.find((s) => s.teamId === 'E2')!
    expect(e2.divisionWinner).toBe(true)
    expect(e1.divisionWinner).toBe(false)
    expect(e2.unresolvedTie).toBe(false)
  })

  it('division record decides when head-to-head is split', () => {
    const games = [
      played(1, 'E1', 'E2', 'E1'),
      played(2, 'E2', 'E1', 'E2'),
      played(3, 'E1', 'E3', 'E1'),
      played(4, 'E3', 'E1', 'E1'),
      played(5, 'E1', 'E4', 'E1'),
      played(6, 'E4', 'E1', 'E1'),
      played(3, 'E2', 'E3', 'E2'),
      played(4, 'E3', 'E2', 'E2'),
      played(5, 'E2', 'E4', 'E2'),
      played(6, 'E4', 'E2', 'E4'),
      // overall: E1 5-1 + 1 filler loss = 5-2; E2 4-2 + 1 filler win = 5-2
      ...filler('E1', 1, 'loss'),
      ...filler('E2', 1, 'win'),
      ...westFiller,
    ]
    const seeds = conferenceSeeds(input(games), 'AFC')
    expect(seeds.find((s) => s.teamId === 'E1')!.divisionWinner).toBe(true)
    expect(seeds.find((s) => s.teamId === 'E2')!.divisionWinner).toBe(false)
  })
})

describe('wild-card seeding', () => {
  it('two clubs from different divisions: head-to-head', () => {
    const games = [
      ...filler('E1', 6, 'win'),
      ...filler('W1', 6, 'win'),
      played(1, 'W2', 'E2', 'W2'),
      ...filler('E2', 4, 'win'),
      ...filler('W2', 3, 'win'),
      ...filler('W2', 1, 'loss', 20),
    ]
    const seeds = conferenceSeeds(input(games), 'AFC')
    expect(seeds.slice(0, 3).map((s) => s.teamId)).toEqual(['E1', 'W1', 'W2'])
    expect(seeds[2]!.divisionWinner).toBe(false)
  })

  it('three clubs: reduce to one club per division first, then head-to-head', () => {
    // E2 beat W3, W2 beat E2, W3 beat W2; all 4-1. W3 wins the W2/W3 division tiebreak,
    // then E2 beats W3 head-to-head, so E2 is the wild card even though W2 beat E2.
    const games = [
      ...filler('E1', 6, 'win'),
      ...filler('W1', 6, 'win'),
      played(1, 'E2', 'W3', 'E2'),
      played(2, 'W2', 'E2', 'W2'),
      played(3, 'W3', 'W2', 'W3'),
      ...filler('E2', 3, 'win'),
      ...filler('W2', 3, 'win'),
      ...filler('W3', 3, 'win'),
    ]
    const seeds = conferenceSeeds(input(games), 'AFC')
    expect(seeds.slice(0, 5).map((s) => s.teamId)).toEqual(['E1', 'W1', 'E2', 'W3', 'W2'])
  })
})

describe('live race: magic numbers, clinch scenarios, elimination', () => {
  // After week 6: E1 5-0 (beat E2 and E4), E2 4-1, E3 0-5, E4 0-5, W1 6-0 (season over).
  // Left: week 7 E3@E1 and E2@E4, week 8 E1@E2.
  const games = [
    played(1, 'E1', 'E2', 'E1'),
    played(2, 'E1', 'E4', 'E1'),
    ...filler('E1', 3, 'win'),
    ...filler('E2', 4, 'win'),
    ...filler('E3', 5, 'loss'),
    ...filler('E4', 4, 'loss'),
    ...filler('W1', 6, 'win'),
    upcoming(7, 'E1', 'E3'),
    upcoming(7, 'E4', 'E2'),
    upcoming(8, 'E2', 'E1'),
  ]

  it('two-team division race: exact magic number uses the tiebreaker in hand', () => {
    const r = roadToPlayoffs(input(games))
    // E2 can reach 6 wins, E1 has 5. A 6-1 / 6-1 tie goes to E1 on division record (3-1 vs 2-1),
    // so the exact magic number is 1 (the tiebreaker-free number would be 2).
    expect(r.magic.division).toBe(1)
    expect(r.magicExact.division).toBe(true)
    expect(r.magicRival.division).toBe('E2')
    expect(r.divisionStatus).toBe('alive')
  })

  it('playoff spot already clinched: nobody else can pass E1 for the one wild card', () => {
    const r = roadToPlayoffs(input(games))
    expect(r.playoffStatus).toBe('clinched')
    expect(r.status).toBe('clinched-playoffs')
    expect(r.magic.playoffs).toBeNull()
    // W1 (6-0, done) is the bye rival: E1 needs 2 more (wins) to pass 6
    expect(r.magic.bye).toBe(2)
    expect(r.magicRival.bye).toBe('W1')
  })

  it('this week: E1 clinches the division with a win OR an E2 loss', () => {
    const r = roadToPlayoffs(input(games))
    expect(r.thisWeek.canClinchDivision).toBe(true)
    const div = r.thisWeek.scenarios.filter((s) => s.outcome === 'division' && s.certain)
    const texts = div.map((s) => s.conditions.map((c) => c.text))
    expect(texts).toContainEqual(['E1 win vs E3'])
    expect(texts).toContainEqual(['E2 lose at E4'])
    // a tie in both games also works: 5.5-1-1 vs 5.5-1-1 goes to E1 on division record
    expect(texts).toContainEqual(["E3 and E1 tie", "E2 lose or tie at E4"])
    expect(div).toHaveLength(3)
    const e2Game = div.find((s) => s.conditions[0]!.gameId === 'E2@E4-w7')!
    expect(e2Game.conditions[0]!.needs).toBe('homeWin')
    // root for E4 against E2
    expect(r.rootFor).toContainEqual(expect.objectContaining({ gameId: 'E2@E4-w7', prefer: 'home' }))
    expect(r.remaining.map((g) => g.opponentId)).toEqual(['E3', 'E2'])
  })

  it('division clinched after E1 wins week 7', () => {
    const after = games.map((g) => (g.id === 'E3@E1-w7' ? { ...g, homeScore: 21, awayScore: 3, final: true } : g))
    const r = roadToPlayoffs(input(after, 'E1', 8))
    expect(r.divisionStatus).toBe('clinched')
    expect(r.status).toBe('clinched-division')
    expect(r.magic.division).toBeNull()
  })

  it('eliminated: E4 cannot win the division and two clubs are surely ahead for one wild card', () => {
    const r = roadToPlayoffs(input(games, 'E4'))
    expect(r.divisionStatus).toBe('eliminated')
    expect(r.playoffStatus).toBe('eliminated')
    expect(r.status).toBe('eliminated')
    expect(r.magic.playoffs).toBeNull()
    expect(r.magic.division).toBeNull()
  })

  it('E2 has clinched the wild card (nobody else can reach 4 wins) but not the division', () => {
    const r = roadToPlayoffs(input(games, 'E2'))
    expect(r.playoffStatus).toBe('clinched')
    expect(r.divisionStatus).toBe('alive')
    expect(r.thisWeek.canBeEliminated).toBe(false)
    // E2 can only win the division by winning out AND E1 losing to E3 (6-1 vs 5-2)
    expect(r.magic.division).toBe(4)
  })
})
