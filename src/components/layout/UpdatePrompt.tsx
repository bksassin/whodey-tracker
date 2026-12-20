/// <reference types="vite-plugin-pwa/react" />
import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw, X } from 'lucide-react'
import { isNative } from '@/lib/native'

/** Registers the service worker and shows a toast when a new version is waiting. Not in the Android app (no service worker: the web build ships inside the app). */
export function UpdatePrompt() {
  return isNative() ? null : <ServiceWorkerUpdatePrompt />
}

function ServiceWorkerUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(err) {
      if (import.meta.env.DEV) console.warn('SW registration failed', err)
    },
  })

  if (!needRefresh) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[calc(56px+env(safe-area-inset-bottom)+12px)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-card border border-line bg-bg-2 py-1 pr-1 pl-4 text-sm shadow-elevated animate-route-fade lg:bottom-6"
    >
      <span className="flex-1">New version available</span>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="press inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 font-semibold text-stripe hover:bg-bg-1"
      >
        <RefreshCw aria-hidden="true" className="size-4" /> Reload
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss"
        className="press inline-flex size-11 items-center justify-center rounded-lg text-ink-1 hover:bg-bg-1"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}
