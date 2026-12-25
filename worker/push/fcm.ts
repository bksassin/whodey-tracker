// NativeSender over Firebase Cloud Messaging (HTTP v1 via firebase-admin). The host passes in
// `getMessaging()` (functions/src/index.ts); this file only describes the small slice it uses, so
// nothing under worker/ imports firebase-admin and the Cloudflare Worker bundle stays free of it.
import { NEUTRAL_ACCENT, teamAccent } from '../../src/lib/teamColors'
import { teamById } from '../../src/lib/teams'
import type { PushPayload, SendOpts, SendResult } from './sender'
import type { NativeSender } from './native'

/** Android notification channel the app creates with IMPORTANCE_HIGH (heads-up pop-ups). */
export const ANDROID_CHANNEL_ID = 'game_alerts'
/** Status-bar icon drawable in the Android app (res/drawable/ic_stat_alert). */
export const ANDROID_SMALL_ICON = 'ic_stat_alert'
/** Used when a payload names no team color. */
export const ANDROID_ACCENT = NEUTRAL_ACCENT.base

/** The payload for a phone following `teamId`: tinted in that team's accent. */
export const tinted = (payload: PushPayload, teamId: string): PushPayload => ({ ...payload, color: teamAccent(teamById(teamId)?.abbr).base })

/** The subset of firebase-admin's `TokenMessage` we send (structurally assignable to it). */
export interface FcmMessage {
  token: string
  notification: { title: string; body: string }
  data: { url: string; kind: string }
  android: {
    priority: 'high'
    /** Milliseconds. */
    ttl: number
    collapseKey?: string
    notification: {
      channelId: string
      tag: string
      icon: string
      color: string
      sound: string
      defaultVibrateTimings: boolean
    }
  }
}

/** The part of firebase-admin's `Messaging` we use. */
export interface MessagingLike {
  send(message: FcmMessage): Promise<string>
}

export function fcmMessage(token: string, payload: PushPayload, opts: SendOpts): FcmMessage {
  return {
    token,
    notification: { title: payload.title, body: payload.body },
    data: { url: payload.url, kind: payload.kind },
    android: {
      priority: 'high',
      ttl: Math.max(0, Math.round(opts.ttl)) * 1000,
      ...(opts.topic ? { collapseKey: opts.topic } : {}),
      notification: {
        channelId: ANDROID_CHANNEL_ID,
        // Same tag as the web card: a newer game alert replaces the previous one in the shade.
        tag: payload.tag,
        icon: ANDROID_SMALL_ICON,
        color: payload.color ?? ANDROID_ACCENT,
        sound: 'default',
        defaultVibrateTimings: true,
      },
    },
  }
}

/** firebase-admin error code (`messaging/...`), or ''. */
function codeOf(e: unknown): string {
  const c = (e as { code?: unknown; errorInfo?: { code?: unknown } } | null)?.code ?? (e as { errorInfo?: { code?: unknown } } | null)?.errorInfo?.code
  return typeof c === 'string' ? c : ''
}

/**
 * 'gone' when FCM says the token will never work again (delete it), 'error' otherwise.
 * `messaging/invalid-argument` counts as gone only when FCM blames the registration token
 * ("The registration token is not a valid FCM registration token"): the same code is used for a
 * malformed message, and treating that as gone would delete every token in one fan-out.
 */
export function classifyFcmError(e: unknown): Exclude<SendResult, 'ok'> {
  const code = codeOf(e)
  if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') return 'gone'
  if (code === 'messaging/invalid-argument') {
    const msg = e instanceof Error ? e.message : String((e as { message?: unknown } | null)?.message ?? '')
    if (/registration token/i.test(msg)) return 'gone'
  }
  return 'error'
}

export function fcmSender(messaging: MessagingLike): NativeSender {
  return {
    async send(token, payload, opts) {
      try {
        await messaging.send(fcmMessage(token, payload, opts))
        return 'ok'
      } catch (e) {
        const r = classifyFcmError(e)
        // Never log the token (it identifies a device); the error code is enough.
        if (r === 'error') console.warn(`[push] fcm send failed (${codeOf(e) || (e instanceof Error ? e.message : 'error')})`)
        return r
      }
    },
  }
}
