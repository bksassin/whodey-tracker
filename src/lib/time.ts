// All upstream times are ISO UTC. We only ever format, never parse local strings.
export const EASTERN = 'America/New_York'

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || EASTERN
  } catch {
    return EASTERN
  }
}

export function fmtTime(iso: string | Date, tz: string): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(d)
}

/** Short zone name as people there write it: ET zones "EST", Sydney "AEDT", Berlin "CET"; "GMT-3" where no common short name exists. */
export function zoneName(d: Date, tz: string): string {
  let name = ''
  // US English only knows US names and says "GMT+11" for Sydney; Australian and British English know the rest.
  for (const locale of ['en-US', 'en-AU', 'en-GB']) {
    name = new Intl.DateTimeFormat(locale, { timeZone: tz, timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value ?? name
    if (name && !/^(GMT|UTC)[+-]/.test(name)) return name
  }
  return name || tz
}

export function fmtTimeWithZone(iso: string | Date, tz: string): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return `${fmtTime(d, tz)} ${zoneName(d, tz)}`
}

export function fmtDate(iso: string | Date, tz: string, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: tz, ...opts }).format(d)
}

export function fmtDateLong(iso: string | Date, tz: string): string {
  return fmtDate(iso, tz, { weekday: 'long', month: 'long', day: 'numeric' })
}

/** Calendar day key (YYYY-MM-DD) of an instant in a given zone. */
export function dayKey(iso: string | Date, tz: string): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function isSameDay(a: string | Date, b: string | Date, tz: string): boolean {
  return dayKey(a, tz) === dayKey(b, tz)
}

export interface Countdown {
  totalMs: number
  days: number
  hours: number
  minutes: number
  seconds: number
}

export function countdownTo(iso: string, now: number = Date.now()): Countdown {
  const totalMs = Math.max(0, new Date(iso).getTime() - now)
  const s = Math.floor(totalMs / 1000)
  return {
    totalMs,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  }
}

export function fmtCountdown(c: Countdown): string {
  if (c.days > 0) return `${c.days}d ${c.hours}h ${c.minutes}m`
  if (c.hours > 0) return `${c.hours}h ${c.minutes}m ${c.seconds.toString().padStart(2, '0')}s`
  return `${c.minutes}m ${c.seconds.toString().padStart(2, '0')}s`
}

export function fmtAgo(iso: string, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export function clockLabel(period: number, clock: string, status: string): string {
  if (status === 'halftime') return 'Halftime'
  if (status === 'final') return 'Final'
  const p = period <= 4 ? `Q${period}` : period === 5 ? 'OT' : `${period - 4}OT`
  if (status === 'end_period') return `End ${p}`
  return `${p} ${clock}`
}

export const MS = { second: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000 } as const

/** Whole calendar days from `now` to `iso` in `tz` (0 = same day; negative = past). */
export function calendarDaysUntil(iso: string | Date, now: number | Date, tz: string): number {
  const key = (d: string | Date) => {
    const [y = 0, m = 1, dd = 1] = dayKey(d, tz).split('-').map(Number)
    return Date.UTC(y, m - 1, dd)
  }
  return Math.round((key(iso) - key(typeof now === 'number' ? new Date(now) : now)) / MS.day)
}

/** "Today", "Tomorrow", "In 5 days" (calendar days in `tz`); null once the day has passed. */
export function relativeDayText(iso: string | Date, now: number | Date, tz: string): string | null {
  const n = calendarDaysUntil(iso, now, tz)
  if (n < 0) return null
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  return `In ${n} days`
}
