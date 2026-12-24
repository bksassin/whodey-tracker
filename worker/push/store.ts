// Push subscription + alert-state storage. The host injects the implementation:
//   - Firebase Functions: Firestore (functions/src/index.ts, collection `pushSubs`, doc `alerts/games`)
//   - Vite dev and tests: memoryStore() below (lost on restart)
// Privacy: a subscription stores only its endpoint, its two public encryption keys, the picked
// team, the alert prefs and three timestamps. No IP address, user agent, account or location.
import { DEFAULT_TEAM_ID } from '../../src/lib/teams'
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
  /** ESPN id of the team this device follows. Absent on docs saved before teams could be picked (= Bengals). */
  teamId?: string
  prefs: PushPrefs
  createdAt: string
  updatedAt: string
  lastTestAt: string | null
}

/**
 * What the watcher already sent for one game. Both teams' fans share it: kickoff, scores, halftime
 * and the final happen at the same moment for both sides, only the wording differs.
 */
export interface AlertState {
  eventId: string
  pregameSent: boolean
  kickoffSent: boolean
  /** Scoring play ids already seen (sent, or recorded without sending on first sight). */
  scoringIds: string[]
  /** Absent in state docs written before halftime alerts existed: read as false. */
  halftimeSent?: boolean
  /** Absent in state docs written before close-game alerts existed: read as false. */
  closeSent?: boolean
  finalSent: boolean
  updatedAt: string
}

/** Alert states by event id. Kept in ONE document, so a tick costs one read however many games are on. */
export type AlertStates = Record<string, AlertState>

export interface PushStore {
  upsert(sub: PushSubscriptionInput, prefs: PushPrefs, teamId?: string, now?: Date): Promise<StoredSubscription>
  /** True when something was removed. */
  remove(endpoint: string): Promise<boolean>
  get(endpoint: string): Promise<StoredSubscription | null>
  /** `teamId`'s subscriptions that want this alert (`wantsAlert`: a missing pref counts as on). */
  listFor(kind: keyof PushPrefs, teamId: string): Promise<StoredSubscription[]>
  markTested(endpoint: string, at: string): Promise<void>
  getStates(): Promise<AlertStates>
  setStates(s: AlertStates): Promise<void>
}

/** The prefs every app version sends. Later prefs are optional (older apps don't send them). */
export const BASE_PREF_KEYS = ['pregame', 'scores', 'final'] as const

/**
 * Does a stored prefs object want this alert? A missing pref means on: subscriptions saved before
 * halftime/close alerts existed (and older apps, which send only the three base prefs) get them.
 */
export function wantsAlert(prefs: Partial<PushPrefs> | null | undefined, kind: keyof PushPrefs): boolean {
  return !!prefs && prefs[kind] !== false
}

/** The team a stored subscription or token follows (saved before teams could be picked = Bengals). */
export const followedTeam = (d: { teamId?: string } | null | undefined): string => d?.teamId ?? DEFAULT_TEAM_ID

/** Prefs as stored: all five as booleans, a missing optional pref saved as on. */
export function normalizePrefs(p: PushPrefs): Required<PushPrefs> {
  return { pregame: p.pregame, scores: p.scores, halftime: p.halftime ?? true, close: p.close ?? true, final: p.final }
}

interface DocsSnapshot {
  docs: { data(): unknown }[]
}
/** The slice of a Firestore collection listFor needs (structural: nothing under worker/ imports firebase-admin). */
export interface PrefsCollection {
  where(field: string, op: '==', value: boolean | string): { get(): Promise<DocsSnapshot> }
  get(): Promise<DocsSnapshot>
}

/**
 * Firestore docs (subscriptions or tokens) that follow `teamId` and whose prefs want `kind`.
 *
 * Any team but the Bengals: an equality query on `teamId`, prefs filtered in memory.
 *
 * The Bengals: docs saved before teams could be picked have no `teamId`, and a query can't match a
 * missing field, so the team is filtered in memory. The three base prefs are on every doc, so an equality query does. Later prefs (halftime, close) are missing on docs saved
 * before they existed, and Firestore can't match a missing field (neither `== true` nor
 * `!= false` returns docs that lack it), so for those the whole collection is read and filtered in
 * memory with wantsAlert (missing = on). Fine at this app's scale: one read per subscriber, a
 * couple of times a game.
 */
export async function listWanting<T extends { prefs: Partial<PushPrefs>; teamId?: string }>(col: PrefsCollection, kind: keyof PushPrefs, teamId: string = DEFAULT_TEAM_ID): Promise<T[]> {
  const mine = (d: T) => wantsAlert(d?.prefs, kind) && followedTeam(d) === teamId
  if (teamId !== DEFAULT_TEAM_ID) return (await col.where('teamId', '==', teamId).get()).docs.map((d) => d.data() as T).filter(mine)
  const base = (BASE_PREF_KEYS as readonly string[]).includes(kind)
  const snap = base ? await col.where(`prefs.${kind}`, '==', true).get() : await col.get()
  return snap.docs.map((d) => d.data() as T).filter(mine)
}

/** Document id for a subscription: hex SHA-256 of the endpoint (endpoints are long and contain `/`). */
export async function subscriptionId(endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** In-memory store for dev and tests. */
export function memoryStore(): PushStore & { size(): number } {
  const subs = new Map<string, StoredSubscription>()
  let states: AlertStates = {}
  const clone = <T>(v: T): T => structuredClone(v)
  return {
    size: () => subs.size,
    async upsert(sub, prefs, teamId = DEFAULT_TEAM_ID, now = new Date()) {
      const id = await subscriptionId(sub.endpoint)
      const prev = subs.get(id)
      const at = now.toISOString()
      const next: StoredSubscription = {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
        teamId,
        prefs: normalizePrefs(prefs),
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
    async listFor(kind, teamId) {
      return [...subs.values()].filter((s) => followedTeam(s) === teamId && wantsAlert(s.prefs, kind)).map(clone)
    },
    async markTested(endpoint, at) {
      const s = subs.get(await subscriptionId(endpoint))
      if (s) s.lastTestAt = at
    },
    async getStates() {
      return clone(states)
    },
    async setStates(s) {
      states = clone(s)
    },
  }
}
