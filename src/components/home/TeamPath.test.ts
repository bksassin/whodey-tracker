import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { teamPathText } from './TeamPath'
import { teamProfile } from '@/lib/teams'
import { standingsFromEspn } from '../../../worker/adapters/espn'
import type { RoadState } from '@/hooks/useRoadToPlayoffs'
import type { StandingRow, Standings } from '@/lib/types'

// Real capture, Dec 22 2026: ESPN listed the AFC North as BAL (4-9-1, eliminated), CIN, PIT, CLE.
const raw = JSON.parse(readFileSync(join(__dirname, '../../../docs/research/samples/espn-standings-afc-unordered-2026-12-22.json'), 'utf8'))
const road = { status: 'in-hunt', magic: { playoffs: 3 } } as unknown as RoadState['road']
const CIN = teamProfile('4')

describe('AFC North order and the Home path line', () => {
  const standings = standingsFromEspn(raw, '2026-12-22T00:00:00Z')

  it('sorts each division by standing, not ESPN list order', () => {
    expect(standings.division.map((r) => r.team.abbr)).toEqual(['CIN', 'PIT', 'CLE', 'BAL'])
  })

  it('says half a game up on the Steelers, not tied with the Ravens', () => {
    expect(teamPathText({ road, standings }, CIN)).toBe('4 seed · ½ up on Steelers in the North · magic number 3 for a playoff spot')
  })

  it('compares by record even if the list is out of order', () => {
    const shuffled: Standings = { ...standings, division: [...standings.division].reverse() }
    expect(teamPathText({ road, standings: shuffled }, CIN)).toContain('½ up on Steelers')
  })

  it('says back of the leader when behind, and tied only on equal records', () => {
    const row = (abbr: string, id: string, w: number, l: number, t = 0, seed = 5): StandingRow =>
      ({ team: { id, abbr, name: abbr }, wins: w, losses: l, ties: t, playoffSeed: seed }) as unknown as StandingRow
    const base = { ...standings, conference: [] }
    expect(teamPathText({ road, standings: { ...base, division: [row('PIT', '23', 10, 4), row('CIN', '4', 9, 5)] } }, CIN)).toContain('1 back of PIT')
    expect(teamPathText({ road, standings: { ...base, division: [row('PIT', '23', 9, 5), row('CIN', '4', 9, 5)] } }, CIN)).toContain('tied with PIT atop the North')
  })
})

describe('the path line for other teams', () => {
  const J = (f: string) => JSON.parse(readFileSync(join(__dirname, '../../../docs/research/samples', f), 'utf8'))
  // Dec 19, 2026: AFC North CIN 9-4, CLE 8-5, PIT 8-5, BAL 4-9; NFC North CHI 11-2, DET 10-3, MIN 10-3, GB 7-6.
  const both = standingsFromEspn(J('espn-siteweb-standings-afc-2026-12-19.json'), '2026-12-19T00:00:00Z', { nfc: J('espn-siteweb-standings-nfc-2026-12-19.json') })

  it('Steelers: their seed and the gap to the Bengals', () => {
    expect(teamPathText({ road, standings: both }, teamProfile('23'))).toBe('7 seed · 1 back of Bengals in the North · magic number 3 for a playoff spot')
    // Dec 22 capture (ESPN listed the division out of order): half a game back.
    const dec22 = standingsFromEspn(raw, '2026-12-22T00:00:00Z')
    expect(teamPathText({ road, standings: dec22 }, teamProfile('23'))).toBe('6 seed · ½ back of Bengals in the North · magic number 3 for a playoff spot')
  })

  it('Bears: NFC seed and NFC North rivals', () => {
    expect(teamPathText({ road, standings: both }, teamProfile('3'))).toBe('2 seed · 1 up on Lions in the North · magic number 3 for a playoff spot')
    // Packers: no seed shown outside the top 7.
    expect(teamPathText({ road, standings: both }, teamProfile('9'))).toBe('4 back of Bears in the North · magic number 3 for a playoff spot')
  })

  it('a clinched division names that division', () => {
    const clinched = { status: 'clinched-division', magic: { playoffs: null } } as unknown as RoadState['road']
    expect(teamPathText({ road: clinched, standings: both }, teamProfile('3'))).toContain('clinched the NFC North')
    expect(teamPathText({ road: clinched, standings: both }, CIN)).toContain('clinched the AFC North')
  })
})
