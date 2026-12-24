import { describe, expect, it } from 'vitest'
import { goalSentence } from './RoadToPlayoffs'

const team = 'Bengals'

describe('goalSentence', () => {
  it('own wins are enough before the season ends', () => {
    expect(goalSentence({ n: 3, rival: 'Patriots', left: 4, wins: 3, team })).toBe(
      'Every Bengals win or Patriots loss counts one. Three more Bengals wins do it on their own.',
    )
    expect(goalSentence({ n: 1, rival: 'Panthers', left: 3, wins: 1, team: 'Bears' })).toBe('Every Bears win or Panthers loss counts one. One more Bears win does it on their own.')
  })
  it('needs every remaining win', () => {
    expect(goalSentence({ n: 4, rival: 'Browns', left: 4, wins: 4, team })).toBe('Every Bengals win or Browns loss counts one. Win out and it is done.')
  })
  it('winning out is enough when it includes beating the rival', () => {
    expect(goalSentence({ n: 4, rival: 'Lions', left: 3, wins: 3, headToHead: 1, team: 'Bears' })).toBe(
      'Every Bears win or Lions loss counts one. Win out and it is done.',
    )
  })
  it('needs help: counts only rival losses beyond the games between the two', () => {
    expect(goalSentence({ n: 7, rival: 'Bills', left: 4, wins: null, team })).toBe(
      'Every Bengals win or Bills loss counts one. Even winning out still needs 3 Bills losses.',
    )
    expect(goalSentence({ n: 5, rival: 'Bills', left: 4, wins: null, team })).toBe('Every Bengals win or Bills loss counts one. Even winning out still needs 1 Bills loss.')
    expect(goalSentence({ n: 6, rival: 'Lions', left: 3, wins: null, headToHead: 1, team: 'Packers' })).toBe('Every Packers win or Lions loss counts one. Even winning out still needs 2 other Lions losses.')
    expect(goalSentence({ n: 4, rival: 'Lions', left: 3, wins: null, headToHead: 1, team: 'Packers' })).toBe('Every Packers win or Lions loss counts one. Even winning out still needs some help.')
  })
})
