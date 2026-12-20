import { lazy, Suspense, useEffect, useId, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Bell, BellOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { useInstall } from '@/lib/install'
import { isNative } from '@/lib/native'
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
} from '@/lib/push'
import type { PushPrefs } from '@/lib/types'
import { useSettings } from '@/store/settings'
import { AlertsFrame, AlertsOnControls, loadingBody, note, useScrollToAlerts, useTestCountdown, useTestResult } from './alertsUi'

// The Android app's card (FCM). Loaded only in the app, so the website never downloads Capacitor.
const NativeAlertsCard = lazy(() => import('./NativeAlertsCard'))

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

/** Game alerts: Web Push on the website, Firebase Cloud Messaging in the Android app. */
export function AlertsCard() {
  if (!isNative()) return <WebAlertsCard />
  return (
    <Suspense fallback={<AlertsFrame id="alerts-loading" on={false} body={loadingBody} error={null} testing={false} testResult={null} />}>
      <NativeAlertsCard />
    </Suspense>
  )
}

/** Game alerts (Web Push): opt in per device, pick which alerts, send a test, turn off. */
function WebAlertsCard() {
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
  const [testResult, setTestResult] = useTestResult()
  const countdown = useTestCountdown(testing)
  const [error, setError] = useState<string | null>(null)

  const config = useQuery({
    queryKey: ['push-config'],
    queryFn: ({ signal }) => api.pushConfig(signal),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  })
  const configEnabled = config.isPending ? null : config.isError ? false : config.data.enabled && !!config.data.publicKey

  useScrollToAlerts()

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

  const test = async () => {
    if (!sub) return
    setTesting(true)
    setTestResult(null)
    setError(null)
    setTestResult(await sendTest(sub, prefs))
    setTesting(false)
  }

  let body: ReactNode
  switch (status) {
    case 'loading':
      body = loadingBody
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
        <AlertsOnControls
          prefs={prefs}
          onPref={(k, v) => void setPref(k, v)}
          onTest={() => void test()}
          onOff={() => void turnOff()}
          testing={testing}
          countdown={countdown}
          testResult={testResult}
          busy={busy}
        />
      )
      break
  }

  return <AlertsFrame id={id} on={status === 'on'} body={body} error={error} testing={testing} testResult={testResult} />
}
