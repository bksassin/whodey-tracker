import { describe, expect, it, vi } from 'vitest'
import type { Game, LiveGame, ScoringPlay } from '../../src/lib/types'
import { memoryStore, wantsAlert, type AlertState } from './store'
import { memoryNativeStore, type NativePushEnv } from './native'
import type { PushEnv, PushPayload, SendResult } from './sender'
import { closeGameSecs, decide, isHalftime, runAlertsTick, type WatcherDeps } from './watcher'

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
    expect(t.sent.at(-1)?.payload).toMatchObject({ kind: 'score', title: 'Bengals at Panthers is underway', body: 'Kickoff! Follow along in the app.', renotify: true })
    expect(t.sent.at(-1)?.urgency).toBe('high')
    expect(t.sent.at(-1)?.ttl).toBe(600)
    await t.tick(KICK + 3 * MIN) // nothing new
    expect(t.sent).toHaveLength(2)

    const long = 'Joe Burrow pass short right to Ja\'Marr Chase for 45 yards, TOUCHDOWN. Evan McPherson extra point is GOOD, Center-Cal Adomitis, Holder-Ryan Rehkow, and more text here'
    t.setLive(live({ period: 3, homeScore: 10, awayScore: 17, scoringPlays: [play('a', 1, '10:00', 0, 7), play('b', 2, '3:00', 10, 10), play('c', 3, '4:12', 10, 17, long)] }))
    await t.tick(KICK + 90 * MIN)
    expect(t.sent).toHaveLength(3) // one notification for three unseen plays
    const s = t.sent.at(-1)!.payload
    expect(s.title).toBe('Bengals 17, Panthers 10')
    // ESPN text that doesn't parse is passed on (trimmed) after the plain-English lead-in; the lead
    // change is counted from before the batch (0-0), and the time comes last.
    expect(s.body.startsWith('Touchdown Bengals! Joe Burrow pass short right')).toBe(true)
    expect(s.body).toContain('…')
    expect(s.body.endsWith('Bengals take the lead! · 3rd quarter, 4:12')).toBe(true)
    expect(s.body.length).toBeLessThanOrEqual(160)
    await t.tick(KICK + 91 * MIN)
    expect(t.sent).toHaveLength(3)

    t.setGame({ state: 'post', status: 'final' })
    t.setLive(live({ state: 'post', status: 'final', homeScore: 20, awayScore: 27 }))
    const f = await t.tick(KICK + 200 * MIN)
    expect(f.active).toBe(false)
    await t.tick(KICK + 201 * MIN)
    expect(t.sent).toHaveLength(4)
    expect(t.sent.at(-1)?.payload).toEqual({
      kind: 'final', title: 'Bengals win! 27-20', body: 'at Panthers · Tap for the game story', tag: 'game-401873129', url: '/game/401873129', renotify: true,
    })
    expect(t.sent.at(-1)?.ttl).toBe(6 * 3600)
  })

  it('first sight mid-game: one current-score card, no backlog', async () => {
    const t = await setup()
    t.setGame({ state: 'in', status: 'in_progress' })
    t.setLive(live({ period: 2, homeScore: 3, awayScore: 14, scoringPlays: [play('a', 1, '9:00', 0, 7), play('b', 1, '2:00', 3, 7), play('c', 2, '5:55', 3, 14, 'Chase 12 yd pass')] }))
    await t.tick(KICK + 60 * MIN)
    expect(t.sent).toHaveLength(1)
    expect(t.sent[0]?.payload).toMatchObject({ title: 'Bengals 14, Panthers 3', body: 'Touchdown Bengals! Chase 12 yd pass · 2nd quarter, 5:55' })
    expect((await t.store.getState())?.scoringIds).toEqual(['a', 'b', 'c'])
    await t.tick(KICK + 61 * MIN)
    expect(t.sent).toHaveLength(1)
  })

  it('final wording for a loss and a tie, and never for a postponed game', async () => {
    const loss = await setup()
    loss.setGame({ state: 'post', status: 'final' })
    loss.setLive(live({ state: 'post', status: 'final', homeScore: 27, awayScore: 20 }))
    await loss.tick(KICK + 4 * 3600_000)
    expect(loss.sent[0]?.payload.title).toBe('Bengals lose 20-27')

    const tie = await setup()
    tie.setGame({ state: 'post', status: 'final' })
    tie.setLive(live({ state: 'post', status: 'final', homeScore: 20, awayScore: 20, period: 5 }))
    await tie.tick(KICK + 4 * 3600_000)
    expect(tie.sent[0]?.payload.title).toBe('Tie 20-20')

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
    expect(t.sent.map((s) => s.payload.body)).toEqual(['Kickoff! Follow along in the app.'])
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
    expect(nsent.slice(3).map((s) => `${s.token} ${s.payload.body}`).sort()).toEqual(['tok-error-ddddddddddddddd Kickoff! Follow along in the app.', 'tok-scores-bbbbbbbbbbbbb Kickoff! Follow along in the app.'])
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

describe('halftime and close-game alerts', () => {
  const NOW = KICK + 90 * MIN
  const g = game({ state: 'in', status: 'in_progress' })
  // Mid-game state: kickoff already told, plays a and b seen.
  const seen = (over: Partial<AlertState> = {}): AlertState => ({
    eventId: g.id, pregameSent: true, kickoffSent: true, scoringIds: ['a', 'b'], halftimeSent: false, closeSent: false, finalSent: false, updatedAt: '', ...over,
  })
  const plays = [play('a', 1, '9:00', 0, 7), play('b', 2, '2:00', 10, 14)]
  const half = (over: Partial<LiveGame> = {}) =>
    live({ status: 'halftime', statusDetail: 'Halftime', period: 2, clock: '0:00', homeScore: 10, awayScore: 14, scoringPlays: plays, ...over })
  const late = (over: Partial<LiveGame> = {}) => live({ period: 4, clock: '1:58', homeScore: 17, awayScore: 20, scoringPlays: plays, ...over })

  it('halftime: once, with the score and who leads', () => {
    const r = decide(g, half(), seen(), NOW)
    expect(r.out.map((o) => o.pref)).toEqual(['halftime'])
    expect(r.out[0]!.payload).toMatchObject({ kind: 'halftime', title: 'Halftime: Bengals 14, Panthers 10', body: 'Bengals lead by 4 at the break.', tag: 'game-401873129', renotify: true })
    expect(r.state.halftimeSent).toBe(true)
    expect(decide(g, half(), r.state, NOW + MIN).out).toEqual([])
    expect(decide(g, half({ homeScore: 17 }), seen(), NOW).out[0]!.payload.body).toBe('Bengals trail by 3 at the break.')
  })

  it('halftime is detected from the status, its detail text, or the 2nd quarter ending at 0:00', () => {
    expect(isHalftime(half())).toBe(true)
    expect(isHalftime(half({ status: 'in_progress', statusDetail: 'Halftime' }))).toBe(true)
    expect(isHalftime(half({ status: 'end_period', statusDetail: 'End of 2nd Quarter' }))).toBe(true)
    expect(isHalftime(half({ status: 'end_period', statusDetail: 'End of 1st Quarter', period: 1 }))).toBe(false)
    expect(isHalftime(half({ status: 'in_progress', statusDetail: '0:42 - 2nd', clock: '0:42' }))).toBe(false)
    expect(isHalftime(half({ status: 'in_progress', statusDetail: '14:10 - 3rd', period: 3, clock: '14:10' }))).toBe(false)
    expect(isHalftime(half({ state: 'post', status: 'final' }))).toBe(false)
  })

  it('a missed halftime (watcher down) is never sent later', () => {
    expect(decide(g, live({ period: 3, clock: '12:00', homeScore: 10, awayScore: 14, scoringPlays: plays }), seen(), NOW).out).toEqual([])
  })

  it('close game: 4th quarter or OT, 2:00 or less, within 8 points, once', () => {
    const r = decide(g, late(), seen(), NOW)
    expect(r.out.map((o) => o.payload)).toEqual([
      { kind: 'close', title: 'Close game! Bengals 20, Panthers 17', body: 'Bengals up 3 with 1:58 left in the 4th.', tag: 'game-401873129', url: '/game/401873129', renotify: true },
    ])
    expect(r.state.closeSent).toBe(true)
    expect(decide(g, late({ clock: '0:30' }), r.state, NOW + MIN).out).toEqual([])
    expect(decide(g, late({ clock: '2:00' }), seen(), NOW).out).toHaveLength(1)
    expect(decide(g, late({ homeScore: 20, awayScore: 20, period: 5, clock: '1:10' }), seen(), NOW).out[0]!.payload.body).toBe('Tied with 1:10 left in overtime.')
    expect(decide(g, late({ homeScore: 24, awayScore: 16 }), seen(), NOW).out[0]!.payload.body).toBe('Bengals down 8 with 1:58 left in the 4th.')
  })

  it('close game: not when it is not close, not yet late, between periods, delayed, or over', () => {
    const none = (l: LiveGame) => expect(decide(g, l, seen(), NOW).out).toEqual([])
    none(late({ homeScore: 11, awayScore: 20 })) // 9 points
    none(late({ clock: '2:01' }))
    none(late({ period: 3, clock: '1:00' }))
    none(late({ status: 'end_period', clock: '0:00' })) // end of regulation, heading to OT
    none(late({ clock: '0:00' }))
    none(late({ status: 'delayed' }))
    none(late({ clock: '' })) // clock that does not parse
    expect(closeGameSecs(late({ clock: '45.0' }))).toBe(45)
    // Game already over when the watcher looks: only the final.
    const fin = decide(g, late({ state: 'post', status: 'final', clock: '0:00' }), seen(), NOW)
    expect(fin.out.map((o) => o.pref)).toEqual(['final'])
    expect(fin.state).toMatchObject({ halftimeSent: true, closeSent: true, finalSent: true })
  })

  it('a new score goes first; halftime / close wait one tick (they share the card)', () => {
    // Tying field goal with 1:58 left: score now, close next tick.
    const tie = [...plays, { ...play('c', 4, '1:58', 20, 20, 'Eddy Pineiro 41 Yd Field Goal'), teamId: '29', type: 'FG' }]
    const r1 = decide(g, late({ homeScore: 20, awayScore: 20, scoringPlays: tie }), seen(), NOW)
    expect(r1.out.map((o) => o.payload.body)).toEqual(['Panthers field goal, 41 yards. Tie game. · 4th quarter, 1:58'])
    expect(r1.state.closeSent).toBe(false)
    const r2 = decide(g, late({ homeScore: 20, awayScore: 20, clock: '1:40', scoringPlays: tie }), r1.state, NOW + 20_000)
    expect(r2.out.map((o) => o.payload.body)).toEqual(['Tied with 1:40 left in the 4th.'])

    // Field goal as the half ends: score now, halftime next tick.
    const fg = [...plays, { ...play('c', 2, '0:00', 10, 17, 'Evan McPherson 52 Yd Field Goal'), type: 'FG' }]
    const h1 = decide(g, half({ awayScore: 17, scoringPlays: fg }), seen(), NOW)
    expect(h1.out.map((o) => o.pref)).toEqual(['scores'])
    expect(h1.out[0]!.payload.body).toBe('Bengals field goal! Evan McPherson from 52 yards. · 2nd quarter, 0:00')
    const h2 = decide(g, half({ awayScore: 17, scoringPlays: fg }), h1.state, NOW + 20_000)
    expect(h2.out.map((o) => o.payload.title)).toEqual(['Halftime: Bengals 17, Panthers 10'])
  })

  it('first sight at halftime or in a close finish: that alert instead of the catch-up score card', () => {
    const h = decide(g, half(), null, NOW)
    expect(h.out.map((o) => o.pref)).toEqual(['halftime'])
    expect(h.state).toMatchObject({ kickoffSent: true, halftimeSent: true, scoringIds: ['a', 'b'] })
    const c = decide(g, late(), null, NOW)
    expect(c.out.map((o) => o.pref)).toEqual(['close'])
    // Not close any more: just the catch-up card, and no close alert later for a stale moment.
    const n = decide(g, late({ homeScore: 3 }), null, NOW)
    expect(n.out.map((o) => o.pref)).toEqual(['scores'])
    expect(n.out[0]!.payload.title).toBe('Bengals 20, Panthers 3')
  })

  it('kickoff card mid-game with no score says so instead of "Kickoff!"', () => {
    const r = decide(g, live({ period: 2, clock: '6:30' }), null, NOW)
    expect(r.out[0]!.payload).toMatchObject({ title: 'Bengals 0, Panthers 0', body: 'No score yet · 2nd quarter, 6:30' })
  })

  it('state saved before these alerts existed (no halftimeSent / closeSent) still gets them, and is saved complete', async () => {
    const old = { eventId: g.id, pregameSent: true, kickoffSent: true, scoringIds: ['a', 'b'], finalSent: false, updatedAt: '' } as AlertState
    const r = decide(g, half(), old, NOW)
    expect(r.out.map((o) => o.pref)).toEqual(['halftime'])
    expect(r.state).toMatchObject({ halftimeSent: true, closeSent: false })

    const t = await setup()
    await t.store.setState(old)
    t.setGame({ state: 'in', status: 'in_progress' })
    t.setLive(late())
    await t.tick(NOW)
    expect(t.sent.map((s) => s.payload.kind)).toEqual(['close'])
    const saved = await t.store.getState()
    expect(saved).toMatchObject({ halftimeSent: false, closeSent: true })
  })

  it('subscriptions saved with only the three base prefs get halftime and close; an explicit false opts out', async () => {
    expect(wantsAlert({ pregame: true, scores: true, final: true }, 'halftime')).toBe(true)
    expect(wantsAlert({ pregame: true, scores: true, final: true, close: false }, 'close')).toBe(false)
    expect(wantsAlert(null, 'final')).toBe(false)
    const t = await setup([
      { endpoint: 'https://fcm.googleapis.com/fcm/send/old', prefs: { pregame: true, scores: true, final: true } },
      { endpoint: 'https://fcm.googleapis.com/fcm/send/no-close', prefs: { pregame: true, scores: true, final: true, close: false } as Sub['prefs'] },
    ])
    expect((await t.store.get('https://fcm.googleapis.com/fcm/send/old'))?.prefs).toEqual({ pregame: true, scores: true, halftime: true, close: true, final: true })
    t.setGame({ state: 'in', status: 'in_progress' })
    await t.store.setState(seen())
    t.setLive(late())
    await t.tick(NOW)
    expect(t.sent.map((s) => `${s.endpoint.split('/').pop()} ${s.payload.kind}`)).toEqual(['old close'])
  })
})

describe('alerts for another team (the schedule game’s side is "us")', () => {
  const NOW = KICK + 90 * MIN
  // The same game as the Panthers' schedule lists it: CAR at home.
  const g = game({ state: 'in', status: 'in_progress', isHome: true, opponent: CIN })
  const seen: AlertState = { eventId: g.id, pregameSent: true, kickoffSent: true, scoringIds: ['a'], halftimeSent: false, closeSent: false, finalSent: false, updatedAt: '' }

  it('score, halftime and close-game lines put the Panthers first', () => {
    const half = live({ status: 'halftime', statusDetail: 'Halftime', period: 2, clock: '0:00', homeScore: 10, awayScore: 14, scoringPlays: [play('a', 1, '9:00', 0, 7)] })
    const r = decide(g, half, seen, NOW)
    expect(r.out[0]!.payload).toMatchObject({ kind: 'halftime', title: 'Halftime: Panthers 10, Bengals 14', body: 'Panthers trail by 4 at the break.' })
    const scored = live({ period: 3, clock: '9:00', homeScore: 17, awayScore: 14, scoringPlays: [play('a', 1, '9:00', 0, 7), { ...play('c', 3, '9:00', 17, 14), teamId: '29' }] })
    const s = decide(g, scored, { ...seen, halftimeSent: true }, NOW)
    expect(s.out[0]!.payload.title).toBe('Panthers 17, Bengals 14')
    expect(s.out[0]!.payload.body).toMatch(/^Touchdown Panthers!/)
  })

  it('the tick asks for the team’s schedule and live game', async () => {
    const asked: string[] = []
    const deps: WatcherDeps = {
      season: async () => 2026,
      schedule: async (_e, _s, teamId) => {
        asked.push(`schedule ${teamId}`)
        return []
      },
      live: async (_e, _id, teamId) => {
        asked.push(`live ${teamId}`)
        throw new Error('no live')
      },
    }
    const push = { store: memoryStore(), publicKey: 'k', sender: { send: async () => 'ok' as const } } as PushEnv
    await runAlertsTick({}, push, KICK, deps, null, '29')
    await runAlertsTick({}, push, KICK, deps)
    expect(asked).toEqual(['schedule 29', 'schedule 4'])
  })
})
