import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { FreshnessIndicator, type FreshnessStatus } from '@/components/ui/FreshnessIndicator'
import { Term } from '@/components/ui/Term'
import { OddsChip } from '@/components/odds'
import { teamResultOf } from '@/components/live/field'
import { FieldPanel } from '@/components/live/FieldPanel'
import { LastPlay } from '@/components/live/LastPlay'
import { LiveStatusLine } from '@/components/live/Plain'
import { withTeams } from '@/components/live/withTeams'
import { SituationLine } from '@/components/live/SituationLine'
import { useLiveRefresh } from '@/components/live/useLiveRefresh'
import { WinProbability } from '@/components/live/WinProbability'
import { useMyTeam } from '@/hooks/useMyTeam'
import { simFixture } from '@/lib/api'
import { inRedZone, liveHeroHeading } from '@/lib/liveScore'
import { matchupFills } from '@/lib/teamColors'
import type { LiveGame } from '@/lib/types'
import { LiveScorePanel } from './LiveScorePanel'
import { resultVariant, resultWord } from './util'

/**
 * The live game card (Home and Game Center): the split team-color score panel (same look as the matchup hero), then
 * the situation, field, last play, win chance, freshness and the Game Center link.
 */
export function HomeLiveHero({
  live: rawLive,
  fetchedAt,
  freshness,
  staleAfterSec = 90,
  neutral = false,
  showLink = true,
}: {
  live: LiveGame
  fetchedAt: string | null
  freshness: FreshnessStatus
  staleAfterSec?: number
  /** Neutral-site game (from the schedule; the live feed does not carry it). */
  neutral?: boolean
  /** Game Center link and the small win-chance bar; Game Center itself shows the full card instead. */
  showLink?: boolean
}) {
  const live = withTeams(rawLive)
  const refresh = useLiveRefresh(live.gameId)
  const headingId = useId()
  const team = useMyTeam()
  const fills = matchupFills(live.away.abbr, live.home.abbr, team.team.abbr)
  const isIn = live.state === 'in'
  const s = live.situation
  const sim = simFixture()
  const result = teamResultOf(live, team.id)

  return (
    <Card variant="hero" padded={false} aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        {liveHeroHeading(live, neutral)}
      </h2>
      <LiveScorePanel live={live} fills={fills} neutral={neutral} />

      <div className="px-4 pt-3 pb-1.5 sm:px-5">
        {/* Pieces that render nothing take no space. */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 empty:hidden">
            {inRedZone(live) ? (
              <Chip variant="info" className="border-stripe/50 text-stripe">
                <Term id="red-zone">Red zone</Term>
              </Chip>
            ) : null}
            {result ? <Chip variant={resultVariant(result)}>{`${result} · ${resultWord(result)}`}</Chip> : null}
            {isIn && !live.replay ? <OddsChip gameId={live.gameId} /> : null}
            {sim ? (
              <Chip variant="info" className="border-tie/60 text-tie" title={`Fixture ${sim}: not real game data`}>
                Test data
              </Chip>
            ) : null}
            {live.replay ? (
              <Chip variant="info" className="border-tie/60 text-tie" title="Replay of a finished game, not live">
                Replay
              </Chip>
            ) : null}
          </div>
          <LiveStatusLine live={live} />
          {isIn ? (
            <>
              <SituationLine live={live} />
              <FieldPanel live={live} />
              <LastPlay live={live} accent />
              {showLink ? <WinProbability live={live} compact colors={{ homeId: live.home.id, home: fills.home.bg, away: fills.away.bg }} /> : null}
            </>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <FreshnessIndicator fetchedAt={fetchedAt} status={freshness} staleAfterSec={staleAfterSec} final={live.state === 'post'} onRefresh={refresh} />
          {showLink ? (
            <Link to="/game-center" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
              Open Game Center <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
