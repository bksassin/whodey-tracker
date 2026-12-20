import type { StandingRow } from '@/lib/types'
import { Term } from '@/components/ui/Term'

/** Explains the clincher letters that actually appear, plus column abbreviations. */
export function StandingsLegend({ rows, odds = false }: { rows: StandingRow[]; odds?: boolean }) {
  const codes = new Map<string, string>()
  for (const r of rows) if (r.clincher && !codes.has(r.clincher.code)) codes.set(r.clincher.code, r.clincher.description)
  return (
    <div className="mt-4 rounded-card border border-line bg-bg-1 p-3 text-xs text-ink-1">
      <h3 className="mb-1.5 font-semibold uppercase tracking-[0.12em] text-ink-2">Legend</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {[...codes].map(([code, desc]) => (
          <div key={code} className="contents">
            <dt className="font-bold text-tie">{code}</dt>
            <dd>{desc}</dd>
          </div>
        ))}
        <dt className="font-semibold text-ink-0">
          <Term id="seed">Seed</Term>
        </dt>
        <dd>Current conference playoff seed; seeds 1–7 make the playoffs, seed 1 gets the only first-round bye.</dd>
        <dt className="font-semibold text-ink-0">Div / Conf</dt>
        <dd>Record against division / conference opponents.</dd>
        <dt className="font-semibold text-ink-0">Strk</dt>
        <dd>Current streak (W = wins, L = losses, T = ties).</dd>
        {odds ? (
          <>
            <dt className="font-semibold text-ink-0">Playoff %</dt>
            <dd>Chance to make the playoffs, by ESPN FPI (ESPN's projection, not this app's).</dd>
          </>
        ) : null}
      </dl>
    </div>
  )
}
