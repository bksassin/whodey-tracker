import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { standingsHowTo } from '@/lib/plainStandings'
import type { StandingRow } from '@/lib/types'
import { useSimpleMode } from '@/store/settings'
import { useMyTeam } from '@/hooks/useMyTeam'
import { isTeamRow } from './format'

/**
 * "New to football": a collapsed "How to read this table" note above a standings table, with the
 * followed team's row as the example. Renders nothing when the mode is off.
 */
export function HowToRead({ rows, odds, compact = false, className }: { rows: StandingRow[]; odds: boolean; compact?: boolean; className?: string }) {
  const simple = useSimpleMode()
  const team = useMyTeam()
  if (!simple) return null
  const items = standingsHowTo({ example: rows.find((r) => isTeamRow(r, team.id)) ?? null, odds, compact, team })
  return (
    <details className={cn('group mb-3 rounded-card border border-line bg-bg-1 px-3 text-sm text-ink-1', className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink-0 hover:text-stripe [&::-webkit-details-marker]:hidden">
        <span>How to read this table</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 pb-3 text-xs">
        {items.map((it) => (
          <div key={it.label} className="contents">
            <dt className="font-semibold whitespace-nowrap text-ink-0">{it.label}</dt>
            <dd>{it.meaning}</dd>
          </div>
        ))}
      </dl>
      {compact ? null : <p className="pb-3 text-xs text-ink-2">Some columns only fit on wider screens: turn your phone sideways to see more.</p>}
    </details>
  )
}
