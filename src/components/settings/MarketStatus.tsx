import { forwardRef } from 'react'
import { MapPin } from 'lucide-react'
import { Chip } from '@/components/ui'
import { isFootprintMarket } from '@/lib/markets'
import type { MarketConfidence } from '@/store/settings'
import { hasLocalTv } from '@/lib/watch'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useSettings } from '@/store/settings'

const CONFIDENCE: Record<MarketConfidence, { text: string; title: string }> = {
  exact: { text: 'Exact', title: 'Matched exactly' },
  approximate: { text: 'Approximate', title: 'Nearest listed market to your ZIP or location. Not Nielsen data.' },
  user: { text: 'Chosen by you', title: 'Picked from the market list' },
}

/** Current market summary. Focusable (tabIndex -1) so callers can move focus here after a change. */
export const MarketStatus = forwardRef<HTMLDivElement>(function MarketStatus(_props, ref) {
  const label = useSettings((s) => s.marketLabel)
  const id = useSettings((s) => s.marketId)
  const conf = useSettings((s) => s.marketConfidence)
  const { id: teamId, team } = useMyTeam()
  const outside = label && hasLocalTv(teamId) && !isFootprintMarket(id)
  return (
    <div ref={ref} tabIndex={-1} aria-live="polite" className="rounded-card border border-line bg-bg-0 p-3 outline-none focus-visible:ring-2 focus-visible:ring-stripe">
      <div className="flex flex-wrap items-center gap-2">
        <MapPin aria-hidden="true" className="size-4 shrink-0 text-stripe" />
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-2">Current market</span>
        {conf ? (
          <Chip variant={conf === 'approximate' ? 'tbd' : 'info'} title={CONFIDENCE[conf].title}>
            {CONFIDENCE[conf].text}
          </Chip>
        ) : null}
      </div>
      <p className="mt-1 text-base font-semibold text-ink-0">{label ?? 'Not set'}</p>
      {!label ? (
        <p className="mt-0.5 text-xs text-ink-1">Set a location to see which local channel carries each game.</p>
      ) : outside ? (
        <p className="mt-0.5 text-xs text-ink-1">Outside the {team.name} broadcast area: local channel listings are only known for {team.name}-area markets.</p>
      ) : null}
    </div>
  )
})
