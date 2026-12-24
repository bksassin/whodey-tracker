// Haptics hook-up point. The web build stays silent (default no-op); a native shell (the Android
// Capacitor app) registers its implementation with setHapticsImpl, e.g. the Haptics plugin.

export type HapticKind = 'tap' | 'success' | 'warning'
export type HapticsImpl = (kind: HapticKind) => void | Promise<unknown>

let impl: HapticsImpl | null = null

/** Register (or clear, with null) the native haptics implementation. */
export function setHapticsImpl(fn: HapticsImpl | null): void {
  impl = typeof fn === 'function' ? fn : null
}

/** Fire a haptic if a native implementation is registered. Never throws, never rejects. */
export function haptic(kind: HapticKind): void {
  const f = impl
  if (!f) return
  try {
    const r = f(kind)
    if (r && typeof (r as Promise<unknown>).catch === 'function') (r as Promise<unknown>).catch(() => {})
  } catch {
    /* a failing native bridge must never break the UI */
  }
}

/**
 * The followed team's points in a game, or null when it doesn't play or the score is missing. Used
 * to buzz once when a live update shows that team scored.
 */
export function teamPoints(
  g: { home?: { id?: string } | null; away?: { id?: string } | null; homeScore?: number | null; awayScore?: number | null } | null | undefined,
  teamId: string,
): number | null {
  if (!g) return null
  const n = g.home?.id === teamId ? g.homeScore : g.away?.id === teamId ? g.awayScore : null
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

/** True when the team's score went up between two updates of the same game. */
export function teamScored(prev: number | null, next: number | null): boolean {
  return prev != null && next != null && next > prev
}
