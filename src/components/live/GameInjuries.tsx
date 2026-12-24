import { injuryChipVariant } from '@/components/home/InjuryList'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { TeamMark } from '@/components/ui/TeamMark'
import { useInjuriesFor } from '@/hooks/queries'
import { useMyTeam } from '@/hooks/useMyTeam'
import { splitInjuries } from '@/lib/injuries'
import type { TeamRef } from '@/lib/types'
import { useSimpleMode } from '@/store/settings'

function TeamInjuries({ team }: { team: TeamRef }) {
  const q = useInjuriesFor(team.id)
  const { game, longTerm } = splitInjuries(q.data ?? [])
  return (
    <section aria-label={`${team.name} injuries`} className="border-t border-line px-4 py-3 sm:px-5">
      <h3 className="flex items-center gap-2 font-semibold text-ink-0">
        <TeamMark abbr={team.abbr} size="sm" />
        {team.name}
      </h3>
      {q.isPending ? (
        <p className="mt-2 text-sm text-ink-2">Loading…</p>
      ) : !q.data ? (
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-ink-1">
          Couldn't load this report.
          <button type="button" onClick={() => void q.refetch()} className="press-fade min-h-11 font-semibold text-stripe hover:underline">
            Retry
          </button>
        </p>
      ) : (
        <>
          {game.length ? (
            <ul className="mt-1 divide-y divide-line/60">
              {game.map((i) => (
                <li key={i.name + i.status} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {i.name}
                      {i.position ? <span className="ml-1.5 text-xs font-normal text-ink-2">{i.position}</span> : null}
                    </p>
                    {i.detail ? <p className="text-xs text-ink-2">{i.detail}</p> : null}
                  </div>
                  <Chip variant={injuryChipVariant(i.statusCode, i.status)}>{i.status}</Chip>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-1">No one listed for this game.</p>
          )}
          {longTerm.length ? (
            <p className="mt-2 text-xs text-ink-2">
              <span className="font-semibold text-ink-1">Out long term:</span> {longTerm.map((i) => (i.position ? `${i.name} (${i.position})` : i.name)).join(', ')}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}

/** Both teams' injury reports, for the followed team's next (or current) game. */
export function GameInjuries({ opponent }: { opponent: TeamRef }) {
  const { team } = useMyTeam()
  const simple = useSimpleMode()
  return (
    <Card padded={false} aria-label="Injury reports">
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
        <h2 className="font-display text-lg font-bold uppercase tracking-wide">Injury reports</h2>
        <p className="text-xs text-ink-2">Source ESPN</p>
      </div>
      {simple ? (
        <p className="px-4 pb-3 text-sm text-ink-1 sm:px-5">Questionable means they might play, doubtful means they probably won't, and out means they won't.</p>
      ) : null}
      <TeamInjuries team={opponent} />
      <TeamInjuries team={team} />
    </Card>
  )
}
