import { TeamMark } from '@/components/ui/TeamMark'
import { Term } from '@/components/ui/Term'
import { cn } from '@/lib/cn'
import type { StandingRow } from '@/lib/types'
import { PLAYOFF_FORMAT } from '@/lib/plainStandings'
import { useSimpleMode } from '@/store/settings'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { fmtRecord, isTeamRow, isEliminated } from './format'

function SeedLine({ r }: { r: StandingRow }) {
  const mine = isTeamRow(r, useMyTeamId())
  const seed = r.playoffSeed!
  return (
    <li
      aria-current={mine ? 'true' : undefined}
      className={cn('flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5', mine && 'bg-stripe/12 shadow-[inset_3px_0_0_var(--color-stripe)]')}
    >
      <span className="w-5 text-right font-display text-lg font-black tabular text-ink-1">{seed}</span>
      <TeamMark abbr={r.team.abbr} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-semibold text-ink-0">
            <span className="sm:hidden">{r.team.name}</span>
            <span className="hidden sm:inline">{r.team.displayName}</span>
          </span>
          {r.clincher ? (
            <sup className="font-bold text-tie" title={r.clincher.description}>
              {r.clincher.code}
            </sup>
          ) : null}
          {seed === 1 ? (
            <span className="rounded-full border border-stripe/40 bg-stripe/10 px-1.5 text-[10px] font-bold uppercase tracking-wide text-stripe">
              Bye
            </span>
          ) : null}
        </span>
        <span className="block text-[11px] text-ink-2">
          {seed === 1 ? (
            <Term id="first-round-bye">First-round bye</Term>
          ) : seed <= 4 ? (
            <>
              <Term id="division">Division</Term> leader
            </>
          ) : (
            <Term id="wild-card">Wild card</Term>
          )}
        </span>
      </span>
      <span className="tabular text-sm text-ink-1">{fmtRecord(r)}</span>
    </li>
  )
}

function AbbrList({ title, rows, dim }: { title: string; rows: StandingRow[]; dim?: boolean }) {
  const teamId = useMyTeamId()
  if (!rows.length) return null
  return (
    <div className={cn('mt-3 border-t border-line px-2 pt-3', dim && 'opacity-80')}>
      <h4 className={cn('mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]', dim ? 'text-ink-2' : 'text-ink-1')}>{title}</h4>
      <ul className="flex flex-wrap gap-1.5">
        {rows.map((r) => {
          const mine = isTeamRow(r, teamId)
          return (
            <li
              key={r.team.id}
              title={`${r.team.displayName} ${fmtRecord(r)}`}
              aria-current={mine ? 'true' : undefined}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs tabular',
                mine ? 'border-stripe/60 bg-stripe/12 text-ink-0' : 'border-line bg-bg-2/40',
                dim ? 'text-ink-2' : 'text-ink-1',
              )}
            >
              <span className={cn('font-bold', !dim && 'text-ink-0')}>{r.team.abbr}</span>
              <span>{fmtRecord(r)}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function ConferenceColumn({ title, rows }: { title: string; rows: StandingRow[] }) {
  const seeded = rows.filter((r) => r.playoffSeed !== null && r.playoffSeed <= 7).sort((a, b) => a.playoffSeed! - b.playoffSeed!)
  const rest = rows.filter((r) => !seeded.includes(r))
  return (
    <div className="min-w-0 rounded-card border border-line bg-bg-1 p-3">
      <h3 className="mb-1 flex items-baseline justify-between px-2 text-xs font-semibold uppercase tracking-[0.12em] text-ink-1">
        <span className="font-display text-base font-bold tracking-wide text-ink-0">{title}</span>
        <span>
          <Term id="playoff-picture">If the season ended today</Term>
        </span>
      </h3>
      {rows.length ? (
        <>
          <ol aria-label={`${title} seeds 1 to 7`}>
            {seeded.map((r) => (
              <SeedLine key={r.team.id} r={r} />
            ))}
          </ol>
          <AbbrList title="In the hunt" rows={rest.filter((r) => !isEliminated(r))} />
          <AbbrList title="Eliminated" rows={rest.filter(isEliminated)} dim />
        </>
      ) : (
        <p className="px-2 py-3 text-sm text-ink-2">{title} standings are not available right now.</p>
      )}
    </div>
  )
}

/** AFC | NFC: seeds 1-7 (seed 1 = bye), then teams still alive, then eliminated teams. Seeds are ESPN's. */
export function PlayoffPicture({ afc, nfc }: { afc: StandingRow[]; nfc: StandingRow[] }) {
  const simple = useSimpleMode()
  const grid = (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <ConferenceColumn title="AFC" rows={afc} />
      <ConferenceColumn title="NFC" rows={nfc} />
    </div>
  )
  if (!simple) return grid
  return (
    <>
      <p className="mb-3 text-sm leading-snug text-ink-1">{PLAYOFF_FORMAT}</p>
      {grid}
    </>
  )
}
