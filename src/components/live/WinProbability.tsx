import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { winChance, type WinChance } from '@/lib/winChance'

const share = (w: WinChance) => (w.pct != null ? `${w.pct}%` : w.p >= 0.99 ? 'over 99%' : 'under 1%')
const otherShare = (w: WinChance) => (w.pct != null ? `${100 - w.pct}%` : w.p >= 0.99 ? 'under 1%' : 'over 99%')

/** Slim two-part bar: the sentence's team on the left (Bengals orange), the other side in grey. */
function WinChanceBar({ w, className }: { w: WinChance; className?: string }) {
  const width = Math.min(100, Math.max(0, w.p * 100))
  return (
    <div className={className}>
      <div
        role="img"
        aria-label={`Win chance: ${w.team.name} ${share(w)}, ${w.other.name} ${otherShare(w)}`}
        className="flex h-2 overflow-hidden rounded-full bg-bg-2"
      >
        <div className={w.isBengals ? 'bg-stripe' : 'bg-ink-1'} style={{ width: `${width}%` }} />
        <div className="flex-1 bg-ink-2/40" />
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between text-xs tabular text-ink-2">
        <span>
          <span className="font-semibold text-ink-1">{w.team.abbr}</span> {w.pct != null ? `${w.pct}%` : w.p >= 0.99 ? '>99%' : '<1%'}
        </span>
        <span>
          {w.pct != null ? `${100 - w.pct}%` : w.p >= 0.99 ? '<1%' : '>99%'} <span className="font-semibold text-ink-1">{w.other.abbr}</span>
        </span>
      </div>
    </div>
  )
}

const CREDIT = 'Win chance via ESPN. Not a prediction from this app.'

/**
 * "Bengals have a 72% chance to win" with a slim bar. Live games only; hidden when ESPN has no
 * win probability for the game. `compact` drops the card (for the Home live hero).
 */
export function WinProbability({ live, className, compact = false }: { live: LiveGame; className?: string; compact?: boolean }) {
  const w = winChance(live)
  if (!w) return null
  if (compact) {
    return (
      <div className={cn('rounded-lg border border-line bg-bg-2/40 px-3 py-2.5', className)}>
        <p className="text-sm font-semibold text-ink-0">{w.text}.</p>
        <WinChanceBar w={w} className="mt-2" />
        <p className="mt-1 text-[11px] text-ink-2">Win chance via ESPN</p>
      </div>
    )
  }
  return (
    <Card className={className} aria-label="Win chance">
      <h3 className="font-display text-lg font-bold uppercase tracking-wide">Win chance</h3>
      <p className="mt-2 text-base font-semibold text-ink-0">{w.text}.</p>
      <WinChanceBar w={w} className="mt-3" />
      <p className="mt-2 text-xs text-ink-2">{CREDIT}</p>
    </Card>
  )
}
