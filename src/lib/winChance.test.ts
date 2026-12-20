import { describe, expect, it } from 'vitest'
import { winChance } from './winChance'
import type { TeamRef } from './types'

const CIN: TeamRef = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const KC: TeamRef = { id: '12', abbr: 'KC', name: 'Chiefs', location: 'Kansas City', displayName: 'Kansas City Chiefs' }
const BUF: TeamRef = { id: '2', abbr: 'BUF', name: 'Bills', location: 'Buffalo', displayName: 'Buffalo Bills' }
const g = (winProbabilityHome: number | null, home = CIN, away = KC, state: 'pre' | 'in' | 'post' = 'in') => ({ state, home, away, winProbabilityHome })

describe('winChance', () => {
  it('Bengals at home: home percentage as is', () => {
    const w = winChance(g(0.6757))!
    expect(w).toMatchObject({ isBengals: true, pct: 68, text: 'Bengals have a 68% chance to win' })
    expect(w.team.abbr).toBe('CIN')
    expect(w.other.abbr).toBe('KC')
  })
  it('Bengals away: flips to their side', () => {
    expect(winChance(g(0.72, KC, CIN))!.text).toBe('Bengals have a 28% chance to win')
    expect(winChance(g(0.28, KC, CIN))!.pct).toBe(72)
  })
  it('extremes read as words, not 100% / 0%', () => {
    expect(winChance(g(0.995))).toMatchObject({ pct: null, text: 'Bengals are almost sure to win' })
    expect(winChance(g(1))!.text).toBe('Bengals are almost sure to win')
    expect(winChance(g(0.005))).toMatchObject({ pct: null, text: 'Bengals are very unlikely to come back' })
    expect(winChance(g(0, KC, CIN))!.text).toBe('Bengals are almost sure to win')
  })
  it('near the extremes stays inside 2..98', () => {
    expect(winChance(g(0.985))!.pct).toBe(98)
    expect(winChance(g(0.012))!.pct).toBe(2)
    expect(winChance(g(0.5))!.text).toBe('Bengals have a 50% chance to win')
    expect(winChance(g(0.11))!.text).toBe('Bengals have an 11% chance to win')
    expect(winChance(g(0.08))!.text).toBe('Bengals have an 8% chance to win')
  })
  it('hidden when not live or missing', () => {
    expect(winChance(g(null))).toBeNull()
    expect(winChance(g(0.6, CIN, KC, 'post'))).toBeNull()
    expect(winChance(g(0.6, CIN, KC, 'pre'))).toBeNull()
    expect(winChance(g(Number.NaN))).toBeNull()
    expect(winChance(g(1.2))).toBeNull()
  })
  it('other games: about the favorite', () => {
    expect(winChance(g(0.3, BUF, KC))).toMatchObject({ isBengals: false, text: 'Chiefs have a 70% chance to win' })
    expect(winChance(g(0.8, BUF, KC))!.text).toBe('Bills have an 80% chance to win')
  })
})
