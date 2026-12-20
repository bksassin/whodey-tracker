import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import type { Schedule } from '@/lib/types'
import { bengalsScore, completed, resultVariant, vsAt } from './util'

export function PrevSeasonResults({ schedule }: { schedule: Schedule }) {
  const games = completed(schedule)
  return (
    <Card padded={false} aria-label={`${schedule.season} results`}>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
          <h3 className="font-display text-lg font-bold uppercase tracking-wide">{schedule.season} results</h3>
          <span className="flex items-center gap-1 text-sm text-ink-1">
            {games.length} games
            <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
          </span>
        </summary>
        <ul className="divide-y divide-line border-t border-line">
          {games.map((g) => (
            <li key={g.id}>
              <Link to="/game/$gameId" params={{ gameId: g.id }} className="press-row flex min-h-11 items-center gap-3 px-4 py-2 text-sm hover:bg-bg-2/40 sm:px-5">
                <span className="w-24 shrink-0 text-xs text-ink-2">{g.weekLabel}</span>
                <span className="min-w-0 flex-1 truncate">
                  {vsAt(g)} {g.opponent.abbr}
                </span>
                <Chip variant={resultVariant(g.result)}>{g.result ?? 'F'}</Chip>
                <span className="w-14 text-right font-semibold tabular">{bengalsScore(g)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  )
}
