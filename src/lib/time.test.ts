import { describe, expect, it } from 'vitest'
import { calendarDaysUntil, relativeDayText } from './time'

const ET = 'America/New_York'
const PT = 'America/Los_Angeles'

describe('relativeDayText', () => {
  it('counts calendar days in the given zone', () => {
    // Tue Dec 15, noon ET -> Sun Dec 20, 1:00 PM ET.
    expect(relativeDayText('2026-12-20T18:00:00Z', Date.parse('2026-12-15T17:00:00Z'), ET)).toBe('In 5 days')
    expect(relativeDayText('2026-12-20T18:00:00Z', Date.parse('2026-12-19T23:00:00Z'), ET)).toBe('Tomorrow')
    expect(relativeDayText('2026-12-20T18:00:00Z', Date.parse('2026-12-20T15:00:00Z'), ET)).toBe('Today')
    expect(relativeDayText('2026-12-20T18:00:00Z', Date.parse('2026-12-21T15:00:00Z'), ET)).toBeNull()
  })

  it('uses the zone for the day boundary', () => {
    // 11:30 PM PT on Dec 19 is already Dec 20 in ET.
    const now = Date.parse('2026-12-20T07:30:00Z')
    expect(calendarDaysUntil('2026-12-20T18:00:00Z', now, ET)).toBe(0)
    expect(calendarDaysUntil('2026-12-20T18:00:00Z', now, PT)).toBe(1)
  })
})
