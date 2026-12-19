import { describe, expect, it } from 'vitest'
import { parseScheduleSearch, weekAt } from './scheduleSearch'

describe('parseScheduleSearch', () => {
  it('accepts numbers and numeric strings', () => {
    expect(parseScheduleSearch({ season: 2026, phase: 'reg', week: 3 })).toEqual({ season: 2026, phase: 'reg', week: 3 })
    expect(parseScheduleSearch({ season: '2025', week: '15' })).toEqual({ season: 2025, phase: undefined, week: 15 })
  })
  it('drops malformed values', () => {
    expect(parseScheduleSearch({ season: 'abc', phase: 'playoffs', week: '3x' })).toEqual({ season: undefined, phase: undefined, week: undefined })
    expect(parseScheduleSearch({ week: -1 }).week).toBeUndefined()
    expect(parseScheduleSearch({ week: 2.5 }).week).toBeUndefined()
    expect(parseScheduleSearch({ week: 99 }).week).toBeUndefined()
    expect(parseScheduleSearch({ season: 1800 }).season).toBeUndefined()
  })
  it('keeps week 0 (preseason Hall of Fame week)', () => {
    expect(parseScheduleSearch({ week: 0 }).week).toBe(0)
  })
})

describe('weekAt', () => {
  const rows = [
    { week: 1, top: 0, bottom: 100 },
    { week: 2, top: 110, bottom: 210 },
    { week: 3, top: 220, bottom: 320 },
  ]
  it('picks the row under the line, or the nearest one', () => {
    expect(weekAt(rows, 150)).toBe(2)
    expect(weekAt(rows, 105)).toBe(1)
    expect(weekAt(rows, 900)).toBe(3)
    expect(weekAt(rows, -50)).toBe(1)
    expect(weekAt([], 10)).toBeNull()
  })
})
