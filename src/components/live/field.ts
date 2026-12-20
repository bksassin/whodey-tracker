import type { LiveGame } from '@/lib/types'
import { BENGALS_ID } from '@/lib/teams'

/**
 * Field-position convention (derived from the fixtures' real plays and situation):
 *
 *  - The drawing is a fixed schematic: AWAY end zone on the LEFT, HOME end zone on the RIGHT
 *    (FieldGraphic's own convention). It does not flip when teams change ends each quarter.
 *  - `situation.yardsToEndzone` is the distance to the goal line the offense is attacking.
 *    The home team attacks the away (left) goal line, so ballOn = yardsToEndzone and it drives
 *    'left'. The away team attacks the home (right) goal line, so ballOn = 100 - yardsToEndzone
 *    and it drives 'right'.
 *  - Fallback when yardsToEndzone is missing: `situation.yardLine` is 0..100 measured from the
 *    HOME goal line (fixture: CIN (home) ball, 1st & Goal at KC 1 => yardLine 99,
 *    yardsToEndzone 1), so ballOn = 100 - yardLine.
 *  - First-down line = ballOn moved `distance` yards toward the attacked goal, omitted on
 *    goal-to-go or when it would fall in the end zone.
 */
export interface FieldPosition {
  ballOn: number | null
  possessionDir: 'left' | 'right' | null
  firstDownAt: number | null
  possessionAbbr: string | null
  redZone: boolean
}

export function fieldPosition(live: LiveGame): FieldPosition {
  const s = live.situation
  const empty: FieldPosition = { ballOn: null, possessionDir: null, firstDownAt: null, possessionAbbr: null, redZone: false }
  if (!s || live.state !== 'in') return empty
  const pid = s.possessionTeamId
  const homeHas = pid === live.home.id
  const awayHas = pid === live.away.id
  const possessionDir: FieldPosition['possessionDir'] = homeHas ? 'left' : awayHas ? 'right' : null
  let ballOn: number | null = null
  if (s.yardsToEndzone != null && possessionDir) {
    ballOn = possessionDir === 'left' ? s.yardsToEndzone : 100 - s.yardsToEndzone
  } else if (s.yardLine != null) {
    ballOn = 100 - s.yardLine
  }
  // No down in play (kickoff, extra point, just after a score, timeout): a goal-line spot is ESPN's
  // placeholder, not where the ball is, and there is no red zone.
  const liveDown = s.down != null && s.down > 0
  if (!liveDown && ballOn != null && (ballOn <= 0 || ballOn >= 100)) ballOn = null
  let firstDownAt: number | null = null
  const goalToGo = /goal/i.test(s.downDistanceText ?? '')
  if (ballOn != null && possessionDir && s.distance != null && s.distance > 0 && !goalToGo) {
    const fd = possessionDir === 'left' ? ballOn - s.distance : ballOn + s.distance
    if (fd > 0 && fd < 100) firstDownAt = fd
  }
  return {
    ballOn,
    possessionDir,
    firstDownAt,
    possessionAbbr: homeHas ? live.home.abbr : awayHas ? live.away.abbr : null,
    redZone: s.isRedZone && liveDown,
  }
}

export function teamAbbr(live: Pick<LiveGame, 'home' | 'away'>, teamId: string | null | undefined): string {
  if (teamId === live.home.id) return live.home.abbr
  if (teamId === live.away.id) return live.away.abbr
  return ''
}

export function ordinal(n: number): string {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`
}

export function periodLabel(p: number): string {
  return p <= 4 ? `Q${p}` : p === 5 ? 'OT' : `${p - 4}OT`
}

/** The Bengals' result for a finished game ('W' | 'L' | 'T'), or null if not final / not a Bengals game. */
export function bengalsResultOf(g: { state?: string; home: { id: string }; away: { id: string }; homeScore: number | null; awayScore: number | null }): 'W' | 'L' | 'T' | null {
  if (g.state !== 'post' || g.homeScore == null || g.awayScore == null) return null
  const cinHome = g.home.id === BENGALS_ID
  if (!cinHome && g.away.id !== BENGALS_ID) return null
  const cin = cinHome ? g.homeScore : g.awayScore
  const opp = cinHome ? g.awayScore : g.homeScore
  return cin > opp ? 'W' : cin < opp ? 'L' : 'T'
}

/** On a final, the side whose score should be dimmed (the loser), or null for ties / not final. */
export function loserSide(g: { state?: string; homeScore: number | null; awayScore: number | null }): 'home' | 'away' | null {
  if (g.state !== 'post' || g.homeScore == null || g.awayScore == null || g.homeScore === g.awayScore) return null
  return g.homeScore < g.awayScore ? 'home' : 'away'
}

/**
 * Team that scored on each scoring play, keyed by play id. Uses the game's scoring-play list
 * (credited to the scoring team by the Worker), falling back to which side's score went up, so a
 * defensive or return TD on the other team's drive is credited correctly.
 */
export function scoringTeamByPlay(live: Pick<LiveGame, 'home' | 'away' | 'scoringPlays' | 'drives'>): Map<string, string> {
  const out = new Map<string, string>()
  for (const p of live.scoringPlays) if (p.teamId) out.set(p.id, p.teamId)
  // Drives and their plays are newest first; walk them oldest first for the score delta.
  const plays = [...live.drives].reverse().flatMap((d) => [...d.plays].reverse())
  let h = 0
  let a = 0
  for (const p of plays) {
    if (p.scoringPlay && !out.has(p.id)) {
      if (p.homeScore > h && p.awayScore <= a) out.set(p.id, live.home.id)
      else if (p.awayScore > a && p.homeScore <= h) out.set(p.id, live.away.id)
    }
    h = Math.max(h, p.homeScore)
    a = Math.max(a, p.awayScore)
  }
  return out
}
