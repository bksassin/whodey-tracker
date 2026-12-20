import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { TeamMark } from '@/components/ui/TeamMark'
import { cn } from '@/lib/cn'
import { Term } from '@/components/ui/Term'
import { plainScoringPlay, scoringPoints } from '@/lib/plain'
import { useSimpleMode } from '@/store/settings'
import { periodLabel, teamAbbr } from './field'

export function ScoringPlays({ live, className, title = 'Scoring plays' }: { live: LiveGame; className?: string; title?: string }) {
  // Live: newest first ("what just happened?"). Finals read as a story, oldest first.
  const simple = useSimpleMode()
  // Points per play from the running score (scoringPlays are in game order).
  const points = simple ? scoringPoints(live.scoringPlays) : null
  const newestFirst = live.state === 'in'
  const plays = newestFirst ? [...live.scoringPlays].reverse() : live.scoringPlays
  return (
    <Card className={className} aria-label={title}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">{title}</h3>
        {plays.length > 1 ? <p className="text-xs text-ink-2">{newestFirst ? 'Newest first' : 'In order'}</p> : null}
      </div>
      {plays.length === 0 ? (
        <p className="mt-2 text-sm text-ink-1">No points scored yet.</p>
      ) : (
        <ol className="mt-3 space-y-3" aria-label={newestFirst ? `${title}, newest first` : `${title}, in game order`}>
          {plays.map((p, i) => {
            const prevPeriod = i > 0 ? plays[i - 1]!.period : null
            const abbr = teamAbbr(live, p.teamId)
            const plain = points ? plainScoringPlay(p, points.get(p.id)) : null
            return (
              <li key={p.id}>
                {p.period !== prevPeriod ? (
                  <p className={cn('mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2', i > 0 && 'mt-4')}>{periodLabel(p.period)}</p>
                ) : null}
                <div className="flex items-start gap-3">
                  <TeamMark abbr={abbr || '?'} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink-0">
                      <span className="mr-1.5 font-semibold">{plain ? <Term id={plain.term}>{plain.label}</Term> : p.type}</span>
                      {p.text}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-2 tabular">
                      {periodLabel(p.period)} {p.clock}
                      {plain ? <span className="text-ink-1"> · {abbr ? `${abbr} +` : '+'}{plain.detail}</span> : null}
                    </p>
                  </div>
                  <p className="shrink-0 font-display text-lg font-bold tabular" aria-label={`${live.away.abbr} ${p.awayScore}, ${live.home.abbr} ${p.homeScore}`}>
                    {p.awayScore}–{p.homeScore}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
