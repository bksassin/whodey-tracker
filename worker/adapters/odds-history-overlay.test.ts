import { describe, expect, it } from 'vitest'
import type { Game, GameOdds, KickoffWeather, OddsHistory, OddsHistoryGame } from '../../src/lib/types'
import { bengalsSpreadFromEspn, overlaySeason } from './odds-history-overlay'

const row = (over: Partial<OddsHistoryGame>): OddsHistoryGame => ({
  id: 'g1', season: 2026, seasonType: 'regular', week: 15, kickoff: '2026-12-20T18:00:00Z', opponentAbbr: 'CAR', opponentName: 'Panthers',
  home: false, neutral: false, bengalsScore: null, oppScore: null, result: null, margin: null, spread: null, total: null, moneyline: null,
  ats: null, ou: null, favorite: null, roof: null, surface: null, tempF: null, windMph: null, stadium: null, stadiumId: null, qb: null,
  oppQb: null, coach: null, oppCoach: null, referee: null, divisionGame: false, overtime: false, ...over,
})
const history = (games: OddsHistoryGame[]): OddsHistory => ({ team: 'CIN', seasons: { from: 1999, to: 2026 }, games, fetchedAt: 'x', source: 'nflverse' })
const game = (over: Record<string, unknown>) =>
  ({ id: 'g1', state: 'post', home: { id: '29' }, away: { id: '4' }, homeScore: 17, awayScore: 24, overtime: false, ...over }) as unknown as Game
const odds = (over: Partial<GameOdds>) =>
  ({ gameId: 'g1', close: { favoriteTeamId: '4', spread: 3.5, total: 44.5 }, current: null, open: null, bengalsLine: -3.5, total: 44.5, homeMoneyline: 150, awayMoneyline: -175, ...over }) as unknown as GameOdds
const wx = { tempF: 50.6, windMph: 9.4 } as KickoffWeather

describe('overlaySeason', () => {
  it('fills a final nflverse has not caught up on: score, line, weather, derived results', () => {
    const { history: h, counts } = overlaySeason(history([row({})]), {
      season: 2026, games: [game({})], odds: [odds({})], weather: new Map([['g1', wx]]), roof: new Map([['g1', 'outdoor']]),
    })
    const g = h.games[0]!
    expect(g).toMatchObject({ bengalsScore: 24, oppScore: 17, result: 'W', margin: 7, spread: -3.5, total: 44.5, moneyline: -175, roof: 'outdoors', tempF: 51, windMph: 9 })
    expect(g.ats).toBe('cover')
    expect(g.ou).toBe('under')
    expect(g.favorite).toBe('bengals')
    expect(counts).toEqual({ season: 2026, scores: 1, lines: 1, weather: 1 })
    expect(h.filled).toEqual(counts)
  })

  it('never overwrites what nflverse already has', () => {
    const base = row({ bengalsScore: 24, oppScore: 17, result: 'W', margin: 7, spread: -3, total: 45, roof: 'outdoors', tempF: 48, windMph: 5 })
    const { history: h, counts } = overlaySeason(history([base]), {
      season: 2026, games: [game({})], odds: [odds({})], weather: new Map([['g1', wx]]), roof: new Map([['g1', 'outdoor']]),
    })
    expect(h.games[0]).toMatchObject({ spread: -3, total: 45, tempF: 48, windMph: 5 })
    expect(counts).toMatchObject({ scores: 0, lines: 0, weather: 0 })
    expect(h.filled).toBeUndefined()
  })

  it('skips weather for domes and unknown retractable roofs, and leaves other seasons alone', () => {
    const base = history([row({}), row({ id: 'g2', season: 2025 })])
    const { history: h } = overlaySeason(base, {
      season: 2026, games: [game({})], odds: null, weather: new Map([['g1', wx]]), roof: new Map([['g1', 'retractable']]),
    })
    expect(h.games[0]).toMatchObject({ roof: null, tempF: null, windMph: null, bengalsScore: 24 })
    expect(h.games[1]).toBe(base.games[1])
    const dome = overlaySeason(history([row({})]), { season: 2026, games: [game({})], odds: null, weather: new Map([['g1', wx]]), roof: new Map([['g1', 'dome']]) })
    expect(dome.history.games[0]).toMatchObject({ roof: 'dome', tempF: null })
  })

  it('does not fill scores for games still in progress', () => {
    const { history: h } = overlaySeason(history([row({})]), { season: 2026, games: [game({ state: 'in' })], odds: null, weather: new Map(), roof: new Map() })
    expect(h.games[0]!.bengalsScore).toBeNull()
  })
})

describe('bengalsSpreadFromEspn', () => {
  it('reads the closing line from the Bengals side', () => {
    expect(bengalsSpreadFromEspn(odds({}))).toBe(-3.5)
    expect(bengalsSpreadFromEspn(odds({ close: { favoriteTeamId: '12', spread: 1.5, total: 49 } }))).toBe(1.5)
    expect(bengalsSpreadFromEspn(odds({ close: { favoriteTeamId: null, spread: 0, total: 40 } }))).toBe(0)
  })
})
