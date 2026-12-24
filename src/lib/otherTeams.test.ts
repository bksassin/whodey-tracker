// The team-dependent client logic run for teams other than the Bengals (Steelers: AFC North rival;
// Bears: NFC North). Wording that still says "Bengals" is Phase 4 and not asserted here.
import { describe, expect, it } from 'vitest'
import { teamResultOf } from '@/components/live/field'
import { hasTeam } from './bracket'
import { gameStory, halftimeLine, type StoryGame } from './gameStory'
import { teamPoints } from './haptics'
import { liveStatusSentence } from './plain'
import { prizePlain, remainingGameNote, roadWhatThisMeans } from './plainStandings'
import { playoffHeadline, roadToPlayoffs } from './playoffs'
import { input2026, teamId } from './playoffs/__fixtures__/nflverse'
import { matchupFills } from './teamColors'
import { teamById, teamProfile, teamRef } from './teams'
import type { LiveGame } from './types'
import type { RoadToPlayoffs } from './playoffs'
import { winChance } from './winChance'
import { buildEngineInput } from '@/hooks/useRoadToPlayoffs'

const ref = (id: string) => teamRef(teamById(id)!)
const CIN = ref('4')
const PIT = ref('23')
const KC = ref('12')
const CHI_P = teamProfile('3')

const live = (over: Partial<LiveGame>): LiveGame =>
  ({ state: 'in', status: 'in_progress', period: 3, clock: '7:00', home: PIT, away: CIN, homeScore: 17, awayScore: 24, situation: null, overtime: false, winProbabilityHome: 0.3, scoringPlays: [], ...over }) as LiveGame

describe('game logic from the followed team’s side', () => {
  it('hasTeam', () => {
    const g = { home: { id: '23' }, away: { id: '4' } } as Parameters<typeof hasTeam>[0]
    expect(hasTeam(g, '23')).toBe(true)
    expect(hasTeam(g, '4')).toBe(true)
    expect(hasTeam(g, '3')).toBe(false)
  })

  it('result and points', () => {
    const g = { state: 'post', home: PIT, away: CIN, homeScore: 24, awayScore: 20 }
    expect(teamResultOf(g, '23')).toBe('W')
    expect(teamResultOf(g, '4')).toBe('L')
    expect(teamResultOf(g, '3')).toBeNull()
    expect(teamPoints(g, '23')).toBe(24)
    expect(teamPoints(g, '4')).toBe(20)
  })

  it('win chance is told from the followed team’s side', () => {
    expect(winChance(live({}), '23')).toMatchObject({ isMyTeam: true, pct: 30, text: 'Steelers have a 30% chance to win' })
    expect(winChance(live({}), '4')).toMatchObject({ isMyTeam: true, pct: 70, text: 'Bengals have a 70% chance to win' })
    // Not their game: the favorite's side.
    expect(winChance(live({ home: KC, away: CIN, winProbabilityHome: 0.6 }), '23')).toMatchObject({ isMyTeam: false, text: 'Chiefs have a 60% chance to win' })
  })

  it('plain-English status line', () => {
    expect(liveStatusSentence(live({}), '23')).toBe('Steelers trail by 7 in the 3rd quarter.')
    expect(liveStatusSentence(live({}), '4')).toBe('Bengals lead by 7 in the 3rd quarter.')
    expect(liveStatusSentence(live({ state: 'post', status: 'final' }), '23')).toBe('Steelers lost by 7.')
  })

  it('a game the followed team is not in is told neutrally', () => {
    const g: StoryGame = { state: 'post', status: 'final', home: KC, away: CIN, homeScore: 20, awayScore: 30, scoringPlays: [], overtime: false }
    expect(gameStory(g, '23')).toBe('The Bengals beat the Chiefs 30–20.')
    expect(gameStory(g, '4')).toBe('The Bengals beat the Chiefs 30–20.')
    expect(gameStory({ ...g, homeScore: 30, awayScore: 20 }, '23')).toBe('The Chiefs beat the Bengals 30–20.')
    expect(gameStory({ ...g, homeScore: 30, awayScore: 20 }, '4')).toBe('The Bengals lost to the Chiefs 30–20.')
    const ht = { state: 'in' as const, status: 'halftime' as const, home: KC, away: CIN, homeScore: 6, awayScore: 13 }
    expect(halftimeLine(ht, '23')).toBeNull()
    expect(halftimeLine(ht, '4')).not.toBeNull()
  })

  it('matchup colors: the other side switches on a clash', () => {
    // DEN and CIN are both orange: the side that isn't the followed team takes its second color.
    expect(matchupFills('CIN', 'DEN', 'CIN')).toMatchObject({ away: { bg: '#FB4F14' }, home: { bg: '#002244' } })
    expect(matchupFills('CIN', 'DEN', 'DEN')).toMatchObject({ away: { bg: '#000000' }, home: { bg: '#FB4F14' } })
  })
})

describe('standings wording follows the team’s conference and division', () => {
  it('headline and prize lines', () => {
    const clinched = { status: 'clinched-division', remaining: [], ownWins: { playoffs: null, winOutNeedsTiebreakers: false }, seedIfEndedToday: 1 } as unknown as RoadToPlayoffs
    expect(playoffHeadline(clinched, CHI_P.divisionLabel).text).toBe('Clinched the NFC North title and a playoff spot.')
    expect(prizePlain(CHI_P)).toEqual({
      playoffs: 'The 7 best teams in the NFC make the playoffs.',
      division: 'Best record of the 4 NFC North teams. The winner hosts at least one playoff game.',
      bye: 'Only the NFC’s No. 1 seed gets it: they skip the first playoff week, then play at home.',
    })
    expect(prizePlain(teamProfile('23')).division).toBe('Best record of the 4 AFC North teams. The winner hosts at least one playoff game.')
  })

  it('Bears, Week 15 2026 (real results): what this means and division-game notes', () => {
    const r = roadToPlayoffs(input2026('CHI'))
    expect(r).toMatchObject({ focusTeamId: '3', status: 'alive', seedIfEndedToday: 2 })
    expect(roadWhatThisMeans(r, CHI_P)[0]).toBe(
      'The No. 2 seed is their place in the NFC playoff order; better seeds get more home games. Seeds 1 to 4 go to division leaders, so right now they lead the NFC North.',
    )
    const det = teamId('DET')
    const road = { ...r, magicRival: { playoffs: null, division: det, bye: null }, magic: { ...r.magic, division: 4 }, divisionStatus: 'alive' as const }
    expect(remainingGameNote(road, CHI_P, det, 'Lions', true)).toBe('Big one: a win here counts double toward the NFC North, since it’s also a Lions loss.')
    expect(remainingGameNote({ ...road, magicRival: { playoffs: null, division: null, bye: null } }, CHI_P, det, 'Lions', true)).toBe(
      'Division game: these also decide ties for the NFC North title.',
    )
  })

  it('Steelers, Week 15 2026: the engine input focuses the followed team', () => {
    const input = buildEngineInput(
      { season: 2026, league: [{ team: PIT, conference: 'AFC', division: 'North' }] as never },
      { games: [] },
      { currentType: 'reg', currentWeek: 15 },
      '23',
    )
    expect(input.focusTeamId).toBe('23')
    expect(roadToPlayoffs(input2026('PIT'))).toMatchObject({ focusTeamId: '23', status: 'alive', seedIfEndedToday: 7 })
  })
})
