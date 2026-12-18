import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { api, simFixture } from '@/lib/api'
import { MS } from '@/lib/time'
import { replayTag, type ReplayState } from '@/lib/replay'

const sim = () => simFixture() ?? ''
// Query keys include the active fixture name so switching ?sim= never shows another fixture's cached data.
// Live keys also carry the replay setting (src/lib/replay.ts) when it targets that game.
export const qk = {
  season: () => ['season', sim()] as const,
  schedule: (season: number) => ['schedule', season, sim()] as const,
  standings: () => ['standings', sim()] as const,
  live: (gameId: string, replay?: ReplayState | null) => ['live', gameId, sim(), replayTag(replay, gameId)] as const,
  news: () => ['news', sim()] as const,
  injuries: () => ['injuries', sim()] as const,
}

export function useSeason() {
  return useQuery({ queryKey: qk.season(), queryFn: ({ signal }) => api.season(signal), staleTime: MS.hour })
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
  return useQuery({ queryKey: qk.standings(), queryFn: ({ signal }) => api.standings(signal), staleTime: 15 * MS.minute })
}

// Live game polling lives in useLiveFor (src/hooks/useLiveFor.ts).

export function useNews() {
  return useQuery({ queryKey: qk.news(), queryFn: ({ signal }) => api.news(signal), staleTime: 15 * MS.minute })
}

export function useInjuries(enabled = true) {
  return useQuery({ queryKey: qk.injuries(), queryFn: ({ signal }) => api.injuries(signal), staleTime: MS.hour, enabled })
}
