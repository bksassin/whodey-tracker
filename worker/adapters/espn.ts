// Pure functions: raw ESPN JSON → domain types. No I/O here.
// Field shapes verified against docs/research/samples/espn-*.json (Dec 2026). Live-only
// fields (situation, drives.current, status clock/period on summary header) were NOT observed
// during research; they are read defensively and never cause a throw.
import type {
  Drive,
  Game,
  Leader,
  LiveGame,
  NewsItem, NewsImage,
  InjuryItem,
  Play,
  PlayerStatCategory,
  RecordSummary,
  ScoringPlay,
  SeasonInfo,
  SeasonPhaseWindow,
  SeasonType,
  Situation,
  StandingRow,
  Standings,
  TeamFpi,
  StatLine,
  Venue,
} from '../../src/lib/types'
import { DEFAULT_TEAM_ID, teamById, teamProfile } from '../../src/lib/teams'
import {
  broadcastsFromEspn,
  seasonTypeFromNumber,
  stateFromEspn,
  statusFromEspn,
  streakText,
  teamFromEspn,
  weekLabel,
} from './common'
import { arr, bool, int, iso, num, str, type Raw } from './util'

// ---------------------------------------------------------------- season

export function seasonFromScoreboard(sb: Raw, fetchedAt: string): SeasonInfo {
  const league = arr(sb?.leagues)[0]
  const year = int(sb?.season?.year) ?? int(league?.season?.year) ?? new Date(fetchedAt).getUTCFullYear()
  const typeNum = int(sb?.season?.type) ?? int(league?.season?.type?.type)
  const phases: SeasonPhaseWindow[] = []
  for (const c of arr(league?.calendar)) {
    const type = seasonTypeFromNumber(int(c?.value))
    const start = iso(c?.startDate)
    const end = iso(c?.endDate)
    if (type && start && end) phases.push({ type, start, end })
  }
  const currentType = seasonTypeFromNumber(typeNum) ?? 'off'
  return {
    year,
    currentType,
    currentWeek: currentType === 'off' ? null : int(sb?.week?.number),
    phases,
    fetchedAt,
  }
}

// ---------------------------------------------------------------- schedule

function score(x: Raw): number | null {
  // schedule: {value, displayValue}; scoreboard/summary: "30"
  if (x && typeof x === 'object') return int(x.value) ?? int(x.displayValue)
  return int(x)
}

function venueFrom(v: Raw): Venue | null {
  const name = str(v?.fullName)
  if (!name) return null
  const out: Venue = { name }
  const city = str(v?.address?.city)
  const state = str(v?.address?.state)
  const country = str(v?.address?.country)
  const indoor = bool(v?.indoor)
  if (city) out.city = city
  if (state) out.state = state
  if (country) out.country = country
  if (indoor !== null) out.indoor = indoor
  return out
}

/** One team-schedule event → Game from `teamId`'s side. Returns null if that team doesn't play in it or it is malformed. */
export function gameFromScheduleEvent(ev: Raw, fallbackType: SeasonType, teamId: string = DEFAULT_TEAM_ID): Game | null {
  const comp = arr(ev?.competitions)[0]
  if (!comp) return null
  const competitors = arr(comp.competitors)
  const homeC = competitors.find((c) => c?.homeAway === 'home')
  const awayC = competitors.find((c) => c?.homeAway === 'away')
  if (!homeC || !awayC) return null
  const home = teamFromEspn(homeC.team ?? { id: homeC.id })
  const away = teamFromEspn(awayC.team ?? { id: awayC.id })
  const isHome = home.id === teamId
  if (!isHome && away.id !== teamId) return null

  const st = comp.status ?? ev.status ?? {}
  const statusName = str(st?.type?.name)
  const status = statusFromEspn(statusName, str(st?.type?.state))
  const state = stateFromEspn(str(st?.type?.state), status)
  const statusDetail = str(st?.type?.detail) ?? str(st?.type?.description) ?? ''
  const seasonType = seasonTypeFromNumber(int(ev?.seasonType?.type) ?? int(ev?.season?.type))
  const type: SeasonType = seasonType && seasonType !== 'off' ? seasonType : fallbackType
  const week = int(ev?.week?.number) ?? 0
  const date = iso(comp.date) ?? iso(ev?.date)
  if (!date) return null

  const started = state !== 'pre'
  const homeScore = started ? score(homeC.score) : null
  const awayScore = started ? score(awayC.score) : null
  const overtime = /OT/.test(statusDetail) || (int(st?.period) ?? 0) > 4
  let result: Game['result'] = null
  if (status === 'final' && homeScore !== null && awayScore !== null) {
    const us = isHome ? homeScore : awayScore
    const them = isHome ? awayScore : homeScore
    result = us > them ? 'W' : us < them ? 'L' : 'T'
  }
  return {
    id: str(ev?.id) ?? str(comp.id) ?? '',
    season: int(ev?.season?.year) ?? new Date(date).getUTCFullYear(),
    seasonType: type,
    week,
    weekLabel: weekLabel(type, week, str(ev?.week?.text)),
    date,
    timeValid: bool(comp.timeValid) ?? bool(ev?.timeValid) ?? true,
    state,
    status,
    statusDetail,
    home,
    away,
    homeScore,
    awayScore,
    venue: venueFrom(comp.venue),
    neutralSite: bool(comp.neutralSite) ?? false,
    broadcasts: broadcastsFromEspn(comp.broadcasts, isHome ? 'home' : 'away', (isHome ? away : home).name),
    isHome,
    opponent: isHome ? away : home,
    result,
    overtime: status === 'final' ? overtime : false,
  }
}

export function gamesFromSchedule(raw: Raw, fallbackType: SeasonType, teamId: string = DEFAULT_TEAM_ID): Game[] {
  return arr(raw?.events)
    .map((ev) => gameFromScheduleEvent(ev, fallbackType, teamId))
    .filter((g): g is Game => g !== null)
}

/** Scoreboard events as Games, each listed twice: from the home side and from the away side. NFL teams only (no Pro Bowl squads). */
export function bothSidesFromScoreboard(raw: Raw): Game[] {
  return arr(raw?.events).flatMap((ev) => {
    const ids = arr(arr(ev?.competitions)[0]?.competitors).map((c) => str(c?.team?.id) ?? str(c?.id) ?? '')
    if (ids.length !== 2 || !ids.every((id) => teamById(id))) return []
    return ids.map((id) => gameFromScheduleEvent(ev, 'reg', id)).filter((g): g is Game => g !== null)
  })
}

/** Record from schedule `team.recordSummary`/`standingSummary` + team endpoint `record.items`. */
export function recordFromEspn(scheduleRaw: Raw, teamRaw: Raw | null): RecordSummary | null {
  const summary = str(scheduleRaw?.team?.recordSummary)
  const items = arr(teamRaw?.team?.record?.items)
  const total = items.find((i) => i?.type === 'total')
  const stat = (n: string) => num(arr(total?.stats).find((s) => s?.name === n)?.value)
  const parts = (summary ?? str(total?.summary) ?? '').split('-').map((p) => int(p))
  const wins = stat('wins') ?? parts[0] ?? null
  const losses = stat('losses') ?? parts[1] ?? null
  if (wins === null || losses === null) return null
  const ties = stat('ties') ?? parts[2] ?? 0
  const dw = stat('divisionWins')
  const dl = stat('divisionLosses')
  const dt = stat('divisionTies')
  const seed = stat('playoffSeed')
  return {
    wins,
    losses,
    ties,
    summary: summary ?? str(total?.summary) ?? `${wins}-${losses}${ties ? `-${ties}` : ''}`,
    streak: streakText(stat('streak')),
    playoffSeed: seed && seed > 0 ? Math.trunc(seed) : null,
    divisionRecord: dw !== null && dl !== null ? `${dw}-${dl}${dt ? `-${dt}` : ''}` : null,
    standingSummary: str(scheduleRaw?.team?.standingSummary),
  }
}

// ---------------------------------------------------------------- standings

function standingRow(entry: Raw, divisionName: string | null, conferenceHint: StandingRow['conference']): StandingRow | null {
  const team = teamFromEspn(entry?.team)
  const info = teamById(team.id)
  const stats = arr(entry?.stats)
  const byName = (n: string) => stats.find((s) => s?.name === n)
  const byType = (t: string) => stats.find((s) => s?.type === t)
  const v = (n: string) => num(byName(n)?.value)
  const division =
    info?.division ?? (['East', 'North', 'South', 'West'].find((d) => divisionName?.includes(d)) as StandingRow['division'] | undefined)
  if (!division) return null
  const clincher = byName('clincher')
  const seed = v('playoffSeed') ?? v('playoffSeat')
  const elim = str(byName('eliminatedDate')?.displayValue)
  return {
    team,
    conference: info?.conference ?? conferenceHint,
    division,
    wins: int(v('wins')) ?? 0,
    losses: int(v('losses')) ?? 0,
    ties: int(v('ties')) ?? 0,
    winPct: v('winPercent') ?? 0,
    divisionRecord: str(byType('vsdiv')?.summary) ?? str(byName('divisionRecord')?.displayValue),
    conferenceRecord: str(byType('vsconf')?.summary) ?? str(byType('vsconf')?.displayValue),
    streak: str(byName('streak')?.displayValue),
    playoffSeed: seed && seed > 0 ? Math.trunc(seed) : null,
    pointsFor: v('pointsFor'),
    pointsAgainst: v('pointsAgainst'),
    clincher:
      clincher && str(clincher.displayValue)
        ? { code: str(clincher.displayValue)!, description: str(clincher.description) ?? str(clincher.displayValue)! }
        : null,
    eliminatedDate: elim && /^\d{4}-\d{2}-\d{2}/.test(elim) ? elim.slice(0, 10) : null,
  }
}

/** Conference rank (ESPN playoffSeed 1..16, tiebreakers applied), then win %. */
function bySeedThenPct(a: StandingRow, b: StandingRow): number {
  const sa = a.playoffSeed ?? 99
  const sb = b.playoffSeed ?? 99
  return sa !== sb ? sa - sb : b.winPct - a.winPct
}

/**
 * One conference response (`standings?group=8` AFC, `group=7` NFC; children = 4 divisions).
 * Division entries are NOT in standings order (Dec 22, 2026: AFC North listed BAL 4-9-1 first,
 * AFC East had NE 8-6 after MIA 1-13), so each division is sorted by conference rank, which keeps
 * the division tiebreakers.
 */
function conferenceFromEspn(raw: Raw, hint: StandingRow['conference']) {
  const children = arr(raw?.children)
  const rowsByDiv = children.map((c) => ({
    id: str(c?.id),
    rows: arr(c?.standings?.entries)
      .map((e) => standingRow(e, str(c?.name), hint))
      .filter((r): r is StandingRow => r !== null)
      .sort(bySeedThenPct),
    season: int(c?.standings?.season),
  }))
  const all = rowsByDiv.flatMap((d) => d.rows)
  const bySeed = [...all].sort(bySeedThenPct)
  return { rowsByDiv, all, bySeed }
}

export interface StandingsExtras {
  /** Raw `standings?group=7` (NFC); null/undefined when that request failed. */
  nfc?: Raw | null
  /** Parsed FPI (see fpiFromEspn); null when unavailable. */
  fpi?: Record<string, TeamFpi> | null
}

/**
 * `standings?group=8` (AFC with 4 division children; id "12" = AFC North), plus optionally the
 * NFC (`group=7`) and ESPN FPI. `league` is AFC then NFC, both in seed/rank order. `division` is
 * `teamId`'s division (the ESPN child that lists the team, else rows with its division name).
 */
export function standingsFromEspn(raw: Raw, fetchedAt: string, extras: StandingsExtras = {}, teamId: string = DEFAULT_TEAM_ID): Standings {
  const afc = conferenceFromEspn(raw, 'AFC')
  const nfc = extras.nfc ? conferenceFromEspn(extras.nfc, 'NFC') : null
  const mine = teamProfile(teamId)
  const conf = mine.conference === 'AFC' ? afc : nfc
  const division =
    conf?.rowsByDiv.find((d) => d.rows.some((r) => r.team.id === mine.id))?.rows ??
    conf?.all.filter((r) => r.conference === mine.conference && r.division === mine.division) ??
    []
  const nfcRows = nfc ? nfc.bySeed.filter((r) => r.conference === 'NFC') : []
  return {
    season: afc.rowsByDiv.find((d) => d.season !== null)?.season ?? int(raw?.season?.year) ?? new Date(fetchedAt).getUTCFullYear(),
    division,
    conference: afc.bySeed,
    nfc: nfcRows,
    league: [...afc.bySeed, ...nfcRows],
    fpi: extras.fpi ?? null,
    fetchedAt,
  }
}

// ---------------------------------------------------------------- FPI (core powerindex)

const PROB_KEYS = ['probmakeplayoffs', 'probwindiv', 'probmakeconfchamp', 'probwintitle'] as const

const round1 = (x: number) => Math.round(Math.min(100, Math.max(0, x)) * 10) / 10

/**
 * Core `seasons/{y}/powerindex` pages → FPI by ESPN team id. Teams come from
 * `items[].team.$ref` (".../teams/{id}?..."); values from `items[].predictives[]` by name.
 * Probabilities are 0-100 in the feed ("52.8%"); if every probability across the league is
 * <= 1 the feed switched to 0-1 and is scaled. There is no first-round-bye probability in the
 * feed, so `byePct` is null.
 */
export function fpiFromEspn(pages: Raw[]): Record<string, TeamFpi> {
  const rows: { id: string; it: Raw; v: (n: string) => number | null }[] = []
  for (const page of pages) {
    for (const it of arr(page?.items)) {
      const id = /\/teams\/(\d+)/.exec(str(it?.team?.$ref) ?? '')?.[1]
      if (!id) continue
      const preds = arr(it?.predictives)
      rows.push({ id, it, v: (n: string) => num(preds.find((p) => p?.name === n)?.value) })
    }
  }
  const probs = rows.flatMap((r) => PROB_KEYS.map((k) => r.v(k)).filter((x): x is number => x !== null))
  const scale = probs.length > 0 && Math.max(...probs) <= 1 ? 100 : 1
  const pct = (x: number | null) => (x === null ? null : round1(x * scale))
  const out: Record<string, TeamFpi> = {}
  for (const { id, it, v } of rows) {
    const fpi = v('fpi')
    if (fpi === null) continue
    const rank = v('fpirank')
    out[id] = {
      fpi,
      fpiRank: rank !== null && rank > 0 ? Math.trunc(rank) : null,
      projectedWins: v('projectedw'),
      projectedLosses: v('projectedl'),
      playoffPct: pct(v('probmakeplayoffs')),
      divisionPct: pct(v('probwindiv')),
      byePct: null,
      confChampPct: pct(v('probmakeconfchamp')),
      titlePct: pct(v('probwintitle')),
      lastUpdated: iso(it?.lastUpdated),
    }
  }
  return out
}

// ---------------------------------------------------------------- live game

function playFrom(p: Raw, driveTeamId: string | null): Play {
  return {
    id: str(p?.id) ?? '',
    period: int(p?.period?.number) ?? 0,
    clock: str(p?.clock?.displayValue) ?? '',
    text: str(p?.text) ?? '',
    type: str(p?.type?.text) ?? '',
    teamId: str(p?.start?.team?.id) ?? driveTeamId,
    downDistanceText: str(p?.start?.downDistanceText),
    scoringPlay: bool(p?.scoringPlay) ?? false,
    isTurnover: bool(p?.isTurnover) ?? false,
    homeScore: num(p?.homeScore) ?? 0,
    awayScore: num(p?.awayScore) ?? 0,
    ...playEndFrom(p?.end),
  }
}

/** Field state after the snap (verified on finals: play.end.{down,distance,yardsToEndzone,team.id}). */
function playEndFrom(end: Raw): Pick<Play, 'endDown' | 'endDistance' | 'endYardsToEndzone' | 'endPossessionTeamId'> {
  if (!end || typeof end !== 'object') return {}
  const down = int(end.down)
  return {
    endDown: down !== null && down >= 1 && down <= 4 ? down : null,
    endDistance: int(end.distance),
    endYardsToEndzone: int(end.yardsToEndzone),
    endPossessionTeamId: str(end.team?.id),
  }
}

function driveFrom(d: Raw, current: boolean): Drive {
  const teamId = str(d?.team?.id) ?? ''
  // Plays most recent first (same ordering as drives).
  const plays = arr(d?.plays)
    .map((p) => playFrom(p, teamId || null))
    .reverse()
  return {
    id: str(d?.id) ?? '',
    teamId,
    description: str(d?.description) ?? '',
    result: str(d?.displayResult) ?? str(d?.result),
    startText: str(d?.start?.text),
    endText: str(d?.end?.text),
    isScore: bool(d?.isScore) ?? false,
    plays,
    current,
  }
}

/** drives.previous (chronological) + drives.current (live only, unverified) → most recent first. */
export function drivesFrom(drives: Raw): Drive[] {
  const prev = arr(drives?.previous).map((d) => driveFrom(d, false))
  const cur = drives?.current && typeof drives.current === 'object' ? driveFrom(drives.current, true) : null
  const out = prev.filter((d) => !cur || d.id !== cur.id).reverse()
  if (cur) out.unshift(cur)
  return out
}

function scoringPlayFrom(p: Raw): ScoringPlay {
  return {
    id: str(p?.id) ?? '',
    period: int(p?.period?.number) ?? 0,
    clock: str(p?.clock?.displayValue) ?? '',
    teamId: str(p?.team?.id) ?? '',
    text: str(p?.text) ?? '',
    type: str(p?.scoringType?.abbreviation) ?? str(p?.type?.abbreviation) ?? '',
    homeScore: num(p?.homeScore) ?? 0,
    awayScore: num(p?.awayScore) ?? 0,
  }
}

/**
 * Scoring plays credited to the team that SCORED (ESPN scoringPlay.team), never the drive's
 * offense: a defensive fumble-return TD happens on the other team's drive. When team is missing,
 * fall back to whichever side's score went up since the previous scoring play.
 */
export function scoringPlaysFrom(list: unknown, homeId: string, awayId: string): ScoringPlay[] {
  let prevHome = 0
  let prevAway = 0
  return arr(list).map((raw) => {
    const p = scoringPlayFrom(raw)
    if (!p.teamId) {
      const dh = p.homeScore - prevHome
      const da = p.awayScore - prevAway
      if (dh > 0 && da <= 0) p.teamId = homeId
      else if (da > 0 && dh <= 0) p.teamId = awayId
    }
    prevHome = p.homeScore
    prevAway = p.awayScore
    return p
  })
}

function shortNameOf(a: Raw): string {
  const s = str(a?.shortName)
  if (s) return s
  const first = str(a?.firstName)
  const last = str(a?.lastName)
  if (first && last) return `${first[0]}. ${last}`
  return str(a?.displayName) ?? ''
}

function teamStatsFrom(box: Raw, homeId: string): StatLine[] {
  const teams = arr(box?.teams)
  const homeT = teams.find((t) => t?.homeAway === 'home') ?? teams.find((t) => str(t?.team?.id) === homeId)
  const awayT = teams.find((t) => t?.homeAway === 'away') ?? teams.find((t) => t !== homeT)
  const homeStats = arr(homeT?.statistics)
  const awayStats = arr(awayT?.statistics)
  const names = [...new Set([...homeStats, ...awayStats].map((s) => str(s?.name)).filter((n): n is string => !!n))]
  return names.map((name) => {
    const h = homeStats.find((s) => s?.name === name)
    const a = awayStats.find((s) => s?.name === name)
    return {
      name,
      label: str(h?.label) ?? str(a?.label) ?? name,
      home: str(h?.displayValue) ?? '-',
      away: str(a?.displayValue) ?? '-',
    }
  })
}

function playerStatsFrom(box: Raw): PlayerStatCategory[] {
  const out: PlayerStatCategory[] = []
  for (const team of arr(box?.players)) {
    const teamId = str(team?.team?.id) ?? ''
    for (const cat of arr(team?.statistics)) {
      out.push({
        teamId,
        name: str(cat?.name) ?? '',
        label: str(cat?.text) ?? str(cat?.name) ?? '',
        columns: arr(cat?.labels).map((l) => str(l) ?? ''),
        rows: arr(cat?.athletes).map((a) => ({
          name: str(a?.athlete?.displayName) ?? '',
          shortName: shortNameOf(a?.athlete),
          jersey: str(a?.athlete?.jersey),
          position: str(a?.athlete?.position?.abbreviation),
          stats: arr(a?.stats).map((s) => str(s) ?? ''),
        })),
      })
    }
  }
  return out
}

function leadersFrom(list: unknown): Leader[] {
  const out: Leader[] = []
  for (const team of arr(list)) {
    const teamId = str(team?.team?.id) ?? ''
    for (const cat of arr(team?.leaders)) {
      const top = arr(cat?.leaders)[0]
      if (!top) continue
      out.push({
        category: str(cat?.name) ?? '',
        label: str(cat?.displayName) ?? str(cat?.name) ?? '',
        teamId,
        name: str(top?.athlete?.displayName) ?? str(top?.athlete?.fullName) ?? '',
        shortName: shortNameOf(top?.athlete),
        position: str(top?.athlete?.position?.abbreviation),
        jersey: str(top?.athlete?.jersey),
        value: str(top?.displayValue) ?? '',
      })
    }
  }
  return out
}

function ordinal(n: number): string {
  return ['', '1st', '2nd', '3rd', '4th'][n] ?? `${n}th`
}

/**
 * Situation for a live game. Sources in priority order:
 *  1. `header.competitions[0].situation` (summary; live shape UNVERIFIED),
 *  2. core `/competitions/{id}/situation` (verified field names; fetched by the route only when live),
 *  3. the most recent play's `end` state (verified on finals).
 * yardLine convention (verified on play.start in 401873119): 0..100 measured from the HOME goal
 * line, so yardsToEndzone = 100 - yardLine when home has the ball, = yardLine when away has it.
 */
export function situationFrom(
  headerSit: Raw | null,
  coreSit: Raw | null,
  latestPlayRaw: Raw | null,
  homeId: string,
  awayId: string,
  possessionFromCompetitors: string | null,
): Situation {
  const s = { ...(coreSit ?? {}), ...(headerSit ?? {}) } as Raw
  const end = latestPlayRaw?.end ?? null
  const possessionTeamId =
    str(s.possession) ?? possessionFromCompetitors ?? str(end?.team?.id) ?? str(latestPlayRaw?.start?.team?.id)
  // If the situation object carries a field position, never mix it with the (older) play state.
  const fromSit = int(s.yardLine) !== null
  const down = int(s.down) ?? (fromSit ? null : int(end?.down))
  const distance = int(s.distance) ?? (fromSit ? null : int(end?.distance))
  let yardLine = int(s.yardLine) ?? int(end?.yardLine)
  let yardsToEndzone = int(s.yardsToEndzone) ?? (fromSit ? null : int(end?.yardsToEndzone))
  if (yardsToEndzone === null && yardLine !== null && possessionTeamId) {
    if (possessionTeamId === homeId) yardsToEndzone = 100 - yardLine
    else if (possessionTeamId === awayId) yardsToEndzone = yardLine
  }
  const possessionText = str(s.possessionText) ?? (fromSit ? null : str(end?.possessionText))
  let downDistanceText = str(s.downDistanceText) ?? (fromSit ? null : str(end?.downDistanceText))
  if (!downDistanceText && down && down > 0 && distance !== null) {
    downDistanceText = `${ordinal(down)} & ${distance}${possessionText ? ` at ${possessionText}` : ''}`
  }
  // Between plays that have no down (kickoff, extra point, right after a score, timeouts) ESPN sends
  // down -1, yardsToEndzone 0 (or yardLine 100) and often isRedZone: true. Seen live in 401873129
  // after a Panthers TD ("Ball on CIN 0" + Red zone). With no real down, a goal-line spot is a
  // placeholder and there is no red zone.
  const liveDown = down !== null && down > 0
  if (!liveDown && yardsToEndzone !== null && (yardsToEndzone <= 0 || yardsToEndzone >= 100)) yardsToEndzone = null
  if (!liveDown && yardLine !== null && (yardLine <= 0 || yardLine >= 100)) yardLine = null
  const isRedZone = liveDown && yardsToEndzone !== null && yardsToEndzone > 0 && (bool(s.isRedZone) ?? yardsToEndzone <= 20)
  return {
    possessionTeamId,
    down: liveDown ? down : null,
    distance,
    yardLine,
    yardsToEndzone,
    downDistanceText,
    possessionText,
    isRedZone,
    homeTimeouts: int(s.homeTimeouts),
    awayTimeouts: int(s.awayTimeouts),
    lastPlayText: str(s.lastPlay?.text) ?? str(latestPlayRaw?.text),
  }
}

/** Latest raw play from drives (current drive last play, else last previous drive's last play). */
function latestPlayRaw(drives: Raw): Raw | null {
  const cur = arr(drives?.current?.plays)
  if (cur.length) return cur[cur.length - 1]
  const prev = arr(drives?.previous)
  for (let i = prev.length - 1; i >= 0; i--) {
    const plays = arr(prev[i]?.plays)
    if (plays.length) return plays[plays.length - 1]
  }
  return null
}

/** A game's TV list as `teamId`'s fans see it: national plus that side's local listings (both sides' for anyone else). */
export function liveBroadcastsFor(sum: Raw, teamId: string): LiveGame['broadcasts'] {
  const comp = arr(sum?.header?.competitions)[0] ?? {}
  const competitors = arr(comp.competitors)
  const homeC = competitors.find((c) => c?.homeAway === 'home') ?? competitors[0] ?? {}
  const awayC = competitors.find((c) => c?.homeAway === 'away') ?? competitors[1] ?? {}
  const home = teamFromEspn(homeC.team ?? { id: homeC.id })
  const away = teamFromEspn(awayC.team ?? { id: awayC.id })
  const side = home.id === teamId ? 'home' : away.id === teamId ? 'away' : null
  return broadcastsFromEspn(comp.broadcasts, side, side === 'home' ? away.name : side === 'away' ? home.name : undefined)
}

/**
 * True while a game somewhere in the league kicked off within the last `withinMs` and is final:
 * ESPN's standings lag finals by minutes, so the shared standings copy must be kept only briefly.
 */
export function leagueJustPlayed(scoreboard: Raw, now: number, withinMs: number): boolean {
  return arr(scoreboard?.events).some((e) => {
    const t = Date.parse(str(e?.date) ?? '')
    return Number.isFinite(t) && t <= now && now - t < withinMs && str(e?.status?.type?.state) === 'post'
  })
}

/** `teamId` decides which side's local TV is kept in `broadcasts` (both teams' markets otherwise). */
export function liveGameFromSummary(sum: Raw, coreSituation: Raw | null, fetchedAt: string, teamId: string = DEFAULT_TEAM_ID): LiveGame {
  const comp = arr(sum?.header?.competitions)[0] ?? {}
  const competitors = arr(comp.competitors)
  const homeC = competitors.find((c) => c?.homeAway === 'home') ?? competitors[0] ?? {}
  const awayC = competitors.find((c) => c?.homeAway === 'away') ?? competitors[1] ?? {}
  const home = teamFromEspn(homeC.team ?? { id: homeC.id })
  const away = teamFromEspn(awayC.team ?? { id: awayC.id })
  const st = comp.status ?? {}
  const status = statusFromEspn(str(st?.type?.name), str(st?.type?.state) ?? str(sum?.meta?.gameState))
  const state = stateFromEspn(str(st?.type?.state) ?? str(sum?.meta?.gameState), status)
  const statusDetail = str(st?.type?.detail) ?? str(st?.type?.description) ?? ''
  const lines = (c: Raw) => arr(c?.linescores).map((l) => num(l?.displayValue) ?? num(l?.value) ?? 0)
  const homeLinescores = lines(homeC)
  const awayLinescores = lines(awayC)
  // Header status on finals carries only `type`; live games are expected to add period/displayClock.
  const period = int(st?.period) ?? Math.max(homeLinescores.length, awayLinescores.length)
  const record = (c: Raw) => str(arr(c?.record).find((r) => r?.type === 'total')?.summary)
  const possessionFromCompetitors = str(competitors.find((c) => c?.possession === true)?.id)
  let situation =
    state === 'in'
      ? situationFrom(comp.situation ?? null, coreSituation, latestPlayRaw(sum?.drives), home.id, away.id, possessionFromCompetitors)
      : null
  // Between halves / quarters the last play's down & distance is stale: keep only timeouts + last play.
  if (situation && status === 'halftime') {
    situation = {
      ...situation,
      possessionTeamId: null,
      down: null,
      distance: null,
      yardLine: null,
      yardsToEndzone: null,
      downDistanceText: null,
      possessionText: null,
      isRedZone: false,
    }
  }
  const wp = arr(sum?.winprobability)
  const lastWp = wp.length ? num(wp[wp.length - 1]?.homeWinPercentage) : null
  const attendance = int(sum?.gameInfo?.attendance)
  return {
    gameId: str(sum?.header?.id) ?? str(comp.id) ?? '',
    state,
    status,
    statusDetail,
    period,
    clock: str(st?.displayClock) ?? (state === 'pre' ? '15:00' : '0:00'),
    home,
    away,
    homeScore: score(homeC.score) ?? 0, // string ("30") or {value, displayValue}
    awayScore: score(awayC.score) ?? 0,
    homeLinescores,
    awayLinescores,
    homeRecord: record(homeC),
    awayRecord: record(awayC),
    situation,
    scoringPlays: scoringPlaysFrom(sum?.scoringPlays, home.id, away.id),
    drives: drivesFrom(sum?.drives),
    teamStats: teamStatsFrom(sum?.boxscore, home.id),
    playerStats: playerStatsFrom(sum?.boxscore),
    leaders: leadersFrom(sum?.leaders),
    winProbabilityHome: lastWp,
    venue: venueFrom(sum?.gameInfo?.venue),
    broadcasts: liveBroadcastsFor(sum, teamId),
    attendance: attendance && attendance > 0 ? attendance : null,
    overtime: period > 4 || /OT/.test(statusDetail),
    lastUpdatedUpstream: iso(sum?.meta?.lastUpdatedAt),
    fetchedAt,
  }
}

// ---------------------------------------------------------------- news / injuries

/** ESPN news: headline, description, published, web link and the feed thumbnail (hotlinked; no body text). */
function newsImageFromEspn(a: Raw): NewsImage | null {
  const imgs = arr(a?.images).filter((i) => typeof i?.url === 'string' && /^https:\/\//.test(i.url))
  if (!imgs.length) return null
  const landscape = imgs.find((i) => typeof i?.width === 'number' && typeof i?.height === 'number' && i.width > i.height)
  const i = landscape ?? imgs[0]
  return {
    url: i.url as string,
    width: typeof i?.width === 'number' ? i.width : null,
    height: typeof i?.height === 'number' ? i.height : null,
    credit: str(i?.credit) ?? str(i?.caption),
  }
}

export function newsFromEspn(raw: Raw): NewsItem[] {
  const out: NewsItem[] = []
  for (const a of arr(raw?.articles)) {
    const url = str(a?.links?.web?.href)
    const title = str(a?.headline)
    const publishedAt = iso(a?.published) ?? iso(a?.lastModified)
    if (!url || !title || !publishedAt) continue
    out.push({ id: `espn-${str(a?.id) ?? url}`, title, summary: str(a?.description), url, source: 'espn', publishedAt, image: newsImageFromEspn(a) })
  }
  return out
}

/**
 * `injuries?team={id}`: flat `injuries[]`. We expose status + body part only; RotoWire-sourced
 * `longComment`/`shortComment` are licensed editorial text and are deliberately dropped.
 * "Active" entries (returned-from-injury notes) are omitted.
 */
export function injuriesFromEspn(raw: Raw, teamId: string = DEFAULT_TEAM_ID): InjuryItem[] {
  let list = arr(raw?.injuries)
  // League-wide shape fallback: injuries[] = teams with nested injuries[].
  if (list.length && Array.isArray(list[0]?.injuries)) {
    list = list.filter((t) => str(t?.id) === teamId).flatMap((t) => arr(t?.injuries))
  }
  const out: InjuryItem[] = []
  for (const i of list) {
    const status = str(i?.status)
    const name = str(i?.athlete?.displayName)
    if (!status || !name || status.toLowerCase() === 'active') continue
    out.push({
      name,
      position: str(i?.athlete?.position?.abbreviation),
      status,
      statusCode: str(i?.type?.abbreviation),
      detail: str(i?.details?.type) ?? str(i?.details?.location),
      date: iso(i?.date),
    })
  }
  return out
}
