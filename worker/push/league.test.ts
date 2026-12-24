// Alerts for every team at once: each team's fans get their own team's wording and nobody else's,
// one game's trouble never touches another's, and real finished games replay correctly for both sides.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Hono } from 'hono'
import type { Game, LiveGame } from '../../src/lib/types'
import { TEAMS } from '../../src/lib/teams'
import { bothSidesFromScoreboard, liveGameFromSummary } from '../adapters/espn'
import { flattenPlays, replayLiveGame } from '../replay'
import { memoryNativeStore } from './native'
import { pushRoutes } from './routes'
import { samplePayloads } from './samples'
import type { PushEnv, PushPayload } from './sender'
import { listWanting, memoryStore, type PrefsCollection } from './store'
import { runAlertsTick, watcherTiming, type WatcherDeps } from './watcher'

const J = (f: string) => JSON.parse(readFileSync(resolve('docs/research/samples', f), 'utf8'))
const ALL = { pregame: true, scores: true, halftime: true, close: true, final: true }
const MIN = 60_000
const url = (name: string) => `https://fcm.googleapis.com/fcm/send/${name}`

/** A real final as a pair of schedule games (one per side) plus its live data after `n` plays. */
function realGame(file: string) {
  const final = liveGameFromSummary(J(file), null, '2026-12-23T00:00:00Z')
  const total = flattenPlays(final).plays.length
  return { id: final.gameId, home: final.home, away: final.away, final, total, at: (n: number) => replayLiveGame(final, n, { speed: 1, paused: false, fetchedAt: '' }) }
}
function sidesOf(r: ReturnType<typeof realGame>, date: string, state: Game['state']): Game[] {
  const base = {
    id: r.id, season: 2026, seasonType: 'reg' as const, week: 15, weekLabel: 'Week 15', date, timeValid: true, state,
    status: state === 'post' ? ('final' as const) : state === 'in' ? ('in_progress' as const) : ('scheduled' as const), statusDetail: '',
    home: r.home, away: r.away, homeScore: null, awayScore: null, venue: null, neutralSite: false,
    broadcasts: [{ network: 'FOX', kind: 'tv' as const }], result: null, overtime: false,
  }
  return [{ ...base, isHome: true, opponent: r.away }, { ...base, isHome: false, opponent: r.home }]
}

async function harness(fans: [name: string, teamId: string | undefined][]) {
  const store = memoryStore()
  for (const [name, team] of fans) await store.upsert({ endpoint: url(name), keys: { p256dh: 'p', auth: 'a' } }, ALL, team)
  const got: Record<string, PushPayload[]> = {}
  const push: PushEnv = {
    store,
    publicKey: 'k',
    sender: {
      async send(s, p) {
        ;(got[s.endpoint.split('/').pop()!] ??= []).push(p)
        return 'ok'
      },
    },
  }
  return { store, push, got }
}

const KC_CIN = realGame('espn-summary-401873119.json')
const TNF = realGame('espn-summary-401873124-final-tnf.json')
const KICK = Date.parse('2026-12-13T18:00:00Z')
const DATE = new Date(KICK).toISOString()

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}))
afterEach(() => void vi.restoreAllMocks())

describe('two real games on at once', () => {
  it('every fan hears about their own game only, from their own side, start to finish', async () => {
    const h = await harness([
      ['home1', KC_CIN.home.id], ['away1', KC_CIN.away.id], ['home2', TNF.home.id], ['away2', TNF.away.id],
      ['old', undefined], // subscribed before teams could be picked
      ['idle', TEAMS.find((t) => ![KC_CIN, TNF].some((g) => g.home.id === t.id || g.away.id === t.id))!.id],
    ])
    let step = -1 // -1 before kickoff, then plays in
    const deps: WatcherDeps = {
      games: async () => [KC_CIN, TNF].flatMap((g) => sidesOf(g, DATE, step < 0 ? 'pre' : step >= g.total ? 'post' : 'in')),
      live: async (_e, id) => {
        const g = id === KC_CIN.id ? KC_CIN : TNF
        return step < 0 ? { ...g.at(0), state: 'pre', status: 'scheduled' } : g.at(step)
      },
    }
    const reads = vi.spyOn(h.store, 'getStates')
    let ticks = 0
    const tick = (now: number) => (ticks++, runAlertsTick({}, h.push, now, deps))
    await tick(KICK - 20 * MIN)
    const last = Math.max(KC_CIN.total, TNF.total)
    for (step = 0; step <= last; step++) await tick(KICK + step * MIN)
    await tick(KICK + (last + 1) * MIN)
    expect(reads).toHaveBeenCalledTimes(ticks) // one state read per tick, however many games

    expect(h.got.idle).toBeUndefined()
    for (const [g, home, away] of [[KC_CIN, 'home1', 'away1'], [TNF, 'home2', 'away2']] as const) {
      const a = h.got[home]!
      const b = h.got[away]!
      // Both sides hear the same moments, about this game only.
      expect(a.map((p) => p.kind)).toEqual(b.map((p) => p.kind))
      expect(new Set([...a, ...b].map((p) => p.tag))).toEqual(new Set([`game-${g.id}`]))
      expect(a.filter((p) => p.kind === 'pregame')).toHaveLength(1)
      expect(a.filter((p) => p.kind === 'final')).toHaveLength(1)
      expect(a.at(-1)!.kind).toBe('final')
      expect(a.filter((p) => p.kind === 'halftime').length).toBeLessThanOrEqual(1)
      // Kickoff plus every scoring play.
      expect(a.filter((p) => p.kind === 'score')).toHaveLength(1 + g.final.scoringPlays.length)
      expect(a[0]!.title).toBe(`${g.home.name} vs ${g.away.name}`)
      expect(b[0]!.title).toBe(`${g.away.name} at ${g.home.name}`)
      const [hs, as] = [g.final.homeScore, g.final.awayScore]
      expect(a.at(-1)!.title).toBe(hs > as ? `${g.home.name} win! ${hs}-${as}` : `${g.home.name} lose ${hs}-${as}`)
      expect(b.at(-1)!.title).toBe(as > hs ? `${g.away.name} win! ${as}-${hs}` : `${g.away.name} lose ${as}-${hs}`)
      // Each score line starts with the fan's own team.
      for (const p of a.filter((x) => x.kind === 'score').slice(1)) expect(p.title.startsWith(g.home.name)).toBe(true)
      for (const p of b.filter((x) => x.kind === 'score').slice(1)) expect(p.title.startsWith(g.away.name)).toBe(true)
    }
    // A device saved without a team is a Bengals fan and gets exactly what one gets.
    expect(h.got.old).toEqual(h.got[KC_CIN.home.id === '4' ? 'home1' : 'away1'])
  })
})

describe('one game’s trouble', () => {
  const live = (g: typeof TNF): LiveGame => g.at(1)
  const inPlay = async () => [...sidesOf(KC_CIN, DATE, 'in'), ...sidesOf(TNF, DATE, 'in')]

  it('a failed or slow lookup holds back that game only, and it is tried again', async () => {
    const h = await harness([['cin', '4'], ['tnf', TNF.home.id]])
    let mode: 'fail' | 'hang' | 'ok' = 'fail'
    const deps: WatcherDeps = {
      games: inPlay,
      live: async (_e, id) => {
        if (id === TNF.id) return live(TNF)
        if (mode === 'fail') throw new Error('upstream 500')
        if (mode === 'hang') return new Promise(() => {})
        return live(KC_CIN)
      },
    }
    const before = watcherTiming.liveTimeoutMs
    watcherTiming.liveTimeoutMs = 20
    try {
      const r = await runAlertsTick({}, h.push, KICK + MIN, deps)
      expect(r.active).toBe(true)
      expect([h.got.tnf?.length, h.got.cin?.length]).toEqual([1, undefined])
      mode = 'hang'
      await runAlertsTick({}, h.push, KICK + 2 * MIN, deps)
      expect([h.got.tnf?.length, h.got.cin?.length]).toEqual([1, undefined])
      mode = 'ok'
      await runAlertsTick({}, h.push, KICK + 3 * MIN, deps)
      expect([h.got.tnf?.length, h.got.cin?.length]).toEqual([1, 1])
    } finally {
      watcherTiming.liveTimeoutMs = before
    }
  })

  it('a storage failure for one team does not stop the other teams', async () => {
    const h = await harness([['cin', '4'], ['tnf', TNF.home.id]])
    const list = h.store.listFor.bind(h.store)
    h.store.listFor = async (kind, team) => {
      if (team === '4') throw new Error('firestore down')
      return list(kind, team)
    }
    await expect(runAlertsTick({}, h.push, KICK + MIN, { games: inPlay, live: async (_e, id) => live(id === TNF.id ? TNF : KC_CIN) })).rejects.toThrow('firestore down')
    expect(h.got.tnf).toHaveLength(1)
  })
})

describe('switching teams', () => {
  it('moves a device to the new team: the old team’s alerts stop', async () => {
    const h = await harness([['me', '4']])
    await h.store.upsert({ endpoint: url('me'), keys: { p256dh: 'p', auth: 'a' } }, ALL, TNF.home.id)
    await runAlertsTick({}, h.push, KICK - 20 * MIN, { games: async () => [...sidesOf(KC_CIN, DATE, 'pre'), ...sidesOf(TNF, DATE, 'pre')], live: async () => { throw new Error('unused') } })
    expect(h.got.me!.map((p) => p.title)).toEqual([`${TNF.home.name} vs ${TNF.away.name}`])
    expect(h.store.size()).toBe(1)
  })

  it('the subscribe routes save the team, default to the Bengals, and refuse an unknown one', async () => {
    const store = memoryStore()
    const nstore = memoryNativeStore()
    const app = new Hono().route('/api/push', pushRoutes)
    const env = { PUSH: { store, publicKey: 'k', sender: { send: async () => 'ok' } }, NATIVE_PUSH: { store: nstore, sender: { send: async () => 'ok' } } }
    const subscription = { endpoint: url('route-test-device'), keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }
    const token = 'token-for-the-route-test'
    const post = async (path: string, body: object) =>
      (await app.request(`/api/push/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.99' }, body: JSON.stringify({ prefs: ALL, ...body }) }, env)).status
    for (const [teamId, saved] of [[undefined, '4'], ['3', '3'], ['23', '23']] as const) {
      expect(await post('subscribe', { subscription, teamId })).toBe(200)
      expect((await store.get(subscription.endpoint))?.teamId).toBe(saved)
      expect(await post('native/subscribe', { token, teamId })).toBe(200)
      expect((await nstore.get(token))?.teamId).toBe(saved)
    }
    for (const teamId of ['99', '', 3, null]) {
      expect(await post('subscribe', { subscription, teamId })).toBe(400)
      expect(await post('native/subscribe', { token, teamId })).toBe(400)
    }
    expect((await store.get(subscription.endpoint))?.teamId).toBe('23') // a refused request changes nothing
  })
})

describe('finding a team’s fans in Firestore', () => {
  it('asks for that team; for the Bengals also finds devices saved without a team', async () => {
    const docs = [{ id: 'old', prefs: ALL }, { id: 'cin', teamId: '4', prefs: ALL }, { id: 'chi', teamId: '3', prefs: ALL }, { id: 'chi-quiet', teamId: '3', prefs: { ...ALL, scores: false } }]
    const calls: string[] = []
    const col: PrefsCollection = {
      where: (field, _op, value) => ({
        get: async () => {
          calls.push(`${field}=${value}`)
          return { docs: docs.filter((d) => (field === 'teamId' ? (d as { teamId?: string }).teamId === value : (d.prefs as Record<string, boolean>)[field.slice(6)] === value)).map((d) => ({ data: () => d })) }
        },
      }),
      get: async () => ({ docs: docs.map((d) => ({ data: () => d })) }),
    }
    const ids = async (kind: 'scores' | 'close', team: string) => (await listWanting<(typeof docs)[number]>(col, kind, team)).map((d) => d.id)
    expect(await ids('scores', '3')).toEqual(['chi'])
    expect(await ids('close', '3')).toEqual(['chi', 'chi-quiet'])
    expect(await ids('scores', '4')).toEqual(['old', 'cin'])
    expect(await ids('close', '4')).toEqual(['old', 'cin'])
    expect(await ids('scores', '23')).toEqual([])
    expect(calls).toEqual(['teamId=3', 'teamId=3', 'prefs.scores=true', 'teamId=23'])
  })
})

describe('the league scoreboard', () => {
  it('lists every real game from both sides, with its network', () => {
    const games = bothSidesFromScoreboard(J('espn-siteweb-scoreboard-2026-12-19.json'))
    expect(games).toHaveLength(32)
    expect(new Set(games.map((g) => (g.isHome ? g.home.id : g.away.id))).size).toBe(32)
    for (const g of games) {
      expect(g.opponent).toEqual(g.isHome ? g.away : g.home)
      expect(g.broadcasts.length).toBeGreaterThan(0)
    }
  })
  it('skips games between squads that are not NFL teams (Pro Bowl)', () => {
    const team = (id: string, homeAway: string) => ({ homeAway, team: { id, name: 'AFC', abbreviation: 'AFC' } })
    expect(bothSidesFromScoreboard({ events: [{ id: '1', date: '2027-02-07T20:00Z', competitions: [{ competitors: [team('31', 'home'), team('32', 'away')] }] }] })).toEqual([])
  })
})

it('sample alerts name the followed team and never a made-up play', () => {
  const [pre, score, fin] = samplePayloads(null, '23')
  expect([pre!.title, score!.title, fin!.title]).toEqual(['Steelers vs Ravens', 'Steelers 14, Ravens 10', 'Steelers win! 27-20'])
  expect(score!.body).toBe('Sample alert · Touchdown Steelers! Steelers take the lead! · 2nd quarter, 4:12')
})
