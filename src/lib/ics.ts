// Calendar export (.ics) for the followed team's games. Pure string generation via the `ics` package;
// the download helper is the only browser-specific part.
import { createEvents, type DateArray, type EventAttributes } from 'ics'
import type { Game } from './types'
import { EASTERN, dayKey } from './time'
import { APP_NAME } from './config'
import { teamProfile } from './teams'

export const ICS_PRODUCT_ID = 'firstdown/ics'
const notice = (teamId?: string) =>
  `${APP_NAME} is an independent, unofficial fan app. Not affiliated with the ${teamProfile(teamId).team.displayName} or the NFL. Kickoff times and networks can change; check official sources.`

const DURATION = { hours: 3, minutes: 15 } as const

/** Never shown. Kept from Who Dey Tracker: a new suffix would duplicate events in calendars that already have them. */
export function gameUid(game: Game): string {
  return `cg-${game.id}@whodeytracker`
}

export function gameTitle(game: Game, teamId?: string): string {
  const opp = game.opponent.name || game.opponent.displayName
  const base = `${teamProfile(teamId).team.name} ${game.isHome || game.neutralSite ? 'vs' : 'at'} ${opp}`
  return game.timeValid ? base : `${base} (time TBD)`
}

function venueText(game: Game): string | undefined {
  const v = game.venue
  if (!v) return undefined
  return [v.name, [v.city, v.state].filter(Boolean).join(', ')].filter(Boolean).join(', ') || undefined
}

function dateArray(key: string): DateArray {
  const [y, m, d] = key.split('-').map((n) => Number.parseInt(n, 10)) as [number, number, number]
  return [y, m, d]
}

function nextDay([y, m, d]: DateArray): DateArray {
  const t = new Date(Date.UTC(y, m - 1, d + 1))
  return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]
}

export function gameToEvent(game: Game, now: number = Date.now(), teamId?: string): EventAttributes {
  const networks = game.broadcasts.map((b) => b.network).filter(Boolean)
  const description = [
    `${game.weekLabel}${game.season ? ` · ${game.season} season` : ''}`,
    networks.length ? `TV/stream: ${networks.join(', ')}` : 'Network: not announced yet',
    game.status === 'postponed' ? 'Status: postponed' : game.status === 'canceled' ? 'Status: canceled' : null,
    '',
    notice(teamId),
  ]
    .filter((l) => l !== null)
    .join('\n')

  const common = {
    uid: gameUid(game),
    title: gameTitle(game, teamId),
    description,
    location: venueText(game),
    productId: ICS_PRODUCT_ID,
    status: game.status === 'canceled' ? ('CANCELLED' as const) : game.timeValid ? ('CONFIRMED' as const) : ('TENTATIVE' as const),
    categories: [teamProfile(teamId).team.name, 'NFL'],
    timestamp: now,
  }

  if (!game.timeValid) {
    // Unconfirmed kickoff: the date is an Eastern calendar day (ESPN uses a midnight-ET placeholder).
    const start = dateArray(dayKey(game.date, EASTERN))
    return { ...common, start, end: nextDay(start), transp: 'TRANSPARENT' }
  }
  return {
    ...common,
    start: Date.parse(game.date),
    startInputType: 'utc',
    startOutputType: 'utc',
    duration: { ...DURATION },
    busyStatus: 'BUSY',
  }
}

export function buildIcs(games: Game[], opts: { calName?: string; now?: number; teamId?: string } = {}): string {
  const now = opts.now ?? Date.now()
  const { error, value } = createEvents(
    games.map((g) => gameToEvent(g, now, opts.teamId)),
    {
      productId: ICS_PRODUCT_ID,
      calName: opts.calName ?? `${teamProfile(opts.teamId).team.name} games (${APP_NAME}, unofficial)`,
    },
  )
  if (error || !value) throw error ?? new Error('Could not build calendar file')
  return value
}

export function icsFileName(games: Game[], season?: number, teamId?: string): string {
  const name = teamProfile(teamId).team.name.toLowerCase()
  if (games.length === 1) {
    const g = games[0]!
    const wk = g.weekLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    return `${name}-${g.season}-${wk}-${g.opponent.abbr.toLowerCase()}.ics`
  }
  return `${name}-${season ?? games[0]?.season ?? 'season'}-schedule.ics`
}

/** Trigger a browser download of an .ics file. */
export function downloadIcs(games: Game[], season?: number, teamId?: string): void {
  const text = buildIcs(games, {
    teamId,
    calName: season ? `${teamProfile(teamId).team.name} ${season} (${APP_NAME}, unofficial)` : undefined,
  })
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = icsFileName(games, season, teamId)
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
