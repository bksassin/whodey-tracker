import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { OPENING_REST_MS, openingFor, REEL, REEL_COUNT, REEL_SRC, reelStops, type OpeningInput } from './opening'
import { TEAMS } from './teams'

const now = 1_800_000_000_000
const base: OpeningInput = { pathname: '/', search: '', last: null, now, enabled: true, reducedMotion: false, reducedData: false, hidden: false }
const at = (p: Partial<OpeningInput>) => openingFor({ ...base, ...p })

describe('opening animation', () => {
  it('plays in full once, then short, and not at all soon after using the app', () => {
    expect(at({})).toBe('full')
    expect(at({ last: now - OPENING_REST_MS })).toBe('short')
    expect(at({ last: now - OPENING_REST_MS + 1 })).toBeNull()
    expect(at({ last: now + 5 * 86_400_000 })).toBe('short') // the phone's clock was set back
    expect(at({ reducedData: true })).toBe('short')
  })

  it('never gets in the way', () => {
    for (const p of [{ pathname: '/game/401873141' }, { pathname: '/standings' }, { search: '?replay=401873133' }, { search: '?sim=x' }, { enabled: false }, { reducedMotion: true }, { hidden: true }]) expect(at(p)).toBeNull()
  })

  it('can be shown on purpose, but not against reduced motion', () => {
    expect(at({ search: '?intro=full', last: now, enabled: false })).toBe('full')
    expect(at({ search: '?intro=short', last: now })).toBe('short')
    expect(at({ search: '?intro=full', reducedMotion: true })).toBeNull()
  })

  it('stops on the right ball, inside the three laps it draws', async () => {
    // @ts-expect-error plain JS, only used by the icon script
    const { TEAM_ICON_COLORS } = (await import('../../scripts/team-icons/colors.mjs')) as { TEAM_ICON_COLORS: Record<string, unknown> }
    expect(REEL).toEqual(Object.keys(TEAM_ICON_COLORS).sort())
    expect(existsSync(join(process.cwd(), 'public', REEL_SRC))).toBe(true)
    for (const t of TEAMS) {
      const { from, to } = reelStops(t.id)
      expect(REEL[to % REEL_COUNT]).toBe(t.abbr)
      expect(from).toBeGreaterThanOrEqual(2)
      expect(to).toBeLessThan(REEL_COUNT * 3 - 4)
    }
    expect(reelStops(null).to % REEL_COUNT).toBe(REEL.length)
  })
})
