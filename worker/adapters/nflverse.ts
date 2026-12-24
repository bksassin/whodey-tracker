// nflverse games.csv → Schedule (fallback when ESPN fails). Pure, no network.
// Columns verified in docs/research/alternative-data-sources.md §2.2. gameday+gametime are
// Eastern wall clock. No TV column and no preseason rows exist in this file.
import type { Game, GameStatus, LeagueGame, LeagueGames, LeagueSeasonType, OddsHistory, OddsHistoryGame, RecordSummary, RoofKind, Schedule, SeasonType } from '../../src/lib/types'
import { DEFAULT_TEAM_ID, nflverseAbbrs, teamByAbbr, teamProfile, teamRef } from '../../src/lib/teams'
import { easternToUtcIso } from '../../src/lib/eastern'
import { weekLabel } from './common'

/** Minimal RFC-4180 CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else q = false
      } else field += ch
    } else if (ch === '"') q = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.length > 1 || (r[0] ?? '') !== '')
}

const POST_WEEK: Record<string, number> = { WC: 1, DIV: 2, CON: 3, SB: 4 }

/** `teamId`'s games of `season` from nflverse games.csv (ESPN schedule fallback). */
export function scheduleFromNflverse(csv: string, season: number, now: number, fetchedAt: string, teamId: string = DEFAULT_TEAM_ID): Schedule {
  const mine = teamProfile(teamId).team
  const abbrs = nflverseAbbrs(mine)
  const rows = parseCsv(csv)
  const header = rows[0] ?? []
  const col = (name: string) => header.indexOf(name)
  const idx = {
    gameId: col('game_id'),
    season: col('season'),
    type: col('game_type'),
    week: col('week'),
    gameday: col('gameday'),
    gametime: col('gametime'),
    away: col('away_team'),
    awayScore: col('away_score'),
    home: col('home_team'),
    homeScore: col('home_score'),
    location: col('location'),
    overtime: col('overtime'),
    espn: col('espn'),
    stadium: col('stadium'),
    roof: col('roof'),
  }
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '')
  const games: Game[] = []
  for (const r of rows.slice(1)) {
    if (get(r, idx.season) !== String(season)) continue
    const homeAbbr = get(r, idx.home)
    const awayAbbr = get(r, idx.away)
    if (!abbrs.includes(homeAbbr) && !abbrs.includes(awayAbbr)) continue
    const homeInfo = teamByAbbr(homeAbbr)
    const awayInfo = teamByAbbr(awayAbbr)
    if (!homeInfo || !awayInfo) continue
    const gt = get(r, idx.type)
    const seasonType: SeasonType = gt === 'REG' ? 'reg' : gt in POST_WEEK ? 'post' : 'pre'
    const week = seasonType === 'post' ? POST_WEEK[gt]! : Number(get(r, idx.week)) || 0
    const gameday = get(r, idx.gameday)
    if (!gameday) continue
    const gametime = get(r, idx.gametime)
    const date = easternToUtcIso(gameday, gametime || null)
    const hs = get(r, idx.homeScore)
    const as = get(r, idx.awayScore)
    const final = hs !== '' && as !== ''
    const homeScore = final ? Number(hs) : null
    const awayScore = final ? Number(as) : null
    const isHome = homeInfo.id === mine.id
    const home = teamRef(homeInfo)
    const away = teamRef(awayInfo)
    const overtime = final && get(r, idx.overtime) === '1'
    let result: Game['result'] = null
    if (final && homeScore !== null && awayScore !== null) {
      const us = isHome ? homeScore : awayScore
      const them = isHome ? awayScore : homeScore
      result = us > them ? 'W' : us < them ? 'L' : 'T'
    }
    // nflverse lists a placeholder 13:00 for Week 18 before the NFL sets the slate (decided
    // after Week 17). Treat it as unconfirmed while the game is more than 6 days out.
    const placeholderWeek18 = seasonType === 'reg' && week === 18 && Date.parse(date) - now > 6 * 86_400_000
    const status: GameStatus = final ? 'final' : 'scheduled'
    const stadium = get(r, idx.stadium)
    const roof = get(r, idx.roof)
    games.push({
      id: get(r, idx.espn) || get(r, idx.gameId),
      season,
      seasonType,
      week,
      weekLabel: weekLabel(seasonType, week),
      date,
      timeValid: !!gametime && !placeholderWeek18,
      state: final ? 'post' : 'pre',
      status,
      statusDetail: final ? (overtime ? 'Final/OT' : 'Final') : placeholderWeek18 || !gametime ? 'TBD' : 'Scheduled',
      home,
      away,
      homeScore,
      awayScore,
      venue: stadium ? { name: stadium, ...(roof ? { indoor: roof === 'dome' || roof === 'closed' } : {}) } : null,
      neutralSite: get(r, idx.location) === 'Neutral',
      broadcasts: [], // nflverse has no TV column
      isHome,
      opponent: isHome ? away : home,
      result,
      overtime,
    })
  }
  games.sort((a, b) => a.date.localeCompare(b.date))
  return { season, byeWeek: byeWeekFrom(games), record: recordFromGames(games), games, source: 'nflverse', fetchedAt }
}

function byeWeekFrom(games: Game[]): number | null {
  const reg = new Set(games.filter((g) => g.seasonType === 'reg').map((g) => g.week))
  if (reg.size < 10) return null // schedule not fully present; do not guess
  const maxWeek = Math.max(...reg)
  for (let w = 1; w <= maxWeek; w++) if (!reg.has(w)) return w
  return null
}

function recordFromGames(games: Game[]): RecordSummary | null {
  const reg = games.filter((g) => g.seasonType === 'reg' && g.result)
  if (!reg.length) return null
  const wins = reg.filter((g) => g.result === 'W').length
  const losses = reg.filter((g) => g.result === 'L').length
  const ties = reg.filter((g) => g.result === 'T').length
  return {
    wins,
    losses,
    ties,
    summary: `${wins}-${losses}${ties ? `-${ties}` : ''}`,
    streak: null,
    playoffSeed: null,
    divisionRecord: null,
    standingSummary: null,
  }
}

// ---------------------------------------------------------------- whole-league games

/** nflverse abbreviations that differ from ESPN's (current franchises only; OAK/SD/STL are left as-is). */
const NFLVERSE_TO_ESPN: Record<string, string> = { LA: 'LAR', WAS: 'WSH', JAC: 'JAX', LVR: 'LV' }

export function espnAbbr(nflverseAbbr: string): string {
  const a = nflverseAbbr.trim().toUpperCase()
  return NFLVERSE_TO_ESPN[a] ?? a
}

/**
 * nflverse games.csv → every game of `season` (all 32 teams), ESPN abbreviations.
 * Only the season's lines are parsed (game_id starts with "<season>_"), so a fill of the
 * ~2 MB file stays cheap. Postseason weeks are 1-4 (WC, DIV, CON, SB) like the schedule.
 */
export function leagueGamesFromNflverse(csv: string, season: number, fetchedAt: string): LeagueGames {
  const nl = csv.indexOf('\n')
  const headerLine = (nl >= 0 ? csv.slice(0, nl) : csv).replace(/\r$/, '')
  const prefix = `${season}_`
  const body = csv
    .slice(nl + 1)
    .split(/\r?\n/)
    .filter((l) => l.startsWith(prefix))
  const rows = parseCsv([headerLine, ...body].join('\n'))
  const header = rows[0] ?? []
  const col = (name: string) => header.indexOf(name)
  const idx = {
    gameId: col('game_id'),
    season: col('season'),
    type: col('game_type'),
    week: col('week'),
    gameday: col('gameday'),
    gametime: col('gametime'),
    away: col('away_team'),
    awayScore: col('away_score'),
    home: col('home_team'),
    homeScore: col('home_score'),
    espn: col('espn'),
  }
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '')
  const games: LeagueGame[] = []
  for (const r of rows.slice(1)) {
    if (get(r, idx.season) !== String(season)) continue
    const gt = get(r, idx.type)
    const seasonType: LeagueSeasonType = gt === 'REG' ? 'regular' : gt in POST_WEEK ? 'post' : 'pre'
    const week = seasonType === 'post' ? POST_WEEK[gt]! : Number(get(r, idx.week)) || 0
    const gameday = get(r, idx.gameday)
    const gametime = get(r, idx.gametime)
    const hs = get(r, idx.homeScore)
    const as = get(r, idx.awayScore)
    const final = hs !== '' && as !== '' && Number.isFinite(Number(hs)) && Number.isFinite(Number(as))
    games.push({
      id: get(r, idx.espn) || get(r, idx.gameId),
      week,
      seasonType,
      kickoff: /^\d{4}-\d{2}-\d{2}$/.test(gameday) ? easternToUtcIso(gameday, gametime || null) : null,
      homeAbbr: espnAbbr(get(r, idx.home)),
      awayAbbr: espnAbbr(get(r, idx.away)),
      homeScore: final ? Number(hs) : null,
      awayScore: final ? Number(as) : null,
      final,
    })
  }
  const order = { pre: 0, regular: 1, post: 2 } as const
  games.sort((a, b) => order[a.seasonType] - order[b.seasonType] || a.week - b.week || (a.kickoff ?? '').localeCompare(b.kickoff ?? ''))
  return { season, games, fetchedAt, source: 'nflverse' }
}

// ---------------------------------------------------------------- team betting-line history

/** First season nflverse games.csv covers. */
export const ODDS_HISTORY_FROM = 1999

const ROOFS: readonly RoofKind[] = ['outdoors', 'dome', 'closed', 'open']

/**
 * The team's spread from nflverse `spread_line`. nflverse defines spread_line as the home team's
 * expected margin (positive = home favored; checked against ESPN closing lines and the moneylines),
 * so the team's line is -spread_line at home and +spread_line away. Negative = team favored.
 */
export function teamSpread(spreadLine: number | null, teamHome: boolean): number | null {
  if (spreadLine == null) return null
  const v = teamHome ? -spreadLine : spreadLine
  return v === 0 ? 0 : v // no -0
}

/** Against the spread: margin + spread > 0 cover, = 0 push, < 0 miss. */
export function atsResult(margin: number | null, spread: number | null): OddsHistoryGame['ats'] {
  if (margin == null || spread == null) return null
  const d = margin + spread
  return d > 0 ? 'cover' : d < 0 ? 'miss' : 'push'
}

export function ouResult(combined: number | null, total: number | null): OddsHistoryGame['ou'] {
  if (combined == null || total == null) return null
  return combined > total ? 'over' : combined < total ? 'under' : 'push'
}

export function favoriteOf(spread: number | null): OddsHistoryGame['favorite'] {
  if (spread == null) return null
  return spread < 0 ? 'bengals' : spread > 0 ? 'opponent' : 'pick'
}

/**
 * nflverse games.csv → every regular-season and playoff game of `teamId` (closing lines, venue,
 * weather, QBs, coaches, referee). Keeps finals, plus the latest season's unplayed games
 * (scores and results null). Only lines whose game_id names the team are parsed. Pure.
 */
export function oddsHistoryFromNflverse(csv: string, fetchedAt: string, teamId: string = DEFAULT_TEAM_ID): OddsHistory {
  // Includes a relocated team's older abbreviations (OAK, SD, STL).
  const abbrs = nflverseAbbrs(teamProfile(teamId).team)
  const mine = new Set(abbrs)
  const nl = csv.indexOf('\n')
  const headerLine = (nl >= 0 ? csv.slice(0, nl) : csv).replace(/\r$/, '')
  const idRe = new RegExp(`^\\d{4}_\\d{2}_(?:(?:${abbrs.join('|')})_[A-Z]+|[A-Z]+_(?:${abbrs.join('|')})),`)
  const body = csv
    .slice(nl + 1)
    .split(/\r?\n/)
    .filter((l) => idRe.test(l))
  const rows = parseCsv([headerLine, ...body].join('\n'))
  const header = rows[0] ?? []
  const col = (name: string) => header.indexOf(name)
  const c = {
    gameId: col('game_id'),
    season: col('season'),
    type: col('game_type'),
    week: col('week'),
    gameday: col('gameday'),
    gametime: col('gametime'),
    away: col('away_team'),
    awayScore: col('away_score'),
    home: col('home_team'),
    homeScore: col('home_score'),
    location: col('location'),
    overtime: col('overtime'),
    espn: col('espn'),
    awayMl: col('away_moneyline'),
    homeMl: col('home_moneyline'),
    spread: col('spread_line'),
    total: col('total_line'),
    div: col('div_game'),
    roof: col('roof'),
    surface: col('surface'),
    temp: col('temp'),
    wind: col('wind'),
    awayQb: col('away_qb_name'),
    homeQb: col('home_qb_name'),
    awayCoach: col('away_coach'),
    homeCoach: col('home_coach'),
    referee: col('referee'),
    stadiumId: col('stadium_id'),
    stadium: col('stadium'),
  }
  const get = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '')
  const str = (r: string[], i: number) => get(r, i) || null
  const num = (r: string[], i: number) => {
    const s = get(r, i)
    if (s === '' || s.toUpperCase() === 'NA') return null
    const n = Number(s)
    return Number.isFinite(n) ? n : null
  }

  type Row = OddsHistoryGame & { _final: boolean }
  const all: Row[] = []
  for (const r of rows.slice(1)) {
    const homeRaw = get(r, c.home)
    const awayRaw = get(r, c.away)
    const home = mine.has(homeRaw)
    if (!home && !mine.has(awayRaw)) continue
    const gt = get(r, c.type)
    if (gt !== 'REG' && !(gt in POST_WEEK)) continue // preseason (and anything unknown)
    const season = Number(get(r, c.season))
    if (!Number.isInteger(season) || season < ODDS_HISTORY_FROM) continue
    const seasonType = gt === 'REG' ? 'regular' : 'post'
    const week = seasonType === 'post' ? POST_WEEK[gt]! : Number(get(r, c.week)) || 0
    const gameday = get(r, c.gameday)
    const gametime = get(r, c.gametime)
    const hs = num(r, c.homeScore)
    const as = num(r, c.awayScore)
    const final = hs != null && as != null
    const bengalsScore = final ? (home ? hs : as) : null
    const oppScore = final ? (home ? as : hs) : null
    const margin = bengalsScore != null && oppScore != null ? bengalsScore - oppScore : null
    const spread = teamSpread(num(r, c.spread), home)
    const total = num(r, c.total)
    const oppRaw = home ? awayRaw : homeRaw
    const roof = get(r, c.roof).toLowerCase()
    const surface = get(r, c.surface).toLowerCase()
    all.push({
      _final: final,
      id: get(r, c.espn) || get(r, c.gameId),
      season,
      seasonType,
      week,
      kickoff: /^\d{4}-\d{2}-\d{2}$/.test(gameday) && /^\d{1,2}:\d{2}$/.test(gametime) ? easternToUtcIso(gameday, gametime) : null,
      opponentAbbr: espnAbbr(oppRaw),
      opponentName: teamByAbbr(oppRaw)?.name ?? null,
      home,
      neutral: get(r, c.location) === 'Neutral',
      bengalsScore,
      oppScore,
      result: margin == null ? null : margin > 0 ? 'W' : margin < 0 ? 'L' : 'T',
      margin,
      spread,
      total,
      moneyline: num(r, home ? c.homeMl : c.awayMl),
      ats: atsResult(margin, spread),
      ou: ouResult(final ? hs + as : null, total),
      favorite: favoriteOf(spread),
      roof: (ROOFS as readonly string[]).includes(roof) ? (roof as RoofKind) : null,
      surface: surface || null,
      tempF: num(r, c.temp),
      windMph: num(r, c.wind),
      stadium: str(r, c.stadium),
      stadiumId: str(r, c.stadiumId),
      qb: str(r, home ? c.homeQb : c.awayQb),
      oppQb: str(r, home ? c.awayQb : c.homeQb),
      coach: str(r, home ? c.homeCoach : c.awayCoach),
      oppCoach: str(r, home ? c.awayCoach : c.homeCoach),
      referee: str(r, c.referee),
      divisionGame: get(r, c.div) === '1',
      overtime: final && get(r, c.overtime) === '1',
    })
  }
  // The latest season in the file is "current": its unplayed games stay (scores null).
  const latest = all.reduce((m, g) => Math.max(m, g.season), 0)
  const games: OddsHistoryGame[] = all
    .filter((g) => g._final || g.season === latest)
    .map(({ _final, ...g }) => g)
  const order = { regular: 0, post: 1 } as const
  games.sort((a, b) => a.season - b.season || order[a.seasonType] - order[b.seasonType] || a.week - b.week)
  const from = games.length ? games[0]!.season : ODDS_HISTORY_FROM
  return { team: teamProfile(teamId).team.abbr, seasons: { from, to: latest || from }, games, fetchedAt, source: 'nflverse' }
}
