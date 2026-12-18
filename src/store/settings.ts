import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { deviceTimeZone } from '@/lib/time'

export type MarketConfidence = 'exact' | 'approximate' | 'user'

export interface SettingsState {
  /** IANA zone, or 'auto' to follow the device. */
  timeZone: string
  showEastern: boolean
  marketId: string | null
  marketConfidence: MarketConfidence | null
  marketLabel: string | null
  zip: string | null
  onboardingDone: boolean
  reducedData: boolean
  /** Show the reserved sponsor slot (src/ads). No ads are served either way. */
  showSponsorSlot: boolean
  /** Show betting lines (information only, via ESPN/DraftKings). */
  showOdds: boolean
  showNewsImages: boolean
}

export interface SettingsActions {
  set: (patch: Partial<SettingsState>) => void
  clearMarket: () => void
  reset: () => void
}

export const DEFAULT_SETTINGS: SettingsState = {
  timeZone: 'auto',
  showEastern: false,
  marketId: null,
  marketConfidence: null,
  marketLabel: null,
  zip: null,
  onboardingDone: false,
  reducedData: false,
  showSponsorSlot: true,
  showOdds: true,
  showNewsImages: true,
}

export const useSettings = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      clearMarket: () => set({ marketId: null, marketConfidence: null, marketLabel: null, zip: null }),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'cg.settings.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ set: _s, clearMarket: _c, reset: _r, ...state }) => state,
    },
  ),
)

export function resolveTimeZone(tz: string): string {
  return tz === 'auto' ? deviceTimeZone() : tz
}

/** The concrete IANA zone to format times in ('auto' resolves to the device zone). */
export function useResolvedTimeZone(): string {
  const tz = useSettings((s) => s.timeZone)
  return resolveTimeZone(tz)
}
