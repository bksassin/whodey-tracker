import { useId, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { del } from 'idb-keyval'
import { Trash2 } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { ODDS_DISCLAIMER } from '@/lib/odds'
import { isNative } from '@/lib/native'
import { OPENING_KEY } from '@/lib/opening'
import { useSettings } from '@/store/settings'
import { Toggle } from './Toggle'

/** Keys used in src/main.tsx and src/store/settings.ts. */
export const SETTINGS_STORAGE_KEY = 'cg.settings.v1'
export const QUERY_CACHE_IDB_KEY = 'cg.query-cache.v1'

export function DataPrivacyCard() {
  const id = useId()
  const reducedData = useSettings((s) => s.reducedData)
  const showSponsorSlot = useSettings((s) => s.showSponsorSlot)
  const showOdds = useSettings((s) => s.showOdds)
  const showNewsImages = useSettings((s) => s.showNewsImages)
  const showOpening = useSettings((s) => s.showOpening)
  const set = useSettings((s) => s.set)
  const reset = useSettings((s) => s.reset)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const startRef = useRef<HTMLButtonElement>(null)

  const clearAll = async () => {
    setBusy(true)
    reset()
    try {
      // A fresh start: after the reload the welcome asks again which team to follow.
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ state: { welcomed: false }, version: 1 }))
      localStorage.removeItem(OPENING_KEY)
    } catch {
      /* storage unavailable */
    }
    try {
      await del(QUERY_CACHE_IDB_KEY)
    } catch {
      /* IndexedDB unavailable */
    }
    window.location.reload()
  }

  return (
    <Card aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
        Data &amp; privacy
      </h2>
      <p className="mt-0.5 text-sm text-ink-1">No accounts. Settings and cached data live only {isNative() ? 'on this phone' : 'in this browser'}.</p>

      <div className="mt-3">
        <Toggle
          label="Reduced data mode"
          description="Checks for live updates less often to save battery and data."
          checked={reducedData}
          onChange={(v) => set({ reducedData: v })}
        />
      </div>
      <div className="mt-3">
        <Toggle
          label="Show the share-the-app card"
          description="A small card for sending the app to another fan."
          checked={showSponsorSlot}
          onChange={(v) => set({ showSponsorSlot: v })}
        />
      </div>
      <div className="mt-3">
        <Toggle label="Show betting lines" description={ODDS_DISCLAIMER} checked={showOdds} onChange={(v) => set({ showOdds: v })} />
      </div>
      <div className="mt-3">
        <Toggle
          label="Show article images"
          description="News thumbnails. Off in Reduced data mode."
          checked={showNewsImages}
          onChange={(v) => set({ showNewsImages: v })}
        />
      </div>
      <div className="mt-3">
        <Toggle
          label="Opening animation"
          description="A quick one when you open the app. Tap to skip it."
          checked={showOpening}
          onChange={(v) => set({ showOpening: v })}
        />
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <p id={`${id}-clear`} className="text-sm text-ink-1">
          Removes your settings and saved data, then reloads the app.
        </p>
        {confirming ? (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Confirm clearing saved data">
            <Button ref={confirmRef} variant="primary" onClick={clearAll} disabled={busy} aria-describedby={`${id}-clear`}>
              <Trash2 aria-hidden="true" className="size-4" />
              {busy ? 'Clearing' : 'Yes, clear everything'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false)
                requestAnimationFrame(() => startRef.current?.focus())
              }}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            ref={startRef}
            variant="secondary"
            className="mt-2"
            aria-describedby={`${id}-clear`}
            onClick={() => {
              setConfirming(true)
              requestAnimationFrame(() => confirmRef.current?.focus())
            }}
          >
            <Trash2 aria-hidden="true" className="size-4" />
            Clear saved data
          </Button>
        )}
      </div>

      <p className="mt-4 border-t border-line pt-3 text-sm text-ink-1">
        <Link to="/more" hash="sources" className="inline-flex min-h-11 items-center text-ink-0 underline decoration-line underline-offset-4 hover:decoration-stripe">
          Sources &amp; about
        </Link>
      </p>
    </Card>
  )
}
