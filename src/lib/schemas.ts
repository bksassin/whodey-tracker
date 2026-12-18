// Zod schemas for the NORMALIZED domain types in ./types.
// The Worker validates every response against these before returning, so the
// client contract is enforced at the seam. Upstream (ESPN/nflverse/RSS) shapes are
// NOT modelled here: adapters read upstream JSON defensively and produce these.
import { z } from 'zod'
import type * as T from './types'

const nint = z.number().int().nullable()
const nstr = z.string().nullable()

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
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  indoor: z.boolean().optional(),
})

export const broadcastSchema = z.object({
  network: z.string(),
  kind: z.enum(['tv', 'streaming', 'radio', 'unknown']),
})

export const gameSchema = z.object({
  id: z.string(),
  season: z.number().int(),
  seasonType: seasonTypeSchema,
  week: z.number().int(),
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
  venue: venueSchema.nullable(),
  neutralSite: z.boolean(),
  broadcasts: z.array(broadcastSchema),
  isHome: z.boolean(),
  opponent: teamRefSchema,
  result: z.enum(['W', 'L', 'T']).nullable(),
  overtime: z.boolean(),
})

export const recordSummarySchema = z.object({
  wins: z.number().int(),
  losses: z.number().int(),
  ties: z.number().int(),
  summary: z.string(),
  streak: nstr,
  playoffSeed: nint,
  divisionRecord: nstr,
  standingSummary: nstr,
})

export const scheduleSchema = z.object({
  season: z.number().int(),
  byeWeek: nint,
  record: recordSummarySchema.nullable(),
  games: z.array(gameSchema),
  source: z.enum(['espn', 'nflverse', 'fixture']),
  fetchedAt: z.string(),
})

export const seasonInfoSchema = z.object({
  year: z.number().int(),
  currentType: z.enum(['pre', 'reg', 'post', 'off']),
  currentWeek: nint,
  phases: z.array(z.object({ type: z.enum(['pre', 'reg', 'post', 'off']), start: z.string(), end: z.string() })),
  fetchedAt: z.string(),
})

export const standingRowSchema = z.object({
  team: teamRefSchema,
  conference: z.enum(['AFC', 'NFC']),
  division: z.enum(['East', 'North', 'South', 'West']),
  wins: z.number().int(),
  losses: z.number().int(),
  ties: z.number().int(),
  winPct: z.number(),
  divisionRecord: nstr,
  conferenceRecord: nstr,
  streak: nstr,
  playoffSeed: nint,
  pointsFor: z.number().nullable(),
  pointsAgainst: z.number().nullable(),
  clincher: z.object({ code: z.string(), description: z.string() }).nullable(),
})

export const standingsSchema = z.object({
  season: z.number().int(),
  division: z.array(standingRowSchema),
  conference: z.array(standingRowSchema),
  fetchedAt: z.string(),
})

export const scoringPlaySchema = z.object({
  id: z.string(),
  period: z.number().int(),
  clock: z.string(),
  teamId: z.string(),
  text: z.string(),
  type: z.string(),
  homeScore: z.number(),
  awayScore: z.number(),
})

export const playSchema = z.object({
  id: z.string(),
  period: z.number().int(),
  clock: z.string(),
  text: z.string(),
  type: z.string(),
  teamId: nstr,
  downDistanceText: nstr,
  scoringPlay: z.boolean(),
  isTurnover: z.boolean(),
  homeScore: z.number(),
  awayScore: z.number(),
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
  period: z.number().int(),
  clock: z.string(),
  home: teamRefSchema,
  away: teamRefSchema,
  homeScore: z.number(),
  awayScore: z.number(),
  homeLinescores: z.array(z.number()),
  awayLinescores: z.array(z.number()),
  homeRecord: nstr,
  awayRecord: nstr,
  situation: situationSchema.nullable(),
  scoringPlays: z.array(scoringPlaySchema),
  drives: z.array(driveSchema),
  teamStats: z.array(statLineSchema),
  playerStats: z.array(playerStatCategorySchema),
  leaders: z.array(leaderSchema),
  winProbabilityHome: z.number().nullable(),
  venue: venueSchema.nullable(),
  broadcasts: z.array(broadcastSchema),
  attendance: z.number().nullable(),
  overtime: z.boolean(),
  lastUpdatedUpstream: nstr,
  fetchedAt: z.string(),
})

export const newsItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: nstr,
  url: z.string(),
  source: z.enum(['bengals.com', 'espn']),
  publishedAt: z.string(),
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

// Compile-time check that each schema's inferred output matches the hand-written type
// (both directions), so types.ts and schemas.ts cannot drift silently.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Assert<X extends true> = X
export type _SchemaChecks = [
  Assert<Same<z.infer<typeof gameSchema>, T.Game>>,
  Assert<Same<z.infer<typeof scheduleSchema>, T.Schedule>>,
  Assert<Same<z.infer<typeof seasonInfoSchema>, T.SeasonInfo>>,
  Assert<Same<z.infer<typeof standingsSchema>, T.Standings>>,
  Assert<Same<z.infer<typeof liveGameSchema>, T.LiveGame>>,
  Assert<Same<z.infer<typeof newsItemSchema>, T.NewsItem>>,
  Assert<Same<z.infer<typeof injuryItemSchema>, T.InjuryItem>>,
]
