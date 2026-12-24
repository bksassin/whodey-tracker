// "New to football" notes for the standings and the Road to the playoffs. Short sentences built
// only from what the data and the playoff engine already prove; used only when the mode is on.
import type { Prize, RoadToPlayoffs } from './playoffs'
import { teamById, teamProfile, type TeamProfile } from './teams'
import type { StandingRow } from './types'

/** Where the followed team plays (from teamProfile / useMyTeam): "AFC", "AFC North". */
export type TeamLeague = Pick<TeamProfile, 'conference' | 'divisionLabel'>

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const word = (n: number) => WORDS[n] ?? String(n)

/** Seeds 1-4 go to the four division winners (NFL format, also how the engine seeds). */
export const DIVISION_SEEDS = 4

// ---------------------------------------------------------------- Road to the playoffs

/** One everyday line per goal row: what the prize actually is, for the team's conference and division. */
export function prizePlain(t: TeamLeague): Record<Prize, string> {
  return {
    playoffs: `The 7 best teams in the ${t.conference} make the playoffs.`,
    division: `Best record of the 4 ${t.divisionLabel} teams. The winner hosts at least one playoff game.`,
    bye: `Only the ${t.conference}’s No. 1 seed gets it: they skip the first playoff week, then play at home.`,
  }
}

const prizeShort = (t: TeamLeague): Record<Prize, string> => ({
  playoffs: 'a playoff spot',
  division: `the ${t.divisionLabel}`,
  bye: 'the bye',
})

const PRIZE_STATUS = { playoffs: 'playoffStatus', division: 'divisionStatus', bye: 'byeStatus' } as const

type RoadSummary = Pick<RoadToPlayoffs, 'status' | 'seedIfEndedToday' | 'magic' | 'playoffStatus' | 'divisionStatus' | 'byeStatus'>

/** The goals still being counted down (alive, with a magic number). */
function countingDown(road: RoadSummary): Prize[] {
  return (['playoffs', 'division', 'bye'] as const).filter((p) => road[PRIZE_STATUS[p]] === 'alive' && road.magic[p] != null)
}

function seedMeaning(seed: number, t: TeamLeague): string {
  const what = `The No. ${seed} seed is their place in the ${t.conference} playoff order; better seeds get more home games.`
  return seed <= DIVISION_SEEDS
    ? `${what} Seeds 1 to ${DIVISION_SEEDS} go to division leaders, so right now they lead the ${t.divisionLabel}.`
    : `${what} Seeds ${DIVISION_SEEDS + 1} to 7 are wild cards: the best teams that are not leading a division.`
}

/**
 * "What this means" under the playoff headline: the current situation in a few short sentences.
 * Explains the seed when the headline mentions one, and how the big numbers below work.
 */
export function roadWhatThisMeans(road: RoadSummary, t: TeamLeague): string[] {
  const out: string[] = []
  const seed = road.seedIfEndedToday
  switch (road.status) {
    case 'clinched-bye':
      out.push(`They’re the ${t.conference}’s No. 1 seed: they skip the first playoff week, and every ${t.conference} playoff game they play is at home.`)
      break
    case 'clinched-division':
      out.push(`They won the ${t.divisionLabel}, so they’re in the playoffs and will host at least one playoff game.`)
      break
    case 'clinched-playoffs':
      out.push('Clinched means locked in: they’re in the playoffs whatever happens in their last games.')
      break
    case 'eliminated':
      out.push('They can no longer make the playoffs this season, even if they win every game left.')
      break
    case 'alive':
      out.push(seed != null ? seedMeaning(seed, t) : `Only the top 7 ${t.conference} teams make the playoffs, and right now they’re not in that group.`)
      break
  }
  if (countingDown(road).length) out.push('Each big number below counts down to a goal. When it reaches zero, that goal is locked in.')
  return out
}

/**
 * Note for one remaining game of the followed team (`t`), or null. Only states what follows from the magic numbers:
 * beating the team a magic number is counted against is a Bengals win and a rival loss at once.
 * That "counts double" note shows for everyone; the division-game explanation only in New to football.
 */
export function remainingGameNote(
  road: Pick<RoadToPlayoffs, 'magic' | 'magicRival' | 'playoffStatus' | 'divisionStatus' | 'byeStatus'>,
  t: TeamLeague,
  opponentId: string,
  opponentName: string,
  divisionGame: boolean,
  simple = true,
): string | null {
  const prizes = (['playoffs', 'division', 'bye'] as const).filter(
    (p) => road[PRIZE_STATUS[p]] === 'alive' && road.magic[p] != null && road.magicRival[p] === opponentId,
  )
  if (prizes.length) {
    const short = prizeShort(t)
    const what = prizes.map((p) => short[p])
    const list = what.length === 1 ? what[0] : `${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}`
    return `Big one: a win here counts double toward ${list}, since it’s also a ${opponentName} loss.`
  }
  if (simple && divisionGame && road.divisionStatus === 'alive') return `Division game: these also decide ties for the ${t.divisionLabel} title.`
  return null
}

/** "If X" lines for this week, rewritten when nothing can happen. */
export const NOTHING_THIS_WEEK = 'Nothing can be locked in or ruled out this week, whatever happens.'

// ---------------------------------------------------------------- standings tables

export interface HowToItem {
  label: string
  meaning: string
}

type Example = Pick<StandingRow, 'wins' | 'losses' | 'ties' | 'winPct' | 'streak'> & { team: Pick<StandingRow['team'], 'name'> }

function recordMeaning(ex: Example | null | undefined): string {
  if (!ex) return 'Wins, losses and ties.'
  const ties = ex.ties ? `${ex.ties} ${ex.ties === 1 ? 'tie' : 'ties'}` : 'no ties'
  return `Wins, losses and ties. ${ex.team.name} ${ex.wins}-${ex.losses}-${ex.ties}: ${ex.wins} ${ex.wins === 1 ? 'win' : 'wins'}, ${ex.losses} ${ex.losses === 1 ? 'loss' : 'losses'}, ${ties}.`
}

function pctMeaning(ex: Example | null | undefined): string {
  const base = 'Share of games won (a tie counts as half).'
  if (!ex || !Number.isFinite(ex.winPct) || ex.wins + ex.losses + ex.ties === 0) return `${base} .500 means half.`
  const p = Math.round(ex.winPct * 100)
  const shown = ex.winPct >= 1 ? '1.000' : ex.winPct.toFixed(3).replace(/^0/, '')
  return `${base} ${shown} means about ${p}%.`
}

function streakMeaning(streak: string | null | undefined): string {
  const m = /^([WLT])(\d+)$/.exec((streak ?? '').trim())
  if (!m) return 'Current run of wins (W), losses (L) or ties (T) in a row.'
  const n = Number(m[2])
  const what = m[1] === 'W' ? 'won' : m[1] === 'L' ? 'lost' : 'tied'
  return n === 1 ? `Current run in a row: ${m[0]} means they ${what} their last game.` : `Current run in a row: ${m[0]} means they ${what} their last ${word(n)}.`
}

/**
 * "How to read this" lines for a standings table, using the followed team's row (when present) as the
 * example. `compact` is the league grid (record and playoff chance only).
 */
export function standingsHowTo(opts: { example?: Example | null; odds: boolean; compact?: boolean; team?: TeamProfile }): HowToItem[] {
  const { example, odds, compact, team = teamProfile(null) } = opts
  const rivals = team.rivalIds.map((id) => teamById(id)!.name).join(', ')
  const items: HowToItem[] = [{ label: compact ? 'Record' : 'W-L-T', meaning: recordMeaning(example) }]
  if (!compact) {
    items.push(
      { label: 'Pct', meaning: pctMeaning(example) },
      { label: 'Div', meaning: `Record against teams in their own division (for the ${team.team.name}: ${rivals}). It breaks ties for the division title.` },
      { label: 'Conf', meaning: 'Record against teams in their own conference (AFC or NFC). It breaks ties for wild-card spots.' },
      { label: 'Strk', meaning: streakMeaning(example?.streak) },
      { label: 'PF / PA', meaning: 'Points scored and points allowed this season.' },
    )
  }
  if (odds) items.push({ label: compact ? 'Playoff chance' : 'Playoff %', meaning: 'ESPN’s estimate of the chance a team makes the playoffs.' })
  if (!compact) items.push({ label: 'Seed', meaning: 'Playoff spot if the season ended today. Seeds 1 to 7 get in.' })
  return items
}

/** One sentence on the playoff format, above the playoff picture. */
export const PLAYOFF_FORMAT =
  '7 teams per conference make the playoffs: the 4 division winners (seeds 1 to 4) and 3 wild cards, the best of the rest (seeds 5 to 7). Only the No. 1 seed gets a first-round bye.'
