import { expect, it } from 'vitest'
import { MOMENT_FRESH_MS, momentFor, seenOf, type MomentGame } from './moment'
import type { ScoringPlay, TeamRef } from './types'

const team = (id: string, abbr: string): TeamRef => ({ id, abbr, name: abbr, location: abbr, displayName: abbr })
const play = (id: string, teamId: string, type: string, text: string): ScoringPlay => ({ id, period: 2, clock: '0:37', teamId, text, type, homeScore: 0, awayScore: 0 })
const game = (homeScore: number, awayScore: number, patch: Partial<MomentGame> = {}): MomentGame => ({ gameId: '1', state: 'in', home: team('9', 'GB'), away: team('15', 'MIA'), homeScore, awayScore, scoringPlays: [], ...patch })
const go = (a: MomentGame, b: MomentGame, teamId = '9', gap = 20_000) => momentFor(seenOf(a, teamId, 0), b, teamId, gap)

const td = play('td', '9', 'TD', 'Chris Brooks 11 Yd pass from Jordan Love (Trey Smack Kick)')

it('shows a touchdown with who scored, and leaves the kick out', () => {
  expect(go(game(7, 7), game(14, 7, { scoringPlays: [td] }))).toEqual({ kind: 'touchdown', teamId: '9', detail: 'Chris Brooks 11 Yd pass from Jordan Love', score: 'GB 14, MIA 7' })
  // The score can arrive before the play's text.
  expect(go(game(7, 7), game(13, 7))).toMatchObject({ kind: 'touchdown', detail: null })
  expect(go(game(7, 7), game(7, 14), '15')).toMatchObject({ kind: 'touchdown', score: 'MIA 14, GB 7' })
})

it('tells field goals, safeties, conversions and extra points apart', () => {
  expect(go(game(7, 7), game(10, 7))).toMatchObject({ kind: 'field-goal' })
  expect(go(game(7, 7), game(9, 7, { scoringPlays: [play('s', '9', 'SF', 'Safety')] }))).toMatchObject({ kind: 'safety' })
  expect(go(game(6, 7), game(8, 7))).toBeNull()
  expect(go(game(13, 7), game(14, 7))).toBeNull()
})

it('stays quiet for the other team, corrections, jumps, old news and the first look', () => {
  expect(go(game(7, 7), game(7, 14))).toBeNull()
  expect(go(game(14, 7), game(7, 7))).toBeNull()
  expect(go(game(0, 0), game(28, 7))).toBeNull()
  expect(go(game(7, 7), game(14, 7), '9', MOMENT_FRESH_MS + 1)).toBeNull()
  expect(momentFor(undefined, game(14, 7), '9', 0)).toBeNull()
  expect(go(game(7, 7), game(14, 7), '4')).toBeNull()
})

it('celebrates a win once, never a loss or a tie', () => {
  const final = (h: number, a: number) => game(h, a, { state: 'post' })
  expect(go(game(28, 7), final(28, 7))).toMatchObject({ kind: 'win', score: 'GB 28, MIA 7' })
  expect(go(game(20, 21), final(27, 21))).toMatchObject({ kind: 'win' })
  expect(go(game(7, 28), final(7, 28))).toBeNull()
  expect(go(game(7, 7), final(7, 7))).toBeNull()
  expect(go(final(28, 7), final(28, 7))).toBeNull()
})
