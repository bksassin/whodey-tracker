import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'Cincy Gameday (unofficial Bengals companion)',
        short_name: 'Cincy Gameday',
        description:
          'Independent, unofficial fan companion for following the Cincinnati Bengals: schedule, live game tracker, standings and where to watch.',
        theme_color: '#0B0B0C',
        background_color: '#0B0B0C',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        categories: ['sports'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [
          {
            // Slow data: serve cached copy instantly, refresh in background.
            urlPattern: ({ url }) => url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/live/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'api-slow', expiration: { maxEntries: 64, maxAgeSeconds: 60 * 60 * 24 * 7 } },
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
