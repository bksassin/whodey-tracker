// Builds the Firebase Cloud Function (functions/src/index.ts -> functions/lib/index.js).
// SSR/library build for Node 22: our own code (worker/, src/lib, fixtures, zod) is bundled;
// only the packages listed in functions/package.json and Node built-ins stay external.
import { defineConfig } from 'vite'
import { builtinModules } from 'node:module'
import { fileURLToPath, URL } from 'node:url'

const external = ['firebase-functions', 'firebase-admin', '@hono/node-server', 'hono', 'web-push']
const isExternal = (id: string) =>
  id.startsWith('node:') ||
  builtinModules.includes(id) ||
  external.some((p) => id === p || id.startsWith(`${p}/`))

export default defineConfig({
  configFile: false,
  publicDir: false,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@worker': fileURLToPath(new URL('./worker', import.meta.url)),
    },
  },
  ssr: {
    target: 'node',
    noExternal: true,
  },
  build: {
    ssr: fileURLToPath(new URL('./functions/src/index.ts', import.meta.url)),
    outDir: fileURLToPath(new URL('./functions/lib', import.meta.url)),
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    sourcemap: false,
    copyPublicDir: false,
    rollupOptions: {
      external: isExternal,
      output: { format: 'es', entryFileNames: 'index.js' },
    },
  },
})
