import { useEffect, useState, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { qk } from '@/hooks/queries'
import { liveIntervalMs } from '@/lib/season'
import { MS } from '@/lib/time'
import type { Game, LiveGame } from '@/lib/types'
import type { FreshnessStatus } from '@/components/ui/FreshnessIndicator'

/** Re-render every `ms` and return the current time. */
export function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  )
}

/**
 * Polling cadence for a game's live feed. While in progress it follows liveIntervalMs
 * (20 s, 15 s red zone, 60 s breaks). Before kickoff it checks once a minute from 30 min
 * before kickoff so the page flips to live on its own. Otherwise no polling.
 */
export function pollIntervalFor(live: LiveGame | undefined, game: Game | null | undefined, now = Date.now()): number | false {
  const live_ = liveIntervalMs(live)
  if (live_) return live_
  const state = live?.state ?? game?.state
  if (state === 'pre' && game && game.timeValid && game.status === 'scheduled') {
    const t = Date.parse(game.date)
    if (now >= t - 30 * MS.minute && now <= t + 6 * MS.hour) return 60_000
  }
  return false
}

export interface LiveFor {
  live: LiveGame | undefined
  isLoading: boolean
  isError: boolean
  error: unknown
  refetch: () => void
  /** Client receive time of the last good response (ISO). */
  fetchedAt: string | null
  freshness: FreshnessStatus
  intervalMs: number | false
  /** 90 while polling; Infinity for finished/not-started games (no staleness). */
  staleAfterSec: number
}

/**
 * Live data for one game. Polls by game state; TanStack stops interval refetches while the
 * document is hidden (refetchIntervalInBackground false) and refetches on focus.
 */
export function useLiveFor(gameId: string | null | undefined, game?: Game | null, opts: { enabled?: boolean } = {}): LiveFor {
  const enabled = (opts.enabled ?? true) && !!gameId
  const q = useQuery({
    queryKey: qk.live(gameId ?? 'none'),
    queryFn: ({ signal }) => api.live(gameId!, signal),
    enabled,
    staleTime: 10 * MS.second,
    refetchInterval: (query) => pollIntervalFor(query.state.data, game),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: (count, err) => count < 2 && !(err instanceof Error && 'status' in err && (err as { status: number }).status === 429),
  })
  const online = useOnline()
  const now = useNow(5_000)
  const fetchedAt = q.dataUpdatedAt ? new Date(q.dataUpdatedAt).toISOString() : null
  const age = q.dataUpdatedAt ? (now - q.dataUpdatedAt) / 1000 : Infinity
  const intervalMs = pollIntervalFor(q.data, game, now)
  const staleAfterSec = intervalMs ? 90 : Infinity
  const freshness: FreshnessStatus = !online ? 'offline' : q.isError ? 'error' : age < staleAfterSec ? 'live' : 'stale'
  return {
    live: q.data,
    isLoading: enabled && q.isPending,
    isError: q.isError,
    error: q.error,
    refetch: () => void q.refetch(),
    fetchedAt,
    freshness,
    intervalMs,
    staleAfterSec,
  }
}
