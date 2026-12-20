// Warm the main tabs' code once the app is idle, so the first tap on a tab shows the page right
// away instead of a loading skeleton (the chunks are tiny and the service worker has them cached).
// Skipped when the user asked to save data.

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }

export function prefetchRoutes(loaders: Array<() => Promise<unknown>>): void {
  if (typeof window === 'undefined') return
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (conn?.saveData) return
  const run = () => {
    for (const load of loaders) load().catch(() => {})
  }
  const w = window as IdleWindow
  if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(run, { timeout: 4000 })
  else window.setTimeout(run, 2000)
}
