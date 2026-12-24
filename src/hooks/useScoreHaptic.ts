import { useEffect, useRef } from 'react'
import { haptic, teamPoints, teamScored } from '@/lib/haptics'
import type { LiveGame } from '@/lib/types'
import { useMyTeamId } from './useMyTeam'

/** One 'success' haptic when a live update shows the followed team's score going up. Null-safe. */
export function useScoreHaptic(live: Pick<LiveGame, 'gameId' | 'state' | 'home' | 'away' | 'homeScore' | 'awayScore'> | null | undefined) {
  const pts = teamPoints(live, useMyTeamId())
  const gameId = live?.gameId ?? null
  const isIn = live?.state === 'in'
  const prev = useRef<{ gameId: string | null; pts: number | null }>({ gameId, pts })
  useEffect(() => {
    const p = prev.current
    if (isIn && p.gameId === gameId && teamScored(p.pts, pts)) haptic('success')
    prev.current = { gameId, pts }
  }, [gameId, pts, isIn])
}
