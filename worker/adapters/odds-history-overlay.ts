// Fills gaps in the current season's nflverse odds-history rows from data the app already has:
// ESPN scores (schedule), ESPN DraftKings lines (odds) and Open-Meteo kickoff weather.
// Only null fields are filled; anything nflverse already compiled is kept as is. Pure.
import type { Game, GameOdds, KickoffWeather, OddsHistory, OddsHistoryGame, RoofType } from '../../src/lib/types'
import { DEFAULT_TEAM_ID } from '../../src/lib/teams'
import { atsResult, favoriteOf, ouResult } from './nflverse'

export interface SeasonOverlayInput {
  season: number
  /** ESPN Bengals schedule for `season`. */
  games: Game[]
  /** ESPN odds per game for `season` (null when the odds call failed). */
  odds: GameOdds[] | null
  /** Kickoff weather per final game id (null = not available yet). */
  weather: Map<string, KickoffWeather | null>
  /** Venue roof per game id from the curated stadium table. */
  roof: Map<string, RoofType | null>
}

export interface OverlayCounts {
  season: number
  scores: number
  lines: number
  weather: number
}

/** `teamId`'s spread from an ESPN line: negative when that team is favored. */
export function teamSpreadFromEspn(o: GameOdds, teamId: string = DEFAULT_TEAM_ID): number | null {
  const line = o.close ?? o.current ?? o.open
  if (line && line.spread != null) {
    if (line.spread === 0 || line.favoriteTeamId == null) return line.spread === 0 ? 0 : (o.bengalsLine ?? null)
    return line.favoriteTeamId === teamId ? -line.spread : line.spread
  }
  return o.bengalsLine
}

function totalFromEspn(o: GameOdds): number | null {
  const line = o.close ?? o.current ?? o.open
  return line?.total ?? o.total
}

/** `teamId`: the team the history is about (its side gives the scores, spread and moneyline). */
export function overlaySeason(
  history: OddsHistory,
  input: SeasonOverlayInput,
  teamId: string = DEFAULT_TEAM_ID,
): { history: OddsHistory; counts: OverlayCounts } {
  const counts: OverlayCounts = { season: input.season, scores: 0, lines: 0, weather: 0 }
  const espnGames = new Map(input.games.map((g) => [g.id, g]))
  const oddsById = new Map((input.odds ?? []).map((o) => [o.gameId, o]))

  const games = history.games.map((row): OddsHistoryGame => {
    if (row.season !== input.season) return row
    const g = espnGames.get(row.id)
    if (!g) return row
    const next: OddsHistoryGame = { ...row }
    const teamHome = g.home.id === teamId

    // Scores: nflverse can lag a final by hours.
    if (next.bengalsScore == null && g.state === 'post' && g.homeScore != null && g.awayScore != null) {
      next.bengalsScore = teamHome ? g.homeScore : g.awayScore
      next.oppScore = teamHome ? g.awayScore : g.homeScore
      next.margin = next.bengalsScore - next.oppScore
      next.result = next.margin > 0 ? 'W' : next.margin < 0 ? 'L' : 'T'
      next.overtime = next.overtime || g.overtime
      counts.scores++
    }

    // Lines: fill only what nflverse has not compiled.
    const o = oddsById.get(row.id)
    if (o) {
      let filled = false
      if (next.spread == null) {
        const s = teamSpreadFromEspn(o, teamId)
        if (s != null) {
          next.spread = s === 0 ? 0 : s
          filled = true
        }
      }
      if (next.total == null) {
        const t = totalFromEspn(o)
        if (t != null) {
          next.total = t
          filled = true
        }
      }
      if (next.moneyline == null) {
        const ml = teamHome ? o.homeMoneyline : o.awayMoneyline
        if (ml != null) next.moneyline = ml
      }
      if (filled) counts.lines++
    }

    // Roof from the stadium table when nflverse has none (retractable stays unknown: open or closed).
    const venueRoof = input.roof.get(row.id) ?? null
    if (next.roof == null && venueRoof === 'outdoor') next.roof = 'outdoors'
    if (next.roof == null && venueRoof === 'dome') next.roof = 'dome'

    // Weather: outdoor games only; never guess for a dome or an unknown retractable roof.
    const outdoors = next.roof === 'outdoors' || next.roof === 'open'
    const w = input.weather.get(row.id)
    if (outdoors && w && next.tempF == null && next.windMph == null) {
      next.tempF = w.tempF == null ? null : Math.round(w.tempF)
      next.windMph = w.windMph == null ? null : Math.round(w.windMph)
      if (next.tempF != null || next.windMph != null) counts.weather++
    }

    // Derived fields follow whatever is now known.
    next.ats = atsResult(next.margin, next.spread)
    next.ou = ouResult(next.bengalsScore != null && next.oppScore != null ? next.bengalsScore + next.oppScore : null, next.total)
    next.favorite = favoriteOf(next.spread)
    return next
  })

  const changed = counts.scores + counts.lines + counts.weather > 0
  return { history: changed ? { ...history, games, filled: counts } : history, counts }
}
