import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import type { Schedule } from '@/lib/types'
import { completed, recordFromGames } from './util'

/** "9-4 · 1st in AFC North · W1" plus the last five results as lettered pips. */
export function RecordStrip({ schedule }: { schedule: Schedule }) {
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
            {rec?.streak ? <span className="text-sm text-ink-1 tabular">· {rec.streak}</span> : null}
          </p>
          {rec?.divisionRecord || rec?.playoffSeed ? (
            <p className="mt-1 text-xs text-ink-2 tabular">
              {rec.divisionRecord ? `Division ${rec.divisionRecord}` : ''}
              {rec.divisionRecord && rec.playoffSeed ? ' · ' : ''}
              {rec.playoffSeed ? `AFC seed ${rec.playoffSeed}` : ''}
            </p>
          ) : null}
        </div>
        {last5.length ? (
          <div>
            <p className="mb-1 text-right text-[11px] text-ink-2">Last {last5.length}</p>
            <ol className="flex gap-1" aria-label={`Last ${last5.length} results, oldest first: ${last5.map((g) => g.result ?? '?').join(', ')}`}>
              {last5.map((g) => (
                <li
                  key={g.id}
                  title={`${g.weekLabel}: ${g.result ?? ''} ${g.isHome ? 'vs' : 'at'} ${g.opponent.abbr}`}
                  className={cn(
                    'inline-flex size-7 items-center justify-center rounded-md border text-xs font-bold',
                    g.result === 'W' && 'border-win/40 bg-win/12 text-win',
                    g.result === 'L' && 'border-loss/40 bg-loss/12 text-loss',
                    g.result === 'T' && 'border-tie/40 bg-tie/12 text-tie',
                    !g.result && 'border-line text-ink-2',
                  )}
                >
                  <span aria-hidden="true">{g.result ?? '–'}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </Card>
  )
}
