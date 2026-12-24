import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { CATCH_UP_MS, recentlyPlayed, scheduleCatchingUp, standingsBehind } from '@/lib/afterGame'
import { api, simFixture } from '@/lib/api'
import { MS } from '@/lib/time'
import { replayTag, type ReplayState } from '@/lib/replay'
import type { GameOdds, Schedule } from '@/lib/types'
import { useSettings } from '@/store/settings'
import { useMyTeamId } from './useMyTeam'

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
  roster: () => ['roster', sim()] as const,
  bracket: (season: number) => ['bracket', season, sim()] as const,
  odds: (season: number) => ['odds', season, sim()] as const,
  oddsHistory: () => ['odds-history', sim()] as const,
  leagueGames: (season: number) => ['league-games', season, sim()] as const,
  pregame: (eventId: string) => ['pregame', eventId, sim()] as const,
}

export function useSeason() {
  return useQuery({ queryKey: qk.season(), queryFn: ({ signal }) => api.season(signal), staleTime: MS.hour })
}

export function useSchedule(season: number) {
  return useQuery({
    queryKey: qk.schedule(season),
    queryFn: ({ signal }) => api.schedule(season, signal),
    staleTime: 15 * MS.minute,
    // Just after kickoff time until ESPN marks the game final: re-check every minute.
    refetchInterval: (q) => (scheduleCatchingUp(q.state.data) ? CATCH_UP_MS : false),
    placeholderData: keepPreviousData,
  })
}

export function useStandings() {
  const qc = useQueryClient()
  const teamId = useMyTeamId()
  return useQuery({
    queryKey: qk.standings(),
    queryFn: ({ signal }) => api.standings(signal),
    staleTime: 15 * MS.minute,
    // Right after a game of the followed team ESPN's standings lag the final: re-check every minute until they count it.
    refetchInterval: (q) => {
      const schedules = qc.getQueriesData<Schedule>({ queryKey: ['schedule'] }).map(([, d]) => d).filter((d): d is Schedule => !!d)
      const sched = schedules.find((d) => d.season === q.state.data?.season) ?? schedules[0]
      return recentlyPlayed(sched) && standingsBehind(q.state.data, sched, teamId) ? CATCH_UP_MS : false
    },
  })
}

/** Every NFL game of `season` (results for the whole league). Disabled until a season is known. */
export function useLeagueGames(season: number | undefined) {
  return useQuery({
    queryKey: qk.leagueGames(season ?? 0),
    queryFn: ({ signal }) => api.leagueGames(season!, signal),
    enabled: !!season,
    staleTime: 30 * MS.minute,
  })
}

/** Playoff bracket for a season. Re-checks every 30 s while a playoff game is on. */
export function useBracket(season: number | undefined, enabled = true) {
  return useQuery({
    queryKey: qk.bracket(season ?? 0),
    queryFn: ({ signal }) => api.bracket(season!, signal),
    enabled: enabled && !!season,
    staleTime: 10 * MS.minute,
    refetchInterval: (q) => (q.state.data?.games.some((g) => g.state === 'in') ? 30 * MS.second : false),
  })
}

/** Venue, kickoff weather and ESPN FPI predictor for one game. Disabled until an event id is known. */
export function usePregame(eventId: string | undefined) {
  return useQuery({
    queryKey: qk.pregame(eventId ?? ''),
    queryFn: ({ signal }) => api.pregame(eventId!, signal),
    enabled: !!eventId,
    staleTime: 15 * MS.minute,
  })
}

// Live game polling lives in useLiveFor (src/hooks/useLiveFor.ts).

export function useNews() {
  return useQuery({ queryKey: qk.news(), queryFn: ({ signal }) => api.news(signal), staleTime: 15 * MS.minute })
}

/** Bengals roster + team leaders (server cache 6 h). */
export function useRoster() {
  return useQuery({ queryKey: qk.roster(), queryFn: ({ signal }) => api.roster(signal), staleTime: MS.hour })
}

export function useInjuries(enabled = true) {
  return useQuery({ queryKey: qk.injuries(), queryFn: ({ signal }) => api.injuries(signal), staleTime: MS.hour, enabled })
}

/**
 * Season betting lines (information only). Not polled; persisted like the schedule.
 * Disabled (no request) when the "Show betting lines" setting is off.
 */
export function useOdds(season: number | undefined, enabled = true) {
  const show = useSettings((s) => s.showOdds)
  return useQuery({
    queryKey: qk.odds(season ?? 0),
    queryFn: ({ signal }) => api.odds(season!, signal),
    enabled: enabled && show && !!season,
    staleTime: 10 * MS.minute,
  })
}

/**
 * Bengals closing lines since 1999 (nflverse, information only). Not gated on the
 * "Show betting lines" setting: the page that uses it decides whether to render.
 */
export function useOddsHistory(enabled = true) {
  return useQuery({ queryKey: qk.oddsHistory(), queryFn: ({ signal }) => api.oddsHistory(signal), staleTime: 30 * MS.minute, enabled })
}

/** One game's line, or null (setting off, preseason, not loaded, or no line listed). */
export function useGameOdds(gameId: string | null | undefined, season: number | undefined): GameOdds | null {
  const show = useSettings((s) => s.showOdds)
  const q = useOdds(season, !!gameId)
  if (!show || !gameId) return null
  return q.data?.games.find((g) => g.gameId === gameId) ?? null
}
