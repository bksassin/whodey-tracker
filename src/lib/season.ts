// Season-phase engine: decides which dashboard the app shows. Pure — runs on the client
// against cached data, re-evaluated every minute and on each data refresh.
// Rules: docs/PHASE1-RESEARCH-REPORT.md §11 and docs/research/broadcast-and-local-markets.md §7.
import type { Game, LiveGame, Schedule, SeasonInfo } from './types'
import { EASTERN, dayKey } from './time'
import { inRedZone } from './liveScore'

export type DashboardMode = 'regular' | 'gameday' | 'offseason'
export type GamePhase = 'pregame' | 'live' | 'postgame'

export interface DashboardState {
  mode: DashboardMode
  phase: GamePhase | null
  game: Game | null // today's game on game day, otherwise the next game
  nextGame: Game | null
  lastGame: Game | null
  playoffPending: boolean // regular season over, Bengals in the field, next opponent unknown
  reason: string
}

const DAY = 86_400_000
const OFFSEASON_GAP_DAYS = 21

const isDead = (g: Game) => g.status === 'postponed' || g.status === 'canceled'

/**
 * Calendar day of a game in the viewer's zone. When kickoff is not confirmed ESPN stores a
 * midnight-Eastern placeholder, which would fall on the previous day west of Eastern, so the
 * date is read in Eastern instead.
 */
export function gameDayKey(g: Game, tz: string): string {
  return dayKey(g.date, g.timeValid ? tz : EASTERN)
}

/** Live data (if for this game) wins over the schedule's slower copy. */
function withLive(g: Game, live: LiveGame | null | undefined): Game {
  if (!live || live.gameId !== g.id) return g
  return { ...g, state: live.state, status: live.status, homeScore: live.homeScore, awayScore: live.awayScore }
}

/** The game in progress, else the earliest upcoming (not postponed/canceled) game. */
export function nextGame(schedule: Schedule | null, now: number): Game | null {
  const games = schedule?.games ?? []
  const live = games.find((g) => g.state === 'in' && !isDead(g))
  if (live) return live
  // Allow 12 h of slack so a game whose kickoff is delayed still counts as "next".
  return (
    games
      .filter((g) => g.state === 'pre' && !isDead(g) && Date.parse(g.date) >= now - 12 * 3_600_000)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
  )
}

export function lastCompletedGame(schedule: Schedule | null, now: number): Game | null {
  const games = schedule?.games ?? []
  return (
    games
      .filter((g) => g.state === 'post' && g.status === 'final' && Date.parse(g.date) <= now)
      .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
  )
}

export function isKickoffTBD(game: Game): boolean {
  return !game.timeValid || /\bTBD\b/i.test(game.statusDetail)
}

function easternWeekday(iso: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: EASTERN }).format(new Date(iso))
}

/**
 * Kickoff caveat per the 2026 NFL Flexible Scheduling Procedures:
 *  - 'Time TBD' when the time is not confirmed (incl. Week 18 before the NFL sets the slate).
 *  - 'Flex window' for a Sunday game (afternoon or SNF) in Weeks 5-17 that is still far enough
 *    out to be moved: > 12 days for Weeks 5-13 (SNF/MNF notice), > 6 days for Weeks 14-17.
 *  - null otherwise.
 */
export function flexLabel(game: Game, now: number = Date.now()): 'Time TBD' | 'Flex window' | null {
  if (game.state !== 'pre' || isDead(game)) return null
  if (isKickoffTBD(game)) return 'Time TBD'
  if (game.seasonType !== 'reg' || game.week < 5 || game.week > 17) return null
  if (easternWeekday(game.date) !== 'Sun') return null
  const daysAway = (Date.parse(game.date) - now) / DAY
  const notice = game.week <= 13 ? 12 : 6
  return daysAway > notice ? 'Flex window' : null
}

/** Polling cadence for the live tracker; false = do not poll. */
export function liveIntervalMs(live: LiveGame | null | undefined): number | false {
  if (!live || live.state !== 'in') return false
  if (live.status === 'halftime' || live.status === 'end_period' || live.status === 'delayed') return 60_000
  if (inRedZone(live)) return 15_000
  return 20_000
}

function computePlayoffPending(schedule: Schedule | null, season: SeasonInfo | null, upcoming: Game | null): boolean {
  if (!schedule || upcoming || season?.currentType === 'off') return false
  const reg = schedule.games.filter((g) => g.seasonType === 'reg' && !isDead(g))
  if (!reg.length || reg.some((g) => g.state !== 'post')) return false
  const seed = schedule.record?.playoffSeed ?? null
  if (seed === null || seed > 7) return false
  const post = schedule.games.filter((g) => g.seasonType === 'post' && g.status === 'final')
  const last = post.sort((a, b) => b.date.localeCompare(a.date))[0]
  if (last && (last.result === 'L' || /super bowl/i.test(last.weekLabel))) return false
  return true
}

export function resolveDashboardMode(input: {
  now: number
  tz: string
  schedule: Schedule | null
  season: SeasonInfo | null
  live?: LiveGame | null
}): DashboardState {
  const { now, tz, schedule, season, live } = input
  const games = (schedule?.games ?? []).map((g) => withLive(g, live))
  const sched: Schedule | null = schedule ? { ...schedule, games } : null
  const today = dayKey(new Date(now), tz)
  const upcoming = nextGame(sched, now)
  const last = lastCompletedGame(sched, now)
  const base = { nextGame: upcoming, lastGame: last }

  // 1. A game in progress is game day regardless of date (e.g. overtime past midnight).
  const inProgress = games.find((g) => g.state === 'in' && !isDead(g))
  if (inProgress) {
    return { mode: 'gameday', phase: 'live', game: inProgress, ...base, playoffPending: false, reason: 'Bengals game in progress' }
  }

  // 2. A game scheduled for, or finished on, today's local date.
  const todays = games.filter((g) => !isDead(g) && gameDayKey(g, tz) === today)
  const todayGame = todays.find((g) => g.state === 'pre') ?? todays[todays.length - 1]
  if (todayGame) {
    const phase: GamePhase = todayGame.state === 'post' ? 'postgame' : 'pregame'
    return {
      mode: 'gameday',
      phase,
      game: todayGame,
      ...base,
      playoffPending: false,
      reason: phase === 'postgame' ? 'Bengals game finished today' : 'Bengals game today',
    }
  }
  // 2b. Live feed says the game ended today (it started yesterday, e.g. late overtime).
  if (live && live.state === 'post' && live.lastUpdatedUpstream && dayKey(live.lastUpdatedUpstream, tz) === today) {
    const g = games.find((x) => x.id === live.gameId)
    if (g && !isDead(g)) {
      return { mode: 'gameday', phase: 'postgame', game: g, ...base, playoffPending: false, reason: 'Bengals game ended after midnight' }
    }
  }

  // 3. Offseason vs regular.
  const playoffPending = computePlayoffPending(sched, season, upcoming)
  const remaining = games.some((g) => g.state !== 'post' && !isDead(g))
  const gapDays = upcoming ? (Date.parse(upcoming.date) - now) / DAY : Infinity
  if (!playoffPending && (!remaining || season?.currentType === 'off') && gapDays > OFFSEASON_GAP_DAYS) {
    return {
      mode: 'offseason',
      phase: null,
      game: upcoming,
      ...base,
      playoffPending: false,
      reason: upcoming ? `Next game in ${Math.floor(gapDays)} days` : 'No Bengals game scheduled',
    }
  }
  let reason = 'Regular season'
  if (playoffPending) reason = 'Playoffs: matchup TBD'
  else if (upcoming?.seasonType === 'pre') reason = 'Preseason'
  else if (schedule?.byeWeek && season?.currentType === 'reg' && season.currentWeek === schedule.byeWeek) reason = 'Bye week'
  else if (!upcoming) reason = 'No upcoming game listed yet'
  return { mode: 'regular', phase: null, game: upcoming, ...base, playoffPending, reason }
}

/** How long after kickoff a game the schedule still calls "pre" is worth following live. */
const FOLLOW_WINDOW_MS = 6 * 3_600_000

/**
 * Which game the live tracker should follow (QA M3). Unlike resolveDashboardMode without live
 * data, this keeps following a game past local midnight:
 *  1. the live feed (last known copy) says the game is in progress -> follow it regardless of date;
 *  2. otherwise the game-day game from the schedule;
 *  3. otherwise a game the (possibly stale) schedule still lists as not final whose kickoff was in
 *     the last 6 h, so polling continues until the live feed reports its real state.
 */
export function followGame(input: {
  now: number
  tz: string
  schedule: Schedule | null
  season: SeasonInfo | null
  live?: LiveGame | null
}): Game | null {
  const { now, tz, schedule, season, live } = input
  const games = schedule?.games ?? []
  if (live && live.state === 'in') {
    const g = games.find((x) => x.id === live.gameId && !isDead(x))
    if (g) return g
  }
  const pre = resolveDashboardMode({ now, tz, schedule, season })
  if (pre.mode === 'gameday' && pre.game) return pre.game
  return (
    games.find((g) => {
      if (g.state === 'post' || isDead(g) || !g.timeValid) return false
      const t = Date.parse(g.date)
      return t <= now && now - t <= FOLLOW_WINDOW_MS
    }) ?? null
  )
}
