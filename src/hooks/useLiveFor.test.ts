import { describe, it, expect } from 'vitest'
import { ApiRequestError } from '@/lib/api'
import type { LiveGame } from '@/lib/types'
import q2 from '../../fixtures/gameday-live-q2-redzone/live.json'
import { isRateLimited, pollIntervalFor, RATE_LIMIT_PAUSE_MS } from './useLiveFor'

const redZone = q2 as unknown as LiveGame

describe('pollIntervalFor', () => {
  it('red zone polls every 15 s, doubled in reduced data mode', () => {
    expect(pollIntervalFor(redZone, null)).toBe(15_000)
    expect(pollIntervalFor(redZone, null, Date.now(), { reducedData: true })).toBe(30_000)
  })
  it('halftime 60 s -> 120 s in reduced data mode', () => {
    const ht = { ...redZone, status: 'halftime' } as LiveGame
    expect(pollIntervalFor(ht, null, Date.now(), { reducedData: true })).toBe(120_000)
  })
})

describe('isRateLimited (client 429 breaker)', () => {
  const now = 1_000_000
  const err429 = new ApiRequestError('429 Too Many Requests', 429, '/api/live/1')
  it('is true for 60 s after a 429, then false', () => {
    expect(isRateLimited({ status: 'error', error: err429, errorUpdatedAt: now - 1_000 }, now)).toBe(true)
    expect(isRateLimited({ status: 'error', error: err429, errorUpdatedAt: now - RATE_LIMIT_PAUSE_MS - 1 }, now)).toBe(false)
  })
  it('ignores other errors and successful states', () => {
    expect(isRateLimited({ status: 'error', error: new ApiRequestError('timeout', 0, '/x'), errorUpdatedAt: now }, now)).toBe(false)
    expect(isRateLimited({ status: 'success', error: err429, errorUpdatedAt: now }, now)).toBe(false)
  })
})
