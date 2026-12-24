/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { TEAMS } from './src/lib/teams.ts'

/** KEY=VALUE lines of `.dev.vars` (gitignored; `node scripts/vapid-keys.mjs` writes the VAPID keys). */
function readDevVars(): Record<string, string> {
  const out: Record<string, string> = {}
  try {
    const text = readFileSync(fileURLToPath(new URL('./.dev.vars', import.meta.url)), 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line)
      if (m && m[1]) out[m[1]] = (m[2] ?? '').replace(/^"(.*)"$/, '$1')
    }
  } catch {
    /* no .dev.vars */
  }
  return out
}

/**
 * Dev-only: serve /api/* by running the Worker's Hono app in-process (no wrangler needed).
 * worker/index.ts is loaded through Vite's SSR loader so edits hot-reload; the client bundle
 * never imports worker/. Web Push (game alerts) gets an in-memory subscription store (lost on
 * restart) and a real web-push sender using the VAPID keys from .dev.vars or process.env, so
 * "Send test" works on localhost. Android app alerts (/api/push/native/*) get an in-memory token
 * store and a fake sender that only logs (no Firebase credentials locally). The alerts watcher
 * does not run in dev (tests cover it).
 */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      // Created once per server so subscriptions survive worker hot reloads.
      let push: Promise<unknown> | null = null
      const devPush = () =>
        (push ??= (async () => {
          const vapidMod = (await server.ssrLoadModule('/worker/push/webpush.ts')) as typeof import('./worker/push/webpush')
          const vapid = vapidMod.vapidFrom({ ...readDevVars(), ...process.env })
          if (!vapid) {
            server.config.logger.warn('[dev-api] no VAPID keys (run `node scripts/vapid-keys.mjs`): game alerts disabled')
            return undefined
          }
          const storeMod = (await server.ssrLoadModule('/worker/push/store.ts')) as typeof import('./worker/push/store')
          return { store: storeMod.memoryStore(), sender: vapidMod.webPushSender(vapid), publicKey: vapid.publicKey }
        })())
      let native: Promise<unknown> | null = null
      const devNative = () =>
        (native ??= (async () => {
          const nativeMod = (await server.ssrLoadModule('/worker/push/native.ts')) as typeof import('./worker/push/native')
          const sender: import('./worker/push/native').NativeSender = {
            async send(token, payload) {
              server.config.logger.info(`[dev-api] native push (not sent) to …${token.slice(-6)}: ${payload.title} | ${payload.body}`)
              return 'ok'
            },
          }
          return { store: nativeMod.memoryNativeStore(), sender }
        })())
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
          // Forward small request bodies (the push POST routes cap theirs at 4 KB).
          let body: string | undefined
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            const chunks: Buffer[] = []
            let size = 0
            for await (const chunk of req) {
              size += (chunk as Buffer).length
              if (size > 64 * 1024) break
              chunks.push(chunk as Buffer)
            }
            body = Buffer.concat(chunks).toString('utf8')
          }
          const env = {
            UPSTREAM_USER_AGENT: process.env.UPSTREAM_USER_AGENT ?? 'Mozilla/5.0 (compatible; FootballFanApp/0.1)',
            // ?sim= fixtures are always allowed in dev (the production Worker gates them).
            ALLOW_FIXTURES: 'true',
            PUSH: req.url.startsWith('/api/push/') ? await devPush() : undefined,
            NATIVE_PUSH: req.url.startsWith('/api/push/') ? await devNative() : undefined,
          }
          const response = await mod.default.fetch(new Request(url, { method: req.method, headers, body }), env)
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

/** The install manifest, with the icons that start with `icon` (`icons/icon-` is the neutral set). */
function installManifest(icon: string) {
  const png = (size: string, file = size) => ({ src: `/${icon}${file}.png`, sizes: `${size}x${size}`, type: 'image/png' })
  const shortcut = (name: string, url: string) => ({ name, short_name: name, url, icons: [png('192')] })
  return {
    // The same id in every team's manifest: switching teams is still the same app.
    id: '/',
    name: 'First Down',
    short_name: 'First Down',
    description: 'Independent, unofficial fan app for following any NFL team: schedule, live game tracker, standings and where to watch.',
    lang: 'en',
    theme_color: '#0B0B0C',
    background_color: '#0B0B0C',
    display: 'standalone' as const,
    orientation: 'any' as const,
    start_url: '/',
    scope: '/',
    categories: ['sports'],
    icons: [png('192'), png('512'), { ...png('512', 'maskable-512'), purpose: 'maskable' as const }],
    shortcuts: [shortcut('Schedule', '/schedule'), shortcut('Game Center', '/game-center'), shortcut('Standings', '/standings')],
  }
}

/** One manifest per team (/manifests/<abbr>.webmanifest), so the installed icon has its colors (src/lib/teamIcon.ts). */
function teamManifests(): Plugin {
  return {
    name: 'team-manifests',
    apply: 'build',
    generateBundle() {
      for (const t of TEAMS) {
        const abbr = t.abbr.toLowerCase()
        this.emitFile({ type: 'asset', fileName: `manifests/${abbr}.webmanifest`, source: JSON.stringify(installManifest(`icons/teams/${abbr}-`)) })
      }
    },
  }
}

export default defineConfig({
  plugins: [
    devApi(),
    teamManifests(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.svg', 'icons/*.png', 'icons/*.webp', 'logos/*.webp'],
      manifest: installManifest('icons/icon-'),
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Precache only the latin font subsets; other scripts still load on demand via unicode-range.
        // Team icons (32 sets, 4 MB) are cached when used, below.
        globIgnores: ['icons/teams/**', '**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        // Game alert push + notificationclick handlers (public/push-sw.js, plain JS). It is also in the
        // precache list as an ordinary asset, so an edit to it changes sw.js and triggers an update.
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            // The followed team's icon in the header, kept for offline.
            urlPattern: ({ url }) => url.pathname.startsWith('/icons/teams/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'team-icons', expiration: { maxEntries: 24 } },
          },
          {
            // Core data: network first so fresh data shows on first paint when online (and the
            // refetch after a final is not answered from cache); cached copy after 4 s or offline.
            urlPattern: ({ url }) => /^\/api\/(schedule|standings|season)(\/|$)/.test(url.pathname),
            handler: 'NetworkFirst',
            options: { cacheName: 'api-core', networkTimeoutSeconds: 4, expiration: { maxEntries: 32, maxAgeSeconds: 60 * 60 * 24 * 7 } },
          },
          {
            // Slow, low-stakes data: serve cached copy instantly, refresh in background.
            urlPattern: ({ url }) => /^\/api\/(news|injuries|roster)(\/|$)/.test(url.pathname),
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
