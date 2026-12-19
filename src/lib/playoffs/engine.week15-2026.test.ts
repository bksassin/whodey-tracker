// Real data: 2026 regular season through Thursday of Week 15 (SF 31, LAC 21 is final),
// from nflverse games.csv (fixture: __fixtures__/games-2026-week15.csv, fetched 2026-12-19).
//
// Published Week 15 clinching scenarios (Bleacher Report, "NFL Playoff Picture 2026-27:
// Bracket, Clinching and Elimination Scenarios Week 15", Dec 15 2026; ClutchPoints,
// "How Bills, Jaguars, Panthers can clinch division titles in Week 15", Dec 15 2026):
//   Bills (AFC East):     Win/tie vs. Bears  OR  Patriots loss/tie vs. Chiefs
//   Jaguars (AFC South):  Win/tie vs. Texans
//   Broncos (playoffs):   Win vs. Raiders AND Patriots loss/tie vs. Chiefs
//                         OR Tie vs. Raiders AND Patriots loss vs. Chiefs
//   Panthers (NFC South): Win vs. Bengals AND Buccaneers loss vs. Saints
//   Bears (playoffs):     Win/tie vs. Bills  OR  Packers loss/tie vs. Dolphins
//   Ravens eliminated:    Loss vs. Steelers  (OR Patriots win AND Browns win/tie - tiebreaker-dependent)
//   Bengals: no clinching or elimination scenario this week.
import { describe, expect, it } from 'vitest'
import { roadToPlayoffs } from './engine'
import { input2026, teamId } from './__fixtures__/nflverse'
import type { RoadToPlayoffs, Prize } from './types'

const certain = (r: RoadToPlayoffs, outcome: Prize) =>
  r.thisWeek.scenarios
    .filter((s) => s.outcome === outcome && s.certain)
    .map((s) => s.conditions.map((c) => `${c.gameId}:${c.needs}`).sort())

describe('2026 Week 15 vs published clinching scenarios', () => {
  it('Bengals (9-4): alive, no clinch or elimination possible this week', () => {
    const r = roadToPlayoffs(input2026('CIN'))
    expect(r.record).toEqual({ wins: 9, losses: 4, ties: 0 })
    expect(r.status).toBe('alive')
    expect(r.thisWeek.canClinchPlayoffs).toBe(false)
    expect(r.thisWeek.canClinchDivision).toBe(false)
    expect(r.thisWeek.canClinchBye).toBe(false)
    expect(r.thisWeek.canBeEliminated).toBe(false)
    expect(r.thisWeek.scenarios.filter((s) => s.certain)).toEqual([])
    // classic numbers: Patriots can reach 11 (playoffs), Browns/Steelers 12 (division), Bills 15 (bye)
    expect(r.magic).toEqual({ playoffs: 3, division: 4, bye: 7 })
    expect(r.magicRival.playoffs).toBe(teamId('NE'))
    expect(r.magicRival.bye).toBe(teamId('BUF'))
    expect(r.remaining.map((g) => g.opponentId)).toEqual(['CAR', 'IND', 'BAL', 'CLE'].map(teamId))
    // root against both division rivals
    expect(r.rootFor).toContainEqual(expect.objectContaining({ gameId: '2026_15_BAL_PIT', prefer: 'away' }))
    expect(r.rootFor).toContainEqual(expect.objectContaining({ gameId: '2026_15_CLE_NYG', prefer: 'home' }))
    expect(r.seedIfEndedToday).toBe(4)
  })

  it('Bills: AFC East with a win/tie, or a Patriots loss/tie', () => {
    const r = roadToPlayoffs(input2026('BUF'))
    expect(r.thisWeek.canClinchDivision).toBe(true)
    expect(certain(r, 'division')).toEqual([['2026_15_CHI_BUF:homeWinOrTie'], ['2026_15_NE_KC:homeWinOrTie']])
    const texts = r.thisWeek.scenarios.filter((s) => s.outcome === 'division').map((s) => s.conditions[0]!.text)
    expect(texts).toEqual(['Bills win or tie vs Bears', 'Patriots lose or tie at Chiefs'])
  })

  it('Jaguars: AFC South with a win/tie', () => {
    const r = roadToPlayoffs(input2026('JAX'))
    expect(certain(r, 'division')).toEqual([['2026_15_JAX_HOU:awayWinOrTie']])
  })

  it('Broncos: playoff berth with win + Patriots loss/tie, or tie + Patriots loss', () => {
    const r = roadToPlayoffs(input2026('DEN'))
    // same outcome set as published, written as (win AND NE lose/tie) OR (win/tie AND NE lose)
    expect(certain(r, 'playoffs')).toEqual([
      ['2026_15_DEN_LV:awayWin', '2026_15_NE_KC:homeWinOrTie'],
      ['2026_15_DEN_LV:awayWinOrTie', '2026_15_NE_KC:homeWin'],
    ])
    expect(r.thisWeek.canClinchDivision).toBe(false)
  })

  it('Panthers: NFC South with a win over the Bengals and a Buccaneers loss', () => {
    const r = roadToPlayoffs(input2026('CAR'))
    expect(certain(r, 'division')).toEqual([['2026_15_CIN_CAR:homeWin', '2026_15_NO_TB:awayWin']])
  })

  it('Bears: playoff berth with a win/tie, or a Packers loss/tie', () => {
    const r = roadToPlayoffs(input2026('CHI'))
    expect(certain(r, 'playoffs')).toEqual([['2026_15_CHI_BUF:awayWinOrTie'], ['2026_15_MIA_GB:awayWinOrTie']])
  })

  it('Ravens can be eliminated (loss to the Steelers)', () => {
    const r = roadToPlayoffs(input2026('BAL'))
    expect(r.status).toBe('alive')
    expect(r.thisWeek.canBeEliminated).toBe(true)
  })

  it('49ers have clinched the NFC West', () => {
    const r = roadToPlayoffs(input2026('SF'))
    expect(['clinched-division', 'clinched-bye']).toContain(r.status)
  })
})
