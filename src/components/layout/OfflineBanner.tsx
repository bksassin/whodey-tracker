import { useSyncExternalStore } from 'react'
import { StatusBanner } from '@/components/ui/StatusBanner'

function subscribe(cb: () => void) {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  )
}

export function OfflineBanner({ className }: { className?: string }) {
  const online = useOnline()
  if (online) return null
  return (
    <StatusBanner variant="offline" className={className}>
      You're offline. Showing the last saved data.
    </StatusBanner>
  )
}
