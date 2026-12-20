import { describe, expect, it } from 'vitest'
import { easeOutCubic, rollDuration, tweenValue } from './animatedNumber'

const tw = (from: number, to: number, duration = 500) => ({ from, to, start: 1000, duration })

describe('tweenValue', () => {
  it('starts at from and ends exactly on to', () => {
    expect(tweenValue(tw(17, 24), 1000)).toEqual({ value: 17, done: false })
    expect(tweenValue(tw(17, 24), 1500)).toEqual({ value: 24, done: true })
    expect(tweenValue(tw(17, 24), 99_999)).toEqual({ value: 24, done: true })
  })

  it('is monotonic and never overshoots, up or down', () => {
    for (const [a, b] of [[0, 7], [21, 3], [48.2, 51.7]] as const) {
      let last: number = a
      for (let t = 1000; t <= 1500; t += 7) {
        const { value } = tweenValue(tw(a, b), t, 1)
        if (b > a) {
          expect(value).toBeGreaterThanOrEqual(last)
          expect(value).toBeLessThanOrEqual(b)
        } else {
          expect(value).toBeLessThanOrEqual(last)
          expect(value).toBeGreaterThanOrEqual(b)
        }
        last = value
      }
      expect(last).toBe(b)
    }
  })

  it('rounds intermediate values to the requested decimals', () => {
    const { value } = tweenValue(tw(0, 10), 1100, 0)
    expect(Number.isInteger(value)).toBe(true)
    const v1 = tweenValue(tw(0, 1), 1100, 1).value
    expect(Math.round(v1 * 10)).toBeCloseTo(v1 * 10, 9)
  })

  it('settles at once on bad input (no NaN on screen)', () => {
    expect(tweenValue(tw(NaN, 5), 1200)).toEqual({ value: 5, done: true })
    expect(tweenValue(tw(3, 5, 0), 1000)).toEqual({ value: 5, done: true })
    expect(tweenValue(tw(3, 5, -10), 1000)).toEqual({ value: 5, done: true })
    expect(tweenValue(tw(5, 5), 1100)).toEqual({ value: 5, done: true })
    expect(tweenValue(tw(3, 5), NaN)).toEqual({ value: 5, done: true })
    expect(tweenValue(tw(3, 5), 900)).toEqual({ value: 3, done: false }) // clock before start
  })

  it('a mid-roll update restarts from what is on screen and still lands exactly', () => {
    // 7 -> 14 interrupted halfway by a correction to 10.
    const mid = tweenValue(tw(7, 14), 1250).value
    expect(mid).toBeGreaterThan(7)
    expect(mid).toBeLessThan(14)
    const second = { from: mid, to: 10, start: 1250, duration: 400 }
    expect(tweenValue(second, 1650)).toEqual({ value: 10, done: true })
  })
})

describe('easeOutCubic / rollDuration', () => {
  it('eases from 0 to 1', () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
  })
  it('scales with the jump within bounds', () => {
    expect(rollDuration(0, 1)).toBe(390)
    expect(rollDuration(0, 7)).toBe(630)
    expect(rollDuration(0, 100)).toBe(800)
    expect(rollDuration(NaN, 3)).toBe(0)
  })
})
