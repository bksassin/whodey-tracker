import type { SeasonType } from '@/lib/types'

export interface ScheduleSearch {
  season?: number
  phase?: SeasonType
  /** Week the list is scrolled to (within `phase`). Absent = jump to the next game. */
  week?: number
}

const PHASES = ['pre', 'reg', 'post'] as const

function int(v: unknown): number {
  return typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number.parseInt(v, 10) : NaN
}

/** Validates /schedule search params; anything malformed is dropped rather than thrown. */
export function parseScheduleSearch(s: Record<string, unknown>): ScheduleSearch {
  const season = int(s.season)
  const week = int(s.week)
  return {
    season: Number.isInteger(season) && season >= 1990 && season <= 2100 ? season : undefined,
    phase: PHASES.includes(s.phase as SeasonType) ? (s.phase as SeasonType) : undefined,
    week: Number.isInteger(week) && week >= 0 && week <= 25 ? week : undefined,
  }
}

export interface WeekBox {
  week: number
  top: number
  bottom: number
}

/** The week whose row covers (or is nearest to) the line `y` (viewport px). Null when there are no rows. */
export function weekAt(rows: readonly WeekBox[], y: number): number | null {
  let best: WeekBox | null = null
  let bestDist = Infinity
  for (const r of rows) {
    const dist = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0
    if (dist < bestDist) {
      best = r
      bestDist = dist
    }
  }
  return best?.week ?? null
}
