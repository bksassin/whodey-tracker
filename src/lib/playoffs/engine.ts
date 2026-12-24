import type {
  Condition,
  EngineInput,
  Need,
  Prize,
  PrizeStatus,
  RemainingGame,
  RoadStatus,
  RoadToPlayoffs,
  RootFor,
  Scenario,
  SeedRow,
  EngineConference,
} from './types'
import { boundsAfter, buildModel, initialResults, label, opponent, recordOf, type Model, type Res } from './model'
import {
  byeClinched,
  byeEliminated,
  byeMagic,
  divisionClinched,
  divisionEliminated,
  divisionMagic,
  makeCtx,
  playoffClinched,
  playoffEliminated,
  playoffMagic,
  pressure,
  threatCount,
  type Mode,
} from './clinch'
import { A, ANY, H, T, minimize, pointValues, type Cube } from './dnf'
import { seedConference as seedConf } from './tiebreakers'

/** "Any k more wins clinch" is checked over every k-subset of the games left up to this many (2^6 = 64); beyond it only "win out". */
const MAX_OWN_WIN_GAMES = 6

/** With more games than this, ties are not enumerated this week: 3^9 outcomes took over 2 s on a desktop. */
const MAX_GAMES_WITH_TIES = 8
/** Hard cap on enumerated games (2^14 = 16k outcomes). */
const MAX_GAMES = 14

const PRIZES: Prize[] = ['bye', 'division', 'playoffs']

type Ctx = ReturnType<typeof makeCtx>
function clinched(c: Ctx, prize: Prize, mode: Mode): boolean {
  if (prize === 'bye') return byeClinched(c, mode)
  if (prize === 'division') return divisionClinched(c, mode)
  return playoffClinched(c, mode)
}

function prizeStatus(c: Ctx, prize: Prize): PrizeStatus {
  if (clinched(c, prize, 'strict')) return 'clinched'
  const elim = prize === 'bye' ? byeEliminated(c) : prize === 'division' ? divisionEliminated(c) : playoffEliminated(c)
  return elim ? 'eliminated' : 'alive'
}

function needFor(mask: number): Need[] {
  if (mask === H) return ['homeWin']
  if (mask === A) return ['awayWin']
  if (mask === T) return ['tie']
  if (mask === (H | T)) return ['homeWinOrTie']
  if (mask === (A | T)) return ['awayWinOrTie']
  return []
}

function conditionText(m: Model, F: string, gameIdx: number, need: Need): string {
  const g = m.games[gameIdx]!
  const home = label(m, g.homeId)
  const away = label(m, g.awayId)
  if (need === 'tie') return `${away} and ${home} tie`
  const homeSide = need === 'homeWin' || need === 'homeWinOrTie'
  const orTie = need.endsWith('OrTie')
  if (g.homeId === F || g.awayId === F) {
    const fIsHome = g.homeId === F
    const opp = label(m, opponent(g, F))
    const fWins = fIsHome === homeSide
    return `${label(m, F)} ${fWins ? 'win' : 'lose'}${orTie ? ' or tie' : ''} ${fIsHome ? 'vs' : 'at'} ${opp}`
  }
  // describe other games from the losing side: "Steelers lose or tie vs Ravens"
  const loserIsHome = !homeSide
  const loser = loserIsHome ? home : away
  const winner = loserIsHome ? away : home
  return `${loser} lose${orTie ? ' or tie' : ''} ${loserIsHome ? 'vs' : 'at'} ${winner}`
}

function cubeToConditions(m: Model, F: string, gameIdx: number[], cube: Cube, withTies: boolean): Condition[] | null {
  const full = withTies ? ANY : H | A
  const out: Condition[] = []
  for (let k = 0; k < cube.length; k++) {
    const mask = cube[k]!
    if (mask === full) continue
    const needs = needFor(withTies ? mask : mask & (H | A))
    if (needs.length !== 1) return null
    const gi = gameIdx[k]!
    out.push({ gameId: m.games[gi]!.id, needs: needs[0]!, text: conditionText(m, F, gi, needs[0]!) })
  }
  // focus team's own game first
  return out.sort((a, b) => Number(b.text.startsWith(label(m, F) + ' ')) - Number(a.text.startsWith(label(m, F) + ' ')))
}

interface MagicVec {
  v: number[]
  magic: { playoffs: number | null; division: number | null; bye: number | null }
}
function magicVector(m: Model, res: Res[], F: string): MagicVec {
  const c = makeCtx(m, res, F)
  const st = (p: Prize) => prizeStatus(c, p)
  const enc = (p: Prize, val: number | null) => (st(p) === 'clinched' ? 0 : st(p) === 'eliminated' ? 99 : (val ?? 99))
  const po = playoffMagic(c).value
  const dv = divisionMagic(c).value
  const by = byeMagic(c).value
  return {
    v: [enc('playoffs', po), enc('division', dv), enc('bye', by), threatCount(c, 'conference'), threatCount(c, 'division'), pressure(c)],
    magic: { playoffs: po, division: dv, bye: by },
  }
}
const cmpVec = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!
  return 0
}

/** Seeds / conference order "if the season ended today", using the implemented tiebreakers. */
export function conferenceSeeds(input: EngineInput, conference: EngineConference): SeedRow[] {
  const m = buildModel(input)
  const s = seedConf({ m, res: initialResults(m), requireComplete: false }, conference)
  return s.order.map((teamId, i) => ({
    teamId,
    rank: i + 1,
    divisionWinner: s.divisionWinners.has(teamId),
    unresolvedTie: s.unresolved.has(teamId),
  }))
}

export function roadToPlayoffs(input: EngineInput): RoadToPlayoffs {
  const m = buildModel(input)
  const F = input.focusTeamId
  const focus = m.team.get(F)
  if (!focus) throw new Error(`focus team ${F} not in teams`)
  const res = initialResults(m)
  const ctx = makeCtx(m, res, F)
  const notes: string[] = []

  const rec = recordOf(m, res, F)
  const playoffStatus = prizeStatus(ctx, 'playoffs')
  const divisionStatus = prizeStatus(ctx, 'division')
  const byeStatus = prizeStatus(ctx, 'bye')
  const status: RoadStatus =
    byeStatus === 'clinched'
      ? 'clinched-bye'
      : divisionStatus === 'clinched'
        ? 'clinched-division'
        : playoffStatus === 'clinched'
          ? 'clinched-playoffs'
          : playoffStatus === 'eliminated'
            ? 'eliminated'
            : 'alive'

  const pm = playoffMagic(ctx)
  const dm = divisionMagic(ctx)
  const bm = byeMagic(ctx)

  // ---- this week ---------------------------------------------------------
  const floor = ctx.b.min.get(F)!
  const relevantTeam = (id: string) =>
    id === F || (m.team.get(id)!.conference === focus.conference && ctx.b.max.get(id)! >= floor)
  let gameIdx = m.games
    .map((g, i) => ({ g, i }))
    .filter(({ g, i }) => g.week === input.currentWeek && res[i] == null && (relevantTeam(g.homeId) || relevantTeam(g.awayId)))
    .map(({ i }) => i)
  if (gameIdx.length > MAX_GAMES) {
    const weight = (i: number) => {
      const g = m.games[i]!
      if (g.homeId === F || g.awayId === F) return Infinity
      return Math.max(ctx.b.max.get(g.homeId)!, ctx.b.max.get(g.awayId)!)
    }
    gameIdx = [...gameIdx].sort((a, b) => weight(b) - weight(a)).slice(0, MAX_GAMES)
    notes.push(`Only the ${MAX_GAMES} most relevant games this week were enumerated.`)
  }
  const withTies = gameIdx.length <= MAX_GAMES_WITH_TIES
  if (!withTies) notes.push('Too many relevant games this week to enumerate ties; scenarios assume every game has a winner.')
  const n = gameIdx.length
  const total = (withTies ? 3 : 2) ** n
  const tables: Record<Prize, { strict: Uint8Array; lenient: Uint8Array }> = {
    bye: { strict: new Uint8Array(total), lenient: new Uint8Array(total) },
    division: { strict: new Uint8Array(total), lenient: new Uint8Array(total) },
    playoffs: { strict: new Uint8Array(total), lenient: new Uint8Array(total) },
  }
  const already: Record<Prize, boolean> = {
    bye: byeStatus === 'clinched',
    division: divisionStatus === 'clinched',
    playoffs: playoffStatus === 'clinched',
  }
  let canBeEliminated = false
  const branch = [...res]
  for (let p = 0; p < total; p++) {
    const vals = pointValues(p, n, withTies)
    gameIdx.forEach((gi, k) => (branch[gi] = vals[k] === H ? 'H' : vals[k] === A ? 'A' : 'T'))
    const bc: Ctx = { m, res: branch, b: boundsAfter(m, ctx.b, branch, gameIdx), F }
    for (const prize of PRIZES) {
      if (already[prize]) continue
      const strict = clinched(bc, prize, 'strict')
      tables[prize].strict[p] = strict ? 1 : 0
      tables[prize].lenient[p] = strict || clinched(bc, prize, 'lenient') ? 1 : 0
    }
    if (!canBeEliminated && playoffStatus !== 'eliminated' && playoffEliminated(bc)) canBeEliminated = true
  }

  const fGame = gameIdx.findIndex((gi) => [m.games[gi]!.homeId, m.games[gi]!.awayId].includes(F))
  const priority = fGame >= 0 ? [fGame] : []
  const scenarios: Scenario[] = []
  let anyUncertain = false
  for (const prize of PRIZES) {
    if (already[prize]) continue
    const t = tables[prize]
    for (const c of minimize({ n, withTies, f: t.strict }, priority)) {
      const conditions = cubeToConditions(m, F, gameIdx, c, withTies)
      if (conditions) scenarios.push({ outcome: prize, conditions, certain: true })
    }
    const extra = t.lenient.map((v, i) => (v && !t.strict[i] ? 1 : 0))
    for (const c of minimize({ n, withTies, f: extra }, priority)) {
      const conditions = cubeToConditions(m, F, gameIdx, c, withTies)
      if (conditions) {
        scenarios.push({ outcome: prize, conditions, certain: false })
        anyUncertain = true
      }
    }
  }
  if (anyUncertain)
    notes.push(
      'Scenarios marked uncertain also need a tie in wins to break the right way on a tiebreaker this engine cannot settle yet (strength of victory or later); shown as "depends on tiebreakers".',
    )

  // ---- root for -----------------------------------------------------------
  const ranked: { rank: number; row: RootFor }[] = []
  for (const gi of gameIdx) {
    const g = m.games[gi]!
    if (g.homeId === F || g.awayId === F) continue
    const vecs = (['H', 'A', 'T'] as const).map((r) => {
      const b = [...res]
      b[gi] = r
      return magicVector(m, b, F)
    })
    const [vh, va, vt] = vecs as [MagicVec, MagicVec, MagicVec]
    const ha = cmpVec(vh.v, va.v)
    // "tie-ok" only when a winner either way makes no difference but a tie helps
    const tieBest = ha === 0 && cmpVec(vt.v, vh.v) < 0
    if (ha === 0 && !tieBest) continue
    const prefer: RootFor['prefer'] = tieBest ? 'tie-ok' : ha < 0 ? 'home' : 'away'
    const best = prefer === 'tie-ok' ? vt : prefer === 'home' ? vh : va
    const worst = prefer === 'tie-ok' ? vh : ha < 0 ? va : vh
    const tieAlsoHelps = prefer !== 'tie-ok' && cmpVec(vt.v, best.v) <= 0
    const loserId = prefer === 'home' ? g.awayId : prefer === 'away' ? g.homeId : null
    const what = loserId ? `A ${label(m, loserId)} loss` : 'A tie'
    // What the game moves: the playoff number, then the division, then the bye, then rivals' chances.
    const moves = best.v.findIndex((x, i) => x !== worst.v[i])
    ranked.push({ rank: moves < 0 ? best.v.length : moves, row: { gameId: g.id, prefer, tieAlsoHelps, reason: reasonText(m, F, what, best, worst, loserId, branchMax(m, res, gi, loserId)) } })
  }
  const rootFor = ranked.sort((a, b) => a.rank - b.rank).map((x) => x.row)

  // ---- remaining -----------------------------------------------------------
  const remaining: RemainingGame[] = (m.gamesOf.get(F) ?? [])
    .filter((i) => res[i] == null)
    .map((i) => m.games[i]!)
    .sort((a, b) => a.week - b.week)
    .map((g) => ({ gameId: g.id, week: g.week, opponentId: opponent(g, F), home: g.homeId === F }))

  const ownWins = ownWinsToClinch(m, res, F, playoffStatus)
  const winsToClinch = {
    playoffs: ownWins.playoffs,
    division: fewestWins(m, res, F, divisionStatus, (c) => divisionClinched(c, 'strict')),
    bye: fewestWins(m, res, F, byeStatus, (c) => byeClinched(c, 'strict')),
  }

  // ---- seed if the season ended today ---------------------------------------
  const seeding = seedConf({ m, res, requireComplete: false }, focus.conference)
  const pos = seeding.order.indexOf(F)
  const spots = seeding.divisionWinners.size + (input.wildCards ?? 3)
  const seedIfEndedToday = pos >= 0 && pos < spots ? pos + 1 : null
  if (seeding.unresolved.has(F)) notes.push('Today\'s seed involves a tie this engine cannot break (beyond strength of schedule); order shown alphabetically.')

  notes.push(
    'Clinch math is conservative: it never claims a clinch that depends on an unmodelled tiebreaker or on how other teams\' games against each other play out, so the NFL can list extra clinching paths (and announce some clinches a week earlier).',
  )
  if (dm.value != null && !dm.exact)
    notes.push('The division magic number ignores tiebreakers (more than one rival can still catch up), so it may be one higher than the official number.')
  if (pm.value != null)
    notes.push('The playoff magic number is the "cannot be caught" number (no tiebreakers); the real number can be lower.')
  notes.push('Ties in games after this week are not enumerated; a tie counts as half a win in all bounds.')

  return {
    season: input.season,
    focusTeamId: F,
    week: input.currentWeek,
    record: { wins: rec.w, losses: rec.l, ties: rec.t },
    status,
    playoffStatus,
    divisionStatus,
    byeStatus,
    magic: { playoffs: pm.value, division: dm.value, bye: bm.value },
    magicRival: { playoffs: pm.rival, division: dm.rival, bye: bm.rival },
    magicExact: { playoffs: pm.exact, division: dm.exact, bye: bm.exact },
    thisWeek: {
      canClinchPlayoffs: !already.playoffs && tables.playoffs.strict.some((v) => v === 1),
      canClinchDivision: !already.division && tables.division.strict.some((v) => v === 1),
      canClinchBye: !already.bye && tables.bye.strict.some((v) => v === 1),
      canBeEliminated,
      scenarios,
      gamesConsidered: gameIdx.map((i) => m.games[i]!.id),
    },
    rootFor,
    remaining,
    ownWins,
    winsToClinch,
    seedIfEndedToday,
    notes,
  }
}

/**
 * Playoff spot on the focus team's own wins: mark k of its unplayed games as wins (every other
 * game, its own other games included, stays unplayed) and run the strict clinch test. The answer
 * is the smallest k for which EVERY choice of k games clinches; k = games left means "win out".
 */
function ownWinsToClinch(m: Model, res: Res[], F: string, playoffStatus: PrizeStatus): RoadToPlayoffs['ownWins'] {
  // The wild-card-only test (floor given, no exact division race) is cheap and never claims more
  // than the full test, so try it first; the full test enumerates a two-team division race.
  const playoffs = fewestWins(m, res, F, playoffStatus, (c) => playoffClinched(c, 'strict', c.b.min.get(F)!) || playoffClinched(c, 'strict'))
  if (playoffs != null || playoffStatus !== 'alive') return { playoffs, winOutNeedsTiebreakers: false }
  const left = ownGamesLeft(m, res, F)
  return { playoffs, winOutNeedsTiebreakers: left.length > 0 && playoffClinched(withWins(m, res, F, left), 'lenient') }
}

const ownGamesLeft = (m: Model, res: Res[], F: string) => (m.gamesOf.get(F) ?? []).filter((i) => res[i] == null)

/** The league with these games marked as wins of the focus team. */
function withWins(m: Model, res: Res[], F: string, idx: number[]): Ctx {
  const b = [...res]
  for (const gi of idx) b[gi] = m.games[gi]!.homeId === F ? 'H' : 'A'
  return makeCtx(m, b, F)
}

/** Smallest k for which every choice of k own wins passes `test`; null when winning out does not. */
function fewestWins(m: Model, res: Res[], F: string, status: PrizeStatus, test: (c: Ctx) => boolean): number | null {
  if (status !== 'alive') return null
  const left = ownGamesLeft(m, res, F)
  const n = left.length
  const clinches = (idx: number[]) => test(withWins(m, res, F, idx))
  if (!n || !clinches(left)) return null
  if (n > MAX_OWN_WIN_GAMES) return n
  for (let k = 1; k < n; k++) {
    let every = true
    for (let mask = 1; mask < 1 << n && every; mask++) {
      if (popcount(mask) !== k) continue
      if (!clinches(left.filter((_, j) => mask & (1 << j)))) every = false
    }
    if (every) return k
  }
  return n
}

function popcount(x: number): number {
  let c = 0
  for (; x; x &= x - 1) c++
  return c
}

function branchMax(m: Model, res: Res[], gi: number, loserId: string | null): number | null {
  if (!loserId) return null
  const b = [...res]
  const g = m.games[gi]!
  b[gi] = g.homeId === loserId ? 'A' : 'H'
  return makeCtx(m, b, loserId).b.max.get(loserId) ?? null
}

function reasonText(m: Model, F: string, what: string, best: MagicVec, worst: MagicVec, loserId: string | null, loserMax: number | null): string {
  const f = label(m, F)
  const keys = ['playoffs', 'division', 'bye'] as const
  const clinchText = ['a playoff spot', 'the division', 'the No. 1 seed and bye']
  const names = ['playoff', 'division', 'bye']
  for (let i = 0; i < 3; i++) {
    if (best.v[i] === worst.v[i]) continue
    if (best.v[i] === 0) return `${what} would clinch ${clinchText[i]} for the ${f}.`
    const b = best.magic[keys[i]!]
    const w = worst.magic[keys[i]!]
    if (b != null && w != null) return `${what} makes the ${f}' ${names[i]} magic number ${b} instead of ${w}.`
  }
  if (best.v[3] !== worst.v[3] || best.v[4] !== worst.v[4])
    return loserId ? `${what} means they can no longer catch the ${f}.` : `${what} keeps a rival from catching the ${f}.`
  if (loserId && loserMax != null) return `${what} caps them at ${loserMax} wins, making them easier for the ${f} to stay ahead of.`
  return `${what} slows both teams down.`
}

export { buildModel } from './model'
