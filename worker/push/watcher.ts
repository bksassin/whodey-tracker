// Game-alert watcher: one tick decides what (if anything) to push for the followed team's current
// game (`teamId`, default the Bengals; "us" in the alerts is the team the schedule game belongs to).
// Called every minute by the Firebase scheduled function `gameAlerts` (3 ticks a minute while a
// game is live). State per game lives in the store so each alert goes out at most once; it is
// written BEFORE sending (at-most-once beats duplicate spam if a send or the function dies).
// Each alert goes to both channels: Web Push subscriptions (env PUSH) and, when the host injects
// it, the Android app's FCM tokens (env NATIVE_PUSH). The alert state lives in the web store.
// Alerts: pregame, kickoff, each score, halftime, close game (last 2:00 of the 4th/OT within one
// score), final. Wording (plain English, for fans who don't follow every detail) is in ./text.ts.
import { DEFAULT_TEAM_ID } from '../../src/lib/teams'
import type { Game, LiveGame } from '../../src/lib/types'
import type { UpstreamEnv } from '../upstream/http'
import { getLive, getSchedule, getSeason, mapLimit } from '../services'
import type { PushEnv, PushKind, PushPayload, SendOpts } from './sender'
import type { AlertState } from './store'
import type { NativePushEnv } from './native'
import { closeBody, describeScoringPlay, finalTitle, halftimeBody, leadNote, parseClock, scoreBody, scoreLine, whenText, type Score } from './text'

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
  schedule: (env: UpstreamEnv, season: number, teamId: string) => Promise<Game[]>
  live: (env: UpstreamEnv, eventId: string, teamId: string) => Promise<LiveGame>
}

function seasonGuess(now: number): number {
  const d = new Date(now)
  return d.getUTCMonth() < 7 ? d.getUTCFullYear() - 1 : d.getUTCFullYear()
}

export const defaultDeps: WatcherDeps = {
  season: (env) => getSeason(env).then((r) => r.value.data.year),
  schedule: (env, season, teamId) => getSchedule(env, season, teamId).then((r) => r.value.data.games),
  // Live TTL is 15 s while in progress, so 20-s ticks always see a fresh summary.
  live: (env, id, teamId) => getLive(env, id, teamId).then((r) => r.value.data),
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

function network(g: Game): string | null {
  const b = g.broadcasts.find((x) => x.kind === 'tv') ?? g.broadcasts.find((x) => x.kind === 'streaming') ?? g.broadcasts[0]
  return b?.network || null
}

/** The team a schedule game belongs to (schedule games are from that team's side). */
const teamOf = (g: Pick<Game, 'isHome' | 'home' | 'away'>): string => (g.isHome ? g.home.id : g.away.id)

/** The followed team ("us") and the opponent from the live game, with their scores. */
function sides(live: LiveGame, teamId: string): { us: LiveGame['home']; them: LiveGame['home']; score: Score } {
  const teamHome = live.home.id === teamId
  return teamHome
    ? { us: live.home, them: live.away, score: { us: live.homeScore, them: live.awayScore } }
    : { us: live.away, them: live.home, score: { us: live.awayScore, them: live.homeScore } }
}

/** "Bengals 14, Panthers 10": the followed team first, current score. */
function liveScoreLine(live: LiveGame, teamId: string): string {
  const { us, them, score } = sides(live, teamId)
  return scoreLine(us.name, score.us, them.name, score.them)
}

const gameTag = (id: string) => `game-${id}`
const gameUrl = (id: string) => `/game/${id}`
/** Push-service collapse key: a newer undelivered game alert replaces an older one. */
const gameTopic = (id: string) => `g${id}`.slice(0, 32)
const vsAt = (g: Game) => (g.isHome ? 'vs' : 'at')
const LIVE_OPTS = (g: Game): SendOpts => ({ ttl: 600, urgency: 'high', topic: gameTopic(g.id) })

export function pregameAlert(g: Game): Outgoing {
  const net = network(g)
  return {
    pref: 'pregame',
    payload: {
      kind: 'pregame',
      title: `Bengals ${vsAt(g)} ${g.opponent.name}`,
      body: `Kickoff in 30 minutes${net ? ` · ${net}` : ''}`,
      tag: gameTag(g.id),
      url: gameUrl(g.id),
      renotify: false,
    },
    opts: { ttl: 30 * 60, urgency: 'normal', topic: gameTopic(g.id) },
  }
}

/**
 * First live sighting with nobody on the board. In the 1st quarter it's the kickoff card; later
 * (the watcher started mid-game) it says so plainly instead of claiming a kickoff.
 */
export function kickoffAlert(g: Game, live: LiveGame): Outgoing {
  const early = (live.period || 1) <= 1
  const when = whenText(live.period, live.clock)
  const title = early ? `Bengals ${vsAt(g)} ${g.opponent.name} is underway` : liveScoreLine(live, teamOf(g))
  const body = early ? 'Kickoff! Follow along in the app.' : `No score yet${when ? ` · ${when}` : ''}`
  return {
    pref: 'scores',
    payload: { kind: 'score', title, body, tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: LIVE_OPTS(g),
  }
}

type Play = LiveGame['scoringPlays'][number]

/** The score before `play` (the previous scoring play's score, 0-0 for the first). */
function scoreBefore(live: LiveGame, play: Play, teamId: string): Score {
  const i = live.scoringPlays.findIndex((p) => p.id === play.id)
  const prev = i > 0 ? live.scoringPlays[i - 1] : null
  const teamHome = live.home.id === teamId
  const h = prev?.homeScore ?? 0
  const a = prev?.awayScore ?? 0
  return teamHome ? { us: h, them: a } : { us: a, them: h }
}

/** The score right after `play` (its own score; the live score if ESPN left it at 0-0). */
function scoreAfter(live: LiveGame, play: Play, teamId: string): Score {
  if (!play.homeScore && !play.awayScore) return sides(live, teamId).score
  return live.home.id === teamId ? { us: play.homeScore, them: play.awayScore } : { us: play.awayScore, them: play.homeScore }
}

/**
 * "Bengals 14, Panthers 10" / "Touchdown Bengals! Joe Burrow to Ja'Marr Chase, 22 yards. Bengals
 * take the lead! · 2nd quarter, 4:12". `before` is the score before this alert's news (defaults
 * to the score before `play`), so a lead change hidden in a batch of plays is still told.
 */
export function scoreAlert(g: Game, live: LiveGame, play: Play, before: Score = scoreBefore(live, play, teamOf(g))): Outgoing {
  const teamId = teamOf(g)
  const { us, them } = sides(live, teamId)
  const team = play.teamId === us.id ? us.name : play.teamId === them.id ? them.name : null
  const what = describeScoringPlay(play, team, play.teamId === teamId)
  const lead = leadNote(before, scoreAfter(live, play, teamId), us.name, them.name)
  return {
    pref: 'scores',
    payload: { kind: 'score', title: liveScoreLine(live, teamId), body: scoreBody(what, lead, whenText(play.period, play.clock)), tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: LIVE_OPTS(g),
  }
}

/** "Halftime: Bengals 14, Panthers 10" / "Bengals lead by 4 at the break." */
export function halftimeAlert(g: Game, live: LiveGame): Outgoing {
  const { us, score } = sides(live, teamOf(g))
  return {
    pref: 'halftime',
    payload: { kind: 'halftime', title: `Halftime: ${liveScoreLine(live, teamOf(g))}`, body: halftimeBody(us.name, score), tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: { ttl: 15 * 60, urgency: 'high', topic: gameTopic(g.id) },
  }
}

/** "Close game! Bengals 20, Panthers 17" / "Bengals up 3 with 1:58 left in the 4th." */
export function closeAlert(g: Game, live: LiveGame, secsLeft: number): Outgoing {
  const { us, score } = sides(live, teamOf(g))
  return {
    pref: 'close',
    payload: { kind: 'close', title: `Close game! ${liveScoreLine(live, teamOf(g))}`, body: closeBody(us.name, score, secsLeft, live.period), tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: { ttl: 5 * 60, urgency: 'high', topic: gameTopic(g.id) },
  }
}

/** "Bengals win! 27-20" / "Bengals lose 20-27" / "Tie 20-20", "vs Panthers · Tap for the game story". */
export function finalAlert(g: Game, live: LiveGame | null): Outgoing {
  const teamHome = (live?.home.id ?? g.home.id) === teamOf(g)
  const hs = live?.homeScore ?? g.homeScore ?? 0
  const as = live?.awayScore ?? g.awayScore ?? 0
  const score = teamHome ? { us: hs, them: as } : { us: as, them: hs }
  return {
    pref: 'final',
    payload: { kind: 'final', title: finalTitle('Bengals', score), body: `${vsAt(g)} ${g.opponent.name} · Tap for the game story`, tag: gameTag(g.id), url: gameUrl(g.id), renotify: true },
    opts: { ttl: 6 * 3600, urgency: 'normal', topic: gameTopic(g.id) },
  }
}

/** True while ESPN says it's halftime (status, its detail text, or the 2nd quarter ended at 0:00). */
export function isHalftime(live: LiveGame): boolean {
  if (live.state !== 'in') return false
  if (live.status === 'halftime' || /^\s*half\s*time\s*$/i.test(live.statusDetail)) return true
  return live.period === 2 && live.status === 'end_period' && parseClock(live.clock) === 0
}

/** Close game: 2:00 or less left in the 4th quarter or overtime. */
export const CLOSE_SECONDS = 120
/** Close game: within one score (a touchdown and a 2-point conversion). */
export const CLOSE_MARGIN = 8

/**
 * Seconds left when the game is close right now, else null. Only while the clock is really
 * running in the 4th or overtime (not at an end-of-period 0:00, a delay, or a clock that won't
 * parse), so a watcher that starts late never sends a stale one.
 */
export function closeGameSecs(live: LiveGame): number | null {
  if (live.state !== 'in' || live.status !== 'in_progress' || live.period < 4) return null
  const secs = parseClock(live.clock)
  if (secs === null || secs <= 0 || secs > CLOSE_SECONDS) return null
  return Math.abs(live.homeScore - live.awayScore) <= CLOSE_MARGIN ? secs : null
}

function freshState(eventId: string): AlertState {
  return { eventId, pregameSent: false, kickoffSent: false, scoringIds: [], halftimeSent: false, closeSent: false, finalSent: false, updatedAt: '' }
}

/** A stored state as a full one: docs written before halftime/close existed lack those flags (= not sent). */
export function normalizeState(s: AlertState): AlertState {
  return {
    ...s,
    scoringIds: Array.isArray(s.scoringIds) ? [...s.scoringIds] : [],
    halftimeSent: s.halftimeSent === true,
    closeSent: s.closeSent === true,
  }
}

/**
 * Pure decision: given the game, live data (null before kickoff or when ESPN failed) and the stored
 * state, the next state and the alerts to send.
 */
export function decide(g: Game, live: LiveGame | null, prev: AlertState | null, now: number): { state: AlertState; out: Outgoing[] } {
  const firstSight = !prev || prev.eventId !== g.id
  const st: AlertState = firstSight ? freshState(g.id) : normalizeState(prev)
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
    let scoreOut: Outgoing | null = null
    const catchUp = !st.kickoffSent
    if (catchUp) {
      // First live sighting (real kickoff, or the watcher started mid-game): one current-score
      // card, never a backlog of every score so far.
      st.kickoffSent = true
      const newest = live.scoringPlays[live.scoringPlays.length - 1]
      scoreOut = newest ? scoreAlert(g, live, newest) : kickoffAlert(g, live)
    } else if (fresh.length) {
      // Several new plays in one tick: tell the newest, with the lead change since before the batch.
      const first = fresh[0]!
      scoreOut = scoreAlert(g, live, fresh[fresh.length - 1]!, scoreBefore(live, first, teamOf(g)))
    }
    st.scoringIds = [...new Set([...st.scoringIds, ...ids])]

    // Halftime and close game: at most once each, only while true right now. A new score this tick
    // goes first and these wait a tick (all game alerts share one card, so sending both at once
    // would hide the score); on a catch-up sighting they replace the current-score card instead.
    let moment: Outgoing | null = null
    if (!st.halftimeSent && isHalftime(live)) {
      if (!scoreOut || catchUp) {
        st.halftimeSent = true
        moment = halftimeAlert(g, live)
      }
    } else if (!st.closeSent) {
      const secs = closeGameSecs(live)
      if (secs !== null && (!scoreOut || catchUp)) {
        st.closeSent = true
        moment = closeAlert(g, live, secs)
      }
    }
    if (moment) {
      if (catchUp) scoreOut = null
      out.push(...(scoreOut ? [scoreOut] : []), moment)
    } else if (scoreOut) out.push(scoreOut)
  } else if (phase === 'post') {
    if (!st.finalSent) {
      st.finalSent = true
      st.pregameSent = true
      st.kickoffSent = true
      st.halftimeSent = true
      st.closeSent = true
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
    !!a.halftimeSent === !!b.halftimeSent &&
    !!a.closeSent === !!b.closeSent &&
    a.finalSent === b.finalSent &&
    Array.isArray(a.scoringIds) &&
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
  teamId: string = DEFAULT_TEAM_ID,
): Promise<TickResult> {
  const season = await deps.season(env).catch(() => seasonGuess(now))
  let games: Game[]
  try {
    games = await deps.schedule(env, season, teamId)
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
    live = await deps.live(env, g.id, teamId).catch((e) => {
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
