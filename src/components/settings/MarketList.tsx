import { useId, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { MARKETS, type Market } from '@/lib/markets'
import { useSettings } from '@/store/settings'
import { hasLocalTv } from '@/lib/watch'
import { useMyTeam } from '@/hooks/useMyTeam'
import { useMarketActions } from './useMarketActions'

const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
  PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico',
}

const BY_NAME: Market[] = [...MARKETS].sort((a, b) => a.name.localeCompare(b.name))
/** Footprint markets first, then alphabetical. */
const SORTED: Market[] = [...BY_NAME].sort((a, b) => Number(!!b.footprint) - Number(!!a.footprint))

/** `areaFirst`: list the team's broadcast area first (only for a team whose area is known). */
export function filterMarkets(q: string, areaFirst = true): Market[] {
  const list = areaFirst ? SORTED : BY_NAME
  const s = q.trim().toLowerCase()
  if (!s) return list
  return list.filter((m) => {
    const hay = `${m.name} ${m.state} ${STATE_NAMES[m.state] ?? ''}`.toLowerCase()
    return hay.includes(s)
  })
}

export interface MarketListProps {
  onChosen?: (m: Market | null) => void
  autoFocus?: boolean
  className?: string
}

/** Searchable list of markets.json plus "Not listed / other". Sets confidence 'user'. */
export function MarketList({ onChosen, autoFocus, className }: MarketListProps) {
  const id = useId()
  const [q, setQ] = useState('')
  const { id: teamId, team } = useMyTeam()
  const hasArea = hasLocalTv(teamId)
  const results = useMemo(() => filterMarkets(q, hasArea), [q, hasArea])
  const currentId = useSettings((s) => s.marketId)
  const currentLabel = useSettings((s) => s.marketLabel)
  const { choose } = useMarketActions()

  const pick = (m: Market | null) => {
    choose(m)
    onChosen?.(m)
  }

  const row = 'press-row flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-bg-1 focus-visible:bg-bg-1'

  return (
    <div className={className}>
      <label htmlFor={`${id}-q`} className="block text-sm font-semibold text-ink-0">
        Search markets
      </label>
      <input
        id={`${id}-q`}
        type="search"
        autoFocus={autoFocus}
        autoComplete="off"
        placeholder="City or state"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-describedby={`${id}-count`}
        className="mt-1 min-h-11 w-full rounded-card border border-line bg-bg-0 px-3 text-base text-ink-0 placeholder:text-ink-2 focus:border-stripe"
      />
      <p id={`${id}-count`} aria-live="polite" className="mt-1 text-xs text-ink-2">
        {results.length} {results.length === 1 ? 'market' : 'markets'}
        {q ? ` matching "${q.trim()}"` : ''}.{hasArea ? ` ${team.name}-area markets are listed first.` : ''}
      </p>
      <ul className="mt-2 max-h-[45dvh] space-y-0.5 overflow-y-auto rounded-card border border-line bg-bg-0 p-1" aria-label="Markets">
        {results.map((m) => {
          const selected = m.id === currentId
          return (
            <li key={m.id}>
              <button type="button" className={row} onClick={() => pick(m)} aria-current={selected ? 'true' : undefined}>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-ink-0">{m.name}</span>
                  <span className="text-ink-1">, {m.state}</span>
                  {hasArea && m.footprint ? <span className="ml-2 text-[11px] font-semibold uppercase tracking-wider text-stripe">{team.name} area</span> : null}
                </span>
                {selected ? <Check aria-label="Current market" className="size-4 shrink-0 text-stripe" /> : null}
              </button>
            </li>
          )
        })}
        {results.length === 0 ? <li className="px-3 py-2 text-sm text-ink-1">No listed market matches. Choose "Not listed" below.</li> : null}
        <li className="border-t border-line pt-0.5">
          <button
            type="button"
            className={cn(row, 'text-ink-1')}
            onClick={() => pick(null)}
            aria-current={!currentId && currentLabel ? 'true' : undefined}
          >
            <span className="flex-1">Not listed / other market</span>
            {!currentId && currentLabel ? <Check aria-label="Current market" className="size-4 shrink-0 text-stripe" /> : null}
          </button>
        </li>
      </ul>
    </div>
  )
}
