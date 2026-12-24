// Pure helpers for the Bengals odds history page: range filters, summary records and splits.
// Lines are closing lines from nflverse, shown as information only.
import type { OddsHistoryGame } from '@/lib/types'
import { teamByAbbr } from '@/lib/teams'

// ---- ranges ----

export const RANGES = ['season', 'last5', 'since2019', 'all', 'playoffs'] as const
export type OddsRange = (typeof RANGES)[number]

export const RANGE_LABEL: Record<OddsRange, string> = {
  season: 'This season',
  last5: 'Last 5 seasons',
  since2019: 'Since 2019',
  all: 'Since 1999',
  playoffs: 'Playoffs only',
}

/** A game has a line when nflverse published a spread or a total. */
export const hasLine = (g: OddsHistoryGame) => g.spread != null || g.total != null
export const isPlayed = (g: OddsHistoryGame) => g.result != null

/** Latest season in the data (the current one). */
export function latestSeason(games: readonly OddsHistoryGame[]): number | null {
  let max: number | null = null
  for (const g of games) if (max == null || g.season > max) max = g.season
  return max
}

/** "This season" once it has 4 played games with a line, else "Last 5 seasons". */
export function defaultRange(games: readonly OddsHistoryGame[]): OddsRange {
  const cur = latestSeason(games)
  const played = games.filter((g) => g.season === cur && isPlayed(g) && hasLine(g)).length
  return played >= 4 ? 'season' : 'last5'
}

/** Games in a range that have a line (played or not), chronological as given. */
export function gamesInRange(games: readonly OddsHistoryGame[], range: OddsRange): OddsHistoryGame[] {
  const cur = latestSeason(games) ?? 0
  const keep = (g: OddsHistoryGame) => {
    switch (range) {
      case 'season':
        return g.season === cur
      case 'last5':
        return g.season >= cur - 4
      case 'since2019':
        return g.season >= 2019
      case 'playoffs':
        return g.seasonType === 'post'
      default:
        return true
    }
  }
  return games.filter((g) => keep(g) && hasLine(g))
}

// ---- records ----

export interface Record3 {
  w: number
  l: number
  t: number
}
export interface Summary {
  games: number
  su: Record3
  ats: Record3 // cover-miss-push
  ou: Record3 // over-under-push
  fav: Record3
  dog: Record3
}

const zero = (): Record3 => ({ w: 0, l: 0, t: 0 })

function addSu(r: Record3, g: OddsHistoryGame) {
  if (g.result === 'W') r.w++
  else if (g.result === 'L') r.l++
  else if (g.result === 'T') r.t++
}

/** Bengals role from the line: nflverse favorite flag, else the sign of the spread. */
export function roleOf(g: OddsHistoryGame): 'bengals' | 'opponent' | 'pick' | null {
  if (g.favorite) return g.favorite
  if (g.spread == null) return null
  return g.spread < 0 ? 'bengals' : g.spread > 0 ? 'opponent' : 'pick'
}

export function summarize(games: readonly OddsHistoryGame[]): Summary {
  const s: Summary = { games: 0, su: zero(), ats: zero(), ou: zero(), fav: zero(), dog: zero() }
  for (const g of games) {
    if (!isPlayed(g)) continue
    s.games++
    addSu(s.su, g)
    if (g.ats === 'cover') s.ats.w++
    else if (g.ats === 'miss') s.ats.l++
    else if (g.ats === 'push') s.ats.t++
    if (g.ou === 'over') s.ou.w++
    else if (g.ou === 'under') s.ou.l++
    else if (g.ou === 'push') s.ou.t++
    const role = roleOf(g)
    if (role === 'bengals') addSu(s.fav, g)
    else if (role === 'opponent') addSu(s.dog, g)
  }
  return s
}

/** "8-5-0": wins-losses-pushes, always three parts (ATS style). */
export const rec3 = (r: Record3) => `${r.w}-${r.l}-${r.t}`
/** "7-6" with "-1" appended only when there are pushes/ties (O/U and straight-up style). */
export const rec2 = (r: Record3) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ''}`

/** Win share with pushes excluded; null when there are no decisions. 0.615 for 8-5-x. */
export function share(r: Record3): number | null {
  const n = r.w + r.l
  return n ? r.w / n : null
}

/** "61.5%" or "–". */
export function pctText(r: Record3): string {
  const p = share(r)
  return p == null ? '–' : `${(Math.round(p * 1000) / 10).toFixed(1)}%`
}

function mean(xs: number[]): number | null {
  if (!xs.length) return null
  return Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10
}

// ---- Eastern clock ----

export interface EasternParts {
  weekday: number // 0 = Sunday
  hour: number
  month: number // 1-12
}

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  hour: 'numeric',
  hourCycle: 'h23',
  month: 'numeric',
})
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function easternParts(iso: string | null): EasternParts | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const parts = fmt.formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return { weekday: DOW.indexOf(get('weekday')), hour: Number(get('hour')) % 24, month: Number(get('month')) }
}

// ---- splits ----

export const SPLITS = [
  'venue',
  'role',
  'spread',
  'opponent',
  'stadium',
  'roof',
  'surface',
  'temp',
  'wind',
  'month',
  'slot',
  'qb',
  'coach',
  'division',
  'primetime',
  'overtime',
] as const
export type SplitKey = (typeof SPLITS)[number]

export const SPLIT_LABEL: Record<SplitKey, string> = {
  venue: 'Home / Away',
  role: 'Favorite / Underdog',
  spread: 'Spread size',
  opponent: 'Opponent',
  stadium: 'Stadium',
  roof: 'Roof',
  surface: 'Surface',
  temp: 'Temperature',
  wind: 'Wind',
  month: 'Month',
  slot: 'Day / time',
  qb: 'Quarterback',
  coach: 'Head coach',
  division: 'Division games',
  primetime: 'Primetime',
  overtime: 'Overtime',
}

/** Column header for the dimension value in each split table. `team`: the followed team's name. */
export const splitColumn = (key: SplitKey, team: string): string =>
  key === 'spread' ? `${team} line` : key === 'qb' ? `${team} QB` : SPLIT_COLUMN[key]

const SPLIT_COLUMN: Record<Exclude<SplitKey, 'spread' | 'qb'>, string> = {
  venue: 'Venue',
  role: 'Role',
  opponent: 'Opponent',
  stadium: 'Stadium',
  roof: 'Roof',
  surface: 'Surface',
  temp: 'Kickoff temp',
  wind: 'Wind',
  month: 'Month',
  slot: 'Slot',
  coach: 'Head coach',
  division: 'Game type',
  primetime: 'Kickoff',
  overtime: 'Finish',
}

export const isIndoors = (g: OddsHistoryGame) => g.roof === 'dome' || g.roof === 'closed'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const SURFACE_NAMES: Record<string, string> = {
  grass: 'Grass',
  fieldturf: 'FieldTurf',
  astroturf: 'AstroTurf',
  sportturf: 'SportTurf',
  a_turf: 'A-Turf Titan',
  matrixturf: 'Matrix Turf',
  astroplay: 'AstroPlay',
  dessograss: 'Desso GrassMaster',
}

export function surfaceLabel(s: string | null): string | null {
  const k = s?.trim().toLowerCase()
  if (!k) return null
  return SURFACE_NAMES[k] ?? k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Spread bucket from the Bengals side (negative = favored). */
export function spreadBucket(spread: number | null): string | null {
  if (spread == null) return null
  if (spread <= -7) return 'Fav by 7+'
  if (spread <= -3) return 'Fav by 3–6.5'
  if (spread < 0) return 'Fav by < 3'
  if (spread === 0) return 'Pick’em'
  if (spread < 3) return 'Dog by < 3'
  if (spread < 7) return 'Dog by 3–6.5'
  return 'Dog by 7+'
}

/** Weather bucket labels in metric (buckets are cut in °F and mph; boundaries rounded). */
const METRIC_LABEL: Record<string, string> = {
  'Below 32°': 'Below 0°',
  '32–49°': '0–9°',
  '50–69°': '10–20°',
  '70° and up': '21° and up',
  'Calm (under 10 mph)': 'Calm (under 16 km/h)',
  'Breezy (10–14 mph)': 'Breezy (16–23 km/h)',
  'Windy (15+ mph)': 'Windy (24+ km/h)',
}

export function bucketLabel(label: string, units: 'imperial' | 'metric'): string {
  return units === 'metric' ? (METRIC_LABEL[label] ?? label) : label
}

export function tempBucket(g: OddsHistoryGame): string | null {
  if (isIndoors(g)) return 'Indoors'
  if (g.tempF == null) return null
  if (g.tempF < 32) return 'Below 32°'
  if (g.tempF < 50) return '32–49°'
  if (g.tempF < 70) return '50–69°'
  return '70° and up'
}

export function windBucket(g: OddsHistoryGame): string | null {
  if (isIndoors(g)) return 'Indoors'
  if (g.windMph == null) return null
  if (g.windMph < 10) return 'Calm (under 10 mph)'
  if (g.windMph < 15) return 'Breezy (10–14 mph)'
  return 'Windy (15+ mph)'
}

/** Sunday early / late / night, Monday, Thursday, Saturday, Other (America/New_York). */
export function slotOf(kickoff: string | null): string | null {
  const p = easternParts(kickoff)
  if (!p) return null
  if (p.weekday === 0) return p.hour < 16 ? 'Sunday early' : p.hour < 19 ? 'Sunday late' : 'Sunday night'
  if (p.weekday === 1) return 'Monday'
  if (p.weekday === 4) return 'Thursday'
  if (p.weekday === 6) return 'Saturday'
  return 'Other day'
}

/** Kickoff at or after 7 pm Eastern. */
export function isPrimetime(kickoff: string | null): boolean | null {
  const p = easternParts(kickoff)
  return p ? p.hour >= 19 : null
}

const ROOF_LABEL: Record<string, string> = { outdoors: 'Outdoors', dome: 'Dome', closed: 'Retractable, closed', open: 'Retractable, open' }

interface Dim {
  value: (g: OddsHistoryGame) => string | null
  /** Natural order for bucket dimensions; categorical ones sort by games. */
  order?: readonly string[]
  /** Rows with fewer games are dropped. */
  min?: number
  /** Pinned to the top (in this order) before the games-desc sort. */
  pin?: (label: string, g: OddsHistoryGame, rivalAbbrs: readonly string[]) => number
}

const DIMS: Record<SplitKey, Dim> = {
  venue: { value: (g) => (g.neutral ? 'Neutral' : g.home ? 'Home' : 'Away'), order: ['Home', 'Away', 'Neutral'] },
  role: {
    value: (g) => {
      const r = roleOf(g)
      return r === 'bengals' ? 'Favorite' : r === 'opponent' ? 'Underdog' : r === 'pick' ? 'Pick’em' : null
    },
    order: ['Favorite', 'Underdog', 'Pick’em'],
  },
  spread: {
    value: (g) => spreadBucket(g.spread),
    order: ['Fav by 7+', 'Fav by 3–6.5', 'Fav by < 3', 'Pick’em', 'Dog by < 3', 'Dog by 3–6.5', 'Dog by 7+'],
  },
  opponent: {
    // Moved teams' old codes (OAK, SD, STL) count as the same opponent.
    value: (g) => teamByAbbr(g.opponentAbbr)?.abbr ?? g.opponentAbbr,
    pin: (abbr, _g, rivals) => {
      const i = rivals.indexOf(abbr)
      return i < 0 ? rivals.length : i
    },
  },
  stadium: { value: (g) => g.stadium?.trim() || null, min: 2 },
  roof: { value: (g) => (g.roof ? ROOF_LABEL[g.roof] ?? null : null), order: ['Outdoors', 'Retractable, open', 'Retractable, closed', 'Dome'] },
  surface: { value: (g) => surfaceLabel(g.surface) },
  temp: { value: tempBucket, order: ['Below 32°', '32–49°', '50–69°', '70° and up', 'Indoors'] },
  wind: { value: windBucket, order: ['Calm (under 10 mph)', 'Breezy (10–14 mph)', 'Windy (15+ mph)', 'Indoors'] },
  month: {
    value: (g) => {
      const p = easternParts(g.kickoff)
      return p ? (MONTHS[p.month - 1] ?? null) : null
    },
    order: ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'],
  },
  slot: { value: (g) => slotOf(g.kickoff), order: ['Sunday early', 'Sunday late', 'Sunday night', 'Monday', 'Thursday', 'Saturday', 'Other day'] },
  qb: { value: (g) => g.qb?.trim() || null },
  coach: { value: (g) => g.coach?.trim() || null },
  division: { value: (g) => (g.divisionGame ? 'Division' : 'Non-division'), order: ['Division', 'Non-division'] },
  primetime: {
    value: (g) => {
      const p = isPrimetime(g.kickoff)
      return p == null ? null : p ? 'Primetime (7 pm ET+)' : 'Daytime'
    },
    order: ['Primetime (7 pm ET+)', 'Daytime'],
  },
  overtime: { value: (g) => (g.overtime ? 'Overtime' : 'Regulation'), order: ['Overtime', 'Regulation'] },
}

export interface SplitRow {
  key: string
  label: string
  /** Played games with a line in this bucket. */
  games: number
  su: Record3
  ats: Record3
  ou: Record3
  avgSpread: number | null
  avgTotal: number | null
}

/**
 * One row per value of the dimension, over played games only. Bucket dimensions keep their
 * natural order; categorical ones sort by games (desc) then label; Opponent puts the division
 * rivals first (`rivalAbbrs`, the followed team's division rivals in table order).
 */
export function computeSplit(
  games: readonly OddsHistoryGame[],
  key: SplitKey,
  rivalAbbrs: readonly string[],
  names?: (abbr: string) => string | null,
): SplitRow[] {
  const dim = DIMS[key]
  const groups = new Map<string, OddsHistoryGame[]>()
  for (const g of games) {
    if (!isPlayed(g)) continue
    const v = dim.value(g)
    if (v == null) continue
    const list = groups.get(v)
    if (list) list.push(g)
    else groups.set(v, [g])
  }
  const rows: SplitRow[] = []
  for (const [k, list] of groups) {
    if (dim.min && list.length < dim.min) continue
    const s = summarize(list)
    const last = list[list.length - 1]
    const label = key === 'opponent' ? (names?.(k) ?? last?.opponentName ?? k) : k
    rows.push({
      key: k,
      label,
      games: s.games,
      su: s.su,
      ats: s.ats,
      ou: s.ou,
      avgSpread: mean(list.flatMap((g) => (g.spread == null ? [] : [g.spread]))),
      avgTotal: mean(list.flatMap((g) => (g.total == null ? [] : [g.total]))),
    })
  }
  if (dim.order) {
    const idx = (k: string) => {
      const i = dim.order!.indexOf(k)
      return i < 0 ? dim.order!.length : i
    }
    return rows.sort((a, b) => idx(a.key) - idx(b.key) || b.games - a.games)
  }
  const pin = dim.pin
  return rows.sort((a, b) => {
    if (pin) {
      const d = pin(a.key, groups.get(a.key)![0]!, rivalAbbrs) - pin(b.key, groups.get(b.key)![0]!, rivalAbbrs)
      if (d) return d
    }
    return b.games - a.games || a.label.localeCompare(b.label)
  })
}
