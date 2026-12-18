// QA: "Where to watch" classifier edge cases. "BUG:" tests use it.fails (see transitions.test.ts header).
import { describe, it, expect } from 'vitest'
import type { Broadcast, Game, Schedule } from '../types'
import { resolveWatch } from '../watch'
import sched2026 from '../../../fixtures/regular-week/schedule.json'

const base = (sched2026 as unknown as Schedule).games.find((g) => g.week === 15 && g.seasonType === 'reg')!
const g = (p: Partial<Game>): Game => ({ ...base, ...p })
const fox: Broadcast[] = [{ network: 'Fox', kind: 'tv' }]
const cbs: Broadcast[] = [{ network: 'CBS', kind: 'tv' }]

describe('resolveWatch edge cases', () => {
  it('postseason CBS game is national', () => {
    expect(resolveWatch(g({ seasonType: 'post', week: 1, broadcasts: cbs }), { marketId: 'seattle', marketConfidence: 'user' }).kind).toBe('national')
  })
  it('preseason in Cincinnati -> Bengals Preseason TV Network station', () => {
    const w = resolveWatch(g({ seasonType: 'pre', week: 2, broadcasts: [{ network: 'Bengals Preseason TV Network', kind: 'tv' }] }), { marketId: 'cincinnati', marketConfidence: 'exact' })
    expect(w.kind).toBe('confirmed_local')
    expect(w.station?.callSign).toBeTruthy()
  })
  it('preseason on a national network (NBC HOF game) -> national', () => {
    expect(resolveWatch(g({ seasonType: 'pre', week: 1, broadcasts: [{ network: 'NBC', kind: 'tv' }] }), { marketId: null, marketConfidence: null }).kind).toBe('national')
  })
  it('international game (Madrid, NFL Network) -> national', () => {
    const w = resolveWatch(g({ neutralSite: true, venue: { name: 'Santiago Bernabéu', city: 'Madrid', country: 'Spain' }, broadcasts: [{ network: 'NFL Net', kind: 'tv' }] }), { marketId: 'columbus', marketConfidence: 'approximate' })
    expect(w.kind).toBe('national')
    expect(w.network).toBe('NFL Network')
  })
  it('broadcasts [] -> unknown with "Network not announced yet." (never "unavailable")', () => {
    const w = resolveWatch(g({ broadcasts: [] }), { marketId: 'cincinnati', marketConfidence: 'exact' })
    expect(w.kind).toBe('unknown')
    expect(w.notes.join(' ')).toMatch(/not announced/i)
    expect(w.notes.join(' ')).not.toMatch(/unavailable/i)
  })
  it('Columbus (footprint) FOX regular season -> regional_unconfirmed with station', () => {
    const w = resolveWatch(g({ broadcasts: fox }), { marketId: 'columbus', marketConfidence: 'approximate' })
    expect(w.kind).toBe('regional_unconfirmed')
  })
  // Every ZIP lookup is stored as 'approximate' (useMarketActions.fromZip), and resolveWatch only
  // returns out_of_market for 'exact' | 'user'. So a downtown-Seattle ZIP never gets the Sunday
  // Ticket / out-of-market guidance.
  it.fails('BUG: Seattle via ZIP (approximate, 0 km from market centre) -> out_of_market', () => {
    const w = resolveWatch(g({ broadcasts: fox }), { marketId: 'seattle', marketConfidence: 'approximate' })
    expect(w.kind).toBe('out_of_market')
  })
  // Choosing "Not listed / other market" stores marketId null + confidence 'user', but the card
  // still says "Pick your TV market to see your local station."
  it.fails('BUG: "Other market" chosen -> does not ask the user to pick a market again', () => {
    const w = resolveWatch(g({ broadcasts: fox }), { marketId: null, marketConfidence: 'user' })
    expect(w.notes.join(' ')).not.toMatch(/Pick your TV market/)
  })
})
