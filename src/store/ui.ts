import { create } from 'zustand'

/** Session-only UI state (not persisted). */
interface MarketSheetState {
  /** The "Where do you watch?" sheet (src/components/settings/OnboardingPrompt.tsx). */
  open: boolean
  /** True once anything has asked for the sheet, so its code loads only on demand. */
  requested: boolean
  show: () => void
  hide: () => void
}

export const useMarketSheet = create<MarketSheetState>()((set) => ({
  open: false,
  requested: false,
  show: () => set({ open: true, requested: true }),
  hide: () => set({ open: false }),
}))

/** "How it works", opened from More (src/components/welcome/HowTo.tsx). */
export const useHowToSheet = create<MarketSheetState>()((set) => ({
  open: false,
  requested: false,
  show: () => set({ open: true, requested: true }),
  hide: () => set({ open: false }),
}))

/** The "Tip the developer" sheet (src/components/tips/TipSheet.tsx). */
export const useTipSheet = create<MarketSheetState>()((set) => ({
  open: false,
  requested: false,
  show: () => set({ open: true, requested: true }),
  hide: () => set({ open: false }),
}))
