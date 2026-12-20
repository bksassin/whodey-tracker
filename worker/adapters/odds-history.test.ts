// Bengals closing-line history from nflverse games.csv (real samples + small synthetic rows).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { atsResult, bengalsSpread, espnAbbr, favoriteOf, oddsHistoryFromNflverse, ouResult } from './nflverse'
import { oddsHistorySchema } from '../../src/lib/schemas'

const dir = join(__dirname, '../../docs/research/samples')
const T = (f: string) => readFileSync(join(dir, f), 'utf8')
const HEADER = T('nflverse-games-CIN-vs-PIT-recent.csv').split(/\r?\n/)[0]!

describe('odds history (nflverse)', () => {
  // nflverse spread_line = home team's expected margin (positive = home favored). Checked against
  // ESPN DraftKings closing lines: KC @ CIN 2026 wk14 nflverse -2.5 (ESPN close CIN +1.5),
  // CIN @ MIA 2026 wk5 nflverse -7 (ESPN close CIN -7.5), CIN @ CAR 2026 wk15 nflverse -3.5
  // (ESPN CIN -3.5); and the moneylines in the same rows agree on the favorite.
  it('converts spread_line to the Bengals side (home and away)', () => {
    const h = oddsHistoryFromNflverse(T('nflverse-games-CIN-vs-PIT-recent.csv'), 'x')
    const home = h.games.find((g) => g.id === '401772941')! // 2025_07_PIT_CIN, spread_line -5.5, CIN ML +200
    expect(home).toMatchObject({ home: true, spread: 5.5, favorite: 'opponent', moneyline: 200, opponentAbbr: 'PIT' })
    expect(home).toMatchObject({ bengalsScore: 33, oppScore: 31, margin: 2, result: 'W', ats: 'cover', total: 45.5, ou: 'over' })
    const away = h.games.find((g) => g.id === '401772774')! // 2025_11_CIN_PIT, spread_line 5.5, CIN ML +205
    expect(away).toMatchObject({ home: false, spread: 5.5, favorite: 'opponent', moneyline: 205, margin: -22, ats: 'miss', ou: 'under' })
    expect(away).toMatchObject({ qb: 'Joe Flacco', oppQb: 'Aaron Rodgers', coach: 'Zac Taylor', oppCoach: 'Mike Tomlin', stadium: 'Acrisure Stadium', surface: 'grass', roof: 'outdoors', divisionGame: true })
    expect(bengalsSpread(-3, true)).toBe(3)
    expect(bengalsSpread(-3, false)).toBe(-3)
    expect(Object.is(bengalsSpread(0, true), 0)).toBe(true)
    expect(bengalsSpread(null, true)).toBeNull()
  })

  it('derives ATS, over/under and favorite including pushes', () => {
    expect(atsResult(-3, 3)).toBe('push')
    expect(atsResult(-2, 3)).toBe('cover')
    expect(atsResult(3, -3.5)).toBe('miss')
    expect(atsResult(null, 3)).toBeNull()
    expect(ouResult(44, 44)).toBe('push')
    expect(ouResult(45, 44.5)).toBe('over')
    expect(ouResult(40, 44.5)).toBe('under')
    expect(favoriteOf(-1)).toBe('bengals')
    expect(favoriteOf(0)).toBe('pick')
    expect(favoriteOf(2.5)).toBe('opponent')
  })

  it('maps postseason weeks, abbreviations, neutral sites and keeps only finals plus the latest season', () => {
    const h = oddsHistoryFromNflverse(T('nflverse-games-CIN-2019-2026.csv'), 'x')
    expect(h.seasons).toEqual({ from: 2019, to: 2026 })
    const post21 = h.games.filter((g) => g.season === 2021 && g.seasonType === 'post')
    expect(post21.map((g) => g.week)).toEqual([1, 2, 3, 4])
    const sb = post21[3]! // Super Bowl LVI, listed with CIN as home at a neutral site; Rams -4.5
    expect(sb).toMatchObject({ opponentAbbr: 'LAR', opponentName: 'Rams', neutral: true, home: true, spread: 4.5, margin: -3, ats: 'cover', favorite: 'opponent' })
    expect(espnAbbr('WAS')).toBe('WSH')
    expect(espnAbbr('OAK')).toBe('OAK')
    expect(h.games.every((g) => g.bengalsScore != null || g.season === 2026)).toBe(true)
    const upcoming = h.games.filter((g) => g.bengalsScore == null)
    expect(upcoming.length).toBeGreaterThan(0)
    expect(upcoming.every((g) => g.result === null && g.ats === null && g.ou === null)).toBe(true)
    // chronological
    const keys = h.games.map((g) => g.season * 100 + (g.seasonType === 'post' ? 50 : 0) + g.week)
    expect([...keys].sort((a, b) => a - b)).toEqual(keys)
  })

  it('skips preseason, keeps unknown teams with a null name, and round-trips the schema', () => {
    // Synthetic rows (TEST ONLY), built by column name.
    const cols = HEADER.split(',')
    const row = (v: Record<string, string | number>) => cols.map((c) => String(v[c] ?? '')).join(',')
    const rows = [
      HEADER,
      row({ game_id: '2005_00_CIN_DET', season: 2005, game_type: 'PRE', week: 0, gameday: '2005-08-12', gametime: '19:30', away_team: 'CIN', away_score: 10, home_team: 'DET', home_score: 7 }),
      row({ game_id: '2005_07_OAK_CIN', season: 2005, game_type: 'REG', week: 7, gameday: '2005-10-23', gametime: '13:00', away_team: 'OAK', away_score: 20, home_team: 'CIN', home_score: 23, location: 'Home', roof: 'outdoors', surface: 'FieldTurf ', temp: 55, wind: 8 }),
      row({ game_id: '2005_08_CIN_XXX', season: 2005, game_type: 'REG', week: 8, gameday: '2005-10-30', away_team: 'CIN', away_score: 17, home_team: 'XXX', home_score: 17, location: 'Away', overtime: 1, spread_line: 3, total_line: 34, roof: 'closed' }),
    ].join('\n')
    const h = oddsHistoryFromNflverse(rows, '2026-12-19T00:00:00.000Z')
    expect(h.games).toHaveLength(2)
    const [oak, xxx] = h.games
    expect(oak).toMatchObject({ opponentAbbr: 'OAK', opponentName: 'Raiders', spread: null, ats: null, tempF: 55, windMph: 8, surface: 'fieldturf', kickoff: '2005-10-23T17:00:00.000Z' })
    expect(xxx).toMatchObject({ opponentName: null, kickoff: null, result: 'T', overtime: true, spread: 3, total: 34, ats: 'cover', ou: 'push', roof: 'closed', surface: null })
    const r = oddsHistorySchema.safeParse(JSON.parse(JSON.stringify(h)))
    expect(r.success).toBe(true)
    expect(oddsHistorySchema.safeParse(oddsHistoryFromNflverse(T('nflverse-games-CIN-2019-2026.csv'), 'x')).success).toBe(true)
  })
})
