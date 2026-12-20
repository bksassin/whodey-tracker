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
 * Bengals points in a game, or null when they don't play or the score is missing. Used to buzz
 * once when a live update shows the Bengals scored.
 */
export function bengalsPoints(
  g: { home?: { id?: string } | null; away?: { id?: string } | null; homeScore?: number | null; awayScore?: number | null } | null | undefined,
  bengalsId: string,
): number | null {
  if (!g) return null
  const n = g.home?.id === bengalsId ? g.homeScore : g.away?.id === bengalsId ? g.awayScore : null
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

/** True when the Bengals' score went up between two updates of the same game. */
export function bengalsScored(prev: number | null, next: number | null): boolean {
  return prev != null && next != null && next > prev
}
