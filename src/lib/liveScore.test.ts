import { describe, expect, it } from 'vitest'
import { leaderSide, liveClockText, liveHeroHeading, possessionSide } from './liveScore'
import type { LiveGame, TeamRef } from './types'
import redzone from '../../fixtures/gameday-live-q2-redzone/live.json'
import finalOt from '../../fixtures/gameday-final-ot/live.json'
import halftime from '../../fixtures/gameday-live-halftime/live.json'

const RZ = redzone as unknown as LiveGame
const HT = halftime as unknown as LiveGame
const FOT = finalOt as unknown as LiveGame

const CIN: TeamRef = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const CAR: TeamRef = { id: '29', abbr: 'CAR', name: 'Panthers', location: 'Carolina', displayName: 'Carolina Panthers' }
const game = (over: Partial<LiveGame> = {}): LiveGame => ({ ...RZ, away: CIN, home: CAR, awayScore: 17, homeScore: 14, ...over })

describe('fixtures', () => {
  it('Q2 red zone: clock line, heading, CIN (home) has the ball', () => {
    expect(liveClockText(RZ)).toBe('Q2 10:56')
    expect(liveHeroHeading(RZ)).toBe('Chiefs 3, Bengals 3, 2nd quarter, 10:56')
    expect(possessionSide(RZ)).toBe('home')
  })
  it('halftime: no possession', () => {
    expect(liveClockText(HT)).toBe('Halftime')
    expect(liveHeroHeading(HT)).toBe('Chiefs 6, Bengals 13, halftime')
    expect(possessionSide(HT)).toBeNull()
  })
  it('final in overtime', () => {
    expect(liveClockText(FOT)).toBe('Final/OT')
    expect(liveHeroHeading(FOT)).toBe('Chiefs 20, Bengals 30, final, overtime')
    expect(possessionSide(FOT)).toBeNull()
  })
})

describe('liveClockText / liveHeroHeading', () => {
  it('in progress, away team (CIN @ CAR)', () => {
    const g = game({ period: 3, clock: '8:42' })
    expect(liveClockText(g)).toBe('Q3 8:42')
    expect(liveHeroHeading(g)).toBe('Bengals 17, Panthers 14, 3rd quarter, 8:42')
  })
  it('end of a quarter', () => {
    const g = game({ period: 3, clock: '0:00', status: 'end_period' })
    expect(liveClockText(g)).toBe('End Q3')
    expect(liveHeroHeading(g)).toBe('Bengals 17, Panthers 14, end of the 3rd quarter')
  })
  it('overtime periods', () => {
    expect(liveClockText(game({ period: 5, clock: '7:10' }))).toBe('OT 7:10')
    expect(liveHeroHeading(game({ period: 5, clock: '7:10' }))).toBe('Bengals 17, Panthers 14, overtime, 7:10')
    expect(liveHeroHeading(game({ period: 6, clock: '2:00' }))).toBe('Bengals 17, Panthers 14, 2nd overtime, 2:00')
  })
  it('final without overtime', () => {
    const g = game({ state: 'post', status: 'final', overtime: false, statusDetail: 'Final' })
    expect(liveClockText(g)).toBe('Final')
    expect(liveHeroHeading(g)).toBe('Bengals 17, Panthers 14, final')
  })
  it('delayed', () => {
    expect(liveHeroHeading(game({ period: 2, clock: '3:00', status: 'delayed' }))).toBe('Bengals 17, Panthers 14, 2nd quarter, 3:00, play delayed')
  })
  it('pre-kickoff live object', () => {
    const g = game({ state: 'pre', status: 'scheduled', statusDetail: 'Sun, December 20th at 1:00 PM EST', period: 0, clock: '0:00', awayScore: 0, homeScore: 0 })
    expect(liveClockText(g)).toBe('Sun, December 20th at 1:00 PM EST')
    expect(liveHeroHeading(g)).toBe('Bengals at Panthers, game has not started')
    expect(liveHeroHeading(g, true)).toBe('Bengals vs Panthers, game has not started')
    expect(liveClockText({ ...g, statusDetail: '' })).toBe('Starting soon')
    expect(possessionSide(g)).toBeNull()
  })
  it('missing clock, period, scores and situation never crash', () => {
    const g = game({ clock: null as unknown as string, period: null as unknown as number, situation: null })
    expect(liveClockText(g)).toBe(RZ.statusDetail)
    expect(liveClockText({ ...g, statusDetail: '' })).toBe('Live')
    expect(liveHeroHeading(g)).toBe('Bengals 17, Panthers 14')
    expect(liveClockText(game({ period: 3, clock: null as unknown as string }))).toBe('Q3')
    expect(liveHeroHeading(game({ period: 3, clock: null as unknown as string }))).toBe('Bengals 17, Panthers 14, 3rd quarter')
    const noScore = game({ awayScore: null as unknown as number, homeScore: null as unknown as number })
    expect(liveHeroHeading(noScore)).toBe('Bengals at Panthers, score not available, 2nd quarter, 10:56')
    expect(possessionSide(g)).toBeNull()
  })
  it('unknown teams fall back to the abbreviation or TBD', () => {
    const tbd: TeamRef = { id: '', abbr: 'TBD', name: '', location: '', displayName: 'TBD' }
    expect(liveHeroHeading(game({ home: tbd, period: 1, clock: '15:00' }))).toBe('Bengals 17, TBD 14, 1st quarter, 15:00')
    expect(liveHeroHeading(game({ home: undefined as unknown as TeamRef, period: 1, clock: '15:00' }))).toBe('Bengals 17, TBD 14, 1st quarter, 15:00')
  })
  it('possession by team id', () => {
    const sit = { ...RZ.situation!, possessionTeamId: CIN.id }
    expect(possessionSide(game({ situation: sit }))).toBe('away')
    expect(possessionSide(game({ situation: { ...sit, possessionTeamId: '999' } }))).toBeNull()
  })
})

describe('leaderSide', () => {
  it('marks the team ahead while live, the winner after the final, nobody when tied or unknown', () => {
    expect(leaderSide({ state: 'in', awayScore: 6, homeScore: 13 })).toEqual({ side: 'home', label: 'Leads' })
    expect(leaderSide({ state: 'post', awayScore: 30, homeScore: 20 })).toEqual({ side: 'away', label: 'Won' })
    expect(leaderSide({ state: 'in', awayScore: 3, homeScore: 3 })).toBeNull()
    expect(leaderSide({ state: 'in', awayScore: null as unknown as number, homeScore: 7 })).toBeNull()
    expect(leaderSide({ state: 'pre', awayScore: 0, homeScore: 0 })).toBeNull()
  })
})
