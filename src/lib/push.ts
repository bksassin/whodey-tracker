// Web Push game alerts, client side. The service worker handlers live in public/push-sw.js
// (pulled into the Workbox worker with importScripts); the server keeps one anonymous
// subscription per device (endpoint + keys + PushPrefs) and nothing else.
import { api, ApiRequestError } from './api'
import { platformOf, runningInstalled, type Platform } from './install'
import type { PushPrefs } from './types'

/** What the Game alerts card shows. */
export type AlertsStatus =
  | 'loading'
  /** The server has push switched off (or could not be reached). */
  | 'unavailable'
  /** iPhone/iPad in the browser: Apple only allows push from a Home Screen app. */
  | 'ios-install'
  | 'unsupported'
  | 'denied'
  | 'off'
  | 'on'

export interface AlertsInputs {
  /** null while /api/push/config is loading; false if disabled or it failed. */
  configEnabled: boolean | null
  supported: boolean
  platform: Platform
  installed: boolean
  permission: NotificationPermission | null
  /** null while the current subscription is being read. */
  subscribed: boolean | null
}

/** Pure: which state the card is in. Order matters (server first, then the device, then the user). */
export function deriveAlertsStatus(i: AlertsInputs): AlertsStatus {
  if (i.configEnabled === null) return 'loading'
  if (!i.configEnabled) return 'unavailable'
  if (i.platform === 'ios' && !i.installed) return 'ios-install'
  if (!i.supported) return 'unsupported'
  if (i.permission === 'denied') return 'denied'
  if (i.subscribed === null) return 'loading'
  return i.subscribed && i.permission === 'granted' ? 'on' : 'off'
}

/** Pure: base64url (VAPID public key) to the bytes pushManager.subscribe wants. */
export function base64UrlToUint8Array(input: string): Uint8Array<ArrayBuffer> {
  const clean = input.trim().replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')
  if (!/^[A-Za-z0-9+/]*$/.test(clean) || clean.length % 4 === 1) throw new Error('invalid base64url')
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** Pure: does an existing subscription use this server key (a rotated key needs a fresh subscription)? */
export function sameKey(existing: ArrayBuffer | null, key: Uint8Array): boolean {
  if (!existing) return true // browser did not report it; assume it matches
  const a = new Uint8Array(existing)
  if (a.length !== key.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== key[i]) return false
  return true
}

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export function currentPermission(): NotificationPermission | null {
  return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : null
}

/** iPhone/iPad opened in the browser: push only works once the app is opened from the Home Screen. */
export function iosNeedsInstall(): boolean {
  if (typeof navigator === 'undefined') return false
  return platformOf(navigator.userAgent, navigator.maxTouchPoints) === 'ios' && !runningInstalled()
}

/** Thrown when there is no active service worker to subscribe with (dev server, or first load still installing). */
export class NoServiceWorkerError extends Error {
  constructor() {
    super('no active service worker')
    this.name = 'NoServiceWorkerError'
  }
}

/** Thrown when the user did not allow notifications from the prompt. */
export class PermissionNotGrantedError extends Error {
  constructor(public permission: NotificationPermission) {
    super(`notification permission ${permission}`)
    this.name = 'PermissionNotGrantedError'
  }
}

/** The active registration, or null if none is registered (the dev server has no service worker). */
async function activeRegistration(waitMs = 8000): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return null
  if (reg.active) return reg
  // Registered but still installing (first visit): wait a little for it to activate.
  return Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), waitMs))])
}

/**
 * This device's push subscription, if any. Waits (up to 5 s) for the service worker: on a cold
 * start of the installed app the registration can still be activating.
 */
export async function getSubscription(waitMs = 5000): Promise<PushSubscription | null> {
  const reg = await activeRegistration(waitMs).catch(() => null)
  if (!reg) return null
  return reg.pushManager.getSubscription().catch(() => null)
}

/**
 * Ask for permission (call straight from a click), subscribe with the server's VAPID key and
 * register the subscription with the server.
 */
export async function subscribe(publicKey: string, prefs: PushPrefs): Promise<PushSubscription> {
  // First thing in the click handler: browsers only show the prompt with a user gesture.
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission !== 'granted') throw new PermissionNotGrantedError(permission)

  const reg = await activeRegistration()
  if (!reg) throw new NoServiceWorkerError()
  const key = base64UrlToUint8Array(publicKey)

  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe().catch(() => false)
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })

  try {
    await api.pushSubscribe(sub.toJSON(), prefs)
  } catch (err) {
    // Keep device and server in step: no server record means no alerts, so don't look subscribed.
    await sub.unsubscribe().catch(() => false)
    throw err
  }
  return sub
}

/**
 * Alerts are meant to be on (the fan turned them on here) and notifications are still allowed:
 * make sure this device has a subscription and the server has it. Re-subscribes without a tap
 * (allowed once permission is granted) if the browser dropped it. Returns null if it can't.
 */
export async function restoreSubscription(publicKey: string, prefs: PushPrefs): Promise<PushSubscription | null> {
  if (!pushSupported() || Notification.permission !== 'granted') return null
  const reg = await activeRegistration()
  if (!reg) return null
  const key = base64UrlToUint8Array(publicKey)
  let sub = await reg.pushManager.getSubscription()
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe().catch(() => false)
    sub = null
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await api.pushSubscribe(sub.toJSON(), prefs)
  return sub
}

/** Refresh the server's copy this often, so a lost server record heals on its own. */
export const RESYNC_MS = 7 * 24 * 3600_000

/** Pure: should app start re-check this device's alerts subscription? */
export function needsRestore(i: { endpoint: string | null; syncedAt: string | null; current: string | null; now: number }): boolean {
  if (!i.endpoint) return false
  if (i.current !== i.endpoint) return true
  const t = i.syncedAt ? Date.parse(i.syncedAt) : NaN
  return !Number.isFinite(t) || i.now - t > RESYNC_MS
}

/** Save new prefs: re-sending the subscription replaces the server's record for this endpoint. */
export async function updatePrefs(sub: PushSubscription, prefs: PushPrefs): Promise<void> {
  await api.pushSubscribe(sub.toJSON(), prefs)
}

/** Remove the server record, then the browser subscription. The local unsubscribe always happens. */
export async function unsubscribe(sub: PushSubscription): Promise<void> {
  try {
    await api.pushUnsubscribe(sub.endpoint)
  } catch (err) {
    // 404 = already gone. Anything else: the push service will report the endpoint dead after the
    // local unsubscribe below, and the server prunes it on its next send.
    if (!(err instanceof ApiRequestError && err.status === 404) && import.meta.env.DEV) console.warn('push unsubscribe', err)
  }
  await sub.unsubscribe().catch(() => false)
}

export type TestResult = 'sent' | 'too-soon' | 'failed'

/** Ask the server to send a test alert. Re-registers once if the server lost the subscription. */
export async function sendTest(sub: PushSubscription, prefs: PushPrefs): Promise<TestResult> {
  try {
    await api.pushTest(sub.endpoint)
    return 'sent'
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 429) return 'too-soon'
    if (err instanceof ApiRequestError && err.status === 404) {
      try {
        await api.pushSubscribe(sub.toJSON(), prefs)
        await api.pushTest(sub.endpoint)
        return 'sent'
      } catch (again) {
        return again instanceof ApiRequestError && again.status === 429 ? 'too-soon' : 'failed'
      }
    }
    return 'failed'
  }
}
