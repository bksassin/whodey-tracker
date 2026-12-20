// Pure math for count/roll number animations (see hooks/useAnimatedNumber.ts).

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3)

export interface Tween {
  from: number
  to: number
  /** performance.now() at start, ms. */
  start: number
  duration: number
}

export const isFiniteNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

function roundTo(n: number, decimals: number): number {
  const f = Math.pow(10, Math.max(0, Math.min(6, Math.floor(decimals))))
  return Math.round(n * f) / f
}

/**
 * The value to draw at `now`. Monotonic from `from` to `to` (no overshoot), rounded to `decimals`
 * while running, and exactly `to` once done (or when the input is unusable).
 */
export function tweenValue(tw: Tween, now: number, decimals = 0): { value: number; done: boolean } {
  const { from, to, start, duration } = tw
  if (!isFiniteNumber(to)) return { value: to, done: true }
  if (!isFiniteNumber(from) || !(duration > 0) || from === to) return { value: to, done: true }
  const t = (now - start) / duration
  if (!(t < 1)) return { value: to, done: true } // also catches NaN
  if (t <= 0) return { value: roundTo(from, decimals), done: false }
  const raw = from + (to - from) * easeOutCubic(t)
  const v = roundTo(raw, decimals)
  // Rounding can never step past the target.
  const clamped = to > from ? Math.min(v, to) : Math.max(v, to)
  return { value: clamped, done: false }
}

/** Longer rolls for bigger jumps, within [min, max] ms. */
export function rollDuration(from: number, to: number, min = 350, max = 800): number {
  if (!isFiniteNumber(from) || !isFiniteNumber(to)) return 0
  const d = Math.abs(to - from)
  return Math.round(Math.min(max, min + d * 40))
}
