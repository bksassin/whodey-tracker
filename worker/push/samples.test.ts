import { describe, expect, it } from 'vitest'
import type { Game } from '../../src/lib/types'
import { samplePayloads, sampleTiming, sendSamples } from './samples'
import type { PushPayload, SendResult } from './sender'

sampleTiming.gapMs = 0

const game = {
  id: '401873129',
  isHome: false,
  opponent: { id: '29', abbr: 'CAR', name: 'Panthers', location: 'Carolina', displayName: 'Carolina Panthers' },
  broadcasts: [{ kind: 'tv', network: 'FOX' }],
} as unknown as Game

describe('samplePayloads', () => {
  it('uses the next opponent, the real formats and separate tags, and says it is a sample', () => {
    const [pre, score, fin] = samplePayloads(game)
    expect(pre).toMatchObject({ kind: 'pregame', title: 'Bengals at Panthers', body: 'Sample alert · Kickoff in 30 minutes · FOX', url: '/game/401873129' })
    expect(score).toMatchObject({
      kind: 'score',
      title: 'Bengals 14, Panthers 10',
      body: "Sample alert · Touchdown Bengals! Joe Burrow to Ja'Marr Chase, 22 yards. Bengals take the lead! · 2nd quarter, 4:12",
    })
    expect(fin).toMatchObject({ kind: 'final', title: 'Bengals win! 27-20', body: 'Sample alert · at Panthers · Tap for the game story' })
    expect(new Set([pre!.tag, score!.tag, fin!.tag]).size).toBe(3)
    for (const p of [pre, score, fin]) expect(p!.body.startsWith('Sample alert · ')).toBe(true)
  })
  it('falls back to a stand-in game without a schedule', () => {
    expect(samplePayloads(null)[0]!.title).toBe('Bengals vs Steelers')
  })
})

describe('sendSamples', () => {
  const run = async (results: SendResult[]) => {
    const sent: PushPayload[] = []
    const r = await sendSamples(async (p) => {
      sent.push(p)
      return results[sent.length - 1] ?? 'ok'
    }, samplePayloads(null))
    return { r, n: sent.length }
  }
  it('sends all three when the first is delivered', async () => expect(await run(['ok', 'error', 'ok'])).toEqual({ r: 'ok', n: 3 }))
  it('stops when the subscription is gone', async () => expect(await run(['gone'])).toEqual({ r: 'gone', n: 1 }))
  it('reports an error when the first send fails', async () => expect(await run(['error'])).toEqual({ r: 'error', n: 1 }))
})
