// Pure math for pull-to-refresh (components/layout/PullToRefresh.tsx).

export const PTR_THRESHOLD = 64
export const PTR_MAX = 120
/** Movement (px) before a touch is classified as a pull or not. */
export const PTR_SLOP = 6

/**
 * Rubber-band resistance: follows the finger 1:1 at first, then flattens toward `max`.
 * d = max * dy / (dy + max). 137 px of finger travel reaches the 64 px threshold.
 */
export function resist(dy: number, max = PTR_MAX): number {
  if (!(dy > 0) || !(max > 0)) return 0
  if (!Number.isFinite(dy)) return max
  return (max * dy) / (dy + max)
}

/** 0..1 toward the threshold. */
export function pullProgress(distance: number, threshold = PTR_THRESHOLD): number {
  if (!(distance > 0) || !(threshold > 0)) return 0
  return Math.min(1, distance / threshold)
}

/** Releasing at or past the threshold refreshes. */
export function shouldRefresh(distance: number, threshold = PTR_THRESHOLD): boolean {
  return distance >= threshold
}

/**
 * Classify a gesture from its movement so far: 'pending' until it moves past the slop, then
 * 'pull' for a mostly-downward drag, 'ignore' for anything else (scrolling up, sideways swipes).
 */
export function classifyGesture(dx: number, dy: number, slop = PTR_SLOP): 'pending' | 'pull' | 'ignore' {
  if (Math.abs(dx) < slop && Math.abs(dy) < slop) return 'pending'
  return dy > 0 && dy >= Math.abs(dx) ? 'pull' : 'ignore'
}
