import { useEffect, useState, useSyncExternalStore } from 'react'
import { keepPreviousData, useQuery, type Query } from '@tanstack/react-query'
import { api, ApiRequestError } from '@/lib/api'
import { qk } from '@/hooks/queries'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { liveIntervalMs } from '@/lib/season'
import { MS } from '@/lib/time'
import type { Game, LiveGame } from '@/lib/types'
import type { FreshnessStatus } from '@/components/ui/FreshnessIndicator'
import { useSettings } from '@/store/settings'
import { useReplay } from './useReplay'

/** REPLAY responses: one poll per replayed play (at least every 2 s) while in progress; none when paused. */
export const REPLAY_MIN_POLL_MS = 2_000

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
 * Reduced data mode (Settings) doubles every interval.
 */
export function pollIntervalFor(
  live: LiveGame | undefined,
  game: Game | null | undefined,
  now = Date.now(),
  opts: { reducedData?: boolean } = {},
): number | false {
  if (live?.replay) {
    return live.replay.paused || live.state !== 'in' ? false : Math.max(REPLAY_MIN_POLL_MS, live.replay.speed * 1000)
  }
  const k = opts.reducedData ? 2 : 1
  const live_ = liveIntervalMs(live)
  if (live_) return live_ * k
  const state = live?.state ?? game?.state
  if (state === 'pre' && game && game.timeValid && game.status === 'scheduled') {
    const t = Date.parse(game.date)
    if (now >= t - 30 * MS.minute && now <= t + 6 * MS.hour) return 60_000 * k
  }
  return false
}

/** Client-side circuit breaker: after a 429 from /api/live, pause polling for this long. */
export const RATE_LIMIT_PAUSE_MS = 60_000
export const RATE_LIMIT_TEXT = 'Rate limited — retrying in 60 s'

const is429 = (err: unknown) => err instanceof ApiRequestError && err.status === 429

/** True while the last fetch for this query was rate limited less than 60 s ago. */
export function isRateLimited(state: { error: unknown; errorUpdatedAt: number; status: string }, now = Date.now()): boolean {
  return state.status === 'error' && is429(state.error) && now - state.errorUpdatedAt < RATE_LIMIT_PAUSE_MS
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
  /** Got a 429: polling paused for 60 s. */
  rateLimited: boolean
}

/**
 * Live data for one game. Polls by game state; TanStack stops interval refetches while the
 * document is hidden (refetchIntervalInBackground false) and refetches on focus.
 */
export function useLiveFor(gameId: string | null | undefined, game?: Game | null, opts: { enabled?: boolean } = {}): LiveFor {
  const enabled = (opts.enabled ?? true) && !!gameId
  const reducedData = useSettings((s) => s.reducedData)
  const replay = useReplay()
  const teamId = useMyTeamId()
  const isReplay = !!gameId && replay?.gameId === gameId
  const q = useQuery({
    queryKey: qk.live(teamId, gameId ?? 'none', replay),
    queryFn: ({ signal }) => api.live(teamId, gameId!, signal, replay),
    enabled,
    // Changing replay speed / pause makes a new key: keep showing the game meanwhile.
    placeholderData: isReplay ? keepPreviousData : undefined,
    staleTime: 10 * MS.second,
    refetchInterval: (query: Query<LiveGame, Error, LiveGame, readonly unknown[]>) => {
      const ms = pollIntervalFor(query.state.data, game, Date.now(), { reducedData })
      // 429: wait out the pause instead of polling at the normal cadence.
      return ms && isRateLimited(query.state) ? Math.max(ms, RATE_LIMIT_PAUSE_MS) : ms
    },
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: (query) => !isRateLimited(query.state),
    retry: (count, err) => count < 2 && !is429(err),
  })
  const online = useOnline()
  const now = useNow(5_000)
  const fetchedAt = q.dataUpdatedAt ? new Date(q.dataUpdatedAt).toISOString() : null
  const age = q.dataUpdatedAt ? (now - q.dataUpdatedAt) / 1000 : Infinity
  const intervalMs = pollIntervalFor(q.data, game, now, { reducedData })
  const rateLimited = isRateLimited({ error: q.error, errorUpdatedAt: q.errorUpdatedAt, status: q.status }, now)
  const staleAfterSec = intervalMs ? Math.max(90, (intervalMs / 1000) * 1.5) : Infinity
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
    rateLimited,
  }
}
