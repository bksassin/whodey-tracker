import { useEffect, useRef } from 'react'
import { bengalsPoints, bengalsScored, haptic } from '@/lib/haptics'
import { BENGALS_ID } from '@/lib/teams'
import type { LiveGame } from '@/lib/types'

/** One 'success' haptic when a live update shows the Bengals' score going up. Null-safe. */
export function useScoreHaptic(live: Pick<LiveGame, 'gameId' | 'state' | 'home' | 'away' | 'homeScore' | 'awayScore'> | null | undefined) {
  const pts = bengalsPoints(live, BENGALS_ID)
  const gameId = live?.gameId ?? null
  const isIn = live?.state === 'in'
  const prev = useRef<{ gameId: string | null; pts: number | null }>({ gameId, pts })
  useEffect(() => {
    const p = prev.current
    if (isIn && p.gameId === gameId && bengalsScored(p.pts, pts)) haptic('success')
    prev.current = { gameId, pts }
  }, [gameId, pts, isIn])
}
