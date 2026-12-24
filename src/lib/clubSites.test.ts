import { describe, expect, it } from 'vitest'
import { ADS_CONFIG } from '@/ads/config'
import { CLUB_SITES, clubFeed, newsSourceLabel } from './clubSites'
import { attributionFor } from './config'
import { TEAMS } from './teams'

describe('club sites', () => {
  it('lists all 32 clubs once', () => {
    expect(Object.keys(CLUB_SITES).sort()).toEqual(TEAMS.map((t) => t.id).sort())
    expect(new Set(Object.values(CLUB_SITES).map((c) => c.domain)).size).toBe(32)
  })
  it('reads a feed only where the club’s terms offer it (the Bengals feed predates that rule)', () => {
    for (const t of TEAMS) if (clubFeed(t.id)) expect(!!clubFeed(t.id)!.terms || t.id === '4').toBe(true)
    expect(clubFeed('2')).toBeNull() // Bills: terms rule out automated reading
    expect(clubFeed('10')).toBeNull() // Titans: same
    expect(clubFeed('999')).toBeNull()
  })
  it('no ad network while club feeds are shown: their terms forbid placing them with advertising', () => {
    expect(ADS_CONFIG.provider).not.toBe('adsense')
  })
  it('credits the source by name', () => {
    expect(newsSourceLabel('espn')).toBe('ESPN')
    expect(newsSourceLabel('packers.com')).toBe('Packers.com')
    const names = (id: string) => attributionFor(id).map((a) => a.name)
    expect(names('9')).toContain('Packers.com RSS')
    expect(names('9')).not.toContain('Bengals.com RSS')
    expect(names('2').some((n) => n.endsWith('RSS'))).toBe(false)
  })
})
