import { useState } from 'react'
import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/cn'
import { columnLegend } from '@/lib/plain'
import { useSimpleMode } from '@/store/settings'
import { useMyTeamId } from '@/hooks/useMyTeam'

const LABELS: Record<string, string> = {
  passing: 'Passing',
  rushing: 'Rushing',
  receiving: 'Receiving',
  defensive: 'Defense',
  interceptions: 'INT',
  fumbles: 'Fumbles',
  kickReturns: 'Kick ret',
  puntReturns: 'Punt ret',
  kicking: 'Kicking',
  punting: 'Punting',
}

export function PlayerStats({ live, className }: { live: LiveGame; className?: string }) {
  const simple = useSimpleMode()
  const cats = Array.from(new Set(live.playerStats.map((c) => c.name)))
  const [cat, setCat] = useState(cats[0] ?? 'passing')
  const teamId = useMyTeamId()
  const [team, setTeam] = useState<string>(live.away.id === teamId ? live.away.id : live.home.id)
  if (cats.length === 0) {
    return (
      <Card className={className} aria-label="Player stats">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">Player stats</h3>
        <p className="mt-2 text-sm text-ink-1">Player stats appear once the game starts.</p>
      </Card>
    )
  }
  const current = live.playerStats.find((c) => c.name === cat && c.teamId === team)
  return (
    <Card className={className} aria-label="Player stats">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">Player stats</h3>
        <SegmentedControl
          label="Team"
          value={team}
          onChange={setTeam}
          options={[
            { value: live.away.id, label: live.away.abbr },
            { value: live.home.id, label: live.home.abbr },
          ]}
        />
      </div>
      <div role="tablist" aria-label="Stat category" className="-mx-1 mt-3 flex gap-1 overflow-x-auto pb-1">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={c === cat}
            onClick={() => setCat(c)}
            className={cn(
              'press min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold whitespace-nowrap',
              c === cat ? 'bg-bg-2 text-ink-0 ring-1 ring-stripe/40' : 'text-ink-1 hover:text-ink-0',
            )}
          >
            {LABELS[c] ?? c}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-2 overflow-x-auto">
        {!current || current.rows.length === 0 ? (
          <p className="py-3 text-sm text-ink-1">No {LABELS[cat]?.toLowerCase() ?? cat} stats for this team.</p>
        ) : (
          <table className="w-full min-w-max text-sm tabular">
            <caption className="sr-only">{current.label}</caption>
            <thead>
              <tr className="text-xs text-ink-2">
                <th scope="col" className="sticky left-0 bg-bg-1 py-1.5 pr-3 text-left font-medium">
                  Player
                </th>
                {current.columns.map((c) => (
                  <th key={c} scope="col" className="px-2 py-1.5 text-right font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {current.rows.map((r) => (
                <tr key={r.name} className="border-t border-line">
                  <th scope="row" className="sticky left-0 bg-bg-1 py-2 pr-3 text-left font-semibold whitespace-nowrap">
                    {r.shortName}
                    {r.position ? <span className="ml-1 text-xs font-normal text-ink-2">{r.position}</span> : null}
                  </th>
                  {r.stats.map((v, i) => (
                    <td key={i} className="px-2 py-2 text-right text-ink-1">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {simple && current && current.rows.length > 0 ? <ColumnLegend category={current.name} columns={current.columns} /> : null}
    </Card>
  )
}

/** "New to football": what the column abbreviations mean. */
function ColumnLegend({ category, columns }: { category: string; columns: string[] }) {
  const items = columnLegend(category, columns)
  if (!items.length) return null
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-line pt-3 text-xs text-ink-1">
      {items.map((c) => (
        <div key={c.abbr} className="contents">
          <dt className="font-semibold text-ink-0 tabular">{c.abbr}</dt>
          <dd>{c.meaning}</dd>
        </div>
      ))}
    </dl>
  )
}
