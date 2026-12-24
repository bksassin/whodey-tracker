// "Send a test": three sample alerts in the exact formats a real game uses (kickoff reminder, a
// score update, the final), so a fan sees what game day looks like. They use the followed team's next
// opponent when the schedule is at hand, and each says it's a sample so nobody mistakes it for a
// real score (at the start of the body, so a cut-off body still shows it). Each sample has its own tag so all three stay visible (in a real game the score and
// final cards replace each other in one notification).
import { DEFAULT_TEAM_ID, teamById } from '../../src/lib/teams'
import type { Game } from '../../src/lib/types'
import type { UpstreamEnv } from '../upstream/http'
import { getSchedule, getSeason } from '../services'
import type { PushPayload, SendOpts, SendResult } from './sender'
import { describeScoringPlay, finalTitle, leadNote, scoreBody, scoreLine, whenText } from './text'

export const SAMPLE_OPTS: SendOpts = { ttl: 120, urgency: 'normal' }

/** Seconds-scale gap between the three samples, so they arrive one after another. Tests set 0. */
export const sampleTiming = { gapMs: 3_000 }

/** How the routes find the game to base samples on. Tests replace `find`. */
export const sampleDeps = {
  find: async (env: UpstreamEnv, teamId: string = DEFAULT_TEAM_ID, now = Date.now()): Promise<Game | null> => {
    const season = (await getSeason(env)).value.data.year
    const games = (await getSchedule(env, season, teamId)).value.data.games
    const upcoming = games.filter((g) => g.state !== 'post' && Date.parse(g.date) >= now - 6 * 3600_000)
    return upcoming[0] ?? games[games.length - 1] ?? null
  },
}

/** The next game, or null if the schedule isn't available within 3 s (samples then use a stand-in). */
export async function sampleGame(env: UpstreamEnv, teamId: string = DEFAULT_TEAM_ID): Promise<Game | null> {
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 3_000))
  return Promise.race([sampleDeps.find(env, teamId).catch(() => null), timeout])
}

function networkOf(g: Game | null): string | null {
  if (!g) return 'FOX'
  const b = g.broadcasts.find((x) => x.kind === 'tv') ?? g.broadcasts.find((x) => x.kind === 'streaming') ?? g.broadcasts[0]
  return b?.network || null
}

/** Pure: the three sample payloads. */
export function samplePayloads(g: Game | null, teamId: string = DEFAULT_TEAM_ID): PushPayload[] {
  const us = teamById(teamId)?.name ?? 'Your team'
  const opp = g ? g.opponent : teamId === '23' ? { name: 'Ravens' } : { name: 'Steelers' }
  const vsAt = g ? (g.isHome ? 'vs' : 'at') : 'vs'
  const url = g ? `/game/${g.id}` : '/settings#alerts'
  const net = networkOf(g)
  // Built with the same text helpers as real alerts (worker/push/text.ts).
  // A named play only for the Bengals: no made-up plays for players we'd have to look up.
  const text = teamId === DEFAULT_TEAM_ID ? "Ja'Marr Chase 22 Yd pass from Joe Burrow (Evan McPherson Kick)" : ''
  const td = describeScoringPlay({ type: 'TD', text }, us, true)
  const score = scoreBody(td, leadNote({ us: 7, them: 10 }, { us: 14, them: 10 }, us, opp.name), whenText(2, '4:12'))
  return [
    { kind: 'pregame', title: `${us} ${vsAt} ${opp.name}`, body: `Sample alert · Kickoff in 30 minutes${net ? ` · ${net}` : ''}`, tag: 'sample-pregame', url, renotify: true },
    { kind: 'score', title: scoreLine(us, 14, opp.name, 10), body: `Sample alert · ${score}`, tag: 'sample-score', url, renotify: true },
    { kind: 'final', title: finalTitle(us, { us: 27, them: 20 }), body: `Sample alert · ${vsAt} ${opp.name} · Tap for the game story`, tag: 'sample-final', url, renotify: true },
  ]
}

/**
 * Send the samples in order with a short gap. The first send decides the answer ('gone' means the
 * subscription is dead, so the rest are skipped); later failures don't turn a delivered test into
 * an error.
 */
export async function sendSamples(send: (p: PushPayload) => Promise<SendResult>, payloads: PushPayload[]): Promise<SendResult> {
  const first = await send(payloads[0]!).catch(() => 'error' as const)
  if (first !== 'ok') return first
  for (const p of payloads.slice(1)) {
    if (sampleTiming.gapMs > 0) await new Promise((r) => setTimeout(r, sampleTiming.gapMs))
    const r = await send(p).catch(() => 'error' as const)
    if (r === 'gone') break
  }
  return 'ok'
}
