import { useEffect } from 'react'
import { api } from '@/lib/api'
import { getSubscription, needsRestore, pushSupported, restoreSubscription } from '@/lib/push'
import { isNative } from '@/lib/native'
import { useSettings } from '@/store/settings'

/**
 * Keeps game alerts working once a fan turned them on: a few seconds after the app opens, if the
 * browser lost the push subscription (or the weekly refresh is due) it re-subscribes quietly and
 * tells the server. Does nothing when alerts are off or notifications aren't allowed. Renders nothing.
 * The Android app has its own keeper (src/lib/nativeApp.ts).
 */
export function AlertsKeeper() {
  useEffect(() => {
    if (isNative()) return
    const t = setTimeout(() => {
      void (async () => {
        if (!pushSupported() || Notification.permission !== 'granted') return
        const s = useSettings.getState()
        const current = await getSubscription().catch(() => null)
        // Subscribed before this version remembered it: record it so it can be restored later.
        if (!s.alertsEndpoint) {
          if (current) s.set({ alertsEndpoint: current.endpoint })
          return
        }
        if (!needsRestore({ endpoint: s.alertsEndpoint, syncedAt: s.alertsSyncedAt, current: current?.endpoint ?? null, now: Date.now() })) return
        const cfg = await api.pushConfig().catch(() => null)
        if (!cfg?.enabled || !cfg.publicKey) return
        const sub = await restoreSubscription(cfg.publicKey, s.alerts).catch(() => null)
        if (sub) useSettings.getState().set({ alertsEndpoint: sub.endpoint, alertsSyncedAt: new Date().toISOString() })
      })()
    }, 4000)
    return () => clearTimeout(t)
  }, [])
  return null
}
