// Push sending seam. The host injects a PushSender (web-push with VAPID on Node: ./webpush.ts);
// nothing here imports `web-push`, so the Cloudflare Worker bundle stays free of it.
import type { PushPrefs } from '../../src/lib/types'
import type { PushStore, PushSubscriptionInput } from './store'

/** JSON the service worker receives in the `push` event. */
export interface PushPayload {
  kind: 'pregame' | 'score' | 'halftime' | 'close' | 'final' | 'test'
  title: string
  body: string
  /** `game-<eventId>` for game alerts so each one replaces the previous card; `test` for the test. */
  tag: string
  /** Path to open on click. */
  url: string
  /** Buzz again even though the tag replaces an existing notification. */
  renotify: boolean
  /** Picture on the card: the app icon in the followed team's colors (web push; the Android app uses its own). */
  icon?: string
  /** The followed team's accent, for the Android app's status-bar icon and app name. */
  color?: string
}

export interface SendOpts {
  /** Seconds the push service may hold the message for an offline device. */
  ttl: number
  urgency: 'very-low' | 'low' | 'normal' | 'high'
  /** Push-service collapse key (base64url, <= 32 chars): a newer undelivered message with the same topic replaces the older one. */
  topic?: string
}

/** 'gone': the push service says the subscription no longer exists (404/410), so delete it. */
export type SendResult = 'ok' | 'gone' | 'error'

export interface PushSender {
  send(sub: PushSubscriptionInput, payload: PushPayload, opts: SendOpts): Promise<SendResult>
}

/** What the host puts in `env.PUSH`. Absent means push is off (`/api/push/config` says enabled:false). */
export interface PushEnv {
  store: PushStore
  sender: PushSender
  /** VAPID public key, base64url (the browser's applicationServerKey). */
  publicKey: string
}

export type PushKind = keyof PushPrefs

/** `env.PUSH` if it looks like a real injected PushEnv (a stray string var named PUSH does not count). */
export function pushEnvOf(env: unknown): PushEnv | null {
  const p = (env as { PUSH?: unknown } | null | undefined)?.PUSH as Partial<PushEnv> | undefined
  if (!p || typeof p !== 'object') return null
  if (!p.store || !p.sender || typeof p.publicKey !== 'string' || !p.publicKey) return null
  return p as PushEnv
}
