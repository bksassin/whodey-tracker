import { useCallback } from 'react'
import { useSettings } from '@/store/settings'
import { marketLabel, type MarketResolution } from '@/lib/geo'
import type { Market } from '@/lib/markets'

export const OTHER_MARKET_LABEL = 'Other market'

/** Store writers shared by Settings and the onboarding prompt. */
export function useMarketActions() {
  const set = useSettings((s) => s.set)
  const fromZip = useCallback(
    (r: MarketResolution, zip: string) => set({ marketId: r.market.id, marketConfidence: 'approximate', marketLabel: r.label, zip }),
    [set],
  )
  const fromPosition = useCallback(
    (r: MarketResolution) => set({ marketId: r.market.id, marketConfidence: 'approximate', marketLabel: r.label, zip: null }),
    [set],
  )
  const choose = useCallback(
    (m: Market | null) =>
      m
        ? set({ marketId: m.id, marketConfidence: 'user', marketLabel: marketLabel(m), zip: null })
        : set({ marketId: null, marketConfidence: 'user', marketLabel: OTHER_MARKET_LABEL, zip: null }),
    [set],
  )
  return { fromZip, fromPosition, choose }
}
