// The Android app (Capacitor) loads this same web build from https://localhost inside a WebView.
// This file is the one place that knows: it must stay free of @capacitor/* imports so the website
// bundle is unchanged. Native-only code lives in ./nativeApp.ts and ./nativePush.ts and is loaded
// with import() only when isNative() is true.

import { SITE_URL } from './config'

/** The public website. In the app, API calls and shared links point here (the app's own origin is https://localhost). */
export const SITE_ORIGIN = SITE_URL

interface CapacitorGlobal {
  isNativePlatform?: () => boolean
}

/**
 * True inside the Android app. Capacitor's native bridge defines window.Capacitor before any page
 * script runs, so this is settled at load and never changes. Reading the global (instead of
 * importing @capacitor/core) keeps Capacitor out of the website bundle.
 */
export function isNative(): boolean {
  if (typeof window === 'undefined') return false
  const cap = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor
  try {
    return cap?.isNativePlatform?.() === true
  } catch {
    return false
  }
}

/** Prefix for /api requests: same origin on the website, the public site in the app. */
export const API_BASE = isNative() ? SITE_ORIGIN : ''

/**
 * Pure: the in-app path for a notification's `data.url` (or any link to this site), or null if it
 * isn't one. Accepts a path ("/game/1") or a full URL on SITE_ORIGIN; rejects other sites,
 * protocol-relative "//host" and anything that isn't a string.
 */
export function inAppPath(url: unknown, origin: string = SITE_ORIGIN): string | null {
  if (typeof url !== 'string' || url.length === 0 || url.length > 2048) return null
  if (url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\')) return url
  try {
    const u = new URL(url)
    if (u.origin !== origin) return null
    return u.pathname + u.search + u.hash
  } catch {
    return null
  }
}

/** Pure: a page of this app as a link to the public site (what Share hands out in the app). */
export function publicUrl(path: string, origin: string = SITE_ORIGIN): string {
  return origin + (path.startsWith('/') ? path : `/${path}`)
}

export type BackAction = 'close-dialog' | 'back' | 'home' | 'exit'

/**
 * Pure: what the Android back button does. An open sheet closes first; on Home the app exits;
 * elsewhere it goes back, or to Home when there is no history (opened from a notification).
 */
export function backAction(i: { dialogOpen: boolean; pathname: string; canGoBack: boolean }): BackAction {
  if (i.dialogOpen) return 'close-dialog'
  if (i.pathname === '/' || i.pathname === '') return 'exit'
  return i.canGoBack ? 'back' : 'home'
}

/** What the Game alerts card shows in the app. */
export type NativeAlertsStatus = 'loading' | 'denied' | 'off' | 'on'

/**
 * Pure: the app's Game alerts card state. `permission` is Capacitor's notification permission
 * (null while it is read); `channelBlocked` is whether the Game alerts channel is switched off in
 * Android settings (null while read); `token` is the FCM token
 * saved when alerts were turned on here (null when off).
 */
export function deriveNativeAlertsStatus(i: { permission: string | null; channelBlocked: boolean | null; token: string | null }): NativeAlertsStatus {
  if (i.permission === null || i.channelBlocked === null) return 'loading'
  if (i.permission === 'denied' || i.channelBlocked) return 'denied'
  return i.token && i.permission === 'granted' ? 'on' : 'off'
}

/**
 * Can this page save a generated file (the .ics calendar)? Not in the app: the Android WebView
 * ignores blob: downloads, so the calendar buttons are hidden there instead of doing nothing.
 */
export function canDownloadFiles(): boolean {
  return !isNative()
}

/** The link Share hands out for the current page: the public site's address in the app (not https://localhost). */
export function shareableHref(): string {
  if (typeof window === 'undefined') return ''
  if (!isNative()) return window.location.href
  const { pathname, search, hash } = window.location
  return publicUrl(pathname + search + hash)
}
