// After a game of the followed team: ESPN's standings (and sometimes the schedule) lag the final whistle by
// minutes. These pure checks let the server cache and the app poll briefly until they catch up,
// instead of showing the pre-game record for up to ~25 min (server 10 min + app 15 min).
import { DEFAULT_TEAM_ID } from './teams'
import type { Schedule, Standings } from './types'

/** A game counts as "just played" from kickoff until this long after (covers OT and delays). */
export const RECENT_GAME_MS = 6 * 60 * 60 * 1000
/** How often to re-check while catching up. */
export const CATCH_UP_MS = 60 * 1000

/** Season stats (team leaders) can take until the next morning to include a game. */
export const STATS_LAG_MS = 24 * 60 * 60 * 1000

/** A game in the (team) schedule kicked off within the last `withinMs` (default 6 h). */
export function recentlyPlayed(schedule: Pick<Schedule, 'games'> | null | undefined, now = Date.now(), withinMs = RECENT_GAME_MS): boolean {
  return !!schedule?.games.some((g) => {
    const t = Date.parse(g.date)
    return Number.isFinite(t) && t <= now && now - t < withinMs && g.status !== 'canceled' && g.status !== 'postponed'
  })
}

/** The schedule still shows a just-played game as not final (in progress, or "pre" past kickoff). */
export function scheduleCatchingUp(schedule: Pick<Schedule, 'games'> | null | undefined, now = Date.now()): boolean {
  return !!schedule?.games.some((g) => {
    const t = Date.parse(g.date)
    return Number.isFinite(t) && t <= now && now - t < RECENT_GAME_MS && g.state !== 'post' && g.status !== 'canceled' && g.status !== 'postponed'
  })
}

/** Regular-season finals in the team schedule. */
function finals(schedule: Pick<Schedule, 'games'>): number {
  return schedule.games.filter((g) => g.seasonType === 'reg' && g.state === 'post').length
}

/** Standings count fewer games for `teamId` than its schedule has finals: ESPN hasn't caught up yet. */
export function standingsBehind(
  standings: Pick<Standings, 'division' | 'league'> | null | undefined,
  schedule: Pick<Schedule, 'games'> | null | undefined,
  teamId: string = DEFAULT_TEAM_ID,
): boolean {
  if (!standings || !schedule) return false
  const row = standings.division.find((r) => r.team.id === teamId) ?? standings.league.find((r) => r.team.id === teamId)
  if (!row) return false
  return row.wins + row.losses + row.ties < finals(schedule)
}
