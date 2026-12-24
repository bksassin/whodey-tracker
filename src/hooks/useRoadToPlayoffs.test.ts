import { describe, expect, it } from 'vitest'
import type { LeagueGame, StandingRow } from '@/lib/types'
import { buildEngineInput, engineDivision } from './useRoadToPlayoffs'

const row = (id: string, abbr: string, name: string, conference: 'AFC' | 'NFC', division: string): StandingRow =>
  ({
    team: { id, abbr, name, location: '', displayName: name },
    conference,
    division,
  }) as unknown as StandingRow

const game = (p: Partial<LeagueGame>): LeagueGame => ({
  id: 'g',
  week: 1,
  seasonType: 'regular',
  kickoff: null,
  homeAbbr: 'CIN',
  awayAbbr: 'CLE',
  homeScore: null,
  awayScore: null,
  final: false,
  ...p,
})

const league = [row('4', 'CIN', 'Bengals', 'AFC', 'AFC North'), row('5', 'CLE', 'Browns', 'AFC', 'North'), row('14', 'LAR', 'Rams', 'NFC', 'NFC West')]

describe('buildEngineInput', () => {
  it('maps division names', () => {
    expect(engineDivision('AFC North')).toBe('North')
    expect(engineDivision('West')).toBe('West')
    expect(engineDivision('Central')).toBeNull()
  })

  it('maps teams and regular-season games; drops preseason and unknown teams', () => {
    const input = buildEngineInput(
      { season: 2026, league },
      {
        games: [
          game({ id: 'a', week: 1, homeScore: 20, awayScore: 10, final: true }),
          game({ id: 'b', week: 2, homeAbbr: 'LA', awayAbbr: 'CIN' }),
          game({ id: 'c', week: 3, seasonType: 'pre' }),
          game({ id: 'd', week: 3, homeAbbr: 'XXX' }),
        ],
      },
      { currentType: 'reg', currentWeek: 2 },
      '4',
    )
    expect(input.teams).toEqual([
      { id: '4', abbr: 'CIN', name: 'Bengals', conference: 'AFC', division: 'North' },
      { id: '5', abbr: 'CLE', name: 'Browns', conference: 'AFC', division: 'North' },
      { id: '14', abbr: 'LAR', name: 'Rams', conference: 'NFC', division: 'West' },
    ])
    expect(input.games).toEqual([
      { id: 'a', week: 1, homeId: '4', awayId: '5', homeScore: 20, awayScore: 10, final: true },
      { id: 'b', week: 2, homeId: '14', awayId: '4', homeScore: null, awayScore: null, final: false },
    ])
    expect(input).toMatchObject({ season: 2026, focusTeamId: '4', currentWeek: 2 })
  })

  it('falls back to the first week with an unplayed game outside the regular season', () => {
    const games = [game({ id: 'a', week: 1, final: true, homeScore: 1, awayScore: 0 }), game({ id: 'b', week: 2 }), game({ id: 'c', week: 3 })]
    expect(buildEngineInput({ season: 2026, league }, { games }, { currentType: 'post', currentWeek: 1 }, '4').currentWeek).toBe(2)
    expect(buildEngineInput({ season: 2026, league }, { games }, null, '4').currentWeek).toBe(2)
  })
})
