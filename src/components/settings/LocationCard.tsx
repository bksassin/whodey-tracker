import { useId, useRef, useState } from 'react'
import { List, X } from 'lucide-react'
import { Button, Card, ExternalLink, Sheet } from '@/components/ui'
import { ZIP_ATTRIBUTION } from '@/lib/geo'
import { useSettings } from '@/store/settings'
import { useMyTeam } from '@/hooks/useMyTeam'
import { MarketList } from './MarketList'
import { MarketStatus } from './MarketStatus'
import { UseLocationButton } from './UseLocationButton'
import { ZipForm } from './ZipForm'

export function LocationCard() {
  const id = useId()
  const { team } = useMyTeam()
  const label = useSettings((s) => s.marketLabel)
  const zip = useSettings((s) => s.zip)
  const clearMarket = useSettings((s) => s.clearMarket)
  const [pickerOpen, setPickerOpen] = useState(false)
  const statusRef = useRef<HTMLDivElement>(null)
  // Remount the ZIP form when the location is cleared so its input resets.
  const [formKey, setFormKey] = useState(0)

  const focusStatus = () => requestAnimationFrame(() => statusRef.current?.focus())

  return (
    <Card aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
        Broadcast location
      </h2>
      <p className="mt-0.5 text-sm text-ink-1">Used to show which local channel carries each {team.name} game.</p>

      <div className="mt-3">
        <MarketStatus ref={statusRef} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ZipForm key={formKey} initialZip={zip} onResolved={focusStatus} />
        <div className="space-y-3">
          <UseLocationButton block onResolved={focusStatus} />
          <Button variant="secondary" block onClick={() => setPickerOpen(true)}>
            <List aria-hidden="true" className="size-4" />
            Choose a market
          </Button>
        </div>
      </div>

      {label ? (
        <Button
          variant="ghost"
          className="mt-3"
          onClick={() => {
            clearMarket()
            setFormKey((k) => k + 1)
            focusStatus()
          }}
        >
          <X aria-hidden="true" className="size-4" />
          Clear location
        </Button>
      ) : null}

      <p className="mt-3 text-xs text-ink-2">
        Stored only on this device. Only a ZIP you enter is sent anywhere, to a ZIP lookup service (data from{' '}
        <ExternalLink href={ZIP_ATTRIBUTION.url}>GeoNames</ExternalLink>, CC BY).
      </p>

      <Sheet open={pickerOpen} onClose={() => setPickerOpen(false)} title="Choose a market" description="Pick the TV market you watch in.">
        <MarketList
          onChosen={() => {
            setPickerOpen(false)
            focusStatus()
          }}
        />
      </Sheet>
    </Card>
  )
}
