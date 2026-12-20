import { useEffect, useId, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Bell, BellOff, Check, Loader2 } from 'lucide-react'
import { Button, Card, Chip } from '@/components/ui'
import { api } from '@/lib/api'
import { useInstall } from '@/lib/install'
import {
  NoServiceWorkerError,
  PermissionNotGrantedError,
  currentPermission,
  deriveAlertsStatus,
  getSubscription,
  pushSupported,
  restoreSubscription,
  sendTest,
  subscribe,
  unsubscribe,
  updatePrefs,
  type TestResult,
} from '@/lib/push'
import type { PushPrefs } from '@/lib/types'
import { useSettings } from '@/store/settings'
import { Toggle } from './Toggle'

/** Seconds between tapping Send a test and the alert arriving (matches the server's testTiming). */
const TEST_DELAY_S = 10

const PREF_ROWS: { key: keyof PushPrefs; label: string; description?: string }[] = [
  { key: 'pregame', label: 'Kickoff reminder', description: '30 minutes before' },
  { key: 'scores', label: 'Every score', description: 'Kickoff, then each score in one updating notification' },
  { key: 'final', label: 'Final score' },
]

/** Live notification permission (updates if the fan changes it in browser settings). */
function usePermission(): [NotificationPermission | null, () => void] {
  const [permission, setPermission] = useState(currentPermission)
  useEffect(() => {
    let status: PermissionStatus | null = null
    const onChange = () => setPermission(currentPermission())
    navigator.permissions
      ?.query({ name: 'notifications' })
      .then((s) => {
        status = s
        s.addEventListener('change', onChange)
      })
      .catch(() => {})
    return () => status?.removeEventListener('change', onChange)
  }, [])
  return [permission, () => setPermission(currentPermission())]
}

/** Game alerts (Web Push): opt in per device, pick which alerts, send a test, turn off. */
export function AlertsCard() {
  const id = useId()
  const prefs = useSettings((s) => s.alerts)
  const set = useSettings((s) => s.set)
  const { installed, platform } = useInstall()
  const supported = pushSupported()
  const [permission, refreshPermission] = usePermission()
  const [sub, setSub] = useState<PushSubscription | null>(null)
  const [checked, setChecked] = useState(!supported)
  const [busy, setBusy] = useState<'on' | 'off' | null>(null)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  const [countdown, setCountdown] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const config = useQuery({
    queryKey: ['push-config'],
    queryFn: ({ signal }) => api.pushConfig(signal),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  })
  const configEnabled = config.isPending ? null : config.isError ? false : config.data.enabled && !!config.data.publicKey

  // Settings is a lazy route, so the router's hash scroll runs before this card exists.
  useEffect(() => {
    if (window.location.hash === '#alerts') document.getElementById('alerts')?.scrollIntoView({ block: 'start' })
  }, [])

  const publicKey = config.data?.publicKey ?? null
  useEffect(() => {
    if (!supported) return
    let alive = true
    void (async () => {
      let s = await getSubscription()
      const { alertsEndpoint } = useSettings.getState()
      // Turned on here before but the browser lost the subscription: put it back without a tap.
      if (!s && alertsEndpoint && publicKey && currentPermission() === 'granted') {
        s = await restoreSubscription(publicKey, useSettings.getState().alerts).catch(() => null)
      }
      if (!alive) return
      if (s) set({ alertsEndpoint: s.endpoint, ...(s.endpoint !== alertsEndpoint ? { alertsSyncedAt: new Date().toISOString() } : {}) })
      setSub(s)
      setChecked(true)
    })()
    return () => {
      alive = false
    }
  }, [supported, publicKey, set])

  // The "Sent" / "Try again" note clears itself.
  useEffect(() => {
    if (!testResult) return
    const t = setTimeout(() => setTestResult(null), 5000)
    return () => clearTimeout(t)
  }, [testResult])

  const status = deriveAlertsStatus({
    configEnabled,
    supported,
    platform,
    installed,
    permission,
    subscribed: checked ? sub != null : null,
  })

  const turnOn = async () => {
    const key = config.data?.publicKey
    if (!key) return
    setBusy('on')
    setError(null)
    try {
      const s = await subscribe(key, prefs)
      set({ alertsEndpoint: s.endpoint, alertsSyncedAt: new Date().toISOString() })
      setSub(s)
    } catch (err) {
      if (err instanceof PermissionNotGrantedError) {
        if (err.permission !== 'denied') setError("Notifications weren't allowed. Tap again and choose Allow.")
      } else if (err instanceof NoServiceWorkerError) {
        setError("Couldn't set up alerts. Reload the page and try again.")
      } else {
        setError("Couldn't turn on alerts. Try again.")
      }
    } finally {
      refreshPermission()
      setBusy(null)
    }
  }

  const turnOff = async () => {
    if (!sub) return
    setBusy('off')
    setError(null)
    setTestResult(null)
    await unsubscribe(sub)
    set({ alertsEndpoint: null, alertsSyncedAt: null })
    setSub(null)
    setBusy(null)
  }

  const setPref = async (key: keyof PushPrefs, value: boolean) => {
    const before = prefs
    const next = { ...prefs, [key]: value }
    set({ alerts: next })
    setError(null)
    if (!sub) return
    try {
      await updatePrefs(sub, next)
    } catch {
      set({ alerts: before })
      setError("Couldn't save that. Try again.")
    }
  }

  // Counts down while the server holds the test (it sends TEST_DELAY_S after the tap).
  useEffect(() => {
    if (!testing) return
    setCountdown(TEST_DELAY_S)
    const t = setInterval(() => setCountdown((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(t)
  }, [testing])

  const test = async () => {
    if (!sub) return
    setTesting(true)
    setTestResult(null)
    setError(null)
    setTestResult(await sendTest(sub, prefs))
    setTesting(false)
  }

  const note = (text: ReactNode) => <p className="text-sm text-ink-1">{text}</p>

  let body: ReactNode
  switch (status) {
    case 'loading':
      body = <div aria-busy="true" aria-label="Checking alerts" className="h-11 w-48 max-w-full animate-pulse rounded-card bg-bg-2" />
      break
    case 'unavailable':
      body = note("Alerts aren't available right now.")
      break
    case 'ios-install':
      body = note(
        <>
          On iPhone, add the app to your Home Screen first, then open it from there.{' '}
          <Link to="/more" hash="install" className="font-semibold text-stripe underline-offset-4 hover:underline">
            How to add it
          </Link>
        </>,
      )
      break
    case 'unsupported':
      body = note("This browser doesn't support notifications. Try Chrome, Edge, Firefox or Safari.")
      break
    case 'denied':
      body = (
        <div className="flex gap-2.5">
          <BellOff aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
          {note(
            platform === 'android'
              ? installed
                ? 'Notifications are blocked. Long-press the Who Dey icon, tap App info, then Notifications, and turn them on.'
                : 'Notifications are blocked for this site. In Chrome, tap the icon left of the address, then Permissions, and allow Notifications.'
              : platform === 'ios'
                ? 'Notifications are blocked. Open iPhone Settings, then Notifications, Who Dey, and turn on Allow Notifications.'
                : 'Notifications are blocked for this site. Click the icon left of the address bar and allow Notifications.',
          )}
        </div>
      )
      break
    case 'off':
      body = (
        <Button variant="primary" onClick={() => void turnOn()} disabled={busy != null} aria-busy={busy === 'on'}>
          {busy === 'on' ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Bell aria-hidden="true" className="size-4" />}
          {busy === 'on' ? 'Turning on…' : 'Turn on game alerts'}
        </Button>
      )
      break
    case 'on':
      body = (
        <>
          <div className="space-y-1">
            {PREF_ROWS.map((r) => (
              <Toggle key={r.key} label={r.label} description={r.description} checked={prefs[r.key]} onChange={(v) => void setPref(r.key, v)} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <Button variant="secondary" size="sm" onClick={() => void test()} disabled={testing || busy != null} aria-busy={testing}>
              {testing ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : testResult === 'sent' ? <Check aria-hidden="true" className="size-4 text-win" /> : null}
              {testing ? (countdown > 0 ? `Arriving in ${countdown}s` : 'Sending…') : testResult === 'sent' ? 'Sent' : 'Send a test'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void turnOff()} disabled={busy != null} aria-busy={busy === 'off'}>
              {busy === 'off' ? 'Turning off…' : 'Turn off alerts'}
            </Button>
          </div>
        </>
      )
      break
  }

  const testNote: Record<TestResult, string> = { sent: 'Test sent.', 'too-soon': 'Try again in a minute.', failed: "Couldn't send the test. Try again." }
  const waitNote = 'Three sample alerts are coming: the kickoff reminder, a score and the final. Go to your home screen now to see how they show up.'
  const message = error ?? (status === 'on' && testing ? waitNote : status === 'on' && testResult ? testNote[testResult] : '')
  // "Sent" already shows on the button; announce it without repeating it on screen.
  const showMessage = !!message && (error != null || testing || testResult !== 'sent')

  return (
    <Card aria-labelledby={`${id}-h`} id="alerts" className="scroll-mt-24">
      <div className="flex items-center gap-2">
        <h2 id={`${id}-h`} className="font-display text-xl font-bold uppercase tracking-wide text-ink-0">
          Game alerts
        </h2>
        {status === 'on' ? (
          <Chip variant="win">On</Chip>
        ) : null}
      </div>
      <p className="mt-0.5 text-sm text-ink-1">Kickoff reminder, live score updates and the final, on your lock screen. No account needed.</p>
      <div className="mt-3 min-h-11">{body}</div>
      <p role="status" aria-live="polite" className={showMessage ? 'mt-2 text-sm text-ink-1' : 'sr-only'}>
        {message}
      </p>
    </Card>
  )
}
