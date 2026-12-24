# Data sources

Every upstream call for game data goes through the Worker (`worker/`). The browser calls only its own origin (`/api/*`), plus one third-party service: the ZIP lookup in Settings. Route-level details (response headers, adapters, fixtures) are in [DATA-LAYER.md](DATA-LAYER.md). The licensing research is in [PHASE1-RESEARCH-REPORT.md](PHASE1-RESEARCH-REPORT.md) sections 3 and 5.

## Sources in use

| Source | What we get | Endpoint(s) | Server cache TTL | Licence / terms | What we display | What we never display |
| --- | --- | --- | --- | --- | --- | --- |
| ESPN site API (undocumented) | Season calendar, team schedule (pre/reg/post), team record, AFC and NFC standings (clinch codes, seeds, eliminated dates), game summary (live and final), news list, injuries | `site.api.espn.com/apis/site/v2/sports/football/nfl/` `scoreboard`, `teams/cin/schedule?season=&seasontype=1\|2\|3`, `teams/cin`, `summary?event=`, `news?team=4&limit=20`, `injuries?team=4`, `teams/4/roster`; core `seasons/{season}/types/2/teams/4/leaders` (team stat leaders); `site.api.espn.com/apis/v2/sports/football/nfl/standings?group=8` (AFC) and `?group=7` (NFC) | Season 1 h; schedule 15 min; standings 10 min; live 15 s in progress, 60 s pre-game, 1 h final; news 15 min; injuries 1 h; roster and team leaders 6 h | Not licensed. Disney Terms of Use grant a personal, non-commercial licence and prohibit automated extraction. Gray area, accepted by the owner (report section 5.1). | Facts: scores, clock, down and distance, field position, timeouts, play descriptions, drives, box-score numbers, leaders, win probability, standings, kickoff times, TV networks, injury status and body part, roster facts (name, number, position, age, height, weight, experience, college, hometown, roster status), team stat leaders, news headline, link and the article's feed thumbnail (hotlinked from a.espncdn.com, not stored; wire-service photos credited in the image title; owner decision 2026-12-18) | ESPN logos and branding, team logos, player headshots, article text, injury comments (RotoWire text is dropped), ticket links |
| ESPN core API (undocumented) | Live down, distance, ball position, red zone, timeouts | `sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/{id}/competitions/{id}/situation` | Shares the live TTL | Same as ESPN above | Same facts | Same |
| ESPN core API odds (undocumented) | Betting lines per game, provider DraftKings: opening, current and closing (after kickoff) point spread and total, moneylines | `sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/{id}/competitions/{id}/odds` (one call per regular-season/playoff game) | Final games 7 days, game in progress 5 min, upcoming 15 min; the whole `/api/odds` response 15 min | Same as ESPN above. Attributed in the app as "Odds via ESPN (DraftKings)". | Spread, total, moneylines as plain numbers, and the Bengals' result against the closing line (covered / missed / push, over / under), shown for information only and hidden by Settings > "Show betting lines" | Sportsbook links (the response's DraftKings `links` are dropped), promotions, prop bets, any betting call to action |
| ESPN core API power index (undocumented) | ESPN FPI per team: rating, rank, projected W-L, chances to make the playoffs, win the division, reach the conference title game, win the Super Bowl | `sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/{season}/powerindex?limit=50` (`&page=2` only if `pageCount` > 1) | 6 h (own cache entry; a failure only drops FPI from `/api/standings`) | Same as ESPN above. Credit in the app as "ESPN FPI". | FPI numbers and percentages, labelled as ESPN FPI projections | ESPN branding |
| ESPN core API predictor (undocumented) | ESPN FPI matchup predictor per game: each side's win chance (`gameProjection`) and `matchupQuality` | `sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/{id}/competitions/{id}/predictor` (via `/api/pregame/:id`) | With `/api/pregame`: final 7 days, upcoming within 48 h 30 min, further 3 h | Same as ESPN above. Credit in the app as "ESPN FPI". | Win chances as percentages, labelled as ESPN FPI pre-game projections (ESPN keeps the number after the game; it is still the pre-game value) | ESPN branding |
| Open-Meteo | Hourly weather at the stadium for the kickoff hour: temperature, feels-like, precipitation chance (forecast only) and amount, wind and gusts, humidity, WMO weather code | `api.open-meteo.com/v1/forecast` (upcoming, about 16 days ahead) and `archive-api.open-meteo.com/v1/archive` (finished games), `timezone=UTC`, imperial units, one day per call; skipped for domes and kickoffs more than 15 days out | With `/api/pregame`: final 7 days, upcoming within 48 h 30 min, further 3 h, 5 min after a failure | CC BY 4.0, free, no key. Attribution required: "Weather data by Open-Meteo.com" with a link. | Kickoff-hour conditions and a plain summary from the WMO code table | n/a |
| nflverse `games.csv` | Schedule and results (schedule fallback), every game of the season for the whole league (`/api/league-games`: results used for league standings and playoff scenarios), and every Bengals game since 1999 with its closing betting line (`/api/odds-history`) | `raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv` | Schedule fallback same as schedule (15 min); league games 1 h; odds history 12 h | CC BY 4.0. Attribution required. The lines are closing lines compiled by nflverse (Lee Sharpe's nfldata), not a sportsbook feed; credit as nflverse. | Dates, teams, scores (ESPN abbreviations); for odds history the Bengals' closing spread, total and moneyline, ATS and over/under results, roof, surface, temperature, wind, stadium, starting QBs, head coaches and referee, shown for information only | Any betting call to action or sportsbook link |
| Bengals.com RSS | Club news headlines | `www.bengals.com/rss/news` | 15 min (merged with ESPN news) | NFL Terms treat RSS as voluntarily provided modular content. Headline and link only. | Headline, short summary, time, link to the article | Article body, images |
| Zippopotam.us (GeoNames data) | ZIP code to latitude, longitude, city, state | `api.zippopotam.us/us/{zip}`, called **from the browser**, only when the user enters a ZIP | Not cached by the app | GeoNames data CC BY 4.0; API under ODbL. Attribution shown in Settings. | Nothing directly; used to pick the nearest TV market | The ZIP is not sent anywhere else |
| Curated tables (`src/data/*.json`) | TV markets, local affiliates, network-to-streaming map, radio, home markets, NFL key dates | Bundled with the app | n/a (change on deploy) | Built from public-domain FCC LMS data, cross-checked with Wikipedia (CC BY-SA, facts only), club and league announcements | Station call signs and channels, streaming services, radio stations, key dates | n/a |

### Listed but not used yet

- **Open-Meteo** is credited in `src/lib/config.ts` (`DATA_ATTRIBUTION` and `LINKS`) and on the More page as the "Game-day weather" source, and is called by `/api/pregame/:eventId`. Any UI that shows the weather must carry "Weather data by Open-Meteo.com".
- **"US Census / FCC"** also appears in `DATA_ATTRIBUTION` as the "ZIP to county and TV market lookup". The app does not call Census or FCC services. ZIP lookup uses Zippopotam.us (above); FCC data was used offline to build the affiliate table.

Both entries should be corrected in `src/lib/config.ts` so the More page matches what the app does.

### Not used, by decision

Google News and Bing News RSS (terms limit to personal feed readers), Pro-Football-Reference (forbids tools built on its data), NFL.com and `api.nfl.com` (token-gated; terms ban systematic retrieval), 506sports maps (all rights reserved; linked to only), theScore, Sofascore, Yahoo, CBS, FOX and the paid live-data providers. See `docs/research/live-pbp-providers.md` and `docs/research/live-pbp-public-endpoints.md`.

## Attribution and notices in the app

- The More page lists data sources (from `DATA_ATTRIBUTION`) and shows the unofficial notice.
- Settings → Data & privacy names GeoNames via Zippopotam.us with its licence.
- Historical lines (`/api/odds-history`) are nflverse closing lines: credit "Lines via nflverse (closing lines), CC BY 4.0. Information only." They can differ from the ESPN (DraftKings) closing line by a half point or so for the same game.
- Betting lines carry "Via ESPN (DraftKings). Information only." on Schedule and "Lines are shown for information only, via ESPN (DraftKings). Not betting advice." on the game Odds card and in the Settings toggle.
- The footer on every page and the About section say the app is not affiliated with the Bengals or the NFL.
- No team or league logos or marks are used. Team identity is shown with abbreviations and original graphics. The only third-party images are news thumbnails provided by the Bengals.com RSS enclosures and the ESPN news feed, hotlinked from the publishers with a "Show article images" setting to turn them off.

## Freshness model

| Data | Server TTL (Worker) | Client | Notes |
| --- | --- | --- | --- |
| Live game, in progress | 15 s | Polls every 20 s; 15 s in the red zone; 60 s at halftime, end of quarter or delay | Polling stops when the tab is hidden and resumes on focus. |
| Live game, pre-game | 60 s | Polls once a minute from 30 min before a confirmed kickoff until 6 h after it, so the page flips to live by itself | Not polled earlier. |
| Live game, final | 1 h | Not polled | |
| Schedule | 15 min | Refetched after 15 min | Persisted to IndexedDB for offline use. |
| Standings (AFC, NFC, FPI) | 10 min; FPI 6 h | Refetched after 15 min | |
| League games (nflverse) | 1 h | Refetched after 30 min | |
| Odds history (nflverse) | 12 h; HTTP `max-age=3600` | Refetched after 6 h | About 470 games, ~270 KB JSON. |
| News | 15 min | Refetched after 15 min | |
| Injuries | 1 h | Refetched after 1 h | |
| Pre-game (venue, weather, predictor) | Final 7 days; upcoming within 48 h 30 min, further 3 h; 5 min after a failure | Refetched after 15 min, not polled | |
| Odds (betting lines) | 15 min response; per game 7 days final, 5 min live, 15 min upcoming | Refetched after 10 min, not polled | Persisted to IndexedDB. Not requested when "Show betting lines" is off. |
| Season calendar | 1 h | Refetched after 1 h | |

The client persists all successful queries except live data to IndexedDB for up to 7 days. The service worker also caches `/api/*` responses: slow data stale-while-revalidate (up to 7 days), live data network-first with an 8 s timeout and the last copy used only if the network fails.

Freshness shown to the user: live views show "Updated … ago". It turns amber after 90 s without new data and red if the source cannot be reached. A "Showing saved data from …" banner appears when the dashboard is running on cached data.

## Polling policy

- **One poller per Worker instance, not per user.** Users poll the Worker. The Worker calls ESPN at most once per TTL per cache key, and concurrent identical requests share one upstream call (in-flight coalescing).
- **Game-aware.** Live endpoints are only polled when the client has a game that is in progress or about to start. Nothing polls in the offseason.
- **Core situation only when needed.** The extra core `situation` call is made only while the game is in progress and only if the summary lacks a situation.
- **Note on multiple instances.** Cloudflare may run several Worker instances at once. Each has its own memory cache. The shared Workers Cache API mirror in `worker/cache.ts` only works on a custom domain, not on `*.workers.dev`, so on `workers.dev` each instance fetches upstream separately.

## Upstream request rules (`worker/upstream/http.ts`)

- **Headers:** only `User-Agent`, `Accept` and `Accept-Encoding: gzip`. ESPN returns 403 to requests that look like CORS preflights, and blocks some User-Agents (`node-fetch`, `wget`, `Java`, `Scrapy`, and any UA containing a URL in parentheses).
- **User-Agent:** `env.UPSTREAM_USER_AGENT`, default `Mozilla/5.0 (compatible; WhoDeyTracker/0.1)`. Honest, no URL, no impersonation of a specific browser.
- **Timeout:** 10 s per attempt.
- **Retries:** up to 2 retries on 429, 5xx, timeouts and network errors, with exponential backoff (about 250 ms, then 500 ms, plus jitter). Other 4xx responses are not retried.
- **Circuit breaker:** per host. After 3 consecutive 403 responses, that host is not called for 15 minutes; requests fail fast with a 503 "circuit open" error. Any non-403 response resets the count. State is per Worker instance and visible at `/api/health`.

## Validation

Every response the Worker produces is checked against the zod schemas in `src/lib/schemas.ts` before it is cached or returned. A mismatch logs `[contract] <route> failed validation` with the zod error and is treated as an upstream failure (502 "upstream shape changed"). This means ESPN shape drift fails loudly instead of showing wrong data.

## Failure modes and stale serving

| Situation | What the Worker does | What the user sees |
| --- | --- | --- |
| ESPN schedule fails or returns an empty schedule | Falls back to nflverse `games.csv` (`x-data-source: nflverse`) | The schedule, without TV networks or preseason games |
| Any upstream failure, timeout, open circuit or failed validation, with a cached copy younger than 6 h | Serves the cached copy with `x-stale: 1` and `max-age=30` | Normal data; the freshness indicator shows its age |
| Same, with no usable cached copy | Returns `502 { error, status }` with `no-store` | The client's own saved copy (IndexedDB or service worker) with an error or "saved data" banner and a Retry button; if nothing was ever loaded, an error message |
| News: one of Bengals.com RSS or ESPN fails | Serves the other (`x-data-source` names the one that worked) | Fewer headlines |
| Core situation fails while live | Continues with the summary alone | Some live fields (down and distance, timeouts) may be blank |
| Worker daily limit reached (429) | Cloudflare rejects `/api/*` before the Worker runs | Saved data with an error banner until the next UTC day |
| User offline | n/a | Offline banner; cached schedule, standings and news still open |

## Test data

`?sim=<name>` returns labelled fixtures from `fixtures/` instead of calling any upstream. Responses carry `x-fixture: TEST FIXTURE` and `no-store`, and the client uses a separate persisted cache for each fixture so test data never appears as real data later. Fixtures are generated from real captured responses by `scripts/make-fixtures.mjs`; some states (live red zone, halftime, overtime, postponed, TBD) are simulated by editing those captures. They are **test data only**.

## Playoff bracket (`GET /api/bracket?season=YYYY`, 2002 on)
- ESPN site scoreboard, postseason weeks: `site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=3&week={1..5}&dates={season}` (week 4 is the Pro Bowl and is dropped; round comes from the game note).
- Seeds: that season's conference standings, `site.api.espn.com/apis/v2/sports/football/nfl/standings?season={season}&group={8 AFC|7 NFC}` (`playoffSeed`). Scoreboards carry no seeds.
- Cache: 30 days once the Super Bowl is final, 1 min while a playoff game is on, else 15 min. Before ESPN has teams in this season's bracket the app shows "If the season ended today" from current standings instead.
- Samples: `docs/research/samples/espn-postseason-2025.json`, `espn-postseason-2026-tbd-2026-12-23.json`.
