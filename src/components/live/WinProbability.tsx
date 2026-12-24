import type { LiveGame } from '@/lib/types'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import { isFiniteNumber } from '@/lib/animatedNumber'
import { winChance, type WinChance } from '@/lib/winChance'
import { useMyTeamId } from '@/hooks/useMyTeam'

const share = (w: WinChance) => (w.pct != null ? `${w.pct}%` : w.p >= 0.99 ? 'over 99%' : 'under 1%')
const otherShare = (w: WinChance) => (w.pct != null ? `${100 - w.pct}%` : w.p >= 0.99 ? 'under 1%' : 'over 99%')

// The bar's moving edge slides with a transform (no layout work); instant under reduced motion.
const SLIDE = 'transition-transform duration-700 ease-(--ease-out-quick)'

/** Slim two-part bar: the sentence's team on the left (Bengals orange), the other side in grey. */
function WinChanceBar({ w, className, colors }: { w: WinChance; className?: string; colors?: TeamBarColors }) {
  const width = Number.isFinite(w.p) ? Math.min(100, Math.max(0, w.p * 100)) : 50
  const teamColor = colors ? (w.team.id === colors.homeId ? colors.home : colors.away) : null
  const otherColor = colors ? (w.team.id === colors.homeId ? colors.away : colors.home) : null
  // The labels roll to the new % after each play (the sentence above and the aria-label stay exact).
  // Keyed to the team so a switch of favorite (no Bengals game) shows the new numbers at once.
  const rolled = useAnimatedNumber(w.pct, { resetKey: w.team.id, duration: 600 })
  const pct = w.pct != null && isFiniteNumber(rolled) ? rolled : null
  return (
    <div className={className}>
      <div
        role="img"
        aria-label={`Win chance: ${w.team.name} ${share(w)}, ${w.other.name} ${otherShare(w)}`}
        className={cn('relative isolate overflow-hidden rounded-full', colors ? 'h-2.5 ring-1 ring-white/15' : 'h-2 bg-bg-2')}
      >
        {/* Other side: the full track. */}
        <div aria-hidden="true" className={cn('absolute inset-0', otherColor ? undefined : 'bg-ink-2/40')} style={otherColor ? { backgroundColor: otherColor } : undefined} />
        {/* This side: a full-width layer shifted left so its right edge sits at the share. */}
        <div
          aria-hidden="true"
          className={cn('absolute inset-0', SLIDE, teamColor ? undefined : w.isMyTeam ? 'bg-stripe' : 'bg-ink-1')}
          style={{ transform: `translateX(${width - 100}%)`, backgroundColor: teamColor ?? undefined }}
        />
        {otherColor ? (
          <div aria-hidden="true" className={cn('absolute inset-0', SLIDE)} style={{ transform: `translateX(${width}%)` }}>
            <div className="h-full w-0.5 bg-black" />
          </div>
        ) : null}
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between text-xs tabular text-ink-2">
        <span>
          <span className="font-semibold text-ink-1">{w.team.abbr}</span> {pct != null ? `${pct}%` : w.p >= 0.99 ? '>99%' : '<1%'}
        </span>
        <span>
          {pct != null ? `${100 - pct}%` : w.p >= 0.99 ? '<1%' : '>99%'} <span className="font-semibold text-ink-1">{w.other.abbr}</span>
        </span>
      </div>
    </div>
  )
}

/** Optional team-color fills for the bar (Home live card). */
export interface TeamBarColors {
  homeId: string
  home: string
  away: string
}

const CREDIT = 'Win chance via ESPN. Not a prediction from this app.'

/**
 * "Bengals have a 72% chance to win" with a slim bar. Live games only; hidden when ESPN has no
 * win probability for the game. `compact` drops the card (for the Home live hero).
 */
export function WinProbability({ live, className, compact = false, colors }: { live: LiveGame; className?: string; compact?: boolean; colors?: TeamBarColors }) {
  const w = winChance(live, useMyTeamId())
  if (!w) return null
  if (compact) {
    return (
      <div className={cn('rounded-lg border border-line bg-bg-2/40 px-3 py-2.5', className)}>
        <p className="text-sm font-semibold text-ink-0">{w.text}.</p>
        <WinChanceBar w={w} className="mt-2" colors={colors} />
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
