// REPLAY mode: turn a real, FINISHED game (domain LiveGame from the ESPN summary) into the
// LiveGame it looked like after `n` plays, so the live tracker can be exercised end to end.
// Real data, only time-shifted: every response carries `replay` and "REPLAY" in statusDetail.
//
//   GET /api/live/:id?replayStart=<ms epoch>&replaySpeed=<s per play>   n = floor((now - start) / speed)
//   GET /api/live/:id?replayAt=<n>[&replaySpeed=<s>]                    explicit play index (paused / tests)
import type { Drive, GameStatus, LiveGame, Play, ScoringPlay, Situation } from '../src/lib/types'

export const REPLAY_DEFAULT_SPEED = 5
export const REPLAY_MIN_SPEED = 0.5
export const REPLAY_MAX_SPEED = 600

export interface ReplayParams {
  /** ms epoch the replay started at (play 0). */
  start: number | null
  /** Seconds per play. */
  speed: number
  /** Explicit index (wins over start). */
  at: number | null
}

/** Parse the query params. Returns null when the request is not a replay request. */
export function replayParamsFrom(q: { replayStart?: string; replaySpeed?: string; replayAt?: string }): ReplayParams | null {
  const start = q.replayStart !== undefined ? Number(q.replayStart) : NaN
  const at = q.replayAt !== undefined ? Number(q.replayAt) : NaN
  if (!Number.isFinite(start) && !Number.isFinite(at)) return null
  const sp = Number(q.replaySpeed)
  const speed = Number.isFinite(sp) && sp > 0 ? Math.min(REPLAY_MAX_SPEED, Math.max(REPLAY_MIN_SPEED, sp)) : REPLAY_DEFAULT_SPEED
  return {
    start: Number.isFinite(start) ? start : null,
    speed,
    at: Number.isFinite(at) ? Math.max(0, Math.floor(at)) : null,
  }
}

export function replayIndex(total: number, p: ReplayParams, now: number): number {
  const raw = p.at !== null ? p.at : Math.floor((now - (p.start ?? now)) / (p.speed * 1000))
  return Math.min(total, Math.max(0, raw))
}

function clockSeconds(clock: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(clock.trim())
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

export interface FlatPlay {
  play: Play
  /** Index into the chronological drive list. */
  drive: number
}

/**
 * All plays in chronological order. The domain LiveGame lists drives AND the plays inside each
 * drive most recent first, so both are reversed. If the result is not ordered by period, then
 * game clock (counting down), it is stably re-sorted (ties keep ESPN's sequence order).
 */
export function flattenPlays(final: LiveGame): { drives: Drive[]; plays: FlatPlay[] } {
  const drives = [...final.drives].reverse()
  const plays: FlatPlay[] = drives.flatMap((d, i) => [...d.plays].reverse().map((play) => ({ play, drive: i })))
  let last = 0
  const keys = plays.map(({ play }) => {
    const c = clockSeconds(play.clock)
    if (c !== null && play.period > 0) last = play.period * 10_000 + (9_999 - c)
    return last
  })
  const ordered = keys.every((k, i) => i === 0 || k >= keys[i - 1]!)
  if (!ordered) {
    const idx = plays.map((_, i) => i).sort((a, b) => keys[a]! - keys[b]! || a - b)
    return { drives, plays: idx.map((i) => plays[i]!) }
  }
  return { drives, plays }
}

function ordinal(n: number): string {
  return ['', '1st', '2nd', '3rd', '4th'][n] ?? `${n}th`
}

/** "1st & 10 at KC 16", "1st & Goal at KC 1", "3rd & 2 at 50". */
const DD_RE = /^([1-4])(?:st|nd|rd|th)\s*&\s*(Goal|\d+)\s+at\s+(?:([A-Z]{2,4})\s+)?(\d{1,2})$/i

/**
 * Situation before the NEXT snap after `last`.
 *  1. the shown play's real `end` state (ESPN play.end: down 1-4, yardsToEndzone, team);
 *  2. else the next play's start `downDistanceText` + its teamId (field.ts convention);
 *  3. else only possession (e.g. a kickoff is next).
 */
export function replaySituation(live: Pick<LiveGame, 'home' | 'away'>, last: Play | null, next: Play | null): Situation {
  let possessionTeamId: string | null = null
  let down: number | null = null
  let distance: number | null = null
  let ytez: number | null = null
  let goal = false
  if (last && last.endDown && last.endYardsToEndzone != null && last.endYardsToEndzone > 0 && last.endPossessionTeamId) {
    possessionTeamId = last.endPossessionTeamId
    down = last.endDown
    distance = last.endDistance ?? null
    ytez = last.endYardsToEndzone
    goal = distance !== null && distance >= ytez
  } else if (next) {
    possessionTeamId = next.teamId
    const m = DD_RE.exec(next.downDistanceText?.trim() ?? '')
    if (m && possessionTeamId) {
      down = Number(m[1])
      const side = m[3]?.toUpperCase() ?? null
      const yd = Number(m[4])
      const own = possessionTeamId === live.home.id ? live.home.abbr : possessionTeamId === live.away.id ? live.away.abbr : null
      if (!side || yd === 50) ytez = 50
      else if (own && side === own.toUpperCase()) ytez = 100 - yd
      else ytez = yd
      goal = /goal/i.test(m[2]!)
      distance = goal ? ytez : Number(m[2])
    }
  }
  const homeHas = possessionTeamId === live.home.id
  const awayHas = possessionTeamId === live.away.id
  const yardLine = ytez === null || (!homeHas && !awayHas) ? null : homeHas ? 100 - ytez : ytez
  let possessionText: string | null = null
  if (ytez !== null && (homeHas || awayHas)) {
    const own = homeHas ? live.home.abbr : live.away.abbr
    const opp = homeHas ? live.away.abbr : live.home.abbr
    possessionText = ytez === 50 ? '50' : ytez > 50 ? `${own} ${100 - ytez}` : `${opp} ${ytez}`
  }
  const downDistanceText =
    down && possessionText ? `${ordinal(down)} & ${goal ? 'Goal' : (distance ?? '')} at ${possessionText}` : null
  return {
    possessionTeamId,
    down,
    distance,
    yardLine,
    yardsToEndzone: ytez,
    downDistanceText,
    possessionText,
    isRedZone: ytez !== null && ytez <= 20,
    homeTimeouts: null,
    awayTimeouts: null,
    lastPlayText: last?.text || null,
  }
}

const NO_FIELD: Partial<Situation> = {
  possessionTeamId: null,
  down: null,
  distance: null,
  yardLine: null,
  yardsToEndzone: null,
  downDistanceText: null,
  possessionText: null,
  isRedZone: false,
}

/** Per-period points from the chronological play scores. */
function linescores(plays: Play[], periods: number): { home: number[]; away: number[] } {
  const home = Array.from({ length: periods }, () => 0)
  const away = Array.from({ length: periods }, () => 0)
  let h = 0
  let a = 0
  for (const p of plays) {
    const i = Math.min(periods, Math.max(1, p.period)) - 1
    // Scores never go down in the feed; guard against a stray 0 on a non-scoring play.
    if (p.homeScore > h) {
      home[i]! += p.homeScore - h
      h = p.homeScore
    }
    if (p.awayScore > a) {
      away[i]! += p.awayScore - a
      a = p.awayScore
    }
  }
  return { home, away }
}

/** The game as it looked after `n` plays of the final. `n >= total` returns the real final. */
export function replayLiveGame(final: LiveGame, n: number, opts: { speed: number; paused: boolean; fetchedAt: string }): LiveGame {
  const { drives, plays } = flattenPlays(final)
  const total = plays.length
  const idx = Math.min(total, Math.max(0, n))
  const replay = { index: idx, total, speed: opts.speed, paused: opts.paused }
  if (idx >= total) {
    return { ...final, replay, fetchedAt: opts.fetchedAt, statusDetail: `${final.statusDetail || 'Final'} · REPLAY` }
  }
  const shown = plays.slice(0, idx)
  const shownIds = new Set(shown.map((f) => f.play.id))
  const last = shown[shown.length - 1]?.play ?? null
  const next = plays[idx]?.play ?? null

  const type = last?.type ?? ''
  let status: GameStatus = 'in_progress'
  if (/end of half|halftime/i.test(type)) status = 'halftime'
  else if (/end period|end of quarter/i.test(type)) status = 'end_period'
  const period = last?.period || 1
  const clock = last ? last.clock || '0:00' : '15:00'

  // Drives that have started, with only their shown plays (most recent first, like the adapter).
  const lastDrive = shown[shown.length - 1]?.drive ?? -1
  const outDrives: Drive[] = []
  drives.forEach((d, i) => {
    const dPlays = shown.filter((f) => f.drive === i).map((f) => f.play)
    if (!dPlays.length) return
    const complete = dPlays.length === d.plays.length
    const cur = i === lastDrive
    outDrives.push(
      complete
        ? { ...d, current: cur }
        : {
            ...d,
            description: `${dPlays.length} play${dPlays.length === 1 ? '' : 's'}`,
            result: null,
            endText: null,
            isScore: false,
            plays: [],
            current: cur,
          },
    )
    outDrives[outDrives.length - 1]!.plays = [...dPlays].reverse()
  })
  outDrives.reverse()

  const scoringPlays: ScoringPlay[] = final.scoringPlays.filter((s) => shownIds.has(s.id))
  const periods = Math.max(period, 1)
  const ls = linescores(
    shown.map((f) => f.play),
    periods,
  )
  const homeScore = last?.homeScore ?? 0
  const awayScore = last?.awayScore ?? 0

  let situation = replaySituation(final, last, next)
  if (status === 'halftime') situation = { ...situation, ...NO_FIELD }

  const clockText = status === 'halftime' ? 'Halftime' : status === 'end_period' ? `End of ${ordinal(period)}` : `${ordinal(period)} ${clock}`
  return {
    ...final,
    state: 'in',
    status,
    statusDetail: `${clockText} · REPLAY`,
    period,
    clock,
    homeScore,
    awayScore,
    homeLinescores: ls.home,
    awayLinescores: ls.away,
    situation,
    scoringPlays,
    drives: outDrives,
    // No spoilers: box score and leaders are final-game values, so hide them until the replay ends.
    teamStats: [],
    playerStats: [],
    leaders: [],
    winProbabilityHome: null,
    overtime: period > 4,
    attendance: final.attendance,
    lastUpdatedUpstream: opts.fetchedAt,
    fetchedAt: opts.fetchedAt,
    replay,
  }
}
