import { Button } from '@/components/ui/Button'
import { activeProvider, isRealNetwork } from './config'
import { useAdConsent } from './consent'

/** Compact bottom sheet asking for ad consent. Only for real networks; never for the house card. */
export function ConsentBanner() {
  const status = useAdConsent((s) => s.status)
  const grant = useAdConsent((s) => s.grant)
  const deny = useAdConsent((s) => s.deny)
  if (!isRealNetwork(activeProvider()) || status !== 'unknown') return null
  return (
    <div
      role="dialog"
      aria-label="Ad consent"
      className="fixed inset-x-3 bottom-[calc(56px+env(safe-area-inset-bottom)+12px)] z-40 mx-auto max-w-md rounded-card border border-line bg-bg-2 p-4 shadow-elevated lg:bottom-4"
    >
      <p className="text-sm text-ink-0">This app would show ads. Allow personalised ads?</p>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" onClick={grant}>
          Allow
        </Button>
        <Button variant="ghost" onClick={deny}>
          No thanks
        </Button>
      </div>
    </div>
  )
}
