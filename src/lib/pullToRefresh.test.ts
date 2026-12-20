import { describe, expect, it } from 'vitest'
import { classifyGesture, pullProgress, PTR_MAX, PTR_THRESHOLD, resist, shouldRefresh } from './pullToRefresh'

describe('resist', () => {
  it('is zero for no or upward movement and junk input', () => {
    expect(resist(0)).toBe(0)
    expect(resist(-40)).toBe(0)
    expect(resist(NaN)).toBe(0)
  })
  it('follows the finger closely at first, then flattens below the max', () => {
    expect(resist(10)).toBeGreaterThan(9)
    expect(resist(10)).toBeLessThan(10)
    expect(resist(1000)).toBeLessThan(PTR_MAX)
    expect(resist(1e9)).toBeLessThan(PTR_MAX + 1e-6)
    expect(resist(Infinity)).toBe(PTR_MAX)
  })
  it('is increasing', () => {
    let last = 0
    for (let dy = 1; dy < 600; dy += 5) {
      const d = resist(dy)
      expect(d).toBeGreaterThan(last)
      last = d
    }
  })
  it('reaches the threshold after a deliberate pull (~137 px), not a nudge', () => {
    expect(shouldRefresh(resist(90))).toBe(false)
    expect(shouldRefresh(resist(140))).toBe(true)
  })
})

describe('pullProgress / shouldRefresh', () => {
  it('clamps progress to 0..1', () => {
    expect(pullProgress(0)).toBe(0)
    expect(pullProgress(-5)).toBe(0)
    expect(pullProgress(PTR_THRESHOLD / 2)).toBe(0.5)
    expect(pullProgress(PTR_THRESHOLD * 3)).toBe(1)
  })
  it('refreshes at or past the threshold', () => {
    expect(shouldRefresh(PTR_THRESHOLD - 0.1)).toBe(false)
    expect(shouldRefresh(PTR_THRESHOLD)).toBe(true)
  })
})

describe('classifyGesture', () => {
  it('waits inside the slop', () => {
    expect(classifyGesture(2, 3)).toBe('pending')
    expect(classifyGesture(-5, -5)).toBe('pending')
  })
  it('pulls on a mostly-downward drag', () => {
    expect(classifyGesture(0, 12)).toBe('pull')
    expect(classifyGesture(-8, 9)).toBe('pull')
  })
  it('ignores scrolling up and sideways swipes', () => {
    expect(classifyGesture(0, -12)).toBe('ignore')
    expect(classifyGesture(20, 8)).toBe('ignore')
    expect(classifyGesture(-20, 4)).toBe('ignore')
  })
})
