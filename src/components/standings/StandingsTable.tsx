import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { TeamMark } from '@/components/ui/TeamMark'
import { cn } from '@/lib/cn'
import { Term } from '@/components/ui/Term'
import type { StandingRow, TeamFpi } from '@/lib/types'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { fmtOdds, fmtPct, fmtRecord, isTeamRow, isEliminated } from './format'

export interface StandingsTableProps {
  rows: StandingRow[]
  caption: string
  /** Draw a "playoff line" after this many rows (conference view). */
  cutLineAfter?: number
  /** ESPN FPI by team id: adds a "Playoff %" column. Omit or null to hide it. */
  fpi?: Record<string, TeamFpi> | null
  className?: string
}

const th = 'py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-2 whitespace-nowrap'
const td = 'py-2 tabular whitespace-nowrap'
const R = 'px-1.5 text-right sm:px-2'

export function StandingsTable({ rows, caption, cutLineAfter, fpi, className }: StandingsTableProps) {
  const teamId = useMyTeamId()
  const showOdds = !!fpi
  return (
    <div className={cn('overflow-x-auto rounded-card border border-line bg-bg-1', className)}>
      <table className="w-full border-collapse text-[13px] sm:text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-bg-2/40">
          <tr>
            <th scope="col" className={cn(th, 'w-8 pr-1 pl-2.5 text-left sm:pr-2 sm:pl-3')}>
              <abbr title="Rank" className="no-underline">
                #
              </abbr>
            </th>
            <th scope="col" className={cn(th, 'px-1.5 text-left sm:px-2')}>
              Team
            </th>
            <th scope="col" className={cn(th, R)}>
              <abbr title="Wins-Losses-Ties" className="no-underline">
                W-L-T
              </abbr>
            </th>
            <th scope="col" className={cn(th, R, showOdds && 'hidden sm:table-cell')}>
              <abbr title="Winning percentage" className="no-underline">
                Pct
              </abbr>
            </th>
            <th scope="col" className={cn(th, R, showOdds && 'hidden min-[400px]:table-cell')}>
              <abbr title="Division record" className="no-underline">
                <Term id="division">Div</Term>
              </abbr>
            </th>
            <th scope="col" className={cn(th, R, showOdds ? 'hidden sm:table-cell' : 'hidden min-[400px]:table-cell')}>
              <abbr title="Conference record" className="no-underline">
                <Term id="conference">Conf</Term>
              </abbr>
            </th>
            <th scope="col" className={cn(th, R, 'hidden sm:table-cell')}>
              <abbr title="Streak" className="no-underline">
                Strk
              </abbr>
            </th>
            <th scope="col" className={cn(th, R, 'hidden lg:table-cell')}>
              <abbr title="Points for" className="no-underline">
                PF
              </abbr>
            </th>
            <th scope="col" className={cn(th, R, 'hidden lg:table-cell')}>
              <abbr title="Points against" className="no-underline">
                PA
              </abbr>
            </th>
            {showOdds ? (
              <th scope="col" className={cn(th, R)}>
                <abbr title="Chance to make the playoffs (ESPN FPI)" className="no-underline">
                  <span className="sm:hidden">Playoff</span>
                  <span className="hidden sm:inline">Playoff %</span>
                </abbr>
              </th>
            ) : null}
            <th scope="col" className={cn(th, 'pr-3 pl-2 text-right', showOdds && 'hidden min-[400px]:table-cell')}>
              Seed
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const mine = isTeamRow(r, teamId)
            const out = isEliminated(r)
            const belowCut = cutLineAfter !== undefined && i === cutLineAfter && i > 0
            return (
              <tr
                key={r.team.id}
                aria-current={mine ? 'true' : undefined}
                className={cn(
                  'border-b border-line last:border-0',
                  mine && 'bg-stripe/12',
                  out && 'text-ink-2',
                  belowCut && 'border-t-2 border-t-stripe/60',
                )}
              >
                <td className={cn(td, 'pr-1 pl-2.5 text-left text-ink-2 sm:pr-2 sm:pl-3', mine && 'shadow-[inset_3px_0_0_var(--color-stripe)]')}>{i + 1}</td>
                <th scope="row" className="px-1.5 py-1.5 text-left font-normal sm:px-2">
                  <span className="flex min-h-9 items-center gap-2">
                    <TeamMark abbr={r.team.abbr} size="sm" className={cn(out && 'opacity-60')} />
                    <span className="min-w-0">
                      <span className={cn('block font-semibold', out ? 'text-ink-2' : 'text-ink-0')}>
                        <span className="sm:hidden">{r.team.name}</span>
                        <span className="hidden sm:inline">{r.team.displayName}</span>
                        {r.clincher ? (
                          <sup className="ml-0.5 font-bold text-tie" title={r.clincher.description}>
                            {r.clincher.code}
                          </sup>
                        ) : null}
                      </span>
                      {r.clincher ? (
                        <span className={cn('text-[11px] text-ink-2', mine ? 'block' : 'hidden whitespace-nowrap sm:block')}>
                          {r.clincher.code} — {r.clincher.description}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </th>
                <td className={cn(td, R, !out && 'text-ink-0 font-semibold')}>{fmtRecord(r)}</td>
                <td className={cn(td, R, showOdds && 'hidden sm:table-cell')}>{fmtPct(r.winPct)}</td>
                <td className={cn(td, R, showOdds && 'hidden min-[400px]:table-cell')}>{r.divisionRecord ?? '—'}</td>
                <td className={cn(td, R, showOdds ? 'hidden sm:table-cell' : 'hidden min-[400px]:table-cell')}>{r.conferenceRecord ?? '—'}</td>
                <td className={cn(td, R, 'hidden sm:table-cell')}>{r.streak ?? '—'}</td>
                <td className={cn(td, R, 'hidden lg:table-cell')}>{r.pointsFor ?? '—'}</td>
                <td className={cn(td, R, 'hidden lg:table-cell')}>{r.pointsAgainst ?? '—'}</td>
                {showOdds ? (
                  <td className={cn(td, R, !out && 'text-ink-0')}>
                    <AnimatedNumber value={fpi?.[r.team.id]?.playoffPct} decimals={1} format={fmtOdds} fallback={fmtOdds(null)} />
                  </td>
                ) : null}
                <td
                  className={cn(
                    td,
                    'pr-3 pl-2 text-right font-semibold',
                    showOdds && 'hidden min-[400px]:table-cell',
                    r.playoffSeed && r.playoffSeed <= 7 && !out ? 'text-ink-0' : 'text-ink-2',
                  )}
                >
                  {r.playoffSeed ?? '—'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
