import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type ConsentStatus = 'unknown' | 'granted' | 'denied'

interface ConsentState {
  status: ConsentStatus
  grant: () => void
  deny: () => void
  reset: () => void
}

/** Ad consent. Only consulted when the provider is a real network; the house card needs none. */
export const useAdConsent = create<ConsentState>()(
  persist(
    (set) => ({
      status: 'unknown',
      grant: () => set({ status: 'granted' }),
      deny: () => set({ status: 'denied' }),
      reset: () => set({ status: 'unknown' }),
    }),
    {
      name: 'cg.ads-consent.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ status }) => ({ status }),
    },
  ),
)
