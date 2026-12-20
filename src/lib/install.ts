import { useSyncExternalStore } from 'react'

/** Chrome/Edge/Samsung's install event (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type Platform = 'ios' | 'android' | 'desktop'

let deferred: BeforeInstallPromptEvent | null = null
let installedNow = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

// Registered at startup (imported from main.tsx): the event can fire before any page that uses it mounts.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installedNow = true
    emit()
  })
}

export function platformOf(ua: string, maxTouchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'desktop'
}

/** Opened from the home screen (standalone), or installed during this visit. */
export function runningInstalled(): boolean {
  if (typeof window === 'undefined') return false
  return installedNow || window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

interface InstallState {
  /** The browser offered a one-tap install (Android Chrome, desktop Chrome/Edge). */
  canPrompt: boolean
  /** Opened from the home screen, or installed during this visit. */
  installed: boolean
  platform: Platform
}

let snapshot: InstallState | null = null
function read(): InstallState {
  const next: InstallState = {
    canPrompt: deferred != null,
    installed: runningInstalled(),
    platform: typeof navigator === 'undefined' ? 'desktop' : platformOf(navigator.userAgent, navigator.maxTouchPoints),
  }
  if (snapshot && snapshot.canPrompt === next.canPrompt && snapshot.installed === next.installed && snapshot.platform === next.platform) return snapshot
  snapshot = next
  return next
}

export function useInstall(): InstallState & { install: () => Promise<void> } {
  const state = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    read,
  )
  const install = async () => {
    const e = deferred
    if (!e) return
    await e.prompt()
    const choice = await e.userChoice.catch(() => null)
    deferred = null
    if (choice?.outcome === 'accepted') installedNow = true
    emit()
  }
  return { ...state, install }
}
