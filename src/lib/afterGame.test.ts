import { describe, expect, it } from 'vitest'
import { recentlyPlayed, scheduleCatchingUp, standingsBehind } from './afterGame'
import type { Game, Schedule, Standings, StandingRow } from './types'

const NOW = Date.parse('2026-12-20T21:10:00Z') // ~10 min after the CIN @ CAR final
const game = (over: Partial<Game>): Game => ({ id: 'x', seasonType: 'reg', date: '2026-12-13T18:00:00Z', state: 'post', status: 'final', ...over }) as Game
const sched = (games: Game[]): Schedule => ({ season: 2026, byeWeek: null, record: null, games }) as Schedule
const played13 = Array.from({ length: 13 }, (_, i) => game({ id: `g${i}`, date: `2026-09-${10 + i}T17:00:00Z` }))
const today = game({ id: '401873129', date: '2026-12-20T18:00:00Z' })
const standings = (w: number, l: number): Standings =>
  ({ division: [{ team: { id: '4' }, wins: w, losses: l, ties: 0 } as StandingRow], league: [] }) as unknown as Standings

describe('after-game catch-up', () => {
  it('sees a game that kicked off in the last 6 hours', () => {
    expect(recentlyPlayed(sched([...played13, today]), NOW)).toBe(true)
    expect(recentlyPlayed(sched(played13), NOW)).toBe(false)
  })

  it('flags standings that still show the pre-game record', () => {
    const s = sched([...played13, today])
    expect(standingsBehind(standings(9, 4), s)).toBe(true)
    expect(standingsBehind(standings(9, 5), s)).toBe(false)
  })

  it('flags a schedule that has not marked the game final yet', () => {
    expect(scheduleCatchingUp(sched([...played13, { ...today, state: 'in', status: 'in_progress' }]), NOW)).toBe(true)
    expect(scheduleCatchingUp(sched([...played13, today]), NOW)).toBe(false)
  })

  it('is safe with missing data', () => {
    expect(standingsBehind(null, null)).toBe(false)
    expect(recentlyPlayed(undefined, NOW)).toBe(false)
  })
})
