// Club news feeds (headline, short description, thumbnail and link only). Which clubs may be read, and
// why, is in src/lib/clubSites.ts.
import type { ClubSite } from '../../src/lib/clubSites'
import { fetchText, type UpstreamEnv } from './http'

export const clubFeedUrl = (club: ClubSite) => `https://www.${club.domain}/rss/news`

export const rss = {
  clubNews: (env: UpstreamEnv, club: ClubSite) => fetchText(clubFeedUrl(club), env, 'application/rss+xml, application/xml, text/xml'),
}
