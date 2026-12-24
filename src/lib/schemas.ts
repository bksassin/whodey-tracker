// Zod (zod/mini: tree-shakes to a few KB in the client bundle) schemas for the NORMALIZED domain types in ./types.
// The Worker validates every response against these before returning, so the
// client contract is enforced at the seam. Upstream (ESPN/nflverse/RSS) shapes are
// NOT modelled here: adapters read upstream JSON defensively and produce these.
import * as z from 'zod/mini'
import type * as T from './types'

const nint = z.nullable(z.int())
const nstr = z.nullable(z.string())

export const seasonTypeSchema = z.enum(['pre', 'reg', 'post'])
export const gameStateSchema = z.enum(['pre', 'in', 'post'])
export const gameStatusSchema = z.enum([
  'scheduled',
  'in_progress',
  'halftime',
  'end_period',
  'delayed',
  'final',
  'postponed',
  'canceled',
  'suspended',
  'unknown',
])

export const teamRefSchema = z.object({
  id: z.string(),
  abbr: z.string(),
  name: z.string(),
  location: z.string(),
  displayName: z.string(),
})

export const venueSchema = z.object({
  name: z.string(),
  city: z.optional(z.string()),
  state: z.optional(z.string()),
  country: z.optional(z.string()),
  indoor: z.optional(z.boolean()),
})

export const broadcastSchema = z.object({
  network: z.string(),
  kind: z.enum(['tv', 'streaming', 'radio', 'unknown']),
})

export const gameSchema = z.object({
  id: z.string(),
  season: z.int(),
  seasonType: seasonTypeSchema,
  week: z.int(),
  weekLabel: z.string(),
  date: z.string(),
  timeValid: z.boolean(),
  state: gameStateSchema,
  status: gameStatusSchema,
  statusDetail: z.string(),
  home: teamRefSchema,
  away: teamRefSchema,
  homeScore: nint,
  awayScore: nint,
  venue: z.nullable(venueSchema),
  neutralSite: z.boolean(),
  broadcasts: z.array(broadcastSchema),
  isHome: z.boolean(),
  opponent: teamRefSchema,
  result: z.nullable(z.enum(['W', 'L', 'T'])),
  overtime: z.boolean(),
})

export const recordSummarySchema = z.object({
  wins: z.int(),
  losses: z.int(),
  ties: z.int(),
  summary: z.string(),
  streak: nstr,
  playoffSeed: nint,
  divisionRecord: nstr,
  standingSummary: nstr,
})

export const scheduleSchema = z.object({
  season: z.int(),
  byeWeek: nint,
  record: z.nullable(recordSummarySchema),
  games: z.array(gameSchema),
  source: z.enum(['espn', 'nflverse', 'fixture']),
  fetchedAt: z.string(),
})

export const seasonInfoSchema = z.object({
  year: z.int(),
  currentType: z.enum(['pre', 'reg', 'post', 'off']),
  currentWeek: nint,
  phases: z.array(z.object({ type: z.enum(['pre', 'reg', 'post', 'off']), start: z.string(), end: z.string() })),
  fetchedAt: z.string(),
})

export const standingRowSchema = z.object({
  team: teamRefSchema,
  conference: z.enum(['AFC', 'NFC']),
  division: z.enum(['East', 'North', 'South', 'West']),
  wins: z.int(),
  losses: z.int(),
  ties: z.int(),
  winPct: z.number(),
  divisionRecord: nstr,
  conferenceRecord: nstr,
  streak: nstr,
  playoffSeed: nint,
  pointsFor: z.nullable(z.number()),
  pointsAgainst: z.nullable(z.number()),
  clincher: z.nullable(z.object({ code: z.string(), description: z.string() })),
  eliminatedDate: nstr,
})

export const teamFpiSchema = z.object({
  fpi: z.number(),
  fpiRank: z.nullable(z.number()),
  projectedWins: z.nullable(z.number()),
  projectedLosses: z.nullable(z.number()),
  playoffPct: z.nullable(z.number()),
  divisionPct: z.nullable(z.number()),
  byePct: z.nullable(z.number()),
  confChampPct: z.nullable(z.number()),
  titlePct: z.nullable(z.number()),
  lastUpdated: nstr,
})

export const standingsSchema = z.object({
  season: z.int(),
  division: z.array(standingRowSchema),
  conference: z.array(standingRowSchema),
  nfc: z.array(standingRowSchema),
  league: z.array(standingRowSchema),
  fpi: z.nullable(z.record(z.string(), teamFpiSchema)),
  fetchedAt: z.string(),
})

export const leagueGameSchema = z.object({
  id: z.string(),
  week: z.int(),
  seasonType: z.enum(['pre', 'regular', 'post']),
  kickoff: nstr,
  homeAbbr: z.string(),
  awayAbbr: z.string(),
  homeScore: z.nullable(z.number()),
  awayScore: z.nullable(z.number()),
  final: z.boolean(),
})

export const leagueGamesSchema = z.object({
  season: z.int(),
  games: z.array(leagueGameSchema),
  fetchedAt: z.string(),
  source: z.literal('nflverse'),
})

const nnumber = z.nullable(z.number())
export const roofKindSchema = z.enum(['outdoors', 'dome', 'closed', 'open'])
export const oddsHistoryGameSchema = z.object({
  id: z.string(),
  season: z.int(),
  seasonType: z.enum(['regular', 'post']),
  week: z.int(),
  kickoff: nstr,
  opponentAbbr: z.string(),
  opponentName: nstr,
  home: z.boolean(),
  neutral: z.boolean(),
  bengalsScore: nnumber,
  oppScore: nnumber,
  result: z.nullable(z.enum(['W', 'L', 'T'])),
  margin: nnumber,
  spread: nnumber,
  total: nnumber,
  moneyline: nnumber,
  ats: z.nullable(z.enum(['cover', 'miss', 'push'])),
  ou: z.nullable(z.enum(['over', 'under', 'push'])),
  favorite: z.nullable(z.enum(['bengals', 'opponent', 'pick'])),
  roof: z.nullable(roofKindSchema),
  surface: nstr,
  tempF: nnumber,
  windMph: nnumber,
  stadium: nstr,
  stadiumId: nstr,
  qb: nstr,
  oppQb: nstr,
  coach: nstr,
  oppCoach: nstr,
  referee: nstr,
  divisionGame: z.boolean(),
  overtime: z.boolean(),
})
export const oddsHistorySchema = z.object({
  team: z.literal('CIN'),
  seasons: z.object({ from: z.int(), to: z.int() }),
  games: z.array(oddsHistoryGameSchema),
  fetchedAt: z.string(),
  source: z.literal('nflverse'),
  filled: z.optional(z.object({ season: z.int(), scores: z.int(), lines: z.int(), weather: z.int() })),
})

export const scoringPlaySchema = z.object({
  id: z.string(),
  period: z.int(),
  clock: z.string(),
  teamId: z.string(),
  text: z.string(),
  type: z.string(),
  homeScore: z.number(),
  awayScore: z.number(),
})

export const playSchema = z.object({
  id: z.string(),
  period: z.int(),
  clock: z.string(),
  text: z.string(),
  type: z.string(),
  teamId: nstr,
  downDistanceText: nstr,
  scoringPlay: z.boolean(),
  isTurnover: z.boolean(),
  homeScore: z.number(),
  awayScore: z.number(),
  endDown: z.optional(nint),
  endDistance: z.optional(nint),
  endYardsToEndzone: z.optional(nint),
  endPossessionTeamId: z.optional(nstr),
})

export const driveSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  description: z.string(),
  result: nstr,
  startText: nstr,
  endText: nstr,
  isScore: z.boolean(),
  plays: z.array(playSchema),
  current: z.boolean(),
})

export const statLineSchema = z.object({ name: z.string(), label: z.string(), home: z.string(), away: z.string() })

export const playerStatCategorySchema = z.object({
  teamId: z.string(),
  name: z.string(),
  label: z.string(),
  columns: z.array(z.string()),
  rows: z.array(
    z.object({
      name: z.string(),
      shortName: z.string(),
      jersey: nstr,
      position: nstr,
      stats: z.array(z.string()),
    }),
  ),
})

export const leaderSchema = z.object({
  category: z.string(),
  label: z.string(),
  teamId: z.string(),
  name: z.string(),
  shortName: z.string(),
  position: nstr,
  jersey: nstr,
  value: z.string(),
})

export const situationSchema = z.object({
  possessionTeamId: nstr,
  down: nint,
  distance: nint,
  yardLine: nint,
  yardsToEndzone: nint,
  downDistanceText: nstr,
  possessionText: nstr,
  isRedZone: z.boolean(),
  homeTimeouts: nint,
  awayTimeouts: nint,
  lastPlayText: nstr,
})

export const liveGameSchema = z.object({
  gameId: z.string(),
  state: gameStateSchema,
  status: gameStatusSchema,
  statusDetail: z.string(),
  period: z.int(),
  clock: z.string(),
  home: teamRefSchema,
  away: teamRefSchema,
  homeScore: z.number(),
  awayScore: z.number(),
  homeLinescores: z.array(z.number()),
  awayLinescores: z.array(z.number()),
  homeRecord: nstr,
  awayRecord: nstr,
  situation: z.nullable(situationSchema),
  scoringPlays: z.array(scoringPlaySchema),
  drives: z.array(driveSchema),
  teamStats: z.array(statLineSchema),
  playerStats: z.array(playerStatCategorySchema),
  leaders: z.array(leaderSchema),
  winProbabilityHome: z.nullable(z.number()),
  venue: z.nullable(venueSchema),
  broadcasts: z.array(broadcastSchema),
  attendance: z.nullable(z.number()),
  overtime: z.boolean(),
  lastUpdatedUpstream: nstr,
  fetchedAt: z.string(),
  replay: z.optional(
    z.object({ index: z.int(), total: z.int(), speed: z.number(), paused: z.boolean() }),
  ),
})

export const newsItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: nstr,
  url: z.string(),
  source: z.enum(['bengals.com', 'espn']),
  publishedAt: z.string(),
  image: z.optional(z.nullable(z.object({ url: z.string(), width: z.nullable(z.number()), height: z.nullable(z.number()), credit: nstr }))),
})
export const newsListSchema = z.array(newsItemSchema)

export const injuryItemSchema = z.object({
  name: z.string(),
  position: nstr,
  status: z.string(),
  statusCode: nstr,
  detail: nstr,
  date: nstr,
})
export const injuryListSchema = z.array(injuryItemSchema)

export const rosterPlayerSchema = z.object({
  id: z.string(),
  jersey: nstr,
  name: z.string(),
  shortName: z.string(),
  firstName: nstr,
  lastName: nstr,
  position: z.string(),
  positionName: z.string(),
  unit: z.enum(['offense', 'defense', 'special']),
  list: z.enum(['active', 'reserve', 'suspended', 'practice-squad']),
  status: nstr,
  injury: nstr,
  age: nint,
  birthDate: nstr,
  birthPlace: nstr,
  heightIn: nint,
  height: nstr,
  weightLb: nint,
  experience: nint,
  college: nstr,
  depth: z.optional(nint),
})
export const rosterLeaderSchema = z.object({
  category: z.string(),
  label: z.string(),
  value: z.number(),
  display: z.string(),
  detail: nstr,
  playerId: z.string(),
  name: z.string(),
  shortName: z.string(),
  jersey: nstr,
  position: nstr,
  onRoster: z.boolean(),
})
export const rosterSchema = z.object({
  season: z.int(),
  coach: z.nullable(z.object({ name: z.string(), experience: nint })),
  players: z.array(rosterPlayerSchema),
  leaders: z.array(rosterLeaderSchema),
  leadersSeason: nint,
  fetchedAt: z.string(),
  source: z.string(),
})

const bracketTeamSchema = z.object({ id: z.string(), abbr: z.string(), name: z.string(), seed: nint, score: nint, winner: z.boolean() })
export const bracketGameSchema = z.object({
  id: z.string(),
  round: z.enum(['wildcard', 'divisional', 'conference', 'superbowl']),
  conference: z.nullable(z.enum(['AFC', 'NFC'])),
  date: z.string(),
  state: gameStateSchema,
  statusDetail: z.string(),
  home: z.nullable(bracketTeamSchema),
  away: z.nullable(bracketTeamSchema),
})
const bracketSeedSchema = z.object({ seed: z.int(), id: z.string(), abbr: z.string(), name: z.string(), record: z.string() })
export const bracketSchema = z.object({
  season: z.int(),
  seedsPerConference: z.int(),
  games: z.array(bracketGameSchema),
  seeds: z.object({ AFC: z.array(bracketSeedSchema), NFC: z.array(bracketSeedSchema) }),
  fetchedAt: z.string(),
  source: z.string(),
})

const nnum = z.nullable(z.number())
export const oddsLineSchema = z.object({ favoriteTeamId: nstr, spread: nnum, total: nnum })
export const gameOddsSchema = z.object({
  gameId: z.string(),
  provider: z.string(),
  favoriteTeamId: nstr,
  spread: nnum,
  details: z.string(),
  total: nnum,
  open: z.nullable(oddsLineSchema),
  close: z.nullable(oddsLineSchema),
  current: z.nullable(oddsLineSchema),
  bengalsLine: nnum,
  homeMoneyline: nnum,
  awayMoneyline: nnum,
  result: z.object({
    ats: z.nullable(z.enum(['cover', 'loss', 'push'])),
    total: z.nullable(z.enum(['over', 'under', 'push'])),
    finalMargin: nnum,
  }),
  fetchedAt: z.string(),
})
export const oddsResponseSchema = z.object({
  season: z.int(),
  games: z.array(gameOddsSchema),
  ats: z.object({ wins: z.int(), losses: z.int(), pushes: z.int() }),
  totals: z.object({ over: z.int(), under: z.int(), push: z.int() }),
  fetchedAt: z.string(),
})

export const roofTypeSchema = z.enum(['outdoor', 'dome', 'retractable'])
export const venueInfoSchema = z.object({
  name: z.string(),
  city: z.string(),
  state: nstr,
  roof: roofTypeSchema,
  surface: z.nullable(z.enum(['grass', 'turf'])),
  lat: z.number(),
  lon: z.number(),
  timeZone: z.string(),
})
export const kickoffWeatherSchema = z.object({
  source: z.literal('open-meteo'),
  at: z.string(),
  isForecast: z.boolean(),
  tempF: nnum,
  feelsLikeF: nnum,
  precipPct: nnum,
  precipIn: nnum,
  windMph: nnum,
  gustMph: nnum,
  humidityPct: nnum,
  code: nint,
  summary: z.string(),
})
export const predictorSchema = z.object({
  source: z.literal('espn-fpi'),
  homeWinPct: z.number(),
  awayWinPct: z.number(),
  matchupQuality: nnum,
})
export const pregameInfoSchema = z.object({
  eventId: z.string(),
  kickoff: nstr,
  venue: z.nullable(venueInfoSchema),
  weather: z.nullable(kickoffWeatherSchema),
  weatherNote: nstr,
  predictor: z.nullable(predictorSchema),
  fetchedAt: z.string(),
})

export const pushPrefsSchema = z.object({
  pregame: z.boolean(),
  scores: z.boolean(),
  // Optional: older app versions send only pregame/scores/final.
  halftime: z.optional(z.boolean()),
  close: z.optional(z.boolean()),
  final: z.boolean(),
})
export const pushConfigSchema = z.object({
  enabled: z.boolean(),
  publicKey: nstr,
  native: z.optional(z.boolean()),
})
/** `{ ok: true }` answer of the push POST routes. */
export const pushOkSchema = z.object({ ok: z.literal(true) })

// Compile-time check that each schema's inferred output matches the hand-written type
// (both directions), so types.ts and schemas.ts cannot drift silently.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Assert<X extends true> = X
export type _SchemaChecks = [
  Assert<Same<z.infer<typeof gameSchema>, T.Game>>,
  Assert<Same<z.infer<typeof scheduleSchema>, T.Schedule>>,
  Assert<Same<z.infer<typeof seasonInfoSchema>, T.SeasonInfo>>,
  Assert<Same<z.infer<typeof standingsSchema>, T.Standings>>,
  Assert<Same<z.infer<typeof teamFpiSchema>, T.TeamFpi>>,
  Assert<Same<z.infer<typeof leagueGamesSchema>, T.LeagueGames>>,
  Assert<Same<z.infer<typeof oddsHistoryGameSchema>, T.OddsHistoryGame>>,
  Assert<Same<z.infer<typeof oddsHistorySchema>, T.OddsHistory>>,
  Assert<Same<z.infer<typeof liveGameSchema>, T.LiveGame>>,
  Assert<Same<z.infer<typeof newsItemSchema>, T.NewsItem>>,
  Assert<Same<z.infer<typeof injuryItemSchema>, T.InjuryItem>>,
  Assert<Same<z.infer<typeof rosterPlayerSchema>, T.RosterPlayer>>,
  Assert<Same<z.infer<typeof rosterLeaderSchema>, T.RosterLeader>>,
  Assert<Same<z.infer<typeof rosterSchema>, T.Roster>>,
  Assert<Same<z.infer<typeof bracketSchema>, T.Bracket>>,
  Assert<Same<z.infer<typeof gameOddsSchema>, T.GameOdds>>,
  Assert<Same<z.infer<typeof oddsResponseSchema>, T.OddsResponse>>,
  Assert<Same<z.infer<typeof venueInfoSchema>, T.VenueInfo>>,
  Assert<Same<z.infer<typeof kickoffWeatherSchema>, T.KickoffWeather>>,
  Assert<Same<z.infer<typeof predictorSchema>, T.Predictor>>,
  Assert<Same<z.infer<typeof pregameInfoSchema>, T.PregameInfo>>,
  Assert<Same<z.infer<typeof pushPrefsSchema>, T.PushPrefs>>,
  Assert<Same<z.infer<typeof pushConfigSchema>, T.PushConfig>>,
]
