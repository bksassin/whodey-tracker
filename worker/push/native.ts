// Native (Android app) game alerts: Firebase Cloud Messaging registration tokens. The Android app
// (Capacitor) cannot rely on Web Push, which never pops up on screen there; it registers an FCM
// token instead and the same alerts go out through FCM on its high-importance `game_alerts` channel.
// The host injects `env.NATIVE_PUSH`:
//   - Firebase Functions: Firestore collection `fcmTokens` + firebase-admin messaging (./fcm.ts)
//   - Vite dev: memoryNativeStore() below + a logging fake sender (no credentials locally)
//   - Cloudflare fallback: absent, so the /api/push/native/* routes answer 503
// Privacy: a token doc stores only the token, the picked team, the alert prefs and three timestamps.
import { DEFAULT_TEAM_ID } from '../../src/lib/teams'
import type { PushPrefs } from '../../src/lib/types'
import type { PushPayload, SendOpts, SendResult } from './sender'
import { followedTeam, normalizePrefs, subscriptionId, wantsAlert } from './store'

export interface StoredToken {
  token: string
  /** ESPN id of the team this device follows (absent on older docs = Bengals). */
  teamId?: string
  prefs: PushPrefs
  createdAt: string
  updatedAt: string
  lastTestAt: string | null
}

export interface NativeStore {
  upsert(token: string, prefs: PushPrefs, teamId?: string, now?: Date): Promise<StoredToken>
  /** True when something was removed. */
  remove(token: string): Promise<boolean>
  get(token: string): Promise<StoredToken | null>
  /** `teamId`'s tokens that want this alert (`wantsAlert`: a missing pref counts as on). */
  listFor(kind: keyof PushPrefs, teamId: string): Promise<StoredToken[]>
  markTested(token: string, at: string): Promise<void>
}

export interface NativeSender {
  send(token: string, payload: PushPayload, opts: SendOpts): Promise<SendResult>
}

/** What the host puts in `env.NATIVE_PUSH`. Absent means native alerts are off. */
export interface NativePushEnv {
  store: NativeStore
  sender: NativeSender
}

/** `env.NATIVE_PUSH` if it looks like a real injected NativePushEnv. */
export function nativePushEnvOf(env: unknown): NativePushEnv | null {
  const p = (env as { NATIVE_PUSH?: unknown } | null | undefined)?.NATIVE_PUSH as Partial<NativePushEnv> | undefined
  if (!p || typeof p !== 'object') return null
  if (!p.store || !p.sender) return null
  return p as NativePushEnv
}

/** Document id for a token: hex SHA-256 of the token (same scheme as web subscriptions). */
export const tokenId = (token: string): Promise<string> => subscriptionId(token)

const TOKEN_RE = /^[A-Za-z0-9_:\-]+$/
/** An FCM registration token as the app sends it, or null. */
export function validToken(v: unknown): string | null {
  return typeof v === 'string' && v.length >= 20 && v.length <= 4096 && TOKEN_RE.test(v) ? v : null
}

/** In-memory token store for dev and tests. */
export function memoryNativeStore(): NativeStore & { size(): number } {
  const tokens = new Map<string, StoredToken>()
  const clone = <T>(v: T): T => structuredClone(v)
  return {
    size: () => tokens.size,
    async upsert(token, prefs, teamId = DEFAULT_TEAM_ID, now = new Date()) {
      const id = await tokenId(token)
      const prev = tokens.get(id)
      const at = now.toISOString()
      const next: StoredToken = {
        token,
        teamId,
        prefs: normalizePrefs(prefs),
        createdAt: prev?.createdAt ?? at,
        updatedAt: at,
        lastTestAt: prev?.lastTestAt ?? null,
      }
      tokens.set(id, next)
      return clone(next)
    },
    async remove(token) {
      return tokens.delete(await tokenId(token))
    },
    async get(token) {
      const t = tokens.get(await tokenId(token))
      return t ? clone(t) : null
    },
    async listFor(kind, teamId) {
      return [...tokens.values()].filter((t) => followedTeam(t) === teamId && wantsAlert(t.prefs, kind)).map(clone)
    },
    async markTested(token, at) {
      const t = tokens.get(await tokenId(token))
      if (t) t.lastTestAt = at
    },
  }
}
