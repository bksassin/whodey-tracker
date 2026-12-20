// Push subscription + alert-state storage. The host injects the implementation:
//   - Firebase Functions: Firestore (functions/src/index.ts, collection `pushSubs`, doc `alerts/state`)
//   - Vite dev and tests: memoryStore() below (lost on restart)
// Privacy: a subscription stores only its endpoint, its two public encryption keys, the alert
// prefs and three timestamps. No IP address, user agent, account or location.
import type { PushPrefs } from '../../src/lib/types'

export interface PushKeys {
  p256dh: string
  auth: string
}

export interface PushSubscriptionInput {
  endpoint: string
  keys: PushKeys
}

export interface StoredSubscription extends PushSubscriptionInput {
  prefs: PushPrefs
  createdAt: string
  updatedAt: string
  lastTestAt: string | null
}

/** What the watcher already sent for the game it is following (one game at a time). */
export interface AlertState {
  eventId: string
  pregameSent: boolean
  kickoffSent: boolean
  /** Scoring play ids already seen (sent, or recorded without sending on first sight). */
  scoringIds: string[]
  finalSent: boolean
  updatedAt: string
}

export interface PushStore {
  upsert(sub: PushSubscriptionInput, prefs: PushPrefs, now?: Date): Promise<StoredSubscription>
  /** True when something was removed. */
  remove(endpoint: string): Promise<boolean>
  get(endpoint: string): Promise<StoredSubscription | null>
  /** Subscriptions with `prefs[kind] === true`. */
  listFor(kind: keyof PushPrefs): Promise<StoredSubscription[]>
  markTested(endpoint: string, at: string): Promise<void>
  getState(): Promise<AlertState | null>
  setState(s: AlertState): Promise<void>
}

/** Document id for a subscription: hex SHA-256 of the endpoint (endpoints are long and contain `/`). */
export async function subscriptionId(endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** In-memory store for dev and tests. */
export function memoryStore(): PushStore & { size(): number } {
  const subs = new Map<string, StoredSubscription>()
  let state: AlertState | null = null
  const clone = <T>(v: T): T => structuredClone(v)
  return {
    size: () => subs.size,
    async upsert(sub, prefs, now = new Date()) {
      const id = await subscriptionId(sub.endpoint)
      const prev = subs.get(id)
      const at = now.toISOString()
      const next: StoredSubscription = {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
        prefs: { pregame: prefs.pregame, scores: prefs.scores, final: prefs.final },
        createdAt: prev?.createdAt ?? at,
        updatedAt: at,
        lastTestAt: prev?.lastTestAt ?? null,
      }
      subs.set(id, next)
      return clone(next)
    },
    async remove(endpoint) {
      return subs.delete(await subscriptionId(endpoint))
    },
    async get(endpoint) {
      const s = subs.get(await subscriptionId(endpoint))
      return s ? clone(s) : null
    },
    async listFor(kind) {
      return [...subs.values()].filter((s) => s.prefs[kind]).map(clone)
    },
    async markTested(endpoint, at) {
      const s = subs.get(await subscriptionId(endpoint))
      if (s) s.lastTestAt = at
    },
    async getState() {
      return state ? clone(state) : null
    },
    async setState(s) {
      state = clone(s)
    },
  }
}
