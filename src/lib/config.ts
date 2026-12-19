// App-wide constants. Rename the app by changing APP_NAME only.
export const APP_NAME = 'Who Dey Tracker'
export const APP_TAGLINE = 'Schedule, live tracker, standings and where to watch. Free and unofficial.'
export const UNOFFICIAL_NOTICE = 'Independent fan app. Not affiliated with the Cincinnati Bengals or the NFL.'

export interface Attribution {
  name: string
  use: string
  license?: string
  url: string
}

export const DATA_ATTRIBUTION: Attribution[] = [
  { name: 'ESPN', use: 'Schedules, scores, live game data, standings, news', url: 'https://www.espn.com/nfl/' },
  { name: 'ESPN (DraftKings)', use: 'Odds via ESPN (DraftKings): point spreads and totals, shown for information only', url: 'https://www.espn.com/nfl/' },
  { name: 'nflverse', use: 'Historical schedules and results', license: 'CC-BY 4.0', url: 'https://github.com/nflverse/nflverse-data' },
  { name: 'Bengals.com RSS', use: 'Team news headlines (linked, not republished)', url: 'https://www.bengals.com/' },
  { name: 'Open-Meteo', use: 'Kickoff weather', license: 'CC BY 4.0', url: 'https://open-meteo.com/' },
  { name: 'Zippopotam.us / GeoNames', use: 'ZIP code to nearest TV market lookup', license: 'ODbL / CC BY', url: 'https://www.zippopotam.us/' },
  { name: 'FCC and Wikipedia', use: 'Curated local station table (verified by hand)', license: 'Public domain / CC BY-SA', url: 'https://www.fcc.gov/media/engineering/dtvmaps' },
]

export const LINKS = {
  officialWhereToWatch: 'https://www.nfl.com/schedules/',
  openMeteo: 'https://open-meteo.com/',
  lucide: 'https://lucide.dev/',
} as const
