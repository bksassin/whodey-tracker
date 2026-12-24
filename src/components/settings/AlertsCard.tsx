import { useEffect, useId, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Bell, BellOff, Loader2 } from 'lucide-react'
import { APP_NAME } from '@/lib/config'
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
  subscribe,
  unsubscribe,
  updatePrefs,
} from '@/lib/push'
import type { PushPrefs } from '@/lib/types'
import { useSettings } from '@/store/settings'
import { Toggle } from './Toggle'

const PREF_ROWS: { key: keyof PushPrefs; label: string; description?: string }[] = [
  { key: 'pregame', label: 'Kickoff reminder', description: '30 minutes before' },
  { key: 'scores', label: 'Every score', description: 'Kickoff, then each score in one updating notification' },
  { key: 'halftime', label: 'Halftime score' },
  { key: 'close', label: 'Close game', description: 'Last 2 minutes, one score apart' },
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

/** Game alerts (Web Push): opt in per device, pick which alerts, turn off. */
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
      let sent = false
      const { alertsEndpoint } = useSettings.getState()
      // Turned on here before but the browser lost the subscription: put it back without a tap.
      if (!s && alertsEndpoint && publicKey && currentPermission() === 'granted') {
        const { alerts, teamId } = useSettings.getState()
        s = await restoreSubscription(publicKey, alerts, teamId).catch(() => null)
        if (s) {
          sent = true
          set({ alertsTeamId: teamId })
        }
      }
      if (!alive) return
      // Found, but not sent from here: leave it marked unsent, so AlertsKeeper tells the server.
      if (s) set({ alertsEndpoint: s.endpoint, ...(s.endpoint !== alertsEndpoint ? { alertsSyncedAt: sent ? new Date().toISOString() : null } : {}) })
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
      const { teamId } = useSettings.getState()
      const s = await subscribe(key, prefs, teamId)
      set({ alertsEndpoint: s.endpoint, alertsSyncedAt: new Date().toISOString(), alertsTeamId: teamId })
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
      const { teamId } = useSettings.getState()
      await updatePrefs(sub, next, teamId)
      set({ alertsTeamId: teamId })
    } catch {
      set({ alerts: before })
      setError("Couldn't save that. Try again.")
    }
  }

  const note = (text: ReactNode) => <p className="text-sm text-ink-1">{text}</p>

  let body: ReactNode
  switch (status) {
    case 'loading':
      body = <div aria-busy="true" aria-label="Checking alerts" className="skeleton-shimmer h-11 w-48 max-w-full rounded-card" />
      break
    case 'unavailable':
      body = note("Alerts aren't available right now.")
      break
    case 'ios-install':
      body = note(
        <>
          On iPhone, add the app to your Home Screen first, then open it from there.{' '}
          <Link to="/more" hash="install" className="font-semibold text-stripe underline-offset-4 hover:underline press-fade">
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
                ? `Notifications are blocked. Long-press the ${APP_NAME} icon, tap App info, then Notifications, and turn them on.`
                : 'Notifications are blocked for this site. In Chrome, tap the icon left of the address, then Permissions, and allow Notifications.'
              : platform === 'ios'
                ? `Notifications are blocked. Open iPhone Settings, then Notifications, ${APP_NAME}, and turn on Allow Notifications.`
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
              <Toggle key={r.key} label={r.label} description={r.description} checked={prefs[r.key] !== false} onChange={(v) => void setPref(r.key, v)} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <Button variant="ghost" size="sm" onClick={() => void turnOff()} disabled={busy != null} aria-busy={busy === 'off'}>
              {busy === 'off' ? 'Turning off…' : 'Turn off alerts'}
            </Button>
          </div>
        </>
      )
      break
  }

  const message = error ?? ''
  const showMessage = !!message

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
