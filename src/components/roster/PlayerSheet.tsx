import type { ReactNode } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { fmtBirthDate, LIST_LABELS, leadsFor, positionEntry, statusLabel, UNITS } from '@/lib/roster'
import type { RosterLeader, RosterPlayer } from '@/lib/types'
import { useSimpleMode } from '@/store/settings'
import { NumberTile } from './NumberTile'
import { PlayerStatusChip } from './PlayerRow'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink-0 tabular">{children}</dd>
    </div>
  )
}

function experienceText(years: number | null): string | null {
  if (years === null) return null
  if (years <= 0) return 'Rookie'
  return `${years} ${years === 1 ? 'year' : 'years'}`
}

function PlayerDetails({ p, leaders, leadersSeason }: { p: RosterPlayer; leaders: RosterLeader[]; leadersSeason: number | null }) {
  const simple = useSimpleMode()
  const entry = positionEntry(p.position)
  const leads = leadsFor(p.id, leaders)
  const unit = UNITS.find((u) => u.value === p.unit)?.label ?? null
  const status = statusLabel(p)
  const exp = experienceText(p.experience)
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <NumberTile jersey={p.jersey} size="xl" label={p.jersey ? `Number ${p.jersey}` : 'No number listed'} />
        <div className="min-w-0">
          <p className="text-lg font-semibold text-ink-0">{p.positionName}</p>
          <p className="text-sm text-ink-1">
            {unit}
            {p.list !== 'active' ? ` · ${LIST_LABELS[p.list]}` : ''}
          </p>
          {status ? (
            <div className="mt-1.5">
              <PlayerStatusChip player={p} short={false} />
            </div>
          ) : null}
        </div>
      </div>

      {simple && entry ? (
        <p className="rounded-card border border-line bg-bg-1 p-3 text-sm text-ink-1">
          <span className="font-semibold text-ink-0">
            {entry.abbr} — {entry.name}.
          </span>{' '}
          {entry.line}
        </p>
      ) : null}

      {leads.length ? (
        <div className="rounded-card border border-stripe/40 bg-stripe/10 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stripe">
            Team leader{leadersSeason ? `, ${leadersSeason} regular season` : ''}
          </p>
          <ul className="mt-1.5 space-y-1">
            {leads.map((l) => (
              <li key={l.category} className="text-sm text-ink-0">
                <span className="font-semibold">{l.label}:</span> <span className="tabular">{l.display}</span>
                {l.detail ? <span className="block text-xs text-ink-1 tabular">{l.detail}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Fact label="Number">{p.jersey ?? 'Not listed'}</Fact>
        <Fact label="Position">
          {p.positionName} ({p.position})
        </Fact>
        {p.age !== null ? (
          <Fact label="Age">
            {p.age}
            {p.birthDate ? <span className="block text-xs text-ink-2">Born {fmtBirthDate(p.birthDate)}</span> : null}
          </Fact>
        ) : null}
        {p.height ? <Fact label="Height">{p.height}</Fact> : null}
        {p.weightLb !== null ? <Fact label="Weight">{p.weightLb} lbs</Fact> : null}
        {exp ? <Fact label="Experience">{exp}</Fact> : null}
        {p.college ? <Fact label="College">{p.college}</Fact> : null}
        {p.birthPlace ? <Fact label="Hometown">{p.birthPlace}</Fact> : null}
        <Fact label="Roster">{LIST_LABELS[p.list]}</Fact>
        {p.injury ? <Fact label="Injury status">{p.injury}</Fact> : null}
      </dl>
      <p className="text-xs text-ink-2">Source: ESPN.</p>
    </div>
  )
}

/** Bottom sheet with one player's details. Stays mounted so focus returns to the row on close. */
export function PlayerSheet({
  player,
  leaders,
  leadersSeason,
  onClose,
}: {
  player: RosterPlayer | null
  leaders: RosterLeader[]
  leadersSeason: number | null
  onClose: () => void
}) {
  const description = player ? [player.jersey ? `#${player.jersey}` : null, player.positionName].filter(Boolean).join(' · ') : undefined
  return (
    <Sheet open={player !== null} onClose={onClose} title={player?.name ?? 'Player'} description={description}>
      {player ? <PlayerDetails p={player} leaders={leaders} leadersSeason={leadersSeason} /> : null}
    </Sheet>
  )
}
