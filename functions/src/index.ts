// Firebase Cloud Function (2nd gen) entry: runs the SAME Hono app as the Cloudflare Worker.
// Built by the root `npm run build:functions` (vite.functions.config.ts) into functions/lib/index.js.
// Firebase Hosting rewrites `/api/**` here and forwards the original path, so routes stay `/api/...`.
// Also exports `gameAlerts`, the scheduled game-alerts watcher (worker/push/watcher.ts), which
// sends each alert by Web Push (browsers) and by FCM (the Android app).
import { onRequest } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { getRequestListener } from '@hono/node-server'
import app from '../../worker/index'
import { DEFAULT_UA } from '../../worker/upstream/http'
import { DEFAULT_TEAM_ID } from '../../src/lib/teams'
import { listWanting, normalizePrefs, subscriptionId, type AlertState, type AlertStates, type PushStore, type StoredSubscription } from '../../worker/push/store'
import type { PushEnv } from '../../worker/push/sender'
import { getNflGames } from '../../worker/services'
import { runAlertsTick } from '../../worker/push/watcher'
import { vapidFrom, webPushSender } from '../../worker/push/webpush'
import { tokenId, type NativePushEnv, type NativeStore, type StoredToken } from '../../worker/push/native'
import { fcmSender } from '../../worker/push/fcm'

/** Worker-style env built from process env (set via functions/.env or `firebase functions:config`/params). */
export function envFromProcess() {
  return {
    UPSTREAM_USER_AGENT: process.env.UPSTREAM_USER_AGENT || DEFAULT_UA,
    ALLOW_FIXTURES: process.env.ALLOW_FIXTURES,
  }
}

// ---- Web Push: Firestore store (Admin SDK; firestore.rules deny every client) -------------------

let db: Firestore | null = null
function firestore(): Firestore {
  if (!db) {
    if (!getApps().length) initializeApp()
    db = getFirestore()
  }
  return db
}

/**
 * Collection `pushSubs` (doc id = sha256(endpoint)) and doc `alerts/games` (`games`: alert state by
 * event id). `alerts/state` is the single-team version's doc: read once if `alerts/games` isn't
 * there yet, so switching over never repeats an alert.
 */
export function firestoreStore(): PushStore {
  const subs = () => firestore().collection('pushSubs')
  const statesDoc = () => firestore().doc('alerts/games')
  return {
    async upsert(sub, prefs, teamId = DEFAULT_TEAM_ID, now = new Date()) {
      const ref = subs().doc(await subscriptionId(sub.endpoint))
      const at = now.toISOString()
      return firestore().runTransaction(async (tx) => {
        const prev = (await tx.get(ref)).data() as StoredSubscription | undefined
        const next: StoredSubscription = {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          teamId,
          prefs: normalizePrefs(prefs),
          createdAt: prev?.createdAt ?? at,
          updatedAt: at,
          lastTestAt: prev?.lastTestAt ?? null,
        }
        tx.set(ref, next)
        return next
      })
    },
    async remove(endpoint) {
      const ref = subs().doc(await subscriptionId(endpoint))
      const had = (await ref.get()).exists
      if (had) await ref.delete()
      return had
    },
    async get(endpoint) {
      const snap = await subs().doc(await subscriptionId(endpoint)).get()
      return snap.exists ? (snap.data() as StoredSubscription) : null
    },
    async listFor(kind, teamId) {
      return listWanting<StoredSubscription>(subs(), kind, teamId)
    },
    async markTested(endpoint, at) {
      await subs().doc(await subscriptionId(endpoint)).set({ lastTestAt: at }, { merge: true })
    },
    async getStates() {
      const snap = await statesDoc().get()
      if (snap.exists) return (snap.data() as { games?: AlertStates }).games ?? {}
      const old = (await firestore().doc('alerts/state').get()).data() as AlertState | undefined
      return old?.eventId ? { [old.eventId]: old } : {}
    },
    async setStates(games) {
      await statesDoc().set({ games })
    },
  }
}

/** Collection `fcmTokens` (doc id = sha256(token)): the Android app's FCM registration tokens. */
export function firestoreNativeStore(): NativeStore {
  const tokens = () => firestore().collection('fcmTokens')
  return {
    async upsert(token, prefs, teamId = DEFAULT_TEAM_ID, now = new Date()) {
      const ref = tokens().doc(await tokenId(token))
      const at = now.toISOString()
      return firestore().runTransaction(async (tx) => {
        const prev = (await tx.get(ref)).data() as StoredToken | undefined
        const next: StoredToken = {
          token,
          teamId,
          prefs: normalizePrefs(prefs),
          createdAt: prev?.createdAt ?? at,
          updatedAt: at,
          lastTestAt: prev?.lastTestAt ?? null,
        }
        tx.set(ref, next)
        return next
      })
    },
    async remove(token) {
      const ref = tokens().doc(await tokenId(token))
      const had = (await ref.get()).exists
      if (had) await ref.delete()
      return had
    },
    async get(token) {
      const snap = await tokens().doc(await tokenId(token)).get()
      return snap.exists ? (snap.data() as StoredToken) : null
    },
    async listFor(kind, teamId) {
      return listWanting<StoredToken>(tokens(), kind, teamId)
    },
    async markTested(token, at) {
      await tokens().doc(await tokenId(token)).set({ lastTestAt: at }, { merge: true })
    },
  }
}

let nativeEnv: NativePushEnv | undefined
/**
 * Android app alerts: Firestore tokens + FCM through the Admin SDK (the function's own service
 * account; no keys to configure). Needs the Firebase Cloud Messaging API enabled on the project.
 */
function nativePush(): NativePushEnv {
  if (!nativeEnv) {
    firestore() // initializes the default app
    nativeEnv = { store: firestoreNativeStore(), sender: fcmSender(getMessaging()) }
  }
  return nativeEnv
}

let pushEnv: PushEnv | null | undefined
let warnedNoVapid = false
/** PushEnv from VAPID_* env (functions/.env), or null (alerts off) when the keys are missing. */
function push(): PushEnv | null {
  if (pushEnv !== undefined) return pushEnv
  const vapid = vapidFrom(process.env)
  if (!vapid) {
    if (!warnedNoVapid) console.warn('[push] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set: game alerts are off')
    warnedNoVapid = true
    pushEnv = null
    return null
  }
  pushEnv = { store: firestoreStore(), sender: webPushSender(vapid), publicKey: vapid.publicKey }
  return pushEnv
}

const listener = getRequestListener((req) => {
  const p = push()
  return app.fetch(req, { ...envFromProcess(), ...(p ? { PUSH: p } : {}), NATIVE_PUSH: nativePush() })
})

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** Tick offsets within one invocation while a game is live (Cloud Scheduler's minimum period is 1 min). */
const LIVE_TICKS_MS = [0, 20_000, 40_000]

let saidHello = false
/** Once per server start: proof in the logs that the watcher runs, since quiet minutes log nothing. */
async function logWatching(env: ReturnType<typeof envFromProcess>): Promise<void> {
  if (saidHello) return
  saidHello = true
  try {
    const games = (await getNflGames(env)).value.filter((g) => g.isHome)
    const next = games.filter((g) => g.state === 'pre').sort((a, b) => a.date.localeCompare(b.date))[0]
    console.log(`[alerts] watching ${games.length} games this week; next: ${next ? `${next.away.abbr} at ${next.home.abbr} ${next.date}` : 'none'}`)
  } catch (e) {
    console.warn('[alerts] scoreboard unavailable at start', e instanceof Error ? e.message : e)
  }
}

/**
 * Game alerts watcher. Every minute: if no NFL game is near (the usual case) it returns after
 * reading the cached league scoreboard. Around any game it ticks at ~0 s, 20 s and 40 s.
 */
export const gameAlerts = onSchedule(
  { schedule: 'every 1 minutes', region: 'us-central1', timeoutSeconds: 60, memory: '256MiB', maxInstances: 1, retryCount: 0 },
  async () => {
    const p = push()
    if (!p) return
    const env = envFromProcess()
    const start = Date.now()
    await logWatching(env)
    for (const offset of LIVE_TICKS_MS) {
      const wait = start + offset - Date.now()
      if (offset > 0 && wait < 0) break // previous tick ran long; the next invocation takes over
      if (wait > 0) await sleep(wait)
      let r
      try {
        r = await runAlertsTick(env, p, Date.now(), undefined, nativePush())
      } catch (e) {
        console.error('[alerts] tick failed', e)
        return
      }
      for (const s of r.sent) {
        if (!s.ok && !s.gone && !s.error) continue // nobody follows that team
        const app = s.native ? ` (app: ok ${s.native.ok}, gone ${s.native.gone}, error ${s.native.error})` : ''
        console.log(`[alerts] ${s.eventId} team ${s.teamId} ${s.kind}: ok ${s.ok}, gone ${s.gone}, error ${s.error}${app}`)
      }
      if (!r.active) return
    }
  },
)
