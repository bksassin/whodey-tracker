import { describe, expect, it, vi } from 'vitest'
import type { Game, LiveGame, ScoringPlay } from '../../src/lib/types'
import { memoryStore } from './store'
import { memoryNativeStore, type NativePushEnv } from './native'
import type { PushEnv, PushPayload, SendResult } from './sender'
import { runAlertsTick, type WatcherDeps } from './watcher'

const MIN = 60_000
const KICK = Date.parse('2026-12-20T18:00:00.000Z')
const CIN = { id: '4', abbr: 'CIN', name: 'Bengals', location: 'Cincinnati', displayName: 'Cincinnati Bengals' }
const CAR = { id: '29', abbr: 'CAR', name: 'Panthers', location: 'Carolina', displayName: 'Carolina Panthers' }

function game(over: Partial<Game> = {}): Game {
  return {
    id: '401873129', season: 2026, seasonType: 'reg', week: 15, weekLabel: 'Week 15', date: new Date(KICK).toISOString(), timeValid: true,
    state: 'pre', status: 'scheduled', statusDetail: '', home: CAR, away: CIN, homeScore: null, awayScore: null, venue: null,
    neutralSite: false, broadcasts: [{ network: 'Fox', kind: 'tv' }], isHome: false, opponent: CAR, result: null, overtime: false, ...over,
  }
}

function play(id: string, period: number, clock: string, home: number, away: number, text = `Play ${id}`): ScoringPlay {
  return { id, period, clock, teamId: '4', text, type: 'TD', homeScore: home, awayScore: away }
}

function live(over: Partial<LiveGame> = {}): LiveGame {
  return {
    gameId: '401873129', state: 'in', status: 'in_progress', statusDetail: '', period: 1, clock: '15:00', home: CAR, away: CIN,
    homeScore: 0, awayScore: 0, homeLinescores: [], awayLinescores: [], homeRecord: null, awayRecord: null, situation: null,
    scoringPlays: [], drives: [], teamStats: [], playerStats: [], leaders: [], winProbabilityHome: null, venue: null, broadcasts: [],
    attendance: null, overtime: false, lastUpdatedUpstream: null, fetchedAt: '', ...over,
  }
}

type Sub = { endpoint: string; prefs: { pregame: boolean; scores: boolean; final: boolean } }

async function setup(subs: Sub[] = [{ endpoint: 'https://fcm.googleapis.com/fcm/send/a', prefs: { pregame: true, scores: true, final: true } }], results: Record<string, SendResult> = {}) {
  const store = memoryStore()
  for (const s of subs) await store.upsert({ endpoint: s.endpoint, keys: { p256dh: 'p', auth: 'a' } }, s.prefs)
  const sent: { endpoint: string; payload: PushPayload; urgency: string; ttl: number }[] = []
  const push: PushEnv = {
    store,
    publicKey: 'k',
    sender: {
      async send(s, payload, opts) {
        sent.push({ endpoint: s.endpoint, payload, urgency: opts.urgency, ttl: opts.ttl })
        return results[s.endpoint] ?? 'ok'
      },
    },
  }
  let g = game()
  let l: LiveGame | null = null
  let liveCalls = 0
  const deps: WatcherDeps = {
    season: async () => 2026,
    schedule: async () => [game({ id: '1', date: '2026-12-13T18:00:00.000Z', state: 'post', status: 'final' }), g],
    live: async () => {
      liveCalls++
      if (!l) throw new Error('no live')
      return l
    },
  }
  const tick = (now: number) => runAlertsTick({}, push, now, deps)
  const tickWith = (now: number, native: NativePushEnv) => runAlertsTick({}, push, now, deps, native)
  return {
    store, sent, tick, tickWith,
    setGame: (over: Partial<Game>) => (g = game(over)),
    setLive: (v: LiveGame | null) => (l = v),
    liveCalls: () => liveCalls,
  }
}

describe('alerts watcher', () => {
  it('does nothing (and calls nothing live) far from a game', async () => {
    const t = await setup()
    const r = await t.tick(KICK - 3 * 3600_000)
    expect(r).toEqual({ eventId: null, active: false, sent: [] })
    expect(t.liveCalls()).toBe(0)
    expect(await t.store.getState()).toBeNull()
  })

  it('pregame: once, inside 30 min of kickoff, not before', async () => {
    const t = await setup()
    expect((await t.tick(KICK - 33 * MIN)).sent).toEqual([])
    await t.tick(KICK - 29 * MIN)
    await t.tick(KICK - 28 * MIN)
    expect(t.sent.map((s) => s.payload)).toEqual([
      { kind: 'pregame', title: 'Bengals at Panthers', body: 'Kickoff in 30 minutes · Fox', tag: 'game-401873129', url: '/game/401873129', renotify: false },
    ])
  })

  it('pregame uses "vs" at home and skips the network when unknown', async () => {
    const t = await setup()
    t.setGame({ home: CIN, away: CAR, isHome: true, broadcasts: [] })
    await t.tick(KICK - 10 * MIN)
    expect(t.sent[0]?.payload.title).toBe('Bengals vs Panthers')
    expect(t.sent[0]?.payload.body).toBe('Kickoff in 30 minutes')
  })

  it('kickoff, then one notification per new score (newest only), then final once', async () => {
    const t = await setup()
    await t.tick(KICK - 20 * MIN) // pregame
    t.setGame({ state: 'in', status: 'in_progress' })
    t.setLive(live())
    const k = await t.tick(KICK + 2 * MIN)
    expect(k.active).toBe(true)
    expect(t.sent.at(-1)?.payload).toMatchObject({ kind: 'score', title: 'CIN 0, CAR 0', body: 'Kickoff · Q1', renotify: true })
    expect(t.sent.at(-1)?.urgency).toBe('high')
    expect(t.sent.at(-1)?.ttl).toBe(600)
    await t.tick(KICK + 3 * MIN) // nothing new
    expect(t.sent).toHaveLength(2)

    const long = 'Joe Burrow pass short right to Ja\'Marr Chase for 45 yards, TOUCHDOWN. Evan McPherson extra point is GOOD, Center-Cal Adomitis, Holder-Ryan Rehkow, and more text here'
    t.setLive(live({ period: 3, homeScore: 10, awayScore: 17, scoringPlays: [play('a', 1, '10:00', 0, 7), play('b', 2, '3:00', 10, 10), play('c', 3, '4:12', 10, 17, long)] }))
    await t.tick(KICK + 90 * MIN)
    expect(t.sent).toHaveLength(3) // one notification for three unseen plays
    const s = t.sent.at(-1)!.payload
    expect(s.title).toBe('CIN 17, CAR 10')
    expect(s.body.startsWith('Q3 4:12 · Joe Burrow pass')).toBe(true)
    expect(s.body.length).toBeLessThanOrEqual('Q3 4:12 · '.length + 110)
    expect(s.body.endsWith('…')).toBe(true)
    await t.tick(KICK + 91 * MIN)
    expect(t.sent).toHaveLength(3)

    t.setGame({ state: 'post', status: 'final' })
    t.setLive(live({ state: 'post', status: 'final', homeScore: 20, awayScore: 27 }))
    const f = await t.tick(KICK + 200 * MIN)
    expect(f.active).toBe(false)
    await t.tick(KICK + 201 * MIN)
    expect(t.sent).toHaveLength(4)
    expect(t.sent.at(-1)?.payload).toEqual({
      kind: 'final', title: 'Final: Bengals win 27-20', body: 'at Panthers · Tap for the recap', tag: 'game-401873129', url: '/game/401873129', renotify: true,
    })
    expect(t.sent.at(-1)?.ttl).toBe(6 * 3600)
  })

  it('first sight mid-game: one current-score card, no backlog', async () => {
    const t = await setup()
    t.setGame({ state: 'in', status: 'in_progress' })
    t.setLive(live({ period: 2, homeScore: 3, awayScore: 14, scoringPlays: [play('a', 1, '9:00', 0, 7), play('b', 1, '2:00', 3, 7), play('c', 2, '5:55', 3, 14, 'Chase 12 yd pass')] }))
    await t.tick(KICK + 60 * MIN)
    expect(t.sent).toHaveLength(1)
    expect(t.sent[0]?.payload).toMatchObject({ title: 'CIN 14, CAR 3', body: 'Q2 5:55 · Chase 12 yd pass' })
    expect((await t.store.getState())?.scoringIds).toEqual(['a', 'b', 'c'])
    await t.tick(KICK + 61 * MIN)
    expect(t.sent).toHaveLength(1)
  })

  it('final wording for a loss and a tie, and never for a postponed game', async () => {
    const loss = await setup()
    loss.setGame({ state: 'post', status: 'final' })
    loss.setLive(live({ state: 'post', status: 'final', homeScore: 27, awayScore: 20 }))
    await loss.tick(KICK + 4 * 3600_000)
    expect(loss.sent[0]?.payload.title).toBe('Final: Bengals lose 20-27')

    const tie = await setup()
    tie.setGame({ state: 'post', status: 'final' })
    tie.setLive(live({ state: 'post', status: 'final', homeScore: 20, awayScore: 20, period: 5 }))
    await tie.tick(KICK + 4 * 3600_000)
    expect(tie.sent[0]?.payload.title).toBe('Final: tie 20-20')

    const pp = await setup()
    pp.setGame({ state: 'post', status: 'postponed' })
    pp.setLive(live({ state: 'post', status: 'postponed' }))
    await pp.tick(KICK + 3600_000)
    expect(pp.sent).toHaveLength(0)
  })

  it('a final more than 10 h after kickoff is not sent', async () => {
    const t = await setup()
    t.setGame({ state: 'post', status: 'final' })
    t.setLive(live({ state: 'post', status: 'final' }))
    expect((await t.tick(KICK + 11 * 3600_000)).eventId).toBeNull()
    expect(t.sent).toHaveLength(0)
  })

  it('uses live state when the cached schedule still says pre after kickoff', async () => {
    const t = await setup()
    t.setLive(live())
    await t.tick(KICK + 4 * MIN)
    expect(t.sent.map((s) => s.payload.body)).toEqual(['Kickoff · Q1'])
  })

  it('filters by prefs and removes gone subscriptions', async () => {
    const t = await setup(
      [
        { endpoint: 'https://fcm.googleapis.com/fcm/send/all', prefs: { pregame: true, scores: true, final: true } },
        { endpoint: 'https://fcm.googleapis.com/fcm/send/final-only', prefs: { pregame: false, scores: false, final: true } },
        { endpoint: 'https://fcm.googleapis.com/fcm/send/gone', prefs: { pregame: true, scores: true, final: true } },
      ],
      { 'https://fcm.googleapis.com/fcm/send/gone': 'gone' },
    )
    const r = await t.tick(KICK - 15 * MIN)
    expect(t.sent.map((s) => s.endpoint).sort()).toEqual(['https://fcm.googleapis.com/fcm/send/all', 'https://fcm.googleapis.com/fcm/send/gone'])
    expect(r.sent).toEqual([{ kind: 'pregame', ok: 1, gone: 1, error: 0 }])
    expect(t.store.size()).toBe(2)
    expect(await t.store.get('https://fcm.googleapis.com/fcm/send/gone')).toBeNull()
  })

  it('writes state before sending (a crash mid-send does not resend)', async () => {
    const t = await setup()
    const store = t.store
    const order: string[] = []
    const origSet = store.setState.bind(store)
    store.setState = async (s) => {
      order.push('state')
      return origSet(s)
    }
    const origList = store.listFor.bind(store)
    store.listFor = async (k) => {
      order.push('list')
      return origList(k)
    }
    await t.tick(KICK - 10 * MIN)
    expect(order).toEqual(['state', 'list'])
  })

  it('sends each alert to the Android app tokens too, filtered by prefs, removing gone tokens', async () => {
    const t = await setup(
      [
        { endpoint: 'https://fcm.googleapis.com/fcm/send/all', prefs: { pregame: true, scores: true, final: true } },
        { endpoint: 'https://fcm.googleapis.com/fcm/send/none', prefs: { pregame: false, scores: false, final: false } },
      ],
    )
    const nstore = memoryNativeStore()
    await nstore.upsert('tok-pregame-aaaaaaaaaaaa', { pregame: true, scores: false, final: false })
    await nstore.upsert('tok-scores-bbbbbbbbbbbbb', { pregame: false, scores: true, final: true })
    await nstore.upsert('tok-gone-ccccccccccccccc', { pregame: true, scores: true, final: true })
    await nstore.upsert('tok-error-ddddddddddddddd', { pregame: true, scores: true, final: true })
    const nsent: { token: string; payload: PushPayload; ttl: number; topic?: string }[] = []
    const native: NativePushEnv = {
      store: nstore,
      sender: {
        async send(token, payload, opts) {
          nsent.push({ token, payload, ttl: opts.ttl, topic: opts.topic })
          return token.startsWith('tok-gone') ? 'gone' : token.startsWith('tok-error') ? 'error' : 'ok'
        },
      },
    }
    const r = await t.tickWith(KICK - 15 * MIN, native)
    expect(t.sent.map((s) => s.endpoint)).toEqual(['https://fcm.googleapis.com/fcm/send/all'])
    expect(nsent.map((s) => s.token).sort()).toEqual(['tok-error-ddddddddddddddd', 'tok-gone-ccccccccccccccc', 'tok-pregame-aaaaaaaaaaaa'])
    // Same payload and options on both channels.
    expect(nsent[0]?.payload).toEqual(t.sent[0]?.payload)
    expect(nsent[0]?.ttl).toBe(30 * 60)
    expect(nsent[0]?.topic).toBe('g401873129')
    expect(r.sent).toEqual([{ kind: 'pregame', ok: 2, gone: 1, error: 1, native: { ok: 1, gone: 1, error: 1 } }])
    expect(nstore.size()).toBe(3)
    expect(await nstore.get('tok-gone-ccccccccccccccc')).toBeNull()

    // Next alert (kickoff, scores pref) goes to the scores token, once.
    t.setGame({ state: 'in', status: 'in_progress' })
    t.setLive(live())
    await t.tickWith(KICK + 1 * MIN, native)
    await t.tickWith(KICK + 2 * MIN, native)
    expect(nsent.slice(3).map((s) => `${s.token} ${s.payload.body}`).sort()).toEqual(['tok-error-ddddddddddddddd Kickoff · Q1', 'tok-scores-bbbbbbbbbbbbb Kickoff · Q1'])
  })

  it('a native store failure is logged and does not stop web alerts', async () => {
    const t = await setup()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const native: NativePushEnv = {
      store: { ...memoryNativeStore(), listFor: async () => { throw new Error('firestore down') } },
      sender: { send: async () => 'ok' },
    }
    const r = await t.tickWith(KICK - 15 * MIN, native)
    expect(t.sent).toHaveLength(1)
    expect(r.sent).toEqual([{ kind: 'pregame', ok: 1, gone: 0, error: 0, native: { ok: 0, gone: 0, error: 0 } }])
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('without a native channel the result has no native field (unchanged shape)', async () => {
    const t = await setup()
    const r = await t.tick(KICK - 15 * MIN)
    expect(r.sent[0]).not.toHaveProperty('native')
  })

  it('live data failure after kickoff sends nothing and keeps state', async () => {
    const t = await setup()
    t.setGame({ state: 'in', status: 'in_progress' })
    const r = await t.tick(KICK + 10 * MIN)
    expect(r).toMatchObject({ eventId: '401873129', active: true, sent: [] })
    expect(await t.store.getState()).toBeNull()
  })
})
