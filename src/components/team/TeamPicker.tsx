import { useId, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { TeamMark } from '@/components/ui/TeamMark'
import { cn } from '@/lib/cn'
import { filterTeams } from '@/lib/teamPicker'
import type { TeamInfo } from '@/lib/teams'

export interface TeamPickerProps {
  /** The team picked now (marked in the list); omit on first open, when nothing is picked yet. */
  currentId?: string
  onPick: (team: TeamInfo) => void
}

/** All 32 teams by division, with a search box. One tap picks. */
export function TeamPicker({ currentId, onPick }: TeamPickerProps) {
  const id = useId()
  const [q, setQ] = useState('')
  const groups = useMemo(() => filterTeams(q), [q])
  const count = groups.reduce((n, g) => n + g.teams.length, 0)

  return (
    <div>
      <label htmlFor={`${id}-q`} className="sr-only">
        Search teams
      </label>
      <input
        id={`${id}-q`}
        type="search"
        autoComplete="off"
        placeholder="Search by city or team"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="min-h-11 w-full rounded-card border border-line bg-bg-0 px-3 text-base text-ink-0 placeholder:text-ink-2 focus:border-stripe"
      />
      <p aria-live="polite" className="sr-only">
        {q ? `${count} ${count === 1 ? 'team' : 'teams'} found` : ''}
      </p>
      {/* Keeps its height while searching, so the sheet doesn't jump under your finger. */}
      <div className="mt-3 min-h-[45dvh] space-y-4">
        {groups.map((g) => (
          <section key={g.label} aria-labelledby={`${id}-${g.label.replace(' ', '-')}`}>
            <h3 id={`${id}-${g.label.replace(' ', '-')}`} className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-2">
              {g.label}
            </h3>
            <ul className="mt-1.5 grid grid-cols-2 gap-2">
              {g.teams.map((t) => {
                const on = t.id === currentId
                return (
                  <li key={t.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onPick(t)}
                      aria-current={on ? 'true' : undefined}
                      aria-label={t.displayName}
                      className={cn(
                        'press flex min-h-14 w-full items-center gap-2.5 rounded-card border bg-bg-1 px-2 text-left',
                        on ? 'border-ink-0' : 'border-line hover:border-ink-2',
                      )}
                    >
                      <TeamMark abbr={t.abbr} size="md" />
                      <span aria-hidden="true" className="min-w-0 flex-1">
                        <span className="block truncate text-xs text-ink-1">{t.location}</span>
                        <span className="block truncate text-sm font-semibold text-ink-0">{t.name}</span>
                      </span>
                      {on ? <Check aria-hidden="true" className="size-4 shrink-0 text-ink-0" /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {count === 0 ? <p className="text-sm text-ink-1">No team matches “{q.trim()}”. Try a city or a nickname.</p> : null}
      </div>
    </div>
  )
}
