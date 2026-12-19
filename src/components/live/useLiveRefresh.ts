import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'

/**
 * "Refresh now" for one game's live feed: refetches every active /api/live query for the game
 * (any sim/replay variant, via the ['live', gameId] key prefix). Resolves when the fetch settles.
 */
export function useLiveRefresh(gameId: string | null | undefined): (() => Promise<void>) | undefined {
  const qc = useQueryClient()
  const refresh = useCallback(() => qc.refetchQueries({ queryKey: ['live', gameId ?? 'none'], type: 'active' }), [qc, gameId])
  return gameId ? refresh : undefined
}
