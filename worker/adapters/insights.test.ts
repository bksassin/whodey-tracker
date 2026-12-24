// Insights (win chance, game story) end to end from the real ESPN summary sample.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { liveGameFromSummary } from './espn'
import { winChance } from '../../src/lib/winChance'
import { gameStory } from '../../src/lib/gameStory'

const dir = join(__dirname, '../../docs/research/samples')
const J = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'))

describe('win chance from the summary winprobability array', () => {
  it('uses the latest entry, converted to the Bengals side', () => {
    const raw = J('espn-summary-401873119.json') // KC @ CIN, Bengals at home
    raw.header.competitions[0].status = { period: 3, displayClock: '7:00', type: { name: 'STATUS_IN_PROGRESS', state: 'in' } }
    raw.winprobability = [
      { homeWinPercentage: 0.5, tiePercentage: 0, playId: '1' },
      { homeWinPercentage: 0.41, tiePercentage: 0, playId: '2' },
    ]
    const l = liveGameFromSummary(raw, null, 'x')
    expect(l.winProbabilityHome).toBe(0.41)
    expect(winChance(l, '4')).toMatchObject({ pct: 41, text: 'Bengals have a 41% chance to win' })
  })

  it('null (hidden) when ESPN has no win probability', () => {
    const raw = J('espn-summary-401873119.json')
    raw.header.competitions[0].status = { period: 3, displayClock: '7:00', type: { name: 'STATUS_IN_PROGRESS', state: 'in' } }
    delete raw.winprobability
    const l = liveGameFromSummary(raw, null, 'x')
    expect(l.winProbabilityHome).toBeNull()
    expect(winChance(l, '4')).toBeNull()
  })
})

describe('game story from the real final', () => {
  it('KC @ CIN 20-30', () => {
    const l = liveGameFromSummary(J('espn-summary-401873119.json'), null, 'x')
    expect(gameStory(l, '4')).toBe(
      "The Bengals beat the Chiefs 30–20. They never trailed, and Evan McPherson's 48-yard field goal in the 4th quarter put them ahead for good.",
    )
  })
})
