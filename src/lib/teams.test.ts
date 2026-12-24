import { describe, expect, it } from 'vitest'
import { DEFAULT_TEAM_ID, TEAMS, divisionTeamIds, isDivisionRival, teamProfile } from './teams'

describe('teamProfile', () => {
  it('the default team is the Bengals in the AFC North', () => {
    const p = teamProfile(DEFAULT_TEAM_ID)
    expect(p).toMatchObject({ id: '4', conference: 'AFC', division: 'North', divisionLabel: 'AFC North', divisionShort: 'North' })
    expect(p.team.name).toBe('Bengals')
    expect(p.rivalIds).toEqual(['33', '5', '23']) // Ravens, Browns, Steelers
    expect(p.divisionIds).toEqual(['33', '4', '5', '23'])
  })

  it('Steelers: same division, the Bengals among the rivals', () => {
    const p = teamProfile('23')
    expect(p).toMatchObject({ id: '23', conference: 'AFC', divisionLabel: 'AFC North', divisionShort: 'North' })
    expect(p.rivalIds).toEqual(['33', '4', '5'])
  })

  it('Bears: NFC North', () => {
    const p = teamProfile('3')
    expect(p).toMatchObject({ id: '3', conference: 'NFC', division: 'North', divisionLabel: 'NFC North', divisionShort: 'North' })
    expect(p.rivalIds.map((id) => teamProfile(id).team.abbr)).toEqual(['DET', 'GB', 'MIN'])
  })

  it('unknown or missing ids fall back to the default team; profiles are cached', () => {
    expect(teamProfile('999').id).toBe(DEFAULT_TEAM_ID)
    expect(teamProfile(null).id).toBe(DEFAULT_TEAM_ID)
    expect(teamProfile(undefined)).toBe(teamProfile(DEFAULT_TEAM_ID))
    expect(teamProfile('3')).toBe(teamProfile('3'))
  })

  it('every team has three division rivals in its own conference', () => {
    for (const t of TEAMS) {
      const p = teamProfile(t.id)
      expect(p.rivalIds).toHaveLength(3)
      expect(p.rivalIds.every((id) => teamProfile(id).conference === t.conference && teamProfile(id).division === t.division)).toBe(true)
    }
    expect(divisionTeamIds('NFC', 'West').map((id) => teamProfile(id).team.abbr)).toEqual(['ARI', 'LAR', 'SF', 'SEA'])
  })

  it('isDivisionRival', () => {
    expect(isDivisionRival('4', '23')).toBe(true)
    expect(isDivisionRival('23', '4')).toBe(true)
    expect(isDivisionRival('4', '4')).toBe(false)
    expect(isDivisionRival('4', '3')).toBe(false) // Bears: North, but NFC
    expect(isDivisionRival('3', '8')).toBe(true)
  })
})
