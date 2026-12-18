import { useId, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { del } from 'idb-keyval'
import { Trash2 } from 'lucide-react'
import { Button, Card, ExternalLink } from '@/components/ui'
import { DATA_ATTRIBUTION, UNOFFICIAL_NOTICE } from '@/lib/config'
import { ODDS_DISCLAIMER } from '@/lib/odds'
import { ZIP_ATTRIBUTION } from '@/lib/geo'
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
      localStorage.removeItem(SETTINGS_STORAGE_KEY)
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
      <p className="mt-0.5 text-sm text-ink-1">No accounts. Settings and cached data live only in this browser.</p>

      <div className="mt-3">
        <Toggle
          label="Reduced data mode"
          description="Checks for live updates half as often (every 30-40 s instead of 15-20 s during a game). Saves battery and mobile data."
          checked={reducedData}
          onChange={(v) => set({ reducedData: v })}
        />
      </div>
      <div className="mt-3">
        <Toggle
          label="Show sponsor slot"
          description="No ads are served. This reserves space for a future sponsor or support link."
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
          description="Thumbnails come straight from Bengals.com and ESPN when you load the news; nothing is stored here. Off automatically in Reduced data mode."
          checked={showNewsImages}
          onChange={(v) => set({ showNewsImages: v })}
        />
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <p id={`${id}-clear`} className="text-sm text-ink-1">
          Clear saved data removes your location, time zone and other settings, plus cached schedules and scores, then reloads the app.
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

      <div className="mt-4 border-t border-line pt-3">
        <h3 className="text-sm font-semibold text-ink-0">Data sources</h3>
        <ul className="mt-1 space-y-1.5 text-sm">
          {DATA_ATTRIBUTION.map((a) => (
            <li key={a.name} className="text-ink-1">
              <ExternalLink href={a.url}>{a.name}</ExternalLink>
              {a.license ? <span className="text-ink-2"> ({a.license})</span> : null}: {a.use}
            </li>
          ))}
          <li className="text-ink-1">
            <ExternalLink href={ZIP_ATTRIBUTION.url}>GeoNames</ExternalLink> via{' '}
            <ExternalLink href={ZIP_ATTRIBUTION.apiUrl}>Zippopotam.us</ExternalLink>
            <span className="text-ink-2"> ({ZIP_ATTRIBUTION.license})</span>: ZIP code to location
          </li>
        </ul>
        <p className="mt-3 text-xs text-ink-2">{UNOFFICIAL_NOTICE}</p>
        <Link to="/more" hash="about" className="mt-1 inline-flex min-h-11 items-center text-sm text-ink-0 underline decoration-line underline-offset-4 hover:decoration-stripe">
          About this app
        </Link>
      </div>
    </Card>
  )
}
