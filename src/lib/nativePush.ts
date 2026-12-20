// Game alerts in the Android app: Firebase Cloud Messaging through @capacitor/push-notifications.
// Loaded only inside the app (import() behind isNative()), never by the website. Same server
// rules as Web Push (src/lib/push.ts): one anonymous record per device (FCM token + PushPrefs).
import { PushNotifications, type PermissionStatus } from '@capacitor/push-notifications'
import { api, ApiRequestError } from './api'
import type { TestResult } from './push'
import type { PushPrefs } from './types'

/** The server sends every alert on this channel. High importance is what makes Android pop it up on screen. */
export const ALERTS_CHANNEL_ID = 'game_alerts'

/** Create (or keep) the alerts channel. Idempotent; Android keeps the fan's own changes to it. */
export async function ensureAlertsChannel(): Promise<void> {
  await PushNotifications.createChannel({
    id: ALERTS_CHANNEL_ID,
    name: 'Game alerts',
    description: 'Kickoff, scores and the final',
    importance: 5,
    visibility: 1,
    vibration: true,
  })
}

/** Capacitor's permission state for notifications ('granted' always on Android 12 and older). */
export type NativePermission = PermissionStatus['receive']

export async function checkPermission(): Promise<NativePermission> {
  return (await PushNotifications.checkPermissions()).receive
}

/** Shows Android's "Allow notifications?" prompt when it still can (Android 13+). */
export async function requestPermission(): Promise<NativePermission> {
  return (await PushNotifications.requestPermissions()).receive
}

/** True when the fan switched off the Game alerts channel (or all of the app's notifications) in Android settings. */
export async function channelBlocked(): Promise<boolean> {
  const { channels } = await PushNotifications.listChannels()
  const ch = channels.find((c) => c.id === ALERTS_CHANNEL_ID)
  return ch != null && ch.importance === 0
}

/** Thrown when the user did not allow notifications. */
export class NativePermissionError extends Error {
  constructor(public permission: NativePermission) {
    super(`notification permission ${permission}`)
    this.name = 'NativePermissionError'
  }
}

/** This phone's FCM token (register() fires 'registration' with it every time). */
export async function fetchToken(timeoutMs = 15_000): Promise<string> {
  let cleanup = () => {}
  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('FCM registration timed out')), timeoutMs)
      const ok = PushNotifications.addListener('registration', (t) => {
        if (t.value) resolve(t.value)
        else reject(new Error('empty FCM token'))
      })
      const err = PushNotifications.addListener('registrationError', (e) => reject(new Error(`FCM registration failed: ${e.error}`)))
      cleanup = () => {
        clearTimeout(timer)
        void ok.then((h) => h.remove())
        void err.then((h) => h.remove())
      }
      // Both listeners are attached before register() so the token can't be missed.
      void Promise.all([ok, err])
        .then(() => PushNotifications.register())
        .catch(reject)
    })
  } finally {
    cleanup()
  }
}

/** Ask (from a tap), get the token and register it with the server. Returns the token. */
export async function nativeSubscribe(prefs: PushPrefs): Promise<string> {
  let permission = await checkPermission()
  if (permission !== 'granted') permission = await requestPermission()
  if (permission !== 'granted') throw new NativePermissionError(permission)
  await ensureAlertsChannel().catch(() => {})
  const token = await fetchToken()
  await api.nativePushSubscribe(token, prefs)
  return token
}

/** Save new prefs: re-sending the token replaces the server's record. */
export async function nativeUpdatePrefs(token: string, prefs: PushPrefs): Promise<void> {
  await api.nativePushSubscribe(token, prefs)
}

/** Remove the server record, then drop this phone's FCM token. Both are best effort. */
export async function nativeUnsubscribe(token: string): Promise<void> {
  try {
    await api.nativePushUnsubscribe(token)
  } catch (err) {
    // A deleted token is reported dead by FCM on the next send, and the server prunes it then.
    if (!(err instanceof ApiRequestError && err.status === 404) && import.meta.env.DEV) console.warn('native push unsubscribe', err)
  }
  await PushNotifications.unregister().catch(() => {})
}

/** Ask the server for a test alert. Re-registers once if the server lost the token (same as the website). */
export async function nativeSendTest(token: string, prefs: PushPrefs): Promise<TestResult> {
  try {
    await api.nativePushTest(token)
    return 'sent'
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 429) return 'too-soon'
    if (err instanceof ApiRequestError && err.status === 404) {
      try {
        await api.nativePushSubscribe(token, prefs)
        await api.nativePushTest(token)
        return 'sent'
      } catch (again) {
        return again instanceof ApiRequestError && again.status === 429 ? 'too-soon' : 'failed'
      }
    }
    return 'failed'
  }
}
