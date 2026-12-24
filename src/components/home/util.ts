import type { ChipVariant } from '@/components/ui/Chip'
import type { Game, Schedule } from '@/lib/types'

export const resultVariant = (r: 'W' | 'L' | 'T' | null): ChipVariant => (r === 'W' ? 'win' : r === 'L' ? 'loss' : r === 'T' ? 'tie' : 'final')
export const resultWord = (r: 'W' | 'L' | 'T' | null) => (r === 'W' ? 'Win' : r === 'L' ? 'Loss' : r === 'T' ? 'Tie' : 'Final')

/** The schedule team's score first: "30-20". */
export function teamScore(g: Game): string | null {
  if (g.homeScore == null || g.awayScore == null) return null
  const us = g.isHome ? g.homeScore : g.awayScore
  const opp = g.isHome ? g.awayScore : g.homeScore
  return `${us}-${opp}`
}

export const vsAt = (g: Game) => (g.neutralSite ? 'vs' : g.isHome ? 'vs' : 'at')

export function completed(s: Schedule | null | undefined): Game[] {
  return (s?.games ?? []).filter((g) => g.state === 'post' && g.status === 'final' && g.seasonType !== 'pre').sort((a, b) => a.date.localeCompare(b.date))
}

/** W-L(-T) computed from final regular-season results. */
export function recordFromGames(s: Schedule | null | undefined): { w: number; l: number; t: number; text: string } {
  const reg = completed(s).filter((g) => g.seasonType === 'reg')
  const w = reg.filter((g) => g.result === 'W').length
  const l = reg.filter((g) => g.result === 'L').length
  const t = reg.filter((g) => g.result === 'T').length
  return { w, l, t, text: t ? `${w}-${l}-${t}` : `${w}-${l}` }
}
