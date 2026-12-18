// nflverse schedule CSV (CC BY 4.0 via nflverse-data; Lee Sharpe's nfldata). Fallback only.
import { fetchText, type UpstreamEnv } from './http'

export const NFLVERSE_GAMES_URL = 'https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv'

export const nflverse = {
  gamesCsv: (env: UpstreamEnv) => fetchText(NFLVERSE_GAMES_URL, env, 'text/csv, text/plain'),
}
