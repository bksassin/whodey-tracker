import { useRef } from 'react'
import { Link, useCanGoBack, useParams, useRouter, useSearch } from '@tanstack/react-router'
import { ArrowLeft, MapPin } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { TeamMark } from '@/components/ui/TeamMark'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { FreshnessIndicator } from '@/components/ui/FreshnessIndicator'
import { StripeTexture } from '@/components/ui/StripeTexture'
import { InjuryList, KickoffLine, NetworkChips } from '@/components/home'
import {
  DriveList,
  FieldPanel,
  LastPlay,
  Leaders,
  LineScore,
  MiniScoreBar,
  PlayerStats,
  ScoreNumber,
  ScoringPlays,
  SituationLine,
  TeamStats,
  WinProbability,
  bengalsResultOf,
  loserSide,
  useLiveRefresh,
  useScrolledPast,
} from '@/components/live'
import { resultVariant, resultWord } from '@/components/home/util'
import { WatchCard } from '@/components/watch/WatchCard'
import { OddsCard } from '@/components/odds'
import { useSeason } from '@/hooks/queries'
import { useScheduleFor } from '@/hooks/useDashboard'
import { RATE_LIMIT_TEXT, useLiveFor } from '@/hooks/useLiveFor'
import { isKickoffTBD, nextGame } from '@/lib/season'
import { clockLabel } from '@/lib/time'
import { cn } from '@/lib/cn'
import type { Game, LiveGame, TeamRef } from '@/lib/types'

type Tab = 'summary' | 'box' | 'plays' | 'watch'
const TABS: { value: Tab; label: string }[] = [
  { value: 'summary', label: 'Summary' },
  { value: 'box', label: 'Box score' },
  { value: 'plays', label: 'Plays' },
  { value: 'watch', label: 'Watch' },
]

function StatusChip({ game, live }: { game: Game | undefined; live: LiveGame | undefined }) {
  const state = live?.state ?? game?.state
  const status = live?.status ?? game?.status
  if (status === 'postponed') return <Chip variant="postponed" />
  if (status === 'canceled') return <Chip variant="canceled" />
  if (status === 'suspended') return <Chip variant="tbd">Suspended</Chip>
  if (state === 'in') return <Chip variant="live" />
  if (state === 'post') return <Chip variant="final">{(live?.overtime ?? game?.overtime) ? 'Final/OT' : 'Final'}</Chip>
  if (game && isKickoffTBD(game)) return <Chip variant="tbd">Time TBD</Chip>
  if (status === 'delayed') return <Chip variant="tbd">Delayed</Chip>
  return <Chip variant="info">Scheduled</Chip>
}

function Side({ team, score, align, show, dim = false }: { team: TeamRef; score: number | null; align: 'left' | 'right'; show: boolean; dim?: boolean }) {
  return (
    <div className={cn('flex min-w-0 flex-1 items-center gap-3', align === 'right' && 'flex-row-reverse text-right')}>
      <TeamMark abbr={team.abbr} size="lg" className="max-sm:hidden" />
      <div className="min-w-0">
        <p className="font-display text-xl leading-none font-bold uppercase">{team.abbr}</p>
        <p className="mt-1 truncate text-xs text-ink-2">{team.name}</p>
      </div>
      {show ? <ScoreNumber value={score} className={cn('text-5xl', align === 'left' ? 'ml-auto' : 'mr-auto', dim && 'text-ink-2')} /> : null}
    </div>
  )
}

export default function GameDetails() {
  const { gameId } = useParams({ from: '/game/$gameId' })
  const { tab: tabParam } = useSearch({ from: '/game/$gameId' })
  const tab: Tab = tabParam ?? 'summary'

  const seasonQ = useSeason()
  const year = seasonQ.data?.year
  const cur = useScheduleFor(year)
  const inCur = cur.data?.games.find((g) => g.id === gameId)
  const tryPrev = !!cur.data && !inCur
  const prev = useScheduleFor(year ? year - 1 : undefined, tryPrev)
  const game = inCur ?? prev.data?.games.find((g) => g.id === gameId)
  const searching = seasonQ.isPending || cur.isPending || (tryPrev && prev.isPending)

  const q = useLiveFor(gameId, game ?? null)
  const live = q.live
  const home = live?.home ?? game?.home
  const away = live?.away ?? game?.away
  const state = live?.state ?? game?.state
  const showScore = state === 'in' || state === 'post'
  const isNext = !!game && !!cur.data && nextGame(cur.data, Date.now())?.id === game.id

  const homeScore = live?.homeScore ?? game?.homeScore ?? null
  const awayScore = live?.awayScore ?? game?.awayScore ?? null
  const result = home && away ? bengalsResultOf({ state, home, away, homeScore, awayScore }) : null
  const loser = loserSide({ state, homeScore, awayScore })
  const refresh = useLiveRefresh(q.rateLimited ? null : gameId)

  // Mini scoreboard under the sticky section nav once the hero scrolls away (live only).
  const heroRef = useRef<HTMLDivElement>(null)
  const isLive = live?.state === 'in'
  const past = useScrolledPast(heroRef, isLive, 44)

  // Back: arrived from inside the app → go back (Schedule keeps its week in the URL);
  // a direct or shared link → Schedule.
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const linkCls = 'mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-1 hover:text-ink-0'
  const back = canGoBack ? (
    <button type="button" onClick={() => router.history.back()} className={linkCls}>
      <ArrowLeft aria-hidden="true" className="size-4" /> Back
    </button>
  ) : (
    <Link to="/schedule" className={linkCls}>
      <ArrowLeft aria-hidden="true" className="size-4" /> Schedule
    </Link>
  )

  if (!home || !away) {
    return (
      <>
        {back}
        {searching || q.isLoading ? (
          <SkeletonBlock shape="hero" label="Loading game" />
        ) : (
          <EmptyState title="Game not found">We couldn't find game {gameId} in this season or last season.</EmptyState>
        )}
      </>
    )
  }

  const title = `${away.abbr} at ${home.abbr}`
  return (
    <>
      {back}
      <div ref={heroRef} className="scroll-mt-[calc(56px+env(safe-area-inset-top)+60px)]">
        <Card variant="hero" aria-labelledby="game-title">
          <StripeTexture seed={17} opacity={0.04} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stripe">{game?.weekLabel ?? 'Game'}{game ? ` · ${game.season}` : ''}</p>
            <div className="flex items-center gap-2">
              {live?.state === 'in' ? <span className="font-display text-lg font-bold tabular uppercase">{clockLabel(live.period, live.clock, live.status)}</span> : null}
              <StatusChip game={game} live={live} />
              {result ? <Chip variant={resultVariant(result)}>{`${result} · ${resultWord(result)}`}</Chip> : null}
            </div>
          </div>
          <h1 id="game-title" className="sr-only">
            {away.displayName} at {home.displayName}
          </h1>
          <div className="mt-4 flex items-center gap-3 sm:gap-6">
            <Side team={away} score={awayScore} align="left" show={showScore} dim={loser === 'away'} />
            <span aria-hidden="true" className="font-display text-2xl text-ink-2">{showScore ? '–' : '@'}</span>
            <Side team={home} score={homeScore} align="right" show={showScore} dim={loser === 'home'} />
          </div>
          {game && !showScore ? <KickoffLine game={game} long className="mt-4" /> : null}
          {(live?.venue ?? game?.venue) ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-1">
              <MapPin aria-hidden="true" className="size-4 text-ink-2" />
              {(live?.venue ?? game?.venue)!.name}
            </p>
          ) : null}
          {live || q.isError ? (
            <FreshnessIndicator className="mt-2" fetchedAt={q.fetchedAt} status={q.freshness} staleAfterSec={q.staleAfterSec} final={state === 'post'} onRefresh={refresh} />
          ) : null}
        </Card>
      </div>

      <nav aria-label={`${title} sections`} className="sticky top-[calc(56px+env(safe-area-inset-top))] z-20 -mx-4 mt-4 border-b border-line bg-bg-0/90 px-4 backdrop-blur-md lg:mx-0 lg:px-0">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <Link
              key={t.value}
              to="/game/$gameId"
              params={{ gameId }}
              search={(s) => ({ ...s, tab: t.value === 'summary' ? undefined : t.value })}
              replace
              aria-current={t.value === tab ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-semibold whitespace-nowrap',
                t.value === tab ? 'border-stripe text-ink-0' : 'border-transparent text-ink-1 hover:text-ink-0',
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
        {isLive && live ? <MiniScoreBar live={live} visible={past} target={heroRef} className="absolute inset-x-0 top-full" /> : null}
      </nav>

      <div className="mt-4 space-y-4">
        {q.rateLimited ? (
          <StatusBanner variant="stale">{RATE_LIMIT_TEXT}</StatusBanner>
        ) : q.isError ? (
          <StatusBanner variant="error" action={{ label: 'Retry', onClick: q.refetch }}>
            {live ? 'Update failed. Showing the last good data.' : "Couldn't load game details."}
          </StatusBanner>
        ) : null}
        {tab === 'summary' ? (
          showScore && live ? (
            <>
              {live.state === 'in' ? (
                <Card aria-label="Situation">
                  <SituationLine live={live} />
                  <FieldPanel live={live} className="mt-3" />
                  <LastPlay live={live} className="mt-3" />
                </Card>
              ) : null}
              <LineScore live={live} />
              {/* Finals: the story of the game first, betting context last. */}
              {game && live.state !== 'post' ? <OddsCard game={game} /> : null}
              <ScoringPlays live={live} />
              <Leaders live={live} />
              <TeamStats live={live} compact />
              {live.state === 'in' ? <WinProbability live={live} /> : null}
              {game && live.state === 'post' ? <OddsCard game={game} /> : null}
            </>
          ) : showScore && q.isLoading ? (
            <SkeletonBlock shape="table" count={3} label="Loading box score" />
          ) : game ? (
            <>
              <Card aria-label="Game info">
                <h2 className="font-display text-lg font-bold uppercase tracking-wide">Game info</h2>
                <dl className="mt-2 space-y-2 text-sm">
                  <div className="flex gap-3">
                    <dt className="w-20 shrink-0 text-ink-2">Kickoff</dt>
                    <dd>
                      <KickoffLine game={game} long />
                    </dd>
                  </div>
                  <div className="flex gap-3">
                    <dt className="w-20 shrink-0 text-ink-2">Venue</dt>
                    <dd>
                      {game.venue ? `${game.venue.name}${game.venue.city ? `, ${game.venue.city}${game.venue.state ? `, ${game.venue.state}` : ''}` : ''}` : 'Not listed'}
                    </dd>
                  </div>
                  <div className="flex items-center gap-3">
                    <dt className="w-20 shrink-0 text-ink-2">TV</dt>
                    <dd>
                      <NetworkChips networks={game.broadcasts.filter((b) => b.kind !== 'radio').map((b) => b.network)} />
                    </dd>
                  </div>
                </dl>
              </Card>
              <OddsCard game={game} />
              {game.state === 'pre' && game.status !== 'canceled' ? <WatchCard game={game} compact /> : null}
              {isNext && game.state === 'pre' ? <InjuryList /> : null}
            </>
          ) : null
        ) : null}

        {tab === 'box' ? (
          live && showScore ? (
            <>
              <PlayerStats live={live} />
              <TeamStats live={live} />
            </>
          ) : q.isLoading ? (
            <SkeletonBlock shape="table" count={4} label="Loading box score" />
          ) : (
            <EmptyState title="Box score not available yet">The box score fills in once the game starts.</EmptyState>
          )
        ) : null}

        {tab === 'plays' ? (
          live ? (
            <DriveList live={live} />
          ) : q.isLoading ? (
            <SkeletonBlock shape="row" count={4} label="Loading plays" />
          ) : (
            <EmptyState title="Play-by-play not available">Plays appear here once the game is under way.</EmptyState>
          )
        ) : null}

        {tab === 'watch' ? (
          game ? (
            <WatchCard game={game} />
          ) : (
            <EmptyState title="Broadcast details not available">This game is not in the current or previous season's schedule.</EmptyState>
          )
        ) : null}
      </div>
    </>
  )
}
