import { describe, expect, it } from 'vitest'
import { filterTeams, TEAM_GROUPS } from './teamPicker'

const names = (q: string) => filterTeams(q).flatMap((g) => g.teams.map((t) => t.name))

describe('team picker list', () => {
  it('has all 32 teams once, in eight divisions of four', () => {
    expect(TEAM_GROUPS.map((g) => g.label)).toEqual(['AFC East', 'AFC North', 'AFC South', 'AFC West', 'NFC East', 'NFC North', 'NFC South', 'NFC West'])
    expect(TEAM_GROUPS.every((g) => g.teams.length === 4)).toBe(true)
    expect(new Set(TEAM_GROUPS.flatMap((g) => g.teams.map((t) => t.id))).size).toBe(32)
  })
  it('finds teams by city, nickname, code or division', () => {
    expect(names('bears')).toEqual(['Bears'])
    expect(names('  Chi ')).toEqual(['Chiefs', 'Bears'])
    expect(names('new york')).toEqual(['Jets', 'Giants'])
    expect(names('los angeles')).toEqual(['Chargers', 'Rams'])
    expect(names('KC')).toEqual(['Chiefs'])
    expect(names('49')).toEqual(['49ers'])
    expect(names('nfc north')).toEqual(['Bears', 'Lions', 'Packers', 'Vikings'])
  })
  it('shows everything for an empty search and nothing for nonsense', () => {
    expect(names('')).toHaveLength(32)
    expect(names(' . ')).toHaveLength(32)
    expect(filterTeams('zzz')).toEqual([])
  })
})
