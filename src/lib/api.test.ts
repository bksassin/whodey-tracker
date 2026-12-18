import { describe, it, expect, vi, afterEach } from 'vitest'
import { api, ApiRequestError, REQUEST_TIMEOUT_MS } from './api'
import season from '../../fixtures/regular-week/season.json'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  vi.useRealTimers()
})

describe('api getJson', () => {
  it('times out a hung request with ApiRequestError(status 0, "timeout")', async () => {
    vi.useFakeTimers()
    globalThis.fetch = vi.fn((_u: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => init?.signal?.addEventListener('abort', () => rej(init.signal!.reason))),
    ) as typeof fetch
    const p = api.season()
    const assertion = expect(p).rejects.toMatchObject({ name: 'ApiRequestError', status: 0, message: 'timeout' })
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1)
    await assertion
  })
  it('a caller abort is passed through, not reported as a timeout', async () => {
    globalThis.fetch = vi.fn((_u: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))),
    ) as typeof fetch
    const ctl = new AbortController()
    const p = api.season(ctl.signal)
    ctl.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
  })
  it('rejects a 200 with the wrong shape as "bad response shape"', async () => {
    globalThis.fetch = vi.fn(async () => new Response('{"foo":1}', { status: 200 })) as typeof fetch
    await expect(api.season()).rejects.toBeInstanceOf(ApiRequestError)
    await expect(api.season()).rejects.toMatchObject({ message: 'bad response shape' })
  })
  it('accepts a valid response', async () => {
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify(season), { status: 200 })) as typeof fetch
    await expect(api.season()).resolves.toMatchObject({ year: (season as { year: number }).year })
  })
})
