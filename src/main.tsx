import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider, type PersistedClient, type Persister } from '@tanstack/react-query-persist-client'
import { RouterProvider } from '@tanstack/react-router'
import { del, get, set } from 'idb-keyval'
import '@fontsource-variable/inter'
import '@fontsource-variable/big-shoulders-display'
import './app.css'
import { router } from './router'
import './lib/install'
import { simFixture } from './lib/api'
import { UpdatePrompt } from './components/layout/UpdatePrompt'
import { isNative } from './lib/native'
import { prefetchRoutes } from './lib/prefetchRoutes'
import { installAccent } from './lib/accent'
import { startOpening } from './lib/opening'
import { preloadLogos } from './lib/teamLogo'
import { Opening } from './components/layout/Opening'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      refetchOnWindowFocus: true,
      gcTime: 7 * 24 * 60 * 60 * 1000, // keep long enough for the persisted cache to be useful
    },
  },
})

/** Minimal IndexedDB persister (idb-keyval). Avoids an extra dependency. */
function idbPersister(key = 'cg.query-cache.v1'): Persister {
  return {
    persistClient: async (client: PersistedClient) => {
      await set(key, client)
    },
    restoreClient: async () => (await get<PersistedClient>(key)) ?? undefined,
    removeClient: async () => {
      await del(key)
    },
  }
}

// iOS Safari only applies :active (the shared press / press-row / press-fade tap feedback) when a
// touch listener exists. Passive, so it never delays scrolling.
document.addEventListener('touchstart', () => {}, { passive: true })

// Fixture (?sim=) data must never be shown as real data later: a different buster
// invalidates the persisted cache whenever the mode changes.
const sim = simFixture()

installAccent()
startOpening()
// Android app (Capacitor): back button, notification taps, alerts channel. Never loaded on the website.
if (isNative()) void import('./lib/nativeApp').then((m) => m.startNative(router))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: idbPersister(),
        maxAge: 7 * 24 * 60 * 60 * 1000,
        buster: sim ? `sim:${sim}` : 'live:v4',
        dehydrateOptions: {
          // Never persist live data (which includes every REPLAY response), nor anything fetched in
          // fixture mode (key ends with the sim name), nor anything tagged with a replay setting.
          shouldDehydrateQuery: (q) => {
            const last = q.queryKey[q.queryKey.length - 1]
            const replayTagged = q.queryKey.some((k) => typeof k === 'string' && k.startsWith('replay:'))
            return q.state.status === 'success' && q.queryKey[0] !== 'live' && !replayTagged && !(typeof last === 'string' && last.length > 0)
          },
        },
      }}
    >
      <RouterProvider router={router} />
      <UpdatePrompt />
      <Opening />
    </PersistQueryClientProvider>
  </StrictMode>,
)

preloadLogos()

// The bottom-tab pages (same chunks router.tsx lazy-loads).
prefetchRoutes([
  () => import('./routes/Home'),
  () => import('./routes/Schedule'),
  () => import('./routes/GameCenter'),
  () => import('./routes/Standings'),
  () => import('./routes/More'),
])
