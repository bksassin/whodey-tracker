// Bengals.com RSS (headline + short description + link only; NFL ToS "modular content").
import { fetchText, type UpstreamEnv } from './http'

export const BENGALS_RSS_URL = 'https://www.bengals.com/rss/news'

export const rss = {
  bengalsNews: (env: UpstreamEnv) => fetchText(BENGALS_RSS_URL, env, 'application/rss+xml, application/xml, text/xml'),
}
