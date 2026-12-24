import type { StandingRow } from '@/lib/types'

/** .692 style; 1.000 for a perfect record. */
export function fmtPct(p: number): string {
  if (!Number.isFinite(p)) return '—'
  const s = p.toFixed(3)
  return s.startsWith('0') ? s.slice(1) : s
}

export function fmtRecord(r: Pick<StandingRow, 'wins' | 'losses' | 'ties'>): string {
  return `${r.wins}-${r.losses}-${r.ties}`
}

/** The row is `teamId`'s (the followed team: get it from useMyTeam()). */
export const isTeamRow = (r: StandingRow, teamId: string) => r.team.id === teamId
export const isEliminated = (r: StandingRow) => r.clincher?.code === 'e'

/** FPI percentage (0-100) as "87%"; "<1%" / ">99%" at the edges; "—" when unknown. */
export function fmtOdds(p: number | null | undefined): string {
  if (p == null || !Number.isFinite(p)) return '—'
  if (p > 0 && p < 0.5) return '<1%'
  if (p < 100 && p > 99.5) return '>99%'
  return `${Math.round(p)}%`
}
