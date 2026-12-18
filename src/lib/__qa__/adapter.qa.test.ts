// QA: ESPN live adapter robustness against shapes not yet observed live (first real live game:
// Sun 2026-12-20 1:00 PM ET). Former "BUG:" tests were flipped to plain `it` in the fix pass. See docs/QA-REPORT.md.
import { describe, it, expect } from 'vitest'
import { liveGameFromSummary, situationFrom } from '../../../worker/adapters/espn'
import { cached, clearCache } from '../../../worker/cache'
import { fieldPosition } from '../../components/live/field'

const team = (id: string, abbr: string) => ({ id, abbreviation: abbr, name: abbr, location: abbr, displayName: abbr })
function summary(compPatch: Record<string, unknown> = {}, homePatch: Record<string, unknown> = {}, awayPatch: Record<string, unknown> = {}) {
  return {
    header: {
      id: '401873129',
      competitions: [
        {
          id: '401873129',
          status: { period: 2, displayClock: '7:21', type: { name: 'STATUS_IN_PROGRESS', state: 'in', detail: '7:21 - 2nd Quarter' } },
          competitors: [
            { homeAway: 'home', id: '29', team: team('29', 'CAR'), score: '7', linescores: [{ displayValue: '7' }, { displayValue: '0' }], ...homePatch },
            { homeAway: 'away', id: '4', team: team('4', 'CIN'), score: '10', linescores: [{ displayValue: '3' }, { displayValue: '7' }], ...awayPatch },
          ],
          ...compPatch,
        },
      ],
    },
  }
}

describe('liveGameFromSummary', () => {
  it('string scores', () => {
    const l = liveGameFromSummary(summary(), null, '2026-12-20T19:00:00Z')
    expect([l.homeScore, l.awayScore, l.period, l.state]).toEqual([7, 10, 2, 'in'])
  })
  // schedule events carry {value, displayValue}; the schedule adapter handles it via score(),
  // but the live adapter uses num() directly and silently reports 0.
  it('object scores {value, displayValue} are read (not silently 0) [fixed m6]', () => {
    const l = liveGameFromSummary(summary({}, { score: { value: 7, displayValue: '7' } }, { score: { value: 10, displayValue: '10' } }), null, '')
    expect([l.homeScore, l.awayScore]).toEqual([7, 10])
  })
  it('missing linescores and missing status.period -> period is 0 (UI would print "Q0")', () => {
    const s = summary({ status: { type: { name: 'STATUS_IN_PROGRESS', state: 'in' } } }, { linescores: undefined }, { linescores: undefined })
    const l = liveGameFromSummary(s, null, '')
    expect(l.period).toBe(0) // documents current behaviour; see QA-REPORT (minor)
  })
  it('situation absent while in progress -> no ball drawn, not red zone, no crash', () => {
    const l = liveGameFromSummary(summary(), null, '')
    expect(l.situation).not.toBeNull()
    const f = fieldPosition(l)
    expect(f.ballOn).toBeNull()
    expect(f.redZone).toBe(false)
  })
  it('core situation (away CIN ball at CAR 8) -> ball 8 yds from the home (right) goal line, driving right', () => {
    const l = liveGameFromSummary(summary(), { possession: '4', down: 2, distance: 5, yardLine: 8, isRedZone: true, homeTimeouts: 2, awayTimeouts: 3 }, '')
    const f = fieldPosition(l)
    expect(l.situation?.yardsToEndzone).toBe(8)
    expect(f.possessionDir).toBe('right')
    expect(f.ballOn).toBe(92)
    expect(f.firstDownAt).toBe(97)
  })
})

describe('situationFrom yardLine convention', () => {
  it('home ball at own 25 (yardLine 25 from home goal) -> 75 to go', () => {
    const s = situationFrom({ possession: '29', yardLine: 25, down: 1, distance: 10 }, null, null, '29', '4', null)
    expect(s.yardsToEndzone).toBe(75)
  })
})

describe('worker cache', () => {
  it('serves stale copy when fetcher fails after TTL, within 6 h', async () => {
    clearCache()
    let t = 1_000_000
    const now = () => t
    await cached('k', 10, async () => 'v1', now)
    t += 11_000
    const r = await cached('k', 10, async () => { throw new Error('down') }, now)
    expect(r).toMatchObject({ value: 'v1', stale: true })
  })
  it('throws when the copy is older than 6 h', async () => {
    clearCache()
    let t = 1_000_000
    const now = () => t
    await cached('k2', 10, async () => 'v1', now)
    t += 6 * 3600_000 + 1
    await expect(cached('k2', 10, async () => { throw new Error('down') }, now)).rejects.toThrow('down')
  })
  it('coalesces concurrent misses into one upstream call', async () => {
    clearCache()
    let calls = 0
    const f = async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return 1 }
    await Promise.all(Array.from({ length: 10 }, () => cached('k3', 10, f)))
    expect(calls).toBe(1)
  })
  // After a failed refresh the stale entry keeps its old expiresAt, so EVERY later request
  // during an upstream outage goes upstream again (no negative caching / backoff at this layer).
  it('documents: during an outage each sequential request re-hits upstream', async () => {
    clearCache()
    let t = 1_000_000
    const now = () => t
    let calls = 0
    await cached('k4', 10, async () => 'v1', now)
    t += 11_000
    for (let i = 0; i < 5; i++) await cached('k4', 10, async () => { calls++; throw new Error('down') }, now)
    expect(calls).toBe(5)
  })
})
