// Shared motion helpers: reduced-motion check, tab order, and view-transition types per navigation.

export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** Index of the tab a path belongs to ('/' exact, others by prefix), or -1. */
export function tabIndexFor(pathname: string, tabs: readonly string[]): number {
  return tabs.findIndex((t) => (t === '/' ? pathname === '/' : pathname === t || pathname.startsWith(`${t}/`)))
}

export interface NavPoint {
  pathname: string
  /** History index (TanStack's __TSR_index), when known. */
  index?: number
}

export type RouteTransition = 'tab-forward' | 'tab-back' | 'push' | 'pop'

/**
 * Which page transition to play, or null for none: first load, same path (search/hash only, like
 * Schedule's ?week= updates while scrolling) and reduced motion get none. Tab to tab slides
 * sideways in tab order; anything else moves up (forward) or down (back in history).
 */
export function routeTransition(from: NavPoint | undefined, to: NavPoint, tabs: readonly string[], reduced: boolean): RouteTransition | null {
  if (!from || reduced || from.pathname === to.pathname) return null
  const fi = tabIndexFor(from.pathname, tabs)
  const ti = tabIndexFor(to.pathname, tabs)
  if (fi >= 0 && ti >= 0 && fi !== ti) return ti > fi ? 'tab-forward' : 'tab-back'
  if (typeof from.index === 'number' && typeof to.index === 'number' && to.index < from.index) return 'pop'
  return 'push'
}

/** View transitions with types (Chrome 125+, Safari 18.2+). Without types we use the CSS fallback. */
export function supportsViewTransitionTypes(): boolean {
  try {
    return (
      typeof document !== 'undefined' &&
      typeof document.startViewTransition === 'function' &&
      typeof CSS !== 'undefined' &&
      CSS.supports('selector(:active-view-transition-type(a))')
    )
  } catch {
    return false
  }
}
