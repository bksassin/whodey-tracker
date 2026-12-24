// The big moments (src/components/live/ScoreMoment.tsx): when a live update means the followed team just scored or won.
import { create } from 'zustand'
import { teamPoints } from './haptics'
import type { LiveGame, ScoringPlay } from './types'

export type MomentKind = 'touchdown' | 'field-goal' | 'safety' | 'win'
export interface Moment {
  kind: MomentKind
  teamId: string
  /** Who scored and how; null when the feed has no text for it yet. */
  detail: string | null
  /** "GB 14, MIA 7"; null in a preview. */
  score: string | null
}

export type MomentGame = Pick<LiveGame, 'gameId' | 'state' | 'home' | 'away' | 'homeScore' | 'awayScore'> & { scoringPlays?: ScoringPlay[] }
export interface Seen {
  state: LiveGame['state']
  points: number | null
  /** Scoring plays already known, so an older one is never shown as the new one. */
  plays: Set<string>
  /** When this update arrived (ms). */
  at: number
}

/** Older than this, the last update says nothing about "just now" (the phone was locked, the app was closed). */
export const MOMENT_FRESH_MS = 3 * 60_000

export const seenOf = (g: MomentGame, teamId: string, at: number): Seen => ({
  state: g.state,
  points: teamPoints(g, teamId),
  plays: new Set((g.scoringPlays ?? []).map((p) => p.id)),
  at,
})

/** "Chris Brooks 11 Yd pass from Jordan Love (Trey Smack Kick)" without the kick. */
const withoutKick = (text: string) => text.replace(/\s*\([^()]*\)\s*$/, '').trim()

export function momentFor(prev: Seen | undefined, g: MomentGame, teamId: string, now: number): Moment | null {
  if (!prev || prev.state !== 'in' || now - prev.at > MOMENT_FRESH_MS) return null
  const mine = teamPoints(g, teamId)
  if (mine === null || prev.points === null) return null
  const isHome = g.home.id === teamId
  const [us, them] = isHome ? [g.home, g.away] : [g.away, g.home]
  const theirs = isHome ? g.awayScore : g.homeScore
  const score = `${us.abbr} ${mine}, ${them.abbr} ${theirs}`
  if (g.state === 'post') return mine > theirs ? { kind: 'win', teamId, detail: null, score } : null
  if (g.state !== 'in') return null

  const play = (g.scoringPlays ?? []).filter((p) => p.teamId === teamId && !prev.plays.has(p.id)).at(-1)
  const gained = mine - prev.points
  // 6 to 8: a touchdown, with or without the extra point. More than that is two scores or a jump in a replay.
  const kind: MomentKind | null = gained >= 6 && gained <= 8 ? 'touchdown' : gained === 3 ? 'field-goal' : gained === 2 && play?.type === 'SF' ? 'safety' : null
  if (!kind) return null
  return { kind, teamId, detail: play ? withoutKick(play.text) || null : null, score }
}

export const useMoment = create<{ moment: Moment | null; show: (m: Moment) => void; clear: () => void }>()((set) => ({
  moment: null,
  show: (moment) => set({ moment }),
  clear: () => set({ moment: null }),
}))
