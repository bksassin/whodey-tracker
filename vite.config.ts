/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

/**
 * Dev-only: serve /api/* by running the Worker's Hono app in-process (no wrangler needed).
 * worker/index.ts is loaded through Vite's SSR loader so edits hot-reload; the client bundle
 * never imports worker/.
 */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) return next()
        try {
          const mod = (await server.ssrLoadModule('/worker/index.ts')) as {
            default: { fetch: (r: Request, env?: unknown) => Response | Promise<Response> }
          }
          const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v)
            else if (Array.isArray(v)) headers.set(k, v.join(', '))
          }
          const env = {
            UPSTREAM_USER_AGENT: process.env.UPSTREAM_USER_AGENT ?? 'Mozilla/5.0 (compatible; WhoDeyTracker/0.1)',
            // ?sim= fixtures are always allowed in dev (the production Worker gates them).
            ALLOW_FIXTURES: 'true',
          }
          const response = await mod.default.fetch(new Request(url, { method: req.method, headers }), env)
          res.statusCode = response.status
          response.headers.forEach((value, key) => res.setHeader(key, value))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (err) {
          server.config.logger.error(`[dev-api] ${err instanceof Error ? err.stack : String(err)}`)
          res.statusCode = 500
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: 'dev api failure', status: 500 }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [
    devApi(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'Who Dey Tracker',
        short_name: 'Who Dey',
        description:
          'Independent, unofficial fan companion for following the Cincinnati Bengals: schedule, live game tracker, standings and where to watch.',
        theme_color: '#0B0B0C',
        background_color: '#0B0B0C',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        categories: ['sports'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Schedule', short_name: 'Schedule', url: '/schedule', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Game Center', short_name: 'Game Center', url: '/game-center', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Standings', short_name: 'Standings', url: '/standings', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Precache only the latin font subsets; other scripts still load on demand via unicode-range.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        runtimeCaching: [
          {
            // Core data: network first so fresh data shows on first paint when online (and the
            // refetch after a final is not answered from cache); cached copy after 4 s or offline.
            urlPattern: ({ url }) => /^\/api\/(schedule|standings|season)(\/|$)/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'api-core', networkTimeoutSeconds: 4, expiration: { maxEntries: 32, maxAgeSeconds: 60 * 60 * 24 * 7 } },
          },
          {
            // Slow, low-stakes data: serve cached copy instantly, refresh in background.
            urlPattern: ({ url }) => /^\/api\/(news|injuries)(\/|$)/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'api-slow', expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 7 } },
          },
          {
            // Live data: always network; fall back to last copy only if offline.
            urlPattern: ({ url }) => url.pathname.startsWith('/api/live/'),
            handler: 'NetworkFirst',
            options: { cacheName: 'api-live', networkTimeoutSeconds: 8, expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 6 } },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@worker': fileURLToPath(new URL('./worker', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
  },
})
