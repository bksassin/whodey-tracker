// nflverse games.csv → Schedule (fallback when ESPN fails). Pure, no network.
// Columns verified in docs/research/alternative-data-sources.md §2.2. gameday+gametime are
// Eastern wall clock. No TV column and no preseason rows exist in this file.
import type { Game, GameStatus, LeagueGame, LeagueGames, LeagueSeasonType, RecordSummary, Schedule, SeasonType } from '../../src/lib/types'
import { BENGALS, teamByAbbr, teamRef } from '../../src/lib/teams'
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

export function scheduleFromNflverse(csv: string, season: number, now: number, fetchedAt: string): Schedule {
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
    if (homeAbbr !== BENGALS.nflverseAbbr && awayAbbr !== BENGALS.nflverseAbbr) continue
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
    const isHome = homeInfo.id === BENGALS.id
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
