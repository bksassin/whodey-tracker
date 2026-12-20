// Game alerts in the Android app (Firebase Cloud Messaging). Same card, states and server rules as
// the website's Web Push card (AlertsCard.tsx); the alert itself pops up on screen because the
// app's notification channel is high importance. Loaded only inside the app.
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import { App } from '@capacitor/app'
import { Bell, BellOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { deriveNativeAlertsStatus } from '@/lib/native'
import {
  NativePermissionError,
  channelBlocked,
  checkPermission,
  nativeSendTest,
  nativeSubscribe,
  nativeUnsubscribe,
  nativeUpdatePrefs,
  type NativePermission,
} from '@/lib/nativePush'
import type { PushPrefs } from '@/lib/types'
import { useSettings } from '@/store/settings'
import { AlertsFrame, AlertsOnControls, loadingBody, note, useScrollToAlerts, useTestCountdown, useTestResult } from './alertsUi'

/** Notification permission and the Game alerts channel, re-read when the fan comes back from Android settings. */
function useNativeNotificationState(): [{ permission: NativePermission | null; blocked: boolean | null }, () => void] {
  const [state, setState] = useState<{ permission: NativePermission | null; blocked: boolean | null }>({ permission: null, blocked: null })
  const refresh = useCallback(() => {
    void Promise.all([checkPermission().catch(() => 'prompt' as const), channelBlocked().catch(() => false)]).then(([permission, blocked]) =>
      setState({ permission, blocked }),
    )
  }, [])
  useEffect(() => {
    refresh()
    const handle = App.addListener('resume', refresh)
    return () => {
      void handle.then((h) => h.remove())
    }
  }, [refresh])
  return [state, refresh]
}

export default function NativeAlertsCard() {
  const id = useId()
  const prefs = useSettings((s) => s.alerts)
  const token = useSettings((s) => s.alertsToken)
  const set = useSettings((s) => s.set)
  const [{ permission, blocked }, refresh] = useNativeNotificationState()
  const [busy, setBusy] = useState<'on' | 'off' | null>(null)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useTestResult()
  const countdown = useTestCountdown(testing)
  const [error, setError] = useState<string | null>(null)

  useScrollToAlerts()

  const status = deriveNativeAlertsStatus({ permission, channelBlocked: blocked, token })

  const turnOn = async () => {
    setBusy('on')
    setError(null)
    try {
      const t = await nativeSubscribe(prefs)
      set({ alertsToken: t, alertsSyncedAt: new Date().toISOString() })
    } catch (err) {
      if (err instanceof NativePermissionError) {
        if (err.permission !== 'denied') setError("Notifications weren't allowed. Tap again and choose Allow.")
      } else {
        setError("Couldn't turn on alerts. Check your connection and try again.")
      }
    } finally {
      refresh()
      setBusy(null)
    }
  }

  const turnOff = async () => {
    if (!token) return
    setBusy('off')
    setError(null)
    setTestResult(null)
    await nativeUnsubscribe(token)
    set({ alertsToken: null, alertsSyncedAt: null })
    setBusy(null)
  }

  const setPref = async (key: keyof PushPrefs, value: boolean) => {
    const before = prefs
    const next = { ...prefs, [key]: value }
    set({ alerts: next })
    setError(null)
    if (!token) return
    try {
      await nativeUpdatePrefs(token, next)
    } catch {
      set({ alerts: before })
      setError("Couldn't save that. Try again.")
    }
  }

  const test = async () => {
    if (!token) return
    setTesting(true)
    setTestResult(null)
    setError(null)
    setTestResult(await nativeSendTest(token, prefs))
    setTesting(false)
  }

  let body: ReactNode
  switch (status) {
    case 'loading':
      body = loadingBody
      break
    case 'denied':
      body = (
        <div className="flex gap-2.5">
          <BellOff aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
          {note('Notifications are off for this app. Open Settings, then Apps, Who Dey Tracker, Notifications, and turn them on (including Game alerts).')}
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
