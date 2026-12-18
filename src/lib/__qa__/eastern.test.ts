// QA: Eastern DST math used by the nflverse adapter. See docs/QA-REPORT.md.
import { describe, it, expect } from 'vitest'
import { easternToUtcIso, isEasternDst } from '../eastern'

describe('2026 spring-forward (Sun Mar 8)', () => {
  it('01:59 is still EST (-5)', () => expect(easternToUtcIso('2026-03-08', '01:59')).toBe('2026-03-08T06:59:00.000Z'))
  it('03:00 is EDT (-4)', () => expect(easternToUtcIso('2026-03-08', '03:00')).toBe('2026-03-08T07:00:00.000Z'))
  it('Mar 7 is EST, Mar 9 is EDT', () => {
    expect(isEasternDst(2026, 3, 7, 12)).toBe(false)
    expect(isEasternDst(2026, 3, 9, 12)).toBe(true)
  })
})
describe('2026 fall-back (Sun Nov 1)', () => {
  it('00:30 is EDT', () => expect(easternToUtcIso('2026-11-01', '00:30')).toBe('2026-11-01T04:30:00.000Z'))
  it('ambiguous 01:30 resolves to first occurrence (EDT)', () => expect(easternToUtcIso('2026-11-01', '01:30')).toBe('2026-11-01T05:30:00.000Z'))
  it('13:00 kickoff that Sunday is EST -> 18:00Z (matches ESPN for Week 8 TEN)', () =>
    expect(easternToUtcIso('2026-11-01', '13:00')).toBe('2026-11-01T18:00:00.000Z'))
  it('Oct 31 is EDT', () => expect(isEasternDst(2026, 10, 31, 20)).toBe(true))
})
describe('agrees with Intl tzdata for every Sunday 13:00 of 2026', () => {
  it('matches', () => {
    for (let t = Date.UTC(2026, 0, 4); t < Date.UTC(2027, 0, 1); t += 7 * 86_400_000) {
      const d = new Date(t).toISOString().slice(0, 10)
      const utc = easternToUtcIso(d, '13:00')
      const wall = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hour12: false }).format(new Date(utc))
      expect(wall, d).toBe('13')
    }
  })
})
