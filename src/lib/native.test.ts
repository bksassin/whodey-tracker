import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE, backAction, canDownloadFiles, deriveNativeAlertsStatus, inAppPath, isNative, publicUrl, SITE_ORIGIN } from './native'

describe('isNative', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is false on the website (and in tests), so the API stays same-origin', () => {
    expect(isNative()).toBe(false)
    expect(API_BASE).toBe('')
    expect(canDownloadFiles()).toBe(true)
  })

  it("follows Capacitor's bridge global", () => {
    vi.stubGlobal('window', { Capacitor: { isNativePlatform: () => true } })
    expect(isNative()).toBe(true)
    expect(canDownloadFiles()).toBe(false)
    vi.stubGlobal('window', { Capacitor: { isNativePlatform: () => false } })
    expect(isNative()).toBe(false)
    vi.stubGlobal('window', {})
    expect(isNative()).toBe(false)
    vi.stubGlobal('window', {
      Capacitor: {
        isNativePlatform: () => {
          throw new Error('boom')
        },
      },
    })
    expect(isNative()).toBe(false)
  })
})

describe('inAppPath', () => {
  it('keeps app paths', () => {
    expect(inAppPath('/game/401873129')).toBe('/game/401873129')
    expect(inAppPath('/settings#alerts')).toBe('/settings#alerts')
    expect(inAppPath('/')).toBe('/')
  })

  it('turns links to the public site into paths', () => {
    expect(inAppPath(`${SITE_ORIGIN}/game/1?tab=plays`)).toBe('/game/1?tab=plays')
    expect(inAppPath(SITE_ORIGIN)).toBe('/')
  })

  it('rejects other sites, protocol-relative URLs and junk', () => {
    expect(inAppPath('https://evil.example/game/1')).toBeNull()
    expect(inAppPath('http://whodey-tracker.web.app/game/1')).toBeNull()
    expect(inAppPath('//evil.example/x')).toBeNull()
    expect(inAppPath('/\\evil.example')).toBeNull()
    expect(inAppPath('javascript:alert(1)')).toBeNull()
    expect(inAppPath('game/1')).toBeNull()
    expect(inAppPath('')).toBeNull()
    expect(inAppPath(undefined)).toBeNull()
    expect(inAppPath(42)).toBeNull()
    expect(inAppPath('/' + 'a'.repeat(3000))).toBeNull()
  })
})

describe('publicUrl', () => {
  it('points a page at the public site', () => {
    expect(publicUrl('/game/1')).toBe('https://whodey-tracker.web.app/game/1')
    expect(publicUrl('game/1')).toBe('https://whodey-tracker.web.app/game/1')
    expect(publicUrl('/', 'https://x.test')).toBe('https://x.test/')
  })
})

describe('backAction', () => {
  it('closes an open sheet first', () => {
    expect(backAction({ dialogOpen: true, pathname: '/', canGoBack: false })).toBe('close-dialog')
  })
  it('exits on Home', () => {
    expect(backAction({ dialogOpen: false, pathname: '/', canGoBack: true })).toBe('exit')
  })
  it('goes back elsewhere, or Home when there is no history (opened from an alert)', () => {
    expect(backAction({ dialogOpen: false, pathname: '/schedule', canGoBack: true })).toBe('back')
    expect(backAction({ dialogOpen: false, pathname: '/game/1', canGoBack: false })).toBe('home')
  })
})

describe('deriveNativeAlertsStatus', () => {
  const base = { permission: 'granted', channelBlocked: false, token: null } as const

  it('loads until permission and channel are known', () => {
    expect(deriveNativeAlertsStatus({ ...base, permission: null })).toBe('loading')
    expect(deriveNativeAlertsStatus({ ...base, channelBlocked: null })).toBe('loading')
  })
  it('is denied when notifications are blocked or the channel is off', () => {
    expect(deriveNativeAlertsStatus({ ...base, permission: 'denied', token: 't' })).toBe('denied')
    expect(deriveNativeAlertsStatus({ ...base, channelBlocked: true, token: 't' })).toBe('denied')
  })
  it('is on only with a saved token and permission', () => {
    expect(deriveNativeAlertsStatus({ ...base, token: 't' })).toBe('on')
    expect(deriveNativeAlertsStatus(base)).toBe('off')
    expect(deriveNativeAlertsStatus({ ...base, permission: 'prompt', token: 't' })).toBe('off')
    expect(deriveNativeAlertsStatus({ ...base, permission: 'prompt-with-rationale' })).toBe('off')
  })
})
