import { describe, expect, it } from 'vitest'
import { goalSentence } from './RoadToPlayoffs'

describe('goalSentence', () => {
  it('explains a reachable magic number', () => {
    expect(goalSentence(3, 'Patriots', 4, false)).toBe(
      'Every Bengals win or Patriots loss counts one. Three more Bengals wins do it on their own. Tiebreakers could make it sooner.',
    )
  })
  it('says win out when the number equals the games left', () => {
    expect(goalSentence(4, 'Browns', 4, true)).toBe('Every Bengals win or Browns loss counts one. Win out and it is done.')
  })
  it('says help is needed when the number exceeds the games left', () => {
    expect(goalSentence(7, 'Bills', 4, false)).toBe(
      'Every Bengals win or Bills loss counts one. Even winning out still needs 3 Bills losses. Tiebreakers could make it sooner.',
    )
    expect(goalSentence(5, 'Bills', 4, true)).toBe('Every Bengals win or Bills loss counts one. Even winning out still needs 1 Bills loss.')
  })
})
