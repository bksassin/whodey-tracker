import { describe, expect, it } from 'vitest'
import { teamLogoUrl } from './teamLogo'
import { TEAMS } from './teams'

describe('teamLogoUrl', () => {
  it('has a different logo for all 32 teams', () => {
    expect(new Set(TEAMS.map((t) => teamLogoUrl(t.abbr, true))).size).toBe(32)
    expect(teamLogoUrl('CIN', true)).toContain('/500-dark/cin.png')
  })
  it('knows other spellings of a team, but not a city it left or an unknown team', () => {
    expect(teamLogoUrl('WAS', true)).toBe(teamLogoUrl('WSH', true))
    for (const a of ['OAK', 'SD', 'STL', 'TBD', '?']) expect(teamLogoUrl(a, true)).toBeNull()
  })
  it('one switch turns them all off', () => {
    expect(teamLogoUrl('CIN', false)).toBeNull()
  })
})
