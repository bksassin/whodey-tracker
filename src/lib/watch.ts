// "Where to watch" classifier. Pure function over the game, the user's market and hardcoded
// tables (src/data/*.json). Rules follow the "Where to Watch classification design" table in
// docs/research/broadcast-and-local-markets.md, evaluated in order. Never claims more than the
// research supports: non-home CBS/FOX carriage is always "unconfirmed" with an official lookup link.
import type { Broadcast, Game } from './types'
import streamingData from '../data/streaming.json'
import radioData from '../data/radio.json'
import teamMediaData from '../data/team-media.json'
import { DEFAULT_TEAM_ID, teamProfile } from './teams'
import {
  AFFILIATES,
  haversineKm,
  HOME_MARKETS,
  MARKETS,
  type AffiliateNetwork,
  type Market,
  type MarketAffiliates,
} from './markets'

export const OFFICIAL_LOOKUP_URL = 'https://www.nfl.com/ways-to-watch/' as const

export type WatchKind = 'national' | 'confirmed_local' | 'regional_unconfirmed' | 'out_of_market' | 'unknown'
export type MarketConfidence = 'exact' | 'approximate' | 'user' | null

export interface WatchStation {
  callSign: string
  channel: string | null // null only for unverified low-power rows (Lima ABC)
  market: string
  verify?: boolean
}

export interface WatchInfo {
  kind: WatchKind
  network: string | null
  station: WatchStation | null
  streaming: string[]
  inMarketStreaming: string[]
  radio: string[]
  officialLookupUrl: typeof OFFICIAL_LOOKUP_URL
  notes: string[]
  tableSeason: 2026
}

export interface WatchSettings {
  marketId: string | null
  marketConfidence: MarketConfidence
}

export interface NetworkDef {
  aliases: string[]
  national: boolean
  streaming: string[]
  inMarketOnly: boolean
  notes?: string
}

export interface StreamingTable {
  season: number
  networks: Record<string, NetworkDef>
  inMarketExtras: string[]
  outOfMarket: string[]
  homeMarketOta: Record<string, string>
  preseasonNetwork: { stations: Record<string, { callSign: string; channel: string }> }
}

export interface RadioTable {
  flagships: { label: string }[]
  streaming: { inMarketMobile: string; desktopNationwide: string; nflPlusAudio: string }
  siriusxm: string
}

export interface WatchTables {
  /** "Bengals": the followed team's name, for the notes. */
  team: string
  /**
   * How far the team's CBS/FOX games reach beyond its home markets is known, so a far market can be
   * called out of market. False: outside the home markets the card only says the local station may
   * carry the game.
   */
  localTv: boolean
  streaming: StreamingTable
  affiliates: Readonly<Record<string, MarketAffiliates>>
  homeMarkets: readonly string[]
  markets: readonly Market[]
  radio: RadioTable
}

export const defaultTables: WatchTables = {
  team: 'Bengals',
  localTv: true,
  streaming: streamingData as StreamingTable,
  affiliates: AFFILIATES,
  homeMarkets: HOME_MARKETS,
  markets: MARKETS,
  radio: radioData as RadioTable,
}

/** National radio options that carry every team's games. */
const NATIONAL_RADIO = ['NFL+ audio', 'SiriusXM']

/** One team's researched local data (src/data/team-media.json, sources in docs/research/team-media-2026.md). */
interface TeamMedia {
  homeMarkets: string[]
  flagships: { label: string }[]
}
const TEAM_MEDIA = teamMediaData.teams as Record<string, TeamMedia>

const built = new Map<string, WatchTables>()

function tablesFor(teamId: string): WatchTables {
  const hit = built.get(teamId)
  if (hit) return hit
  const media = TEAM_MEDIA[teamId]
  const flagships = media?.flagships.length ? media.flagships : NATIONAL_RADIO.map((label) => ({ label }))
  const t: WatchTables = {
    ...defaultTables,
    team: teamProfile(teamId).team.name,
    localTv: false,
    // The usual over-the-air station for cable and streaming games is only known for the Bengals.
    streaming: { ...defaultTables.streaming, homeMarketOta: {} },
    homeMarkets: media?.homeMarkets ?? [],
    radio: { ...defaultTables.radio, flagships },
  }
  built.set(teamId, t)
  return t
}

/** True when the app knows how far this team's regional games reach. Only the Bengals' has been researched. */
export const hasLocalTv = (teamId: string) => teamId === DEFAULT_TEAM_ID

/** The tables to resolve "where to watch" with for a followed team. */
export const watchTables = (teamId: string): WatchTables => (hasLocalTv(teamId) ? defaultTables : tablesFor(teamId))

/** Markets to list first for a team: its broadcast area when known, else its home markets. */
export const teamAreaMarkets = (teamId: string): string[] =>
  hasLocalTv(teamId) ? MARKETS.filter((m) => m.footprint).map((m) => m.id) : [...watchTables(teamId).homeMarkets]

const PRESEASON_NETWORK = 'Bengals Preseason TV Network'
const REGIONAL = new Set(['CBS', 'FOX'])
// Priority when several broadcasts are listed: national over-the-air first, then national
// cable/streaming, then regional CBS/FOX, then the club's preseason network.
const PRIORITY = ['NBC', 'ABC', 'ESPN', 'NFL Network', 'Prime Video', 'Netflix', 'Peacock', 'CBS', 'FOX', PRESEASON_NETWORK]

/** Map an ESPN/nflverse network string ("Fox", "NFL Net", "ESPN/ABC") to our canonical key. */
export function canonicalNetwork(raw: string, tables: WatchTables = defaultTables): string | null {
  const needle = raw.trim().toLowerCase()
  for (const [key, def] of Object.entries(tables.streaming.networks)) {
    if (key.toLowerCase() === needle || def.aliases.some((a) => a.toLowerCase() === needle)) return key
  }
  return null
}

/** Pick the single network that decides where the game is watchable. */
export function primaryNetwork(broadcasts: Broadcast[], tables: WatchTables = defaultTables): string | null {
  let best: { key: string; score: number } | null = null
  for (const b of broadcasts) {
    if (b.kind === 'radio') continue
    const key = canonicalNetwork(b.network, tables)
    if (!key) continue
    const idx = PRIORITY.indexOf(key)
    const score = (idx < 0 ? PRIORITY.length : idx) * 2 + (b.kind === 'tv' ? 0 : 1)
    if (!best || score < best.score) best = { key, score }
  }
  return best?.key ?? null
}

/** Rough Bengals CBS/FOX reach: ~250 miles from Cincinnati (see isOutsideFootprint). */
export const FOOTPRINT_RADIUS_KM = 402

/**
 * A market is clearly outside the Bengals' broadcast footprint when it is not a home market, is not
 * flagged footprint, and its principal city is more than ~250 miles
 * from Cincinnati. Used to give ZIP/location-based (approximate) markets out-of-market guidance.
 */
export function isOutsideFootprint(marketId: string, tables: WatchTables = defaultTables): boolean {
  const market = tables.markets.find((m) => m.id === marketId)
  if (!market || market.footprint || tables.homeMarkets.includes(marketId)) return false
  const cin = tables.markets.find((m) => m.id === 'cincinnati')
  if (!cin) return false
  return haversineKm(cin.lat, cin.lon, market.lat, market.lon) > FOOTPRINT_RADIUS_KM
}

const link506 = (game: Game) => `https://www.506sports.com/nfl.php?yr=${game.season}&wk=${game.week}`

export function resolveWatch(game: Game, settings: WatchSettings, tables: WatchTables = defaultTables): WatchInfo {
  const { marketId, marketConfidence } = settings
  const market = marketId ? tables.markets.find((m) => m.id === marketId) : undefined
  const isHome = !!marketId && tables.homeMarkets.includes(marketId)
  const affiliates = marketId ? tables.affiliates[marketId] : undefined
  const seasonNote = `Streaming table: ${tables.streaming.season} season`
  // 'Other market' (not in our list) is a deliberate user choice: do not ask them to pick again.
  const otherMarket = !marketId && marketConfidence === 'user'
  const pickNote = otherMarket ? "Your market isn't in our list yet." : 'Pick your TV market to see your local station.'
  // ZIP / device-location markets are approximate; still out of market when clearly far away.
  const farApproximate = !!marketId && marketConfidence === 'approximate' && isOutsideFootprint(marketId, tables)
  const outsideConfident = !!marketId && (marketConfidence === 'exact' || marketConfidence === 'user')
  const lookupNote = 'Check NFL.com Ways to Watch with your ZIP for the official listing.'

  const info: WatchInfo = {
    kind: 'unknown',
    network: null,
    station: null,
    streaming: [],
    inMarketStreaming: [],
    radio: tables.radio.flagships.map((f) => f.label),
    officialLookupUrl: OFFICIAL_LOOKUP_URL,
    notes: [],
    tableSeason: 2026,
  }
  const done = (patch: Partial<WatchInfo>): WatchInfo => {
    const out = { ...info, ...patch }
    out.notes = [...(patch.notes ?? []), seasonNote]
    return out
  }
  const stationFrom = (net: AffiliateNetwork): WatchStation | null => {
    const a = affiliates?.[net]
    if (!a || !market) return null
    return { callSign: a.callSign, channel: a.channel, market: market.name, ...(a.verify ? { verify: true } : {}) }
  }
  const verifyNote = (s: WatchStation | null) =>
    s?.verify ? [`${s.callSign}${s.channel ? ' ' + s.channel : ''} is a subchannel or low-power listing; confirm locally.`] : []

  const tvBroadcasts = game.broadcasts.filter((b) => b.kind !== 'radio')
  const network = primaryNetwork(tvBroadcasts, tables)
  const def = network ? tables.streaming.networks[network] : undefined

  // --- Preseason: club-produced network unless a national network has the game.
  if (!tables.localTv && game.seasonType === 'pre' && !(network && network !== PRESEASON_NETWORK)) {
    return done({
      kind: 'unknown',
      network: 'Local TV',
      streaming: ['NFL+ (out of market)'],
      notes: ['Preseason games without a national network air on local stations in each team’s area.', lookupNote],
    })
  }
  if (game.seasonType === 'pre' && !(network && network !== PRESEASON_NETWORK)) {
    const pre = marketId ? tables.streaming.preseasonNetwork.stations[marketId] : undefined
    if (pre && market) {
      return done({
        kind: 'confirmed_local',
        network: PRESEASON_NETWORK,
        station: { callSign: pre.callSign, channel: pre.channel, market: market.name },
        notes: ['Preseason games air on the Bengals Preseason TV Network.'],
      })
    }
    const outside = outsideConfident || farApproximate
    return done({
      kind: outside ? 'out_of_market' : 'unknown',
      network: PRESEASON_NETWORK,
      streaming: outside ? ['NFL+'] : [],
      notes: [
        ...(marketId ? [] : [pickNote]),
        ...(farApproximate ? ['Based on the nearest market to your ZIP.'] : []),
        'Bengals Preseason TV Network stations only; out-of-market on NFL+.',
      ],
    })
  }

  // --- Nothing listed yet.
  if (tvBroadcasts.length === 0) {
    return done({ kind: 'unknown', notes: ['Network not announced yet.', lookupNote] })
  }
  if (!network || !def) {
    return done({
      kind: 'unknown',
      network: tvBroadcasts[0]?.network ?? null,
      notes: [`Unrecognized network listing; ${lookupNote}`],
    })
  }

  // --- National: primetime/cable/streaming networks, any preseason national telecast, and all
  // playoff games (CBS/FOX playoff games are national).
  if (def.national || game.seasonType === 'pre' || game.seasonType === 'post') {
    const notes: string[] = []
    const station = network === 'NBC' || network === 'ABC' || REGIONAL.has(network) ? stationFrom(network as AffiliateNetwork) : null
    notes.push(...verifyNote(station))
    if (!marketId) notes.push('National broadcast: available in every market.')
    if (isHome && ['Prime Video', 'ESPN', 'NFL Network', 'Netflix'].includes(network)) {
      const usual = tables.streaming.homeMarketOta[network]
      notes.push(
        `${network} games also air free over the air in the ${tables.team}' home markets; the station is announced per game.` +
          (usual ? ` ${network} games have typically aired on ${usual}; confirm per game.` : ''),
      )
    }
    return done({ kind: 'national', network, station, streaming: [...def.streaming], notes })
  }

  // --- Regional CBS/FOX (regular season).
  const inMarket = [...def.streaming, ...tables.streaming.inMarketExtras]
  if (!marketId) {
    return done({ kind: 'unknown', network, notes: [pickNote, lookupNote] })
  }
  const station = stationFrom(network as AffiliateNetwork)
  if (isHome) {
    return done({
      kind: 'confirmed_local',
      network,
      station,
      inMarketStreaming: inMarket,
      notes: [...verifyNote(station), `${tables.team} home market: local carriage is guaranteed.`],
    })
  }
  const regionalNotes = [
    `${network} decides midweek which game each local station carries.`,
    lookupNote,
    ...(game.seasonType === 'reg' ? [`506sports coverage map: ${link506(game)}`] : []),
  ]
  if (!tables.localTv) {
    return done({
      kind: 'regional_unconfirmed',
      network,
      station,
      inMarketStreaming: inMarket,
      notes: [...verifyNote(station), 'If your station shows a different game: NFL Sunday Ticket (YouTube / YouTube TV).', ...regionalNotes],
    })
  }
  if (market?.footprint) {
    return done({
      kind: 'regional_unconfirmed',
      network,
      station,
      inMarketStreaming: inMarket,
      notes: [...verifyNote(station), ...regionalNotes],
    })
  }
  if (outsideConfident || farApproximate) {
    return done({
      kind: 'out_of_market',
      network,
      streaming: [...tables.streaming.outOfMarket],
      notes: [
        'Likely not on local TV in your market.',
        ...(farApproximate ? ['Based on the nearest market to your ZIP.'] : []),
        'Out-of-market Sunday games: NFL Sunday Ticket (YouTube / YouTube TV).',
        `Radio: ${tables.radio.streaming.nflPlusAudio}; ${tables.radio.streaming.desktopNationwide}.`,
        ...regionalNotes,
      ],
    })
  }
  return done({ kind: 'regional_unconfirmed', network, notes: ['Your market is approximate.', ...regionalNotes] })
}

/**
 * The notes worth showing on the Where to watch card: only what the card doesn't already say.
 * The chip covers "national" / "out of market" / "confirmed local", the market line names the ZIP's
 * market, the Stream and Radio rows cover Sunday Ticket and radio, and the links cover the official
 * lookup and the coverage map.
 */
export function cardNotes(info: Pick<WatchInfo, 'notes'>): string[] {
  const repeats = [
    /^Streaming table:/,
    /506sports/,
    /NFL\.com Ways to Watch/,
    /decides midweek/,
    /^Out-of-market Sunday games:/,
    /^Radio:/,
    /^Likely not on local TV/,
    /^Based on the nearest market/,
    /^National broadcast:/,
    /home market: local carriage/,
    /^Network not announced yet\.$/,
    /^Pick your TV market/,
  ]
  return info.notes.filter((n) => !repeats.some((re) => re.test(n)))
}
