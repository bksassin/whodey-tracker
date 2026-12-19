// Pure functions for GET /api/pregame/:eventId: game → curated venue, weather plan,
// Open-Meteo hourly JSON → KickoffWeather for the kickoff hour, ESPN core predictor → Predictor.
// Shapes verified against docs/research/samples/openmeteo-charlotte-kickoff-2026-12-20.json,
// openmeteo-archive-paycor-2026-12-13.json, openmeteo-archive-paycor-utc-2026-12-13.json and
// espn-core-predictor-401873129.json (Dec 2026).
import type { Game, KickoffWeather, Predictor, PregameInfo, VenueInfo } from '../../src/lib/types'
import { STADIUMS, neutralVenueByName } from '../data/stadiums'
import { arr, num, str, type Raw } from './util'
import type { OpenMeteoKind } from '../upstream/openmeteo'

const HOUR = 3600_000
const DAY = 24 * HOUR
/** Open-Meteo forecasts reach about 16 days; we ask only within 15. */
export const FORECAST_HORIZON_DAYS = 15

const WMO: Record<number, string> = {
  0: 'Clear',
  1: 'Mostly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Freezing fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  56: 'Light freezing drizzle',
  57: 'Freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Light showers',
  81: 'Showers',
  82: 'Heavy showers',
  85: 'Light snow showers',
  86: 'Snow showers',
  95: 'Thunderstorms',
  96: 'Thunderstorms with hail',
  99: 'Thunderstorms with heavy hail',
}

/** Plain-English summary for a WMO weather code. */
export function wmoSummary(code: number | null): string {
  if (code == null) return 'Conditions not reported'
  return WMO[code] ?? 'Conditions not reported'
}

/** Curated venue: international table by ESPN venue name for neutral sites, else the home team's stadium. */
export function venueForGame(game: Pick<Game, 'home' | 'neutralSite' | 'venue'>): VenueInfo | null {
  if (game.neutralSite) return neutralVenueByName(game.venue?.name)
  return STADIUMS[game.home.abbr] ?? null
}

/** The UTC hour containing `kickoff`, as full ISO. */
export function kickoffHour(kickoff: string): string {
  const t = Date.parse(kickoff)
  return new Date(Math.floor(t / HOUR) * HOUR).toISOString()
}

export interface WeatherPlan {
  /** Which Open-Meteo API to call, or null to skip the call. */
  fetch: OpenMeteoKind | null
  /** UTC day (YYYY-MM-DD) to request. */
  day: string | null
  note: string | null
}

/** Decide whether and how to fetch weather for this game. */
export function planWeather(game: Pick<Game, 'state' | 'date' | 'timeValid'>, venue: VenueInfo | null, now: number): WeatherPlan {
  if (!game.timeValid) return { fetch: null, day: null, note: 'Kickoff time not set yet' }
  if (!venue) return { fetch: null, day: null, note: 'Weather unavailable for this venue' }
  if (venue.roof === 'dome') return { fetch: null, day: null, note: `Indoors at ${venue.name}` }
  const kickoff = Date.parse(game.date)
  if (game.state !== 'post' && kickoff - now > FORECAST_HORIZON_DAYS * DAY)
    return { fetch: null, day: null, note: 'Forecast opens about two weeks before kickoff' }
  const note = venue.roof === 'retractable' ? `Roof may be closed at ${venue.name}: showing outdoor conditions` : null
  return { fetch: game.state === 'post' ? 'archive' : 'forecast', day: kickoffHour(game.date).slice(0, 10), note }
}

const round = (x: number | null, d: number) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d)

/**
 * Values for the hour containing `kickoff`. Hourly `time` is local to the response's
 * `utc_offset_seconds` (0 when requested with timezone=UTC). Precipitation in mm is converted
 * to inches. Null when the hour is missing or every value at it is null (archive not ready yet).
 */
export function weatherFromOpenMeteo(raw: Raw, kickoff: string, isForecast: boolean): KickoffWeather | null {
  const h = raw?.hourly
  const times = arr(h?.time)
  const offset = num(raw?.utc_offset_seconds) ?? 0
  const target = Date.parse(kickoffHour(kickoff))
  const i = times.findIndex((t) => {
    const s = str(t)
    return s != null && Date.parse(`${s.length === 16 ? `${s}:00` : s}Z`) - offset * 1000 === target
  })
  if (i < 0) return null
  const at = (k: string) => num(arr(h?.[k])[i])
  const mm = String(raw?.hourly_units?.precipitation ?? '').toLowerCase() === 'mm'
  const precipRaw = at('precipitation')
  const code = at('weather_code')
  const w: KickoffWeather = {
    source: 'open-meteo',
    at: new Date(target).toISOString(),
    isForecast,
    tempF: round(at('temperature_2m'), 1),
    feelsLikeF: round(at('apparent_temperature'), 1),
    precipPct: isForecast ? round(at('precipitation_probability'), 0) : null,
    precipIn: round(precipRaw == null ? null : mm ? precipRaw / 25.4 : precipRaw, 2),
    windMph: round(at('wind_speed_10m'), 1),
    gustMph: round(at('wind_gusts_10m'), 1),
    humidityPct: round(at('relative_humidity_2m'), 0),
    code: code == null ? null : Math.round(code),
    summary: wmoSummary(code == null ? null : Math.round(code)),
  }
  const values = [w.tempF, w.feelsLikeF, w.precipPct, w.precipIn, w.windMph, w.gustMph, w.humidityPct, w.code]
  return values.every((v) => v == null) ? null : w
}

function statOf(side: Raw, name: string): number | null {
  return num(arr(side?.statistics).find((s: Raw) => s?.name === name)?.value)
}
const teamIdOf = (side: Raw) => str(side?.team?.$ref)?.match(/\/teams\/(\d+)/)?.[1] ?? null

/**
 * ESPN FPI matchup predictor. `homeTeam`/`awayTeam` each carry `gameProjection` (win %);
 * `matchupQuality` is on both (read from home). Team refs are checked against the game so a
 * swapped payload is corrected. Null when either projection is missing.
 */
export function predictorFromEspn(raw: Raw, game: Pick<Game, 'home' | 'away'>): Predictor | null {
  let home = raw?.homeTeam
  let away = raw?.awayTeam
  if (teamIdOf(home) === game.away.id && teamIdOf(away) === game.home.id) [home, away] = [away, home]
  const hp = statOf(home, 'gameProjection')
  const ap = statOf(away, 'gameProjection')
  if (hp == null || ap == null) return null
  return {
    source: 'espn-fpi',
    homeWinPct: round(hp, 1)!,
    awayWinPct: round(ap, 1)!,
    matchupQuality: round(statOf(home, 'matchupQuality') ?? statOf(away, 'matchupQuality'), 1),
  }
}

export interface PregameParts {
  weather: KickoffWeather | null
  /** True when a weather call was planned but failed or returned nothing. */
  weatherFailed: boolean
  predictor: Predictor | null
}

export function buildPregame(game: Game, plan: WeatherPlan, venue: VenueInfo | null, parts: PregameParts, fetchedAt: string): PregameInfo {
  return {
    eventId: game.id,
    kickoff: game.timeValid ? game.date : null,
    venue,
    weather: parts.weather,
    weatherNote: parts.weatherFailed ? 'Weather unavailable' : plan.note,
    predictor: parts.predictor,
    fetchedAt,
  }
}

/** A PregameInfo with nothing known (used for fixtures that do not cover the game). */
export function emptyPregame(eventId: string, fetchedAt: string, note = 'Weather unavailable'): PregameInfo {
  return { eventId, kickoff: null, venue: null, weather: null, weatherNote: note, predictor: null, fetchedAt }
}
