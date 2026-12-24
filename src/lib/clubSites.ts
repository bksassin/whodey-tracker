// Each club's own website, and whether its news feed (/rss/news) may be shown in the app.
//
// `feed: true` only when that club's terms of use have the "Modular Content" clause: content the club
// itself provides "via an RSS feed or similar technology" for use in other sites and services. Read on
// Dec 23, 2026. Its conditions, which the app follows: show the headline as it comes (no edits), credit
// the club, never suggest the club made or backs the app, take items down on request, and never show
// them next to ADS. If ads are ever turned on, the club feeds must be turned off first
// (clubSites.test.ts checks this).
//
// The other clubs' terms don't offer it, and some (Bills, Titans, Patriots) rule out automated reading,
// so their fans get ESPN's team news. Bengals.com's terms don't have the
// clause either; its feed and photos stay because the owner reports the team said it's fine (Dec 23, 2026,
// told to the owner, nothing in writing here).

export interface ClubSite {
  /** "packers.com": also the news item's `source`. */
  domain: string
  /** "Packers.com": how the source is credited. */
  label: string
  feed: boolean
  /** The terms page that offers the feed. */
  terms?: string
}

const C = (label: string, terms?: string): ClubSite => {
  const domain = label.toLowerCase()
  return { domain, label, feed: !!terms, ...(terms ? { terms: `https://www.${domain}/${terms}` } : {}) }
}

/** By ESPN team id. */
export const CLUB_SITES: Record<string, ClubSite> = {
  '1': C('AtlantaFalcons.com'),
  '2': C('BuffaloBills.com'),
  '3': C('ChicagoBears.com', 'about/terms-conditions'),
  '4': { ...C('Bengals.com'), feed: true },
  '5': C('ClevelandBrowns.com'),
  '6': C('DallasCowboys.com', 'terms/'),
  '7': C('DenverBroncos.com', 'terms-of-use/'),
  '8': C('DetroitLions.com', 'about-us/terms-and-conditions'),
  '9': C('Packers.com', 'fans/terms'),
  '10': C('TennesseeTitans.com'),
  '11': C('Colts.com'),
  '12': C('Chiefs.com', 'terms-of-use'),
  '13': C('Raiders.com', 'about/website-mobile-application-terms-of-service'),
  '14': C('TheRams.com', 'terms-and-conditions'),
  '15': C('MiamiDolphins.com'),
  '16': C('Vikings.com', 'footer/terms-and-conditions'),
  '17': C('Patriots.com'),
  '18': C('NewOrleansSaints.com', 'terms'),
  '19': C('Giants.com', 'news/giants-website-terms-and-conditions'),
  '20': C('NewYorkJets.com'),
  '21': C('PhiladelphiaEagles.com', 'footer/terms-conditions'),
  '22': C('AZCardinals.com', 'about-us/terms-conditions'),
  '23': C('Steelers.com', 'legal/terms-of-use/'),
  '24': C('Chargers.com', 'terms-and-conditions'),
  '25': C('49ers.com', 'about-us/terms-and-conditions'),
  '26': C('Seahawks.com', 'about/terms-and-conditions/'),
  '27': C('Buccaneers.com'),
  '28': C('Commanders.com'),
  '29': C('Panthers.com', 'about-us/terms-conditions'),
  '30': C('Jaguars.com'),
  '33': C('BaltimoreRavens.com', 'terms-and-conditions'),
  '34': C('HoustonTexans.com', 'news/houston-texans-website-terms-conditions'),
}

/** The club site whose feed the app reads for this team, or null (ESPN only). */
export function clubFeed(teamId: string): ClubSite | null {
  const c = CLUB_SITES[teamId]
  return c?.feed ? c : null
}

const byDomain = new Map(Object.values(CLUB_SITES).map((c) => [c.domain, c.label]))

/** How a news item's source is credited: "ESPN", "Packers.com". */
export const newsSourceLabel = (source: string): string => (source === 'espn' ? 'ESPN' : (byDomain.get(source) ?? source))
