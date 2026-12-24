import { ChevronDown } from 'lucide-react'
import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { TeamMark } from '@/components/ui/TeamMark'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { plainDownText, plainDriveResult } from '@/lib/plain'
import { useSimpleMode } from '@/store/settings'
import { periodLabel, scoringTeamByPlay, teamAbbr } from './field'
import { PlainPlayLine } from './Plain'

/** Drives most recent first; the current drive starts open. */
export function DriveList({ live, className }: { live: LiveGame; className?: string }) {
  const simple = useSimpleMode()
  const teamId = useMyTeamId()
  if (live.drives.length === 0) {
    return <EmptyState className={className} title="Play-by-play not available">Drives show here once the game is under way and the source publishes them.</EmptyState>
  }
  const scorer = scoringTeamByPlay(live)
  const typeById = new Map(live.scoringPlays.map((p) => [p.id, p.type]))
  return (
    <Card className={className} padded={false} aria-label="Drives">
      <h3 className="px-4 pt-4 font-display text-lg font-bold uppercase tracking-wide sm:px-5">Drives</h3>
      <ul className="mt-2 divide-y divide-line">
        {live.drives.map((d, i) => {
          const abbr = teamAbbr(live, d.teamId)
          // Credit the team that scored, not the drive's offense (defensive / return TDs).
          const sp = d.isScore ? d.plays.find((p) => p.scoringPlay && scorer.has(p.id)) : undefined
          const scoredBy = sp ? scorer.get(sp.id)! : d.teamId
          const scoreLabel = `${teamAbbr(live, scoredBy) || abbr} ${(sp && typeById.get(sp.id)) || 'score'}`
          return (
            <li key={d.id}>
              <details open={d.current || (i === 0 && live.state === 'in')} className="group">
                <summary className="press-row flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-bg-2/50 sm:px-5 [&::-webkit-details-marker]:hidden">
                  <TeamMark abbr={abbr || '?'} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      <span>{(simple ? plainDriveResult(d.result) : d.result) ?? (d.current ? 'In progress' : 'Drive')}</span>
                      {d.current && live.state === 'in' ? <Chip variant="info">Current</Chip> : null}
                      {d.isScore ? (
                        scoredBy === teamId ? <Chip variant="win">{scoreLabel}</Chip> : <Chip variant="info">{scoreLabel}</Chip>
                      ) : null}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-2 tabular">
                      {d.description}
                      {d.startText ? ` · from ${d.startText}` : ''}
                    </p>
                  </div>
                  <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-ink-2 transition-transform group-open:rotate-180" />
                </summary>
                {d.plays.length === 0 ? (
                  <p className="px-4 pb-3 text-sm text-ink-1 sm:px-5">No plays listed for this drive.</p>
                ) : (
                  <ol className="space-y-2 px-4 pb-4 sm:px-5">
                    {d.plays.map((p) => (
                      <li key={p.id} className="rounded-lg bg-bg-2/50 px-3 py-2">
                        <p className="text-xs text-ink-2 tabular">
                          {periodLabel(p.period)} {p.clock}
                          {p.downDistanceText ? ` · ${simple ? plainDownText(p.downDistanceText) : p.downDistanceText}` : ''}
                        </p>
                        <PlainPlayLine play={p} teams={[live.home, live.away]} className="mt-1" />
                        <p className="mt-0.5 text-sm text-ink-0">
                          {p.scoringPlay ? (
                            <span className="mr-1 font-semibold text-stripe">{teamAbbr(live, scorer.get(p.id)) ? `${teamAbbr(live, scorer.get(p.id))} score.` : 'Score.'}</span>
                          ) : null}
                          {p.isTurnover ? <span className="mr-1 font-semibold text-loss">Turnover.</span> : null}
                          {p.text}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </details>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
