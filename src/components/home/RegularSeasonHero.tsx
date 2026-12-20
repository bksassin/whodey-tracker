import { Link } from '@tanstack/react-router'
import { ChevronRight, Trophy } from 'lucide-react'
import type { Game, RecordSummary } from '@/lib/types'
import { HeroShell } from './HeroShell'
import { MatchupHero } from './MatchupHero'

export function RegularSeasonHero({ game, reason, record = null }: { game: Game | null; reason?: string; record?: RecordSummary | null }) {
  if (!game) {
    return (
      <HeroShell eyebrow="Next game" label="Next game">
        <p className="mt-4 font-display text-3xl font-black uppercase">No upcoming game listed yet</p>
        <p className="mt-1 text-sm text-ink-1">{reason ?? 'Check the full schedule for updates.'}</p>
      </HeroShell>
    )
  }
  return (
    <MatchupHero
      game={game}
      mode="next"
      pill={reason === 'Bye week' ? `Bye week · Next: ${game.weekLabel}` : `Next game · ${game.weekLabel}`}
      record={record}
      action={
        <Link
          to="/game/$gameId"
          params={{ gameId: game.id }}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-stripe hover:underline press-fade"
        >
          Game details <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      }
    />
  )
}

export function PlayoffPendingHero({ record }: { record: RecordSummary | null }) {
  return (
    <HeroShell eyebrow="Postseason" label="Playoffs">
      <div className="mt-4 flex items-center gap-3">
        <span className="inline-flex size-14 items-center justify-center rounded-card bg-bg-2 text-stripe">
          <Trophy aria-hidden="true" className="size-7" />
        </span>
        <div>
          <p className="font-display text-3xl leading-none font-black uppercase">Playoffs: matchup TBD</p>
          <p className="mt-1 text-sm text-ink-1">
            {record ? `Regular season ${record.summary}` : 'Regular season complete'}
            {record?.playoffSeed ? ` · AFC seed ${record.playoffSeed}` : ''}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm text-ink-1">The opponent, date and kickoff appear here once the league sets the bracket.</p>
    </HeroShell>
  )
}
