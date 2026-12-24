// Input and output types for the "road to the playoffs" engine.
// The engine has its own input shape on purpose: callers adapt API data to it.

export type EngineConference = 'AFC' | 'NFC'
export type EngineDivision = 'East' | 'North' | 'South' | 'West'

export interface EngineTeam {
  id: string
  abbr: string
  conference: EngineConference
  division: EngineDivision
  /** Optional nickname ("Steelers") used in condition text; falls back to abbr. */
  name?: string
}

/** Regular-season games only. A game counts as played only when `final` is true and both scores are numbers. */
export interface EngineGame {
  id: string
  week: number
  homeId: string
  awayId: string
  homeScore: number | null
  awayScore: number | null
  final: boolean
}

export interface EngineInput {
  season: number
  teams: EngineTeam[]
  games: EngineGame[]
  /** The followed team (ESPN id, e.g. '4' for the Bengals). */
  focusTeamId: string
  /** The week whose unplayed games are analysed in `thisWeek`. */
  currentWeek: number
  /** Wild cards per conference (NFL: 3). Only for tests / other formats. */
  wildCards?: number
}

export type Prize = 'playoffs' | 'division' | 'bye'
export type PrizeStatus = 'clinched' | 'alive' | 'eliminated'
export type RoadStatus = 'clinched-bye' | 'clinched-division' | 'clinched-playoffs' | 'alive' | 'eliminated'

export type Need = 'homeWin' | 'awayWin' | 'tie' | 'homeWinOrTie' | 'awayWinOrTie'

export interface Condition {
  gameId: string
  needs: Need
  /** e.g. "Steelers lose or tie vs Ravens", "Bengals win vs Panthers" */
  text: string
}

export interface Scenario {
  outcome: Prize
  /** All conditions must hold (AND). Separate scenarios are alternatives (OR). */
  conditions: Condition[]
  /**
   * true: the clinch is proven with wins alone or with implemented tiebreakers.
   * false: the clinch also needs one or more ties in wins to break the focus team's way under
   * tiebreakers this engine cannot settle yet (strength of victory etc.).
   */
  certain: boolean
}

export interface RootFor {
  gameId: string
  prefer: 'home' | 'away' | 'tie-ok'
  /** A tie would help as much as the preferred result. */
  tieAlsoHelps: boolean
  reason: string
}

export interface RemainingGame {
  gameId: string
  week: number
  opponentId: string
  home: boolean
}

export interface MagicNumbers {
  playoffs: number | null
  division: number | null
  bye: number | null
}

export interface RoadToPlayoffs {
  season: number
  focusTeamId: string
  week: number
  record: { wins: number; losses: number; ties: number }
  status: RoadStatus
  playoffStatus: PrizeStatus
  divisionStatus: PrizeStatus
  byeStatus: PrizeStatus
  /** Focus-team wins plus losses by `magicRival` needed to clinch. null when clinched or impossible. */
  magic: MagicNumbers
  /** The team each magic number is counted against. */
  magicRival: { playoffs: string | null; division: string | null; bye: string | null }
  /** Exact (enumerated) for a two-team division race; otherwise the tiebreaker-free "cannot be caught" bound. */
  magicExact: { playoffs: boolean; division: boolean; bye: boolean }
  thisWeek: {
    canClinchPlayoffs: boolean
    canClinchDivision: boolean
    canClinchBye: boolean
    canBeEliminated: boolean
    scenarios: Scenario[]
    /** Game ids that were enumerated this week. */
    gamesConsidered: string[]
  }
  rootFor: RootFor[]
  remaining: RemainingGame[]
  /**
   * A playoff spot on the focus team's own wins (every other result left open), from the same
   * strict clinch test. Filled in only while the playoff race is 'alive'.
   */
  ownWins: {
    /**
     * Fewest further wins that clinch a spot whichever remaining games they come from (equals the
     * games left for "win out"). null when even winning out is not proven to be enough.
     */
    playoffs: number | null
    /** Winning out is not proven enough, but would be if ties in wins broke their way (lenient test). */
    winOutNeedsTiebreakers: boolean
  }
  /**
   * The same count for each prize: fewest further wins that clinch it whichever remaining games they
   * come from. null when winning out is not proven enough. Unlike the magic number it knows a win over
   * the rival is also a rival loss.
   */
  winsToClinch: Record<Prize, number | null>
  /** Seed if the season ended today (implemented tiebreakers), null if outside the top 7. */
  seedIfEndedToday: number | null
  notes: string[]
}

export interface SeedRow {
  teamId: string
  /** 1-7 for playoff teams, 8+ for the rest of the conference order. */
  rank: number
  divisionWinner: boolean
  /** The order around this team came down to a tiebreak step this engine does not implement. */
  unresolvedTie: boolean
}
