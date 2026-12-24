// Pure functions: ESPN core odds JSON (+ the schedule game it belongs to) → GameOdds, and the
// season aggregate (ATS and over/under records). Shapes verified against
// docs/research/samples/espn-core-odds-401873119-final.json (has `close`) and
// espn-core-odds-401873129-upcoming.json (open + current only), Dec 2026.
//
// Upstream notes:
// - Per-side lines live in `homeTeamOdds|awayTeamOdds.{open,close,current}.pointSpread.american`
//   ("-1.5", "+3.5"). Totals live in the item's own `{open,close,current}.total.american`.
// - `close` is present only after kickoff. Top-level `spread`/`overUnder`/`details` mirror the
//   current (or, for finals, closing) line and are used only as a fallback.
import type { Game, GameOdds, GameOddsResult, OddsLine, OddsResponse } from '../../src/lib/types'
import { teamLineOf, spreadText } from '../../src/lib/odds'
import { arr, num, str, type Raw } from './util'

type Key = 'open' | 'close' | 'current'

/** "-1.5" → -1.5, "+3.5" → 3.5, "PK"/"EVEN" → 0. */
function pointSpread(side: Raw): number | null {
  const s = str(side?.pointSpread?.american) ?? str(side?.pointSpread?.alternateDisplayValue)
  if (s == null) return null
  if (/^\s*(pk|pick|even)/i.test(s)) return 0
  return num(s.trim())
}

/** "49.5" (or "o49.5") → 49.5 */
function totalOf(block: Raw): number | null {
  const s = str(block?.total?.american) ?? str(block?.total?.alternateDisplayValue)
  if (s == null) return null
  return num(s.trim().replace(/^[ou]\s*/i, ''))
}

function lineFrom(item: Raw, key: Key, homeId: string, awayId: string): OddsLine | null {
  const h = pointSpread(item?.homeTeamOdds?.[key])
  const a = pointSpread(item?.awayTeamOdds?.[key])
  const total = totalOf(item?.[key])
  const home = h ?? (a != null ? -a : null)
  if (home == null && total == null) return null
  if (home == null) return { favoriteTeamId: null, spread: null, total }
  return { favoriteTeamId: home < 0 ? homeId : home > 0 ? awayId : null, spread: Math.abs(home), total }
}

/** Fallback from the item's top-level fields (current line). */
function topLevelLine(item: Raw, homeId: string, awayId: string): OddsLine | null {
  const sp = num(item?.spread)
  const total = num(item?.overUnder)
  if (sp == null && total == null) return null
  const spread = sp == null ? null : Math.abs(sp)
  const fav =
    spread === 0 || spread == null
      ? null
      : item?.homeTeamOdds?.favorite === true
        ? homeId
        : item?.awayTeamOdds?.favorite === true
          ? awayId
          : null
  return { favoriteTeamId: fav, spread: fav || spread === 0 ? spread : null, total }
}

function merge(a: OddsLine | null, b: OddsLine | null): OddsLine | null {
  if (!a) return b
  if (!b) return a
  return a.spread == null ? { ...b, total: a.total ?? b.total } : { ...a, total: a.total ?? b.total }
}

function moneyline(side: Raw, hasClose: boolean): number | null {
  return (hasClose ? num(side?.close?.moneyLine?.american) : null) ?? num(side?.current?.moneyLine?.american) ?? num(side?.moneyLine)
}

/** In-game betting feed ("DraftKings - Live Odds", provider id 200): it moves with the score. */
export function isLiveProvider(item: Raw): boolean {
  return /\blive\b/i.test(str(item?.provider?.name) ?? '') || str(item?.provider?.id) === '200'
}

/**
 * The provider ESPN ranks first (lowest `priority`), among items that carry a line. In-game feeds
 * are skipped whenever a pregame one exists: during and after a game ESPN ranks "DraftKings - Live
 * Odds" first, whose "close" is the last in-game line (CAR -24.5 / 65.5 on Dec 20, 2026, when
 * kickoff was CIN -3.5 / 56.5), which turned an over into an under.
 */
function pickItem(raw: Raw): Raw | null {
  const all = arr(raw?.items).filter((it) => it && (it.spread != null || it.overUnder != null || it.homeTeamOdds || it.open))
  if (!all.length) return null
  const pregame = all.filter((it) => !isLiveProvider(it))
  const items = pregame.length ? pregame : all
  return [...items].sort((x, y) => (num(x?.provider?.priority) ?? 99) - (num(y?.provider?.priority) ?? 99))[0]
}

/** The team a schedule game belongs to (schedule games are from that team's side: `isHome`, `opponent`). */
function scheduleTeamId(game: Pick<Game, 'isHome' | 'home' | 'away'>): string {
  return game.isHome ? game.home.id : game.away.id
}

/** ATS / over-under outcome of a FINAL game against `line`, from the schedule team's side (null fields otherwise). */
export function oddsResult(line: OddsLine | null, game: Game): GameOddsResult {
  const none: GameOddsResult = { ats: null, total: null, finalMargin: null }
  if (game.state !== 'post' || game.status !== 'final' || game.homeScore == null || game.awayScore == null) return none
  const us = game.isHome ? game.homeScore : game.awayScore
  const them = game.isHome ? game.awayScore : game.homeScore
  const margin = us - them
  const bl = teamLineOf(line, scheduleTeamId(game))
  const v = bl == null ? null : margin + bl
  const sum = game.homeScore + game.awayScore
  const t = line?.total
  return {
    ats: v == null ? null : v > 0 ? 'cover' : v < 0 ? 'loss' : 'push',
    total: t == null ? null : sum > t ? 'over' : sum < t ? 'under' : 'push',
    finalMargin: margin,
  }
}

/** Map one ESPN odds collection for `game`. Null when ESPN lists no line for it. */
export function oddsFromEspn(raw: Raw, game: Game, fetchedAt: string): GameOdds | null {
  const item = pickItem(raw)
  if (!item) return null
  const homeId = game.home.id
  const awayId = game.away.id
  const open = lineFrom(item, 'open', homeId, awayId)
  const close = item?.close ? lineFrom(item, 'close', homeId, awayId) : null
  const current = merge(lineFrom(item, 'current', homeId, awayId), topLevelLine(item, homeId, awayId))
  const head = close ?? current ?? open
  if (!head) return null
  const settle = close ?? current
  return {
    gameId: game.id,
    provider: str(item?.provider?.name) ?? 'ESPN',
    favoriteTeamId: head.favoriteTeamId,
    spread: head.spread,
    details: spreadText(head) ?? str(item?.details) ?? '',
    total: head.total,
    open,
    close,
    current,
    // Wire name kept (cached responses and installed apps read it): the schedule team's line.
    bengalsLine: teamLineOf(head, scheduleTeamId(game)),
    homeMoneyline: moneyline(item?.homeTeamOdds, !!close),
    awayMoneyline: moneyline(item?.awayTeamOdds, !!close),
    result: oddsResult(settle, game),
    fetchedAt,
  }
}

/**
 * Season response: odds for regular-season and playoff games in date order, results re-settled
 * against the schedule's current scores, plus ATS and over/under records (pushes separate).
 */
export function buildOddsResponse(season: number, games: Game[], oddsById: Map<string, GameOdds | null>, fetchedAt: string): OddsResponse {
  const out: GameOdds[] = []
  const ats = { wins: 0, losses: 0, pushes: 0 }
  const totals = { over: 0, under: 0, push: 0 }
  const ordered = games.filter((g) => g.seasonType !== 'pre').sort((a, b) => a.date.localeCompare(b.date))
  for (const g of ordered) {
    const o = oddsById.get(g.id)
    if (!o) continue
    const result = oddsResult(o.close ?? o.current, g)
    out.push({ ...o, result })
    if (result.ats === 'cover') ats.wins++
    else if (result.ats === 'loss') ats.losses++
    else if (result.ats === 'push') ats.pushes++
    if (result.total === 'over') totals.over++
    else if (result.total === 'under') totals.under++
    else if (result.total === 'push') totals.push++
  }
  return { season, games: out, ats, totals, fetchedAt }
}

export function emptyOddsResponse(season: number, fetchedAt: string): OddsResponse {
  return { season, games: [], ats: { wins: 0, losses: 0, pushes: 0 }, totals: { over: 0, under: 0, push: 0 }, fetchedAt }
}
