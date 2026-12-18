import type { AdProvider } from './config'
import type { ConsentStatus } from './consent'

export interface SlotState {
  provider: AdProvider
  placementEnabled: boolean
  /** User preference ("Show sponsor slot"). */
  userEnabled: boolean
  reducedData: boolean
  respectReducedData: boolean
  /** Real networks only. */
  consent: ConsentStatus
  requireConsent: boolean
  /** Real networks only: client id and slot id both configured. */
  networkConfigured: boolean
}

/** Pure visibility rule for an ad slot (no DOM), so it can be unit tested. */
export function shouldRender(s: SlotState): boolean {
  if (s.provider === 'none' || !s.placementEnabled || !s.userEnabled) return false
  if (s.respectReducedData && s.reducedData) return false
  if (s.provider === 'house') return true
  if (!s.networkConfigured) return false
  return !s.requireConsent || s.consent === 'granted'
}
