import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun, Wind, type LucideIcon } from 'lucide-react'
import type { KickoffWeather, Predictor, RoofType, VenueInfo } from '@/lib/types'
import { precipText, tempValue, windValue, type Units } from '@/lib/region'

export type WeatherKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm' | 'wind'

/** Sustained wind (mph) at which a dry sky shows the wind icon instead of sun/cloud. */
export const WINDY_MPH = 20

/** WMO weather code (Open-Meteo) to an icon family. Strong wind wins over a dry sky. */
export function weatherKind(code: number | null, windMph: number | null = null): WeatherKind {
  const dry = code == null || code <= 3
  if (dry && windMph != null && windMph >= WINDY_MPH) return 'wind'
  if (code == null) return 'cloudy'
  if (code <= 1) return 'clear'
  if (code === 2) return 'partly'
  if (code === 3) return 'cloudy'
  if (code === 45 || code === 48) return 'fog'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 95) return 'storm'
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain'
  return 'cloudy'
}

export const WEATHER_ICONS: Record<WeatherKind, LucideIcon> = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
  wind: Wind,
}

export function weatherIcon(w: Pick<KickoffWeather, 'code' | 'windMph'>): LucideIcon {
  return WEATHER_ICONS[weatherKind(w.code, w.windMph)]
}

/** Fallback summary when the worker sent none (it normally does). */
export function weatherSummary(code: number | null): string {
  const map: Record<WeatherKind, string> = {
    clear: 'Clear',
    partly: 'Partly cloudy',
    cloudy: 'Cloudy',
    fog: 'Fog',
    rain: 'Rain',
    snow: 'Snow',
    storm: 'Thunderstorms',
    wind: 'Windy',
  }
  if (code === 1) return 'Mainly clear'
  if (code === 3) return 'Overcast'
  return map[weatherKind(code)]
}

const r = (n: number) => Math.round(n)

/** "Feels like 43° · Wind 9 mph, gusts 18 · 0% rain" (null parts left out; humidity only when 70% or more). */
export function weatherDetails(w: KickoffWeather, units: Units = 'imperial'): string[] {
  const parts: string[] = []
  const snow = weatherKind(w.code) === 'snow'
  const precipWord = snow ? 'snow' : 'rain'
  if (w.feelsLikeF != null && (w.tempF == null || tempValue(w.feelsLikeF, units) !== tempValue(w.tempF, units))) parts.push(`Feels like ${tempValue(w.feelsLikeF, units)}°`)
  if (w.windMph != null) {
    const wind = windValue(w.windMph, units)
    const unit = units === 'metric' ? 'km/h' : 'mph'
    const gust = w.gustMph != null ? windValue(w.gustMph, units) : null
    if (wind === 0) parts.push('Calm')
    else parts.push(`Wind ${wind} ${unit}${gust != null && gust > wind ? `, gusts ${gust}` : ''}`)
  }
  if (w.precipPct != null) parts.push(`${r(w.precipPct)}% ${precipWord}`)
  else if (w.precipIn != null && w.precipIn > 0) parts.push(`${w.precipIn < 0.01 ? 'Trace of' : precipText(w.precipIn, units)} ${precipWord}`)
  if (w.humidityPct != null && w.humidityPct >= 70) parts.push(`${r(w.humidityPct)}% humidity`)
  return parts
}

export function roofWords(roof: RoofType): string {
  return roof === 'dome' ? 'dome' : roof === 'retractable' ? 'retractable roof' : 'outdoor'
}

/** "Bank of America Stadium · Charlotte, NC · outdoor turf" */
export function venueLine(v: VenueInfo): string {
  const place = `${v.city}${v.state ? `, ${v.state}` : ''}`
  const kind = `${roofWords(v.roof)}${v.surface ? ` ${v.surface}` : ''}`
  return [v.name, place, kind].filter(Boolean).join(' · ')
}

export interface WinSplit {
  awayPct: number
  homePct: number
  /** Share of the bar for the away side, 0-100 (normalised so the two halves fill it). */
  awayShare: number
}

export function winSplit(p: Predictor): WinSplit {
  const total = p.awayWinPct + p.homeWinPct
  return {
    awayPct: r(p.awayWinPct),
    homePct: r(p.homeWinPct),
    awayShare: total > 0 ? (p.awayWinPct / total) * 100 : 50,
  }
}
