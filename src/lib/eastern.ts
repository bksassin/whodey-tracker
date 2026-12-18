// Convert an America/New_York wall-clock date+time to a UTC instant without Intl/tzdata.
// Used by the nflverse adapter (games.csv gives gameday + gametime in Eastern, 24 h).
// US rules since 2007: EDT (UTC-4) from the second Sunday of March 02:00 local until the
// first Sunday of November 02:00 local; EST (UTC-5) otherwise. The ambiguous 01:00-01:59
// hour on the November change day is treated as EDT (first occurrence). No NFL game is
// scheduled in either transition hour.

function nthSundayOfMonth(year: number, month0: number, n: number): number {
  const firstDow = new Date(Date.UTC(year, month0, 1)).getUTCDay() // 0 = Sunday
  const firstSunday = 1 + ((7 - firstDow) % 7)
  return firstSunday + (n - 1) * 7
}

/** Is this Eastern wall-clock time in daylight saving time? month1 is 1-12. */
export function isEasternDst(year: number, month1: number, day: number, hour: number): boolean {
  if (month1 < 3 || month1 > 11) return false
  if (month1 > 3 && month1 < 11) return true
  if (month1 === 3) {
    const start = nthSundayOfMonth(year, 2, 2)
    return day > start || (day === start && hour >= 2)
  }
  // November
  const end = nthSundayOfMonth(year, 10, 1)
  return day < end || (day === end && hour < 2)
}

/** Offset of Eastern wall-clock time from UTC in hours (-4 or -5). */
export function easternOffsetHours(year: number, month1: number, day: number, hour: number): -4 | -5 {
  return isEasternDst(year, month1, day, hour) ? -4 : -5
}

/**
 * `easternToUtcIso('2026-12-20', '13:00')` → '2026-12-20T18:00:00.000Z'.
 * Missing/invalid time defaults to 00:00 Eastern (caller should mark timeValid false).
 */
export function easternToUtcIso(gameday: string, gametime: string | null | undefined): string {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(gameday.trim())
  if (!dm) throw new Error(`bad gameday: ${gameday}`)
  const [y, mo, d] = [Number(dm[1]), Number(dm[2]), Number(dm[3])]
  const tm = /^(\d{1,2}):(\d{2})/.exec((gametime ?? '').trim())
  const h = tm ? Number(tm[1]) : 0
  const mi = tm ? Number(tm[2]) : 0
  const off = easternOffsetHours(y, mo, d, h)
  return new Date(Date.UTC(y, mo - 1, d, h - off, mi)).toISOString()
}
