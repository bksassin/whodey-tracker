import { describe, it, expect } from 'vitest'
import { HOME_MARKETS, MARKETS, affiliatesFor, marketById, nearestMarket } from './markets'

describe('markets', () => {
  it('nearestMarket finds Cincinnati from downtown coords', () => {
    const r = nearestMarket(39.1031, -84.512)
    expect(r.market.id).toBe('cincinnati')
    expect(r.distanceKm).toBeLessThan(5)
  })
  it('nearestMarket finds Denver', () => {
    expect(nearestMarket(39.7392, -104.9903).market.id).toBe('denver')
  })
  it('has unique ids, the 8 footprint markets, and home markets that exist', () => {
    const ids = MARKETS.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(MARKETS.filter((m) => m.footprint)).toHaveLength(8)
    for (const id of HOME_MARKETS) expect(marketById(id)?.footprint).toBe(true)
  })
  it('every listed market has its stations', () => {
    expect(affiliatesFor('cincinnati')?.CBS?.callSign).toBe('WKRC-TV')
    expect(affiliatesFor('denver')?.CBS?.callSign).toBe('KCNC-TV')
    for (const m of MARKETS) expect(affiliatesFor(m.id), m.id).toBeDefined()
    expect(affiliatesFor(null)).toBeUndefined()
  })
})
