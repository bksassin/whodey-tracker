import { afterEach, describe, expect, it, vi } from 'vitest'
import { teamPoints, teamScored, haptic, setHapticsImpl, type HapticKind } from './haptics'

afterEach(() => setHapticsImpl(null))

describe('haptics registry', () => {
  it('is a silent no-op by default', () => {
    expect(() => haptic('tap')).not.toThrow()
  })
  it('calls the registered implementation with the kind', () => {
    const seen: HapticKind[] = []
    setHapticsImpl((k) => {
      seen.push(k)
    })
    haptic('tap')
    haptic('success')
    haptic('warning')
    expect(seen).toEqual(['tap', 'success', 'warning'])
  })
  it('can be cleared again', () => {
    const fn = vi.fn()
    setHapticsImpl(fn)
    setHapticsImpl(null)
    haptic('tap')
    expect(fn).not.toHaveBeenCalled()
  })
  it('swallows throwing and rejecting implementations', async () => {
    setHapticsImpl(() => {
      throw new Error('bridge down')
    })
    expect(() => haptic('tap')).not.toThrow()
    const rejected = vi.fn(() => Promise.reject(new Error('no plugin')))
    setHapticsImpl(rejected)
    expect(() => haptic('success')).not.toThrow()
    await Promise.resolve()
    expect(rejected).toHaveBeenCalledOnce()
  })
  it('ignores a non-function', () => {
    setHapticsImpl('nope' as unknown as null)
    expect(() => haptic('tap')).not.toThrow()
  })
})

describe('teamPoints / teamScored', () => {
  const g = (homeId: string, awayId: string, homeScore: number | null, awayScore: number | null) => ({
    home: { id: homeId },
    away: { id: awayId },
    homeScore,
    awayScore,
  })
  it('reads the Bengals side, null otherwise', () => {
    expect(teamPoints(g('4', '12', 17, 10), '4')).toBe(17)
    expect(teamPoints(g('12', '4', 17, 10), '4')).toBe(10)
    expect(teamPoints(g('12', '13', 17, 10), '4')).toBeNull()
    expect(teamPoints(g('4', '12', null, 10), '4')).toBeNull()
    expect(teamPoints(g('4', '12', NaN, 10), '4')).toBeNull()
    expect(teamPoints(null, '4')).toBeNull()
    expect(teamPoints({ home: null, away: undefined }, '4')).toBeNull()
  })
  it('only fires on an increase between two known scores', () => {
    expect(teamScored(10, 17)).toBe(true)
    expect(teamScored(17, 17)).toBe(false)
    expect(teamScored(17, 10)).toBe(false) // a correction down
    expect(teamScored(null, 7)).toBe(false) // first update
    expect(teamScored(7, null)).toBe(false)
  })
})
