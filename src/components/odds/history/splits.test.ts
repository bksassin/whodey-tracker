import { describe, expect, it } from 'vitest'
import type { OddsHistoryGame } from '@/lib/types'
import {
  computeSplit,
  defaultRange,
  gamesInRange,
  pctText,
  rec2,
  rec3,
  slotOf,
  spreadBucket,
  summarize,
  tempBucket,
  windBucket,
} from './splits'
import { teamById, teamProfile } from '@/lib/teams'

const AFC_NORTH_RIVALS = teamProfile('4').rivalIds.map((id) => teamById(id)!.abbr)

let n = 0
function game(p: Partial<OddsHistoryGame> = {}): OddsHistoryGame {
  n++
  return {
    id: `g${n}`,
    season: 2026,
    seasonType: 'regular',
    week: 1,
    kickoff: '2026-09-13T17:00:00Z',
    opponentAbbr: 'KC',
    opponentName: 'Kansas City Chiefs',
    home: true,
    neutral: false,
    bengalsScore: 24,
    oppScore: 20,
    result: 'W',
    margin: 4,
    spread: -3,
    total: 47.5,
    moneyline: -150,
    ats: 'cover',
    ou: 'under',
    favorite: 'bengals',
    roof: 'outdoors',
    surface: 'grass',
    tempF: 60,
    windMph: 5,
    stadium: 'Paycor Stadium',
    stadiumId: 'CIN00',
    qb: 'Joe Burrow',
    oppQb: 'Patrick Mahomes',
    coach: 'Zac Taylor',
    oppCoach: 'Andy Reid',
    referee: 'Bill Vinovich',
    divisionGame: false,
    overtime: false,
    ...p,
  }
}

describe('buckets', () => {
  it('spread buckets from the Bengals side', () => {
    expect(spreadBucket(-7)).toBe('Fav by 7+')
    expect(spreadBucket(-6.5)).toBe('Fav by 3–6.5')
    expect(spreadBucket(-3)).toBe('Fav by 3–6.5')
    expect(spreadBucket(-2.5)).toBe('Fav by < 3')
    expect(spreadBucket(0)).toBe('Pick’em')
    expect(spreadBucket(2.5)).toBe('Dog by < 3')
    expect(spreadBucket(3)).toBe('Dog by 3–6.5')
    expect(spreadBucket(6.5)).toBe('Dog by 3–6.5')
    expect(spreadBucket(7)).toBe('Dog by 7+')
    expect(spreadBucket(null)).toBeNull()
  })
  it('weather buckets, indoors wins over readings', () => {
    expect(tempBucket(game({ tempF: 31 }))).toBe('Below 32°')
    expect(tempBucket(game({ tempF: 32 }))).toBe('32–49°')
    expect(tempBucket(game({ tempF: 69 }))).toBe('50–69°')
    expect(tempBucket(game({ tempF: 70 }))).toBe('70° and up')
    expect(tempBucket(game({ roof: 'dome', tempF: 20 }))).toBe('Indoors')
    expect(tempBucket(game({ tempF: null }))).toBeNull()
    expect(windBucket(game({ windMph: 9 }))).toMatch(/^Calm/)
    expect(windBucket(game({ windMph: 10 }))).toMatch(/^Breezy/)
    expect(windBucket(game({ windMph: 15 }))).toMatch(/^Windy/)
    expect(windBucket(game({ roof: 'closed', windMph: 30 }))).toBe('Indoors')
  })
  it('day/time slots in Eastern time', () => {
    expect(slotOf('2026-09-13T17:00:00Z')).toBe('Sunday early') // 1:00 pm EDT
    expect(slotOf('2026-09-13T20:25:00Z')).toBe('Sunday late') // 4:25 pm EDT
    expect(slotOf('2026-09-14T00:20:00Z')).toBe('Sunday night') // 8:20 pm EDT Sunday
    expect(slotOf('2026-12-15T01:15:00Z')).toBe('Monday') // 8:15 pm EST Monday
    expect(slotOf('2026-11-06T01:15:00Z')).toBe('Thursday')
    expect(slotOf('2026-12-19T21:30:00Z')).toBe('Saturday')
    expect(slotOf(null)).toBeNull()
  })
})

describe('records', () => {
  const games = [
    game({ ats: 'cover', ou: 'over', result: 'W', favorite: 'bengals' }),
    game({ ats: 'miss', ou: 'under', result: 'L', favorite: 'bengals' }),
    game({ ats: 'push', ou: 'push', result: 'W', favorite: 'opponent', spread: 3 }),
    game({ ats: 'cover', ou: 'over', result: 'W', favorite: 'opponent', spread: 6.5 }),
    game({ result: null, bengalsScore: null, oppScore: null, ats: null, ou: null }), // upcoming
  ]
  it('summarizes played games only', () => {
    const s = summarize(games)
    expect(s.games).toBe(4)
    expect(rec3(s.ats)).toBe('2-1-1')
    expect(rec2(s.ou)).toBe('2-1-1')
    expect(rec2(s.su)).toBe('3-1')
    expect(rec2(s.fav)).toBe('1-1')
    expect(rec2(s.dog)).toBe('2-0')
  })
  it('excludes pushes from cover %', () => {
    expect(pctText(summarize(games).ats)).toBe('66.7%')
    expect(pctText({ w: 0, l: 0, t: 3 })).toBe('–')
  })
})

describe('ranges', () => {
  const hist = [
    game({ season: 2018 }),
    game({ season: 2019 }),
    game({ season: 2022, seasonType: 'post' }),
    game({ season: 2023 }),
    game({ season: 2026 }),
    game({ season: 2026, spread: null, total: null }), // no line: never counted
  ]
  it('filters by range and requires a line', () => {
    expect(gamesInRange(hist, 'all')).toHaveLength(5)
    expect(gamesInRange(hist, 'since2019')).toHaveLength(4)
    expect(gamesInRange(hist, 'last5')).toHaveLength(3)
    expect(gamesInRange(hist, 'season')).toHaveLength(1)
    expect(gamesInRange(hist, 'playoffs')).toHaveLength(1)
  })
  it('defaults to this season only with 4+ played games', () => {
    expect(defaultRange(hist)).toBe('last5')
    expect(defaultRange([...hist, game(), game(), game()])).toBe('season')
  })
})

describe('computeSplit', () => {
  it('keeps natural bucket order and averages lines', () => {
    const rows = computeSplit(
      [game({ home: false, spread: 2 }), game({ home: true, spread: -4 }), game({ home: true, spread: -6 }), game({ neutral: true })],
      'venue',
      AFC_NORTH_RIVALS,
    )
    expect(rows.map((r) => r.label)).toEqual(['Home', 'Away', 'Neutral'])
    expect(rows[0]!.games).toBe(2)
    expect(rows[0]!.avgSpread).toBe(-5)
  })
  it('puts the AFC North first, then by games', () => {
    const rows = computeSplit(
      [
        game({ opponentAbbr: 'KC' }),
        game({ opponentAbbr: 'KC' }),
        game({ opponentAbbr: 'KC' }),
        game({ opponentAbbr: 'PIT', opponentName: 'Pittsburgh Steelers' }),
        game({ opponentAbbr: 'BAL', opponentName: 'Baltimore Ravens' }),
        game({ opponentAbbr: 'DEN', opponentName: 'Denver Broncos' }),
        game({ opponentAbbr: 'DEN', opponentName: 'Denver Broncos' }),
      ],
      'opponent',
      AFC_NORTH_RIVALS,
    )
    expect(rows.map((r) => r.key)).toEqual(['BAL', 'PIT', 'KC', 'DEN'])
    expect(rows[0]!.label).toBe('Baltimore Ravens')
  })
  it('drops stadiums with one game and skips unplayed games', () => {
    const rows = computeSplit(
      [game({ stadium: 'A' }), game({ stadium: 'A' }), game({ stadium: 'B' }), game({ stadium: 'A', result: null })],
      'stadium',
      AFC_NORTH_RIVALS,
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]!.games).toBe(2)
  })
})
