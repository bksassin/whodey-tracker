import { useState } from 'react'
import { List } from 'lucide-react'
import { Button, Sheet } from '@/components/ui'
import { simFixture } from '@/lib/api'
import { useSettings } from '@/store/settings'
import { useReplay } from '@/hooks/useReplay'
import { MarketList } from './MarketList'
import { UseLocationButton } from './UseLocationButton'
import { ZipForm } from './ZipForm'

/**
 * First-launch "Where do you watch?" sheet. Mounted at the top of Home.
 * Never blocks: any outcome (set, skip, close) marks onboarding done. Hidden with ?sim= fixtures and in replay mode.
 */
export default function OnboardingPrompt() {
  const done = useSettings((s) => s.onboardingDone)
  const set = useSettings((s) => s.set)
  const [picking, setPicking] = useState(false)
  const replay = useReplay()
  if (done || simFixture() || replay) return null

  const finish = () => {
    set({ onboardingDone: true })
    // The sheet unmounts with the dialog, so move focus to the page instead of leaving it on <body>.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body || !document.activeElement?.isConnected) {
        document.getElementById('main')?.focus({ preventScroll: true })
      }
    })
  }

  return (
    <Sheet open onClose={finish} title="Where do you watch?" description="Set your location to see which local channel carries each game. Saved only on this device.">
      {picking ? (
        <div>
          <MarketList autoFocus onChosen={finish} />
          <Button variant="ghost" className="mt-2" onClick={() => setPicking(false)}>
            Back
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <ZipForm onResolved={finish} />
          <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-ink-2" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
          <UseLocationButton block onResolved={finish} />
          <Button variant="secondary" block onClick={() => setPicking(true)}>
            <List aria-hidden="true" className="size-4" />
            Choose a market
          </Button>
          <Button variant="ghost" block onClick={finish}>
            Skip for now
          </Button>
        </div>
      )}
    </Sheet>
  )
}
