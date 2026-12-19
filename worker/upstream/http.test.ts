import { describe, expect, it } from 'vitest'
import { fallbackUrl } from './http'

describe('fallbackUrl', () => {
  it('maps site.api.espn.com to site.web.api.espn.com keeping the path and query', () => {
    expect(fallbackUrl('https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=1')).toBe(
      'https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=1',
    )
  })
  it('has no fallback for other hosts', () => {
    expect(fallbackUrl('https://sports.core.api.espn.com/v2/x')).toBeNull()
    expect(fallbackUrl('https://www.bengals.com/rss/news')).toBeNull()
  })
})
