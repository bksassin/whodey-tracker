import { describe, it, expect } from 'vitest'
import app, { fixturesAllowed } from './index'

describe('?sim= fixture gate (QA M5)', () => {
  it('allows localhost / 127.0.0.1 / *.local and ALLOW_FIXTURES=true only', () => {
    expect(fixturesAllowed({}, 'http://localhost:5173/api/season')).toBe(true)
    expect(fixturesAllowed({}, 'http://127.0.0.1:8787/api/season')).toBe(true)
    expect(fixturesAllowed({}, 'http://box.local/api/season')).toBe(true)
    expect(fixturesAllowed({}, 'https://whodey.example.com/api/season')).toBe(false)
    expect(fixturesAllowed({ ALLOW_FIXTURES: 'true' }, 'https://preview.example.com/api/season')).toBe(true)
    expect(fixturesAllowed({ ALLOW_FIXTURES: '1' }, 'https://preview.example.com/api/season')).toBe(false)
  })
  it('production host without the env var -> 404 fixtures disabled', async () => {
    const res = await app.request('https://whodey.example.com/api/season?sim=regular-week', {}, {})
    expect(res.status).toBe(404)
    expect(await res.json()).toMatchObject({ error: 'fixtures disabled' })
  })
  it('localhost serves the fixture', async () => {
    const res = await app.request('http://localhost/api/season?sim=regular-week', {}, {})
    expect(res.status).toBe(200)
    expect(res.headers.get('x-fixture')).toBe('TEST FIXTURE')
  })
})
