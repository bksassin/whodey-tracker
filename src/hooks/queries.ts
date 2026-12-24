import { useQuery, useQueryClient, type Query } from '@tanstack/react-query'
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
// Team data carries the team id, so switching teams never shows the other team's data. Keep the name
// first (invalidation by prefix), the game id second in live keys (useLiveRefresh), and the fixture
// name last in every key but live (src/main.tsx decides what to store on the device by it).
export const qk = {
  season: () => ['season', sim()] as const,
  schedule: (teamId: string, season: number) => ['schedule', teamId, season, sim()] as const,
  standings: () => ['standings', sim()] as const,
  live: (teamId: string, gameId: string, replay?: ReplayState | null) => ['live', gameId, teamId, sim(), replayTag(replay, gameId)] as const,
  news: (teamId: string) => ['news', teamId, sim()] as const,
  injuries: (teamId: string) => ['injuries', teamId, sim()] as const,
  roster: (teamId: string) => ['roster', teamId, sim()] as const,
  bracket: (season: number) => ['bracket', season, sim()] as const,
  odds: (teamId: string, season: number) => ['odds', teamId, season, sim()] as const,
  oddsHistory: (teamId: string) => ['odds-history', teamId, sim()] as const,
  leagueGames: (season: number) => ['league-games', season, sim()] as const,
  pregame: (teamId: string, eventId: string) => ['pregame', teamId, eventId, sim()] as const,
}

/**
 * `placeholderData` for schedules: keep showing the last season while another loads, but only for the
 * same team. After a team switch the old team's games must not appear under the new name.
 */
export const keepSameTeam =
  (teamId: string) =>
  (prev: Schedule | undefined, prevQuery: Query<Schedule, Error, Schedule, ReturnType<typeof qk.schedule>> | undefined): Schedule | undefined =>
    prevQuery?.queryKey[1] === teamId ? prev : undefined

export function useSeason() {
  return useQuery({ queryKey: qk.season(), queryFn: ({ signal }) => api.season(signal), staleTime: MS.hour })
}

export function useSchedule(season: number) {
  const teamId = useMyTeamId()
  return useQuery({
    queryKey: qk.schedule(teamId, season),
    queryFn: ({ signal }) => api.schedule(teamId, season, signal),
    staleTime: 15 * MS.minute,
    // Just after kickoff time until ESPN marks the game final: re-check every minute.
    refetchInterval: (q) => (scheduleCatchingUp(q.state.data) ? CATCH_UP_MS : false),
    placeholderData: keepSameTeam(teamId),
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
      const schedules = qc.getQueriesData<Schedule>({ queryKey: ['schedule', teamId] }).map(([, d]) => d).filter((d): d is Schedule => !!d)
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
  const teamId = useMyTeamId()
  return useQuery({
    queryKey: qk.pregame(teamId, eventId ?? ''),
    queryFn: ({ signal }) => api.pregame(teamId, eventId!, signal),
    enabled: !!eventId,
    staleTime: 15 * MS.minute,
  })
}

// Live game polling lives in useLiveFor (src/hooks/useLiveFor.ts).

export function useNews() {
  const teamId = useMyTeamId()
  return useQuery({ queryKey: qk.news(teamId), queryFn: ({ signal }) => api.news(teamId, signal), staleTime: 15 * MS.minute })
}

/** The team's roster + leaders (server cache 6 h). */
export function useRoster() {
  const teamId = useMyTeamId()
  return useQuery({ queryKey: qk.roster(teamId), queryFn: ({ signal }) => api.roster(teamId, signal), staleTime: MS.hour })
}

export function useInjuries(enabled = true) {
  return useInjuriesFor(useMyTeamId(), enabled)
}

/** Any team's injury report (the opponent's, on game pages). Reports change until about 90 minutes before kickoff. */
export function useInjuriesFor(teamId: string, enabled = true) {
  return useQuery({ queryKey: qk.injuries(teamId), queryFn: ({ signal }) => api.injuries(teamId, signal), staleTime: MS.hour / 6, enabled })
}

/**
 * Season betting lines (information only). Not polled; persisted like the schedule.
 * Disabled (no request) when the "Show betting lines" setting is off.
 */
export function useOdds(season: number | undefined, enabled = true) {
  const teamId = useMyTeamId()
  const show = useSettings((s) => s.showOdds)
  return useQuery({
    queryKey: qk.odds(teamId, season ?? 0),
    queryFn: ({ signal }) => api.odds(teamId, season!, signal),
    enabled: enabled && show && !!season,
    staleTime: 10 * MS.minute,
  })
}

/**
 * The team's closing lines since 1999 (nflverse, information only). Not gated on the
 * "Show betting lines" setting: the page that uses it decides whether to render.
 */
export function useOddsHistory(enabled = true) {
  const teamId = useMyTeamId()
  return useQuery({ queryKey: qk.oddsHistory(teamId), queryFn: ({ signal }) => api.oddsHistory(teamId, signal), staleTime: 30 * MS.minute, enabled })
}

/** One game's line, or null (setting off, preseason, not loaded, or no line listed). */
export function useGameOdds(gameId: string | null | undefined, season: number | undefined): GameOdds | null {
  const show = useSettings((s) => s.showOdds)
  const q = useOdds(season, !!gameId)
  if (!show || !gameId) return null
  return q.data?.games.find((g) => g.gameId === gameId) ?? null
}
