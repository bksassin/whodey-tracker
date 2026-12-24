// First-open welcome sheet (src/components/welcome/WelcomeSheet.tsx): pure rules, kept here so
// they can be tested without a DOM.
import type { Platform } from './install'

/**
 * Whether this device has already been welcomed, decided once from what is in storage.
 * - Stored settings that already have `welcomed`: use it.
 * - Stored settings from an older version (no `welcomed` key): an existing user, so yes.
 * - Nothing stored, but a service worker from an earlier visit already controls the page:
 *   a returning visitor who never changed a setting, so yes.
 * - Otherwise a first launch: no.
 */
export function resolveWelcomed(stored: unknown, returningVisitor: boolean): boolean {
  if (stored && typeof stored === 'object') {
    const w = (stored as { welcomed?: unknown }).welcomed
    return typeof w === 'boolean' ? w : true
  }
  return returningVisitor
}

/** True when this page load was already controlled by a service worker from an earlier visit. */
export function hadServiceWorkerAtStart(): boolean {
  try {
    return typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller
  } catch {
    return false
  }
}

/** True when localStorage can be written. Without it the welcome would come back every launch, so it is skipped. */
export function storageWorks(): boolean {
  try {
    const k = 'cg.storage-probe'
    localStorage.setItem(k, '1')
    localStorage.removeItem(k)
    return true
  } catch {
    return false
  }
}

/** Pages that never show the welcome: the tip thank-you page and the privacy policy. */
export const NO_WELCOME_PATHS: readonly string[] = ['/thanks', '/privacy']

export function shouldShowWelcome(i: { welcomed: boolean; pathname: string; storageOk: boolean }): boolean {
  if (i.welcomed || !i.storageOk) return false
  const path = i.pathname.replace(/\/+$/, '') || '/'
  return !NO_WELCOME_PATHS.includes(path)
}

export type WelcomeStep = 'team' | 'intro' | 'alerts'

/**
 * The steps to show. iPhone/iPad in the browser skips alerts: Apple only allows them once the
 * app is added to the Home Screen, so offering them here would lead nowhere.
 */
export function welcomeSteps(i: { platform: Platform; installed: boolean }): WelcomeStep[] {
  return i.platform === 'ios' && !i.installed ? ['team', 'intro'] : ['team', 'intro', 'alerts']
}
