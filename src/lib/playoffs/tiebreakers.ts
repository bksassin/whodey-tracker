// NFL tiebreaking procedures (2024+ text, nfl.com/standings/tie-breaking-procedures),
// implemented through strength of schedule. Later steps (combined ranking in points,
// net points, net touchdowns, coin toss) are NOT implemented: a tie that survives
// strength of schedule is reported as unresolved.
import type { EngineConference } from './types'
import { type Model, type Res, type Rec, opponent, pct, recordOf, gamesIn } from './model'

export interface TBCtx {
  m: Model
  res: Res[]
  /**
   * When true (clinch math over hypothetical branches), strength of victory and
   * strength of schedule are only computed if every game in the season is decided;
   * otherwise they make the tie unresolved. When false ("if the season ended today"),
   * they are computed from the games played so far.
   */
  requireComplete: boolean
}

export interface Pick {
  winner: string | null // null = unresolved with the implemented steps
  step: string
}

type StepOut = Map<string, number> | 'skip' | 'unresolved'
interface Step {
  name: string
  fn: (ctx: TBCtx, ids: string[]) => StepOut
}

const EPS = 1e-9
const sameDiv = (ctx: TBCtx, a: string, b: string) => {
  const x = ctx.m.team.get(a)!
  const y = ctx.m.team.get(b)!
  return x.conference === y.conference && x.division === y.division
}
const sameConf = (ctx: TBCtx, a: string, b: string) => ctx.m.team.get(a)!.conference === ctx.m.team.get(b)!.conference

/** Step built from a per-club record; skipped when any club has no qualifying games. */
function recordStep(name: string, rec: (ctx: TBCtx, id: string, ids: string[]) => Rec, minGames = 1): Step {
  return {
    name,
    fn: (ctx, ids) => {
      const out = new Map<string, number>()
      for (const id of ids) {
        const r = rec(ctx, id, ids)
        const p = pct(r)
        if (p == null || gamesIn(r) < minGames) return 'skip'
        out.set(id, p)
      }
      return out
    },
  }
}

const headToHead = recordStep('head-to-head', (ctx, id, ids) =>
  recordOf(ctx.m, ctx.res, id, (_g, o) => ids.includes(o) && o !== id),
)
const divisionRecord = recordStep('division record', (ctx, id) =>
  recordOf(ctx.m, ctx.res, id, (_g, o) => sameDiv(ctx, id, o)),
)
const conferenceRecord = recordStep('conference record', (ctx, id) =>
  recordOf(ctx.m, ctx.res, id, (_g, o) => sameConf(ctx, id, o)),
)

function commonOpponents(ctx: TBCtx, ids: string[]): Set<string> {
  let common = null as Set<string> | null
  for (const id of ids) {
    const opps = new Set<string>()
    for (const i of ctx.m.gamesOf.get(id) ?? []) {
      if (ctx.res[i] == null) continue
      const o = opponent(ctx.m.games[i]!, id)
      if (!ids.includes(o)) opps.add(o)
    }
    const prev: Set<string> | null = common
    common = prev == null ? opps : new Set([...prev].filter((o) => opps.has(o)))
  }
  return common ?? new Set()
}
function commonGames(minGames: number): Step {
  return {
    name: minGames > 0 ? `common games (min ${minGames})` : 'common games',
    fn: (ctx, ids) => {
      const common = commonOpponents(ctx, ids)
      if (common.size === 0) return 'skip'
      const out = new Map<string, number>()
      for (const id of ids) {
        const r = recordOf(ctx.m, ctx.res, id, (_g, o) => common.has(o))
        const p = pct(r)
        if (p == null || gamesIn(r) < Math.max(1, minGames)) return 'skip'
        out.set(id, p)
      }
      return out
    },
  }
}

function strengthStep(name: string, onlyWins: boolean): Step {
  return {
    name,
    fn: (ctx, ids) => {
      if (ctx.requireComplete && ctx.res.some((r) => r == null)) return 'unresolved'
      const out = new Map<string, number>()
      for (const id of ids) {
        let num = 0
        let den = 0
        for (const i of ctx.m.gamesOf.get(id) ?? []) {
          const g = ctx.m.games[i]!
          const r = ctx.res[i] ?? null
          if (r == null) continue
          const won = r !== 'T' && (r === 'H') === (g.homeId === id)
          if (onlyWins && !won) continue
          const or = recordOf(ctx.m, ctx.res, opponent(g, id))
          num += or.w + or.t / 2
          den += gamesIn(or)
        }
        out.set(id, den === 0 ? 0 : num / den)
      }
      return out
    },
  }
}
const sov = strengthStep('strength of victory', true)
const sos = strengthStep('strength of schedule', false)

/** Wild card, 3+ clubs: a club that beat each of the others wins; a club that lost to each is eliminated. */
const sweep: Step = {
  name: 'head-to-head sweep',
  fn: (ctx, ids) => {
    const vs = (a: string, b: string) => recordOf(ctx.m, ctx.res, a, (_g, o) => o === b)
    for (const a of ids) {
      if (ids.every((b) => b === a || (() => { const r = vs(a, b); return gamesIn(r) > 0 && r.l === 0 && r.t === 0 })()))
        return new Map(ids.map((b) => [b, b === a ? 1 : 0]))
    }
    const swept = ids.filter((a) => ids.every((b) => b === a || (() => { const r = vs(a, b); return gamesIn(r) > 0 && r.w === 0 && r.t === 0 })()))
    if (swept.length === 0 || swept.length === ids.length) return 'skip'
    return new Map(ids.map((b) => [b, swept.includes(b) ? 0 : 1]))
  },
}

function runSteps(ctx: TBCtx, ids: string[], steps: Step[], restartTwo: (ids: string[]) => Pick): Pick {
  let group = ids
  for (const step of steps) {
    const out = step.fn(ctx, group)
    if (out === 'skip') continue
    if (out === 'unresolved') return { winner: null, step: step.name }
    const best = Math.max(...group.map((id) => out.get(id)!))
    const keep = group.filter((id) => out.get(id)! > best - EPS)
    if (keep.length === 1) return { winner: keep[0]!, step: step.name }
    if (keep.length < group.length) {
      // "If two clubs remain tied after a third club or other clubs are eliminated
      // during any step, tie breaker reverts to step 1 of the two-club format."
      if (keep.length === 2) return restartTwo(keep)
      group = keep
    }
  }
  return { winner: null, step: 'beyond strength of schedule' }
}

const DIVISION_STEPS: Step[] = [headToHead, divisionRecord, commonGames(0), conferenceRecord, sov, sos]

/** Best club among clubs of one division tied in win percentage. */
export function divisionPick(ctx: TBCtx, ids: string[]): Pick {
  if (ids.length === 1) return { winner: ids[0]!, step: 'only club' }
  return runSteps(ctx, ids, DIVISION_STEPS, (two) => divisionPick(ctx, two))
}

const WC_TWO: Step[] = [headToHead, conferenceRecord, commonGames(4), sov, sos]
const WC_MULTI: Step[] = [sweep, conferenceRecord, commonGames(4), sov, sos]

/** Best club among clubs of one conference tied in win percentage (wild card / seeding procedure). */
export function wildcardPick(ctx: TBCtx, ids: string[]): Pick {
  if (ids.length === 1) return { winner: ids[0]!, step: 'only club' }
  const divs = new Map<string, string[]>()
  for (const id of ids) {
    const d = ctx.m.team.get(id)!.division
    divs.set(d, [...(divs.get(d) ?? []), id])
  }
  if (divs.size === 1) return divisionPick(ctx, ids)
  // Eliminate all but the highest-ranked club in each division first.
  const reduced: string[] = []
  for (const members of divs.values()) {
    const top = divisionPick(ctx, members)
    if (top.winner == null) return { winner: null, step: `division tiebreak (${top.step})` }
    reduced.push(top.winner)
  }
  if (reduced.length === 1) return { winner: reduced[0]!, step: 'division tiebreak' }
  if (reduced.length === 2) return runSteps(ctx, reduced, WC_TWO, (two) => wildcardPick(ctx, two))
  return runSteps(ctx, reduced, WC_MULTI, (two) => wildcardPick(ctx, two))
}

export interface Ranked {
  order: string[]
  unresolved: Set<string>
}

/** Order clubs tied in percentage by repeatedly picking the best; the rest revert to step 1. */
function rankTied(ctx: TBCtx, ids: string[], pick: (ctx: TBCtx, ids: string[]) => Pick): Ranked {
  const order: string[] = []
  const unresolved = new Set<string>()
  let rest = [...ids]
  while (rest.length > 0) {
    const p = pick(ctx, rest)
    if (p.winner == null) {
      const sorted = [...rest].sort((a, b) => ctx.m.team.get(a)!.abbr.localeCompare(ctx.m.team.get(b)!.abbr))
      sorted.forEach((id) => unresolved.add(id))
      order.push(...sorted)
      break
    }
    order.push(p.winner)
    rest = rest.filter((id) => id !== p.winner)
  }
  return { order, unresolved }
}

export function rankByPct(ctx: TBCtx, ids: string[], pick: (ctx: TBCtx, ids: string[]) => Pick): Ranked {
  const p = new Map(ids.map((id) => [id, pct(recordOf(ctx.m, ctx.res, id)) ?? 0]))
  const sorted = [...ids].sort((a, b) => p.get(b)! - p.get(a)!)
  const order: string[] = []
  const unresolved = new Set<string>()
  for (let i = 0; i < sorted.length; ) {
    let j = i + 1
    while (j < sorted.length && Math.abs(p.get(sorted[j]!)! - p.get(sorted[i]!)!) < EPS) j++
    const r = rankTied(ctx, sorted.slice(i, j), pick)
    order.push(...r.order)
    r.unresolved.forEach((id) => unresolved.add(id))
    i = j
  }
  return { order, unresolved }
}

export interface Seeding {
  /** conference order: 4 division winners (seeds 1-4), then everyone else by the wild card procedure */
  order: string[]
  divisionWinners: Set<string>
  unresolved: Set<string>
}

export function seedConference(ctx: TBCtx, conference: EngineConference): Seeding {
  const confTeams = ctx.m.teams.filter((t) => t.conference === conference)
  const divisions = [...new Set(confTeams.map((t) => t.division))]
  const winners: string[] = []
  const unresolved = new Set<string>()
  for (const d of divisions) {
    const r = rankByPct(ctx, confTeams.filter((t) => t.division === d).map((t) => t.id), divisionPick)
    winners.push(r.order[0]!)
    if (r.unresolved.has(r.order[0]!)) r.unresolved.forEach((id) => unresolved.add(id))
  }
  const top = rankByPct(ctx, winners, wildcardPick)
  const rest = rankByPct(ctx, confTeams.map((t) => t.id).filter((id) => !winners.includes(id)), wildcardPick)
  top.unresolved.forEach((id) => unresolved.add(id))
  rest.unresolved.forEach((id) => unresolved.add(id))
  return { order: [...top.order, ...rest.order], divisionWinners: new Set(winners), unresolved }
}
