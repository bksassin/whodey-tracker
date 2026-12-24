import type { LiveGame, StatLine } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { plainStatLabel } from '@/lib/plain'
import { useSimpleMode } from '@/store/settings'
import { useMyTeam } from '@/hooks/useMyTeam'

const COMPACT = ['totalYards', 'netPassingYards', 'rushingYards', 'firstDowns', 'thirdDownEff', 'turnovers', 'possessionTime']
const FULL = [
  'totalYards',
  'netPassingYards',
  'rushingYards',
  'firstDowns',
  'thirdDownEff',
  'fourthDownEff',
  'redZoneAttempts',
  'totalOffensivePlays',
  'yardsPerPlay',
  'completionAttempts',
  'sacksYardsLost',
  'totalPenaltiesYards',
  'turnovers',
  'possessionTime',
]
// Lower is better for these (bar still shows share; label clarifies).
const num = (s: string): number | null => {
  const t = s.trim()
  if (/^\d+:\d+$/.test(t)) {
    const [m, sec] = t.split(':').map(Number)
    return m! * 60 + sec!
  }
  if (/^\d+-\d+$/.test(t) || t.includes('/')) {
    const [a, b] = t.split(/[-/]/).map(Number)
    // efficiencies "5-10" compare as rates; "8-75" penalties compare by first number
    return b ? a! / b! : a!
  }
  const n = Number.parseFloat(t)
  return Number.isFinite(n) ? n : null
}

function Row({ s, live, simple, myAbbr }: { s: StatLine; live: LiveGame; simple: boolean; myAbbr: string }) {
  const a = num(s.away)
  const h = num(s.home)
  const total = (a ?? 0) + (h ?? 0)
  const aPct = a != null && h != null && total > 0 ? (a / total) * 100 : 50
  const awayMine = live.away.abbr === myAbbr
  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between gap-2 text-sm tabular">
        <span className="w-16 font-semibold text-ink-0">{s.away}</span>
        <span className={cn('min-w-0 flex-1 text-center text-xs text-ink-1', !simple && 'truncate')}>{simple ? plainStatLabel(s.name, s.label) : s.label}</span>
        <span className="w-16 text-right font-semibold text-ink-0">{s.home}</span>
      </div>
      {a != null && h != null ? (
        <div className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
          <div className={cn('rounded-l-full', awayMine ? 'bg-stripe' : 'bg-ink-2')} style={{ width: `${aPct}%` }} />
          <div className={cn('flex-1 rounded-r-full', awayMine ? 'bg-ink-2' : 'bg-stripe')} />
        </div>
      ) : null}
    </div>
  )
}

export function TeamStats({ live, compact, className }: { live: LiveGame; compact?: boolean; className?: string }) {
  const simple = useSimpleMode()
  const myAbbr = useMyTeam().team.abbr
  const order = compact ? COMPACT : FULL
  const byName = new Map(live.teamStats.map((s) => [s.name, s]))
  let rows = order.map((n) => byName.get(n)).filter((s): s is StatLine => !!s)
  if (!compact) rows = [...rows, ...live.teamStats.filter((s) => !order.includes(s.name))]
  return (
    <Card className={className} aria-label="Team stats">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide">Team stats</h3>
        <p className="text-xs font-semibold text-ink-2">
          {live.away.abbr} · {live.home.abbr}
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-1">Team stats appear once the game starts.</p>
      ) : (
        <div className="mt-1 divide-y divide-line">
          {rows.map((s) => (
            <Row key={s.name} s={s} live={live} simple={simple} myAbbr={myAbbr} />
          ))}
        </div>
      )}
    </Card>
  )
}
