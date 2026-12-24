import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { periodLabel } from './field'
import { Term } from '@/components/ui/Term'
import { useSimpleMode } from '@/store/settings'
import { useMyTeam } from '@/hooks/useMyTeam'

export function LineScore({ live, className }: { live: LiveGame; className?: string }) {
  const simple = useSimpleMode()
  const myAbbr = useMyTeam().team.abbr
  const n = Math.max(4, live.homeLinescores.length, live.awayLinescores.length)
  const cols = Array.from({ length: n }, (_, i) => i + 1)
  const rows = [
    { team: live.away, ls: live.awayLinescores, total: live.awayScore },
    { team: live.home, ls: live.homeLinescores, total: live.homeScore },
  ]
  return (
    <Card className={className} aria-label="Line score">
      <h3 className="font-display text-lg font-bold uppercase tracking-wide">Line score</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[260px] text-sm tabular">
          <caption className="sr-only">Points by quarter</caption>
          <thead>
            <tr className="text-xs text-ink-2">
              <th scope="col" className="py-1.5 text-left font-medium">
                Team
              </th>
              {cols.map((c) => (
                <th key={c} scope="col" className="w-9 py-1.5 text-center font-medium">
                  {periodLabel(c)}
                </th>
              ))}
              <th scope="col" className="w-10 py-1.5 text-right font-semibold text-ink-1">
                T
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ team, ls, total }) => (
              <tr key={team.id} className={cn('border-t border-line', team.abbr === myAbbr && 'bg-stripe/[0.06]')}>
                <th scope="row" className="py-2 text-left font-semibold">
                  {team.abbr}
                </th>
                {cols.map((c) => (
                  <td key={c} className="py-2 text-center text-ink-1">
                    {ls[c - 1] ?? '–'}
                  </td>
                ))}
                <td className="py-2 text-right font-display text-lg font-bold">{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {simple ? (
        <p className="mt-2 text-xs text-ink-2">
          Points scored in each <Term id="quarter">quarter</Term> (Q1 to Q4{n > 4 ? ', OT = overtime' : ''}). T is the total.
        </p>
      ) : null}
    </Card>
  )
}
