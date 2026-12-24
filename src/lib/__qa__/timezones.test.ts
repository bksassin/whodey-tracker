// QA: time-zone conversion and zone-aware Game Day boundaries. See docs/QA-REPORT.md.
import { describe, it, expect } from 'vitest'
import type { Game, Schedule, SeasonInfo } from '../types'
import { resolveDashboardMode, gameDayKey } from '../season'
import { fmtTimeWithZone, dayKey } from '../time'
import pregameSchedule from '../../../fixtures/gameday-pregame/schedule.json'

const sched = pregameSchedule as unknown as Schedule
const season: SeasonInfo = { year: 2026, currentType: 'reg', currentWeek: 18, phases: [], fetchedAt: '' }
const at = (iso: string) => Date.parse(iso)

describe('kickoff formatting', () => {
  const kick = '2026-12-20T18:00:00.000Z' // CIN @ CAR
  it('Los Angeles 10:00 AM PST', () => expect(fmtTimeWithZone(kick, 'America/Los_Angeles')).toBe('10:00 AM PST'))
  it.each([
    ['Australia/Sydney', 'AEDT'],
    ['Australia/Brisbane', 'AEST'],
    ['Australia/Perth', 'AWST'],
    ['Pacific/Auckland', 'NZDT'],
    ['Europe/Berlin', 'CET'],
    ['America/New_York', 'EST'],
    ['America/Los_Angeles', 'PST'],
    ['America/Sao_Paulo', 'GMT-3'],
  ])('%s reads %s', (tz, name) => expect(fmtTimeWithZone('2026-12-26T21:30Z', tz).endsWith(` ${name}`)).toBe(true))
  it('London 6:00 PM GMT', () => expect(fmtTimeWithZone(kick, 'Europe/London')).toBe('6:00 PM GMT'))
  it('Eastern 1:00 PM EST', () => expect(fmtTimeWithZone(kick, 'America/New_York')).toBe('1:00 PM EST'))
})

// NOTE: the QA brief said 01:15Z Jan 10 "is Jan 10 in New York". It is not: 2027-01-10T01:15Z is
// Sat Jan 9, 8:15 PM EST. It is Jan 9 in LA and NY, Jan 10 in London.
describe('Game Day follows the selected zone (game at 2027-01-10T01:15Z)', () => {
  const g: Game = { ...sched.games.find((x) => x.week === 18)!, id: 'w18', date: '2027-01-10T01:15:00.000Z', timeValid: true, state: 'pre', status: 'scheduled' }
  const s: Schedule = { ...sched, games: [g] }
  it('day keys per zone', () => {
    expect(dayKey(g.date, 'America/Los_Angeles')).toBe('2027-01-09')
    expect(dayKey(g.date, 'America/New_York')).toBe('2027-01-09')
    expect(dayKey(g.date, 'Europe/London')).toBe('2027-01-10')
  })
  it('Jan 9 noon in LA -> game day', () => {
    const r = resolveDashboardMode({ now: at('2027-01-09T20:00:00Z'), tz: 'America/Los_Angeles', schedule: s, season })
    expect(r.mode).toBe('gameday')
  })
  it('Jan 9 afternoon in London -> NOT game day yet (kickoff is 01:15 Jan 10 local)', () => {
    const r = resolveDashboardMode({ now: at('2027-01-09T15:00:00Z'), tz: 'Europe/London', schedule: s, season })
    expect(r.mode).toBe('regular')
  })
  it('Jan 10 00:30 in London -> game day', () => {
    const r = resolveDashboardMode({ now: at('2027-01-10T00:30:00Z'), tz: 'Europe/London', schedule: s, season })
    expect(r.mode).toBe('gameday')
  })
  it('overtime still "in" at 00:30 local (LA, Jan 10 08:30Z) stays game day', () => {
    const r = resolveDashboardMode({
      now: at('2027-01-10T08:30:00Z'),
      tz: 'America/Los_Angeles',
      schedule: { ...s, games: [{ ...g, state: 'in', status: 'in_progress' }] },
      season,
    })
    expect(r.mode).toBe('gameday')
    expect(r.phase).toBe('live')
  })
  it('postponed is never game day', () => {
    const r = resolveDashboardMode({ now: at('2027-01-09T20:00:00Z'), tz: 'America/Los_Angeles', schedule: { ...s, games: [{ ...g, status: 'postponed' }] }, season })
    expect(r.mode).not.toBe('gameday')
  })
  it('TBD kickoff (midnight-ET placeholder) is dated by its Eastern day even in LA', () => {
    const tbd = { ...g, date: '2027-01-10T05:00:00.000Z', timeValid: false }
    expect(gameDayKey(tbd, 'America/Los_Angeles')).toBe('2027-01-10')
  })
})
