import { describe, it, expect } from 'vitest'
import type { LiveGame } from './types'
import { parseReplaySearch, replayFromSearch, replayQuery, replaySearchFor, replayTag } from './replay'
import { pollIntervalFor } from '@/hooks/useLiveFor'
import q2 from '../../fixtures/gameday-live-q2-redzone/live.json'

describe('replay search params', () => {
  it('parses and validates', () => {
    expect(parseReplaySearch({ replay: '401873119', replayStart: '1000', replaySpeed: 5 })).toEqual({
      replay: '401873119',
      replayStart: 1000,
      replaySpeed: 5,
      replayAt: undefined,
    })
    expect(parseReplaySearch({ replay: 'abc' }).replay).toBeUndefined()
    expect(replayFromSearch({})).toBeNull()
  })
  it('running vs paused vs missing start', () => {
    expect(replayFromSearch({ replay: '401873119', replayStart: 1000, replaySpeed: 2 })).toEqual({ gameId: '401873119', start: 1000, speed: 2, at: null })
    expect(replayFromSearch({ replay: '401873119', replayAt: 37 })).toEqual({ gameId: '401873119', start: null, speed: 5, at: 37 })
    expect(replayFromSearch({ replay: '401873119' })!.at).toBe(0)
  })
  it('api query + key tag only for the replayed game', () => {
    const r = replayFromSearch({ replay: '401873119', replayStart: 1000, replaySpeed: 2 })!
    expect(replayQuery(r)).toBe('replayStart=1000&replaySpeed=2')
    expect(replayTag(r, '401873119')).toBe('replay:1000:2')
    expect(replayTag(r, '401873120')).toBe('')
  })
  it('speed change / resume keeps the current index', () => {
    const now = 1_000_000
    const s = replaySearchFor('401873119', 37, 15, false, now)
    expect(Math.floor((now - s.replayStart!) / (15 * 1000))).toBe(37)
    expect(replaySearchFor('401873119', 37, 15, true, now)).toMatchObject({ replayAt: 37, replayStart: undefined })
  })
  it('polls once per play (min 2 s) while in progress, not when paused or ended', () => {
    const base = q2 as unknown as LiveGame
    expect(pollIntervalFor({ ...base, replay: { index: 3, total: 9, speed: 5, paused: false } }, null)).toBe(5_000)
    expect(pollIntervalFor({ ...base, replay: { index: 3, total: 9, speed: 1, paused: false } }, null)).toBe(2_000)
    expect(pollIntervalFor({ ...base, replay: { index: 3, total: 9, speed: 5, paused: true } }, null)).toBe(false)
    expect(pollIntervalFor({ ...base, state: 'post', replay: { index: 9, total: 9, speed: 5, paused: false } }, null)).toBe(false)
  })
})
