/**
 * Host adapter: the only place src/ads reads app state. When copying this folder into
 * another app, point these two values at that app's settings (or return constants).
 */
import { useSettings } from '@/store/settings'

export interface HostAdPrefs {
  reducedData: boolean
  showSponsorSlot: boolean
}

export function useHostAdPrefs(): HostAdPrefs {
  const reducedData = useSettings((s) => s.reducedData)
  const showSponsorSlot = useSettings((s) => s.showSponsorSlot)
  return { reducedData, showSponsorSlot }
}
