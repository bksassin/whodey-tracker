// HTTP max-age must never outlive the server's own copy: right after a final the server keeps the
// schedule and standings for only a minute, and a longer browser copy would hide the new record.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import app from './index'
import { clearCache } from './cache'

const SCHEDULE = JSON.parse(readFileSync(resolve('docs/research/samples/espn-schedule-2026-reg.json'), 'utf8'))
const CAR = '401873129' // CIN @ CAR, not final in this sample
const KICKOFF = Date.parse(SCHEDULE.events.find((e: { id: string }) => e.id === CAR).date)

beforeEach(() => {
  clearCache()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (input: string | URL) => {
    const u = new URL(String(input))
    const body = !u.pathname.endsWith('/schedule') ? null : u.searchParams.get('seasontype') === '2' ? SCHEDULE : { events: [] }
    return body ? new Response(JSON.stringify(body)) : new Response('{}', { status: 404 })
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const cacheControl = async () => {
  const res = await app.request('https://example.test/api/schedule?season=2026')
  expect(res.status).toBe(200)
  return res.headers.get('cache-control')
}

it('a normal day: the full 15 minutes, then only what is left of it', async () => {
  vi.setSystemTime(KICKOFF - 2 * 86_400_000)
  expect(await cacheControl()).toBe('public, max-age=900')
  vi.setSystemTime(KICKOFF - 2 * 86_400_000 + 600_000)
  expect(await cacheControl()).toBe('public, max-age=300')
})

it('while ESPN has yet to mark the game final: one minute', async () => {
  vi.setSystemTime(KICKOFF + 3.5 * 3_600_000)
  expect(await cacheControl()).toBe('public, max-age=60')
})
