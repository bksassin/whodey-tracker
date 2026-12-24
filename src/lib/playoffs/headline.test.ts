import { describe, expect, it } from 'vitest'
import { roadToPlayoffs } from './engine'
import { playoffHeadline } from './headline'
import { input2026 } from './__fixtures__/nflverse'
import type { EngineGame, EngineInput, EngineTeam, RemainingGame, RoadToPlayoffs } from './types'

// ---- pure: constructed engine outputs -------------------------------------------------------

const rem = (n: number): RemainingGame[] => Array.from({ length: n }, (_, i) => ({ gameId: `g${i}`, week: 18 - n + i + 1, opponentId: 'X', home: i % 2 === 0 }))
type H = Parameters<typeof playoffHeadline>[0]
const road = (over: Partial<H> & { left?: number }): H => ({
  status: 'alive',
  remaining: rem(over.left ?? 3),
  ownWins: { playoffs: null, winOutNeedsTiebreakers: false },
  seedIfEndedToday: null,
  ...over,
})

describe('playoffHeadline (constructed engine outputs)', () => {
  it('settled statuses', () => {
    expect(playoffHeadline(road({ status: 'clinched-bye' }), 'AFC North')).toEqual({ text: 'Clinched the No. 1 seed and a first-round bye.', tone: 'good' })
    expect(playoffHeadline(road({ status: 'clinched-division' }), 'AFC North').text).toBe('Clinched the AFC North title and a playoff spot.')
    expect(playoffHeadline(road({ status: 'clinched-playoffs' }), 'AFC North')).toEqual({ text: 'Clinched a playoff spot.', tone: 'good' })
    expect(playoffHeadline(road({ status: 'eliminated' }), 'AFC North')).toEqual({ text: 'Eliminated from playoff contention.', tone: 'bad' })
  })

  it('win out (own wins needed = games left)', () => {
    expect(playoffHeadline(road({ left: 2, ownWins: { playoffs: 2, winOutNeedsTiebreakers: false } }), 'AFC North').text).toBe("Win the last two games and they're in.")
    expect(playoffHeadline(road({ left: 1, ownWins: { playoffs: 1, winOutNeedsTiebreakers: false } }), 'AFC North').text).toBe("Win the last game and they're in.")
    expect(playoffHeadline(road({ left: 2, seedIfEndedToday: 6, ownWins: { playoffs: 2, winOutNeedsTiebreakers: false } }), 'AFC North').text).toBe(
      "In for now as the No. 6 seed — win the last two games and they're in.",
    )
  })

  it('fewer wins than games left', () => {
    expect(playoffHeadline(road({ left: 3, ownWins: { playoffs: 2, winOutNeedsTiebreakers: false } }), 'AFC North').text).toBe("Two more wins and they're in, with 3 games left.")
    expect(playoffHeadline(road({ left: 4, seedIfEndedToday: 1, ownWins: { playoffs: 1, winOutNeedsTiebreakers: false } }), 'AFC North').text).toBe(
      "In for now as the No. 1 seed — one more win and they're in, with 4 games left.",
    )
  })

  it('winning out only works if tiebreakers go their way', () => {
    expect(playoffHeadline(road({ left: 2, ownWins: { playoffs: null, winOutNeedsTiebreakers: true } }), 'AFC North').text).toBe(
      'Winning out gets them in if tiebreakers go their way.',
    )
  })

  it('winning out is not enough on its own', () => {
    expect(playoffHeadline(road({ left: 3, seedIfEndedToday: 7 }), 'AFC North')).toEqual({ text: 'In for now as the No. 7 seed, with 3 games left.', tone: 'neutral' })
    expect(playoffHeadline(road({ left: 3 }), 'AFC North').text).toBe('They need wins and some help from other teams.')
  })

  it('early season: no win-out talk, just where they stand', () => {
    expect(playoffHeadline(road({ left: 12, seedIfEndedToday: 3, ownWins: { playoffs: 12, winOutNeedsTiebreakers: false } }), 'AFC North').text).toBe(
      'In for now as the No. 3 seed, with 12 games left.',
    )
    expect(playoffHeadline(road({ left: 7 }), 'AFC North').text).toBe('Outside the playoff picture for now, with 7 games left.')
    expect(playoffHeadline(road({ left: 7, seedIfEndedToday: 5 }), 'AFC North').text).toBe('In for now as the No. 5 seed, with 7 games left.')
  })

  it('their games are done but the race is not', () => {
    expect(playoffHeadline(road({ left: 0, seedIfEndedToday: 7 }), 'AFC North').text).toBe('In for now as the No. 7 seed, with their games done and other results still to come.')
    expect(playoffHeadline(road({ left: 0 }), 'AFC North').text).toBe('Their games are done, so they need help from other teams to get in.')
  })

  it('uses the division name it is given', () => {
    expect(playoffHeadline(road({ status: 'clinched-division' }), 'AFC South').text).toBe('Clinched the AFC South title and a playoff spot.')
  })
})

// ---- engine: ownWins on a synthetic mini-league ---------------------------------------------
// One 8-team conference (East E1-E4, West W1-W4), ONE wild card (3 playoff teams), and an NFC
// filler club N1 whose games pad records without touching head-to-head or division records.

const team = (id: string, division: EngineTeam['division'], conference: EngineTeam['conference'] = 'AFC'): EngineTeam => ({ id, abbr: id, name: id, conference, division })
const TEAMS: EngineTeam[] = [...['E1', 'E2', 'E3', 'E4'].map((id) => team(id, 'East')), ...['W1', 'W2', 'W3', 'W4'].map((id) => team(id, 'West')), team('N1', 'East', 'NFC')]
let seq = 0
const vsN1 = (t: string, wins: number, losses: number): EngineGame[] =>
  Array.from({ length: wins + losses }, (_, i) => {
    const won = i < wins
    return { id: `p${++seq}`, week: 1 + i, homeId: t, awayId: 'N1', homeScore: won ? 24 : 10, awayScore: won ? 10 : 24, final: true }
  })
const leftVsN1 = (t: string, n: number): EngineGame[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${t}-u${i}`, week: 15 + i, homeId: t, awayId: 'N1', homeScore: null, awayScore: null, final: false }))
const league = (rows: [string, number, number, number][]): EngineInput => ({
  season: 2026,
  teams: TEAMS,
  games: rows.flatMap(([t, w, l, left]) => [...vsN1(t, w, l), ...leftVsN1(t, left)]),
  focusTeamId: 'E1',
  currentWeek: 15,
  wildCards: 1,
})
const ALSO_RANS: [string, number, number, number][] = [
  ['E3', 0, 5, 0],
  ['E4', 0, 5, 0],
  ['W3', 0, 5, 0],
  ['W4', 0, 5, 0],
]

describe('engine ownWins + headline (synthetic)', () => {
  it('any two of the last three: W1 and W2 can both reach 6, E2 tops out at 7', () => {
    // E1 5-0 (3 left, floor 5). At 7 wins only E2 (division) and W1 can still match them:
    // W1 takes the West, so E1 is the wild card at worst. At 6 wins W2 can also get there,
    // and W1 + W2 can both finish ahead of the wild card: not proven.
    const r: RoadToPlayoffs = roadToPlayoffs(league([['E1', 5, 0, 3], ['E2', 4, 1, 3], ['W1', 6, 1, 3], ['W2', 3, 2, 3], ...ALSO_RANS]))
    expect(r.status).toBe('alive')
    expect(r.ownWins).toEqual({ playoffs: 2, winOutNeedsTiebreakers: false })
    expect(r.seedIfEndedToday).toBe(1)
    expect(playoffHeadline(r, 'AFC North').text).toBe("In for now as the No. 1 seed — two more wins and they're in, with 3 games left.")
  })

  it('win out: two left, only 7 wins clears everyone in the East', () => {
    const r = roadToPlayoffs(league([['E1', 5, 0, 2], ['E2', 4, 1, 2], ['W1', 6, 1, 3], ['W2', 3, 2, 3], ...ALSO_RANS]))
    expect(r.ownWins).toEqual({ playoffs: 2, winOutNeedsTiebreakers: false })
    expect(playoffHeadline(r, 'AFC North').text).toBe("In for now as the No. 1 seed — win the last two games and they're in.")
  })

  it('needs help: two West teams and an East rival can all finish ahead even if E1 wins out', () => {
    // E1 2-3 with 2 left (max 4). E2 (3-0), W1 (6-0) and W2 (4-0) all have 3+ wins already and
    // can each get past 4, so with one wild card E1 needs other results.
    const r = roadToPlayoffs(league([['E1', 2, 3, 2], ['E2', 3, 0, 2], ['W1', 6, 0, 1], ['W2', 4, 0, 1], ...ALSO_RANS]))
    expect(r.status).toBe('alive')
    expect(r.ownWins).toEqual({ playoffs: null, winOutNeedsTiebreakers: false })
    expect(r.seedIfEndedToday).toBeNull()
    expect(playoffHeadline(r, 'AFC North').text).toBe('They need wins and some help from other teams.')
  })

  it('no own-wins path once eliminated or clinched', () => {
    const out = roadToPlayoffs(league([['E1', 0, 5, 1], ['E2', 5, 0, 1], ['W1', 6, 0, 1], ['W2', 5, 0, 1], ...ALSO_RANS]))
    expect(out.status).toBe('eliminated')
    expect(out.ownWins).toEqual({ playoffs: null, winOutNeedsTiebreakers: false })
    expect(playoffHeadline(out, 'AFC North').text).toBe('Eliminated from playoff contention.')
    const inn = roadToPlayoffs(league([['E1', 9, 0, 1], ['E2', 4, 1, 1], ['W1', 6, 0, 1], ['W2', 3, 2, 1], ...ALSO_RANS]))
    expect(inn.status).not.toBe('alive')
    expect(inn.ownWins.playoffs).toBeNull()
    expect(playoffHeadline(inn, 'AFC North').tone).toBe('good')
  })
})

// ---- engine: real 2026 data through Thursday of Week 15 -------------------------------------

describe('engine ownWins + headline (2026 Week 15, real results)', () => {
  it('Bengals 9-4, four left: any three wins clinch (Patriots can reach 11 at most)', () => {
    const r = roadToPlayoffs(input2026('CIN'))
    expect(r.ownWins).toEqual({ playoffs: 3, winOutNeedsTiebreakers: false })
    expect(playoffHeadline(r, 'AFC North')).toEqual({ text: "In for now as the No. 4 seed — three more wins and they're in, with 4 games left.", tone: 'neutral' })
  }, 20_000)

  it('Patriots 7-6: winning out (11-6) is not proven enough', () => {
    const r = roadToPlayoffs(input2026('NE'))
    expect(r.ownWins.playoffs).toBeNull()
    expect(playoffHeadline(r, 'AFC North').text).toBe('They need wins and some help from other teams.')
  }, 20_000)
})
