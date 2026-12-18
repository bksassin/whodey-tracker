import { useMemo } from 'react'
import { useSearch } from '@tanstack/react-router'
import { replayFromSearch, type ReplaySearch, type ReplayState } from '@/lib/replay'

/** The active REPLAY setting from the URL (src/lib/replay.ts), or null. */
export function useReplay(): ReplayState | null {
  const s = useSearch({ strict: false }) as ReplaySearch
  const { replay, replayStart, replaySpeed, replayAt } = s
  return useMemo(
    () => replayFromSearch({ replay, replayStart, replaySpeed, replayAt }),
    [replay, replayStart, replaySpeed, replayAt],
  )
}
