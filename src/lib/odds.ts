// Pure helpers for betting lines (shown as information only, never as advice).
// Shared by the Worker (details text) and the UI.
import type { AtsResult, GameOdds, OddsLine, OddsResponse, TotalResult } from './types'
import { DEFAULT_TEAM_ID, teamById } from './teams'

export const ODDS_ATTRIBUTION = 'Via ESPN (DraftKings). Information only.'
export const ODDS_DISCLAIMER = 'Lines are shown for information only, via ESPN (DraftKings). Not betting advice.'

/** "CIN -3.5", "PK", or null when the spread is unknown. */
export function spreadText(line: Pick<OddsLine, 'favoriteTeamId' | 'spread'> | null | undefined): string | null {
  if (!line || line.spread == null) return null
  if (line.spread === 0) return 'PK'
  const abbr = line.favoriteTeamId ? teamById(line.favoriteTeamId)?.abbr : null
  return abbr ? `${abbr} -${line.spread}` : null
}

export function totalText(total: number | null | undefined): string | null {
  return total == null ? null : `O/U ${total}`
}

/** "CIN -3.5 · O/U 55.5" (either part may be missing); null when neither is known. */
export function lineSummary(line: OddsLine | null | undefined): string | null {
  if (!line) return null
  const parts = [spreadText(line), totalText(line.total)].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

/** Signed spread from `teamId`'s side (-3.5 = favored by 3.5). Null when unknown. */
export function teamLineOf(line: OddsLine | null | undefined, teamId: string = DEFAULT_TEAM_ID): number | null {
  if (!line || line.spread == null) return null
  if (line.spread === 0) return 0
  if (!line.favoriteTeamId) return null
  return line.favoriteTeamId === teamId ? -line.spread : line.spread
}

/** The line the app headlines: closing line once ESPN publishes it, else current, else opening. */
export function headlineLine(o: GameOdds): { line: OddsLine; kind: 'close' | 'current' | 'open' } | null {
  if (o.close) return { line: o.close, kind: 'close' }
  if (o.current) return { line: o.current, kind: 'current' }
  if (o.open) return { line: o.open, kind: 'open' }
  return null
}

/** "+1.5", "-3.5", "PK". */
export function signedLine(n: number): string {
  if (n === 0) return 'PK'
  return n > 0 ? `+${n}` : String(n)
}

/** American odds: "+159", "-190". */
export function moneylineText(n: number | null | undefined): string | null {
  if (n == null) return null
  return n > 0 ? `+${n}` : String(n)
}

export const ATS_WORD: Record<AtsResult, string> = { cover: 'Covered', loss: 'Missed', push: 'Push' }
export const TOTAL_WORD: Record<TotalResult, string> = { over: 'Over', under: 'Under', push: 'Push' }

/** "ATS 8-5-0 · O/U 7-6" (O/U pushes appended only when there are some). */
export function recordText(r: Pick<OddsResponse, 'ats' | 'totals'>): { ats: string; ou: string } {
  const ou = `${r.totals.over}-${r.totals.under}${r.totals.push ? `-${r.totals.push}` : ''}`
  return { ats: `${r.ats.wins}-${r.ats.losses}-${r.ats.pushes}`, ou }
}

export function hasFinalWithOdds(r: Pick<OddsResponse, 'ats' | 'totals'>): boolean {
  const n = r.ats.wins + r.ats.losses + r.ats.pushes + r.totals.over + r.totals.under + r.totals.push
  return n > 0
}
