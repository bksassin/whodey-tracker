import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import type { Schedule } from '@/lib/types'
import { completed, recordFromGames } from './util'
import { TeamPath } from './TeamPath'
import { useMyTeam } from '@/hooks/useMyTeam'

/** "W1" / "L2" / "T1" -> "Won 1" / "Lost 2" / "Tied 1" (a bare "W1" next to a schedule reads like Week 1). */
export function streakText(streak: string): string {
  const m = /^([WLT])(\d+)$/i.exec(streak.trim())
  if (!m) return streak
  const verb = { W: 'Won', L: 'Lost', T: 'Tied' }[m[1]!.toUpperCase() as 'W' | 'L' | 'T']
  return `${verb} ${m[2]}`
}

/** "9-4 · 1st in AFC North · Won 1" (ESPN's text for the followed team) plus the last five results as lettered pips with the opponent under each. */
export function RecordStrip({ schedule }: { schedule: Schedule }) {
  const conference = useMyTeam().conference
  const rec = schedule.record
  const last5 = completed(schedule).slice(-5)
  const summary = rec?.summary ?? recordFromGames(schedule).text
  return (
    <Card aria-label="Season record">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-2">{schedule.season} record</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-4xl leading-none font-black text-stripe tabular">{summary}</span>
            {rec?.standingSummary ? <span className="text-sm text-ink-0">{rec.standingSummary}</span> : null}
            {rec?.streak ? <span className="text-sm text-ink-1 tabular">· {streakText(rec.streak)}</span> : null}
          </p>
          {rec?.divisionRecord || rec?.playoffSeed ? (
            <p className="mt-1 text-xs text-ink-2 tabular">
              {rec.divisionRecord ? `Division ${rec.divisionRecord}` : ''}
              {rec.divisionRecord && rec.playoffSeed ? ' · ' : ''}
              {rec.playoffSeed ? `${conference} seed ${rec.playoffSeed}` : ''}
            </p>
          ) : null}
        </div>
        {last5.length ? (
          <div>
            <p className="mb-1 text-right text-[11px] text-ink-2">Last {last5.length}</p>
            <ol className="flex gap-1" aria-label={`Last ${last5.length} results, oldest first: ${last5.map((g) => `${g.result ?? '?'} ${g.isHome ? 'vs' : 'at'} ${g.opponent.abbr}`).join(', ')}`}>
              {last5.map((g) => (
                <li
                  key={g.id}
                  title={`${g.weekLabel}: ${g.result ?? ''} ${g.isHome ? 'vs' : 'at'} ${g.opponent.abbr}`}
                  className="flex flex-col items-center gap-0.5"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'inline-flex size-7 items-center justify-center rounded-md border text-xs font-bold',
                      g.result === 'W' && 'border-win/40 bg-win/12 text-win',
                      g.result === 'L' && 'border-loss/40 bg-loss/12 text-loss',
                      g.result === 'T' && 'border-tie/40 bg-tie/12 text-tie',
                      !g.result && 'border-line text-ink-2',
                    )}
                  >
                    {g.result ?? '–'}
                  </span>
                  <span aria-hidden="true" className="text-[10px] leading-none text-ink-2">
                    {g.opponent.abbr}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
      <TeamPath className="mt-3 border-t border-line pt-1" />
    </Card>
  )
}
