// Mapping helpers shared by ESPN and nflverse adapters.
import type { Broadcast, GameStatus, SeasonType, TeamRef } from '../../src/lib/types'
import { teamById, teamByAbbr, teamRef } from '../../src/lib/teams'
import { arr, str, type Raw } from './util'

export function statusFromEspn(name: string | null, state: string | null): GameStatus {
  switch (name) {
    case 'STATUS_SCHEDULED':
      return 'scheduled'
    case 'STATUS_IN_PROGRESS':
      return 'in_progress'
    case 'STATUS_HALFTIME':
      return 'halftime'
    case 'STATUS_END_PERIOD':
      return 'end_period'
    case 'STATUS_DELAYED':
    case 'STATUS_RAIN_DELAY':
      return 'delayed'
    case 'STATUS_FINAL':
    case 'STATUS_FINAL_OVERTIME':
      return 'final'
    case 'STATUS_POSTPONED':
      return 'postponed'
    case 'STATUS_CANCELED':
    case 'STATUS_CANCELLED':
      return 'canceled'
    case 'STATUS_SUSPENDED':
      return 'suspended'
  }
  // Unknown name: fall back on state so a live game is never shown as "unknown".
  if (state === 'in') return 'in_progress'
  return 'unknown'
}

export function stateFromEspn(state: string | null, status: GameStatus): 'pre' | 'in' | 'post' {
  if (state === 'pre' || state === 'in' || state === 'post') return state
  if (status === 'final' || status === 'canceled') return 'post'
  if (status === 'in_progress' || status === 'halftime' || status === 'end_period' || status === 'delayed') return 'in'
  return 'pre'
}

export function seasonTypeFromNumber(n: number | null): SeasonType | 'off' | null {
  if (n === 1) return 'pre'
  if (n === 2) return 'reg'
  if (n === 3) return 'post'
  if (n === 4) return 'off'
  return null
}

const POST_LABELS = ['Wild Card', 'Divisional Round', 'Conference Championship', 'Super Bowl']

/**
 * Human week label. ESPN preseason numbering: week 1 = Hall of Fame Weekend, week 2 =
 * "Preseason Week 1" (verified in calendar + schedule samples), so prefer ESPN's own text.
 * Postseason: 1..4 = WC, Div, Conf, SB; if ESPN ever inserts a Pro Bowl week its text wins.
 */
export function weekLabel(type: SeasonType, week: number, espnText?: string | null): string {
  const t = espnText?.trim()
  if (t && /pro bowl/i.test(t)) return 'Pro Bowl'
  if (type === 'pre') {
    if (t) return t
    return week <= 1 ? 'Hall of Fame Weekend' : `Preseason Week ${week - 1}`
  }
  if (type === 'post') {
    if (t && !/^week \d+$/i.test(t)) return t.replace(/^Conference Championships$/, 'Conference Championship')
    return POST_LABELS[week - 1] ?? (week >= 5 ? 'Super Bowl' : `Postseason Week ${week}`)
  }
  return `Week ${week}`
}

export function teamFromEspn(t: Raw): TeamRef {
  const id = str(t?.id)
  const known = id ? teamById(id) : undefined
  if (known) return teamRef(known)
  const abbr = str(t?.abbreviation) ?? '???'
  const byAbbr = teamByAbbr(abbr)
  if (byAbbr) return teamRef(byAbbr)
  const location = str(t?.location) ?? ''
  const name = str(t?.name) ?? str(t?.nickname) ?? str(t?.shortDisplayName) ?? abbr
  return { id: id ?? abbr, abbr, name, location, displayName: str(t?.displayName) ?? `${location} ${name}`.trim() }
}

/**
 * ESPN broadcasts, either `{type:{shortName}, market:{type}, media:{shortName}}` (schedule/summary)
 * or `{market:'national', names:[...]}` (scoreboard). Local (Home/Away) preseason listings are kept
 * only for the followed team's own side (`teamSide`).
 */
export function broadcastsFromEspn(list: unknown, teamSide: 'home' | 'away' | null, opponentName?: string): Broadcast[] {
  const out: Broadcast[] = []
  const seen = new Set<string>()
  for (const b of arr(list)) {
    const marketType = (str(b?.market?.type) ?? str(b?.market) ?? 'national').toLowerCase()
    if ((marketType === 'home' || marketType === 'away') && teamSide && marketType !== teamSide) continue
    const kindRaw = (str(b?.type?.shortName) ?? '').toLowerCase()
    const kind: Broadcast['kind'] =
      kindRaw === 'tv' ? 'tv' : kindRaw === 'streaming' ? 'streaming' : kindRaw === 'radio' ? 'radio' : 'unknown'
    const names = [str(b?.media?.shortName) ?? str(b?.station) ?? null, ...arr(b?.names).map(str)].filter(
      (n): n is string => !!n,
    )
    for (const network of names.slice(0, b?.media?.shortName ? 1 : undefined)) {
      if (seen.has(network)) continue
      // ESPN tags both clubs' preseason networks as market "Home"; drop the opponent's (e.g. "Lions TV Network").
      if (opponentName && /tv network/i.test(network) && network.toLowerCase().includes(opponentName.toLowerCase())) continue
      seen.add(network)
      out.push({ network, kind: kind === 'unknown' && b?.names ? 'tv' : kind })
    }
  }
  return out
}

export function streakText(n: number | null): string | null {
  if (n === null || n === 0) return null
  return n > 0 ? `W${n}` : `L${-n}`
}
