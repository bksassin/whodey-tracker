// Node-only PushSender built on the `web-push` package (VAPID, aes128gcm). Imported by the
// Firebase Function (functions/src/index.ts) and the Vite dev middleware (vite.config.ts) only,
// never by worker/index.ts, so the Cloudflare Worker bundle does not pull in web-push.
import { sendNotification, WebPushError } from 'web-push'
import type { PushSender } from './sender'

export interface VapidConfig {
  publicKey: string
  privateKey: string
  /** `mailto:` or `https:` contact URL for push services. */
  subject: string
}

export const DEFAULT_VAPID_SUBJECT = 'https://whodey-tracker.web.app/'

/** VAPID settings from an env-like record, or null when a key is missing. */
export function vapidFrom(env: Record<string, string | undefined>): VapidConfig | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim()
  const privateKey = env.VAPID_PRIVATE_KEY?.trim()
  if (!publicKey || !privateKey) return null
  return { publicKey, privateKey, subject: env.VAPID_SUBJECT?.trim() || DEFAULT_VAPID_SUBJECT }
}

export function webPushSender(vapid: VapidConfig): PushSender {
  return {
    async send(sub, payload, opts) {
      try {
        await sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, JSON.stringify(payload), {
          vapidDetails: vapid,
          TTL: opts.ttl,
          urgency: opts.urgency,
          ...(opts.topic ? { topic: opts.topic } : {}),
          timeout: 10_000,
        })
        return 'ok'
      } catch (e) {
        const status = e instanceof WebPushError ? e.statusCode : 0
        if (status === 404 || status === 410) return 'gone'
        // Log the push service host only, never the full endpoint (it identifies a device).
        let host = '?'
        try {
          host = new URL(sub.endpoint).host
        } catch {
          /* ignore */
        }
        console.warn(`[push] send failed (${status || (e instanceof Error ? e.message : 'error')}) via ${host}`)
        return 'error'
      }
    },
  }
}
