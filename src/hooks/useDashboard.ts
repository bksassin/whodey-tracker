import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { keepSameTeam, qk, useSeason } from '@/hooks/queries'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { followGame, resolveDashboardMode, type DashboardState } from '@/lib/season'
import { MS } from '@/lib/time'
import type { LiveGame, Schedule, SeasonInfo } from '@/lib/types'
import { useResolvedTimeZone } from '@/store/settings'
import { useLiveFor, useNow, useOnline, type LiveFor } from './useLiveFor'
import { useReplay } from './useReplay'

/** Schedule query that can wait for the season year (same cache key as useSchedule). */
export function useScheduleFor(season: number | undefined, enabled = true, refetchInterval: number | false = false) {
  const teamId = useMyTeamId()
  return useQuery({
    queryKey: qk.schedule(teamId, season ?? 0),
    queryFn: ({ signal }) => api.schedule(teamId, season!, signal),
    enabled: enabled && !!season,
    staleTime: 15 * MS.minute,
    placeholderData: keepSameTeam(teamId),
    refetchInterval,
    refetchIntervalInBackground: false,
  })
}

/** Schedule refresh cadence on game day, so game statuses (pre/in/final) stay current. */
const GAMEDAY_SCHEDULE_REFRESH_MS = 5 * MS.minute

export interface DashboardError {
  label: string
  error: unknown
  retry: () => void
}

export interface Dashboard {
  state: DashboardState | null
  schedule: Schedule | undefined
  /** Previous (completed) season's schedule, loaded only in the offseason. */
  previousSchedule: Schedule | undefined
  season: SeasonInfo | undefined
  live: LiveGame | undefined
  liveQuery: LiveFor
  tz: string
  now: number
  isLoading: boolean
  errors: DashboardError[]
  fetchedAt: string | null
  /** True when showing cached data because a refresh failed or the device is offline. */
  isStale: boolean
}

const regDone = (s: Schedule | undefined) => {
  const reg = s?.games.filter((g) => g.seasonType === 'reg') ?? []
  return reg.length > 0 && reg.every((g) => g.state === 'post' || g.status === 'postponed' || g.status === 'canceled')
}

export function useDashboard(): Dashboard {
  const tz = useResolvedTimeZone()
  const now = useNow(60_000)
  const online = useOnline()
  const qc = useQueryClient()
  const replay = useReplay()
  const teamId = useMyTeamId()
  const seasonQ = useSeason()
  const year = seasonQ.data?.year
  // Set from the previous render's mode (the mode itself depends on the schedule).
  const [onGameDay, setOnGameDay] = useState(false)
  const scheduleQ = useScheduleFor(year, true, onGameDay ? GAMEDAY_SCHEDULE_REFRESH_MS : false)
  const isOff = seasonQ.data?.currentType === 'off'
  // In the offseason ESPN may already point at the coming season; fall back a year when the
  // current schedule has no completed regular season.
  const needPrev = isOff && !!scheduleQ.data && !regDone(scheduleQ.data)
  const prevQ = useScheduleFor(year ? year - 1 : undefined, needPrev)
  const previousSchedule = isOff ? (needPrev ? prevQ.data : scheduleQ.data) : undefined

  // Pass 1 picks which game (if any) to follow. It uses the last known live copy of the game we
  // were following, so a game still 'in' keeps being followed past local midnight (QA M3).
  const lastFollowId = useRef<string | null>(null)
  const cachedLive = lastFollowId.current ? qc.getQueryData<LiveGame>(qk.live(teamId, lastFollowId.current, replay)) : undefined
  const cachedLiveState = cachedLive?.state
  // REPLAY mode follows the replayed game (it must be in this season's schedule) regardless of date.
  const replayGame = replay ? (scheduleQ.data?.games.find((g) => g.id === replay.gameId) ?? null) : null
  const follow = useMemo(
    () =>
      replayGame ??
      (scheduleQ.data
        ? followGame({ now, tz, schedule: scheduleQ.data, season: seasonQ.data ?? null, live: cachedLive ?? null })
        : null),
    // cachedLive identity changes every poll; only its state matters for the choice.
    [replayGame, now, tz, scheduleQ.data, seasonQ.data, cachedLive?.gameId, cachedLiveState],
  )
  lastFollowId.current = follow?.id ?? null
  const liveQuery = useLiveFor(follow?.id, follow)
  const live = liveQuery.live && follow && liveQuery.live.gameId === follow.id ? liveQuery.live : undefined

  const state = useMemo((): DashboardState | null => {
    if (!scheduleQ.data) return null
    const base = resolveDashboardMode({ now, tz, schedule: scheduleQ.data, season: seasonQ.data ?? null, live })
    if (!replayGame) return base
    // REPLAY: always game day, live until the replay reaches the real final.
    const g = live
      ? { ...replayGame, state: live.state, status: live.status, homeScore: live.homeScore, awayScore: live.awayScore }
      : { ...replayGame, state: 'in' as const, status: 'in_progress' as const }
    return {
      ...base,
      mode: 'gameday',
      phase: g.state === 'post' ? 'postgame' : 'live',
      game: g,
      playoffPending: false,
      reason: 'Replay of a finished game',
    }
  }, [now, tz, scheduleQ.data, seasonQ.data, live, replayGame])

  const isGameDay = state?.mode === 'gameday'
  useEffect(() => setOnGameDay(isGameDay), [isGameDay])

  // When the followed game goes final, refresh everything the result changes.
  const prevState = useRef<string | undefined>(undefined)
  useEffect(() => {
    const s = live?.state
    if (prevState.current === 'in' && s === 'post' && !live?.replay) {
      // Everything a final changes: record, standings, lines and results, league scores, team leaders.
      for (const key of ['standings', 'schedule', 'odds', 'odds-history', 'league-games', 'roster']) void qc.invalidateQueries({ queryKey: [key] })
    }
    prevState.current = s
  }, [live?.state, qc])

  const errors: DashboardError[] = []
  if (seasonQ.isError) errors.push({ label: 'season', error: seasonQ.error, retry: () => void seasonQ.refetch() })
  if (scheduleQ.isError) errors.push({ label: 'schedule', error: scheduleQ.error, retry: () => void scheduleQ.refetch() })
  if (needPrev && prevQ.isError) errors.push({ label: 'last season', error: prevQ.error, retry: () => void prevQ.refetch() })

  const hasData = !!scheduleQ.data
  return {
    state,
    schedule: scheduleQ.data,
    previousSchedule,
    season: seasonQ.data,
    live,
    liveQuery,
    tz,
    now,
    isLoading: seasonQ.isPending || (!!year && scheduleQ.isPending),
    errors,
    fetchedAt: scheduleQ.data?.fetchedAt ?? null,
    isStale: hasData && (!online || scheduleQ.isError || seasonQ.isError),
  }
}

/**
 * Cheap "is a game of the followed team live" check for the nav dot. Reads the cached season, schedule and
 * live data without starting any polling of its own.
 */
export function useLiveDot(): boolean {
  const teamId = useMyTeamId()
  const seasonQ = useSeason()
  const scheduleQ = useScheduleFor(seasonQ.data?.year)
  const replay = useReplay()
  const candidate = scheduleQ.data?.games.find((g) => g.state === 'in') ?? null
  const now = Date.now()
  const today =
    scheduleQ.data?.games.find((g) => g.state !== 'post' && Math.abs(Date.parse(g.date) - now) < 8 * MS.hour) ?? null
  const id = replay?.gameId ?? candidate?.id ?? today?.id ?? null
  const liveQ = useQuery({
    queryKey: qk.live(teamId, id ?? 'none', replay),
    queryFn: ({ signal }) => api.live(teamId, id!, signal, replay),
    enabled: false,
  })
  if (liveQ.data && liveQ.data.gameId === id) return liveQ.data.state === 'in'
  return !!candidate
}
