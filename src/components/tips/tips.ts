import { TIP_TIERS, type TipTier } from '@/lib/config'
import { isFixtureHost } from '@/components/settings/TestDataCard'

/** Tiers that have a Stripe link. */
export function liveTiers(tiers: TipTier[] = TIP_TIERS): TipTier[] {
  return tiers.filter((t) => /^https:\/\/(buy|checkout)\.stripe\.com\//.test(t.url))
}

/** Show the tip button when at least one link is set, or on a local dev host (to preview the sheet). */
export function tipsVisible(tiers: TipTier[] = TIP_TIERS, host = typeof window !== 'undefined' ? window.location.hostname : ''): boolean {
  return liveTiers(tiers).length > 0 || isFixtureHost(host)
}
