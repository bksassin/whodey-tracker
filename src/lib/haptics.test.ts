import { afterEach, describe, expect, it, vi } from 'vitest'
import { bengalsPoints, bengalsScored, haptic, setHapticsImpl, type HapticKind } from './haptics'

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

describe('bengalsPoints / bengalsScored', () => {
  const g = (homeId: string, awayId: string, homeScore: number | null, awayScore: number | null) => ({
    home: { id: homeId },
    away: { id: awayId },
    homeScore,
    awayScore,
  })
  it('reads the Bengals side, null otherwise', () => {
    expect(bengalsPoints(g('4', '12', 17, 10), '4')).toBe(17)
    expect(bengalsPoints(g('12', '4', 17, 10), '4')).toBe(10)
    expect(bengalsPoints(g('12', '13', 17, 10), '4')).toBeNull()
    expect(bengalsPoints(g('4', '12', null, 10), '4')).toBeNull()
    expect(bengalsPoints(g('4', '12', NaN, 10), '4')).toBeNull()
    expect(bengalsPoints(null, '4')).toBeNull()
    expect(bengalsPoints({ home: null, away: undefined }, '4')).toBeNull()
  })
  it('only fires on an increase between two known scores', () => {
    expect(bengalsScored(10, 17)).toBe(true)
    expect(bengalsScored(17, 17)).toBe(false)
    expect(bengalsScored(17, 10)).toBe(false) // a correction down
    expect(bengalsScored(null, 7)).toBe(false) // first update
    expect(bengalsScored(7, null)).toBe(false)
  })
})
