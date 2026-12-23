import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bengalsPathText } from './BengalsPath'
import { standingsFromEspn } from '../../../worker/adapters/espn'
import type { RoadState } from '@/hooks/useRoadToPlayoffs'
import type { StandingRow, Standings } from '@/lib/types'

// Real capture, Dec 22 2026: ESPN listed the AFC North as BAL (4-9-1, eliminated), CIN, PIT, CLE.
const raw = JSON.parse(readFileSync(join(__dirname, '../../../docs/research/samples/espn-standings-afc-unordered-2026-12-22.json'), 'utf8'))
const road = { status: 'in-hunt', magic: { playoffs: 3 } } as unknown as RoadState['road']

describe('AFC North order and the Home path line', () => {
  const standings = standingsFromEspn(raw, '2026-12-22T00:00:00Z')

  it('sorts each division by standing, not ESPN list order', () => {
    expect(standings.division.map((r) => r.team.abbr)).toEqual(['CIN', 'PIT', 'CLE', 'BAL'])
  })

  it('says half a game up on the Steelers, not tied with the Ravens', () => {
    expect(bengalsPathText({ road, standings })).toBe('4 seed · ½ up on Steelers in the North · magic number 3 for a playoff spot')
  })

  it('compares by record even if the list is out of order', () => {
    const shuffled: Standings = { ...standings, division: [...standings.division].reverse() }
    expect(bengalsPathText({ road, standings: shuffled })).toContain('½ up on Steelers')
  })

  it('says back of the leader when behind, and tied only on equal records', () => {
    const row = (abbr: string, id: string, w: number, l: number, t = 0, seed = 5): StandingRow =>
      ({ team: { id, abbr, name: abbr }, wins: w, losses: l, ties: t, playoffSeed: seed }) as unknown as StandingRow
    const base = { ...standings, conference: [] }
    expect(bengalsPathText({ road, standings: { ...base, division: [row('PIT', '23', 10, 4), row('CIN', '4', 9, 5)] } })).toContain('1 back of PIT')
    expect(bengalsPathText({ road, standings: { ...base, division: [row('PIT', '23', 9, 5), row('CIN', '4', 9, 5)] } })).toContain('tied with PIT atop the North')
  })
})
