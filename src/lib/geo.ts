// ZIP / device location -> nearest app market. Location never leaves the device except the
// ZIP itself, which is sent to Zippopotam.us (data (c) GeoNames, CC BY; API under ODbL).
import { nearestMarket, type Market } from './markets'

export const ZIP_LOOKUP_URL = 'https://api.zippopotam.us/us/'
export const ZIP_ATTRIBUTION = {
  name: 'GeoNames via Zippopotam.us',
  license: 'CC BY 4.0 / ODbL',
  url: 'https://www.geonames.org/',
  apiUrl: 'https://zippopotam.us/',
} as const

export interface ZipPlace {
  zip: string
  lat: number
  lon: number
  city: string
  state: string // two-letter abbreviation when available
}

export type GeoErrorCode = 'invalid' | 'not_found' | 'network' | 'bad_response' | 'denied' | 'unavailable' | 'timeout' | 'unsupported'

export class GeoError extends Error {
  code: GeoErrorCode
  constructor(code: GeoErrorCode, message: string) {
    super(message)
    this.name = 'GeoError'
    this.code = code
  }
}

/** Normalises input to a 5-digit US ZIP (accepts ZIP+4), or null if invalid. */
export function normalizeZip(input: string): string | null {
  const m = /^\s*(\d{5})(?:-?\d{4})?\s*$/.exec(input)
  if (!m || !m[1] || m[1] === '00000') return null
  return m[1]
}

export function isValidZip(input: string): boolean {
  return normalizeZip(input) !== null
}

interface ZippopotamResponse {
  'post code'?: string
  places?: Array<{
    'place name'?: string
    longitude?: string
    latitude?: string
    state?: string
    'state abbreviation'?: string
  }>
}

/** Maps a Zippopotam.us JSON body to a ZipPlace (first place). Throws GeoError on bad shape. */
export function parseZippopotam(zip: string, body: unknown): ZipPlace {
  const place = (body as ZippopotamResponse | null)?.places?.[0]
  const lat = Number(place?.latitude)
  const lon = Number(place?.longitude)
  if (!place || !Number.isFinite(lat) || !Number.isFinite(lon) || place.latitude === undefined || place.longitude === undefined) {
    throw new GeoError('bad_response', 'The ZIP lookup service returned an unexpected response.')
  }
  return {
    zip,
    lat,
    lon,
    city: place['place name'] ?? '',
    state: place['state abbreviation'] ?? place.state ?? '',
  }
}

export async function lookupZip(input: string, opts: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {}): Promise<ZipPlace> {
  const zip = normalizeZip(input)
  if (!zip) throw new GeoError('invalid', 'Enter a 5-digit US ZIP code.')
  const f = opts.fetchImpl ?? globalThis.fetch.bind(globalThis)
  let res: Response
  try {
    res = await f(ZIP_LOOKUP_URL + zip, { signal: opts.signal, headers: { Accept: 'application/json' } })
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e
    throw new GeoError('network', 'Could not reach the ZIP lookup service. Check your connection or choose a market from the list.')
  }
  if (res.status === 404) throw new GeoError('not_found', `ZIP ${zip} was not found. Check it or choose a market from the list.`)
  if (!res.ok) throw new GeoError('network', `The ZIP lookup service is unavailable (HTTP ${res.status}). Try again or choose a market.`)
  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new GeoError('bad_response', 'The ZIP lookup service returned an unexpected response.')
  }
  return parseZippopotam(zip, body)
}

/** One-shot browser geolocation. Only call from a user gesture. */
export function getDevicePosition(timeoutMs = 15_000): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new GeoError('unsupported', 'This browser cannot share its location. Use a ZIP code or choose a market.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => {
        if (err.code === 1) reject(new GeoError('denied', 'Location permission was denied. Use a ZIP code or choose a market instead.'))
        else if (err.code === 3) reject(new GeoError('timeout', 'Finding your location took too long. Try again, or use a ZIP code.'))
        else reject(new GeoError('unavailable', 'Your location is unavailable right now. Use a ZIP code or choose a market.'))
      },
      // Coarse is plenty for picking a TV market; cached fixes are fine.
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 30 * 60_000 },
    )
  })
}

export interface MarketResolution {
  market: Market
  distanceKm: number
  label: string
}

export function marketLabel(market: Market): string {
  return `${market.name}, ${market.state} market`
}

export function resolveFromZip(place: ZipPlace): MarketResolution {
  const { market, distanceKm } = nearestMarket(place.lat, place.lon)
  return { market, distanceKm, label: `${marketLabel(market)} (nearest to ${place.zip})` }
}

export function resolveFromPosition(lat: number, lon: number): MarketResolution {
  const { market, distanceKm } = nearestMarket(lat, lon)
  return { market, distanceKm, label: `${marketLabel(market)} (near your location)` }
}
