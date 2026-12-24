import { Link } from '@tanstack/react-router'
import { Card } from '@/components/ui/Card'
import { SkeletonBlock } from '@/components/ui/Skeleton'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { useStandings } from '@/hooks/queries'
import { useMyTeam } from '@/hooks/useMyTeam'
import { TeamMark } from '@/components/ui/TeamMark'
import { cn } from '@/lib/cn'
import { divisionRowsFor } from '@/lib/myStandings'

const pct = (n: number) => n.toFixed(3).replace(/^0/, '')

export function MiniStandings({ className }: { className?: string }) {
  const q = useStandings()
  const team = useMyTeam()
  if (q.isPending) return <SkeletonBlock shape="table" count={4} label="Loading standings" />
  if (!q.data) {
    return (
      <StatusBanner variant="error" action={{ label: 'Retry', onClick: () => void q.refetch() }}>
        Couldn't load standings.
      </StatusBanner>
    )
  }
  const rows = divisionRowsFor(q.data, team.id)
  return (
    <Card className={className} aria-label={`${team.divisionLabel} standings`} padded={false}>
      <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">{team.divisionLabel}</h3>
        <Link to="/standings" className="inline-flex min-h-11 items-center text-sm font-semibold text-stripe hover:underline press-fade">
          Full standings
        </Link>
      </div>
      <table className="mt-1 w-full text-sm tabular">
        <caption className="sr-only">
          {team.divisionLabel} standings, {q.data.season}
        </caption>
        <thead>
          <tr className="text-xs text-ink-2">
            <th scope="col" className="py-1.5 pl-4 text-left font-medium sm:pl-5">Team</th>
            <th scope="col" className="py-1.5 text-right font-medium">W-L{rows.some((r) => r.ties) ? '-T' : ''}</th>
            <th scope="col" className="py-1.5 text-right font-medium">Pct</th>
            <th scope="col" className="py-1.5 pr-4 text-right font-medium sm:pr-5">Div</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const mine = r.team.id === team.id
            return (
              <tr key={r.team.id} className={cn('border-t border-line', mine && 'bg-stripe/12')}>
                <th scope="row" className="py-2.5 pl-4 text-left font-semibold sm:pl-5">
                  <span className="inline-flex items-center gap-2 align-middle">
                    <span className="w-3 text-ink-2">{i + 1}</span>
                    <TeamMark abbr={r.team.abbr} size="sm" />
                    {r.team.name}
                  </span>
                  {r.clincher ? <span className="ml-1 text-xs text-ink-2" title={r.clincher.description}>{r.clincher.code}</span> : null}
                </th>
                <td className="py-2.5 text-right">{r.wins}-{r.losses}{rows.some((x) => x.ties) ? `-${r.ties}` : ''}</td>
                <td className="py-2.5 text-right text-ink-1">{pct(r.winPct)}</td>
                <td className="py-2.5 pr-4 text-right text-ink-1 sm:pr-5">{r.divisionRecord ?? '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="h-2" />
      {q.isError ? <p className="px-4 pb-3 text-xs text-tie sm:px-5">Showing saved standings; refresh failed.</p> : null}
    </Card>
  )
}
