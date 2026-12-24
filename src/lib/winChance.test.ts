import { describe, expect, it } from 'vitest'
import { winChance } from './winChance'
import type { TeamRef } from './types'

const CIN: TeamRef = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const KC: TeamRef = { id: '12', abbr: 'KC', name: 'Chiefs', location: 'Kansas City', displayName: 'Kansas City Chiefs' }
const BUF: TeamRef = { id: '2', abbr: 'BUF', name: 'Bills', location: 'Buffalo', displayName: 'Buffalo Bills' }
const g = (winProbabilityHome: number | null, home = CIN, away = KC, state: 'pre' | 'in' | 'post' = 'in') => ({ state, home, away, winProbabilityHome })

describe('winChance', () => {
  it('Bengals at home: home percentage as is', () => {
    const w = winChance(g(0.6757), '4')!
    expect(w).toMatchObject({ isMyTeam: true, pct: 68, text: 'Bengals have a 68% chance to win' })
    expect(w.team.abbr).toBe('CIN')
    expect(w.other.abbr).toBe('KC')
  })
  it('Bengals away: flips to their side', () => {
    expect(winChance(g(0.72, KC, CIN), '4')!.text).toBe('Bengals have a 28% chance to win')
    expect(winChance(g(0.28, KC, CIN), '4')!.pct).toBe(72)
  })
  it('extremes read as words, not 100% / 0%', () => {
    expect(winChance(g(0.995), '4')).toMatchObject({ pct: null, text: 'Bengals are almost sure to win' })
    expect(winChance(g(1), '4')!.text).toBe('Bengals are almost sure to win')
    expect(winChance(g(0.005), '4')).toMatchObject({ pct: null, text: 'Bengals are very unlikely to come back' })
    expect(winChance(g(0, KC, CIN), '4')!.text).toBe('Bengals are almost sure to win')
  })
  it('near the extremes stays inside 2..98', () => {
    expect(winChance(g(0.985), '4')!.pct).toBe(98)
    expect(winChance(g(0.012), '4')!.pct).toBe(2)
    expect(winChance(g(0.5), '4')!.text).toBe('Bengals have a 50% chance to win')
    expect(winChance(g(0.11), '4')!.text).toBe('Bengals have an 11% chance to win')
    expect(winChance(g(0.08), '4')!.text).toBe('Bengals have an 8% chance to win')
  })
  it('hidden when not live or missing', () => {
    expect(winChance(g(null), '4')).toBeNull()
    expect(winChance(g(0.6, CIN, KC, 'post'), '4')).toBeNull()
    expect(winChance(g(0.6, CIN, KC, 'pre'), '4')).toBeNull()
    expect(winChance(g(Number.NaN), '4')).toBeNull()
    expect(winChance(g(1.2), '4')).toBeNull()
  })
  it('other games: about the favorite', () => {
    expect(winChance(g(0.3, BUF, KC), '4')).toMatchObject({ isMyTeam: false, text: 'Chiefs have a 70% chance to win' })
    expect(winChance(g(0.8, BUF, KC), '4')!.text).toBe('Bills have an 80% chance to win')
  })
})
