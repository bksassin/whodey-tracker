// Odds adapter + aggregation tests against the real ESPN core odds captures (Dec 2026).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildOddsResponse, emptyOddsResponse, oddsFromEspn, oddsResult } from './odds'
import { gamesFromSchedule } from './espn'
import { gameOddsSchema, oddsResponseSchema } from '../../src/lib/schemas'
import { bengalsLineOf, lineSummary, recordText, spreadText } from '../../src/lib/odds'
import type { Game, GameOdds, OddsLine } from '../../src/lib/types'
import app from '../index'
import { mapLimit } from '../services'

const dir = join(__dirname, '../../docs/research/samples')
const J = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const PAST = J('espn-core-odds-401873119-final.json') // KC @ CIN, final 30-20 CIN
const NEXT = J('espn-core-odds-401873129-upcoming.json') // CIN @ CAR, upcoming
const games = gamesFromSchedule(J('espn-schedule-2026-reg.json'), 'reg')
const KC = games.find((g) => g.id === '401873119')!
const CAR = games.find((g) => g.id === '401873129')!
const T = '2026-12-18T06:00:00.000Z'

/** A final with a chosen Bengals score, home or away. */
const finalGame = (base: Game, us: number, them: number): Game => ({
  ...base,
  state: 'post',
  status: 'final',
  homeScore: base.isHome ? us : them,
  awayScore: base.isHome ? them : us,
})
const line = (favoriteTeamId: string | null, spread: number | null, total: number | null): OddsLine => ({ favoriteTeamId, spread, total })

describe('oddsFromEspn', () => {
  it('final game (KC @ CIN): open, close, current, moneylines, result', () => {
    const o = oddsFromEspn(PAST, KC, T)!
    expect(o).toMatchObject({
      gameId: '401873119',
      provider: 'DraftKings',
      favoriteTeamId: '12',
      spread: 1.5,
      details: 'KC -1.5',
      total: 49.5,
      open: { favoriteTeamId: '4', spread: 1.5, total: 48.5 },
      close: { favoriteTeamId: '12', spread: 1.5, total: 49.5 },
      current: { favoriteTeamId: '12', spread: 1.5, total: 49.5 },
      bengalsLine: 1.5, // home underdog
      homeMoneyline: 106,
      awayMoneyline: -125,
      result: { ats: 'cover', total: 'over', finalMargin: 10 },
    })
    expect(gameOddsSchema.safeParse(o).success).toBe(true)
  })

  it('upcoming game (CIN @ CAR): no close, current line, no result', () => {
    const o = oddsFromEspn(NEXT, CAR, T)!
    expect(o).toMatchObject({
      favoriteTeamId: '4',
      spread: 3.5,
      details: 'CIN -3.5',
      total: 55.5,
      open: { favoriteTeamId: '4', spread: 2.5, total: 47.5 },
      close: null,
      current: { favoriteTeamId: '4', spread: 3.5, total: 55.5 },
      bengalsLine: -3.5, // away favorite
      homeMoneyline: 159,
      awayMoneyline: -190,
      result: { ats: null, total: null, finalMargin: null },
    })
  })

  it('open-only upcoming game: headline falls back to the opening line', () => {
    const raw = structuredClone(NEXT)
    const it0 = raw.items[0]
    delete it0.current
    delete it0.homeTeamOdds.current
    delete it0.awayTeamOdds.current
    delete it0.spread
    delete it0.overUnder
    delete it0.details
    delete it0.homeTeamOdds.moneyLine
    delete it0.awayTeamOdds.moneyLine
    const o = oddsFromEspn(raw, CAR, T)!
    expect(o.current).toBeNull()
    expect(o.close).toBeNull()
    expect(o).toMatchObject({ favoriteTeamId: '4', spread: 2.5, total: 47.5, details: 'CIN -2.5', bengalsLine: -2.5, homeMoneyline: null })
  })

  it('no items / empty collection -> null', () => {
    expect(oddsFromEspn({ count: 0, items: [] }, CAR, T)).toBeNull()
    expect(oddsFromEspn(null, CAR, T)).toBeNull()
  })

  it('pick-em line maps to spread 0, no favorite, "PK"', () => {
    const raw = structuredClone(NEXT)
    for (const side of ['homeTeamOdds', 'awayTeamOdds']) raw.items[0][side].current.pointSpread = { american: 'EVEN' }
    const o = oddsFromEspn(raw, CAR, T)!
    expect(o).toMatchObject({ spread: 0, favoriteTeamId: null, details: 'PK', bengalsLine: 0 })
  })
})

describe('bengalsLine sign', () => {
  it('home and away, favored and underdog', () => {
    expect(bengalsLineOf(line('4', 3.5, null))).toBe(-3.5)
    expect(bengalsLineOf(line('12', 1.5, null))).toBe(1.5)
    expect(bengalsLineOf(line(null, 0, null))).toBe(0)
    expect(bengalsLineOf(line(null, 2, null))).toBeNull()
    // Same raw line with the Bengals as the home side (sample has them away):
    const swapped = { ...CAR, home: CAR.away, away: CAR.home, isHome: true }
    const raw = structuredClone(NEXT)
    const it0 = raw.items[0]
    ;[it0.homeTeamOdds, it0.awayTeamOdds] = [it0.awayTeamOdds, it0.homeTeamOdds]
    expect(oddsFromEspn(raw, swapped, T)!.bengalsLine).toBe(-3.5)
  })
})

describe('oddsResult', () => {
  const fav = line('4', 3.5, 44.5) // CIN -3.5
  const dog = line('29', 3, 44) // CIN +3
  it('ATS cover / loss / push', () => {
    expect(oddsResult(fav, finalGame(CAR, 24, 20)).ats).toBe('cover') // won by 4 > 3.5
    expect(oddsResult(fav, finalGame(CAR, 23, 20)).ats).toBe('loss') // won by 3 < 3.5
    expect(oddsResult(dog, finalGame(CAR, 17, 20)).ats).toBe('push') // lost by 3 as +3
    expect(oddsResult(dog, finalGame(CAR, 17, 19)).ats).toBe('cover')
    expect(oddsResult(dog, finalGame(KC, 10, 14)).ats).toBe('loss') // home game
  })
  it('totals over / under / push and margin', () => {
    expect(oddsResult(dog, finalGame(CAR, 30, 20))).toMatchObject({ total: 'over', finalMargin: 10 })
    expect(oddsResult(dog, finalGame(CAR, 20, 20)).total).toBe('under')
    expect(oddsResult(dog, finalGame(CAR, 24, 20)).total).toBe('push')
  })
  it('non-final games settle nothing', () => {
    expect(oddsResult(fav, CAR)).toEqual({ ats: null, total: null, finalMargin: null })
    expect(oddsResult(fav, { ...finalGame(CAR, 1, 0), status: 'canceled' })).toEqual({ ats: null, total: null, finalMargin: null })
  })
})

describe('buildOddsResponse', () => {
  it('aggregates ATS and O/U over finals, skips games without lines, keeps date order', () => {
    const mk = (g: Game, l: OddsLine): GameOdds => ({
      ...oddsFromEspn(NEXT, CAR, T)!,
      gameId: g.id,
      close: l,
      current: l,
    })
    const finals = games.filter((g) => g.state === 'post').slice(0, 4)
    const [a, b, c, d] = finals.map((g) => finalGame(g, 20, 17)) // Bengals win by 3, total 37
    const byId = new Map<string, GameOdds | null>([
      [a!.id, mk(a!, line('4', 2.5, 40))], // cover, under
      [b!.id, mk(b!, line('4', 3.5, 36.5))], // loss, over
      [c!.id, mk(c!, line('4', 3, 37))], // push, push
      [d!.id, null], // no line listed
      [CAR.id, oddsFromEspn(NEXT, CAR, T)], // upcoming, unsettled
    ])
    const r = buildOddsResponse(2026, [CAR, d!, c!, b!, a!], byId, T)
    expect(r.games.map((g) => g.gameId)).toEqual([a!.id, b!.id, c!.id, CAR.id])
    expect(r.ats).toEqual({ wins: 1, losses: 1, pushes: 1 })
    expect(r.totals).toEqual({ over: 1, under: 1, push: 1 })
    expect(recordText(r)).toEqual({ ats: '1-1-1', ou: '1-1-1' })
    expect(oddsResponseSchema.safeParse(r).success).toBe(true)
  })

  it('schema round-trip through JSON, and the empty response is valid', () => {
    const r = buildOddsResponse(2026, games, new Map([[KC.id, oddsFromEspn(PAST, KC, T)]]), T)
    const back = oddsResponseSchema.safeParse(JSON.parse(JSON.stringify(r)))
    expect(back.success && back.data).toEqual(r)
    expect(r.ats).toEqual({ wins: 1, losses: 0, pushes: 0 })
    expect(oddsResponseSchema.safeParse(emptyOddsResponse(2026, T)).success).toBe(true)
    expect(oddsResponseSchema.safeParse({ ...r, games: [{ ...r.games[0], result: { ats: 'win' } }] }).success).toBe(false)
  })
})

describe('formatting', () => {
  it('spread and summary text', () => {
    expect(spreadText(line('4', 3.5, null))).toBe('CIN -3.5')
    expect(spreadText(line(null, 0, null))).toBe('PK')
    expect(lineSummary(line('12', 1.5, 49.5))).toBe('KC -1.5 · O/U 49.5')
    expect(lineSummary(line(null, null, 41))).toBe('O/U 41')
  })
})

describe('/api/odds fixtures and helpers', () => {
  it('serves odds.json for regular-week', async () => {
    const res = await app.request('http://localhost/api/odds?sim=regular-week', {}, {})
    expect(res.status).toBe(200)
    const body = oddsResponseSchema.parse(await res.json())
    expect(body.games.map((g) => g.details)).toEqual(['KC -1.5', 'CIN -3.5'])
  })
  it('fixture without odds.json -> empty season, not 404', async () => {
    const res = await app.request('http://localhost/api/odds?sim=gameday-live-halftime', {}, {})
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ season: 2026, games: [], ats: { wins: 0, losses: 0, pushes: 0 } })
  })
  it('mapLimit keeps order and caps concurrency', async () => {
    let inFlight = 0
    let peak = 0
    const out = await mapLimit([1, 2, 3, 4, 5, 6, 7, 8, 9], 4, async (n) => {
      inFlight++
      peak = Math.max(peak, inFlight)
      await new Promise((r) => setTimeout(r, 5))
      inFlight--
      return n * 2
    })
    expect(out).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18])
    expect(peak).toBe(4)
  })
})

describe('ESPN in-game odds feed (real capture, CIN @ CAR, Dec 20 2026, after the final)', () => {
  // ESPN listed "DraftKings - Live Odds" (priority 0, CAR -24.5 / 65.5 at the end) ahead of the
  // pregame "DraftKings" line (CIN -3.5 / 56.5). The kickoff line is the one to keep.
  const raw = J('espn-core-odds-401873129-final-with-live-2026-12-20.json')
  const car = games.find((g) => g.id === '401873129')

  it('keeps the pregame line, not the live one', () => {
    expect(car).toBeDefined()
    const final = { ...car!, state: 'post' as const, status: 'final' as const, awayScore: 20, homeScore: 45 }
    const o = oddsFromEspn(raw, final, T)!
    expect(o.provider).toBe('DraftKings')
    expect(o.close?.favoriteTeamId).toBe('4')
    expect(o.close?.spread).toBe(3.5)
    expect(o.close?.total).toBe(56.5)
    // 65 points on a 56.5 total is an over (the live feed's 65.5 made it an under).
    expect(o.result?.total).toBe('over')
    expect(o.result?.ats).toBe('loss')
  })

  it('still uses the live feed when it is the only one', () => {
    const onlyLive = { ...raw, items: raw.items.filter((i: { provider: { id: string } }) => i.provider.id === '200') }
    expect(oddsFromEspn(onlyLive, car!, T)?.provider).toBe('DraftKings - Live Odds')
  })
})
