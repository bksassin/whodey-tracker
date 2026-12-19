// Open-Meteo (free, no key; CC BY 4.0, attribution "Weather data by Open-Meteo.com").
// Forecast API covers about 16 days ahead (and recent past days); the archive API serves
// reanalysis for finished games (it lags real time by a few days).
import { fetchJson, type UpstreamEnv } from './http'

const FORECAST = 'https://api.open-meteo.com/v1/forecast'
const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive'

const COMMON = 'temperature_2m,apparent_temperature,precipitation,wind_speed_10m,wind_gusts_10m,relative_humidity_2m,weather_code'
const UNITS = 'temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=UTC'

export type OpenMeteoKind = 'forecast' | 'archive'

/** One UTC day (YYYY-MM-DD) of hourly values at lat/lon. */
export function openMeteoUrl(kind: OpenMeteoKind, lat: number, lon: number, day: string): string {
  const hourly = kind === 'forecast' ? `${COMMON},precipitation_probability` : COMMON
  const base = kind === 'forecast' ? FORECAST : ARCHIVE
  return `${base}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=${hourly}&${UNITS}&start_date=${day}&end_date=${day}`
}

export const openMeteo = {
  hourly: (env: UpstreamEnv, kind: OpenMeteoKind, lat: number, lon: number, day: string) => fetchJson(openMeteoUrl(kind, lat, lon, day), env),
}
