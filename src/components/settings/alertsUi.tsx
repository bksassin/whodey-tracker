// Pieces shared by the website's Game alerts card (AlertsCard.tsx, Web Push) and the Android
// app's (NativeAlertsCard.tsx, FCM), so both look and behave the same.
import { useEffect, useState, type ReactNode } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { Button, Card, Chip } from '@/components/ui'
import type { TestResult } from '@/lib/push'
import type { PushPrefs } from '@/lib/types'
import { Toggle } from './Toggle'

/** Seconds between tapping Send a test and the alert arriving (matches the server's testTiming). */
export const TEST_DELAY_S = 10

export const PREF_ROWS: { key: keyof PushPrefs; label: string; description?: string }[] = [
  { key: 'pregame', label: 'Kickoff reminder', description: '30 minutes before' },
  { key: 'scores', label: 'Every score', description: 'Kickoff, then each score in one updating notification' },
  { key: 'final', label: 'Final score' },
]

/** The "Sent" / "Try again" note clears itself after 5 s. */
export function useTestResult(): [TestResult | null, (r: TestResult | null) => void] {
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  useEffect(() => {
    if (!testResult) return
    const t = setTimeout(() => setTestResult(null), 5000)
    return () => clearTimeout(t)
  }, [testResult])
  return [testResult, setTestResult]
}

/** Counts down while the server holds the test (it sends TEST_DELAY_S after the tap). */
export function useTestCountdown(testing: boolean): number {
  const [countdown, setCountdown] = useState(0)
  useEffect(() => {
    if (!testing) return
    setCountdown(TEST_DELAY_S)
    const t = setInterval(() => setCountdown((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(t)
  }, [testing])
  return countdown
}

export const note = (text: ReactNode) => <p className="text-sm text-ink-1">{text}</p>

export const loadingBody = <div aria-busy="true" aria-label="Checking alerts" className="h-11 w-48 max-w-full animate-pulse rounded-card bg-bg-2" />

/** Alerts are on: the three pref toggles, Send a test (with its countdown) and Turn off. */
export function AlertsOnControls(p: {
  prefs: PushPrefs
  onPref: (key: keyof PushPrefs, value: boolean) => void
  onTest: () => void
  onOff: () => void
  testing: boolean
  countdown: number
  testResult: TestResult | null
  busy: 'on' | 'off' | null
}) {
  const { prefs, testing, countdown, testResult, busy } = p
  return (
    <>
      <div className="space-y-1">
        {PREF_ROWS.map((r) => (
          <Toggle key={r.key} label={r.label} description={r.description} checked={prefs[r.key]} onChange={(v) => p.onPref(r.key, v)} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <Button variant="secondary" size="sm" onClick={p.onTest} disabled={testing || busy != null} aria-busy={testing}>
          {testing ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : testResult === 'sent' ? <Check aria-hidden="true" className="size-4 text-win" /> : null}
          {testing ? (countdown > 0 ? `Arriving in ${countdown}s` : 'Sending…') : testResult === 'sent' ? 'Sent' : 'Send a test'}
        </Button>
        <Button variant="ghost" size="sm" onClick={p.onOff} disabled={busy != null} aria-busy={busy === 'off'}>
          {busy === 'off' ? 'Turning off…' : 'Turn off alerts'}
        </Button>
      </div>
    </>
  )
}

const TEST_NOTE: Record<TestResult, string> = { sent: 'Test sent.', 'too-soon': 'Try again in a minute.', failed: "Couldn't send the test. Try again." }
const WAIT_NOTE = 'Three sample alerts are coming: the kickoff reminder, a score and the final. Go to your home screen now to see how they show up.'

/** The card around a body: title (with the On chip), intro, body and the live status line. */
export function AlertsFrame(p: { id: string; on: boolean; body: ReactNode; error: string | null; testing: boolean; testResult: TestResult | null }) {
  const { id, on, error, testing, testResult } = p
  const message = error ?? (on && testing ? WAIT_NOTE : on && testResult ? TEST_NOTE[testResult] : '')
  // "Sent" already shows on the button; announce it without repeating it on screen.
  const showMessage = !!message && (error != null || testing || testResult !== 'sent')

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
