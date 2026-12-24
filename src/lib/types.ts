// Domain types shared by the Worker (producer) and the app (consumer).
// The UI never sees an upstream (ESPN / nflverse) field name: adapters map into these.

export type SeasonType = 'pre' | 'reg' | 'post'
export type GameState = 'pre' | 'in' | 'post'
export type GameStatus =
  | 'scheduled'
  | 'in_progress'
  | 'halftime'
  | 'end_period'
  | 'delayed'
  | 'final'
  | 'postponed'
  | 'canceled'
  | 'suspended'
  | 'unknown'

export type Conference = 'AFC' | 'NFC'
export type Division = 'East' | 'North' | 'South' | 'West'

export interface TeamRef {
  id: string // ESPN team id, stable across sources via our team table
  abbr: string
  name: string // "Bengals"
  location: string // "Cincinnati"
  displayName: string // "Cincinnati Bengals"
}

export interface Venue {
  name: string
  city?: string
  state?: string
  country?: string
  indoor?: boolean
}

export interface Broadcast {
  network: string // "CBS", "Fox", "NBC", "ESPN", "ABC", "NFL Net", "Prime Video", "Netflix", "Peacock"
  kind: 'tv' | 'streaming' | 'radio' | 'unknown'
}

export interface Game {
  id: string // ESPN event id
  season: number
  seasonType: SeasonType
  week: number
  weekLabel: string // "Week 14", "Wild Card", "Preseason Week 2"
  date: string // ISO 8601 UTC
  timeValid: boolean // false => kickoff time not confirmed (date portion still usable)
  state: GameState
  status: GameStatus
  statusDetail: string // "Final", "Final/OT", "Postponed", "1:00 PM EST" (informational only)
  home: TeamRef
  away: TeamRef
  homeScore: number | null
  awayScore: number | null
  venue: Venue | null
  neutralSite: boolean
  broadcasts: Broadcast[]
  // Bengals-centric conveniences
  isHome: boolean
  opponent: TeamRef
  result: 'W' | 'L' | 'T' | null
  overtime: boolean
}

export interface RecordSummary {
  wins: number
  losses: number
  ties: number
  summary: string // "9-4"
  streak: string | null // "W2"
  playoffSeed: number | null
  divisionRecord: string | null
  standingSummary: string | null // "1st in AFC North"
}

export interface Schedule {
  season: number
  byeWeek: number | null
  record: RecordSummary | null
  games: Game[]
  source: 'espn' | 'nflverse' | 'fixture'
  fetchedAt: string
}

export interface SeasonPhaseWindow {
  type: SeasonType | 'off'
  start: string
  end: string
}

export interface SeasonInfo {
  year: number
  currentType: SeasonType | 'off'
  currentWeek: number | null
  phases: SeasonPhaseWindow[]
  fetchedAt: string
}

export interface StandingRow {
  team: TeamRef
  conference: Conference
  division: Division
  wins: number
  losses: number
  ties: number
  winPct: number
  divisionRecord: string | null
  conferenceRecord: string | null
  streak: string | null
  playoffSeed: number | null
  pointsFor: number | null
  pointsAgainst: number | null
  clincher: { code: string; description: string } | null
  /** ESPN `eliminatedDate` (YYYY-MM-DD) once a team is out of playoff contention, else null. */
  eliminatedDate: string | null
}

/** ESPN Football Power Index for one team (credit "ESPN FPI"). Percentages are 0-100. */
export interface TeamFpi {
  fpi: number
  fpiRank: number | null
  projectedWins: number | null
  projectedLosses: number | null
  /** Make the playoffs. */
  playoffPct: number | null
  /** Win the division. */
  divisionPct: number | null
  /** First-round bye. ESPN publishes no such field, so this is always null for now. */
  byePct: number | null
  /** Reach the conference championship game (ESPN `probmakeconfchamp`). */
  confChampPct: number | null
  /** Win the Super Bowl (ESPN `probwintitle`). */
  titlePct: number | null
  /** When ESPN last ran FPI (ISO), if given. */
  lastUpdated: string | null
}

export interface Standings {
  season: number
  division: StandingRow[] // the default team's division (AFC North) in rank order; other teams: src/lib/myStandings.ts
  conference: StandingRow[] // AFC in seed/rank order
  /** NFC in seed/rank order; [] when the NFC request failed. */
  nfc: StandingRow[]
  /** All rows (AFC then NFC), each with its conference and division. */
  league: StandingRow[]
  /** ESPN FPI keyed by ESPN team id; null when FPI is unavailable. */
  fpi: Record<string, TeamFpi> | null
  fetchedAt: string
}

export type LeagueSeasonType = 'pre' | 'regular' | 'post'

/** One NFL game from nflverse games.csv, with ESPN team abbreviations. */
export interface LeagueGame {
  /** ESPN event id when nflverse lists one, else the nflverse game_id. */
  id: string
  /** Regular season 1-18; postseason 1-4 (WC, DIV, CON, SB). */
  week: number
  seasonType: LeagueSeasonType
  /** UTC ISO kickoff (gameday + gametime as America/New_York); null when no date is set. */
  kickoff: string | null
  homeAbbr: string
  awayAbbr: string
  homeScore: number | null
  awayScore: number | null
  final: boolean
}

export interface LeagueGames {
  season: number
  games: LeagueGame[]
  fetchedAt: string
  source: 'nflverse'
}

/** nflverse `roof`: retractable roofs are 'closed' or 'open' for that game. */
export type RoofKind = 'outdoors' | 'dome' | 'closed' | 'open'

/**
 * One Bengals game with its closing betting line (nflverse games.csv; information only).
 * Lines are from the Bengals' side: `spread` is negative when the Bengals were favored.
 */
export interface OddsHistoryGame {
  /** ESPN event id when nflverse lists one, else the nflverse game_id. */
  id: string
  season: number
  seasonType: 'regular' | 'post'
  /** Regular season 1-18; postseason 1-4 (WC, DIV, CON, SB). */
  week: number
  /** UTC ISO kickoff (gameday + gametime as America/New_York); null when no time is set. */
  kickoff: string | null
  /** ESPN abbreviation (LA→LAR, WAS→WSH); historical OAK/SD/STL kept as-is. */
  opponentAbbr: string
  /** Team nickname from src/lib/teams.ts (current franchise name), null when unknown. */
  opponentName: string | null
  home: boolean
  neutral: boolean
  bengalsScore: number | null
  oppScore: number | null
  result: 'W' | 'L' | 'T' | null
  /** Bengals minus opponent. */
  margin: number | null
  /** Bengals' closing spread: negative = Bengals favored, 0 = pick'em. */
  spread: number | null
  /** Closing total (over/under). */
  total: number | null
  /** Bengals' closing moneyline (American odds). */
  moneyline: number | null
  /** margin + spread > 0 cover, = 0 push, < 0 miss. */
  ats: 'cover' | 'miss' | 'push' | null
  ou: 'over' | 'under' | 'push' | null
  favorite: 'bengals' | 'opponent' | 'pick' | null
  roof: RoofKind | null
  /** nflverse surface as-is, lowercase (e.g. 'grass', 'fieldturf', 'a_turf'). */
  surface: string | null
  tempF: number | null
  windMph: number | null
  stadium: string | null
  stadiumId: string | null
  /** Bengals starting QB. */
  qb: string | null
  oppQb: string | null
  /** Bengals head coach. */
  coach: string | null
  oppCoach: string | null
  referee: string | null
  divisionGame: boolean
  overtime: boolean
}

/** GET /api/odds-history: every regular-season and playoff game of the team since 1999 with closing lines. */
export interface OddsHistory {
  /** The team's abbreviation ("CIN"). */
  team: string
  seasons: { from: number; to: number }
  /** Chronological. Finals, plus the current season's games not yet played (scores null). */
  games: OddsHistoryGame[]
  fetchedAt: string
  source: 'nflverse'
  /** Current-season gaps filled from ESPN (scores, lines) and Open-Meteo (kickoff weather): counts of games touched. */
  filled?: { season: number; scores: number; lines: number; weather: number }
}

export interface ScoringPlay {
  id: string
  period: number
  clock: string
  teamId: string
  text: string
  type: string // "TD", "FG", "SF", "2PT" etc.
  homeScore: number
  awayScore: number
}

export interface Play {
  id: string
  period: number
  clock: string
  text: string
  type: string
  teamId: string | null
  downDistanceText: string | null
  scoringPlay: boolean
  isTurnover: boolean
  homeScore: number
  awayScore: number
  /** State after the snap (ESPN play.end). Optional: absent on older fixtures. Down is 1-4 or null. */
  endDown?: number | null
  endDistance?: number | null
  endYardsToEndzone?: number | null
  endPossessionTeamId?: string | null
}

/** Present only on a REPLAY response (/api/live/:id?replayStart=...): a finished game time-shifted play by play. */
export interface ReplayInfo {
  /** Plays shown so far (0..total). */
  index: number
  total: number
  /** Seconds per play. */
  speed: number
  paused: boolean
}

export interface Drive {
  id: string
  teamId: string
  description: string // "7 plays, 27 yards, 4:39"
  result: string | null // "TD", "FG", "Punt"
  startText: string | null
  endText: string | null
  isScore: boolean
  plays: Play[]
  current: boolean
}

export interface StatLine {
  name: string
  label: string
  home: string
  away: string
}

export interface PlayerStatCategory {
  teamId: string
  name: string // passing, rushing, receiving, defensive, ...
  label: string
  columns: string[]
  rows: { name: string; shortName: string; jersey: string | null; position: string | null; stats: string[] }[]
}

export interface Leader {
  category: string
  label: string
  teamId: string
  name: string
  shortName: string
  position: string | null
  jersey: string | null
  value: string
}

export interface Situation {
  possessionTeamId: string | null
  down: number | null
  distance: number | null
  yardLine: number | null // 0..100 absolute, 0 = home goal line? (ESPN convention: yards from away end zone); we expose yardsToEndzone too
  yardsToEndzone: number | null
  downDistanceText: string | null
  possessionText: string | null
  isRedZone: boolean
  homeTimeouts: number | null
  awayTimeouts: number | null
  lastPlayText: string | null
}

export interface LiveGame {
  gameId: string
  state: GameState
  status: GameStatus
  statusDetail: string
  period: number
  clock: string
  home: TeamRef
  away: TeamRef
  homeScore: number
  awayScore: number
  homeLinescores: number[]
  awayLinescores: number[]
  homeRecord: string | null
  awayRecord: string | null
  situation: Situation | null
  scoringPlays: ScoringPlay[]
  drives: Drive[] // most recent first
  teamStats: StatLine[]
  playerStats: PlayerStatCategory[]
  leaders: Leader[]
  winProbabilityHome: number | null
  venue: Venue | null
  broadcasts: Broadcast[]
  attendance: number | null
  overtime: boolean
  lastUpdatedUpstream: string | null
  fetchedAt: string
  /** Set only when this is a replay of a finished game (not real-time data). */
  replay?: ReplayInfo
}

export interface NewsItem {
  id: string
  title: string
  summary: string | null
  url: string
  /** 'espn' or a club site's domain (src/lib/clubSites.ts). */
  source: string
  publishedAt: string
  /** Feed-provided thumbnail, hotlinked from the publisher (never proxied or stored). Optional for older fixtures. */
  image?: NewsImage | null
}

export interface NewsImage {
  url: string
  width: number | null
  height: number | null
  credit: string | null
}

export interface InjuryItem {
  name: string
  position: string | null
  status: string // "Questionable", "Out", "Doubtful", "Injured Reserve"
  statusCode: string | null // "Q", "O", "D", "IR"
  detail: string | null // body part / type only (no editorial comments)
  date: string | null
}

/** Which side of the ball a player belongs to. */
export type RosterUnit = 'offense' | 'defense' | 'special'
/** Which ESPN roster list the player is on: the active roster, injured reserve / out, suspended, or the practice squad. */
export type RosterList = 'active' | 'reserve' | 'suspended' | 'practice-squad'

/** One Bengals player (ESPN team roster). No photos: the UI draws a jersey-number tile instead. */
export interface RosterPlayer {
  id: string
  /** Jersey number as text ("9", "00"); null when ESPN lists none (some practice-squad players). */
  jersey: string | null
  name: string
  shortName: string
  firstName: string | null
  lastName: string | null
  /** ESPN position abbreviation ("QB", "OT", "DE"); ESPN's "PK" is shown as "K". */
  position: string
  /** "Quarterback", "Offensive Tackle". */
  positionName: string
  unit: RosterUnit
  list: RosterList
  /** ESPN player status ("Active", "Day-To-Day", "Practice Squad"); null if absent. */
  status: string | null
  /** Latest injury designation ("Questionable", "Out", "Injured Reserve"); null when healthy. */
  injury: string | null
  age: number | null
  /** YYYY-MM-DD (date only on purpose: fixture date shifting never touches it). */
  birthDate: string | null
  /** "Grandview, TX" */
  birthPlace: string | null
  /** Inches. */
  heightIn: number | null
  /** "6' 3\"" */
  height: string | null
  /** Pounds. */
  weightLb: number | null
  /** ESPN experience in years (as ESPN counts it); 0 = rookie. */
  experience: number | null
  /** Depth-chart order (rank × 100 + slot; lower = higher on the chart). Null/absent when not on ESPN's depth chart. */
  depth?: number | null
  college: string | null
}

/** A team statistical leader for the season (ESPN core team leaders). */
export interface RosterLeader {
  /** ESPN category key: passingYards, rushingYards, receivingYards, totalTackles, sacks, interceptions. */
  category: string
  /** "Passing yards" */
  label: string
  value: number
  /** "3,759" */
  display: string
  /** Fuller line when ESPN has one ("337/476, 3759 YDS, 30 TD, 7 INT"); null otherwise. */
  detail: string | null
  playerId: string
  name: string
  shortName: string
  jersey: string | null
  position: string | null
  /** False when the leader is no longer on the roster (released or traded). */
  onRoster: boolean
}

export interface Roster {
  season: number
  /** Head coach, e.g. { name: "Zac Taylor", experience: 7 }. */
  coach: { name: string; experience: number | null } | null
  players: RosterPlayer[]
  /** Regular-season leaders; [] when ESPN has none yet (e.g. before Week 1) or the call failed. */
  leaders: RosterLeader[]
  /** Season the leaders are from (can be the previous season before Week 1); null without leaders. */
  leadersSeason: number | null
  fetchedAt: string
  source: string
}

/** One betting line snapshot (opening, closing or current). Shown as information only. */
export interface OddsLine {
  /** Team favored by the spread; null for a pick'em or when unknown. */
  favoriteTeamId: string | null
  /** Favorite's margin (always >= 0; 0 = pick'em). */
  spread: number | null
  /** Over/under points total. */
  total: number | null
}

export type AtsResult = 'cover' | 'loss' | 'push'
export type TotalResult = 'over' | 'under' | 'push'

export interface GameOddsResult {
  /** Bengals against the spread (closing line, or current if ESPN has no close). Final games only. */
  ats: AtsResult | null
  total: TotalResult | null
  /** Bengals points minus opponent points. */
  finalMargin: number | null
}

/** Betting line for one Bengals game (ESPN core odds, provider DraftKings). Information only. */
export interface GameOdds {
  gameId: string
  provider: string
  /** Headline line (close, else current, else open). */
  favoriteTeamId: string | null
  spread: number | null
  details: string // "CIN -3.5", "PK"
  total: number | null
  open: OddsLine | null
  close: OddsLine | null
  current: OddsLine | null
  /** Headline spread from the Bengals' side: -3.5 when favored by 3.5, +1.5 as a 1.5-point underdog. */
  bengalsLine: number | null
  homeMoneyline: number | null
  awayMoneyline: number | null
  result: GameOddsResult
  fetchedAt: string
}

export interface OddsResponse {
  season: number
  games: GameOdds[]
  /** Bengals against the spread: final regular-season and playoff games with a line. */
  ats: { wins: number; losses: number; pushes: number }
  totals: { over: number; under: number; push: number }
  fetchedAt: string
}

export interface ApiError {
  error: string
  status?: number
}

// ---------------------------------------------------------------- pre-game (venue, weather, predictor)

export type RoofType = 'outdoor' | 'dome' | 'retractable'

/** Curated stadium facts (worker/data/stadiums.ts), not ESPN's venue object. */
export interface VenueInfo {
  name: string
  city: string
  state: string | null
  roof: RoofType
  surface: 'grass' | 'turf' | null
  lat: number
  lon: number
  timeZone: string
}

/** Open-Meteo conditions for the hour containing kickoff. */
export interface KickoffWeather {
  source: 'open-meteo'
  /** ISO hour the values are for (the forecast/archive hour containing kickoff). */
  at: string
  isForecast: boolean
  tempF: number | null
  feelsLikeF: number | null
  /** Probability 0-100 (forecast only; null for archive). */
  precipPct: number | null
  /** Amount for that hour, inches. */
  precipIn: number | null
  windMph: number | null
  gustMph: number | null
  humidityPct: number | null
  /** WMO weather code. */
  code: number | null
  /** "Light rain", "Clear", "Overcast" from the WMO code table. */
  summary: string
}

/** ESPN FPI matchup predictor (the pre-game number, kept for finals too). Percentages 0-100. */
export interface Predictor {
  source: 'espn-fpi'
  homeWinPct: number
  awayWinPct: number
  matchupQuality: number | null
}

export interface PregameInfo {
  eventId: string
  kickoff: string | null
  venue: VenueInfo | null
  /** null for domes/closed roofs, neutral-site games without a known venue, kickoffs more than 15 days away, or when Open-Meteo fails. */
  weather: KickoffWeather | null
  /** e.g. "Indoors at Lucas Oil Stadium", "Forecast opens about two weeks before kickoff", "Weather unavailable". */
  weatherNote: string | null
  predictor: Predictor | null
  fetchedAt: string
}

/** Which game alerts a push subscription wants (Web Push, worker/push/). */
export interface PushPrefs {
  /** 30 minutes before kickoff. */
  pregame: boolean
  /** Kickoff and every scoring play (one notification per change, replacing the previous one). */
  scores: boolean
  /**
   * Halftime score. Optional, like `close`: app versions before these alerts send only the three
   * other prefs, and the server treats a missing pref as on.
   */
  halftime?: boolean
  /** Close game: 2:00 or less left in the 4th or overtime, within 8 points. Optional (see `halftime`). */
  close?: boolean
  /** Final score. */
  final: boolean
}

/** `GET /api/push/config`: whether the server can send alerts, and its VAPID public key. */
export interface PushConfig {
  /** Web Push (VAPID) alerts are available. */
  enabled: boolean
  publicKey: string | null
  /**
   * Native (Android app, FCM) alerts are available: `/api/push/native/*` accept tokens. Always sent
   * by current servers; optional so older answers (without it) still parse.
   */
  native?: boolean
}

/** Playoff round. Pro Bowl games in ESPN's postseason weeks are left out. */
export type BracketRound = 'wildcard' | 'divisional' | 'conference' | 'superbowl'

export interface BracketTeam {
  id: string
  abbr: string
  name: string
  /** Playoff seed in its conference (from that season's standings); null if unknown. */
  seed: number | null
  score: number | null
  winner: boolean
}

export interface BracketGame {
  id: string
  round: BracketRound
  /** Null for the Super Bowl (and for a not-yet-set game whose conference ESPN doesn't name). */
  conference: Conference | null
  date: string
  state: GameState
  /** "Final", "Final/OT", "Q3 8:42", "Sat, January 9th at 4:30 PM EST" */
  statusDetail: string
  /** Null = not decided yet (ESPN "TBD"). */
  home: BracketTeam | null
  away: BracketTeam | null
}

export interface BracketSeed {
  seed: number
  id: string
  abbr: string
  name: string
  record: string
}

export interface Bracket {
  season: number
  /** Playoff teams per conference: 7 since the 2020 season, 6 before. */
  seedsPerConference: number
  games: BracketGame[]
  /** That season's seeds (final once the regular season is over). */
  seeds: { AFC: BracketSeed[]; NFC: BracketSeed[] }
  fetchedAt: string
  source: string
}
