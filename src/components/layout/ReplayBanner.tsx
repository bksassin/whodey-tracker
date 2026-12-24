import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { History } from 'lucide-react'
import { api } from '@/lib/api'
import { qk, useSeason } from '@/hooks/queries'
import { useScheduleFor } from '@/hooks/useDashboard'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { useReplay } from '@/hooks/useReplay'
import { NO_REPLAY, REPLAY_SPEEDS, replaySearchFor, type ReplaySearch } from '@/lib/replay'
import { fmtDate } from '@/lib/time'
import { useResolvedTimeZone } from '@/store/settings'

const btn =
  'press inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-stripe hover:bg-bg-2 disabled:pointer-events-none disabled:opacity-40'

/** REPLAY mode banner: a real finished game replayed play by play. Never looks like a live game. */
export function ReplayBanner() {
  const replay = useReplay()
  const teamId = useMyTeamId()
  const navigate = useNavigate()
  const tz = useResolvedTimeZone()
  const seasonQ = useSeason()
  const scheduleQ = useScheduleFor(seasonQ.data?.year)
  // Observe the replay feed (useLiveFor does the fetching and polling).
  const liveQ = useQuery({
    queryKey: qk.live(teamId, replay?.gameId ?? 'none', replay),
    queryFn: ({ signal }) => api.live(teamId, replay!.gameId, signal, replay),
    enabled: false,
  })
  if (!replay) return null
  const live = liveQ.data
  const game = scheduleQ.data?.games.find((g) => g.id === replay.gameId)
  const away = live?.away.abbr ?? game?.away.abbr
  const home = live?.home.abbr ?? game?.home.abbr
  const info = live?.replay
  const index = info?.index ?? replay.at ?? 0
  const paused = replay.at !== null
  const speed = replay.speed
  const ended = !!info && info.index >= info.total
  const faster = [...REPLAY_SPEEDS].reverse().find((s) => s < speed)
  const slower = REPLAY_SPEEDS.find((s) => s > speed)

  const go = (search: ReplaySearch) =>
    void navigate({ to: '.', search: (prev) => ({ ...prev, ...search }), replace: true })

  return (
    <div role="status" className="mb-6 rounded-card border border-tie/60 bg-bg-1 px-3 py-2 text-sm text-ink-0">
      <div className="flex items-start gap-3">
        <History aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-tie" />
        <p className="min-w-0 flex-1">
          <strong className="font-semibold text-tie">REPLAY:</strong>{' '}
          {away && home ? `${away} @ ${home}` : `game ${replay.gameId}`}
          {game ? `, ${fmtDate(game.date, tz, { weekday: undefined })}` : ''}
          {info ? ` · play ${info.index} of ${info.total}` : ''} · {speed} s/play
          {paused ? ' · paused' : ended ? ' · ended' : ''}
          <span className="block text-xs text-ink-2">A finished game replayed as if live. Real data via ESPN, not live scores.</span>
        </p>
      </div>
      <div className="mt-1 flex flex-wrap gap-1 pl-7" role="group" aria-label="Replay controls">
        <button
          type="button"
          className={btn}
          disabled={ended && !paused}
          onClick={() => go(replaySearchFor(replay.gameId, index, speed, !paused))}
        >
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" className={btn} disabled={!slower} onClick={() => slower && go(replaySearchFor(replay.gameId, index, slower, paused))}>
          Slower
        </button>
        <button type="button" className={btn} disabled={!faster} onClick={() => faster && go(replaySearchFor(replay.gameId, index, faster, paused))}>
          Faster
        </button>
        <button type="button" className={btn} onClick={() => go({ ...NO_REPLAY })}>
          Exit replay
        </button>
      </div>
    </div>
  )
}
