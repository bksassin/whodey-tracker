// TV markets, Bengals home markets and local affiliates (hand-maintained tables in src/data).
// Market list is NOT Nielsen data: footprint markets are curated, the rest are large US markets
// used only as a nearest-city fallback. See docs/research/broadcast-and-local-markets.md.
import marketsData from '../data/markets.json'
import affiliatesData from '../data/affiliates.json'
import homeMarketsData from '../data/home-markets.json'

export interface Market {
  id: string
  name: string
  state: string
  lat: number
  lon: number
  rank?: number // Nielsen 2025-26 rank, only where research states it
  footprint?: boolean // Bengals broadcast footprint (affiliates known)
}

export type AffiliateNetwork = 'CBS' | 'FOX' | 'NBC' | 'ABC'

export interface Affiliate {
  callSign: string
  channel: string | null // null = channel not verified (low-power rows)
  verify?: boolean // subchannel / low-power / disputed: confirm before relying on it
}

export type MarketAffiliates = Partial<Record<AffiliateNetwork, Affiliate>>

export const MARKETS: readonly Market[] = marketsData.markets as Market[]

export const HOME_MARKETS: readonly string[] = homeMarketsData as string[]

export const AFFILIATES: Readonly<Record<string, MarketAffiliates>> = affiliatesData.markets as Record<
  string,
  MarketAffiliates
>

const byId = new Map(MARKETS.map((m) => [m.id, m]))

export function marketById(id: string | null | undefined): Market | undefined {
  return id ? byId.get(id) : undefined
}

export function isHomeMarket(id: string | null | undefined): boolean {
  return !!id && HOME_MARKETS.includes(id)
}

export function isFootprintMarket(id: string | null | undefined): boolean {
  return !!marketById(id)?.footprint
}

/** Known CBS/FOX/NBC/ABC affiliates for a market, or undefined outside the curated footprint. */
export function affiliatesFor(marketId: string | null | undefined): MarketAffiliates | undefined {
  return marketId ? AFFILIATES[marketId] : undefined
}

const EARTH_RADIUS_KM = 6371

/** Great-circle distance in km. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLon = rad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** Nearest market by principal-city distance. Always approximate; offer a manual picker too. */
export function nearestMarket(lat: number, lon: number): { market: Market; distanceKm: number } {
  let best: { market: Market; distanceKm: number } | null = null
  for (const market of MARKETS) {
    const distanceKm = haversineKm(lat, lon, market.lat, market.lon)
    if (!best || distanceKm < best.distanceKm) best = { market, distanceKm }
  }
  if (!best) throw new Error('markets table is empty')
  return best
}
