import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { MS } from '@/lib/time'

export const qk = {
  season: ['season'] as const,
  schedule: (season: number) => ['schedule', season] as const,
  standings: ['standings'] as const,
  live: (gameId: string) => ['live', gameId] as const,
  news: ['news'] as const,
  injuries: ['injuries'] as const,
}

export function useSeason() {
  return useQuery({ queryKey: qk.season, queryFn: ({ signal }) => api.season(signal), staleTime: MS.hour })
}

export function useSchedule(season: number) {
  return useQuery({
    queryKey: qk.schedule(season),
    queryFn: ({ signal }) => api.schedule(season, signal),
    staleTime: 15 * MS.minute,
    placeholderData: keepPreviousData,
  })
}

export function useStandings() {
  return useQuery({ queryKey: qk.standings, queryFn: ({ signal }) => api.standings(signal), staleTime: 15 * MS.minute })
}

/**
 * Live game polling. `intervalMs` is decided by the caller from game state
 * (e.g. 20 s in progress, 15 s red zone, 60 s halftime, false when not live).
 * refetchIntervalInBackground stays false so hidden tabs stop polling.
 */
export function useLiveGame(gameId: string | null, intervalMs: number | false) {
  return useQuery({
    queryKey: qk.live(gameId ?? 'none'),
    queryFn: ({ signal }) => api.live(gameId!, signal),
    enabled: !!gameId,
    staleTime: 10 * MS.second,
    refetchInterval: intervalMs,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: (count, err) => count < 2 && !(err instanceof Error && 'status' in err && (err as { status: number }).status === 429),
  })
}

export function useNews() {
  return useQuery({ queryKey: qk.news, queryFn: ({ signal }) => api.news(signal), staleTime: 15 * MS.minute })
}

export function useInjuries(enabled = true) {
  return useQuery({ queryKey: qk.injuries, queryFn: ({ signal }) => api.injuries(signal), staleTime: MS.hour, enabled })
}
