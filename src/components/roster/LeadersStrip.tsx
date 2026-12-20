import { Section } from '@/components/layout/Section'
import type { RosterLeader } from '@/lib/types'
import { NumberTile } from './NumberTile'

function LeaderBody({ l }: { l: RosterLeader }) {
  return (
    <>
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2">{l.label}</span>
      <span className="mt-1 font-display text-4xl leading-none font-black text-ink-0 tabular">{l.display}</span>
      <span className="mt-3 flex min-w-0 items-center gap-2">
        <NumberTile jersey={l.jersey} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink-0">{l.name}</span>
          <span className="block truncate text-xs text-ink-2">{l.onRoster ? (l.position ?? '') : 'No longer on the roster'}</span>
        </span>
      </span>
    </>
  )
}

/** "Team leaders": horizontal cards (stat, big value, number tile + name). Tapping one opens the player. */
export function LeadersStrip({ leaders, season, onOpen }: { leaders: RosterLeader[]; season: number | null; onOpen: (id: string) => void }) {
  if (!leaders.length) return null
  const card = 'flex h-full w-full flex-col rounded-card border border-line bg-bg-1 p-3 text-left shadow-card'
  return (
    <Section title="Team leaders" action={season ? <span className="text-xs text-ink-2">{season} regular season</span> : null}>
      <ul aria-label="Team leaders" className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {leaders.map((l) => (
          <li key={l.category} className="w-[10.5rem] shrink-0 snap-start">
            {l.onRoster ? (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => onOpen(l.playerId)}
                className={`${card} hover:border-stripe/50 focus-visible:border-stripe`}
              >
                <LeaderBody l={l} />
              </button>
            ) : (
              <div className={card}>
                <LeaderBody l={l} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  )
}
