import { describe, expect, it } from 'vitest'
import { prefersReducedMotion, routeTransition, supportsViewTransitionTypes, tabIndexFor } from './motion'

const TABS = ['/', '/schedule', '/game-center', '/standings', '/more'] as const

describe('tabIndexFor', () => {
  it('matches Home exactly and other tabs by prefix', () => {
    expect(tabIndexFor('/', TABS)).toBe(0)
    expect(tabIndexFor('/schedule', TABS)).toBe(1)
    expect(tabIndexFor('/standings', TABS)).toBe(3)
    expect(tabIndexFor('/more', TABS)).toBe(4)
    expect(tabIndexFor('/game/401', TABS)).toBe(-1)
    expect(tabIndexFor('/settings', TABS)).toBe(-1)
    expect(tabIndexFor('/schedules', TABS)).toBe(-1)
  })
})

describe('routeTransition', () => {
  const at = (pathname: string, index?: number) => ({ pathname, index })
  it('plays nothing on first load, same-path changes or reduced motion', () => {
    expect(routeTransition(undefined, at('/'), TABS, false)).toBeNull()
    expect(routeTransition(at('/schedule', 3), at('/schedule', 3), TABS, false)).toBeNull()
    expect(routeTransition(at('/'), at('/schedule'), TABS, true)).toBeNull()
  })
  it('slides sideways between tabs in tab order', () => {
    expect(routeTransition(at('/'), at('/standings'), TABS, false)).toBe('tab-forward')
    expect(routeTransition(at('/more'), at('/schedule'), TABS, false)).toBe('tab-back')
  })
  it('moves up going deeper and down going back in history', () => {
    expect(routeTransition(at('/schedule', 2), at('/game/1', 3), TABS, false)).toBe('push')
    expect(routeTransition(at('/game/1', 3), at('/schedule', 2), TABS, false)).toBe('pop')
    expect(routeTransition(at('/more'), at('/settings'), TABS, false)).toBe('push')
  })
})

describe('feature checks outside a browser', () => {
  it('report false instead of throwing', () => {
    expect(prefersReducedMotion()).toBe(false)
    expect(supportsViewTransitionTypes()).toBe(false)
  })
})
