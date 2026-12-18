import type { LiveGame } from '@/lib/types'

/**
 * Field-position convention (derived from the fixtures' real plays and situation):
 *
 *  - The drawing is a fixed schematic: AWAY end zone on the LEFT, HOME end zone on the RIGHT
 *    (FieldGraphic's own convention). It does not flip when teams change ends each quarter.
 *  - `situation.yardsToEndzone` is the distance to the goal line the offense is attacking.
 *    The home team attacks the away (left) goal line, so ballOn = yardsToEndzone and it drives
 *    'left'. The away team attacks the home (right) goal line, so ballOn = 100 - yardsToEndzone
 *    and it drives 'right'.
 *  - Fallback when yardsToEndzone is missing: `situation.yardLine` is 0..100 measured from the
 *    HOME goal line (fixture: CIN (home) ball, 1st & Goal at KC 1 => yardLine 99,
 *    yardsToEndzone 1), so ballOn = 100 - yardLine.
 *  - First-down line = ballOn moved `distance` yards toward the attacked goal, omitted on
 *    goal-to-go or when it would fall in the end zone.
 */
export interface FieldPosition {
  ballOn: number | null
  possessionDir: 'left' | 'right' | null
  firstDownAt: number | null
  possessionAbbr: string | null
  redZone: boolean
}

export function fieldPosition(live: LiveGame): FieldPosition {
  const s = live.situation
  const empty: FieldPosition = { ballOn: null, possessionDir: null, firstDownAt: null, possessionAbbr: null, redZone: false }
  if (!s || live.state !== 'in') return empty
  const pid = s.possessionTeamId
  const homeHas = pid === live.home.id
  const awayHas = pid === live.away.id
  const possessionDir: FieldPosition['possessionDir'] = homeHas ? 'left' : awayHas ? 'right' : null
  let ballOn: number | null = null
  if (s.yardsToEndzone != null && possessionDir) {
    ballOn = possessionDir === 'left' ? s.yardsToEndzone : 100 - s.yardsToEndzone
  } else if (s.yardLine != null) {
    ballOn = 100 - s.yardLine
  }
  let firstDownAt: number | null = null
  const goalToGo = /goal/i.test(s.downDistanceText ?? '')
  if (ballOn != null && possessionDir && s.distance != null && s.distance > 0 && !goalToGo) {
    const fd = possessionDir === 'left' ? ballOn - s.distance : ballOn + s.distance
    if (fd > 0 && fd < 100) firstDownAt = fd
  }
  return {
    ballOn,
    possessionDir,
    firstDownAt,
    possessionAbbr: homeHas ? live.home.abbr : awayHas ? live.away.abbr : null,
    redZone: s.isRedZone,
  }
}

export function teamAbbr(live: Pick<LiveGame, 'home' | 'away'>, teamId: string | null | undefined): string {
  if (teamId === live.home.id) return live.home.abbr
  if (teamId === live.away.id) return live.away.abbr
  return ''
}

export function ordinal(n: number): string {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`
}

export function periodLabel(p: number): string {
  return p <= 4 ? `Q${p}` : p === 5 ? 'OT' : `${p - 4}OT`
}
