import { describe, expect, it } from 'vitest'
import { ADS_CONFIG, resolveAdsOff, resolveProvider } from './config'
import { shouldRender, type SlotState } from './visibility'

describe('resolveProvider', () => {
  it('uses the config default when no override', () => {
    expect(resolveProvider({ configured: 'house' })).toBe('house')
    expect(ADS_CONFIG.provider).toBe('house')
  })
  it('env beats the default', () => {
    expect(resolveProvider({ configured: 'house', env: 'none' })).toBe('none')
    expect(resolveProvider({ configured: 'none', env: 'adsense' })).toBe('adsense')
  })
  it('ignores invalid env values', () => {
    expect(resolveProvider({ configured: 'house', env: 'bogus' })).toBe('house')
    expect(resolveProvider({ configured: 'house', env: '' })).toBe('house')
  })
  it('?ads=off beats env and default', () => {
    expect(resolveProvider({ configured: 'house', env: 'adsense', adsOff: true })).toBe('none')
  })
})

describe('resolveAdsOff', () => {
  it('?ads=off sets, ?ads=on clears, otherwise keeps the session flag', () => {
    expect(resolveAdsOff('?ads=off', false)).toBe(true)
    expect(resolveAdsOff('?ads=on', true)).toBe(false)
    expect(resolveAdsOff('', true)).toBe(true)
    expect(resolveAdsOff('?sim=live', false)).toBe(false)
  })
})

describe('config safety', () => {
  it('ships with no real network ids', () => {
    expect(ADS_CONFIG.adsense.client).toBeNull()
    expect(Object.values(ADS_CONFIG.adsense.slots).every((v) => v === null)).toBe(true)
  })
})

describe('shouldRender', () => {
  const base: SlotState = {
    provider: 'house',
    placementEnabled: true,
    userEnabled: true,
    reducedData: false,
    respectReducedData: true,
    consent: 'unknown',
    requireConsent: true,
    networkConfigured: false,
  }
  it('renders the house card by default, without consent', () => {
    expect(shouldRender(base)).toBe(true)
  })
  it('hides for provider none, disabled placement, or user toggle off', () => {
    expect(shouldRender({ ...base, provider: 'none' })).toBe(false)
    expect(shouldRender({ ...base, placementEnabled: false })).toBe(false)
    expect(shouldRender({ ...base, userEnabled: false })).toBe(false)
  })
  it('respects reduced data only when configured to', () => {
    expect(shouldRender({ ...base, reducedData: true })).toBe(false)
    expect(shouldRender({ ...base, reducedData: true, respectReducedData: false })).toBe(true)
  })
  it('adsense needs ids and (when required) granted consent', () => {
    const ad: SlotState = { ...base, provider: 'adsense' }
    expect(shouldRender({ ...ad, consent: 'granted' })).toBe(false)
    expect(shouldRender({ ...ad, networkConfigured: true })).toBe(false)
    expect(shouldRender({ ...ad, networkConfigured: true, consent: 'denied' })).toBe(false)
    expect(shouldRender({ ...ad, networkConfigured: true, consent: 'granted' })).toBe(true)
    expect(shouldRender({ ...ad, networkConfigured: true, requireConsent: false })).toBe(true)
  })
})
