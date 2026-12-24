// "Game story": a deterministic two-sentence recap of a finished game, built only from the final
// score and ESPN's scoring plays (period, clock, text, scoring team, running score). Play text is
// parsed conservatively; anything unrecognised falls back to "a touchdown", "a field goal", ...
import type { LiveGame, ScoringPlay, TeamRef } from './types'

export type StoryGame = Pick<LiveGame, 'state' | 'status' | 'home' | 'away' | 'homeScore' | 'awayScore' | 'scoringPlays' | 'overtime'>

/** Margin at or above which a result reads as lopsided. */
export const BLOWOUT = 17
/** Trailing by this much or more and winning counts as a comeback. */
export const COMEBACK = 10

const NAME = /^[A-Z][A-Za-z.'’-]*(?: [A-Za-z.'’-]+){0,4}$/
const RETURNS = ['interception', 'fumble', 'kickoff', 'punt', 'blocked punt', 'blocked field goal', 'missed field goal']

const possessive = (name: string) => (/s$/.test(name) ? `${name}'` : `${name}'s`)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const ordinal = (n: number) => ['', '1st', '2nd', '3rd', '4th'][n] ?? `${n}th`
const nick = (t: TeamRef) => t.name || t.abbr

function fallback(type: string): string {
  const t = type.toUpperCase()
  if (t === 'TD') return 'a touchdown'
  if (t === 'FG') return 'a field goal'
  if (t === 'SF' || t === 'S') return 'a safety'
  if (t === '2PT' || t === 'D2P' || t === 'D2') return 'a two-point play'
  return 'a score'
}

/** "Joe Burrow's 12-yard touchdown pass to Ja'Marr Chase", or a plain fallback ("a touchdown"). */
export function describeScore(p: Pick<ScoringPlay, 'text' | 'type'>): string {
  const type = p.type.toUpperCase()
  const text = p.text.replace(/\s*\([^()]*\)\s*$/, '').replace(/\s+/g, ' ').trim()
  const ok = (...names: string[]) => names.every((n) => NAME.test(n))
  const yards = (y: string) => {
    const n = Number(y)
    return Number.isInteger(n) && n > 0 && n < 110 ? `${n}-yard` : null
  }
  let m: RegExpMatchArray | null
  if (type === 'TD') {
    if ((m = text.match(/^(.+?) (\d+) Yd pass from (.+)$/i))) {
      const [, receiver, y, passer] = m
      if (ok(receiver!, passer!) && yards(y!)) return `${possessive(passer!)} ${yards(y!)} touchdown pass to ${receiver}`
    } else if ((m = text.match(/^(.+?) (\d+) Yd (?:rush|run)$/i))) {
      const [, runner, y] = m
      if (ok(runner!) && yards(y!)) return `${possessive(runner!)} ${yards(y!)} touchdown run`
    } else if ((m = text.match(/^(.+?) (\d+) Yd ([A-Za-z ]+?) return$/i))) {
      const [, who, y, kind] = m
      const k = kind!.toLowerCase()
      if (ok(who!) && yards(y!) && RETURNS.includes(k)) return `${possessive(who!)} ${yards(y!)} ${k} return for a touchdown`
    } else if ((m = text.match(/^(.+?) fumble recovery in end zone$/i))) {
      if (ok(m[1]!)) return `${possessive(m[1]!)} fumble recovery in the end zone for a touchdown`
    }
  } else if (type === 'FG' && (m = text.match(/^(.+?) (\d+) Yd Field Goal$/i))) {
    const [, kicker, y] = m
    if (ok(kicker!) && yards(y!)) return `${possessive(kicker!)} ${yards(y!)} field goal`
  }
  return fallback(type)
}

/** "in the 3rd quarter", "in overtime", "with 46 seconds left", "as time ran out". */
function when(p: ScoringPlay): string {
  if (p.period >= 5) return 'in overtime'
  const secs = secondsLeft(p)
  if (isLate(p) && secs != null) {
    if (secs === 0) return 'as time ran out'
    if (secs < 60) return `with ${secs} ${secs === 1 ? 'second' : 'seconds'} left`
    return `with ${p.clock} left`
  }
  return p.period >= 1 ? `in the ${ordinal(p.period)} quarter` : ''
}
function secondsLeft(p: ScoringPlay): number | null {
  const m = p.clock.match(/^(\d+):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}
/** Scored in the last two minutes of the 4th quarter. */
const isLate = (p: ScoringPlay) => p.period === 4 && (secondsLeft(p) ?? Infinity) <= 120

const score = (a: number, b: number) => `${Math.max(a, b)}–${Math.min(a, b)}`
const join = (...parts: string[]) => parts.filter(Boolean).join(' ')

/** `teamId`: the followed team; the story is told from its side when it plays. */
export function gameStory(g: StoryGame, teamId: string): string | null {
  if (g.state !== 'post') return null
  const { home, away, homeScore: hs, awayScore: as } = g
  const mine = home.id === teamId ? 'home' : away.id === teamId ? 'away' : null
  const ot = g.overtime ? ' in overtime' : ''

  if (hs === as) {
    const a = mine === 'away' ? away : home
    const b = a === home ? away : home
    const first = `The ${nick(a)} and the ${nick(b)} tied ${hs}–${as}${g.overtime ? ' after overtime' : ''}.`
    const plays = consistentPlays(g)
    if (!plays?.length) return first
    // the last play that drew the game level
    let tying: ScoringPlay | null = null
    plays.forEach((p, i) => {
      const prev = i ? plays[i - 1]! : null
      if (p.homeScore === p.awayScore && (!prev || prev.homeScore !== prev.awayScore)) tying = p
    })
    if (!tying) return first
    const t = tying as ScoringPlay
    return `${first} ${cap(join(describeScore(t), when(t)))} tied it at ${t.homeScore}.`
  }

  const homeWon = hs > as
  const winner = homeWon ? home : away
  const loser = homeWon ? away : home
  const margin = Math.abs(hs - as)
  const final = score(hs, as)
  const mineWon = mine != null && (mine === 'home') === homeWon
  let first: string
  if (mine == null) first = `The ${nick(winner)} beat the ${nick(loser)} ${final}${ot}.`
  else if (mineWon)
    first = ot
      ? `The ${nick(winner)} beat the ${nick(loser)} ${final}${ot}.`
      : margin >= BLOWOUT
        ? `The ${nick(winner)} rolled past the ${nick(loser)} ${final}.`
        : margin <= 3
          ? `The ${nick(winner)} edged the ${nick(loser)} ${final}.`
          : `The ${nick(winner)} beat the ${nick(loser)} ${final}.`
  else first = !ot && margin <= 3 ? `The ${nick(loser)} lost a close one to the ${nick(winner)}, ${final}.` : `The ${nick(loser)} lost to the ${nick(winner)} ${final}${ot}.`

  const plays = consistentPlays(g)
  if (!plays?.length) return first
  // Winner's lead after each scoring play.
  const lead = plays.map((p) => (homeWon ? p.homeScore - p.awayScore : p.awayScore - p.homeScore))
  let d = -1
  lead.forEach((l, i) => {
    if (l > 0 && (i === 0 ? 0 : lead[i - 1]!) <= 0) d = i
  })
  if (d < 0) return first
  const dp = plays[d]!
  const play = describeScore(dp)
  const at = when(dp)
  const maxDeficit = Math.max(0, ...lead.map((l) => -l))
  const maxLead = Math.max(...lead)
  // Who the second sentence is about: "They" when the followed team (or the neutral winner) won.
  const they = mine == null || mineWon ? 'They' : `The ${nick(winner)}`
  const forThem = mine == null || mineWon ? '' : ` for the ${nick(winner)}`
  let second: string
  if (dp.period >= 5) second = `${cap(play)} won it${forThem} in overtime.`
  else if (isLate(dp)) second = `${cap(join(play, at))} won it${forThem}.`
  else if (maxDeficit >= COMEBACK)
    second =
      mine != null && !mineWon
        ? `The ${nick(loser)} led by ${maxDeficit} before the ${nick(winner)} came back, taking the lead for good on ${join(play, at)}.`
        : `${they} came back from ${maxDeficit} points down and took the lead for good on ${join(play, at)}.`
  else if (maxDeficit === 0 && margin >= BLOWOUT) second = `${they} never trailed and led by as many as ${maxLead}.`
  else if (maxDeficit === 0)
    second = d === 0 ? `${they} scored first on ${join(play, at)} and never trailed.` : `${they} never trailed, and ${join(play, at)} put them ahead for good.`
  else second = `${they} took the lead for good on ${join(play, at)}.`
  return `${first} ${second}`
}

/** Scoring plays only when their running score ends at the final score (otherwise the list is incomplete). */
function consistentPlays(g: StoryGame): ScoringPlay[] | null {
  const plays = g.scoringPlays
  if (!plays.length) return null
  const last = plays[plays.length - 1]!
  return last.homeScore === g.homeScore && last.awayScore === g.awayScore ? plays : null
}

/** "The Bengals lead the Chiefs 13–6 at halftime." Games of the followed team (`teamId`) at halftime only. */
export function halftimeLine(g: Pick<LiveGame, 'state' | 'status' | 'home' | 'away' | 'homeScore' | 'awayScore'>, teamId: string): string | null {
  if (g.state !== 'in' || g.status !== 'halftime') return null
  const side = g.home.id === teamId ? 'home' : g.away.id === teamId ? 'away' : null
  if (!side) return null
  const cin = side === 'home' ? g.homeScore : g.awayScore
  const opp = side === 'home' ? g.awayScore : g.homeScore
  const us = nick(side === 'home' ? g.home : g.away)
  const o = nick(side === 'home' ? g.away : g.home)
  if (cin === opp) return cin === 0 ? `The ${us} and the ${o} are scoreless at halftime.` : `The ${us} and the ${o} are tied ${cin}–${opp} at halftime.`
  return `The ${us} ${cin > opp ? 'lead' : 'trail'} the ${o} ${score(cin, opp)} at halftime.`
}
