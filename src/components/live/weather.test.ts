import { describe, expect, it } from 'vitest'
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun, Wind } from 'lucide-react'
import type { KickoffWeather } from '@/lib/types'
import { venueLine, weatherDetails, weatherIcon, weatherKind, weatherSummary, winSplit } from './weather'

const base: KickoffWeather = {
  source: 'open-meteo',
  at: '2026-12-20T18:00:00.000Z',
  isForecast: true,
  tempF: 51,
  feelsLikeF: 43.1,
  precipPct: 0,
  precipIn: 0,
  windMph: 9.4,
  gustMph: 17.9,
  humidityPct: 47,
  code: 0,
  summary: 'Clear',
}

describe('weatherKind / weatherIcon', () => {
  it.each([
    [0, 'clear', Sun],
    [1, 'clear', Sun],
    [2, 'partly', CloudSun],
    [3, 'cloudy', Cloud],
    [45, 'fog', CloudFog],
    [48, 'fog', CloudFog],
    [53, 'rain', CloudRain],
    [61, 'rain', CloudRain],
    [66, 'rain', CloudRain],
    [81, 'rain', CloudRain],
    [71, 'snow', CloudSnow],
    [77, 'snow', CloudSnow],
    [86, 'snow', CloudSnow],
    [95, 'storm', CloudLightning],
    [99, 'storm', CloudLightning],
  ] as const)('code %i -> %s', (code, kind, icon) => {
    expect(weatherKind(code)).toBe(kind)
    expect(weatherIcon({ code, windMph: 5 })).toBe(icon)
  })

  it('shows wind for a dry, windy sky but not over precipitation', () => {
    expect(weatherKind(0, 22)).toBe('wind')
    expect(weatherIcon({ code: 3, windMph: 25 })).toBe(Wind)
    expect(weatherKind(61, 30)).toBe('rain')
    expect(weatherKind(0, 19)).toBe('clear')
  })

  it('falls back to cloud for a missing code', () => {
    expect(weatherKind(null)).toBe('cloudy')
    expect(weatherSummary(null)).toBe('Cloudy')
    expect(weatherSummary(3)).toBe('Overcast')
    expect(weatherSummary(73)).toBe('Snow')
  })
})

describe('weatherDetails', () => {
  it('builds the forecast line', () => {
    expect(weatherDetails(base).join(' · ')).toBe('Feels like 43° · Wind 9 mph, gusts 18 · 0% rain')
  })

  it('uses snow wording for snow codes and adds high humidity', () => {
    expect(weatherDetails({ ...base, code: 73, precipPct: 80, humidityPct: 88 })).toEqual(['Feels like 43°', 'Wind 9 mph, gusts 18', '80% snow', '88% humidity'])
  })

  it('omits null parts, equal feels-like, and gusts no stronger than the wind', () => {
    expect(weatherDetails({ ...base, feelsLikeF: 51.2, gustMph: 9, precipPct: null, precipIn: null })).toEqual(['Wind 9 mph'])
    expect(weatherDetails({ ...base, feelsLikeF: null, windMph: null, gustMph: null, precipPct: null, precipIn: null })).toEqual([])
    expect(weatherDetails({ ...base, windMph: 0.3, gustMph: 0.4 })).toContain('Calm')
  })

  it('uses measured amounts for archive conditions', () => {
    const archive = { ...base, isForecast: false, precipPct: null }
    expect(weatherDetails({ ...archive, precipIn: 0 })).toEqual(['Feels like 43°', 'Wind 9 mph, gusts 18'])
    expect(weatherDetails({ ...archive, precipIn: 0.12 })).toContain('0.12 in rain')
  })
})

describe('venueLine / winSplit', () => {
  it('describes the stadium', () => {
    expect(
      venueLine({ name: 'Bank of America Stadium', city: 'Charlotte', state: 'NC', roof: 'outdoor', surface: 'turf', lat: 0, lon: 0, timeZone: 'America/New_York' }),
    ).toBe('Bank of America Stadium · Charlotte, NC · outdoor turf')
    expect(venueLine({ name: 'Allegiant Stadium', city: 'Las Vegas', state: null, roof: 'dome', surface: null, lat: 0, lon: 0, timeZone: 'x' })).toBe('Allegiant Stadium · Las Vegas · dome')
  })

  it('normalises the bar when the predictor leaves room for a tie', () => {
    const s = winSplit({ source: 'espn-fpi', awayWinPct: 62, homeWinPct: 37.7, matchupQuality: 65.6 })
    expect(s.awayPct).toBe(62)
    expect(s.homePct).toBe(38)
    expect(s.awayShare).toBeCloseTo(62.19, 1)
  })
})

describe('weatherDetails in metric', () => {
  it('converts feels-like, wind, gusts and rain', () => {
    const w = { at: '2026-12-20T18:00:00Z', isForecast: false, code: 61, summary: 'Rain', tempF: 50, feelsLikeF: 43, windMph: 9, gustMph: 18, precipPct: null, precipIn: 0.12, humidityPct: null } as Parameters<typeof weatherDetails>[0]
    expect(weatherDetails(w, 'metric')).toEqual(['Feels like 6°', 'Wind 14 km/h, gusts 29', '3 mm rain'])
  })
})
