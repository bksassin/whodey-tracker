import type { Game, Schedule, SeasonType } from '@/lib/types'

export type ScheduleItem = { kind: 'game'; game: Game } | { kind: 'bye'; week: number }

/** Games of one phase in date order, with a BYE row inserted at schedule.byeWeek (regular season). */
export function scheduleItems(schedule: Schedule, phase: SeasonType): ScheduleItem[] {
  const games = schedule.games.filter((g) => g.seasonType === phase).sort((a, b) => a.date.localeCompare(b.date))
  const items: ScheduleItem[] = games.map((game) => ({ kind: 'game', game }))
  const bye = schedule.byeWeek
  if (phase === 'reg' && bye && !games.some((g) => g.week === bye)) {
    const at = items.findIndex((i) => i.kind === 'game' && i.game.week > bye)
    items.splice(at === -1 ? items.length : at, 0, { kind: 'bye', week: bye })
  }
  return items
}

/** "New to football" wording for a bye week row (next to the BYE chip). */
export const BYE_PLAIN = 'No game this week: every team gets one week off during the season to rest.'
