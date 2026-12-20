import { useState } from 'react'

/**
 * Class for content that replaces a loading skeleton: a short fade-in, only when this mount
 * started out loading (cached data shows at once, no fade). Opacity only; off under reduced motion.
 */
export function useFadeInAfterLoad(loading: boolean): string | undefined {
  const [startedLoading] = useState(loading)
  return startedLoading && !loading ? 'animate-content-in' : undefined
}
