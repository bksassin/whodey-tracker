// /api/push/* routes (Web Push game alerts). Mounted by worker/index.ts. Storage and sending are
// injected by the host as `env.PUSH` (see ./sender.ts); without it config says enabled:false and
// the POST routes answer 503 (Cloudflare fallback, or VAPID keys not configured).
// /api/push/native/* is the same for the Android app's FCM tokens (`env.NATIVE_PUSH`, ./native.ts).
import { Hono, type Context } from 'hono'
import { pushPrefsSchema } from '../../src/lib/schemas'
import { DEFAULT_TEAM_ID, teamById } from '../../src/lib/teams'
import type { PushConfig, PushPrefs } from '../../src/lib/types'
import { alertIcon } from '../../src/lib/teamIcon'
import { pushEnvOf, type PushPayload } from './sender'
import { followedTeam, normalizePrefs, type PushSubscriptionInput } from './store'
import type { UpstreamEnv } from '../upstream/http'
import { SAMPLE_OPTS, sampleGame, samplePayloads, sendSamples } from './samples'
import { tinted } from './fcm'
import { nativePushEnvOf, validToken } from './native'

export const MAX_BODY_BYTES = 4096
export const TEST_COOLDOWN_MS = 60_000
/** The test alert goes out this long after the tap, so the fan can leave the app and see it pop up. */
export const testTiming = { delayMs: 10_000 }
const MAX_ENDPOINT_LEN = 2048

/** Hosts of the browser push services we accept endpoints for. */
export function isPushServiceHost(host: string): boolean {
  const h = host.toLowerCase()
  return (
    h === 'fcm.googleapis.com' || // Chrome, Edge on Android, Samsung Internet, Opera
    h === 'updates.push.services.mozilla.com' || // Firefox
    h.endsWith('.push.services.mozilla.com') ||
    h === 'web.push.apple.com' || // Safari (macOS, iOS 16.4+ home-screen apps)
    h.endsWith('.notify.windows.com') // Edge on Windows (wns2-*.notify.windows.com)
  )
}

/** A valid push endpoint URL string, or null. */
export function validEndpoint(v: unknown): string | null {
  if (typeof v !== 'string' || v.length < 20 || v.length > MAX_ENDPOINT_LEN) return null
  let u: URL
  try {
    u = new URL(v)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null
  if (!isPushServiceHost(u.hostname)) return null
  return v
}

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/
/** p256dh: 65-byte uncompressed P-256 point (87 chars unpadded); auth: 16 bytes (22 chars). */
function validKey(v: unknown, min: number, max: number): v is string {
  return typeof v === 'string' && v.length >= min && v.length <= max && B64URL.test(v)
}

export function validSubscription(v: unknown): PushSubscriptionInput | null {
  if (!v || typeof v !== 'object') return null
  const o = v as { endpoint?: unknown; keys?: unknown; expirationTime?: unknown }
  const endpoint = validEndpoint(o.endpoint)
  if (!endpoint) return null
  if (o.expirationTime !== undefined && o.expirationTime !== null && typeof o.expirationTime !== 'number') return null
  const keys = o.keys as { p256dh?: unknown; auth?: unknown } | undefined
  if (!keys || typeof keys !== 'object') return null
  if (!validKey(keys.p256dh, 80, 100) || !validKey(keys.auth, 16, 32)) return null
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }
}

export function validPrefs(v: unknown): PushPrefs | null {
  const r = pushPrefsSchema.safeParse(v)
  // Older apps send only the three base prefs: the missing ones are saved as on.
  return r.success ? normalizePrefs(r.data) : null
}

/** The team to alert about: absent (apps before teams could be picked) = Bengals; unknown = null. */
export function validTeam(v: unknown): string | null {
  if (v === undefined) return DEFAULT_TEAM_ID
  return typeof v === 'string' && teamById(v) ? v : null
}

const NO_STORE = { 'cache-control': 'no-store' }

function fail(c: Context, status: 400 | 404 | 413 | 415 | 429 | 502 | 503, error: string, headers: Record<string, string> = {}) {
  return c.json({ error, status }, status, { ...NO_STORE, ...headers })
}

/** Read a small JSON body: 415 unless JSON, 413 over MAX_BODY_BYTES, 400 if it does not parse. */
async function readJson(c: Context): Promise<{ ok: true; body: unknown } | { ok: false; res: Response }> {
  const type = c.req.header('content-type') ?? ''
  // Requiring JSON also forces a CORS preflight for cross-site callers (which we never allow).
  if (!/^application\/json\b/i.test(type)) return { ok: false, res: fail(c, 415, 'expected application/json') }
  const declared = Number(c.req.header('content-length') ?? '0')
  if (declared > MAX_BODY_BYTES) return { ok: false, res: fail(c, 413, 'body too large') }
  const text = await c.req.text()
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return { ok: false, res: fail(c, 413, 'body too large') }
  try {
    return { ok: true, body: JSON.parse(text) as unknown }
  } catch {
    return { ok: false, res: fail(c, 400, 'bad json') }
  }
}

/** Per-visitor cap on the POST routes (per server instance): protects the free Firestore quota. */
export const POST_LIMIT = 30
export const POST_WINDOW_MS = 10 * 60_000
const hits = new Map<string, number[]>()

/** The caller's IP as the hosting proxy reports it, or 'unknown'. */
export function clientKey(header: (name: string) => string | undefined): string {
  const fwd = header('x-forwarded-for')?.split(',')[0]?.trim()
  return header('cf-connecting-ip') || fwd || header('x-real-ip') || 'unknown'
}

/** True when this key may make another POST now (records the hit). */
export function allowPost(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < POST_WINDOW_MS)
  if (recent.length >= POST_LIMIT) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > 5000) hits.clear() // bound memory; a reset only loosens the limit briefly
  return true
}

export const pushRoutes = new Hono()

pushRoutes.use('*', async (c, next) => {
  if (c.req.method === 'POST' && !allowPost(clientKey((n) => c.req.header(n)))) {
    return fail(c, 429, 'too many requests', { 'retry-after': '600' })
  }
  await next()
})

pushRoutes.get('/config', (c) => {
  const push = pushEnvOf(c.env)
  const native = !!nativePushEnvOf(c.env)
  const body: PushConfig = push ? { enabled: true, publicKey: push.publicKey, native } : { enabled: false, publicKey: null, native }
  return c.json(body, 200, NO_STORE)
})

pushRoutes.post('/subscribe', async (c) => {
  const push = pushEnvOf(c.env)
  if (!push) return fail(c, 503, 'push disabled')
  const r = await readJson(c)
  if (!r.ok) return r.res
  const b = r.body as { subscription?: unknown; prefs?: unknown; teamId?: unknown } | null
  const sub = validSubscription(b?.subscription)
  if (!sub) return fail(c, 400, 'bad subscription')
  const prefs = validPrefs(b?.prefs)
  if (!prefs) return fail(c, 400, 'bad prefs')
  const teamId = validTeam(b?.teamId)
  if (!teamId) return fail(c, 400, 'bad team')
  await push.store.upsert(sub, prefs, teamId)
  return c.json({ ok: true }, 200, NO_STORE)
})

pushRoutes.post('/unsubscribe', async (c) => {
  const push = pushEnvOf(c.env)
  if (!push) return fail(c, 503, 'push disabled')
  const r = await readJson(c)
  if (!r.ok) return r.res
  const endpoint = validEndpoint((r.body as { endpoint?: unknown } | null)?.endpoint)
  if (!endpoint) return fail(c, 400, 'bad endpoint')
  await push.store.remove(endpoint)
  return c.json({ ok: true }, 200, NO_STORE)
})

pushRoutes.post('/test', async (c) => {
  const push = pushEnvOf(c.env)
  if (!push) return fail(c, 503, 'push disabled')
  const r = await readJson(c)
  if (!r.ok) return r.res
  const endpoint = validEndpoint((r.body as { endpoint?: unknown } | null)?.endpoint)
  if (!endpoint) return fail(c, 400, 'bad endpoint')
  const sub = await push.store.get(endpoint)
  if (!sub) return fail(c, 404, 'not subscribed')
  const now = Date.now()
  const last = sub.lastTestAt ? Date.parse(sub.lastTestAt) : NaN
  if (Number.isFinite(last) && now - last < TEST_COOLDOWN_MS) {
    const wait = Math.ceil((TEST_COOLDOWN_MS - (now - last)) / 1000)
    return fail(c, 429, 'test sent recently', { 'retry-after': String(wait) })
  }
  // Count the attempt before sending, so failures are rate limited too.
  await push.store.markTested(endpoint, new Date(now).toISOString())
  // Hold the request open while waiting: work after the response may be throttled on Cloud Functions.
  const [game] = await Promise.all([sampleGame(c.env as UpstreamEnv, followedTeam(sub)), testTiming.delayMs > 0 ? new Promise((r) => setTimeout(r, testTiming.delayMs)) : null])
  const result = await sendSamples((p) => push.sender.send(sub, { ...p, icon: alertIcon(followedTeam(sub)) }, SAMPLE_OPTS), samplePayloads(game, followedTeam(sub)))
  if (result === 'gone') {
    await push.store.remove(endpoint)
    return fail(c, 404, 'subscription expired')
  }
  if (result === 'error') return fail(c, 502, 'push service error')
  return c.json({ ok: true }, 200, NO_STORE)
})

// ---- Native (Android app, FCM) ------------------------------------------------------------------
// Same contract as the web routes, keyed by the FCM registration token instead of a Web Push
// subscription. Mounted inside pushRoutes, so the per-visitor POST limit above applies.

pushRoutes.post('/native/subscribe', async (c) => {
  const native = nativePushEnvOf(c.env)
  if (!native) return fail(c, 503, 'native push disabled')
  const r = await readJson(c)
  if (!r.ok) return r.res
  const b = r.body as { token?: unknown; prefs?: unknown; teamId?: unknown } | null
  const token = validToken(b?.token)
  if (!token) return fail(c, 400, 'bad token')
  const prefs = validPrefs(b?.prefs)
  if (!prefs) return fail(c, 400, 'bad prefs')
  const teamId = validTeam(b?.teamId)
  if (!teamId) return fail(c, 400, 'bad team')
  await native.store.upsert(token, prefs, teamId)
  return c.json({ ok: true }, 200, NO_STORE)
})

pushRoutes.post('/native/unsubscribe', async (c) => {
  const native = nativePushEnvOf(c.env)
  if (!native) return fail(c, 503, 'native push disabled')
  const r = await readJson(c)
  if (!r.ok) return r.res
  const token = validToken((r.body as { token?: unknown } | null)?.token)
  if (!token) return fail(c, 400, 'bad token')
  await native.store.remove(token)
  return c.json({ ok: true }, 200, NO_STORE)
})

pushRoutes.post('/native/test', async (c) => {
  const native = nativePushEnvOf(c.env)
  if (!native) return fail(c, 503, 'native push disabled')
  const r = await readJson(c)
  if (!r.ok) return r.res
  const token = validToken((r.body as { token?: unknown } | null)?.token)
  if (!token) return fail(c, 400, 'bad token')
  const saved = await native.store.get(token)
  if (!saved) return fail(c, 404, 'not subscribed')
  const now = Date.now()
  const last = saved.lastTestAt ? Date.parse(saved.lastTestAt) : NaN
  if (Number.isFinite(last) && now - last < TEST_COOLDOWN_MS) {
    const wait = Math.ceil((TEST_COOLDOWN_MS - (now - last)) / 1000)
    return fail(c, 429, 'test sent recently', { 'retry-after': String(wait) })
  }
  await native.store.markTested(token, new Date(now).toISOString())
  const [game] = await Promise.all([sampleGame(c.env as UpstreamEnv, followedTeam(saved)), testTiming.delayMs > 0 ? new Promise((r) => setTimeout(r, testTiming.delayMs)) : null])
  const result = await sendSamples((p) => native.sender.send(token, tinted(p, followedTeam(saved)), SAMPLE_OPTS), samplePayloads(game, followedTeam(saved)))
  if (result === 'gone') {
    await native.store.remove(token)
    return fail(c, 404, 'subscription expired')
  }
  if (result === 'error') return fail(c, 502, 'push service error')
  return c.json({ ok: true }, 200, NO_STORE)
})
