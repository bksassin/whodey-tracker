import { useEffect } from 'react'
import { useMyTeamId } from '@/hooks/useMyTeam'
import { api } from '@/lib/api'
import { getSubscription, needsRestore, pushSupported, restoreSubscription } from '@/lib/push'
import { isNative } from '@/lib/native'
import { useSettings } from '@/store/settings'

/** One pass: tell the server about this device again if needed. */
async function check(): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return
  const current = await getSubscription().catch(() => null)
  // A subscription this device's settings don't know about (saved data was cleared, or it is from an
  // older version): remember it, and send it again, since the server may have another team or choices.
  if (!useSettings.getState().alertsEndpoint) {
    if (!current) return
    useSettings.getState().set({ alertsEndpoint: current.endpoint, alertsSyncedAt: null })
  }
  const s = useSettings.getState()
  const { teamId } = s
  if (!needsRestore({ endpoint: s.alertsEndpoint, syncedAt: s.alertsSyncedAt, current: current?.endpoint ?? null, teamId, syncedTeamId: s.alertsTeamId, now: Date.now() })) return
  const cfg = await api.pushConfig().catch(() => null)
  if (!cfg?.enabled || !cfg.publicKey) return
  const sub = await restoreSubscription(cfg.publicKey, s.alerts, teamId).catch(() => null)
  if (sub) useSettings.getState().set({ alertsEndpoint: sub.endpoint, alertsSyncedAt: new Date().toISOString(), alertsTeamId: teamId })
}

let running: Promise<void> | null = null
/** One at a time, so switching teams twice quickly can't leave the server on the first pick. */
async function keepAlerts(): Promise<void> {
  while (running) await running
  running = check().catch(() => {}).finally(() => {
    running = null
  })
  await running
}

/**
 * Keeps game alerts working once a fan turned them on: a few seconds after the app opens, if the
 * browser lost the push subscription (or the weekly refresh is due) it re-subscribes quietly and
 * tells the server. Picking another team moves the alerts to that team right away; if that fails
 * (offline), it is tried again when the connection or the app comes back. Does nothing when alerts
 * are off or notifications aren't allowed. Renders nothing.
 * The Android app has its own keeper (src/lib/nativeApp.ts).
 */
export function AlertsKeeper() {
  const teamId = useMyTeamId()
  useEffect(() => {
    if (isNative()) return
    const { alertsEndpoint, alertsTeamId } = useSettings.getState()
    const moved = !!alertsEndpoint && teamId !== alertsTeamId
    const t = setTimeout(() => void keepAlerts(), moved ? 500 : 4000)
    const retry = () => {
      const s = useSettings.getState()
      if (document.visibilityState === 'visible' && s.alertsEndpoint && s.teamId !== s.alertsTeamId) void keepAlerts()
    }
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', retry)
    return () => {
      clearTimeout(t)
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', retry)
    }
  }, [teamId])
  return null
}
