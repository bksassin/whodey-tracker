import { describe, expect, it } from 'vitest'
import { precipText, regionFromTimeZone, resolveRegion, resolveUnits, tempValue, windText } from './region'

describe('region', () => {
  it('treats US and territory zones as US, everything else as outside', () => {
    for (const tz of ['America/New_York', 'America/Indiana/Indianapolis', 'America/Kentucky/Louisville', 'Pacific/Honolulu', 'America/Puerto_Rico', 'US/Eastern'])
      expect(regionFromTimeZone(tz)).toBe('us')
    for (const tz of ['Australia/Sydney', 'Europe/London', 'America/Toronto', 'America/Mexico_City', 'Asia/Tokyo', 'America/Sao_Paulo'])
      expect(regionFromTimeZone(tz)).toBe('intl')
  })
  it('keeps UTC and Etc zones as US (no location signal)', () => {
    expect(regionFromTimeZone('UTC')).toBe('us')
    expect(regionFromTimeZone('Etc/GMT+5')).toBe('us')
  })
  it('lets the setting override detection, and units follow the region', () => {
    expect(resolveRegion('us', 'Europe/Berlin')).toBe('us')
    expect(resolveRegion('auto', 'Europe/Berlin')).toBe('intl')
    expect(resolveUnits('auto', 'intl')).toBe('metric')
    expect(resolveUnits('auto', 'us')).toBe('imperial')
    expect(resolveUnits('imperial', 'intl')).toBe('imperial')
  })
  it('converts weather values', () => {
    expect(tempValue(32, 'metric')).toBe(0)
    expect(tempValue(51, 'metric')).toBe(11)
    expect(tempValue(51.4, 'imperial')).toBe(51)
    expect(windText(9, 'metric')).toBe('14 km/h')
    expect(windText(9, 'imperial')).toBe('9 mph')
    expect(precipText(0.12, 'metric')).toBe('3 mm')
    expect(precipText(0.12, 'imperial')).toBe('0.12 in')
  })
})
