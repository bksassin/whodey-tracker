// Hand-curated NFL home stadiums for the 2026 season, keyed by ESPN home-team abbreviation.
// Facts only (name, place, roof, playing surface, coordinates, IANA time zone), used to pick an
// Open-Meteo grid point for kickoff weather. Coordinates are the stadium centre to 4 decimals.
// Roof: SoFi (fixed translucent roof, open sides) is treated as 'dome' for weather purposes.
// Buffalo: the new Highmark Stadium (opened 2026, natural grass) across Abbott Road from the old one.
import type { VenueInfo } from '../../src/lib/types'

const ET = 'America/New_York'
const CT = 'America/Chicago'
const PT = 'America/Los_Angeles'

const SOFI: VenueInfo = { name: 'SoFi Stadium', city: 'Inglewood', state: 'CA', roof: 'dome', surface: 'turf', lat: 33.9535, lon: -118.3392, timeZone: PT }
const METLIFE: VenueInfo = { name: 'MetLife Stadium', city: 'East Rutherford', state: 'NJ', roof: 'outdoor', surface: 'turf', lat: 40.8135, lon: -74.0745, timeZone: ET }

export const STADIUMS: Readonly<Record<string, VenueInfo>> = {
  ARI: { name: 'State Farm Stadium', city: 'Glendale', state: 'AZ', roof: 'retractable', surface: 'grass', lat: 33.5276, lon: -112.2626, timeZone: 'America/Phoenix' },
  ATL: { name: 'Mercedes-Benz Stadium', city: 'Atlanta', state: 'GA', roof: 'retractable', surface: 'turf', lat: 33.7554, lon: -84.4008, timeZone: ET },
  BAL: { name: 'M&T Bank Stadium', city: 'Baltimore', state: 'MD', roof: 'outdoor', surface: 'grass', lat: 39.278, lon: -76.6227, timeZone: ET },
  BUF: { name: 'Highmark Stadium', city: 'Orchard Park', state: 'NY', roof: 'outdoor', surface: 'grass', lat: 42.7738, lon: -78.7845, timeZone: ET },
  CAR: { name: 'Bank of America Stadium', city: 'Charlotte', state: 'NC', roof: 'outdoor', surface: 'turf', lat: 35.2258, lon: -80.8528, timeZone: ET },
  CHI: { name: 'Soldier Field', city: 'Chicago', state: 'IL', roof: 'outdoor', surface: 'grass', lat: 41.8623, lon: -87.6167, timeZone: CT },
  CIN: { name: 'Paycor Stadium', city: 'Cincinnati', state: 'OH', roof: 'outdoor', surface: 'turf', lat: 39.0954, lon: -84.516, timeZone: ET },
  CLE: { name: 'Huntington Bank Field', city: 'Cleveland', state: 'OH', roof: 'outdoor', surface: 'grass', lat: 41.5061, lon: -81.6995, timeZone: ET },
  DAL: { name: 'AT&T Stadium', city: 'Arlington', state: 'TX', roof: 'retractable', surface: 'turf', lat: 32.7473, lon: -97.0945, timeZone: CT },
  DEN: { name: 'Empower Field at Mile High', city: 'Denver', state: 'CO', roof: 'outdoor', surface: 'grass', lat: 39.7439, lon: -105.0201, timeZone: 'America/Denver' },
  DET: { name: 'Ford Field', city: 'Detroit', state: 'MI', roof: 'dome', surface: 'turf', lat: 42.34, lon: -83.0456, timeZone: 'America/Detroit' },
  GB: { name: 'Lambeau Field', city: 'Green Bay', state: 'WI', roof: 'outdoor', surface: 'grass', lat: 44.5013, lon: -88.0622, timeZone: CT },
  HOU: { name: 'NRG Stadium', city: 'Houston', state: 'TX', roof: 'retractable', surface: 'turf', lat: 29.6847, lon: -95.4107, timeZone: CT },
  IND: { name: 'Lucas Oil Stadium', city: 'Indianapolis', state: 'IN', roof: 'retractable', surface: 'turf', lat: 39.7601, lon: -86.1639, timeZone: 'America/Indiana/Indianapolis' },
  JAX: { name: 'EverBank Stadium', city: 'Jacksonville', state: 'FL', roof: 'outdoor', surface: 'grass', lat: 30.3239, lon: -81.6373, timeZone: ET },
  KC: { name: 'GEHA Field at Arrowhead Stadium', city: 'Kansas City', state: 'MO', roof: 'outdoor', surface: 'grass', lat: 39.0489, lon: -94.4839, timeZone: CT },
  LAC: SOFI,
  LAR: SOFI,
  LV: { name: 'Allegiant Stadium', city: 'Las Vegas', state: 'NV', roof: 'dome', surface: 'grass', lat: 36.0909, lon: -115.1833, timeZone: PT },
  MIA: { name: 'Hard Rock Stadium', city: 'Miami Gardens', state: 'FL', roof: 'outdoor', surface: 'grass', lat: 25.958, lon: -80.2389, timeZone: ET },
  MIN: { name: 'U.S. Bank Stadium', city: 'Minneapolis', state: 'MN', roof: 'dome', surface: 'turf', lat: 44.9737, lon: -93.2577, timeZone: CT },
  NE: { name: 'Gillette Stadium', city: 'Foxborough', state: 'MA', roof: 'outdoor', surface: 'turf', lat: 42.0909, lon: -71.2643, timeZone: ET },
  NO: { name: 'Caesars Superdome', city: 'New Orleans', state: 'LA', roof: 'dome', surface: 'turf', lat: 29.9511, lon: -90.0812, timeZone: CT },
  NYG: METLIFE,
  NYJ: METLIFE,
  PHI: { name: 'Lincoln Financial Field', city: 'Philadelphia', state: 'PA', roof: 'outdoor', surface: 'grass', lat: 39.9008, lon: -75.1675, timeZone: ET },
  PIT: { name: 'Acrisure Stadium', city: 'Pittsburgh', state: 'PA', roof: 'outdoor', surface: 'grass', lat: 40.4468, lon: -80.0158, timeZone: ET },
  SEA: { name: 'Lumen Field', city: 'Seattle', state: 'WA', roof: 'outdoor', surface: 'turf', lat: 47.5952, lon: -122.3316, timeZone: PT },
  SF: { name: "Levi's Stadium", city: 'Santa Clara', state: 'CA', roof: 'outdoor', surface: 'grass', lat: 37.403, lon: -121.97, timeZone: PT },
  TB: { name: 'Raymond James Stadium', city: 'Tampa', state: 'FL', roof: 'outdoor', surface: 'grass', lat: 27.9759, lon: -82.5033, timeZone: ET },
  TEN: { name: 'Nissan Stadium', city: 'Nashville', state: 'TN', roof: 'outdoor', surface: 'turf', lat: 36.1665, lon: -86.7713, timeZone: CT },
  WSH: { name: 'Northwest Stadium', city: 'Landover', state: 'MD', roof: 'outdoor', surface: 'grass', lat: 38.9078, lon: -76.8645, timeZone: ET },
}

/**
 * Neutral-site (international) venues, matched against ESPN's venue name by any alias
 * (case- and accent-insensitive substring). Surfaces are for NFL games.
 */
export const NEUTRAL_VENUES: ReadonlyArray<{ aliases: string[]; venue: VenueInfo }> = [
  { aliases: ['tottenham'], venue: { name: 'Tottenham Hotspur Stadium', city: 'London', state: null, roof: 'outdoor', surface: 'turf', lat: 51.6043, lon: -0.0664, timeZone: 'Europe/London' } },
  { aliases: ['wembley'], venue: { name: 'Wembley Stadium', city: 'London', state: null, roof: 'outdoor', surface: 'grass', lat: 51.556, lon: -0.2796, timeZone: 'Europe/London' } },
  { aliases: ['allianz arena'], venue: { name: 'Allianz Arena', city: 'Munich', state: null, roof: 'outdoor', surface: 'grass', lat: 48.2188, lon: 11.6247, timeZone: 'Europe/Berlin' } },
  { aliases: ['deutsche bank park', 'waldstadion', 'frankfurt stadium'], venue: { name: 'Deutsche Bank Park', city: 'Frankfurt', state: null, roof: 'retractable', surface: 'grass', lat: 50.0686, lon: 8.6455, timeZone: 'Europe/Berlin' } },
  { aliases: ['bernabeu'], venue: { name: 'Santiago Bernabéu', city: 'Madrid', state: null, roof: 'retractable', surface: 'grass', lat: 40.4531, lon: -3.6883, timeZone: 'Europe/Madrid' } },
  { aliases: ['corinthians', 'neo quimica', 'arena sao paulo'], venue: { name: 'Neo Química Arena', city: 'São Paulo', state: null, roof: 'outdoor', surface: 'grass', lat: -23.5453, lon: -46.4742, timeZone: 'America/Sao_Paulo' } },
  { aliases: ['azteca', 'estadio banorte', 'ciudad de mexico'], venue: { name: 'Estadio Banorte (Azteca)', city: 'Mexico City', state: null, roof: 'outdoor', surface: 'grass', lat: 19.3029, lon: -99.1505, timeZone: 'America/Mexico_City' } },
]

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** The international venue whose alias appears in ESPN's venue name, or null. */
export function neutralVenueByName(name: string | null | undefined): VenueInfo | null {
  if (!name) return null
  const n = fold(name)
  return NEUTRAL_VENUES.find((v) => v.aliases.some((a) => n.includes(a)))?.venue ?? null
}
