import type { StandingRow } from '@/lib/types'
import { BENGALS_ID } from '@/lib/teams'

/** .692 style; 1.000 for a perfect record. */
export function fmtPct(p: number): string {
  if (!Number.isFinite(p)) return '—'
  const s = p.toFixed(3)
  return s.startsWith('0') ? s.slice(1) : s
}

export function fmtRecord(r: Pick<StandingRow, 'wins' | 'losses' | 'ties'>): string {
  return `${r.wins}-${r.losses}-${r.ties}`
}

export const isBengals = (r: StandingRow) => r.team.id === BENGALS_ID
export const isEliminated = (r: StandingRow) => r.clincher?.code === 'e'
