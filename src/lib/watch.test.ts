import { describe, it, expect } from 'vitest'
import type { Broadcast, Game, TeamRef } from './types'
import { canonicalNetwork, cardNotes, isOutsideFootprint, primaryNetwork, resolveWatch } from './watch'

const CIN: TeamRef = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const OPP: TeamRef = { id: '33', abbr: 'BAL', name: 'Ravens', location: 'Baltimore', displayName: 'Baltimore Ravens' }

function game(broadcasts: Broadcast[], over: Partial<Game> = {}): Game {
  return {
    id: '401',
    season: 2026,
    seasonType: 'reg',
    week: 16,
    weekLabel: 'Week 16',
    date: '2026-12-20T18:00Z',
    timeValid: true,
    state: 'pre',
    status: 'scheduled',
    statusDetail: '',
    home: CIN,
    away: OPP,
    homeScore: null,
    awayScore: null,
    venue: null,
    neutralSite: false,
    broadcasts,
    isHome: true,
    opponent: OPP,
    result: null,
    overtime: false,
    ...over,
  }
}
const tv = (network: string): Broadcast => ({ network, kind: 'tv' })
const none = { marketId: null, marketConfidence: null } as const

describe('canonicalNetwork / primaryNetwork', () => {
  it('canonicalizes ESPN short names', () => {
    expect(canonicalNetwork('Fox')).toBe('FOX')
    expect(canonicalNetwork('NFL Net')).toBe('NFL Network')
    expect(canonicalNetwork('ESPN/ABC')).toBe('ABC')
    expect(canonicalNetwork('Amazon Prime Video')).toBe('Prime Video')
    expect(canonicalNetwork('Something Else')).toBeNull()
  })
  it('prefers national over-the-air networks', () => {
    expect(primaryNetwork([tv('ESPN'), tv('ABC')])).toBe('ABC')
  })
})

describe('resolveWatch', () => {
  it('NBC SNF with no market is national', () => {
    const w = resolveWatch(game([tv('NBC')]), none)
    expect(w.kind).toBe('national')
    expect(w.network).toBe('NBC')
    expect(w.streaming).toContain('Peacock')
    expect(w.station).toBeNull()
    expect(w.officialLookupUrl).toBe('https://www.nfl.com/ways-to-watch/')
    expect(w.tableSeason).toBe(2026)
    expect(w.notes.some((n) => n.includes('2026 season'))).toBe(true)
    expect(w.radio).toEqual(['700 WLW', 'ESPN 1530 (WCKY)', '102.7 WEBN'])
  })

  it('NBC national in Cincinnati includes the NBC affiliate', () => {
    const w = resolveWatch(game([tv('NBC')]), { marketId: 'cincinnati', marketConfidence: 'user' })
    expect(w.station?.callSign).toBe('WLWT')
  })

  it('CBS in Cincinnati is confirmed local on WKRC-TV 12', () => {
    const w = resolveWatch(game([tv('CBS')]), { marketId: 'cincinnati', marketConfidence: 'exact' })
    expect(w.kind).toBe('confirmed_local')
    expect(w.station).toMatchObject({ callSign: 'WKRC-TV', channel: '12', market: 'Cincinnati' })
    expect(w.inMarketStreaming).toEqual(['Paramount+', 'NFL+ (mobile)'])
  })

  it('CBS in Louisville is regional, unconfirmed on WLKY 32', () => {
    const w = resolveWatch(game([tv('CBS')]), { marketId: 'louisville', marketConfidence: 'user' })
    expect(w.kind).toBe('regional_unconfirmed')
    expect(w.station).toMatchObject({ callSign: 'WLKY', channel: '32' })
    expect(w.notes.some((n) => n.includes('https://www.506sports.com/nfl.php?yr=2026&wk=16'))).toBe(true)
  })

  it('FOX subchannel market carries verify flag', () => {
    const w = resolveWatch(game([tv('Fox')]), { marketId: 'dayton', marketConfidence: 'user' })
    expect(w.kind).toBe('confirmed_local')
    expect(w.station).toMatchObject({ callSign: 'WKEF', channel: '22.2', verify: true })
  })

  it('FOX in Denver (exact) is out of market', () => {
    const w = resolveWatch(game([tv('Fox')]), { marketId: 'denver', marketConfidence: 'exact' })
    expect(w.kind).toBe('out_of_market')
    expect(w.station).toBeNull()
    expect(w.notes.join(' ')).toMatch(/Sunday Ticket/)
    expect(w.notes.join(' ')).toMatch(/NFL\+/)
  })

  it('FOX in Denver (approximate, far outside the footprint) is out of market with a ZIP note', () => {
    const w = resolveWatch(game([tv('Fox')]), { marketId: 'denver', marketConfidence: 'approximate' })
    expect(w.kind).toBe('out_of_market')
    expect(w.station).toBeNull()
    expect(w.notes.join(' ')).toMatch(/Based on the nearest market to your ZIP/)
    expect(w.notes.join(' ')).toMatch(/Sunday Ticket/)
  })

  it('FOX in Cleveland (approximate, within ~250 mi of Cincinnati) stays regional_unconfirmed', () => {
    const w = resolveWatch(game([tv('Fox')]), { marketId: 'cleveland', marketConfidence: 'approximate' })
    expect(w.kind).toBe('regional_unconfirmed')
    expect(w.notes.join(' ')).toMatch(/approximate/)
  })

  it('isOutsideFootprint: affiliate / home / nearby markets are inside, far ones outside', () => {
    expect(isOutsideFootprint('columbus')).toBe(false)
    expect(isOutsideFootprint('cincinnati')).toBe(false)
    expect(isOutsideFootprint('detroit')).toBe(false)
    expect(isOutsideFootprint('seattle')).toBe(true)
    expect(isOutsideFootprint('new-york')).toBe(true)
  })

  it('"Other market" (no id, user) is unknown with a not-in-list note, not a pick prompt', () => {
    const w = resolveWatch(game([tv('Fox')]), { marketId: null, marketConfidence: 'user' })
    expect(w.kind).toBe('unknown')
    expect(w.notes.join(' ')).toMatch(/isn't in our list yet/)
    expect(w.notes.join(' ')).not.toMatch(/Pick your TV market/)
    expect(w.officialLookupUrl).toMatch(/nfl\.com/)
  })

  it('FOX with no market is unknown', () => {
    const w = resolveWatch(game([tv('Fox')]), none)
    expect(w.kind).toBe('unknown')
    expect(w.network).toBe('FOX')
    expect(w.notes.join(' ')).toMatch(/Pick your TV market/)
  })

  it('Prime Video in Cincinnati is national with an OTA note', () => {
    const w = resolveWatch(game([{ network: 'Prime Video', kind: 'streaming' }]), {
      marketId: 'cincinnati',
      marketConfidence: 'user',
    })
    expect(w.kind).toBe('national')
    expect(w.streaming).toContain('Prime Video')
    expect(w.notes.join(' ')).toMatch(/typically aired on WCPO 9/)
  })

  it('preseason in Dayton is on WKEF 22', () => {
    const w = resolveWatch(game([tv('Bengals Preseason TV Network')], { seasonType: 'pre', week: 1 }), {
      marketId: 'dayton',
      marketConfidence: 'user',
    })
    expect(w.kind).toBe('confirmed_local')
    expect(w.station).toMatchObject({ callSign: 'WKEF', channel: '22' })
  })

  it('preseason outside the network (exact) points to NFL+', () => {
    const w = resolveWatch(game([tv('Bengals Preseason TV Network')], { seasonType: 'pre' }), {
      marketId: 'denver',
      marketConfidence: 'exact',
    })
    expect(w.kind).toBe('out_of_market')
    expect(w.notes.join(' ')).toMatch(/NFL\+/)
  })

  it('preseason on CBS is national', () => {
    expect(resolveWatch(game([tv('CBS')], { seasonType: 'pre' }), none).kind).toBe('national')
  })

  it('no broadcasts is unknown', () => {
    const w = resolveWatch(game([]), { marketId: 'cincinnati', marketConfidence: 'user' })
    expect(w.kind).toBe('unknown')
    expect(w.notes).toContain('Network not announced yet.')
  })
})

describe('cardNotes', () => {
  it('drops everything the chip, market line, rows and links already say', () => {
    const notes = [
      'Likely not on local TV in your market.',
      'Based on the nearest market to your ZIP.',
      'Out-of-market Sunday games: NFL Sunday Ticket (YouTube / YouTube TV).',
      'Radio: NFL+ audio; desktop nationwide.',
      'FOX decides midweek which game each local station carries.',
      'Check NFL.com Ways to Watch with your ZIP for the official listing.',
      '506sports coverage map: https://www.506sports.com/nfl.php?yr=2026&wk=15',
    ]
    expect(cardNotes({ notes })).toEqual([])
  })
  it('keeps notes that add something (a subchannel to confirm)', () => {
    const n = 'WXYZ 9.2 is a subchannel or low-power listing; confirm locally.'
    expect(cardNotes({ notes: [n, 'Bengals home market: local carriage is guaranteed.'] })).toEqual([n])
  })
})
