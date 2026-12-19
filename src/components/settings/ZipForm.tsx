import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Loader2, Search } from 'lucide-react'
import { Button } from '@/components/ui'
import { cn } from '@/lib/cn'
import { GeoError, lookupZip, normalizeZip, resolveFromZip, type MarketResolution } from '@/lib/geo'
import { useMarketActions } from './useMarketActions'

export interface ZipFormProps {
  onResolved?: (r: MarketResolution) => void
  initialZip?: string | null
  autoFocus?: boolean
  className?: string
}

/** 5-digit ZIP -> Zippopotam.us -> nearest market (approximate). */
export function ZipForm({ onResolved, initialZip, autoFocus, className }: ZipFormProps) {
  const id = useId()
  const [value, setValue] = useState(initialZip ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const abort = useRef<AbortController | null>(null)
  const { fromZip } = useMarketActions()

  useEffect(() => () => abort.current?.abort(), [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const zip = normalizeZip(value)
    if (!zip) {
      setError('Enter a 5-digit US ZIP code.')
      input.current?.focus()
      return
    }
    abort.current?.abort()
    const ac = new AbortController()
    abort.current = ac
    setBusy(true)
    setError(null)
    try {
      const place = await lookupZip(zip, { signal: ac.signal })
      const r = resolveFromZip(place)
      fromZip(r, zip)
      setValue(zip)
      onResolved?.(r)
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return
      setError(err instanceof GeoError ? err.message : 'Something went wrong looking up that ZIP. Try again or choose a market.')
      input.current?.focus()
    } finally {
      if (abort.current === ac) setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className={className}>
      <label htmlFor={`${id}-zip`} className="block text-sm font-semibold text-ink-0">
        ZIP code
      </label>
      <p id={`${id}-help`} className="mt-0.5 text-xs text-ink-1">
        We find the nearest TV market to your ZIP. Approximate, so double-check it.
      </p>
      <div className="mt-2 flex gap-2">
        <input
          ref={input}
          id={`${id}-zip`}
          name="zip"
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          pattern="[0-9]{5}"
          maxLength={10}
          placeholder="5-digit ZIP"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            if (error) setError(null)
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-help${error ? ` ${id}-err` : ''}`}
          className={cn(
            'min-h-11 w-full min-w-0 flex-1 rounded-card border bg-bg-0 px-3 text-base tabular text-ink-0 placeholder:text-ink-2',
            error ? 'border-loss' : 'border-line focus:border-stripe',
          )}
        />
        <Button type="submit" variant="secondary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Search aria-hidden="true" className="size-4" />}
          {busy ? 'Looking up' : 'Find'}
        </Button>
      </div>
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-2 text-sm text-loss">
          {error}
        </p>
      ) : null}
    </form>
  )
}
