// Android app start-up (Capacitor): back button, notification taps, the alerts channel and the
// alerts keeper. Loaded only inside the app (main.tsx imports it behind isNative()).
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { PushNotifications } from '@capacitor/push-notifications'
import { setHapticsImpl } from './haptics'
import type { AnyRouter } from '@tanstack/react-router'
import { useSettings } from '@/store/settings'
import { api } from './api'
import { backAction, inAppPath, SITE_ORIGIN } from './native'
import { checkPermission, ensureAlertsChannel } from './nativePush'
import { needsRestore } from './push'

export function startNative(router: AnyRouter): void {
  void ensureAlertsChannel().catch(() => {})
  handleBackButton(router)
  handleNotificationTaps(router)
  handleExternalLinks(router)
  keepAlertsAlive()
  enableNativeHaptics()
}

/** Real vibration taps in the app: a light tick for taps, a success buzz when the picked team scores. */
function enableNativeHaptics(): void {
  setHapticsImpl((kind) =>
    kind === 'tap'
      ? Haptics.impact({ style: ImpactStyle.Light })
      : Haptics.notification({ type: kind === 'success' ? NotificationType.Success : NotificationType.Warning }),
  )
}

/** Back closes an open sheet, then goes back; on Home it leaves the app. */
function handleBackButton(router: AnyRouter): void {
  void App.addListener('backButton', ({ canGoBack }) => {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')
    switch (backAction({ dialogOpen: dialog != null, pathname: router.state.location.pathname, canGoBack })) {
      case 'close-dialog':
        // Same as Esc: the Sheet's cancel handler closes it through its own state.
        if (dialog?.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
        break
      case 'back':
        router.history.back()
        break
      case 'home':
        void router.navigate({ to: '/', replace: true })
        break
      case 'exit':
        void App.exitApp()
        break
    }
  })
}

/** Tapping an alert opens its page (data.url, e.g. /game/401873129). Also covers a tap that launched the app. */
function handleNotificationTaps(router: AnyRouter): void {
  void PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
    const data: unknown = action.notification.data
    const path = inAppPath(data && typeof data === 'object' ? (data as { url?: unknown }).url : null)
    if (path) void router.navigate({ href: path })
  })
}

/**
 * Links to other sites open in the phone's browser and never replace the app. Capacitor already
 * hands off-site navigations to Android; this makes target="_blank" links (ExternalLink) take that
 * path explicitly instead of relying on how the WebView treats new-window requests.
 */
function handleExternalLinks(router: AnyRouter): void {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element | null)?.closest?.('a[href]')
    if (!(a instanceof HTMLAnchorElement)) return
    let url: URL
    try {
      url = new URL(a.href, window.location.href)
    } catch {
      return
    }
    if (url.origin === window.location.origin) return
    // A link to the public site opens in the app instead.
    const local = url.origin === SITE_ORIGIN ? inAppPath(url.href) : null
    e.preventDefault()
    if (local) void router.navigate({ href: local })
    else window.location.assign(url.href) // Capacitor opens off-site URLs with Android's browser.
  })
}

/**
 * Alerts keeper (the app's AlertsKeeper): once alerts are on, re-send the FCM token when it
 * changes (Firebase can rotate it) and weekly, so the server's copy heals by itself. Picking another
 * team moves the alerts to it right away, or when the app comes back if that failed (offline).
 */
function keepAlertsAlive(): void {
  void PushNotifications.addListener('registration', ({ value: current }) => {
    void syncToken(current)
  })
  // Ask for the current token (no prompt: only when already allowed); 'registration' then syncs it.
  const refresh = async () => {
    if (!useSettings.getState().alertsToken) return
    if ((await checkPermission().catch(() => null)) !== 'granted') return
    await PushNotifications.register().catch(() => {})
  }
  const moved = () => {
    const s = useSettings.getState()
    if (s.alertsToken && s.teamId !== s.alertsTeamId) void refresh()
  }
  setTimeout(() => void refresh(), 4000)
  let timer: ReturnType<typeof setTimeout> | undefined
  useSettings.subscribe((s, prev) => {
    if (s.teamId === prev.teamId) return
    clearTimeout(timer)
    timer = setTimeout(moved, 500)
  })
  void App.addListener('resume', moved)
  window.addEventListener('online', moved)
}

let syncing: Promise<void> = Promise.resolve()
/** One at a time, so switching teams twice quickly can't leave the server on the first pick. */
function syncToken(current: string): Promise<void> {
  return (syncing = syncing.then(() => syncOnce(current)))
}

async function syncOnce(current: string): Promise<void> {
  const s = useSettings.getState()
  const stored = s.alertsToken
  const { teamId } = s
  // Alerts are off (or being turned on right now: the card saves the token itself).
  if (!stored || !current) return
  if (!needsRestore({ endpoint: stored, syncedAt: s.alertsSyncedAt, current, teamId, syncedTeamId: s.alertsTeamId, now: Date.now() })) return
  try {
    await api.nativePushSubscribe(current, s.alerts, teamId)
  } catch {
    return // try again next start
  }
  // Turned off meanwhile: leave it off.
  if (useSettings.getState().alertsToken !== stored) return
  if (stored !== current) void api.nativePushUnsubscribe(stored).catch(() => {})
  useSettings.getState().set({ alertsToken: current, alertsSyncedAt: new Date().toISOString(), alertsTeamId: teamId })
}
