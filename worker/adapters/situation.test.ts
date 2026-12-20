// Situation between plays (seen live in 401873129, Dec 20 2026): right after a Panthers TD ESPN sent
// down -1, yardsToEndzone 0 / yardLine 100 and isRedZone true, which showed "Ball on CIN 0" + Red zone.
import { describe, expect, it } from 'vitest'
import { situationFrom } from './espn'
import { fieldPosition } from '../../src/components/live/field'
import { inRedZone } from '../../src/lib/liveScore'
import type { LiveGame } from '../../src/lib/types'

const HOME = '29' // CAR
const AWAY = '4' // CIN

describe('situationFrom between plays', () => {
  it('drops the goal-line placeholder and the red zone right after a touchdown', () => {
    const play = { end: { down: -1, distance: 0, yardLine: 100, yardsToEndzone: 0, team: { id: HOME } } }
    const s = situationFrom(null, null, play, HOME, AWAY, null)
    expect(s.down).toBeNull()
    expect(s.yardsToEndzone).toBeNull()
    expect(s.yardLine).toBeNull()
    expect(s.isRedZone).toBe(false)
  })

  it('ignores ESPN isRedZone during a timeout (down -1)', () => {
    const core = { down: -1, distance: 0, yardLine: 35, isRedZone: true }
    const s = situationFrom(null, core, null, HOME, AWAY, HOME)
    expect(s.isRedZone).toBe(false)
    // The kickoff spot is real, so it stays.
    expect(s.yardsToEndzone).toBe(65)
  })

  it('keeps a real red zone (down in play, inside the 20)', () => {
    const core = { down: 1, distance: 10, yardLine: 85, isRedZone: true }
    const s = situationFrom(null, core, null, HOME, AWAY, HOME)
    expect(s.isRedZone).toBe(true)
    expect(s.yardsToEndzone).toBe(15)
  })
})

describe('screen guards for already-cached data', () => {
  const live = (situation: Partial<LiveGame['situation']>): LiveGame =>
    ({
      state: 'in',
      home: { id: HOME, abbr: 'CAR' },
      away: { id: AWAY, abbr: 'CIN' },
      situation: { possessionTeamId: HOME, down: null, distance: 0, yardLine: 100, yardsToEndzone: 0, downDistanceText: null, possessionText: null, isRedZone: true, homeTimeouts: 3, awayTimeouts: 3, lastPlayText: null, ...situation },
    }) as unknown as LiveGame

  it('shows no ball spot and no red zone with no down in play', () => {
    const g = live({})
    expect(fieldPosition(g).ballOn).toBeNull()
    expect(fieldPosition(g).redZone).toBe(false)
    expect(inRedZone(g)).toBe(false)
  })

  it('still shows a real red zone', () => {
    const g = live({ down: 2, distance: 4, yardsToEndzone: 12, yardLine: 88 })
    expect(inRedZone(g)).toBe(true)
    expect(fieldPosition(g).ballOn).toBe(12)
  })
})
