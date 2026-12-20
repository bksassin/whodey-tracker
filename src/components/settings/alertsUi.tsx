// Pieces shared by the website's Game alerts card (AlertsCard.tsx, Web Push) and the Android
// app's (NativeAlertsCard.tsx, FCM), so both look and behave the same.
import { useEffect, type ReactNode } from 'react'
import { Button, Card, Chip } from '@/components/ui'
import type { PushPrefs } from '@/lib/types'
import { Toggle } from './Toggle'

export const PREF_ROWS: { key: keyof PushPrefs; label: string; description?: string }[] = [
  { key: 'pregame', label: 'Kickoff reminder', description: '30 minutes before' },
  { key: 'scores', label: 'Every score', description: 'Kickoff, then each score in one updating notification' },
  { key: 'halftime', label: 'Halftime score' },
  { key: 'close', label: 'Close game', description: 'Last 2 minutes, one score apart' },
  { key: 'final', label: 'Final score' },
]

export const note = (text: ReactNode) => <p className="text-sm text-ink-1">{text}</p>

export const loadingBody = <div aria-busy="true" aria-label="Checking alerts" className="h-11 w-48 max-w-full animate-pulse rounded-card bg-bg-2" />

/** Alerts are on: the three pref toggles and Turn off. */
export function AlertsOnControls(p: {
  prefs: PushPrefs
  onPref: (key: keyof PushPrefs, value: boolean) => void
  onOff: () => void
  busy: 'on' | 'off' | null
}) {
  const { prefs, busy } = p
  return (
    <>
      <div className="space-y-1">
        {PREF_ROWS.map((r) => (
          <Toggle key={r.key} label={r.label} description={r.description} checked={prefs[r.key] !== false} onChange={(v) => p.onPref(r.key, v)} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <Button variant="ghost" size="sm" onClick={p.onOff} disabled={busy != null} aria-busy={busy === 'off'}>
          {busy === 'off' ? 'Turning off…' : 'Turn off alerts'}
        </Button>
      </div>
    </>
  )
}

/** The card around a body: title (with the On chip), intro, body and the live status line. */
export function AlertsFrame(p: { id: string; on: boolean; body: ReactNode; error: string | null }) {
  const { id, on, error } = p
  const message = error ?? ''
  const showMessage = !!message

  return (
    <Card aria-labelledby={`${id}-h`} id="alerts" className="scroll-mt-24">
      <div className="flex items-center gap-2">
        <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
          Game alerts
        </h2>
        {on ? (
          <Chip variant="win">On</Chip>
        ) : null}
      </div>
      <p className="mt-0.5 text-sm text-ink-1">Kickoff reminder, live score updates and the final, on your lock screen. No account needed.</p>
      <div className="mt-3 min-h-11">{p.body}</div>
      <p role="status" aria-live="polite" className={showMessage ? 'mt-2 text-sm text-ink-1' : 'sr-only'}>
        {message}
      </p>
    </Card>
  )
}

/** Settings is a lazy route, so the router's hash scroll runs before the card exists. */
export function useScrollToAlerts() {
  useEffect(() => {
    if (window.location.hash === '#alerts') document.getElementById('alerts')?.scrollIntoView({ block: 'start' })
  }, [])
}
