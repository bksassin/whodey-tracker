import { roadToPlayoffs, type EngineDivision, type EngineGame, type EngineInput, type EngineTeam, type RoadToPlayoffs } from '@/lib/playoffs'
import { teamByAbbr } from '@/lib/teams'
import type { LeagueGame, LeagueGames, SeasonInfo, Standings } from '@/lib/types'
import { useLeagueGames, useSeason, useStandings } from './queries'
import { useMyTeamId } from './useMyTeam'

const DIVISIONS: readonly EngineDivision[] = ['East', 'North', 'South', 'West']

/** "AFC North" / "North" -> 'North'; null for anything else. */
export function engineDivision(raw: string): EngineDivision | null {
  const last = raw.trim().split(/\s+/).pop() ?? ''
  const d = DIVISIONS.find((x) => x.toLowerCase() === last.toLowerCase())
  return d ?? null
}

/**
 * Adapts API data to the playoff engine's input (pure, tested).
 * Teams come from the league standings rows; games are the regular-season games of /api/league-games.
 * `currentWeek`: the season's current week when it is the regular season, else the smallest week with an unplayed game.
 * `focusTeamId`: the followed team (the engine's "us").
 */
export function buildEngineInput(
  standings: Pick<Standings, 'season' | 'league'>,
  league: Pick<LeagueGames, 'games'>,
  season: Pick<SeasonInfo, 'currentType' | 'currentWeek'> | null | undefined,
  focusTeamId: string,
): EngineInput {
  const teams: EngineTeam[] = []
  const idByAbbr = new Map<string, string>()
  for (const r of standings.league) {
    const division = engineDivision(r.division)
    if (!division || (r.conference !== 'AFC' && r.conference !== 'NFC')) continue
    teams.push({ id: r.team.id, abbr: r.team.abbr, name: r.team.name, conference: r.conference, division })
    idByAbbr.set(r.team.abbr.toUpperCase(), r.team.id)
  }
  const idOf = (abbr: string) => idByAbbr.get(abbr.toUpperCase()) ?? teamByAbbr(abbr)?.id
  const games: EngineGame[] = []
  for (const g of league.games) {
    if (g.seasonType !== 'regular') continue
    const homeId = idOf(g.homeAbbr)
    const awayId = idOf(g.awayAbbr)
    if (!homeId || !awayId) continue
    games.push({ id: g.id, week: g.week, homeId, awayId, homeScore: g.homeScore, awayScore: g.awayScore, final: g.final })
  }
  const firstOpen = games.filter((g) => !g.final).reduce((m, g) => Math.min(m, g.week), Infinity)
  const lastWeek = games.reduce((m, g) => Math.max(m, g.week), 1)
  const currentWeek =
    season?.currentType === 'reg' && season.currentWeek ? season.currentWeek : Number.isFinite(firstOpen) ? firstOpen : lastWeek
  return { season: standings.season, teams, games, focusTeamId, currentWeek }
}

/**
 * The league's own word (ESPN's clincher letter) wins when it is ahead of the engine: the engine is
 * conservative, so it can call a team alive a week or two after the NFL has ruled it out or in.
 */
export function withOfficialStatus(road: RoadToPlayoffs, code: string | null | undefined): RoadToPlayoffs {
  if (code === 'e') {
    if (road.status === 'eliminated') return road
    return {
      ...road,
      status: 'eliminated',
      playoffStatus: 'eliminated',
      divisionStatus: 'eliminated',
      byeStatus: 'eliminated',
      magic: { playoffs: null, division: null, bye: null },
      thisWeek: { ...road.thisWeek, canClinchPlayoffs: false, canClinchDivision: false, canClinchBye: false, canBeEliminated: false, scenarios: [] },
      rootFor: [],
    }
  }
  const bye = code === '*' || road.byeStatus === 'clinched'
  const division = bye || code === 'z' || road.divisionStatus === 'clinched'
  const playoffs = division || code === 'x' || code === 'y' || road.playoffStatus === 'clinched'
  if (!playoffs) return road
  const done = { bye, division, playoffs }
  return {
    ...road,
    status: bye ? 'clinched-bye' : division ? 'clinched-division' : 'clinched-playoffs',
    playoffStatus: 'clinched',
    divisionStatus: division ? 'clinched' : road.divisionStatus,
    byeStatus: bye ? 'clinched' : road.byeStatus,
    magic: { playoffs: null, division: division ? null : road.magic.division, bye: bye ? null : road.magic.bye },
    thisWeek: {
      ...road.thisWeek,
      canClinchPlayoffs: false,
      canClinchDivision: !division && road.thisWeek.canClinchDivision,
      canClinchBye: !bye && road.thisWeek.canClinchBye,
      canBeEliminated: false,
      scenarios: road.thisWeek.scenarios.filter((s) => !done[s.outcome]),
    },
  }
}

// The engine takes ~0.2 s, so it runs once per distinct data set and is shared by every caller (Home + Standings).
let cache: { s: unknown; g: unknown; w: number | null | undefined; t: string; r: RoadToPlayoffs | null } | null = null

function compute(standings: Standings, league: LeagueGames, season: SeasonInfo | undefined, teamId: string): RoadToPlayoffs | null {
  const w = season?.currentType === 'reg' ? season.currentWeek : null
  if (cache && cache.s === standings && cache.g === league && cache.w === w && cache.t === teamId) return cache.r
  let r: RoadToPlayoffs | null = null
  try {
    const input = buildEngineInput(standings, league, season, teamId)
    if (input.teams.some((t) => t.id === input.focusTeamId) && input.games.length) {
      const code = standings.league.find((x) => x.team.id === teamId)?.clincher?.code
      r = withOfficialStatus(roadToPlayoffs(input), code)
    }
  } catch (e) {
    console.warn('road to the playoffs failed', e)
  }
  cache = { s: standings, g: league, w, t: teamId, r }
  return r
}

export interface RoadState {
  road: RoadToPlayoffs | null
  standings: Standings | undefined
  season: SeasonInfo | undefined
  /** League games keyed by id (for root-for and remaining labels). */
  gamesById: Map<string, LeagueGame>
  /** True while the standings or league games are still loading. */
  pending: boolean
  /** League games failed: show standings/FPI only. */
  gamesFailed: boolean
  /** Regular season (or the regular season still has unplayed games). */
  inSeason: boolean
}

const emptyMap = new Map<string, LeagueGame>()
let mapCache: { g: LeagueGames; m: Map<string, LeagueGame> } | null = null

/** The followed team's playoff path (magic numbers, this week's scenarios, who to root for). */
export function useRoadToPlayoffs(): RoadState {
  const teamId = useMyTeamId()
  const sq = useStandings()
  const seasonQ = useSeason()
  const standings = sq.data
  const gq = useLeagueGames(standings?.season)
  const league = gq.data
  const season = seasonQ.data
  const road = standings && league ? compute(standings, league, season, teamId) : null
  let gamesById = emptyMap
  if (league) {
    if (mapCache?.g !== league) mapCache = { g: league, m: new Map(league.games.map((g) => [g.id, g])) }
    gamesById = mapCache.m
  }
  const unplayed = league?.games.some((g) => g.seasonType === 'regular' && !g.final) ?? false
  return {
    road,
    standings,
    season,
    gamesById,
    pending: sq.isPending || (!!standings && gq.isPending),
    gamesFailed: gq.isError && !league,
    inSeason: season?.currentType === 'reg' || unplayed,
  }
}
