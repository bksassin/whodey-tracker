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
  { name: 'nflverse', use: 'Historical schedules and results', license: 'CC-BY 4.0', url: 'https://github.com/nflverse/nflverse-data' },
  { name: 'Bengals.com RSS', use: 'Team news headlines (linked, not republished)', url: 'https://www.bengals.com/' },
  { name: 'Open-Meteo', use: 'Game-day weather', license: 'CC BY 4.0', url: 'https://open-meteo.com/' },
  { name: 'US Census / FCC', use: 'ZIP to county and TV market lookup', url: 'https://www.census.gov/' },
]

export const LINKS = {
  officialWhereToWatch: 'https://www.nfl.com/schedules/',
  openMeteo: 'https://open-meteo.com/',
  lucide: 'https://lucide.dev/',
} as const
