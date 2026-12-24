import { describe, expect, it } from 'vitest'
import { finalShareText, pageTitle, scoreTitle } from './useDocumentTitle'

const CIN = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const KC = { id: '12', abbr: 'KC', name: 'Chiefs', location: 'Kansas City', displayName: 'Kansas City Chiefs' }

describe('title helpers', () => {
  it('joins page parts with the app name', () => {
    expect(pageTitle()).toBe('Who Dey Tracker')
    expect(pageTitle('Schedule')).toBe('Schedule · Who Dey Tracker')
    expect(pageTitle('KC at CIN', null, 'Week 14')).toBe('KC at CIN · Week 14 · Who Dey Tracker')
  })
  it('puts the Bengals first in live and final score titles', () => {
    expect(scoreTitle({ state: 'in', status: 'in_progress', period: 3, clock: '4:12', home: KC, away: CIN, homeScore: 13, awayScore: 17 }, 'CIN')).toBe('CIN 17-13 KC · Q3 4:12')
    expect(scoreTitle({ state: 'post', home: CIN, away: KC, homeScore: 30, awayScore: 20 }, 'CIN')).toBe('FINAL CIN 30-20 KC')
    expect(scoreTitle({ state: 'pre', home: CIN, away: KC, homeScore: null, awayScore: null }, 'CIN')).toBeNull()
  })
  it('builds the final share text', () => {
    expect(finalShareText({ home: CIN, away: KC, homeScore: 30, awayScore: 20 }, 'CIN')).toBe('Bengals 30, Chiefs 20 · Final')
    expect(finalShareText({ home: KC, away: CIN, homeScore: 27, awayScore: 24, overtime: true }, 'CIN')).toBe('Bengals 24, Chiefs 27 · Final/OT')
  })
})
