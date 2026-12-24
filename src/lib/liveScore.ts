// Pure text helpers for the Home live score panel. The visible clock line reuses the same rules
// Scoreboard uses (clockLabel for in-progress, "Final" / "Final/OT" chip wording, statusDetail
// before kickoff); they only add guards for missing fields so a partial feed never crashes.
import { periodWords } from './plain'
import { clockLabel } from './time'
import type { Game, LiveGame, TeamRef } from './types'

type ScoreInput = Pick<LiveGame, 'state' | 'status' | 'statusDetail' | 'period' | 'clock' | 'overtime' | 'home' | 'away' | 'homeScore' | 'awayScore' | 'situation'>

/** What the score panel draws; a schedule game (no live feed) can fill it too. */
export type PanelGame = ScoreInput & Pick<LiveGame, 'gameId' | 'homeRecord' | 'awayRecord' | 'homeLinescores' | 'awayLinescores'> & Partial<Pick<LiveGame, 'scoringPlays' | 'fetchedAt'>>

/** The live feed when it is there, else the schedule's own score. */
export function panelGame(game: Game, live?: LiveGame): PanelGame {
  if (live?.home?.abbr && live.away?.abbr) return live
  return {
    gameId: game.id,
    state: game.state,
    status: game.status,
    statusDetail: game.statusDetail,
    period: 0,
    clock: '',
    overtime: game.overtime,
    home: game.home,
    away: game.away,
    homeScore: game.homeScore as number,
    awayScore: game.awayScore as number,
    homeRecord: null,
    awayRecord: null,
    homeLinescores: [],
    awayLinescores: [],
    situation: null,
  }
}

const validPeriod = (p: unknown): p is number => typeof p === 'number' && Number.isFinite(p) && p >= 1
const validScore = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const teamName = (t: TeamRef | null | undefined) => t?.name || t?.abbr || 'TBD'

/** The plate text: "Q3 8:42", "Halftime", "End Q3", "OT 5:00", "Final", "Final/OT", or the pre-game status. */
export function liveClockText(live: ScoreInput): string {
  if (live.state === 'post') return live.overtime ? 'Final/OT' : 'Final'
  if (live.state === 'pre') return live.statusDetail || 'Starting soon'
  if (live.status === 'halftime' || live.status === 'final') return clockLabel(live.period, live.clock ?? '', live.status)
  if (!validPeriod(live.period)) return live.statusDetail || 'Live'
  return clockLabel(live.period, live.clock ?? '', live.status).trim()
}

/** Which side has the ball (same rule as Scoreboard: in-progress games only). */
export function possessionSide(live: Pick<LiveGame, 'state' | 'home' | 'away' | 'situation'>): 'home' | 'away' | null {
  if (live.state !== 'in') return null
  const pid = live.situation?.possessionTeamId
  if (!pid) return null
  if (pid === live.home?.id) return 'home'
  if (pid === live.away?.id) return 'away'
  return null
}

/**
 * One screen-reader heading for the panel, away team first (as drawn):
 * "Chiefs 3, Bengals 3, 2nd quarter, 10:56", "Chiefs 6, Bengals 13, halftime",
 * "Chiefs 20, Bengals 30, final, overtime", "Chiefs at Bengals, game has not started".
 */
export function liveHeroHeading(live: ScoreInput, neutral = false): string {
  const away = teamName(live.away)
  const home = teamName(live.home)
  const hasScores = validScore(live.awayScore) && validScore(live.homeScore)
  if (live.state === 'pre') return `${away} ${neutral ? 'vs' : 'at'} ${home}, game has not started`
  const teams = hasScores ? `${away} ${live.awayScore}, ${home} ${live.homeScore}` : `${away} ${neutral ? 'vs' : 'at'} ${home}, score not available`
  if (live.state === 'post') return `${teams}, final${live.overtime ? ', overtime' : ''}`
  let when: string | null
  if (live.status === 'halftime') when = 'halftime'
  else if (live.status === 'final') when = 'final'
  else if (!validPeriod(live.period)) when = null
  else if (live.status === 'end_period') when = `end of the ${periodWords(live.period)}`
  else {
    const clock = (live.clock ?? '').trim()
    when = `${periodWords(live.period)}${clock ? `, ${clock}` : ''}`
  }
  const delayed = live.status === 'delayed' ? ', play delayed' : ''
  return `${teams}${when ? `, ${when}` : ''}${delayed}`
}

/** The side ahead on the scoreboard: while live it "leads", after the final it "won". Null when tied or a score is missing. */
export function leaderSide(live: Pick<LiveGame, 'state' | 'awayScore' | 'homeScore'>): { side: 'home' | 'away'; label: 'Leads' | 'Won' } | null {
  if (live.state !== 'in' && live.state !== 'post') return null
  const a = live.awayScore
  const h = live.homeScore
  if (typeof a !== 'number' || typeof h !== 'number' || !Number.isFinite(a) || !Number.isFinite(h) || a === h) return null
  return { side: a > h ? 'away' : 'home', label: live.state === 'post' ? 'Won' : 'Leads' }
}

/**
 * Offense is inside the opponent's 20 with a real down in play. ESPN keeps isRedZone: true through
 * kickoffs, extra points and timeouts (down -1), which showed "Red zone" right after a long TD.
 */
export function inRedZone(live: Pick<LiveGame, 'state' | 'situation'> | null | undefined): boolean {
  const s = live?.situation
  return live?.state === 'in' && !!s?.isRedZone && s.down != null && s.down > 0
}
