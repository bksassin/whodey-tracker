// Firebase Cloud Function (2nd gen) entry: runs the SAME Hono app as the Cloudflare Worker.
// Built by the root `npm run build:functions` (vite.functions.config.ts) into functions/lib/index.js.
// Firebase Hosting rewrites `/api/**` here and forwards the original path, so routes stay `/api/...`.
import { onRequest } from 'firebase-functions/v2/https'
import { getRequestListener } from '@hono/node-server'
import app from '../../worker/index'
import { DEFAULT_UA } from '../../worker/upstream/http'

/** Worker-style env built from process env (set via functions/.env or `firebase functions:config`/params). */
export function envFromProcess() {
  return {
    UPSTREAM_USER_AGENT: process.env.UPSTREAM_USER_AGENT || DEFAULT_UA,
    ALLOW_FIXTURES: process.env.ALLOW_FIXTURES,
  }
}

const listener = getRequestListener((req) => app.fetch(req, envFromProcess()))

export const api = onRequest(
  {
    region: 'us-central1',
    memory: '256MiB',
    timeoutSeconds: 30,
    minInstances: 0,
    maxInstances: 2,
    concurrency: 80,
  },
  // Firebase passes Express req/res (Node IncomingMessage/ServerResponse); @hono/node-server
  // also understands the pre-read `rawBody` that Cloud Functions attaches.
  (req, res) => listener(req, res),
)
