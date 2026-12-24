import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { teamLogoUrl } from './teamLogo'
import { TEAMS } from './teams'

describe('teamLogoUrl', () => {
  it('has a different logo for all 32 teams', () => {
    expect(new Set(TEAMS.map((t) => teamLogoUrl(t.abbr, true))).size).toBe(32)
    expect(TEAMS.filter((t) => !existsSync(join(process.cwd(), 'public', teamLogoUrl(t.abbr, true)!)))).toEqual([])
  })
  it('knows other spellings of a team, but not a city it left or an unknown team', () => {
    expect(teamLogoUrl('WAS', true)).toBe(teamLogoUrl('WSH', true))
    for (const a of ['OAK', 'SD', 'STL', 'TBD', '?']) expect(teamLogoUrl(a, true)).toBeNull()
  })
  it('one switch turns them all off', () => {
    expect(teamLogoUrl('CIN', false)).toBeNull()
  })
})
