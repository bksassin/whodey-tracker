// Plain-English win chance from ESPN's in-game model (LiveGame.winProbabilityHome = the home
// team's chance after the latest play in ESPN's summary `winprobability` array).
import { BENGALS_ID } from './teams'
import type { LiveGame, TeamRef } from './types'

export interface WinChance {
  /** The team the sentence is about: the Bengals when they play, else the favorite. */
  team: TeamRef
  other: TeamRef
  isBengals: boolean
  /** Raw model value for `team`, 0..1. */
  p: number
  /** Whole percent shown for `team` (2..98) or null at the extremes (>= 99% / <= 1%). */
  pct: number | null
  text: string
}

export function winChance(live: Pick<LiveGame, 'state' | 'home' | 'away' | 'winProbabilityHome'>): WinChance | null {
  const ph = live.winProbabilityHome
  if (live.state !== 'in' || ph == null || !Number.isFinite(ph) || ph < 0 || ph > 1) return null
  const bengalsHome = live.home.id === BENGALS_ID
  const bengalsAway = live.away.id === BENGALS_ID
  const homeSide = bengalsHome || (!bengalsAway && ph >= 0.5)
  const team = homeSide ? live.home : live.away
  const other = homeSide ? live.away : live.home
  const p = homeSide ? ph : 1 - ph
  const name = team.name || team.abbr
  let pct: number | null = null
  let text: string
  if (p >= 0.99) text = `${name} are almost sure to win`
  else if (p <= 0.01) text = `${name} are very unlikely to come back`
  else {
    pct = Math.min(98, Math.max(2, Math.round(p * 100)))
    const an = pct === 8 || pct === 11 || pct === 18 || (pct >= 80 && pct <= 89)
    text = `${name} have ${an ? 'an' : 'a'} ${pct}% chance to win`
  }
  return { team, other, isBengals: bengalsHome || bengalsAway, p, pct, text }
}
