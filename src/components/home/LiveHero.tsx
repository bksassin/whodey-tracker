import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { FreshnessIndicator, type FreshnessStatus } from '@/components/ui/FreshnessIndicator'
import { Card } from '@/components/ui/Card'
import { StripeTexture } from '@/components/ui/StripeTexture'
import { Scoreboard, withTeams } from '@/components/live/Scoreboard'
import { FieldPanel } from '@/components/live/FieldPanel'
import { SituationLine } from '@/components/live/SituationLine'
import { LastPlay } from '@/components/live/LastPlay'
import { LiveStatusLine } from '@/components/live/Plain'
import { WinProbability } from '@/components/live/WinProbability'
import { useLiveRefresh } from '@/components/live/useLiveRefresh'
import type { LiveGame } from '@/lib/types'

export function LiveHero({
  live: rawLive,
  fetchedAt,
  freshness,
  showLink = true,
  staleAfterSec = 90,
}: {
  live: LiveGame
  fetchedAt: string | null
  freshness: FreshnessStatus
  showLink?: boolean
  staleAfterSec?: number
}) {
  const live = withTeams(rawLive)
  const refresh = useLiveRefresh(live.gameId)
  return (
    <Card variant="hero" aria-label="Live game">
      <StripeTexture seed={5} opacity={0.04} />
      <Scoreboard live={live} />
      <LiveStatusLine live={live} className="mt-3" />
      {live.state === 'in' ? (
        <>
          <SituationLine live={live} className="mt-4" />
          <FieldPanel live={live} className="mt-3" />
          <LastPlay live={live} className="mt-3" />
          {/* Home only: the Game Center and game page show the full win-chance card. */}
          {showLink ? <WinProbability live={live} compact className="mt-3" /> : null}
        </>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <FreshnessIndicator fetchedAt={fetchedAt} status={freshness} staleAfterSec={staleAfterSec} final={live.state === 'post'} onRefresh={refresh} />
        {showLink ? (
          <Link to="/game-center" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
            Open Game Center <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        ) : null}
      </div>
    </Card>
  )
}

/** Shown when a game is in progress per the schedule but the live feed has not loaded. */
export function GameDayHeroFallback({ game, onRetry }: { game: import('@/lib/types').Game; onRetry: () => void }) {
  return (
    <Card variant="hero" aria-label="Live game">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stripe">In progress</p>
      <p className="mt-3 font-display text-3xl font-black uppercase">
        {game.away.abbr} {game.awayScore ?? ''} – {game.home.abbr} {game.homeScore ?? ''}
      </p>
      <p className="mt-1 text-sm text-ink-1">{game.statusDetail}</p>
      <button type="button" onClick={onRetry} className="press mt-3 min-h-11 rounded-lg px-3 text-sm font-semibold text-stripe hover:bg-bg-2">
        Load live details
      </button>
    </Card>
  )
}
