import { useState } from 'react'
import { List } from 'lucide-react'
import { Button, Sheet } from '@/components/ui'
import { useSettings } from '@/store/settings'
import { useMarketSheet } from '@/store/ui'
import { MarketList } from './MarketList'
import { UseLocationButton } from './UseLocationButton'
import { ZipForm } from './ZipForm'

/**
 * "Where do you watch?" sheet. Mounted once in the AppShell and opened on request (Where to Watch card, header pill)
 * via useMarketSheet; it never opens by itself, so a friend opening a shared link sees the page, not a sheet (UX audit O1).
 * Any outcome (set, skip, close) marks onboarding done, which quiets the inline "Find my channel" prompt.
 */
export default function OnboardingPrompt() {
  const open = useMarketSheet((s) => s.open)
  const hide = useMarketSheet((s) => s.hide)
  const set = useSettings((s) => s.set)
  const [picking, setPicking] = useState(false)

  const finish = () => {
    set({ onboardingDone: true })
    hide()
    setPicking(false)
    // If the trigger is gone (e.g. the prompt hid itself), move focus to the page instead of leaving it on <body>.
    window.setTimeout(() => {
      if (document.activeElement === document.body || !document.activeElement?.isConnected) {
        document.getElementById('main')?.focus({ preventScroll: true })
      }
    }, 50)
  }

  return (
    <Sheet open={open} onClose={finish} title="Where do you watch?" description="Set your location to see which local channel carries each game. Saved only on this device.">
      {!open ? null : picking ? (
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
