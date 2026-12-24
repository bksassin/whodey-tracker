import { expect, it } from 'vitest'
import { shareHeadline, shareQuarters } from './shareImage'
import type { TeamRef } from './types'

const t = (abbr: string, name: string): TeamRef => ({ id: abbr, abbr, name, location: '', displayName: name })
const g = (awayScore: number, homeScore: number) => ({ away: t('MIA', 'Dolphins'), home: t('GB', 'Packers'), awayScore, homeScore })

it('only a win of your own team says so', () => {
  expect(shareHeadline(g(7, 28), 'GB')).toBe('Packers win!')
  expect(shareHeadline(g(30, 28), 'MIA')).toBe('Dolphins win!')
  expect(shareHeadline(g(30, 28), 'GB')).toBe('Final score')
  expect(shareHeadline(g(20, 20), 'GB')).toBe('Final score')
  expect(shareHeadline(g(7, 28), 'CIN')).toBe('Final score')
})

it('leaves the quarters out when they do not add up to the final', () => {
  const q = (away: number[], home: number[], a: number, h: number) => shareQuarters({ awayLinescores: away, homeLinescores: home, awayScore: a, homeScore: h })
  expect(q([0, 7, 0, 0], [0, 14, 0, 14], 7, 28)?.labels).toEqual(['Q1', 'Q2', 'Q3', 'Q4'])
  expect(q([0, 7, 0, 0, 3], [0, 0, 7, 0, 0], 10, 7)?.labels.at(-1)).toBe('OT')
  expect(q([0, 7, 0, 0], [0, 14, 0, 14], 7, 31)).toBeNull()
  expect(q([], [], 7, 28)).toBeNull()
})
