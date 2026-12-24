// The playoff magic number must be the exact number of wins the clinch test asks for, whatever has
// happened so far. Real 2026 games (through Thursday of Week 15), then made-up results for Weeks 15 to 17.
import { describe, expect, it } from 'vitest'
import { input2026, teamId } from './__fixtures__/nflverse'
import { makeCtx, playoffClinched, playoffEliminated, playoffMagic } from './clinch'
import { buildModel, initialResults } from './model'

const AFC = ['BUF', 'MIA', 'NE', 'NYJ', 'BAL', 'CIN', 'CLE', 'PIT', 'HOU', 'IND', 'JAX', 'TEN', 'DEN', 'KC', 'LV', 'LAC']

/** Small repeatable random numbers. */
function random(seed: number) {
  let x = seed
  return () => (x = (x * 48271) % 2147483647) / 2147483647
}

describe('playoff magic number', () => {
  it('is what clinches, and one fewer does not', () => {
    const m = buildModel(input2026('CIN'))
    const start = initialResults(m)
    const next = random(2026)
    const wrong: string[] = []
    let checked = 0
    for (let round = 0; round < 60; round++) {
      const lastWeek = 15 + (round % 3)
      const res = start.map((r, i) => (r == null && m.games[i]!.week <= lastWeek && next() < 0.8 ? (next() < 0.5 ? ('H' as const) : ('A' as const)) : r))
      for (const abbr of AFC) {
        const F = teamId(abbr)
        const c = makeCtx(m, res, F)
        if (playoffClinched(c, 'strict') || playoffEliminated(c)) continue
        const { value, rival } = playoffMagic(c)
        const floor = c.b.min.get(F)!
        checked++
        if (value == null || !playoffClinched(c, 'strict', floor + value) || (value > 1 && playoffClinched(c, 'strict', floor + value - 1))) wrong.push(`round ${round} ${abbr}: ${value}`)
        // A named rival is the one the number is counted against: its best finish is that many wins ahead, less one.
        if (value != null && rival && Math.floor(c.b.max.get(rival)! - floor) + 1 !== value) wrong.push(`round ${round} ${abbr}: rival ${rival}`)
      }
    }
    expect(checked).toBeGreaterThan(200)
    expect(wrong).toEqual([])
  })
})
