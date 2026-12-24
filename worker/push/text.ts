// Plain-English game-alert text: alerts should read like a friend texting you the news, for fans
// who don't follow every football detail. Pure functions, no I/O.
// Shade limits: titles are cut around 40 characters and bodies after about two lines, so the news
// comes first and the time last. Facts come only from ESPN's data (scoring-play type and text,
// score, period, clock); anything that does not parse falls back to ESPN's own text, never a guess.
import type { ScoringPlay } from '../../src/lib/types'

/** "Bengals 14, Panthers 10": always Bengals first. */
export function scoreLine(usName: string, us: number, themName: string, them: number): string {
  return `${usName} ${us}, ${themName} ${them}`
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'
  return `${n}${s}`
}

/** "2nd quarter", "overtime", "2nd overtime"; null for a missing period. */
export function periodName(period: number): string | null {
  if (!Number.isFinite(period) || period < 1) return null
  if (period <= 4) return `${ordinal(period)} quarter`
  return period === 5 ? 'overtime' : `${ordinal(period - 4)} overtime`
}

/** "the 4th", "overtime", "the 2nd overtime" (for "… left in the 4th"). */
function periodShort(period: number): string {
  if (period <= 4) return `the ${ordinal(Math.max(1, period))}`
  return period === 5 ? 'overtime' : `the ${ordinal(period - 4)} overtime`
}

/** "2nd quarter, 4:12" (or just "2nd quarter" without a clock); null without a period. */
export function whenText(period: number, clock: string): string | null {
  const p = periodName(period)
  if (!p) return null
  const c = clock.trim()
  return c ? `${p}, ${c}` : p
}

/** Seconds left on a game clock ("1:58", "0:07", "45.0", "7"); null when it doesn't parse. */
export function parseClock(clock: string | null | undefined): number | null {
  const c = (clock ?? '').trim()
  let m = /^(\d{1,2}):(\d{2})(?:\.\d+)?$/.exec(c)
  if (m) {
    const s = Number(m[2])
    return s < 60 ? Number(m[1]) * 60 + s : null
  }
  m = /^(\d{1,2})(?:\.\d+)?$/.exec(c)
  return m ? Number(m[1]) : null
}

/** 118 → "1:58". */
export function clockText(secs: number): string {
  const s = Math.max(0, Math.floor(secs))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function trimText(s: string, max: number): string {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`
}

const yards = (n: number) => (n === 1 ? '1 yard' : `${n} yards`)
const YD = String.raw`(\d{1,3}) (?:Yds?|Yards?)\.?`
/** A player name as ESPN writes it ("Ja'Marr Chase", "Dexter Lawrence II", "D.J. Reader"). */
const NAME = String.raw`([\p{L}][\p{L}\p{M}.'’\- ]{0,40}?)`
const PASS_RE = new RegExp(`^${NAME} ${YD} pass from ${NAME}$`, 'iu')
const RUSH_RE = new RegExp(`^${NAME} ${YD} (?:Rush|Run)$`, 'iu')
const RETURN_RE = new RegExp(`^${NAME} ${YD} (Interception|Fumble|Kickoff|Punt|Blocked Punt|Blocked Field Goal|Blocked FG|Missed Field Goal|Missed FG) Return$`, 'iu')
const RECOVERY_RE = new RegExp(`^${NAME} (?:${YD} )?Fumble Recovery( in (?:the )?End ?Zone)?$`, 'iu')
const FG_RE = new RegExp(`^${NAME} ${YD} Field Goal$`, 'iu')
const FG_YARDS_RE = /(\d{1,3})[- ]?(?:yds?|yards?)\.? field goal/i

const RETURN_WHAT: Record<string, string> = {
  interception: 'an interception',
  fumble: 'a fumble',
  kickoff: 'a kickoff',
  punt: 'a punt',
  'blocked punt': 'a blocked punt',
  'blocked field goal': 'a blocked field goal',
  'blocked fg': 'a blocked field goal',
  'missed field goal': 'a missed field goal',
  'missed fg': 'a missed field goal',
}

/** "(Evan McPherson Kick)" and friends: a short note only when the try did something notable. */
function tryNote(pat: string | null): string | null {
  if (!pat) return null
  if (/two[- ]point|2[- ]point|2pt/i.test(pat)) return /fail|no good|incomplete|intercept/i.test(pat) ? '2-point try failed.' : 'Plus the 2-point conversion.'
  if (/block/i.test(pat)) return 'Extra point blocked.'
  if (/kick|pat|extra point/i.test(pat) && /fail|no good|miss/i.test(pat)) return 'Extra point missed.'
  return null
}

/** The touchdown itself, from ESPN's text without the try in parentheses; null when it doesn't parse. */
function touchdownDetail(main: string): string | null {
  let m = PASS_RE.exec(main)
  if (m) return `${m[3]!.trim()} to ${m[1]!.trim()}, ${yards(Number(m[2]))}.`
  m = RUSH_RE.exec(main)
  if (m) {
    const n = Number(m[2])
    return n > 0 ? `${m[1]!.trim()} runs it in from ${yards(n)} out.` : `${m[1]!.trim()} runs it in.`
  }
  m = RETURN_RE.exec(main)
  if (m) {
    const what = RETURN_WHAT[m[3]!.toLowerCase()]
    return what ? `${m[1]!.trim()} returns ${what} ${yards(Number(m[2]))}.` : null
  }
  m = RECOVERY_RE.exec(main)
  if (m) return m[3] ? `${m[1]!.trim()} recovers a fumble in the end zone.` : `${m[1]!.trim()} recovers a fumble for the score.`
  return null
}

/**
 * What happened on a scoring play, in plain words. `team` is the scoring team's nickname (null if
 * unknown); the followed team's plays (`isMyTeam`) get an exclamation mark, the opponent's a full stop.
 *   "Touchdown Bengals! Joe Burrow to Ja'Marr Chase, 22 yards."
 *   "Panthers field goal, 41 yards."
 *   "Safety! Bengals get 2 points."
 */
export function describeScoringPlay(play: Pick<ScoringPlay, 'type' | 'text'>, team: string | null, isMyTeam: boolean): string {
  const raw = (play.text ?? '').replace(/\s+/g, ' ').trim()
  const type = (play.type ?? '').trim().toUpperCase()
  const bang = isMyTeam ? '!' : '.'
  const paren = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(raw)
  const main = paren ? paren[1]!.trim() : raw
  const pat = paren ? paren[2]!.trim() : null

  // Safety and defensive conversions first: their text can mention other play types.
  if (type === 'SF' || type === 'SAF' || /\bsafety\b/i.test(raw)) return team ? `Safety${bang} ${team} get 2 points.` : 'Safety, 2 points.'
  if (/defensive/i.test(raw) && /two[- ]point|2[- ]point|conversion|pat/i.test(raw)) {
    return team ? `Defensive 2-point return${bang} ${team} get 2 points.` : 'Defensive 2-point return, 2 points.'
  }

  const fg = FG_RE.exec(main)
  if (fg || type === 'FG') {
    const who = fg ? fg[1]!.trim() : null
    const n = fg ? Number(fg[2]) : Number(FG_YARDS_RE.exec(raw)?.[1] ?? NaN)
    const label = team ? `${team} field goal` : 'Field goal'
    if (!Number.isFinite(n)) return `${label}${bang}`
    return isMyTeam && who ? `${label}! ${who} from ${yards(n)}.` : `${label}, ${yards(n)}.`
  }

  const detail = touchdownDetail(main)
  if (detail || type === 'TD') {
    const head = team ? `Touchdown ${team}${bang}` : 'Touchdown!'
    const rest = detail ? [detail, tryNote(pat)] : [raw ? trimText(raw, 90) : null]
    return [head, ...rest].filter(Boolean).join(' ')
  }

  if (/^(2PT|2P|TPC)$/.test(type) || /two[- ]point conversion/i.test(raw)) {
    return team ? `${team} 2-point conversion${bang}` : '2-point conversion.'
  }
  if (raw) return trimText(raw, 100)
  return team ? `${team} score${bang}` : ''
}

export interface Score {
  us: number
  them: number
}

/** "Bengals take the lead!" / "Panthers take the lead." / "Tie game." when the lead changed, else null. */
export function leadNote(before: Score, after: Score, usName: string, themName: string): string | null {
  const b = Math.sign(before.us - before.them)
  const a = Math.sign(after.us - after.them)
  if (a === b) return null
  if (a > 0) return `${usName} take the lead!`
  if (a < 0) return `${themName} take the lead.`
  return 'Tie game.'
}

/** Body of a score alert: what happened, the lead change if any, then when. */
export function scoreBody(what: string, lead: string | null, when: string | null): string {
  const news = [what, lead].filter(Boolean).join(' ')
  return news && when ? `${news} · ${when}` : news || when || ''
}

/** "Bengals lead by 4 at the break." / "Bengals trail by 4 at the break." / "All tied up at the break." */
export function halftimeBody(usName: string, s: Score): string {
  const d = s.us - s.them
  if (d === 0) return 'All tied up at the break.'
  return `${usName} ${d > 0 ? 'lead' : 'trail'} by ${Math.abs(d)} at the break.`
}

/** "Bengals up 3 with 1:58 left in the 4th." / "… down 3 …" / "Tied with 0:45 left in overtime." */
export function closeBody(usName: string, s: Score, secsLeft: number, period: number): string {
  const d = s.us - s.them
  const left = `with ${clockText(secsLeft)} left in ${periodShort(period)}.`
  if (d === 0) return `Tied ${left}`
  return `${usName} ${d > 0 ? 'up' : 'down'} ${Math.abs(d)} ${left}`
}

/** "Bengals win! 27-20" / "Bengals lose 20-27" / "Tie 20-20". */
export function finalTitle(usName: string, s: Score): string {
  if (s.us > s.them) return `${usName} win! ${s.us}-${s.them}`
  if (s.us < s.them) return `${usName} lose ${s.us}-${s.them}`
  return `Tie ${s.us}-${s.them}`
}
