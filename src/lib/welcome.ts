// First open: the team picker (src/components/welcome/TeamGate.tsx), then the welcome sheet (WelcomeSheet.tsx): pure rules, kept here so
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

/** Pages that never ask for a team or show the welcome: the tip pages and the privacy policy. */
export const NO_WELCOME_PATHS: readonly string[] = ['/tip', '/thanks', '/privacy']

const skipsWelcome = (pathname: string) => NO_WELCOME_PATHS.includes(pathname.replace(/\/+$/, '') || '/')

/** Only the team picker shows until a team is picked, whichever page was opened (even when nothing can be saved). */
export function needsTeam(i: { teamPicked: boolean; pathname: string }): boolean {
  return !i.teamPicked && !skipsWelcome(i.pathname)
}

export function shouldShowWelcome(i: { welcomed: boolean; pathname: string; storageOk: boolean }): boolean {
  return !i.welcomed && i.storageOk && !skipsWelcome(i.pathname)
}

export type WelcomeStep = 'howto' | 'intro' | 'alerts'

/**
 * The steps to show once a team is picked. iPhone/iPad in the browser skips alerts: Apple only allows them once the
 * app is added to the Home Screen, so offering them here would lead nowhere.
 */
export function welcomeSteps(i: { platform: Platform; installed: boolean }): WelcomeStep[] {
  return i.platform === 'ios' && !i.installed ? ['howto', 'intro'] : ['howto', 'intro', 'alerts']
}
