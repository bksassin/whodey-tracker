// ESPN (undocumented, unofficial) endpoints. Shapes verified in docs/research/espn-api.md.
import { fetchJson, type UpstreamEnv } from './http'

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl'
const SITE_V2 = 'https://site.api.espn.com/apis/v2/sports/football/nfl'
const CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl'

export const espn = {
  scoreboard: (env: UpstreamEnv) => fetchJson(`${SITE}/scoreboard`, env),
  /** Postseason week (1 Wild Card, 2 Divisional, 3 Conference, 4 Pro Bowl, 5 Super Bowl) of a season. */
  postseasonWeek: (env: UpstreamEnv, season: number, week: number) =>
    fetchJson(`${SITE}/scoreboard?seasontype=3&week=${week}&dates=${season}`, env),
  /** A past (or this) season's conference standings: group 8 AFC, 7 NFC. Final seeds after Week 18. */
  standingsFor: (env: UpstreamEnv, season: number, group: 7 | 8) => fetchJson(`${SITE_V2}/standings?season=${season}&group=${group}`, env),
  /** seasontype 1 = pre, 2 = reg, 3 = post */
  teamSchedule: (env: UpstreamEnv, season: number, seasontype: 1 | 2 | 3) =>
    fetchJson(`${SITE}/teams/cin/schedule?season=${season}&seasontype=${seasontype}`, env),
  team: (env: UpstreamEnv) => fetchJson(`${SITE}/teams/cin`, env),
  summary: (env: UpstreamEnv, eventId: string) => fetchJson(`${SITE}/summary?event=${encodeURIComponent(eventId)}`, env),
  /** group 8 = AFC (children = 4 divisions) */
  standingsAfc: (env: UpstreamEnv) => fetchJson(`${SITE_V2}/standings?group=8`, env),
  /** group 7 = NFC (children = 4 divisions). Note: group 9 is the whole league (2 conference children). */
  standingsNfc: (env: UpstreamEnv) => fetchJson(`${SITE_V2}/standings?group=7`, env),
  /** ESPN FPI for every team (core API, paged; 32 teams fit in limit=50 but pageCount is honoured). */
  powerIndex: (env: UpstreamEnv, season: number, page = 1) =>
    fetchJson(`${CORE}/seasons/${season}/powerindex?limit=50${page > 1 ? `&page=${page}` : ''}`, env),
  news: (env: UpstreamEnv) => fetchJson(`${SITE}/news?team=4&limit=20`, env),
  injuries: (env: UpstreamEnv) => fetchJson(`${SITE}/injuries?team=4`, env),
  /** Team roster grouped by list (offense/defense/specialTeam/injuredReserveOrOut/suspended/practiceSquad), coach. */
  roster: (env: UpstreamEnv) => fetchJson(`${SITE}/teams/4/roster`, env),
  /** Team statistical leaders (14 categories, athletes as $ref). seasontype 2 = regular season. 404 for a season not started. */
  teamLeaders: (env: UpstreamEnv, season: number, seasontype: 2 | 3 = 2) =>
    fetchJson(`${CORE}/seasons/${season}/types/${seasontype}/teams/4/leaders`, env),
  /** Team depth chart (core API): formations → positions → athletes with rank (1 = starter). */
  depthChart: (env: UpstreamEnv, season: number) => fetchJson(`${CORE}/seasons/${season}/teams/4/depthcharts`, env),
  /** One athlete (core API): name, jersey, position. Only used for a stat leader no longer on the roster. */
  coreAthlete: (env: UpstreamEnv, season: number, athleteId: string) =>
    fetchJson(`${CORE}/seasons/${season}/athletes/${encodeURIComponent(athleteId)}`, env),
  /** Tiny live resource: down, distance, yardLine, isRedZone, home/awayTimeouts, lastPlay.$ref */
  /** Betting lines per provider (DraftKings first): open/close/current spread, total, moneylines. */
  odds: (env: UpstreamEnv, eventId: string) => {
    const id = encodeURIComponent(eventId)
    return fetchJson(`${CORE}/events/${id}/competitions/${id}/odds`, env)
  },
  /** ESPN FPI matchup predictor: home/awayTeam.statistics[] gameProjection (win %), matchupQuality. Kept after the game. */
  predictor: (env: UpstreamEnv, eventId: string) => {
    const id = encodeURIComponent(eventId)
    return fetchJson(`${CORE}/events/${id}/competitions/${id}/predictor`, env)
  },
  coreSituation: (env: UpstreamEnv, eventId: string) => {
    const id = encodeURIComponent(eventId)
    return fetchJson(`${CORE}/events/${id}/competitions/${id}/situation`, env)
  },
}
