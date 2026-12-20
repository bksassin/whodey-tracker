import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { TeamMark } from '@/components/ui/TeamMark'
import type { Game } from '@/lib/types'
import { useResolvedTimeZone } from '@/store/settings'
import { fmtDate } from '@/lib/time'
import { resultVariant, vsAt } from './util'
import { ScorePair } from '@/components/ui/ScorePair'

export function LastResultCard({ game, title = 'Last game' }: { game: Game; title?: string }) {
  const tz = useResolvedTimeZone()
  return (
    <Card aria-label={title} padded={false}>
      <Link to="/game/$gameId" params={{ gameId: game.id }} className="press-row flex min-h-11 items-center gap-3 rounded-card p-4 hover:bg-bg-2/40 sm:p-5">
        <TeamMark abbr={game.opponent.abbr} size="md" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">
            {title} · {game.weekLabel}
          </p>
          <p className="mt-0.5 truncate text-sm text-ink-0">
            {vsAt(game)} {game.opponent.displayName}
            <span className="text-ink-2"> · {fmtDate(game.date, tz)}</span>
          </p>
        </div>
        <Chip variant={resultVariant(game.result)}>{game.result ?? 'Final'}</Chip>
        <ScorePair us={game.isHome ? game.homeScore : game.awayScore} them={game.isHome ? game.awayScore : game.homeScore} className="font-display text-2xl font-bold" />
        {game.overtime ? <span className="text-xs text-ink-2">OT</span> : null}
        <ChevronRight aria-hidden="true" className="size-4 text-ink-2" />
      </Link>
    </Card>
  )
}
