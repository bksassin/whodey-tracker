import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { cn } from '@/lib/cn'
import type { Conference, Division, StandingRow, TeamFpi } from '@/lib/types'
import { fmtOdds, fmtRecord, isTeamRow, isEliminated } from './format'
import { teamColors } from '@/lib/teamColors'
import { useMyTeam } from '@/hooks/useMyTeam'

/** Small two-color team swatch (main color, then second color). Decorative: the row names the team. */
function TeamSwatch({ abbr, faded }: { abbr: string; faded: boolean }) {
  const c = teamColors(abbr)
  return (
    <span
      aria-hidden="true"
      className={cn('mr-2 inline-block h-3.5 w-2.5 rounded-[3px] align-[-2px] ring-1 ring-white/15 ring-inset', faded && 'opacity-50')}
      style={{ background: `linear-gradient(90deg, ${c.primary} 60%, ${c.secondary} 60%)` }}
    />
  )
}

export const DIVISION_NAMES: readonly Division[] = ['East', 'North', 'South', 'West']

/** Rows of one division, in the order they appear in `rows` (conference order keeps ESPN's ranking). */
export function divisionRows(rows: StandingRow[], conference: Conference, division: Division): StandingRow[] {
  return rows.filter((r) => r.conference === conference && r.division === division)
}

function DivisionCard({ conference, division, rows, fpi }: { conference: Conference; division: Division; rows: StandingRow[]; fpi: Record<string, TeamFpi> | null }) {
  const team = useMyTeam()
  const ours = conference === team.conference && division === team.division
  const title = `${conference} ${division}`
  return (
    <div className={cn('min-w-0 rounded-card border bg-bg-1 p-3', ours ? 'border-stripe/70 ring-1 ring-stripe/30' : 'border-line')}>
      <table className="w-full border-collapse text-sm">
        <caption className={cn('mb-1.5 text-left font-display text-base font-bold uppercase tracking-wide', ours ? 'text-stripe' : 'text-ink-0')}>{title}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Team</th>
            <th scope="col">Record</th>
            {fpi ? <th scope="col">Playoff chance (ESPN FPI)</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const mine = isTeamRow(r, team.id)
            const out = isEliminated(r)
            return (
              <tr key={r.team.id} aria-current={mine ? 'true' : undefined} className={cn('border-b border-line last:border-0', mine && 'bg-stripe/12', out && 'text-ink-2')}>
                <th scope="row" className={cn('py-1.5 pl-2 text-left font-normal whitespace-nowrap', mine && 'shadow-[inset_3px_0_0_var(--color-stripe)]')}>
                  <TeamSwatch abbr={r.team.abbr} faded={out} />
                  <abbr title={r.team.displayName} className={cn('font-bold no-underline', out ? 'text-ink-2' : 'text-ink-0')}>
                    {r.team.abbr}
                  </abbr>
                  {r.clincher ? (
                    <sup className="ml-0.5 font-bold text-tie" title={r.clincher.description}>
                      {r.clincher.code}
                    </sup>
                  ) : null}
                </th>
                <td className={cn('py-1.5 text-right whitespace-nowrap tabular', !out && 'font-semibold text-ink-0')}>{fmtRecord(r)}</td>
                {fpi ? <td className="w-11 py-1.5 pr-1.5 pl-1 text-right text-xs whitespace-nowrap tabular text-ink-2">
                    <AnimatedNumber value={fpi[r.team.id]?.playoffPct} decimals={1} format={fmtOdds} fallback={fmtOdds(null)} />
                  </td> : null}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Clincher letters are ESPN's (`*` bye, `z` division, `y` wild card, `x` playoff berth, `e` eliminated). */
/** All eight divisions: 1 column on phones, 2 at md, 4 at xl. The followed team's division outlined in orange. */
export function LeagueGrid({ afc, nfc, fpi }: { afc: StandingRow[]; nfc: StandingRow[]; fpi: Record<string, TeamFpi> | null }) {
  const confs: [Conference, StandingRow[]][] = [
    ['AFC', afc],
    ['NFC', nfc],
  ]
  return (
    <div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {confs.flatMap(([c, rows]) =>
          DIVISION_NAMES.map((d) => {
            const list = divisionRows(rows, c, d)
            return list.length ? <DivisionCard key={c + d} conference={c} division={d} rows={list} fpi={fpi} /> : null
          }),
        )}
      </div>
      <p className="mt-3 text-xs text-ink-2">
        <span className="font-bold text-tie">*</span> clinched bye · <span className="font-bold text-tie">z</span> division ·{' '}
        <span className="font-bold text-tie">y</span> wild card · <span className="font-bold text-tie">x</span> playoff spot ·{' '}
        <span className="font-bold text-tie">e</span> eliminated
        {fpi ? ' · Playoff % by ESPN FPI' : ''}
      </p>
    </div>
  )
}
