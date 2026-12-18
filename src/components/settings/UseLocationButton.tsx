import { useId, useState } from 'react'
import { Loader2, LocateFixed } from 'lucide-react'
import { Button } from '@/components/ui'
import { GeoError, getDevicePosition, resolveFromPosition, type MarketResolution } from '@/lib/geo'
import { useMarketActions } from './useMarketActions'

export interface UseLocationButtonProps {
  onResolved?: (r: MarketResolution) => void
  block?: boolean
  className?: string
}

/** Asks for browser geolocation only when tapped. Coordinates are used once and never stored. */
export function UseLocationButton({ onResolved, block, className }: UseLocationButtonProps) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { fromPosition } = useMarketActions()

  const go = async () => {
    setBusy(true)
    setError(null)
    try {
      const { lat, lon } = await getDevicePosition()
      const r = resolveFromPosition(lat, lon)
      fromPosition(r)
      onResolved?.(r)
    } catch (err) {
      setError(err instanceof GeoError ? err.message : 'Could not get your location. Use a ZIP code or choose a market.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={className}>
      <Button variant="secondary" block={block} onClick={go} disabled={busy} aria-busy={busy || undefined} aria-describedby={`${id}-help${error ? ` ${id}-err` : ''}`}>
        {busy ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <LocateFixed aria-hidden="true" className="size-4" />}
        {busy ? 'Finding you' : 'Use my location'}
      </Button>
      <p id={`${id}-help`} className="mt-1 text-xs text-ink-1">
        Your browser will ask permission. The position is used once to pick a market and is not saved.
      </p>
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-loss">
          {error}
        </p>
      ) : null}
    </div>
  )
}
