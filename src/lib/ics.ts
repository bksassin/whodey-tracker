// Calendar export (.ics) for Bengals games. Pure string generation via the `ics` package;
// the download helper is the only browser-specific part.
import { createEvents, type DateArray, type EventAttributes } from 'ics'
import type { Game } from './types'
import { EASTERN, dayKey } from './time'

export const ICS_PRODUCT_ID = 'whodeytracker/ics'
export const UNOFFICIAL_NOTICE =
  'Who Dey Tracker is an independent, unofficial fan app. Not affiliated with the Cincinnati Bengals or the NFL. Kickoff times and networks can change; check official sources.'

const DURATION = { hours: 3, minutes: 15 } as const

export function gameUid(game: Game): string {
  return `cg-${game.id}@whodeytracker`
}

export function gameTitle(game: Game): string {
  const opp = game.opponent.name || game.opponent.displayName
  const base = `Bengals ${game.isHome || game.neutralSite ? 'vs' : 'at'} ${opp}`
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

export function gameToEvent(game: Game, now: number = Date.now()): EventAttributes {
  const networks = game.broadcasts.map((b) => b.network).filter(Boolean)
  const description = [
    `${game.weekLabel}${game.season ? ` · ${game.season} season` : ''}`,
    networks.length ? `TV/stream: ${networks.join(', ')}` : 'Network: not announced yet',
    game.status === 'postponed' ? 'Status: postponed' : game.status === 'canceled' ? 'Status: canceled' : null,
    '',
    UNOFFICIAL_NOTICE,
  ]
    .filter((l) => l !== null)
    .join('\n')

  const common = {
    uid: gameUid(game),
    title: gameTitle(game),
    description,
    location: venueText(game),
    productId: ICS_PRODUCT_ID,
    status: game.status === 'canceled' ? ('CANCELLED' as const) : game.timeValid ? ('CONFIRMED' as const) : ('TENTATIVE' as const),
    categories: ['Bengals', 'NFL'],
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

export function buildIcs(games: Game[], opts: { calName?: string; now?: number } = {}): string {
  const now = opts.now ?? Date.now()
  const { error, value } = createEvents(
    games.map((g) => gameToEvent(g, now)),
    {
      productId: ICS_PRODUCT_ID,
      calName: opts.calName ?? 'Bengals games (Who Dey Tracker, unofficial)',
    },
  )
  if (error || !value) throw error ?? new Error('Could not build calendar file')
  return value
}

export function icsFileName(games: Game[], season?: number): string {
  if (games.length === 1) {
    const g = games[0]!
    const wk = g.weekLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    return `bengals-${g.season}-${wk}-${g.opponent.abbr.toLowerCase()}.ics`
  }
  return `bengals-${season ?? games[0]?.season ?? 'season'}-schedule.ics`
}

/** Trigger a browser download of an .ics file. */
export function downloadIcs(games: Game[], season?: number): void {
  const text = buildIcs(games, {
    calName: season ? `Bengals ${season} (Who Dey Tracker, unofficial)` : undefined,
  })
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = icsFileName(games, season)
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
