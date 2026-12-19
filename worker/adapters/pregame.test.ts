// Pre-game adapter tests: stadium table, venue resolution, weather planning, Open-Meteo hour
// selection (real captures, Dec 2026), WMO summaries, ESPN FPI predictor, schema round trip, route.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { STADIUMS, NEUTRAL_VENUES, neutralVenueByName } from '../data/stadiums'
import { buildPregame, emptyPregame, kickoffHour, planWeather, predictorFromEspn, venueForGame, weatherFromOpenMeteo, wmoSummary } from './pregame'
import { gamesFromSchedule } from './espn'
import { openMeteoUrl } from '../upstream/openmeteo'
import { pregameInfoSchema, venueInfoSchema } from '../../src/lib/schemas'
import { TTL } from '../services'
import type { Game } from '../../src/lib/types'
import app from '../index'

const dir = join(__dirname, '../../docs/research/samples')
const J = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'))
const games = gamesFromSchedule(J('espn-schedule-2026-reg.json'), 'reg')
const CAR = games.find((g) => g.id === '401873129')! // CIN @ CAR, Dec 20 18:00Z
const KC = games.find((g) => g.id === '401873119')! // KC @ CIN, final Dec 13 18:00Z
const at = (g: Game, patch: Partial<Game>): Game => ({ ...g, ...patch })

const ABBRS = 'ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WSH'.split(' ')

describe('stadium table', () => {
  it('has exactly the 32 ESPN abbreviations with valid facts', () => {
    expect(Object.keys(STADIUMS).sort()).toEqual([...ABBRS].sort())
    for (const v of [...Object.values(STADIUMS), ...NEUTRAL_VENUES.map((n) => n.venue)]) {
      expect(venueInfoSchema.safeParse(v).success).toBe(true)
      expect(v.lat).toBeGreaterThanOrEqual(-90)
      expect(v.lat).toBeLessThanOrEqual(90)
      expect(v.lon).toBeGreaterThanOrEqual(-180)
      expect(v.lon).toBeLessThanOrEqual(180)
      expect(() => new Intl.DateTimeFormat('en-US', { timeZone: v.timeZone })).not.toThrow()
    }
    for (const v of Object.values(STADIUMS)) {
      // Continental US box
      expect(v.lat).toBeGreaterThan(24)
      expect(v.lat).toBeLessThan(49)
      expect(v.lon).toBeGreaterThan(-125)
      expect(v.lon).toBeLessThan(-66)
    }
    expect(STADIUMS.LAC).toBe(STADIUMS.LAR)
    expect(STADIUMS.NYG).toBe(STADIUMS.NYJ)
    expect(STADIUMS.CIN).toMatchObject({ name: 'Paycor Stadium', lat: 39.0954, lon: -84.516, roof: 'outdoor', surface: 'turf' })
    const domes = Object.entries(STADIUMS).filter(([, v]) => v.roof === 'dome').map(([k]) => k).sort()
    expect(domes).toEqual(['DET', 'LAC', 'LAR', 'LV', 'MIN', 'NO'])
    const retract = Object.entries(STADIUMS).filter(([, v]) => v.roof === 'retractable').map(([k]) => k).sort()
    expect(retract).toEqual(['ARI', 'ATL', 'DAL', 'HOU', 'IND'])
  })

  it('matches international venues by ESPN name (accent-insensitive)', () => {
    expect(neutralVenueByName('Santiago Bernabéu')?.city).toBe('Madrid')
    expect(neutralVenueByName('Tottenham Hotspur Stadium')?.city).toBe('London')
    expect(neutralVenueByName('Some Other Field')).toBeNull()
  })
})

describe('venueForGame / planWeather', () => {
  it('home stadium for a normal game; international table or null for neutral sites', () => {
    expect(venueForGame(CAR)?.name).toBe('Bank of America Stadium')
    const madrid = at(CAR, { neutralSite: true, venue: { name: 'Santiago Bernabéu', city: 'Madrid', country: 'Spain' } })
    expect(venueForGame(madrid)?.roof).toBe('retractable')
    expect(venueForGame(at(CAR, { neutralSite: true, venue: { name: 'Unknown Park' } }))).toBeNull()
  })

  const now = Date.parse('2026-12-19T12:00:00Z')
  it('forecast for an upcoming outdoor game, archive for a final', () => {
    expect(planWeather(CAR, venueForGame(CAR), now)).toEqual({ fetch: 'forecast', day: '2026-12-20', note: null })
    expect(planWeather(KC, venueForGame(KC), now)).toMatchObject({ fetch: 'archive', day: '2026-12-13' })
  })
  it('skips domes, far-off kickoffs, unknown venues and TBD kickoffs; fetches retractable with a note', () => {
    expect(planWeather(CAR, STADIUMS.DET!, now)).toEqual({ fetch: null, day: null, note: 'Indoors at Ford Field' })
    expect(planWeather(at(CAR, { date: '2027-01-10T18:00:00.000Z' }), STADIUMS.CAR!, now).note).toBe('Forecast opens about two weeks before kickoff')
    expect(planWeather(CAR, null, now).fetch).toBeNull()
    expect(planWeather(at(CAR, { timeValid: false }), STADIUMS.CAR!, now).note).toBe('Kickoff time not set yet')
    expect(planWeather(CAR, STADIUMS.IND!, now)).toMatchObject({ fetch: 'forecast', note: 'Roof may be closed at Lucas Oil Stadium: showing outdoor conditions' })
  })
  it('kickoff hour floors to the UTC hour and the forecast URL asks for that UTC day', () => {
    expect(kickoffHour('2026-12-27T01:15:00.000Z')).toBe('2026-12-27T01:00:00.000Z')
    const u = openMeteoUrl('forecast', 35.2258, -80.8528, '2026-12-20')
    expect(u).toContain('timezone=UTC')
    expect(u).toContain('precipitation_probability')
    expect(u).toContain('start_date=2026-12-20&end_date=2026-12-20')
    expect(openMeteoUrl('archive', 1, 2, '2026-12-13')).not.toContain('precipitation_probability')
  })
})

describe('weatherFromOpenMeteo', () => {
  it('forecast capture (America/New_York local times): picks 13:00 local = 18:00Z', () => {
    const w = weatherFromOpenMeteo(J('openmeteo-charlotte-kickoff-2026-12-20.json'), CAR.date, true)!
    expect(w).toMatchObject({ at: '2026-12-20T18:00:00.000Z', isForecast: true, tempF: 51, feelsLikeF: 43.1, precipPct: 0, windMph: 9.4, gustMph: 17.9, code: 0, summary: 'Clear' })
  })
  it('archive capture in mm converts to inches and has no probability', () => {
    const w = weatherFromOpenMeteo(J('openmeteo-archive-paycor-2026-12-13.json'), KC.date, false)!
    expect(w).toMatchObject({ at: '2026-12-13T18:00:00.000Z', isForecast: false, tempF: 46.4, precipPct: null, precipIn: 0, windMph: 5.1, code: null, summary: 'Conditions not reported' })
  })
  it('UTC archive capture: full hour', () => {
    const w = weatherFromOpenMeteo(J('openmeteo-archive-paycor-utc-2026-12-13.json'), '2026-12-13T18:30:00.000Z', false)!
    expect(w).toMatchObject({ tempF: 46.4, humidityPct: 92, code: 3, summary: 'Overcast' })
  })
  it('null when the hour is missing or all-null', () => {
    expect(weatherFromOpenMeteo(J('openmeteo-charlotte-kickoff-2026-12-20.json'), '2026-12-22T18:00:00Z', true)).toBeNull()
    expect(weatherFromOpenMeteo({ hourly: { time: ['2026-12-13T18:00'], temperature_2m: [null] } }, KC.date, false)).toBeNull()
  })
  it('WMO summaries', () => {
    expect(wmoSummary(61)).toBe('Light rain')
    expect(wmoSummary(3)).toBe('Overcast')
    expect(wmoSummary(75)).toBe('Heavy snow')
    expect(wmoSummary(42)).toBe('Conditions not reported')
  })
})

describe('predictorFromEspn', () => {
  const raw = J('espn-core-predictor-401873129.json')
  it('reads gameProjection and matchupQuality (CAR home 37.7, CIN away 62.0)', () => {
    expect(predictorFromEspn(raw, CAR)).toEqual({ source: 'espn-fpi', homeWinPct: 37.7, awayWinPct: 62, matchupQuality: 65.6 })
  })
  it('swaps sides when the payload is reversed, null when missing', () => {
    const swapped = { homeTeam: raw.awayTeam, awayTeam: raw.homeTeam }
    expect(predictorFromEspn(swapped, CAR)?.homeWinPct).toBe(37.7)
    expect(predictorFromEspn({}, CAR)).toBeNull()
  })
})

describe('PregameInfo', () => {
  it('round-trips through the schema', () => {
    const venue = venueForGame(CAR)
    const plan = planWeather(CAR, venue, Date.parse('2026-12-19T12:00:00Z'))
    const info = buildPregame(
      CAR,
      plan,
      venue,
      {
        weather: weatherFromOpenMeteo(J('openmeteo-charlotte-kickoff-2026-12-20.json'), CAR.date, true),
        weatherFailed: false,
        predictor: predictorFromEspn(J('espn-core-predictor-401873129.json'), CAR),
      },
      '2026-12-19T12:00:00.000Z',
    )
    const r = pregameInfoSchema.safeParse(JSON.parse(JSON.stringify(info)))
    expect(r.success).toBe(true)
    expect(pregameInfoSchema.safeParse(emptyPregame('1', 'x')).success).toBe(true)
    expect(buildPregame(CAR, plan, venue, { weather: null, weatherFailed: true, predictor: null }, 'x').weatherNote).toBe('Weather unavailable')
  })
  it('TTL: final 7 d (1 d while archive pending), within 48 h 30 min, further 3 h, degraded 5 min', () => {
    const now = Date.parse('2026-12-19T12:00:00Z')
    const ok = { degraded: false, weatherPending: false }
    expect(TTL.pregame(KC, ok, now)).toBe(7 * 86400)
    expect(TTL.pregame(KC, { ...ok, weatherPending: true }, now)).toBe(86400)
    expect(TTL.pregame(CAR, ok, now)).toBe(1800)
    expect(TTL.pregame(at(CAR, { date: '2026-12-28T18:00:00Z' }), ok, now)).toBe(3 * 3600)
    expect(TTL.pregame(CAR, { ...ok, degraded: true }, now)).toBe(300)
  })
})

describe('GET /api/pregame fixtures', () => {
  it('serves the fixture for its game and an empty answer for others', async () => {
    const a = await app.request('http://localhost/api/pregame/401873129?sim=gameday-pregame&simShift=0')
    expect(a.status).toBe(200)
    const body = (await a.json()) as { predictor: { awayWinPct: number } }
    expect(pregameInfoSchema.safeParse(body).success).toBe(true)
    expect(body.predictor.awayWinPct).toBe(62)
    const b = await (await app.request('http://localhost/api/pregame/401873145?sim=gameday-pregame')).json()
    expect(b).toMatchObject({ eventId: '401873145', weather: null, weatherNote: 'No test data for this game' })
    const c = (await (await app.request('http://localhost/api/pregame/401873129?sim=offseason-march')).json()) as { eventId: string }
    expect(c.eventId).toBe('401873129')
    expect((await app.request('http://localhost/api/pregame/abc')).status).toBe(400)
  })
})
