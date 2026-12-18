import { describe, it, expect } from 'vitest'
import type { Game } from './types'
import schedule from '../../fixtures/regular-week/schedule.json'
import { buildIcs, gameTitle, gameUid, icsFileName } from './ics'

const games = (schedule as { games: Game[] }).games
const byWeek = (w: number) => games.find((g) => g.seasonType === 'reg' && g.week === w)!
const NOW = Date.UTC(2026, 11, 18, 12)
const unfold = (s: string) => s.replace(/\r\n[ \t]/g, '')

describe('ics export', () => {
  it('builds a timed VEVENT with stable UID, UTC start and 3h15m duration', () => {
    const g = byWeek(15) // @ CAR, 2026-12-20T18:00Z
    const out = unfold(buildIcs([g], { now: NOW }))
    expect(out).toContain('BEGIN:VCALENDAR')
    expect(out.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(out).toContain(`UID:${gameUid(g)}`)
    expect(gameUid(g)).toBe(`cg-${g.id}@whodeytracker`)
    expect(out).toContain('DTSTART:20261220T180000Z')
    expect(out).toMatch(/DURATION:PT3H15M/)
    expect(out).toContain('SUMMARY:Bengals at Panthers')
    expect(out).toContain('Fox')
    expect(out).toMatch(/unofficial/i)
    expect(out).toContain('LOCATION:')
  })

  it('uses "vs" for home games', () => {
    expect(gameTitle(byWeek(14))).toBe('Bengals vs Chiefs')
  })

  it('makes unconfirmed kickoffs all-day events on the Eastern date', () => {
    const g = byWeek(18) // placeholder 2027-01-10T05:00Z = midnight ET Jan 10
    expect(g.timeValid).toBe(false)
    const out = unfold(buildIcs([g], { now: NOW }))
    expect(out).toContain('DTSTART;VALUE=DATE:20270110')
    expect(out).toContain('DTEND;VALUE=DATE:20270111')
    expect(out).toContain('(time TBD)')
  })

  it('exports a whole season', () => {
    const out = buildIcs(games, { now: NOW })
    expect(out.match(/BEGIN:VEVENT/g)).toHaveLength(games.length)
    expect(new Set(out.match(/UID:[^\r\n]+/g)).size).toBe(games.length)
    expect(icsFileName(games, 2026)).toBe('bengals-2026-schedule.ics')
    expect(icsFileName([byWeek(15)])).toBe('bengals-2026-week-15-car.ics')
  })
})
