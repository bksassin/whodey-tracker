import { clubFeed } from './clubSites'

// App-wide constants. The name and address also appear in files that can't import this one (index.html,
// vite.config.ts manifest, public/push-sw.js, worker/push/webpush.ts); appName.test.ts keeps them in step.
export const APP_NAME = 'First Down'
export const APP_TAGLINE = 'Schedule, live scores, standings and where to watch. Free, no ads, no account.'
/** The short legal notice, naming the followed team ("Chicago Bears"). */
export const unofficialNotice = (teamDisplayName: string) => `Independent fan app. Not affiliated with the ${teamDisplayName} or the NFL.`

/** Show the teams' real logos (src/lib/teamLogo.ts). False: our own badges everywhere. */
export const TEAM_LOGOS = true

/** Who makes the app (footer and About credit). */
export const DEVELOPER = { name: 'Sassin Solutions', url: 'https://brandonsassin.com/' } as const

export interface Attribution {
  name: string
  use: string
  license?: string
  url: string
}

export const DATA_ATTRIBUTION: Attribution[] = [
  { name: 'ESPN', use: 'Scores, schedules, standings, news, team logos', url: 'https://www.espn.com/nfl/' },
  { name: 'ESPN (DraftKings)', use: 'Betting lines', url: 'https://www.espn.com/nfl/' },
  { name: 'nflverse', use: 'Past results and lines', license: 'CC-BY 4.0', url: 'https://github.com/nflverse/nflverse-data' },
  { name: 'Open-Meteo', use: 'Kickoff weather', license: 'CC BY 4.0', url: 'https://open-meteo.com/' },
  { name: 'Zippopotam.us / GeoNames', use: 'ZIP to TV market', license: 'ODbL / CC BY', url: 'https://www.zippopotam.us/' },
  { name: 'FCC and Wikipedia', use: 'Local TV stations', license: 'Public domain / CC BY-SA', url: 'https://www.fcc.gov/media/engineering/dtvmaps' },
]

/** The credits for a followed team: the shared sources, plus its club's news feed when the app reads it. */
export function attributionFor(teamId: string): Attribution[] {
  const club = clubFeed(teamId)
  if (!club) return DATA_ATTRIBUTION
  const at = DATA_ATTRIBUTION.findIndex((a) => a.name === 'nflverse') + 1
  return [...DATA_ATTRIBUTION.slice(0, at), { name: `${club.label} RSS`, use: 'Team news', url: `https://www.${club.domain}/` }, ...DATA_ATTRIBUTION.slice(at)]
}

/**
 * Where "Send feedback" goes (More page row and About card link): a form URL (https://...) or a
 * mailto: address. Empty hides both. Opens in a new tab.
 */
export const FEEDBACK_URL = ''

/** The privacy policy's effective date (also the Google Play privacy policy URL: /privacy). */
export const PRIVACY_EFFECTIVE = 'December 24, 2026'

export const SITE_URL = 'https://firstdown-app.web.app'
/** The website's tip page. The Android app links here (opened in the phone's browser), never to Stripe. */
export const TIP_PAGE_URL = `${SITE_URL}/tip`
/** Said next to every tip option. Matches Google Play's wording for tips: all to the developer, nothing unlocked. */
export const TIP_NOTE = "Tips go straight to the developer and don't unlock anything. The app is the same for everyone."

export const LINKS = {
  officialWhereToWatch: 'https://www.nfl.com/schedules/',
  openMeteo: 'https://open-meteo.com/',
  /** Redirects to DAZN's NFL Game Pass page for the visitor's country. */
  nflGamePass: 'https://www.nflgamepass.com/',
  nflInternational: 'https://www.nfl.com/international',
  lucide: 'https://lucide.dev/',
} as const

/**
 * Optional tips through Stripe Payment Links (one-time, no account). Paste each link's
 * https://buy.stripe.com/... URL here. A tier with no URL is shown as not set; with none set
 * the tip button is hidden everywhere except local development. Set each link's
 * after-payment redirect to a /thanks page (the same links are used by Who Dey Tracker; they return to First Down's).
 */
export interface TipTier {
  amount: number
  name: string
  blurb: string
  url: string
}

export const TIP_TIERS: TipTier[] = [
  { amount: 5, name: 'First Down', blurb: 'Thanks for moving the chains', url: 'https://buy.stripe.com/7sYaEX0NG7R03tzgPv2kw03' },
  { amount: 10, name: 'Red Zone', blurb: 'Thanks for getting us in the red zone', url: 'https://buy.stripe.com/dRmbJ153Wdbk9RXfLr2kw04' },
  { amount: 20, name: 'Touchdown', blurb: 'Thank you, you made my Sunday', url: 'https://buy.stripe.com/14A4gz7c43AKc057eV2kw05' },
]
