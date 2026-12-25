import { describe, expect, it } from 'vitest'
import { tinted } from './fcm'
import { Hono } from 'hono'
import { randomBytes } from 'node:crypto'
import { pushRoutes, testTiming } from './routes'
import { SAMPLE_OPTS, sampleDeps, samplePayloads, sampleTiming } from './samples'
import { memoryNativeStore, validToken, type NativePushEnv, type NativeSender } from './native'
import type { PushPayload, SendOpts, SendResult } from './sender'
import { pushConfigSchema } from '../../src/lib/schemas'

testTiming.delayMs = 0
sampleTiming.gapMs = 0
sampleDeps.find = async () => null

/** Shaped like a real FCM registration token: `<instance id>:APA91b<base64url>`. */
const goodToken = () => `${randomBytes(16).toString('base64url')}:APA91b${randomBytes(100).toString('base64url')}`
const prefs = { pregame: true, scores: true, final: true }

function setup(result: SendResult = 'ok') {
  const store = memoryNativeStore()
  const sent: { token: string; payload: PushPayload; opts: SendOpts }[] = []
  const sender: NativeSender = {
    async send(token, payload, opts) {
      sent.push({ token, payload, opts })
      return result
    },
  }
  const NATIVE_PUSH: NativePushEnv = { store, sender }
  const app = new Hono<{ Bindings: { NATIVE_PUSH?: NativePushEnv } }>().route('/api/push', pushRoutes)
  // Each setup gets its own client IP so the module-level POST limit never trips across tests.
  const ip = `198.51.100.${Math.floor(Math.random() * 250)}`
  const post = (path: string, body: unknown, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
    app.request(`/api/push/native/${path}`, { method: 'POST', headers: { 'x-forwarded-for': ip, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }, { NATIVE_PUSH })
  return { app, store, sent, post, NATIVE_PUSH }
}

describe('native push routes (Android app, FCM)', () => {
  it('config reports native availability and still parses with the schema', async () => {
    const { app, NATIVE_PUSH } = setup()
    const on = await (await app.request('/api/push/config', {}, { NATIVE_PUSH })).json()
    expect(on).toEqual({ enabled: false, publicKey: null, native: true })
    expect(pushConfigSchema.parse(on)).toEqual(on)
    // Older servers answered without `native`; that still parses.
    expect(pushConfigSchema.safeParse({ enabled: true, publicKey: 'k' }).success).toBe(true)
  })

  it('POST routes answer 503 without NATIVE_PUSH', async () => {
    const { app } = setup()
    for (const p of ['subscribe', 'unsubscribe', 'test']) {
      const r = await app.request(`/api/push/native/${p}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.77' }, body: JSON.stringify({ token: goodToken(), prefs }) }, {})
      expect(r.status, p).toBe(503)
      expect(await r.json()).toEqual({ error: 'native push disabled', status: 503 })
    }
  })

  it('prefs: the installed test app sends three (halftime/close saved as on); five work too', async () => {
    const { post, store } = setup()
    const token = goodToken()
    expect((await post('subscribe', { token, prefs })).status).toBe(200)
    expect((await store.get(token))?.prefs).toEqual({ pregame: true, scores: true, halftime: true, close: true, final: true })
    expect((await post('subscribe', { token, prefs: { ...prefs, close: false } })).status).toBe(200)
    expect((await store.listFor('close', '4')).length).toBe(0)
    expect((await store.listFor('halftime', '4')).length).toBe(1)
    expect((await post('subscribe', { token, prefs: { ...prefs, close: 1 } })).status).toBe(400)
  })

  it('subscribes (upsert), updates prefs, unsubscribes', async () => {
    const { post, store } = setup()
    const token = goodToken()
    const r = await post('subscribe', { token, prefs })
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true })
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect((await post('subscribe', { token, prefs: { ...prefs, scores: false } })).status).toBe(200)
    expect(store.size()).toBe(1)
    const saved = await store.get(token)
    expect(saved?.prefs.scores).toBe(false)
    expect(Object.keys(saved!).sort()).toEqual(['createdAt', 'lastTestAt', 'prefs', 'teamId', 'token', 'updatedAt'])
    expect((await post('unsubscribe', { token })).status).toBe(200)
    expect(store.size()).toBe(0)
    expect((await post('unsubscribe', { token })).status).toBe(200) // idempotent
  })

  it('validates tokens', async () => {
    const { post } = setup()
    for (const token of ['short', 'has spaces in the token value here', 'slash/in/token/aaaaaaaaaaaaaaa', 'dots.in.token.aaaaaaaaaaaaaaa', 42, null, undefined]) {
      expect((await post('subscribe', { token, prefs })).status, String(token)).toBe(400)
      expect((await post('test', { token })).status, String(token)).toBe(400)
      expect((await post('unsubscribe', { token })).status, String(token)).toBe(400)
    }
    expect(validToken('a'.repeat(20))).toBe('a'.repeat(20))
    expect(validToken('a'.repeat(19))).toBeNull()
    expect(validToken('x'.repeat(4097))).toBeNull()
    // A token that long cannot even arrive: the 4 KB body cap answers first.
    expect((await post('subscribe', { token: 'x'.repeat(4097), prefs })).status).toBe(413)
    expect(validToken('A-z_0:9'.repeat(585))).toHaveLength(4095)
  })

  it('validates prefs and bodies', async () => {
    const { post } = setup()
    const token = goodToken()
    expect((await post('subscribe', { token })).status).toBe(400)
    expect((await post('subscribe', { token, prefs: { ...prefs, final: 'yes' } })).status).toBe(400)
    expect((await post('subscribe', { token, prefs, pad: 'x'.repeat(5000) })).status).toBe(413)
    expect((await post('subscribe', JSON.stringify({ token, prefs }), { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await post('subscribe', '{nope')).status).toBe(400)
  })

  it('test: 404 when not subscribed, sends the test payload, then 429 within 60 s', async () => {
    const { post, sent, store } = setup()
    const token = goodToken()
    const nf = await post('test', { token })
    expect(nf.status).toBe(404)
    expect(await nf.json()).toEqual({ error: 'not subscribed', status: 404 })
    await post('subscribe', { token, prefs })
    const ok = await post('test', { token })
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ ok: true })
    expect(sent).toEqual(samplePayloads(null).map((payload) => ({ token, payload: tinted(payload, '4'), opts: SAMPLE_OPTS })))
    expect((await store.get(token))?.lastTestAt).toBeTruthy()
    const again = await post('test', { token })
    expect(again.status).toBe(429)
    expect(Number(again.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(sent).toHaveLength(3)
  })

  it('test: a gone token is removed and answers 404 subscription expired', async () => {
    const { post, store } = setup('gone')
    const token = goodToken()
    await post('subscribe', { token, prefs })
    const r = await post('test', { token })
    expect(r.status).toBe(404)
    expect(await r.json()).toEqual({ error: 'subscription expired', status: 404 })
    expect(store.size()).toBe(0)
  })

  it('test: other send errors answer 502 and keep the token', async () => {
    const { post, store } = setup('error')
    const token = goodToken()
    await post('subscribe', { token, prefs })
    expect((await post('test', { token })).status).toBe(502)
    expect(store.size()).toBe(1)
  })

  it('test: waits testTiming.delayMs before sending', async () => {
    const { post, sent } = setup()
    const token = goodToken()
    await post('subscribe', { token, prefs })
    testTiming.delayMs = 60
    try {
      const t0 = Date.now()
      expect((await post('test', { token })).status).toBe(200)
      expect(Date.now() - t0).toBeGreaterThanOrEqual(50)
      expect(sent).toHaveLength(3)
    } finally {
      testTiming.delayMs = 0
    }
  })

  it('native POSTs count against the per-visitor POST limit', async () => {
    const { app, NATIVE_PUSH } = setup()
    const { POST_LIMIT } = await import('./routes')
    const ip = '203.0.113.201'
    const hit = () =>
      app.request('/api/push/native/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ token: goodToken() }) }, { NATIVE_PUSH })
    for (let i = 0; i < POST_LIMIT; i++) expect((await hit()).status).toBe(200)
    const r = await hit()
    expect(r.status).toBe(429)
    expect(r.headers.get('retry-after')).toBe('600')
  })
})
