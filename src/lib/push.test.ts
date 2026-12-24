import { describe, expect, it } from 'vitest'
import { base64UrlToUint8Array, deriveAlertsStatus, sameKey, needsRestore, type AlertsInputs } from './push'

describe('base64UrlToUint8Array', () => {
  it('decodes base64url without padding, including - and _', () => {
    expect(Array.from(base64UrlToUint8Array('AQID'))).toEqual([1, 2, 3])
    expect(Array.from(base64UrlToUint8Array('-_8'))).toEqual([0xfb, 0xff])
    expect(Array.from(base64UrlToUint8Array('AQ'))).toEqual([1])
    expect(Array.from(base64UrlToUint8Array('AQ=='))).toEqual([1])
    expect(base64UrlToUint8Array('').length).toBe(0)
  })

  it('decodes a 65-byte uncompressed P-256 VAPID key', () => {
    const bytes = new Uint8Array(65).map((_, i) => (i === 0 ? 4 : i * 3))
    const b64url = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    const out = base64UrlToUint8Array(b64url)
    expect(out.length).toBe(65)
    expect(out[0]).toBe(4)
    expect(Array.from(out)).toEqual(Array.from(bytes))
  })

  it('rejects garbage', () => {
    expect(() => base64UrlToUint8Array('not base64!')).toThrow()
    expect(() => base64UrlToUint8Array('A')).toThrow()
  })
})

describe('sameKey', () => {
  it('compares bytes and treats an unknown key as a match', () => {
    const k = new Uint8Array([1, 2, 3])
    expect(sameKey(new Uint8Array([1, 2, 3]).buffer, k)).toBe(true)
    expect(sameKey(new Uint8Array([1, 2, 4]).buffer, k)).toBe(false)
    expect(sameKey(new Uint8Array([1, 2]).buffer, k)).toBe(false)
    expect(sameKey(null, k)).toBe(true)
  })
})

describe('deriveAlertsStatus', () => {
  const base: AlertsInputs = { configEnabled: true, supported: true, platform: 'android', installed: false, permission: 'default', subscribed: false }

  it('waits for the server config, then respects it before anything on the device', () => {
    expect(deriveAlertsStatus({ ...base, configEnabled: null })).toBe('loading')
    expect(deriveAlertsStatus({ ...base, configEnabled: false, supported: false, permission: 'denied' })).toBe('unavailable')
  })

  it('asks iPhone users in the browser to add the app first, even though Safari reports no push support', () => {
    expect(deriveAlertsStatus({ ...base, platform: 'ios', supported: false })).toBe('ios-install')
    expect(deriveAlertsStatus({ ...base, platform: 'ios', installed: true, subscribed: false })).toBe('off')
    expect(deriveAlertsStatus({ ...base, platform: 'ios', installed: true, supported: false })).toBe('unsupported')
  })

  it('handles unsupported browsers and blocked notifications', () => {
    expect(deriveAlertsStatus({ ...base, supported: false })).toBe('unsupported')
    expect(deriveAlertsStatus({ ...base, permission: 'denied', subscribed: true })).toBe('denied')
  })

  it('is on only with a subscription and granted permission', () => {
    expect(deriveAlertsStatus({ ...base, subscribed: null })).toBe('loading')
    expect(deriveAlertsStatus({ ...base, subscribed: false, permission: 'granted' })).toBe('off')
    expect(deriveAlertsStatus({ ...base, subscribed: true, permission: 'granted' })).toBe('on')
    expect(deriveAlertsStatus({ ...base, subscribed: true, permission: 'default' })).toBe('off')
  })
})

describe('needsRestore', () => {
  const now = Date.parse('2026-12-20T12:00:00Z')
  it('does nothing when alerts are off', () => {
    expect(needsRestore({ teamId: '4', syncedTeamId: '4', endpoint: null, syncedAt: null, current: null, now })).toBe(false)
  })
  it('restores when the browser lost or changed the subscription', () => {
    expect(needsRestore({ teamId: '4', syncedTeamId: '4', endpoint: 'https://fcm.googleapis.com/a', syncedAt: '2026-12-20T00:00:00Z', current: null, now })).toBe(true)
    expect(needsRestore({ teamId: '4', syncedTeamId: '4', endpoint: 'https://fcm.googleapis.com/a', syncedAt: '2026-12-20T00:00:00Z', current: 'https://fcm.googleapis.com/b', now })).toBe(true)
  })
  it('refreshes the server copy weekly, not every launch', () => {
    expect(needsRestore({ teamId: '4', syncedTeamId: '4', endpoint: 'https://fcm.googleapis.com/a', syncedAt: '2026-12-19T00:00:00Z', current: 'https://fcm.googleapis.com/a', now })).toBe(false)
    expect(needsRestore({ teamId: '4', syncedTeamId: '4', endpoint: 'https://fcm.googleapis.com/a', syncedAt: '2026-12-10T00:00:00Z', current: 'https://fcm.googleapis.com/a', now })).toBe(true)
    expect(needsRestore({ teamId: '4', syncedTeamId: '4', endpoint: 'https://fcm.googleapis.com/a', syncedAt: null, current: 'https://fcm.googleapis.com/a', now })).toBe(true)
  })
  it('tells the server right away when the fan picked another team', () => {
    const same = { endpoint: 'https://fcm.googleapis.com/a', syncedAt: '2026-12-20T00:00:00Z', current: 'https://fcm.googleapis.com/a', now }
    expect(needsRestore({ ...same, teamId: '3', syncedTeamId: '4' })).toBe(true)
    expect(needsRestore({ ...same, teamId: '3', syncedTeamId: '3' })).toBe(false)
    expect(needsRestore({ ...same, endpoint: null, teamId: '3', syncedTeamId: '4' })).toBe(false) // alerts off
  })
})
