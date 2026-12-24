import { describe, expect, it } from 'vitest'
import { needsTeam, resolveWelcomed, shouldShowWelcome, welcomeSteps } from './welcome'

describe('resolveWelcomed (first-run detection)', () => {
  it('uses a saved answer as is', () => {
    expect(resolveWelcomed({ welcomed: true }, false)).toBe(true)
    expect(resolveWelcomed({ welcomed: false }, true)).toBe(false)
  })
  it('treats settings saved by an older version (no welcomed key) as an existing user', () => {
    expect(resolveWelcomed({ timeZone: 'auto', zip: '45202' }, false)).toBe(true)
    expect(resolveWelcomed({}, false)).toBe(true)
  })
  it('treats a returning visitor with nothing saved as welcomed, a fresh device as new', () => {
    expect(resolveWelcomed(undefined, true)).toBe(true)
    expect(resolveWelcomed(undefined, false)).toBe(false)
    expect(resolveWelcomed(null, false)).toBe(false)
  })
})

describe('shouldShowWelcome', () => {
  const base = { welcomed: false, pathname: '/', storageOk: true }
  it('shows on a first launch', () => {
    expect(shouldShowWelcome(base)).toBe(true)
    expect(shouldShowWelcome({ ...base, pathname: '/schedule' })).toBe(true)
  })
  it('never shows once welcomed', () => {
    expect(shouldShowWelcome({ ...base, welcomed: true })).toBe(false)
  })
  it('never shows on the thank-you or privacy pages', () => {
    expect(shouldShowWelcome({ ...base, pathname: '/thanks' })).toBe(false)
    expect(shouldShowWelcome({ ...base, pathname: '/privacy' })).toBe(false)
    expect(shouldShowWelcome({ ...base, pathname: '/privacy/' })).toBe(false)
  })
  it('stays out of the way when storage does not work (it would come back every launch)', () => {
    expect(shouldShowWelcome({ ...base, storageOk: false })).toBe(false)
  })
})

describe('needsTeam', () => {
  it('asks on every page until a team is picked, except the tip and privacy pages', () => {
    for (const pathname of ['/', '/schedule', '/game/401873141', '/settings']) {
      expect(needsTeam({ teamPicked: false, pathname })).toBe(true)
      expect(needsTeam({ teamPicked: true, pathname })).toBe(false)
    }
    for (const pathname of ['/tip', '/thanks', '/privacy/']) expect(needsTeam({ teamPicked: false, pathname })).toBe(false)
  })
})

describe('welcomeSteps', () => {
  it('skips the alerts step on iPhone/iPad in the browser', () => {
    expect(welcomeSteps({ platform: 'ios', installed: false })).toEqual(['howto', 'intro'])
  })
  it('offers alerts from the Home Screen on iOS, and on Android and desktop', () => {
    expect(welcomeSteps({ platform: 'ios', installed: true })).toEqual(['howto', 'intro', 'alerts'])
    expect(welcomeSteps({ platform: 'android', installed: false })).toEqual(['howto', 'intro', 'alerts'])
    expect(welcomeSteps({ platform: 'desktop', installed: false })).toEqual(['howto', 'intro', 'alerts'])
  })
})
