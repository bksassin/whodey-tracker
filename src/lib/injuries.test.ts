import { expect, it } from 'vitest'
import { splitInjuries } from './injuries'
import type { InjuryItem } from './types'

const p = (name: string, status: string): InjuryItem => ({ name, position: 'WR', status, statusCode: null, detail: null, date: null })

it('puts players who may miss the game first, by how sure it is, and keeps long-term lists apart', () => {
  const { game, longTerm } = splitInjuries([p('A', 'Questionable'), p('B', 'Injured Reserve'), p('C', 'Out'), p('D', 'Doubtful'), p('E', 'Day-To-Day'), p('F', 'Physically Unable to Perform'), p('G', 'Questionable')])
  expect(game.map((i) => i.name).join('')).toBe('CDAGE')
  expect(longTerm.map((i) => i.name).join('')).toBe('BF')
  expect(splitInjuries([])).toEqual({ game: [], longTerm: [] })
})
