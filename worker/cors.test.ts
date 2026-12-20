import { describe, expect, it } from 'vitest'
import app from './index'
import { fixtureNames } from './fixtures'
import { POST_LIMIT } from './push/routes'

const APP = 'https://localhost'
const preflight = (path: string, origin: string, ip = '192.0.2.10') =>
  app.request(path, {
    method: 'OPTIONS',
    headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type', 'x-forwarded-for': ip },
  })

describe('CORS for the Android app', () => {
  it('GET from https://localhost gets Allow-Origin and Vary: Origin', async () => {
    const r = await app.request('/api/health', { headers: { origin: APP } })
    expect(r.status).toBe(200)
    expect(r.headers.get('access-control-allow-origin')).toBe(APP)
    expect(r.headers.get('vary')).toBe('Origin')
    expect(r.headers.get('access-control-allow-credentials')).toBeNull()
  })

  it('other origins and same-origin requests get no CORS headers, but still Vary: Origin (CDN cache key)', async () => {
    for (const origin of ['https://evil.example', 'http://localhost', 'https://localhost:8443', 'capacitor://localhost', 'null']) {
      const r = await app.request('/api/health', { headers: { origin } })
      expect(r.headers.get('access-control-allow-origin'), origin).toBeNull()
      expect(r.headers.get('vary'), origin).toBe('Origin')
    }
    const same = await app.request('/api/health')
    expect(same.headers.get('access-control-allow-origin')).toBeNull()
    expect(same.headers.get('vary')).toBe('Origin')
  })

  it('cacheable data routes and errors carry the headers too', async () => {
    const name = fixtureNames()[0]!
    const data = await app.request(`http://localhost/api/season?sim=${name}`, { headers: { origin: APP } })
    expect(data.status).toBe(200)
    expect(data.headers.get('access-control-allow-origin')).toBe(APP)
    expect(data.headers.get('vary')).toBe('Origin')
    const nf = await app.request('/api/nope', { headers: { origin: APP } })
    expect(nf.status).toBe(404)
    expect(nf.headers.get('access-control-allow-origin')).toBe(APP)
    const bad = await app.request('/api/live/abc', { headers: { origin: APP } })
    expect(bad.status).toBe(400)
    expect(bad.headers.get('access-control-allow-origin')).toBe(APP)
  })

  it('preflight for the push POST routes: 204 with methods, headers and max-age', async () => {
    for (const p of ['/api/push/subscribe', '/api/push/native/subscribe', '/api/push/native/test', '/api/push/native/unsubscribe']) {
      const r = await preflight(p, APP)
      expect(r.status, p).toBe(204)
      expect(r.headers.get('access-control-allow-origin')).toBe(APP)
      expect(r.headers.get('access-control-allow-methods')).toBe('GET, POST, OPTIONS')
      expect(r.headers.get('access-control-allow-headers')).toBe('content-type')
      expect(r.headers.get('access-control-max-age')).toBe('86400')
      expect(r.headers.get('access-control-allow-credentials')).toBeNull()
    }
  })

  it('preflight from another origin is not answered with CORS headers', async () => {
    const r = await preflight('/api/push/native/subscribe', 'https://evil.example')
    expect(r.headers.get('access-control-allow-origin')).toBeNull()
    expect(r.status).not.toBe(204)
  })

  it('preflights do not count against the POST rate limit', async () => {
    const ip = '192.0.2.99'
    for (let i = 0; i < POST_LIMIT + 10; i++) expect((await preflight('/api/push/native/subscribe', APP, ip)).status).toBe(204)
    // Still allowed to POST (503 here: no native push injected in this test, but not 429).
    const r = await app.request('/api/push/native/subscribe', {
      method: 'POST',
      headers: { origin: APP, 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ token: 'a'.repeat(40), prefs: { pregame: true, scores: true, final: true } }),
    })
    expect(r.status).toBe(503)
    expect(r.headers.get('access-control-allow-origin')).toBe(APP)
  })
})
