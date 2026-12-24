import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { ShareFinal } from '@/components/live/ShareFinal'
import { teamResultOf } from '@/components/live/field'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { useMyTeam } from '@/hooks/useMyTeam'
import { liveHeroHeading, panelGame } from '@/lib/liveScore'
import { matchupFills } from '@/lib/teamColors'
import type { Game, LiveGame, RecordSummary } from '@/lib/types'
import { LiveScorePanel } from './LiveScorePanel'
import { TeamPath } from './TeamPath'
import { resultVariant, resultWord } from './util'

/** Home after the game: the final score in both teams' colors, the result, sharing and where the team stands now. */
export function PostGameHero({ game, live, record }: { game: Game; live?: LiveGame; record: RecordSummary | null }) {
  const headingId = useId()
  const { team, id } = useMyTeam()
  const g = panelGame(game, live)
  const result = game.result ?? teamResultOf(g, id)
  return (
    <Card variant="hero" padded={false} aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        {liveHeroHeading(g, game.neutralSite)}
      </h2>
      <LiveScorePanel live={g} fills={matchupFills(g.away.abbr, g.home.abbr, team.abbr)} neutral={game.neutralSite} />
      <div className="px-4 pt-3 pb-3 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <p className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-[0.14em] text-stripe uppercase">
            {game.weekLabel}
            {result ? <Chip variant={resultVariant(result)}>{`${result} · ${resultWord(result)}`}</Chip> : null}
          </p>
          <ShareFinal game={g} label={game.weekLabel} gameId={game.id} />
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2">
          <p className="text-sm text-ink-1">
            {team.name} record: <span className="font-semibold text-ink-0 tabular">{record?.summary ?? '—'}</span>
            {record?.standingSummary ? ` · ${record.standingSummary}` : ''}
          </p>
          <Link to="/game/$gameId" params={{ gameId: game.id }} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade">
            Box score <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <TeamPath />
      </div>
    </Card>
  )
}
