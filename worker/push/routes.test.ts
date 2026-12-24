import { describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { pushRoutes, isPushServiceHost, testTiming } from './routes'
import { sampleDeps, samplePayloads, sampleTiming } from './samples'

testTiming.delayMs = 0
sampleTiming.gapMs = 0
sampleDeps.find = async () => null
import { memoryStore } from './store'
import type { PushEnv, PushPayload, PushSender, SendResult } from './sender'

function realP256dh(): string {
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string }
  return Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url')
}

const goodSub = () => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${randomBytes(12).toString('base64url')}`,
  expirationTime: null,
  keys: { p256dh: realP256dh(), auth: randomBytes(16).toString('base64url') },
})
const prefs = { pregame: true, scores: true, final: true }

function setup(result: SendResult = 'ok') {
  const store = memoryStore()
  const sent: PushPayload[] = []
  const sender: PushSender = {
    async send(_s, p) {
      sent.push(p)
      return result
    },
  }
  const PUSH: PushEnv = { store, sender, publicKey: 'BPUBLICKEY' }
  const app = new Hono<{ Bindings: { PUSH?: PushEnv } }>().route('/api/push', pushRoutes)
  const post = (path: string, body: unknown, headers: Record<string, string> = { 'content-type': 'application/json' }) =>
    app.request(`/api/push/${path}`, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }, { PUSH })
  return { app, store, sent, post, PUSH }
}

describe('push routes', () => {
  it('config reports enabled with the public key, disabled without PUSH', async () => {
    const { app, PUSH } = setup()
    expect(await (await app.request('/api/push/config', {}, { PUSH })).json()).toEqual({ enabled: true, publicKey: 'BPUBLICKEY', native: false })
    const off = await app.request('/api/push/config', {}, {})
    expect(await off.json()).toEqual({ enabled: false, publicKey: null, native: false })
    expect(off.headers.get('cache-control')).toBe('no-store')
  })

  it('prefs: older apps send three (halftime/close saved as on), newer ones five; wrong types are rejected', async () => {
    const { post: postAny, store } = setup()
    // Own visitor address: the per-visitor POST limit is shared across tests.
    const post = (path: string, body: unknown) => postAny(path, body, { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.61' })
    const sub = goodSub()
    expect((await post('subscribe', { subscription: sub, prefs })).status).toBe(200)
    expect((await store.get(sub.endpoint))?.prefs).toEqual({ pregame: true, scores: true, halftime: true, close: true, final: true })
    expect((await post('subscribe', { subscription: sub, prefs: { ...prefs, halftime: false, close: true } })).status).toBe(200)
    expect((await store.get(sub.endpoint))?.prefs).toEqual({ pregame: true, scores: true, halftime: false, close: true, final: true })
    expect((await store.listFor('halftime', '4')).length).toBe(0)
    expect((await store.listFor('close', '4')).length).toBe(1)
    expect((await post('subscribe', { subscription: sub, prefs: { ...prefs, halftime: 'yes' } })).status).toBe(400)
    expect((await post('subscribe', { subscription: sub, prefs: { pregame: true, scores: true, halftime: true, close: true } })).status).toBe(400)
  })

  it('POST routes answer 503 without PUSH', async () => {
    const { app } = setup()
    const r = await app.request('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, {})
    expect(r.status).toBe(503)
  })

  it('subscribes, updates prefs, unsubscribes', async () => {
    const { post, store } = setup()
    const sub = goodSub()
    expect((await post('subscribe', { subscription: sub, prefs })).status).toBe(200)
    expect((await post('subscribe', { subscription: sub, prefs: { ...prefs, scores: false } })).status).toBe(200)
    expect(store.size()).toBe(1)
    const saved = await store.get(sub.endpoint)
    expect(saved?.prefs.scores).toBe(false)
    // Only endpoint, keys, prefs and timestamps are kept.
    expect(Object.keys(saved!).sort()).toEqual(['createdAt', 'endpoint', 'keys', 'lastTestAt', 'prefs', 'teamId', 'updatedAt'])
    expect((await post('unsubscribe', { endpoint: sub.endpoint })).status).toBe(200)
    expect(store.size()).toBe(0)
    expect((await post('unsubscribe', { endpoint: sub.endpoint })).status).toBe(200) // idempotent
  })

  it('rejects endpoints that are not https push-service URLs', async () => {
    const { post } = setup()
    for (const endpoint of [
      'https://evil.example.com/fcm/send/abcdefghijklmnop',
      'http://fcm.googleapis.com/fcm/send/abcdefghijklmnop',
      'https://fcm.googleapis.com.evil.com/fcm/send/abcdefgh',
      'https://fcm.googleapis.com:8443/fcm/send/abcdefghijklmnop',
      'https://user:pw@fcm.googleapis.com/fcm/send/abcdefghijk',
      'not a url at all, definitely not',
      42,
    ]) {
      const r = await post('subscribe', { subscription: { ...goodSub(), endpoint }, prefs })
      expect(r.status, String(endpoint)).toBe(400)
    }
  })

  it('accepts the known push services', () => {
    for (const h of ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'wns2-by3p.notify.windows.com', 'db5p.notify.windows.com'])
      expect(isPushServiceHost(h), h).toBe(true)
    for (const h of ['googleapis.com', 'apple.com', 'push.apple.com.evil.io', 'notify.windows.com.evil.io']) expect(isPushServiceHost(h), h).toBe(false)
  })

  it('rejects bad keys and bad prefs', async () => {
    const { post } = setup()
    const s = goodSub()
    const bad = [
      { ...s, keys: { ...s.keys, p256dh: 'short' } },
      { ...s, keys: { ...s.keys, auth: 'x'.repeat(40) } },
      { ...s, keys: { ...s.keys, auth: 'has spaces in it!!!!!' } },
      { ...s, keys: undefined },
    ]
    for (const subscription of bad) expect((await post('subscribe', { subscription, prefs })).status).toBe(400)
    expect((await post('subscribe', { subscription: s, prefs: { pregame: 'yes', scores: true, final: true } })).status).toBe(400)
    expect((await post('subscribe', { subscription: s })).status).toBe(400)
  })

  it('rejects oversized, non-JSON and malformed bodies', async () => {
    const { post } = setup()
    const big = { subscription: goodSub(), prefs, pad: 'x'.repeat(5000) }
    expect((await post('subscribe', big)).status).toBe(413)
    expect((await post('subscribe', JSON.stringify({ subscription: goodSub(), prefs }), { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await post('subscribe', '{not json')).status).toBe(400)
  })

  it('test: 404 when not subscribed, sends, then 429 within 60 s', async () => {
    const { post, sent } = setup()
    const sub = goodSub()
    expect((await post('test', { endpoint: sub.endpoint })).status).toBe(404)
    await post('subscribe', { subscription: sub, prefs })
    expect((await post('test', { endpoint: sub.endpoint })).status).toBe(200)
    // The team's icon goes on each one.
    expect(sent).toEqual(samplePayloads(null).map((p) => ({ ...p, icon: '/icons/teams/cin-192.png' })))
    const again = await post('test', { endpoint: sub.endpoint })
    expect(again.status).toBe(429)
    expect(Number(again.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(sent).toHaveLength(3)
  })

  it('test: a gone subscription is removed and answers 404', async () => {
    const { post, store } = setup('gone')
    const sub = goodSub()
    await post('subscribe', { subscription: sub, prefs })
    expect((await post('test', { endpoint: sub.endpoint })).status).toBe(404)
    expect(store.size()).toBe(0)
  })
})

describe('POST rate limit', () => {
  it('allows 30 posts per visitor per 10 minutes, then refuses until the window passes', async () => {
    const { allowPost, POST_LIMIT, POST_WINDOW_MS, clientKey } = await import('./routes')
    const t0 = 1_000_000
    for (let i = 0; i < POST_LIMIT; i++) expect(allowPost('203.0.113.9', t0 + i)).toBe(true)
    expect(allowPost('203.0.113.9', t0 + POST_LIMIT)).toBe(false)
    expect(allowPost('198.51.100.1', t0 + POST_LIMIT)).toBe(true)
    expect(allowPost('203.0.113.9', t0 + POST_WINDOW_MS + POST_LIMIT)).toBe(true)
    expect(clientKey((n) => (n === 'x-forwarded-for' ? '203.0.113.9, 10.0.0.1' : undefined))).toBe('203.0.113.9')
  })
})
