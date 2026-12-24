// "Playoffs in one sentence": a plain-English headline for the Road to the playoffs, built only
// from what the engine has proven (status, own-wins clinch path, seed if the season ended today).
import type { RoadToPlayoffs } from './types'

export type HeadlineTone = 'good' | 'neutral' | 'bad'

export interface PlayoffHeadline {
  text: string
  tone: HeadlineTone
}

/** Win-out / "N more wins" phrasing only this late in the season; earlier it reads oddly ("win the last 14"). */
export const LATE_SEASON_GAMES = 6

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const word = (n: number) => WORDS[n] ?? String(n)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const games = (n: number) => `${n} ${n === 1 ? 'game' : 'games'}`

/** `division`: the followed team's division label ("AFC North"), for the clinched-division line. */
export function playoffHeadline(road: Pick<RoadToPlayoffs, 'status' | 'remaining' | 'ownWins' | 'seedIfEndedToday'>, division: string): PlayoffHeadline {
  switch (road.status) {
    case 'clinched-bye':
      return { text: 'Clinched the No. 1 seed and a first-round bye.', tone: 'good' }
    case 'clinched-division':
      return { text: `Clinched the ${division} title and a playoff spot.`, tone: 'good' }
    case 'clinched-playoffs':
      return { text: 'Clinched a playoff spot.', tone: 'good' }
    case 'eliminated':
      return { text: 'Eliminated from playoff contention.', tone: 'bad' }
  }
  const left = road.remaining.length
  const seed = road.seedIfEndedToday
  const inForNow = seed != null ? `In for now as the No. ${seed} seed` : null
  if (left === 0) {
    return seed != null
      ? { text: `${inForNow}, with their games done and other results still to come.`, tone: 'neutral' }
      : { text: 'Their games are done, so they need help from other teams to get in.', tone: 'neutral' }
  }
  if (left > LATE_SEASON_GAMES) {
    return { text: `${inForNow ?? 'Outside the playoff picture for now'}, with ${games(left)} left.`, tone: 'neutral' }
  }
  const k = road.ownWins.playoffs
  let path: string
  if (k != null && k >= left) path = left === 1 ? "win the last game and they're in" : `win the last ${word(left)} games and they're in`
  else if (k != null) path = `${k === 1 ? 'one more win' : `${word(k)} more wins`} and they're in, with ${games(left)} left`
  else if (road.ownWins.winOutNeedsTiebreakers) path = `winning out gets them in if tiebreakers go their way`
  else if (seed != null) return { text: `${inForNow}, with ${games(left)} left.`, tone: 'neutral' }
  else return { text: 'They need wins and some help from other teams.', tone: 'neutral' }
  return { text: inForNow ? `${inForNow} — ${path}.` : `${cap(path)}.`, tone: 'neutral' }
}
