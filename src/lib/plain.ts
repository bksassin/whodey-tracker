// "New to football" mode: plain-English text built only from data the app already has
// (ESPN situation, plays, scoring plays). Deterministic, no network, no guessing beyond the data:
// ESPN's own play text is always shown next to anything produced here.
import type { AtsResult, LiveGame, OddsLine, Play, ScoringPlay, Situation, TeamRef, TotalResult } from './types'
import { teamByAbbr, teamById as leagueTeamById, teamProfile } from './teams'
import { penaltyByName, type GlossaryId } from './glossary'

// ---------------------------------------------------------------- small helpers

export function ordinal(n: number): string {
  const r100 = n % 100
  if (r100 >= 11 && r100 <= 13) return `${n}th`
  const r = n % 10
  return r === 1 ? `${n}st` : r === 2 ? `${n}nd` : r === 3 ? `${n}rd` : `${n}th`
}

export function yardsText(n: number): string {
  return `${n} yard${n === 1 ? '' : 's'}`
}

export function pointsText(n: number): string {
  return `${n} point${n === 1 ? '' : 's'}`
}

/** "Chiefs’", "Bengals’". Every NFL nickname is plural, but keep a fallback. */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`
}

/** "1st quarter", "overtime", "2nd overtime". */
export function periodWords(period: number): string {
  if (period <= 4) return `${ordinal(Math.max(1, period))} quarter`
  return period === 5 ? 'overtime' : `${ordinal(period - 4)} overtime`
}

/** "12:34" → 754 seconds; null when not a clock. */
export function clockSeconds(clock: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec((clock ?? '').trim())
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

type Teams = Pick<LiveGame, 'home' | 'away'>

function teamById(live: Teams, id: string | null | undefined): TeamRef | null {
  if (!id) return null
  return id === live.home.id ? live.home : id === live.away.id ? live.away : null
}

function otherTeam(live: Teams, t: TeamRef): TeamRef {
  return t.id === live.home.id ? live.away : live.home
}

// ---------------------------------------------------------------- down & distance

export interface PlainDown {
  /** "3rd down: 7 yards to go". */
  headline: string
  /** What this down usually means, e.g. "Last try before they usually punt or kick." */
  hint: string
  goalToGo: boolean
}

/** Field-goal range, roughly: a kick of 54 yards or less (the kick is about 17 yards longer than the distance to the end zone). */
const FIELD_GOAL_RANGE = 37

export function plainDownDistance(
  s: Pick<Situation, 'down' | 'distance'> & Partial<Pick<Situation, 'downDistanceText' | 'yardsToEndzone'>>,
): PlainDown | null {
  const down = s.down
  if (down == null || down < 1 || down > 4) return null
  const text = s.downDistanceText ?? ''
  const ytez = s.yardsToEndzone ?? null
  const goalToGo = /goal/i.test(text) || (ytez != null && s.distance != null && ytez <= 10 && s.distance >= ytez)
  const inches = /inches/i.test(text) || s.distance === 0
  const d = s.distance

  if (goalToGo) {
    const headline = ytez != null ? `${ordinal(down)} down: ${yardsText(ytez)} from a touchdown` : `${ordinal(down)} down: goal to go`
    const hint =
      down === 1
        ? 'Right by the end zone: 4 tries to score a touchdown.'
        : down === 2
          ? '3 tries left to get into the end zone.'
          : down === 3
            ? '2 tries left to get into the end zone, or they may kick a field goal.'
            : 'Last try: go for the touchdown or kick a field goal for 3.'
    return { headline, hint, goalToGo }
  }

  const togo = inches ? 'inches to go' : d != null ? `${yardsText(d)} to go` : 'to go'
  const need = inches ? 'Needs just inches' : d != null ? `Needs ${d} more yard${d === 1 ? '' : 's'}` : 'Needs a few more yards'
  const headline = `${ordinal(down)} down: ${togo}`
  let hint: string
  if (down === 1) hint = d != null && !inches ? `A fresh set of downs: 4 tries to gain ${yardsText(d)}.` : 'A fresh set of downs: 4 tries to gain 10 yards.'
  else if (down === 2) hint = `${need} for a fresh set of downs.`
  else if (down === 3) hint = `${need} for a fresh set of downs. Come up short and they usually punt or kick.`
  else if (ytez == null) hint = 'Last try before they usually punt or kick.'
  else if (ytez <= FIELD_GOAL_RANGE) hint = 'Last try. From here teams usually kick a field goal, or go for it.'
  else hint = 'Last try before they usually punt. If they go for it and miss, the other team gets the ball here.'
  return { headline, hint, goalToGo }
}

/** Play-list version of ESPN's "3rd & 4 at KC 41": "3rd down, 4 to go · at KC 41". Unknown text is returned as-is. */
export function plainDownText(text: string | null | undefined): string | null {
  if (!text) return null
  const m = /^(1st|2nd|3rd|4th)\s*&\s*(goal|inches|\d+)(?:\s+at\s+(.+))?$/i.exec(text.trim())
  if (!m) return text
  const what = /goal/i.test(m[2]!) ? 'goal to go' : /inches/i.test(m[2]!) ? 'inches to go' : `${m[2]} to go`
  return `${m[1]} down, ${what}${m[3] ? ` · at ${m[3]}` : ''}`
}

// ---------------------------------------------------------------- field position & possession

/**
 * Yards the offense still needs to score. Uses ESPN's yardsToEndzone, else reads the spot
 * ("KC 35": the offense's own 35 when it is the offense's abbreviation).
 */
export function yardsToScore(s: Pick<Situation, 'yardsToEndzone' | 'possessionText' | 'downDistanceText'>, offense: TeamRef | null): number | null {
  if (s.yardsToEndzone != null) return s.yardsToEndzone
  const spot = s.possessionText ?? (s.downDistanceText ? /\bat\s+(.+)$/i.exec(s.downDistanceText)?.[1] : null)
  const m = spot ? /^(?:([A-Z]{2,4})\s+)?(\d{1,2})$/.exec(spot.trim()) : null
  if (!m) return null
  const n = Number(m[2])
  if (n === 50) return 50
  if (!m[1] || !offense) return null
  return m[1] === offense.abbr ? 100 - n : n
}

/** "at their own 35, 65 yards from the end zone" · "in the red zone, 15 yards from the end zone" · "on the Chiefs’ side, 40 yards from the end zone". */
export function plainFieldPosition(ytez: number, defenseName: string): string | null {
  if (!Number.isFinite(ytez) || ytez <= 0 || ytez >= 100) return null
  const far = yardsText(ytez)
  if (ytez > 50) return `at their own ${100 - ytez}, ${far} from the end zone`
  if (ytez === 50) return 'at midfield, 50 yards from the end zone'
  if (ytez <= 20) return `in the red zone, ${far} from the end zone`
  return `on the ${possessive(defenseName)} side, ${far} from the end zone`
}

/** "Bengals have the ball in the red zone, 15 yards from the end zone." (null when nobody has the ball). */
export function plainPossession(live: Pick<LiveGame, 'home' | 'away' | 'situation' | 'state'>): string | null {
  const s = live.situation
  if (live.state !== 'in' || !s) return null
  const offense = teamById(live, s.possessionTeamId)
  if (!offense) return null
  const ytez = yardsToScore(s, offense)
  const where = ytez != null ? plainFieldPosition(ytez, otherTeam(live, offense).name) : null
  return `${offense.name} have the ball${where ? ` ${where}` : ''}.`
}

// ---------------------------------------------------------------- one-line game status

type StatusInput = Pick<LiveGame, 'state' | 'status' | 'period' | 'clock' | 'home' | 'away' | 'homeScore' | 'awayScore' | 'situation' | 'overtime'>

/**
 * "Bengals lead by 7 in the 3rd quarter and have the ball." · "Bengals trail by 3 with 2:00 left in the 4th."
 * · "Tied at halftime." · "Bengals won by 3 in overtime." Null before kickoff and for postponed/canceled games.
 * Told from `focusId`'s side (the followed team) when that team is playing, else from the leader's side.
 */
export function liveStatusSentence(live: StatusInput, focusId: string): string | null {
  if (live.state === 'pre' || live.status === 'postponed' || live.status === 'canceled') return null
  const focus = teamById(live, focusId)
  const hs = live.homeScore
  const as = live.awayScore
  const leader = hs > as ? live.home : as > hs ? live.away : null
  const subject = focus ?? leader ?? live.home
  const mine = subject.id === live.home.id ? hs : as
  const theirs = subject.id === live.home.id ? as : hs
  const margin = Math.abs(mine - theirs)
  const ot = live.overtime || live.period > 4

  if (live.state === 'post') {
    if (margin === 0) return `Final: tied ${hs}–${as}${ot ? ' after overtime' : ''}.`
    return `${subject.name} ${mine > theirs ? 'won' : 'lost'} by ${margin}${ot ? ' in overtime' : ''}.`
  }

  // When in the game.
  let when: string
  const secs = clockSeconds(live.clock)
  if (live.status === 'halftime') when = 'at halftime'
  else if (live.status === 'end_period') {
    when =
      live.period === 2
        ? 'at halftime'
        : live.period === 4 && margin === 0
          ? 'after four quarters, with overtime next'
          : `at the end of the ${periodWords(live.period)}`
  } else if (live.period === 2 && secs != null && secs <= 120) when = `with ${live.clock} left before halftime`
  else if (live.period === 4 && secs != null && secs <= 300) when = `with ${live.clock} left in the 4th`
  else if (live.period >= 5 && secs != null) when = `with ${live.clock} left in ${periodWords(live.period)}`
  else when = `in the ${periodWords(live.period)}`

  const pre = live.status === 'delayed' ? 'Play is paused for a delay. ' : ''
  const ballTeam = live.status === 'in_progress' || live.status === 'delayed' ? teamById(live, live.situation?.possessionTeamId) : null

  let score: string
  if (margin === 0) score = hs === 0 ? `No score yet ${when}` : `Tied ${when}`
  else score = `${subject.name} ${mine > theirs ? 'lead' : 'trail'} by ${margin} ${when}`

  if (!ballTeam) return `${pre}${score}.`
  if (margin !== 0 && ballTeam.id === subject.id) return `${pre}${score} and have the ball.`
  return `${pre}${score}. ${ballTeam.name} have the ball.`
}

// ---------------------------------------------------------------- plays

export type PlayKind =
  | 'touchdown'
  | 'field-goal'
  | 'missed-field-goal'
  | 'extra-point'
  | 'two-point'
  | 'safety'
  | 'interception'
  | 'fumble-lost'
  | 'fumble-kept'
  | 'sack'
  | 'punt'
  | 'kickoff'
  | 'penalty'
  | 'turnover-on-downs'
  | 'first-down'
  | 'timeout'
  | 'two-minute-warning'

export type PlayTone = 'score' | 'turnover' | 'flag' | 'info'

export interface PlainPlay {
  kind: PlayKind
  /** Short tag, e.g. "Touchdown", "Penalty". */
  label: string
  /** "+6", "+3"; null when no points. */
  points: string | null
  /** One plain sentence (or two). */
  line: string
  tone: PlayTone
  /** Glossary entry for the tag. */
  term: GlossaryId | null
}

export interface PenaltyInfo {
  /** Team abbreviation as ESPN wrote it ("KC"), null when not stated. */
  team: string | null
  /** ESPN's name ("Defensive Pass Interference"). */
  name: string | null
  yards: number | null
  declined: boolean
  offsetting: boolean
  /** The play itself was wiped out ("No Play"). */
  noPlay: boolean
}

/** Reads ESPN penalty text: "PENALTY on KC-K.Fulton, Defensive Pass Interference, 15 yards, enforced at KC 16 - No Play." */
export function parsePenalty(text: string): PenaltyInfo | null {
  const offsetting = /offsetting|penalties offset/i.test(text)
  const m = /PENALTY on ([A-Z]{2,4})\b[^,]*,\s*([^,]+?)\s*(?:,\s*(\d+)\s*yards?|,?\s*(declined))/i.exec(text)
  if (!m && !offsetting) return null
  const declined = !!m?.[4] || /\bdeclined\b/i.test(text)
  return {
    team: m?.[1] ?? null,
    name: m?.[2]?.trim() ?? null,
    yards: m?.[3] ? Number(m[3]) : null,
    declined,
    offsetting,
    noPlay: /no play/i.test(text) || /nullified/i.test(text),
  }
}

function penaltyLine(p: PenaltyInfo, teams: TeamRef[] | undefined): string {
  if (p.offsetting) return 'Flags on both teams cancel out, and the down is played again.'
  const team = p.team ? (teams?.find((t) => t.abbr === p.team) ?? teamByAbbr(p.team)) : undefined
  const who = team ? `the ${team.name}` : (p.team ?? 'a team')
  const entry = p.name ? penaltyByName(p.name) : null
  const what = p.name ? ` for ${p.name.toLowerCase()}` : ''
  const why = entry ? `: ${entry.plain}` : ''
  if (p.declined) return `Flag on ${who}${what}${why}. The other team declined it and kept the result of the play.`
  const yards = p.yards != null ? ` ${yardsText(p.yards)}.` : ''
  return `Flag on ${who}${what}${why}.${yards}${p.noPlay ? ' The play doesn’t count.' : ''}`
}

type ExtraTry = 'xp-good' | 'xp-miss' | '2pt-good' | '2pt-fail' | null

function extraTry(text: string): ExtraTry {
  if (/two-point conversion attempt/i.test(text)) return /succeeds/i.test(text) ? '2pt-good' : /fails/i.test(text) ? '2pt-fail' : null
  if (/extra point is good/i.test(text)) return 'xp-good'
  if (/extra point is (no good|blocked)|extra point (missed|blocked)/i.test(text)) return 'xp-miss'
  return null
}

const ORDINARY_PLAY = /^(rush|pass|pass reception|pass completion)$/i

export type PlayInput = Pick<Play, 'type' | 'text'> & Partial<Pick<Play, 'scoringPlay' | 'isTurnover' | 'teamId' | 'endDown' | 'endPossessionTeamId'>>

/**
 * A plain tag and sentence for one ESPN play, or null for routine plays (a run or pass that did not
 * earn a first down, end-of-quarter markers, TV timeouts). Shown next to ESPN's own text, never instead of it.
 */
export function plainPlay(p: PlayInput, ctx: { teams?: TeamRef[] } = {}): PlainPlay | null {
  const type = p.type ?? ''
  const text = p.text ?? ''
  const pen = /penalty/i.test(text) || /penalty/i.test(type) ? parsePenalty(text) : null

  // A flag that wiped out the play (or a pure penalty play) is the story of the play.
  if (pen && (pen.noPlay || /^penalty$/i.test(type) || pen.offsetting)) {
    const label = pen.offsetting ? 'Offsetting penalties' : pen.declined ? 'Penalty declined' : 'Penalty'
    return { kind: 'penalty', label, points: null, line: penaltyLine(pen, ctx.teams), tone: 'flag', term: 'penalty' }
  }

  const isTD = /touchdown/i.test(type) || /\bTOUCHDOWN\b/.test(text)
  if (isTD) {
    const tryResult = extraTry(text)
    const defense = p.isTurnover === true || /interception|fumble|sack|blocked/i.test(type)
    const returned = !defense && /(kickoff|punt|kick) return/i.test(type)
    const lead = defense ? 'The defense took the ball away and scored. ' : returned ? 'Returned all the way for a score. ' : ''
    const rest =
      tryResult === 'xp-good'
        ? '+6 for the touchdown and +1 for the extra point.'
        : tryResult === 'xp-miss'
          ? '+6 for the touchdown; the extra point was missed.'
          : tryResult === '2pt-good'
            ? '+6 for the touchdown and +2 for the two-point conversion.'
            : tryResult === '2pt-fail'
              ? '+6 for the touchdown; the two-point try failed.'
              : '+6 for the touchdown, then a bonus try: a kick for 1 more point or one play for 2.'
    return { kind: 'touchdown', label: 'Touchdown', points: '+6', line: lead + rest, tone: 'score', term: 'touchdown' }
  }

  if (/field goal/i.test(type) || /field goal is/i.test(text)) {
    const good = /good/i.test(type) || /field goal is good/i.test(text)
    const blocked = /blocked/i.test(type) || /blocked/i.test(text)
    if (good && !blocked) {
      const dist = /(\d+)\s*(?:yard|yd)s?\s*field goal/i.exec(text)?.[1]
      return {
        kind: 'field-goal',
        label: 'Field goal',
        points: '+3',
        line: dist ? `A ${dist}-yard kick through the uprights: 3 points.` : 'Kicked through the uprights: 3 points.',
        tone: 'score',
        term: 'field-goal',
      }
    }
    return {
      kind: 'missed-field-goal',
      label: blocked ? 'Field goal blocked' : 'Missed field goal',
      points: null,
      line: blocked ? 'The kick was blocked: no points, and the other team gets the ball.' : 'No points. The other team takes over near where it was kicked from.',
      tone: 'turnover',
      term: 'field-goal',
    }
  }

  if (/two.?point|2pt/i.test(type) || /two-point conversion attempt/i.test(text)) {
    const ok = extraTry(text) === '2pt-good' || /good|succeeds/i.test(type)
    return {
      kind: 'two-point',
      label: 'Two-point conversion',
      points: ok ? '+2' : null,
      line: ok ? 'One play from close range after a touchdown worked: 2 more points.' : 'The one-play try for 2 points after the touchdown failed.',
      tone: ok ? 'score' : 'info',
      term: 'two-point',
    }
  }

  if (/extra point/i.test(type) || /^\s*\S+ extra point is/i.test(text)) {
    const ok = extraTry(text) === 'xp-good' || /good/i.test(type)
    return {
      kind: 'extra-point',
      label: 'Extra point',
      points: ok ? '+1' : null,
      line: ok ? 'The short kick after the touchdown is good: 1 more point.' : 'The short kick after the touchdown missed: no extra point.',
      tone: ok ? 'score' : 'info',
      term: 'extra-point',
    }
  }

  if (/safety/i.test(type) || /\bSAFETY\b/.test(text)) {
    return {
      kind: 'safety',
      label: 'Safety',
      points: '+2',
      line: 'The ball carrier was tackled in his own end zone: 2 points for the defense, and they get the ball back.',
      tone: 'score',
      term: 'safety',
    }
  }

  if (/interception/i.test(type) || /\bINTERCEPTED\b/i.test(text)) {
    return { kind: 'interception', label: 'Interception', points: null, line: 'A defender caught the pass. The other team gets the ball.', tone: 'turnover', term: 'interception' }
  }

  if (/fumble/i.test(type) || /\bFUMBLES\b/i.test(text)) {
    const sacked = /sack/i.test(type) || /\bsacked\b/i.test(text)
    const lost = p.isTurnover === true || /opp|opponent/i.test(type)
    if (lost) {
      return {
        kind: 'fumble-lost',
        label: sacked ? 'Sack + fumble' : 'Fumble lost',
        points: null,
        line: sacked ? 'The quarterback was tackled, lost the ball, and the other team recovered it.' : 'The ball came loose and the other team recovered it.',
        tone: 'turnover',
        term: 'fumble',
      }
    }
    return { kind: 'fumble-kept', label: 'Fumble', points: null, line: 'The ball came loose, but the same team got it back.', tone: 'info', term: 'fumble' }
  }

  if (p.isTurnover === true && !/punt|kickoff/i.test(type)) {
    return {
      kind: 'turnover-on-downs',
      label: 'Turnover on downs',
      points: null,
      line: 'They went for it on 4th down and came up short. The other team takes over here.',
      tone: 'turnover',
      term: 'turnover-on-downs',
    }
  }

  if (/sack/i.test(type) || /\bsacked\b/i.test(text)) {
    const lost = /for -(\d+) yards?/i.exec(text)?.[1]
    return {
      kind: 'sack',
      label: 'Sack',
      points: null,
      line: `The quarterback was tackled behind the line before he could throw${lost ? `, losing ${yardsText(Number(lost))}` : ''}.`,
      tone: 'info',
      term: 'sack',
    }
  }

  if (/punt/i.test(type) || /\bpunts\b/i.test(text)) {
    const blocked = /blocked/i.test(type) || /\bblocked\b/i.test(text)
    return {
      kind: 'punt',
      label: blocked ? 'Punt blocked' : 'Punt',
      points: null,
      line: blocked ? 'The punt was blocked, so the kicking team lost the ball.' : 'They kicked the ball away on 4th down, so the other team starts farther from scoring.',
      tone: blocked ? 'turnover' : 'info',
      term: 'punt',
    }
  }

  if (/kickoff/i.test(type)) {
    return { kind: 'kickoff', label: 'Kickoff', points: null, line: 'The kick that starts each half and follows every score.', tone: 'info', term: 'kickoff' }
  }

  // A flag on an otherwise ordinary play that still counts (e.g. holding enforced after a run).
  if (pen) {
    return { kind: 'penalty', label: pen.declined ? 'Penalty declined' : 'Penalty', points: null, line: penaltyLine(pen, ctx.teams), tone: 'flag', term: 'penalty' }
  }

  if (/timeout/i.test(type) && !/official/i.test(type)) {
    return { kind: 'timeout', label: 'Timeout', points: null, line: 'A team stopped the clock. Each team gets 3 per half.', tone: 'info', term: 'timeout' }
  }

  if (/two-minute/i.test(type)) {
    return { kind: 'two-minute-warning', label: 'Two-minute warning', points: null, line: 'An automatic clock stop with 2 minutes left in the half.', tone: 'info', term: 'two-minute-warning' }
  }

  if (ORDINARY_PLAY.test(type) && !p.scoringPlay && p.endDown === 1 && p.teamId && p.endPossessionTeamId === p.teamId) {
    return { kind: 'first-down', label: 'First down', points: null, line: 'Gained enough yards for a fresh set of 4 downs.', tone: 'info', term: 'first-down' }
  }

  return null
}

// ---------------------------------------------------------------- scoring summary

/** Points each scoring play added (from the running score), keyed by play id. Plays must be in game order. */
export function scoringPoints(plays: Pick<ScoringPlay, 'id' | 'homeScore' | 'awayScore'>[]): Map<string, number> {
  const out = new Map<string, number>()
  let prev = 0
  for (const p of plays) {
    const total = p.homeScore + p.awayScore
    const delta = total - prev
    if (delta > 0) out.set(p.id, delta)
    prev = total
  }
  return out
}

const SCORE_KIND: Record<string, 'td' | 'fg' | 'sf' | '2pt' | 'xp'> = {
  TD: 'td',
  FG: 'fg',
  SF: 'sf',
  SAF: 'sf',
  '2PT': '2pt',
  D2P: '2pt',
  XP: 'xp',
  PAT: 'xp',
  EP: 'xp',
}

/** "Touchdown" + "7 points (6 + 1 extra point)". Uses ESPN's scoring type and the running score. */
export function plainScoringPlay(p: Pick<ScoringPlay, 'type' | 'text'>, points: number | null | undefined): { label: string; detail: string; term: GlossaryId } {
  let kind = SCORE_KIND[p.type.toUpperCase()]
  if (!kind) {
    const t = p.type + ' ' + p.text
    kind = /touchdown|\bTD\b/i.test(t) ? 'td' : /field goal/i.test(t) ? 'fg' : /safety/i.test(t) ? 'sf' : /two-point|2pt/i.test(t) ? '2pt' : /extra point|\bkick\b/i.test(t) ? 'xp' : 'td'
  }
  const pts = points ?? null
  if (kind === 'td') {
    const breakdown =
      pts === 7
        ? '6 + 1 extra point'
        : pts === 8
          ? '6 + 2-point conversion'
          : pts === 6
            ? /fail|no good|blocked|missed/i.test(p.text)
              ? '6, bonus try missed'
              : null
            : null
    const n = pts ?? 6
    return { label: 'Touchdown', detail: `${pointsText(n)}${breakdown ? ` (${breakdown})` : ''}`, term: 'touchdown' }
  }
  if (kind === 'fg') return { label: 'Field goal', detail: pointsText(pts ?? 3), term: 'field-goal' }
  if (kind === 'sf') return { label: 'Safety', detail: `${pointsText(pts ?? 2)} for the defense`, term: 'safety' }
  if (kind === '2pt') return { label: 'Two-point conversion', detail: pointsText(pts ?? 2), term: 'two-point' }
  return { label: 'Extra point', detail: pointsText(pts ?? 1), term: 'extra-point' }
}

// ---------------------------------------------------------------- drives

const DRIVE_RESULT: Record<string, string> = {
  td: 'Touchdown',
  touchdown: 'Touchdown',
  fg: 'Field goal',
  'field goal': 'Field goal',
  punt: 'Punt',
  downs: 'Turnover on downs',
  int: 'Interception (lost the ball)',
  interception: 'Interception (lost the ball)',
  fumble: 'Fumble (lost the ball)',
  'fumble touchdown': 'Fumble returned for a touchdown',
  'int td': 'Interception returned for a touchdown',
  'interception touchdown': 'Interception returned for a touchdown',
  'missed fg': 'Missed field goal',
  'fg missed': 'Missed field goal',
  'missed field goal': 'Missed field goal',
  'field goal missed': 'Missed field goal',
  'blocked fg': 'Blocked field goal',
  'blocked field goal': 'Blocked field goal',
  'blocked punt': 'Blocked punt',
  safety: 'Safety (2 points for the defense)',
  'end of half': 'Half ended',
  'end of game': 'Game ended',
}

/** ESPN's drive result in plain words ("Downs" → "Turnover on downs"); unknown results come back unchanged. */
export function plainDriveResult(result: string | null | undefined): string | null {
  if (!result) return null
  return DRIVE_RESULT[result.trim().toLowerCase()] ?? result
}

// ---------------------------------------------------------------- box score labels

const TEAM_STAT: Record<string, string> = {
  totalYards: 'Total yards gained',
  netPassingYards: 'Passing yards',
  rushingYards: 'Running yards',
  firstDowns: 'First downs',
  firstDownsPassing: 'First downs by passing',
  firstDownsRushing: 'First downs by running',
  firstDownsPenalty: 'First downs from penalties',
  thirdDownEff: '3rd downs converted (made-tries)',
  fourthDownEff: '4th downs converted (made-tries)',
  redZoneAttempts: 'Red zone trips (TDs-trips)',
  totalOffensivePlays: 'Plays run',
  yardsPerPlay: 'Yards per play',
  totalDrives: 'Times with the ball',
  completionAttempts: 'Passes caught / thrown',
  yardsPerPass: 'Yards per pass',
  interceptions: 'Interceptions thrown',
  sacksYardsLost: 'QB sacked - yards lost',
  rushingAttempts: 'Runs',
  yardsPerRushAttempt: 'Yards per run',
  totalPenaltiesYards: 'Penalties - yards',
  turnovers: 'Turnovers (gave the ball away)',
  fumblesLost: 'Fumbles lost',
  defensiveTouchdowns: 'Defense / kick return TDs',
  possessionTime: 'Time with the ball',
}

/** Plain team-stat label by ESPN stat name; falls back to ESPN's label. */
export function plainStatLabel(name: string, label: string): string {
  return TEAM_STAT[name] ?? label
}

const COLUMN: Record<string, string> = {
  'C/ATT': 'passes caught / thrown',
  YDS: 'yards',
  AVG: 'average yards each time',
  TD: 'touchdowns',
  INT: 'interceptions thrown',
  SACKS: 'times sacked',
  QBR: 'ESPN quarterback rating (0-100)',
  RTG: 'passer rating (158.3 is perfect)',
  CAR: 'carries (runs)',
  LONG: 'longest play',
  REC: 'catches',
  TGTS: 'times thrown to',
  FUM: 'fumbles',
  LOST: 'fumbles lost to the other team',
  TOT: 'total tackles',
  SOLO: 'tackles made alone',
  TFL: 'tackles behind the line',
  PD: 'passes knocked away',
  'QB HTS': 'hits on the quarterback',
  NO: 'number',
  FG: 'field goals made/tried',
  PCT: 'percent made',
  XP: 'extra points made/tried',
  PTS: 'points',
  TB: 'touchbacks (into the end zone)',
  'In 20': 'stopped inside the 20',
}

const COLUMN_BY_CATEGORY: Record<string, Record<string, string>> = {
  defensive: { SACKS: 'sacks made', TD: 'defensive touchdowns' },
  fumbles: { REC: 'fumbles recovered' },
  interceptions: { INT: 'interceptions caught', YDS: 'return yards' },
  kickReturns: { NO: 'kicks returned', YDS: 'return yards' },
  puntReturns: { NO: 'punts returned', YDS: 'return yards' },
  punting: { NO: 'punts', YDS: 'punt yards', AVG: 'average punt' },
  kicking: { LONG: 'longest field goal' },
}

/** "C/ATT: passes caught / thrown" pairs for a box-score table's columns (known ones only). */
export function columnLegend(category: string, columns: string[]): { abbr: string; meaning: string }[] {
  const out: { abbr: string; meaning: string }[] = []
  for (const c of columns) {
    const meaning = COLUMN_BY_CATEGORY[category]?.[c] ?? COLUMN[c]
    if (meaning) out.push({ abbr: c, meaning })
  }
  return out
}

// ---------------------------------------------------------------- betting lines (information only)

/**
 * "The Bengals are expected to win by about 3.5 points, with about 47.5 points scored in all."
 * Describes what the line means; never a recommendation. `past` for games already played.
 */
export function plainOddsSentence(line: Pick<OddsLine, 'favoriteTeamId' | 'spread' | 'total'> | null | undefined, past = false): string | null {
  if (!line) return null
  const fav = line.favoriteTeamId ? leagueTeamById(line.favoriteTeamId) : undefined
  const are = past ? 'were' : 'are'
  const total = line.total != null ? `about ${line.total} points scored in all` : null
  let lead: string | null = null
  if (line.spread === 0) lead = past ? 'The experts saw this game as a toss-up' : 'The experts see this game as a toss-up'
  else if (line.spread != null && fav) lead = `The ${fav.name} ${are} expected to win by about ${line.spread} ${line.spread === 1 ? 'point' : 'points'}`
  if (lead) return `${lead}${total ? `, with ${total}` : ''}.`
  if (total) return `The experts ${past ? 'expected' : 'expect'} ${total}.`
  return null
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)

/**
 * A finished game's result against the line, in words: "Did better than the experts expected;
 * more points than expected." Null when neither result is known. Information only.
 */
export function plainOddsResult(ats: AtsResult | null | undefined, total: TotalResult | null | undefined): string | null {
  const a = ats === 'cover' ? 'Did better than the experts expected' : ats === 'loss' ? 'Did worse than the experts expected' : ats === 'push' ? 'Landed right on the expected margin' : null
  const t =
    total === 'over' ? 'more points than expected' : total === 'under' ? 'fewer points than expected' : total === 'push' ? 'points right on the expected total' : null
  if (a && t) return `${a}; ${t}.`
  if (a) return `${a}.`
  if (t) return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`
  return null
}

/** "7-5-1 against the spread: they did better than the experts’ expected margin 7 times, worse 5 times and matched it once." */
export function plainAtsRecord(r: { w: number; l: number; t: number }): string | null {
  if (r.w + r.l + r.t === 0) return null
  const parts = [`did better than the experts’ expected margin ${times(r.w)}`, `worse ${times(r.l)}`]
  if (r.t) parts.push(`matched it exactly ${times(r.t)}`)
  const list = parts.length === 2 ? parts.join(' and ') : `${parts[0]}, ${parts[1]} and ${parts[2]}`
  return `${r.w}-${r.l}-${r.t} against the spread: they ${list}.`
}

/** "6-7 on the over/under: more points than expected 6 times, fewer 7 times." */
export function plainOuRecord(r: { w: number; l: number; t: number }): string | null {
  if (r.w + r.l + r.t === 0) return null
  const parts = [`more points than expected ${times(r.w)}`, `fewer ${times(r.l)}`]
  if (r.t) parts.push(`right on it ${times(r.t)}`)
  const list = parts.length === 2 ? parts.join(', ') : `${parts[0]}, ${parts[1]}, ${parts[2]}`
  return `${r.w}-${r.l}${r.t ? `-${r.t}` : ''} on the over/under: ${list}.`
}

// ---------------------------------------------------------------- home / away

/** "Away game: the Bengals travel to Kansas City." for the next-game cards. */
export function plainHomeAway(g: { isHome: boolean; neutralSite: boolean; opponent: Pick<TeamRef, 'name'>; venue: { city?: string } | null }, us: Pick<TeamRef, 'name' | 'location'> = teamProfile(null).team): string {
  if (g.neutralSite) return 'Neutral site: neither team’s home stadium.'
  if (g.isHome) return `Home game: played in ${g.venue?.city ?? us.location}, in front of ${us.name} fans.`
  return `Away game: the ${us.name} travel to ${g.venue?.city ? g.venue.city : `the ${g.opponent.name}`}.`
}
