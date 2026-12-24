// Plain-English football glossary: used by <Term> (tap-to-explain in "New to football" mode),
// the Football 101 page (/learn) and the play explanations in ./plain.ts.
// Betting entries describe what a number means. They are information only, never encouragement to bet.

import { teamById, teamProfile, type TeamProfile } from './teams'

export interface GlossaryEntry {
  /** Display name, e.g. "Red zone". */
  term: string
  /** One or two short sentences. */
  definition: string
}

const BENGALS = teamProfile(null)

/** Definitions with an example that names the followed team. */
const forTeam = {
  'home-away': ({ team }: TeamProfile) => {
    const host = teamById(team.id === '12' ? '2' : '12')!
    return `The home team plays in its own stadium; the away team travels. “${team.abbr} at ${host.abbr}” means the ${team.name} are away in ${host.location}.`
  },
  division: ({ team, divisionLabel, rivalIds }: TeamProfile) => {
    const [a, b, c] = rivalIds.map((id) => teamById(id)!.name)
    return `A group of 4 rival teams that play each other twice a year. The ${team.name} are in the ${divisionLabel} with the ${a}, ${b} and ${c}.`
  },
  conference: ({ team, conference }: TeamProfile) => {
    const side = (c: string) => (c === conference ? `the ${c} (the ${team.name}’ side)` : `the ${c}`)
    return `The NFL’s two halves of 16 teams: ${side('AFC')} and ${side('NFC')}. Their champions meet in the Super Bowl.`
  },
  'magic-number': ({ team }: TeamProfile) => `How many more ${team.name} wins (or losses by the teams chasing them) it takes to lock up a goal.`,
  spread: ({ team }: TeamProfile) =>
    `“${team.abbr} -3.5” means the ${team.name} are expected to win by about 3.5 points. A plus number means a team is expected to lose by about that much.`,
} as const

/** Wording for the default team; use glossaryEntry(id, team) for the followed one. */
export const GLOSSARY = {
  // ---- scoring
  touchdown: {
    term: 'Touchdown',
    definition: 'Getting the ball into the other team’s end zone. Worth 6 points, plus a bonus try for 1 or 2 more.',
  },
  'extra-point': {
    term: 'Extra point',
    definition: 'The short kick after a touchdown. Worth 1 point and almost always good.',
  },
  'two-point': {
    term: 'Two-point conversion',
    definition: 'Instead of kicking after a touchdown, the team runs one play from the 2-yard line. Worth 2 points if they get into the end zone.',
  },
  'field-goal': {
    term: 'Field goal',
    definition: 'Kicking the ball through the tall posts (the uprights). Worth 3 points. Teams try one when they are close but stuck on 4th down.',
  },
  safety: {
    term: 'Safety',
    definition: 'When the team with the ball is tackled in its own end zone. The defense gets 2 points and the ball back.',
  },
  // ---- moving the ball
  down: {
    term: 'Down',
    definition: 'One play, or one try. The offense gets 4 downs to move the ball 10 yards.',
  },
  'down-distance': {
    term: 'Down & distance',
    definition: '“3rd & 7” means it is the 3rd try and they need 7 more yards for a first down.',
  },
  'first-down': {
    term: 'First down',
    definition: 'Gaining the 10 yards needed within 4 tries. The count resets and the team keeps the ball.',
  },
  'goal-to-go': {
    term: 'Goal to go',
    definition: 'The ball is so close to the end zone that there is no more first down to earn: the only goal left is a touchdown.',
  },
  possession: {
    term: 'Possession',
    definition: 'Which team has the ball. That team is on offense and is trying to score.',
  },
  'red-zone': {
    term: 'Red zone',
    definition: 'The last 20 yards before the end zone. A drive that gets here usually ends with points.',
  },
  'end-zone': {
    term: 'End zone',
    definition: 'The painted area at each end of the field. Carry or catch the ball in it for a touchdown.',
  },
  drive: {
    term: 'Drive',
    definition: 'One team’s turn with the ball, from when they get it until they score, punt or lose it.',
  },
  punt: {
    term: 'Punt',
    definition: 'Kicking the ball away to the other team, usually on 4th down, so they have to start farther from scoring.',
  },
  kickoff: {
    term: 'Kickoff',
    definition: 'The kick that starts each half and restarts play after every score.',
  },
  // ---- losing the ball, bad plays
  turnover: {
    term: 'Turnover',
    definition: 'Losing the ball to the other team by an interception, a fumble, or failing on 4th down.',
  },
  'turnover-on-downs': {
    term: 'Turnover on downs',
    definition: 'The offense went for it on 4th down and came up short, so the other team takes over right there.',
  },
  interception: {
    term: 'Interception',
    definition: 'A defender catches a pass meant for the other team. The defense’s team gets the ball.',
  },
  fumble: {
    term: 'Fumble',
    definition: 'A player drops or loses the ball while running with it. Whoever recovers it gets the ball.',
  },
  sack: {
    term: 'Sack',
    definition: 'The quarterback is tackled behind the line before he can throw. The offense loses yards.',
  },
  penalty: {
    term: 'Penalty',
    definition: 'A rule broken, marked by a yellow flag. The guilty team is pushed back (or the other team moves forward), and the play may not count.',
  },
  // ---- clock and game flow
  quarter: {
    term: 'Quarter',
    definition: 'A game has four 15-minute quarters. The clock stops a lot, so a game takes about 3 hours.',
  },
  halftime: {
    term: 'Halftime',
    definition: 'The break after the 2nd quarter. Teams switch ends and the other team kicks off to start the second half.',
  },
  overtime: {
    term: 'Overtime',
    definition: 'Extra time when the game is tied after four quarters. In the regular season it is one 10-minute period and can end in a tie.',
  },
  timeout: {
    term: 'Timeout',
    definition: 'A team stops the clock. Each team gets 3 per half.',
  },
  'two-minute-warning': {
    term: 'Two-minute warning',
    definition: 'An automatic stop when 2 minutes are left in each half.',
  },
  'home-away': {
    term: 'Home / away',
    definition: forTeam['home-away'](BENGALS),
  },
  // ---- season and playoffs
  'bye-week': {
    term: 'Bye week',
    definition: 'The one week each season a team has no game, to rest.',
  },
  division: {
    term: 'Division',
    definition: forTeam.division(BENGALS),
  },
  conference: {
    term: 'Conference',
    definition: forTeam.conference(BENGALS),
  },
  'wild-card': {
    term: 'Wild card',
    definition: 'A playoff spot for one of the 3 best teams in a conference that did not win their division.',
  },
  seed: {
    term: 'Seed',
    definition: 'A team’s playoff ranking in its conference, 1 to 7. Better seeds play more games at home.',
  },
  'first-round-bye': {
    term: 'First-round bye',
    definition: 'Only the 1 seed in each conference skips the first playoff round and goes straight to the second.',
  },
  clinch: {
    term: 'Clinch',
    definition: 'To lock something up for sure, like a playoff spot, no matter how the rest of the season goes.',
  },
  'magic-number': {
    term: 'Magic number',
    definition: forTeam['magic-number'](BENGALS),
  },
  'playoff-picture': {
    term: 'Playoff picture',
    definition: 'Who would make the playoffs if the season ended today. 7 teams from each conference get in.',
  },
  // ---- betting lines (information only)
  line: {
    term: 'Line',
    definition: 'The betting numbers for a game: the spread and the over/under. Shown here as information only: they are the experts’ guess at how the game goes.',
  },
  spread: {
    term: 'Spread',
    definition: forTeam.spread(BENGALS),
  },
  'over-under': {
    term: 'Over/under (O/U)',
    definition: 'The expected total points scored by both teams together. “O/U 47.5” means about 47 or 48 points in all.',
  },
  ats: {
    term: 'Against the spread (ATS)',
    definition: 'Whether a team did better than the spread said. “Covered” means it beat that expectation; “Push” means it landed exactly on it.',
  },
  moneyline: {
    term: 'Moneyline',
    definition: 'Odds on just who wins. A minus number marks the favorite, a plus number the underdog.',
  },
  favorite: {
    term: 'Favorite',
    definition: 'The team expected to win (the one with the minus number in the spread).',
  },
  underdog: {
    term: 'Underdog',
    definition: 'The team expected to lose (the one with the plus number in the spread).',
  },
  'opening-closing': {
    term: 'Open / close',
    definition: 'The open is the first line posted for a game; the close is the last one before kickoff.',
  },
} as const satisfies Record<string, GlossaryEntry>

export type GlossaryId = keyof typeof GLOSSARY

/** A term with its examples naming `team` (the followed team). */
export function glossaryEntry(id: GlossaryId, team: TeamProfile = BENGALS): GlossaryEntry {
  const base: GlossaryEntry = GLOSSARY[id]
  return id in forTeam ? { ...base, definition: forTeam[id as keyof typeof forTeam](team) } : base
}

// ---------------------------------------------------------------- positions (Football 101)

export interface PositionEntry {
  abbr: string
  name: string
  side: 'offense' | 'defense' | 'special teams'
  line: string
}

export const POSITIONS: readonly PositionEntry[] = [
  { abbr: 'QB', name: 'Quarterback', side: 'offense', line: 'Runs the offense: takes the snap, then throws, hands off or runs.' },
  { abbr: 'RB', name: 'Running back', side: 'offense', line: 'Lines up behind the quarterback and mostly runs with the ball.' },
  { abbr: 'WR', name: 'Wide receiver', side: 'offense', line: 'Lines up wide and runs routes to catch passes.' },
  { abbr: 'TE', name: 'Tight end', side: 'offense', line: 'Half blocker, half receiver; lines up next to the big guys up front.' },
  { abbr: 'OL', name: 'Offensive line', side: 'offense', line: 'The five big blockers who protect the quarterback and open running lanes.' },
  { abbr: 'DL', name: 'Defensive line', side: 'defense', line: 'Big defenders up front who push into the backfield to stop runs and chase the quarterback.' },
  { abbr: 'LB', name: 'Linebacker', side: 'defense', line: 'The second layer of defense: tackles runners and covers short passes.' },
  { abbr: 'CB', name: 'Cornerback', side: 'defense', line: 'Covers the wide receivers to stop passes.' },
  { abbr: 'S', name: 'Safety', side: 'defense', line: 'The last line of defense, deep in the middle of the field.' },
  { abbr: 'K', name: 'Kicker', side: 'special teams', line: 'Kicks field goals, extra points and kickoffs.' },
  { abbr: 'P', name: 'Punter', side: 'special teams', line: 'Kicks the ball away on 4th down.' },
  { abbr: 'LS', name: 'Long snapper', side: 'special teams', line: 'Snaps the ball back to the punter or the holder on kicks.' },
]

/** The spots on each line, inside out, for Football 101. Keyed by the POSITIONS entry they belong to. */
export const LINE_SPOTS: Readonly<Record<string, { spots: readonly { abbr: string; name: string; line: string }[]; note: string }>> = {
  OL: {
    spots: [
      { abbr: 'C', name: 'Center', line: 'The middle. Snaps the ball to the quarterback to start the play, then blocks.' },
      { abbr: 'LG, RG', name: 'Left and right guards', line: 'On each side of the center. They block the middle and open lanes for runs.' },
      { abbr: 'LT, RT', name: 'Left and right tackles', line: 'On the outside. They block the fast pass rushers coming around the edge.' },
    ],
    note: 'A right-handed quarterback turns away from the left side to throw, so they can’t see hits coming from there. The left tackle and left guard protect that “blind side”. For a left-handed quarterback it flips to the right tackle and right guard.',
  },
  DL: {
    spots: [
      { abbr: 'NT', name: 'Nose tackle', line: 'Lines up across from the center. Usually the biggest player, and often takes on two blockers at once.' },
      { abbr: 'DT', name: 'Defensive tackles', line: 'On the inside. They clog the middle to stop runs and push toward the quarterback.' },
      { abbr: 'DE', name: 'Defensive ends', line: 'On the outside. They chase the quarterback and keep runs from getting around the edge.' },
    ],
    note: 'Teams usually line up three or four of them, and not every defense uses a nose tackle.',
  },
}

// ---------------------------------------------------------------- penalties (plays + Football 101)

export interface PenaltyEntry {
  /** Display name. */
  name: string
  /** Matches ESPN's penalty name in play text ("PENALTY on KC-K.Fulton, Defensive Pass Interference, 15 yards"). */
  match: RegExp
  /** A few plain words. */
  plain: string
  /** Shown on the Football 101 page. */
  common?: boolean
}

// Order matters: the first match wins ("Roughing the Passer" before a generic "Roughness").
export const PENALTIES: readonly PenaltyEntry[] = [
  { name: 'False start', match: /false start/i, plain: 'an offensive player moved before the snap', common: true },
  { name: 'Offside', match: /offside|encroachment|neutral zone/i, plain: 'a defender crossed the line before the snap', common: true },
  { name: 'Holding', match: /holding/i, plain: 'a player grabbed or hooked an opponent to slow him down', common: true },
  { name: 'Pass interference', match: /pass interference/i, plain: 'illegal contact with a player trying to catch a pass', common: true },
  { name: 'Delay of game', match: /delay of game/i, plain: 'the offense did not snap the ball before the play clock ran out', common: true },
  { name: 'Roughing the passer', match: /roughing the passer/i, plain: 'a late or too-hard hit on the quarterback after he threw', common: true },
  { name: 'Illegal contact', match: /illegal contact/i, plain: 'a defender bumped a receiver too far down the field' },
  { name: 'Face mask', match: /face ?mask/i, plain: 'a player grabbed an opponent’s face mask' },
  { name: 'Unnecessary roughness', match: /unnecessary roughness|personal foul/i, plain: 'a hit that went too far' },
  { name: 'Unsportsmanlike conduct', match: /unsportsmanlike|taunting/i, plain: 'taunting or poor sportsmanship' },
  { name: 'Intentional grounding', match: /intentional grounding/i, plain: 'the quarterback threw the ball away with no receiver nearby to avoid a sack' },
  { name: 'Illegal block', match: /illegal block|block in the back|clipping|chop block/i, plain: 'an illegal block, usually from behind' },
  { name: 'Too many players', match: /too many men|12 men|too many players/i, plain: 'a team had more than 11 players on the field' },
  { name: 'Roughing the kicker', match: /roughing the kicker|running into the kicker/i, plain: 'a defender ran into the kicker' },
  { name: 'Illegal formation or motion', match: /illegal (formation|shift|motion)/i, plain: 'the offense lined up or moved the wrong way before the snap' },
  { name: 'Horse collar', match: /horse collar/i, plain: 'tackled by grabbing the back of the collar' },
  { name: 'Ineligible downfield', match: /ineligible/i, plain: 'a lineman ran too far downfield on a pass play' },
]

export function penaltyByName(name: string): PenaltyEntry | null {
  return PENALTIES.find((p) => p.match.test(name)) ?? null
}
