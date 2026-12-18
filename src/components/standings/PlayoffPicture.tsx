import { TeamMark } from '@/components/ui/TeamMark'
import { cn } from '@/lib/cn'
import type { StandingRow } from '@/lib/types'
import { fmtRecord, isBengals, isEliminated } from './format'

function TeamLine({ r, seed, note }: { r: StandingRow; seed?: number | null; note?: string }) {
  const cin = isBengals(r)
  return (
    <li
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5',
        cin && 'bg-stripe/12 shadow-[inset_3px_0_0_var(--color-stripe)]',
        isEliminated(r) && 'text-ink-2',
      )}
    >
      <span className="w-5 text-right font-display text-lg font-black tabular text-ink-1">{seed ?? ''}</span>
      <TeamMark abbr={r.team.abbr} size="sm" />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate font-semibold', isEliminated(r) ? 'text-ink-2' : 'text-ink-0')}>
          {r.team.displayName}
          {r.clincher ? <sup className="ml-0.5 font-bold text-tie">{r.clincher.code}</sup> : null}
        </span>
        {note ? <span className="block text-[11px] text-ink-2">{note}</span> : null}
      </span>
      <span className="tabular text-sm text-ink-1">{fmtRecord(r)}</span>
    </li>
  )
}

/** Seeds 1-7 (1 = first-round bye), then teams still alive, then eliminated teams. */
export function PlayoffPicture({ rows }: { rows: StandingRow[] }) {
  const seeded = rows.filter((r) => r.playoffSeed !== null && r.playoffSeed <= 7).sort((a, b) => a.playoffSeed! - b.playoffSeed!)
  const rest = rows.filter((r) => !seeded.includes(r))
  const hunt = rest.filter((r) => !isEliminated(r))
  const out = rest.filter(isEliminated)
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="min-w-0 rounded-card border border-line bg-bg-1 p-3">
        <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-1">If the season ended today</h3>
        <ol>
          {seeded.map((r) => (
            <TeamLine
              key={r.team.id}
              r={r}
              seed={r.playoffSeed}
              note={r.playoffSeed === 1 ? 'First-round bye' : r.playoffSeed! <= 4 ? 'Division leader' : 'Wild card'}
            />
          ))}
        </ol>
      </div>
      <div className="min-w-0 space-y-4">
        {hunt.length ? (
          <div className="min-w-0 rounded-card border border-line bg-bg-1 p-3">
            <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-1">In the hunt</h3>
            <ul>
              {hunt.map((r) => (
                <TeamLine key={r.team.id} r={r} />
              ))}
            </ul>
          </div>
        ) : null}
        {out.length ? (
          <div className="rounded-card border border-line bg-bg-1 p-3 opacity-80">
            <h3 className="mb-1 px-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">Eliminated</h3>
            <ul>
              {out.map((r) => (
                <TeamLine key={r.team.id} r={r} />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  )
}
