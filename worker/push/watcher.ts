// Game-alert watcher: one tick decides what (if anything) to push for the current Bengals game.
// Called every minute by the Firebase scheduled function `gameAlerts` (3 ticks a minute while a
// game is live). State per game lives in the store so each alert goes out at most once; it is
// written BEFORE sending (at-most-once beats duplicate spam if a send or the function dies).
// Each alert goes to both channels: Web Push subscriptions (env PUSH) and, when the host injects
// it, the Android app's FCM tokens (env NATIVE_PUSH). The alert state lives in the web store.
import { BENGALS_ID } from '../../src/lib/teams'
import type { Game, LiveGame } from '../../src/lib/types'
import type { UpstreamEnv } from '../upstream/http'
import { getLive, getSchedule, getSeason, mapLimit } from '../services'
import type { PushEnv, PushKind, PushPayload, SendOpts } from './sender'
import type { AlertState } from './store'
import type { NativePushEnv } from './native'

const MIN = 60_000
const HOUR = 60 * MIN
/** Pick up a game this long before kickoff. */
export const PREGAME_LOOKAHEAD_MS = 35 * MIN
/** The pregame alert goes out when kickoff is at most this far away (and still ahead). */
export const PREGAME_ALERT_MS = 30 * MIN
/** Start asking ESPN for the live state this long before kickoff (the schedule lags by up to 15 min). */
const LIVE_CHECK_BEFORE_MS = 5 * MIN
/** A finished game is still eligible for its final alert this long after kickoff (~6 h after it ends). */
export const FINAL_WINDOW_MS = 10 * HOUR
const SEND_CONCURRENCY = 10
const SKIP_STATUSES = new Set(['postponed', 'canceled', 'suspended'])

export interface WatcherDeps {
  season: (env: UpstreamEnv) => Promise<number>
  schedule: (env: UpstreamEnv, season: number) => Promise<Game[]>
  live: (env: UpstreamEnv, eventId: string) => Promise<LiveGame>
}

function seasonGuess(now: number): number {
  const d = new Date(now)
  return d.getUTCMonth() < 7 ? d.getUTCFullYear() - 1 : d.getUTCFullYear()
}

export const defaultDeps: WatcherDeps = {
  season: (env) => getSeason(env).then((r) => r.value.data.year),
  schedule: (env, season) => getSchedule(env, season).then((r) => r.value.data.games),
  // Live TTL is 15 s while in progress, so 20-s ticks always see a fresh summary.
  live: (env, id) => getLive(env, id).then((r) => r.value.data),
}

export interface Outgoing {
  pref: PushKind
  payload: PushPayload
  opts: SendOpts
}

export interface TickResult {
  /** Event id the watcher is following, or null when there is nothing to do. */
  eventId: string | null
  /** True while the game is in progress or kickoff is minutes away: run more ticks this minute. */
  active: boolean
  /**
   * One entry per alert sent. ok/gone/error count both channels together; `native` (present only
   * when a native channel was given) is the Android app's share of those counts.
   */
  sent: { kind: PushPayload['kind']; ok: number; gone: number; error: number; native?: Tally }[]
}

export interface Tally {
  ok: number
  gone: number
  error: number
}

const IDLE: TickResult = { eventId: null, active: false, sent: [] }

/** The Bengals game worth watching right now, if any. */
export function relevantGame(games: Game[], state: AlertState | null, now: number): Game | null {
  let best: { g: Game; rank: number } | null = null
  for (const g of games) {
    if (SKIP_STATUSES.has(g.status)) continue
    const k = Date.parse(g.date)
    if (!Number.isFinite(k)) continue
    let rank = 0
    if (g.state === 'in') rank = 3
    // 'pre' past kickoff: the cached schedule can lag the real state, so keep checking for a while.
    else if (g.state === 'pre' && g.timeValid && k - now <= PREGAME_LOOKAHEAD_MS && now - k <= FINAL_WINDOW_MS) rank = 2
    else if (g.state === 'post' && now - k >= 0 && now - k <= FINAL_WINDOW_MS && !(state?.eventId === g.id && state.finalSent)) rank = 1
    if (rank && (!best || rank > best.rank)) best = { g, rank }
  }
  return best?.g ?? null
}

function periodLabel(period: number): string {
  return period <= 4 ? `Q${Math.max(1, period)}` : period === 5 ? 'OT' : `${period - 4}OT`
}

function trimText(s: string, max = 110): string {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`
}

function network(g: Game): string | null {
  const b = g.broadcasts.find((x) => x.kind === 'tv') ?? g.broadcasts.find((x) => x.kind === 'streaming') ?? g.broadcasts[0]
  return b?.network || null
}

/** "CIN 17, CAR 10": Bengals first. */
function scoreTitle(live: LiveGame): string {
  const bengalsHome = live.home.id === BENGALS_ID
  const [us, them] = bengalsHome ? [live.home, live.away] : [live.away, live.home]
  const [a, b] = bengalsHome ? [live.homeScore, live.awayScore] : [live.awayScore, live.homeScore]
  return `${us.abbr} ${a}, ${them.abbr} ${b}`
}

const gameTag = (id: string) => `game-${id}`
const gameUrl = (id: string) => `/game/${id}`
/** Push-service collapse key: a newer undelivered game alert replaces an older one. */
const gameTopic = (id: string) => `g${id}`.slice(0, 32)

export function pregameAlert(g: Game): Outgoing {
  const net = network(g)
  return {
    pref: 'pregame',
    payload: {
      kind: 'pregame',
      title: `Bengals ${g.isHome ? 'vs' : 'at'} ${g.opponent.name}`,
      body: `Kickoff in 30 minutes${net ? ` · ${net}` : ''}`,
      tag: gameTag(g.id),
      url: gameUrl(g.id),
      renotify: false,
    },
    opts: { ttl: 30 * 60, urgency: 'normal', topic: gameTopic(g.id) },
  }
}

export function kickoffAlert(g: Game, live: LiveGame): Outgoing {
  return {
    pref: 'scores',
    payload: { kind: 'score', title: scoreTitle(live), body: `Kickoff · ${periodLabel(live.period || 1)}`, tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: { ttl: 600, urgency: 'high', topic: gameTopic(g.id) },
  }
}

export function scoreAlert(g: Game, live: LiveGame, play: LiveGame['scoringPlays'][number]): Outgoing {
  const when = `${periodLabel(play.period)}${play.clock ? ` ${play.clock}` : ''}`
  const text = trimText(play.text)
  return {
    pref: 'scores',
    payload: { kind: 'score', title: scoreTitle(live), body: text ? `${when} · ${text}` : when, tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: { ttl: 600, urgency: 'high', topic: gameTopic(g.id) },
  }
}

export function finalAlert(g: Game, live: LiveGame | null): Outgoing {
  const bengalsHome = (live?.home.id ?? g.home.id) === BENGALS_ID
  const hs = live?.homeScore ?? g.homeScore ?? 0
  const as = live?.awayScore ?? g.awayScore ?? 0
  const [us, them] = bengalsHome ? [hs, as] : [as, hs]
  const title = us > them ? `Final: Bengals win ${us}-${them}` : us < them ? `Final: Bengals lose ${us}-${them}` : `Final: tie ${us}-${them}`
  return {
    pref: 'final',
    payload: { kind: 'final', title, body: `${g.isHome ? 'vs' : 'at'} ${g.opponent.name} · Tap for the recap`, tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: { ttl: 6 * 3600, urgency: 'normal', topic: gameTopic(g.id) },
  }
}

function freshState(eventId: string): AlertState {
  return { eventId, pregameSent: false, kickoffSent: false, scoringIds: [], finalSent: false, updatedAt: '' }
}

/**
 * Pure decision: given the game, live data (null before kickoff or when ESPN failed) and the stored
 * state, the next state and the alerts to send.
 */
export function decide(g: Game, live: LiveGame | null, prev: AlertState | null, now: number): { state: AlertState; out: Outgoing[] } {
  const firstSight = !prev || prev.eventId !== g.id
  const st: AlertState = firstSight ? freshState(g.id) : { ...prev, scoringIds: [...prev.scoringIds] }
  const out: Outgoing[] = []
  const k = Date.parse(g.date)
  const phase = live?.state ?? g.state

  if (phase === 'pre') {
    if (!st.pregameSent && g.timeValid && k - now > 0 && k - now <= PREGAME_ALERT_MS) {
      st.pregameSent = true
      out.push(pregameAlert(g))
    }
  } else if (phase === 'in' && live) {
    st.pregameSent = true
    const ids = live.scoringPlays.map((p) => p.id)
    const seen = new Set(st.scoringIds)
    const fresh = live.scoringPlays.filter((p) => !seen.has(p.id))
    if (!st.kickoffSent) {
      // First live sighting (real kickoff, or the watcher started mid-game): one current-score
      // card, never a backlog of every score so far.
      st.kickoffSent = true
      const newest = live.scoringPlays[live.scoringPlays.length - 1]
      out.push(newest ? scoreAlert(g, live, newest) : kickoffAlert(g, live))
    } else if (fresh.length) {
      out.push(scoreAlert(g, live, fresh[fresh.length - 1]!))
    }
    st.scoringIds = [...new Set([...st.scoringIds, ...ids])]
  } else if (phase === 'post') {
    if (!st.finalSent) {
      st.finalSent = true
      st.pregameSent = true
      st.kickoffSent = true
      if (live) st.scoringIds = [...new Set([...st.scoringIds, ...live.scoringPlays.map((p) => p.id)])]
      const status = live?.status ?? g.status
      if (!SKIP_STATUSES.has(status)) out.push(finalAlert(g, live))
    }
  }
  return { state: st, out }
}

function sameState(a: AlertState | null, b: AlertState): boolean {
  return (
    !!a &&
    a.eventId === b.eventId &&
    a.pregameSent === b.pregameSent &&
    a.kickoffSent === b.kickoffSent &&
    a.finalSent === b.finalSent &&
    a.scoringIds.length === b.scoringIds.length &&
    a.scoringIds.every((id, i) => id === b.scoringIds[i])
  )
}

/** Send one alert to every subscription that wants it; delete subscriptions the push service says are gone. */
export async function fanOut(push: PushEnv, o: Outgoing): Promise<TickResult['sent'][number]> {
  const subs = await push.store.listFor(o.pref)
  const tally = { kind: o.payload.kind, ok: 0, gone: 0, error: 0 }
  await mapLimit(subs, SEND_CONCURRENCY, async (s) => {
    const r = await push.sender.send(s, o.payload, o.opts).catch(() => 'error' as const)
    tally[r]++
    if (r === 'gone') await push.store.remove(s.endpoint).catch((e) => console.warn('[push] remove failed', e))
  })
  return tally
}

/** Send one alert to every Android app token that wants it; delete tokens FCM says are gone. */
export async function fanOutNative(native: NativePushEnv, o: Outgoing): Promise<Tally> {
  const tokens = await native.store.listFor(o.pref)
  const tally: Tally = { ok: 0, gone: 0, error: 0 }
  await mapLimit(tokens, SEND_CONCURRENCY, async (t) => {
    const r = await native.sender.send(t.token, o.payload, o.opts).catch(() => 'error' as const)
    tally[r]++
    if (r === 'gone') await native.store.remove(t.token).catch((e) => console.warn('[push] native remove failed', e))
  })
  return tally
}

/**
 * Both channels at once (each with its own concurrency limit). A native failure (say Firestore
 * listing fails) is logged and never stops the web send; a web failure still throws as before,
 * after the native send has finished.
 */
export async function fanOutAll(push: PushEnv, native: NativePushEnv | null, o: Outgoing): Promise<TickResult['sent'][number]> {
  const nativeRun = native
    ? fanOutNative(native, o).catch((e) => {
        console.warn('[alerts] native fan-out failed', e instanceof Error ? e.message : e)
        return null
      })
    : Promise.resolve(null)
  const [web, nat] = await Promise.allSettled([fanOut(push, o), nativeRun])
  const n = nat.status === 'fulfilled' ? nat.value : null
  if (web.status === 'rejected') throw web.reason
  if (!native) return web.value
  const t: Tally = n ?? { ok: 0, gone: 0, error: 0 }
  return { kind: web.value.kind, ok: web.value.ok + t.ok, gone: web.value.gone + t.gone, error: web.value.error + t.error, native: t }
}

/** One watcher pass. Never throws for upstream trouble (logs and returns idle). */
export async function runAlertsTick(
  env: UpstreamEnv,
  push: PushEnv,
  now = Date.now(),
  deps: WatcherDeps = defaultDeps,
  native: NativePushEnv | null = null,
): Promise<TickResult> {
  const season = await deps.season(env).catch(() => seasonGuess(now))
  let games: Game[]
  try {
    games = await deps.schedule(env, season)
  } catch (e) {
    console.warn('[alerts] schedule unavailable', e instanceof Error ? e.message : e)
    return IDLE
  }
  // Cheap check first: no store read (Firestore) on the ~99% of minutes with no game nearby.
  if (!relevantGame(games, null, now)) return IDLE
  const prev = await push.store.getState()
  const g = relevantGame(games, prev, now)
  if (!g) return IDLE

  const k = Date.parse(g.date)
  let live: LiveGame | null = null
  if (g.state !== 'pre' || now >= k - LIVE_CHECK_BEFORE_MS) {
    live = await deps.live(env, g.id).catch((e) => {
      console.warn('[alerts] live unavailable', e instanceof Error ? e.message : e)
      return null
    })
    // Without live data only the schedule-based pregame alert can be decided safely.
    if (!live && g.state !== 'pre') return { eventId: g.id, active: g.state === 'in', sent: [] }
  }

  const { state, out } = decide(g, live, prev, now)
  if (!sameState(prev, state)) await push.store.setState({ ...state, updatedAt: new Date(now).toISOString() })

  const sent: TickResult['sent'] = []
  for (const o of out) sent.push(await fanOutAll(push, native, o))
  const phase = live?.state ?? g.state
  const active = phase === 'in' || (phase === 'pre' && k - now <= LIVE_CHECK_BEFORE_MS)
  return { eventId: g.id, active, sent }
}
