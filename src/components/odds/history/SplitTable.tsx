import { signedLine } from '@/lib/odds'
import { cn } from '@/lib/cn'
import { Term } from '@/components/ui/Term'
import { bucketLabel, pctText, rec2, rec3, share, type SplitRow } from './splits'
import { useUnits } from '@/store/settings'
import { useMyTeam } from '@/hooks/useMyTeam'

const th = 'py-2 px-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-2 whitespace-nowrap sm:px-2'
const td = 'py-2 px-1.5 tabular whitespace-nowrap sm:px-2'
const R = 'text-right'

/** value · G · SU · ATS · cover % · O/U · avg line · avg total. */
export function SplitTable({ rows, column, caption }: { rows: SplitRow[]; column: string; caption: string }) {
  const units = useUnits()
  const { team } = useMyTeam()
  return (
    <div className="relative overflow-x-auto rounded-card border border-line bg-bg-1">
      <table className="w-full border-collapse text-[13px] sm:text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-bg-2/40">
          <tr>
            <th scope="col" className={cn(th, 'sticky left-0 z-10 bg-bg-1 pl-3 text-left')}>
              {column}
            </th>
            <th scope="col" className={cn(th, R)}>
              <abbr title="Games with a line" className="no-underline">
                G
              </abbr>
            </th>
            <th scope="col" className={cn(th, R)}>
              <abbr title="Straight-up record (wins-losses-ties)" className="no-underline">
                SU
              </abbr>
            </th>
            <th scope="col" className={cn(th, R)}>
              <abbr title="Against the spread (covers-misses-pushes)" className="no-underline">
                <Term id="ats">ATS</Term>
              </abbr>
            </th>
            <th scope="col" className={cn(th, R)}>
              <abbr title="Cover rate, pushes not counted" className="no-underline">
                Cover
              </abbr>
            </th>
            <th scope="col" className={cn(th, R)}>
              <abbr title="Over/under (overs-unders-pushes)" className="no-underline">
                <Term id="over-under">O/U</Term>
              </abbr>
            </th>
            <th scope="col" className={cn(th, R)}>
              <abbr title={`Average ${team.name} closing spread (negative = favored)`} className="no-underline">
                Avg line
              </abbr>
            </th>
            <th scope="col" className={cn(th, R, 'pr-3')}>
              <abbr title="Average closing total" className="no-underline">
                Avg total
              </abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const cover = share(r.ats)
            return (
              <tr key={r.key} className="border-b border-line last:border-0">
                <th scope="row" className={cn(td, 'sticky left-0 z-10 max-w-44 truncate bg-bg-1 pl-3 text-left font-semibold text-ink-0 sm:max-w-none')} title={bucketLabel(r.label, units)}>
                  {bucketLabel(r.label, units)}
                </th>
                <td className={cn(td, R, 'text-ink-1')}>{r.games}</td>
                <td className={cn(td, R)}>{rec2(r.su)}</td>
                <td className={cn(td, R, 'font-semibold text-ink-0')}>{rec3(r.ats)}</td>
                <td className={cn(td, R, cover == null ? 'text-ink-2' : cover > 0.5 ? 'text-win' : cover < 0.5 ? 'text-loss' : 'text-ink-1')}>{pctText(r.ats)}</td>
                <td className={cn(td, R)}>{rec2(r.ou)}</td>
                <td className={cn(td, R, 'text-ink-1')}>{r.avgSpread == null ? '–' : signedLine(r.avgSpread)}</td>
                <td className={cn(td, R, 'pr-3 text-ink-1')}>{r.avgTotal ?? '–'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
