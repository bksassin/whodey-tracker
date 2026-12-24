import type { InjuryItem } from './types'

/** Who may miss the next game, most certain first, and who is out long term (injured reserve and similar lists). */
export function splitInjuries(items: readonly InjuryItem[]): { game: InjuryItem[]; longTerm: InjuryItem[] } {
  const rank = (i: InjuryItem) => ['out', 'doubtful', 'questionable'].indexOf(i.status.toLowerCase())
  const isLongTerm = (i: InjuryItem) => /reserve|physically unable|non-football|suspen/i.test(i.status)
  const order = (i: InjuryItem) => (rank(i) < 0 ? 3 : rank(i))
  return {
    game: items.filter((i) => !isLongTerm(i)).sort((a, b) => order(a) - order(b)),
    longTerm: items.filter(isLongTerm),
  }
}
