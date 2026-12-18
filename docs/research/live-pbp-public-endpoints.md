# Live NFL play-by-play: publicly reachable consumer-app endpoints (non-ESPN)

Research date: 2026-12-18 (Fri, NFL week 15/16 boundary; no games live at test time).
Method: keyless `curl` GETs with `User-Agent: Mozilla/5.0 (compatible; research/1.0)`, no cookies,
no token extraction, no account creation, stop on login/CAPTCHA/second 403. Terms fetched and quoted
from the operator's own pages. Samples are in `docs/research/samples/` (prefixes `thescore-`,
`sleeper-`, `365scores-`, `livescore-`, `api-nfl-com-`, `yahoo-`, `sofascore-`).

ESPN's `site.api.espn.com` / `sports.core.api.espn.com` are covered in `espn-api.md` and are
deliberately out of scope here, except to note: **any third-party project that "has a free NFL live
API" and is actually proxying ESPN is still bound by Disney's Terms of Use. Re-serving ESPN data under
another name does not change ESPN's terms, it just adds a second party who is also violating them.**

## Bottom line

**There is no publicly reachable live NFL play-by-play feed whose terms permit third-party use.**

- The only non-ESPN consumer feed that actually exposes keyless, CORS-open, live-situation JSON *and*
  full play-by-play is **theScore (`api.thescore.com`)**. It is technically excellent for this app's
  needs (down/distance/ball-on/possession/timeouts/clock on the box score; per-play records with
  before/after score, yardline, players). But theScore's Terms of Use grant a *personal,
  non-commercial* view-only licence, expressly prohibit "spiders, crawlers, robots or any other similar
  means to access the Service", and `api.thescore.com/robots.txt` is `Disallow: /` for every agent.
  Legally it is in the same bucket as ESPN: usable for a private hack, not for a published PWA.
- **NFL.com** itself: the legacy GameCenter JSON (`/liveupdate/game-center/*.json`, `feeds-rs.nfl.com`)
  is dead (confirmed). The current site renders from `api.nfl.com`, which returns **401** to every
  keyless request; the browser obtains a short-lived OAuth client token using a client key embedded in
  the page JS. Using that key is credential misuse and is prohibited by NFL's Terms (Section 1.3:
  "Systematic retrieval of data ... is prohibited"). **Next Gen Stats** has a rich `/api/live/*`
  surface (`live/game/drives`, `live/game/scores`, `live/plays/playlist/game`, `live/plays/winProbability`)
  but every `/api/*` path returns **401** keyless; the SPA attaches `Authorization` tokens from NFL
  identity/Cognito. Same terms.
- **Sleeper** is the only *documented*, officially-free API in this list, but it has **no per-play,
  per-drive or in-game situation data** at all. Its documented endpoints are fantasy-league objects
  plus `state/nfl`, players and trending adds. Its undocumented `schedule/` and `stats/` endpoints give
  game status only as `pre_game`/`complete` and weekly box-score totals. Its Terms also prohibit any
  automated extraction "without the express written consent of Sleeper" and say the API is "free to use
  for non-commercial purposes" (docs). Clean for a schedule/state ping; useless for live PBP.
- **Yahoo, CBS, FOX, NBC, Bleacher Report**: none exposes a keyless public JSON endpoint for live
  games. Yahoo's old `api-secure.sports.yahoo.com` editorial API is retired (the 404 body literally
  says `sports-apis-eol`), and its GraphQL-ish `graphite` host needs query names that only exist in
  the app bundle. CBS GameTracker loads an XHR component endpoint from its own page context. FOX's
  `api.foxsports.com/bifrost` requires an `apikey` query parameter (401 without it). NBC embeds
  Sportradar widgets. All four have scraping/automated-access prohibitions in their terms.
- **Sofascore** returns **403** to non-browser clients and its help centre says it cannot share
  endpoints because of data-provider agreements. **365Scores** and **LiveScore** answer keyless with
  CORS `*`, but for NFL they carry only fixture/score/quarter-level data (`hasPointByPoint: false`),
  and both are gambling-affiliated aggregator apps with no licence to redistribute.
- **GitHub "live NFL PBP" projects** are all either dead (nflgame/nflgsis, GameCenter JSON), proxies
  for ESPN (`nfllivepy`, `nfl-game-data`, `dcremas/play-by-play`), or wrappers around the token-gated
  `api.nfl.com` (`nflapi`, `griddy`, `NFLMAIN`). nflverse/nflreadr PBP is published as files updated
  nightly (schedules every 5 minutes), i.e. not live.
- **NFL+ / NFL app / Game Center / "NFL Gametime on X"**: consumer products fed by Genius Sports, the
  NFL's *exclusive* distributor of real-time official play-by-play to media and betting companies
  through at least the 2027-28 season. There is no public API behind them.

Closest legitimate options and what they lack:

| Option | What you get | What it lacks |
|---|---|---|
| Sleeper `v1/state/nfl` (documented, free, non-commercial) | current week/season, season_has_scores | any game clock, score, or plays |
| nflverse releases (CC-BY-4.0 data, `nflverse-data` GitHub releases) | full PBP with EPA/WP, schedules every 5 min | live updates; PBP lands after the game / nightly |
| Licensed commercial feeds (see `alternative-data-sources.md`: SportsDataIO, Sportradar, etc.) | live PBP with a licence | free tier for redistribution; costs money, owner approval required |
| theScore `api.thescore.com` | everything, live, CORS `*` | permission: personal non-commercial only, robots `Disallow: /`, no SLA |

## Comparison table

Legend. **Legal**: A = documented API with terms that allow non-commercial third-party use;
B = documented but restricted; C = undocumented, terms prohibit automated access; D = closed/auth
required/blocked. **Depth**: PBP = per-play records; SIT = live situation (down/distance/possession/
clock); SCORE = score and period only; NONE.

| # | Source | URL tested | HTTP | CORS | Auth | Live SIT | PBP | Legal | Terms clause (abridged, see per-source notes for full quote + URL) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | NFL.com legacy GameCenter | `nfl.com/liveupdate/game-center/<id>/<id>_gtd.json` | 404 (HTML) | `*` | n/a | dead | dead | D | NFL ToS 1.3 "Systematic retrieval of data ... prohibited" |
| 1 | NFL.com `feeds-rs.nfl.com` | `https://feeds-rs.nfl.com/` | DNS/conn fail | - | - | dead | dead | D | same |
| 1 | `api.nfl.com` (current site backend) | `/v1/games`, `/football/v2/games`, `/v3/shield/`, `/experience/v1/games` | 401 x4 | `*` | OAuth client token (client key in page JS) | yes (behind token) | yes (behind token) | D | same; token misuse |
| 1 | NFL.com `/scores` HTML | `https://www.nfl.com/scores` | 200 (2.4 MB) | - | none | SSR JSON contains `phase`, `down`, `yardLine`, `quarter` keys | no | D | same; scraping HTML = "systematic retrieval" |
| 1 | Next Gen Stats | `nextgenstats.nfl.com/api/statboard/passing`, `/api/leaders/passing`, `/api/` | 401 x3 | - | `Authorization` token (Cognito/NFL identity) | `/api/live/*` exists in bundle | `/api/live/plays/playlist/game` | D | NFL ToS (NGS is an NFL Enterprises property) |
| 2 | Yahoo editorial API | `api-secure.sports.yahoo.com/v1/editorial/s/scoreboard?leagues=nfl` | 404, body: "sports-apis-eol" | - | - | retired | retired | D | Yahoo ToS 2(d)(ix): no "robots, spiders, scrapers" |
| 2 | Yahoo graphite | `graphite-secure.sports.yahoo.com/v1/query/shangrila/{scoreboardNfl,scoreboard,gameDetails}` | 400 "Unknown Query" x3 | - | internal query names | unknown | unknown | D | same |
| 3 | CBS GameTracker | `cbssports.com/nfl/gametracker/live/NFL_20261220_CIN@CAR/` (HTML); `hubapi.cbssports.com/nfl/scoreboard/2026/regular/15/`; `/nfl/gametracker/components/xhr/` | 200 HTML / 404 / 404 | `*` | page-context XHR | in page JS only | in page JS only | D | Paramount/CBSi ToS s.10: no "spidering, 'scraping,' data mining" |
| 3 | FOX Sports | `api.foxsports.com/bifrost/v1/nfl/scoreboard/segment/2026-16` | 401 "FailedToResolveAPIKey" | - | `apikey` param (in page) | yes (behind key) | likely (behind key) | D | FOX ToU s.4 "may not ... scrape, capture" |
| 3 | NBC Sports | `nbcsports.com/nfl/scores` | 200 HTML | - | Sportradar widget | widget only | no | D | not separately quoted; Sportradar-licensed widgets |
| 3 | theScore | `api.thescore.com/nfl/events`, `/nfl/events/140780`, `/nfl/box_scores/36024`, `/nfl/events/140780/play_by_play_records`, `/nfl/schedule`, `/nfl/events/current?rpp=20`, `/nfl/box_scores/36024/player_records` | 200 x7 | `*` (+ credentials true) | none | **yes** (down, distance, ball_on, team_in_possession, timeouts, under_review, red_zone, progress.clock) | **yes** (167 records, 1.3 MB) | C | theScore ToU: "personal, non-commercial use only"; no "spiders, crawlers, robots"; robots.txt `Disallow: /` |
| 3 | Bleacher Report | `layserbeam-cached.bleacherreport.com/gameweeks?sport=nfl` | 503 (Varnish) | - | ? | unknown | no | D | WBD terms (not quoted); feed is unstable |
| 3 | Sofascore | `api.sofascore.com/api/v1/sport/american-football/events/live`; `sofascore.com/api/v1/.../scheduled-events/2026-12-20` | 403 x2 (stopped) | `*` | browser fingerprint | blocked | blocked | D | Help centre: "unable to share the data sources in the form of API endpoints" |
| 3 | 365Scores | `webws.365scores.com/web/games/current/?...&sports=6`; `/web/game/?...&gameId=4714880`; `/web/game/stats/?...` | 200 x3 | `*` | none | SCORE + quarter (`hasPointByPoint:false`) | no | C | Terms page is JS-rendered; could not extract text (see notes) |
| 3 | LiveScore | `prod-cdn-public-api.lsmedia1.com/v1/api/app/date/american-football/20261220/0` | 200 | - (no ACAO header) | none | SCORE only | no | C | livescore.com/en/terms is client-rendered; could not quote |
| 3 | FlashScore | `flashscore.com/american-football/usa/nfl/` | 200 HTML | `*` | websocket/feed internals | not tested further | no | D | ToU: "not permitted to use the content ... by embedding, aggregating, scraping"; "may not burden our server ... with automated requests" |
| 3 | Sportsbooks (DraftKings/FanDuel/bet365) | not tested | - | - | geo + account | yes | yes | D | gambling operators; Genius Sports licensees; terms forbid scraping; not appropriate for an ad-free fan PWA |
| 4 | Sleeper (documented) | `api.sleeper.app/v1/state/nfl`; `/v1/players/nfl/trending/add`; `/v1/players/nfl/4984` | 200 x3 | `*` | none | week/season only | no | A (non-commercial) | docs: "read-only HTTP API that is free to use for non-commercial purposes"; ToU: no crawl/scrape "without the express written consent of Sleeper" |
| 4 | Sleeper (undocumented) | `api.sleeper.app/schedule/nfl/regular/2026`; `/stats/nfl/2026/15?season_type=regular&position=QB` | 200 x2 | `*` | none | `status: pre_game/complete` only | no (weekly totals) | B | same ToU |
| 5 | nflverse / nflreadr `load_pbp` | GitHub releases (see `alternative-data-sources.md`) | 200 | n/a | none | no (post-game) | yes (post-game) | A (CC-BY-4.0) | data schedule: pbp nightly; schedules every 5 min |
| 5 | GitHub live-PBP repos | nfllivepy, nfl-game-data, dcremas/play-by-play, nflapi, griddy, NFLMAIN, nflgame | mixed | - | - | via ESPN or api.nfl.com | via ESPN or api.nfl.com | inherits ESPN/NFL | see section 5 |
| 7 | NFL+ / NFL app / Game Center / Gametime on X | consumer products | - | login | yes | yes | D | Genius Sports exclusive distributor; no API |

## Per-source notes

### 1. NFL.com, api.nfl.com, Next Gen Stats

**Legacy feeds (confirmed dead).**
- `https://www.nfl.com/liveupdate/game-center/2025121400/2025121400_gtd.json` -> 404; body is the
  NFL.com HTML shell (220 KB). `http://www.nfl.com/liveupdate/scores/scores.json` -> 301 to
  `https://www.nfl.com/`. `https://feeds-rs.nfl.com/` -> connection failure (no response written).
- `BurntSushi/nflgame` README: "THIS PROJECT IS UNMAINTAINED." It was "An API to retrieve and read NFL
  Game Center JSON data" - the feed it depended on no longer exists.
  https://github.com/BurntSushi/nflgame

**Current site.** `https://www.nfl.com/games/` -> 301 -> `/scores` (Next.js, 2.36 MB HTML). The page
is server-rendered with an RSC payload that includes game-detail JSON (key counts in the HTML:
`"down"` x204, `"yardLine"` x204, `"quarter"` x227, `"phase"` x17), so a live situation is present in
the HTML on game day. The payload references `https://flags.api.nfl.com/api/v1/` (feature flags) and
an embedded `apiKey` value (an NFL client key, redacted here and not used). The data API is
`api.nfl.com`; every keyless probe returned **401 Unauthorized** (Varnish, `Access-Control-Allow-Origin:
*` header present but irrelevant without a token):
- `https://api.nfl.com/v1/games`, `https://api.nfl.com/football/v2/games`,
  `https://api.nfl.com/v3/shield/`, `https://api.nfl.com/experience/v1/games?week=16&season=2025&seasonType=REG`.
- Community wrappers (`nflapi` on PyPI by Todd Roberts, `griddy-docs` OpenAPI page) document the flow:
  POST to an NFL identity token endpoint with the site's client key, receive a short-lived JWT, send it
  as `Authorization: Bearer`. The griddy docs even instruct users to copy the token from browser dev
  tools (https://jkgriebel93.github.io/griddy-docs/api-reference/redoc-output.html; the GitHub repo and
  getting-started page returned 404 on 2026-12-18). This is credential misuse of a key issued to
  NFL.com's own front end, not a public API.

**Next Gen Stats** (`https://nextgenstats.nfl.com/`, 200, Vue SPA). The app bundle
(`/dist/app.738fbeb581d2c85cb721.js`) lists the API surface:
`/api/league/schedule/current`, `/api/league/teams`, `/api/live/game/drives`, `/api/live/game/scores`,
`/api/live/plays/playlist/game`, `/api/live/plays/winProbability`, `/api/live/chart/drive`,
`/api/live/stats/completionProbability/game`, `/api/live/splits/game/defense/summary`,
`/api/gamecenter/overview`, `/api/leaders/*`, `/api/highlights/*`. The axios service sets
`headers.Authorization = authToken` from `$store.state.authToken` / `shieldAuthToken`, with Cognito
(`NGS_COGN...`) config. Keyless probes: `/api/statboard/passing?...` -> **401**, `/api/leaders/passing?...`
-> **401**, `/api/` -> **401**. The HTML stat pages (`/stats/passing`) render 200 but are client-side.
NGS is an NFL Enterprises property, so the NFL.com Terms apply. "Next Gen Trends" (free on NFL.com,
AWS-powered) is a consumer feature, not an API.

**NFL Terms and Conditions** (https://www.nfl.com/legal/terms/, "Updated: May 16, 2024"):
- 1.3: "You may use the Services solely for your own individual non-commercial and informational
  purposes only." / "Any other use, including for any commercial purposes, is strictly prohibited
  without our express prior written consent." / "Systematic retrieval of data or other content from the
  Services" is prohibited absent prior written consent, "including compiling collections or databases".
- 11(f): no "engine, software, tool, agent or other device or mechanism (including, browsers, spiders,
  robots, avatars or intelligent agents)" to collect information for commercial purposes.
- 1.1: "you are prohibited from copying, reproducing, modifying, distributing, displaying, performing,
  or transmitting".
- `robots.txt` only disallows `/_ctv/`, `/_fantasy-app/`, `/account/`, `/search/` etc.; it does not
  change the contractual terms above.

### 2. Yahoo Sports

- `https://api-secure.sports.yahoo.com/v1/editorial/s/scoreboard?leagues=nfl&format=json` -> **404**
  with a telling error body: `"... sierra scream test triggered. slack #sports-apis-eol"`. Yahoo has
  end-of-lifed the editorial sports API that older scrapers used (saved:
  `samples/yahoo-editorial-api-eol-404.json`).
- `https://sports.yahoo.com/nfl/scoreboard/` -> 200 (923 KB Next.js page). The SSR HTML contains game
  ids (`nfl.g.20261219002`, `nfl.g.20261219021`, ...) but no `graphite` URL and no play keys; data is
  fetched client-side.
- `https://graphite-secure.sports.yahoo.com/v1/query/shangrila/{scoreboardNfl|scoreboard|gameDetails}`
  -> **400** `UnknownQueryException` each time. The host answers, but query names are private to the
  app bundle; I did not go further (that would be reverse-engineering the bundle).
- The only official Yahoo sports API is the Fantasy Sports API (OAuth, fantasy objects only):
  https://sports.yahoo.com/developer/access/
- **Yahoo Terms of Service** (https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html):
  2(d)(ix): you may not "access or collect data, or attempt to access or collect data, from our Services
  using any automated means ... including but not limited to robots, spiders, scrapers, data mining
  tools, or data gathering or extraction tools"; 2(d)(x): may not use "any material or content from,
  including without limitation any data ... to create any database, archive, mobile application, data
  feed, widget"; 2(h): "you must not reproduce, modify, rent, lease, sell, trade, distribute, transmit,
  broadcast ... or exploit for any commercial purposes, any portion or use of, or access to, the
  Services" without explicit written permission.

### 3. CBS, FOX, NBC, theScore, Bleacher Report, Sofascore, 365Scores, LiveScore, FlashScore, sportsbooks

**CBS Sports GameTracker.** `https://www.cbssports.com/nfl/gametracker/live/NFL_20261220_CIN@CAR/`
-> 200 (1.15 MB, `Access-Control-Allow-Origin: *`). The page bootstraps `window.gametrackerData` and
loads `live-app-gametracker-football.js` (Backbone/Marionette), which polls relative paths
`/gametracker/components/xhr/`, `/scoreboard/events/xhr/`, `/gametracker/live/` plus SockJS
`/xhr_streaming`. Those paths 404 without the page's own query context
(`/nfl/gametracker/components/xhr/` -> 404). `hubapi.cbssports.com/nfl/scoreboard/2026/regular/15/`
(a host that appears in search results) -> 404. No keyless public JSON.
**Paramount / CBS Interactive Terms of Use** (https://legal.paramount.com/us/en/cbsi/terms-of-use,
"Effective Date: May 27th, 2025"; cbssports.com's footer links to the predecessor
`legalterms.cbsinteractive.com/terms-of-use`): s.10 prohibits "unauthorized spidering, 'scraping,' data
mining or harvesting of Content" and "any other unauthorized automated means to gather data from or
about the Services" and "Access[ing] the Services using any interface other than ours"; s.4: "You are
only permitted to access and view the Content for personal, non-commercial purposes" and "may not build
a business or other enterprise utilizing any of the Content, whether for profit or not"; s.4.2: "You
must obtain our written permission for commercial use of the Content or the Services."

**FOX Sports.** `https://api.foxsports.com/bifrost/v1/nfl/scoreboard/segment/2026-16` -> **401**
`{"fault":{"faultstring":"Failed to resolve API Key variable request.queryparam.apikey","errorcode":
"steps.oauth.v2.FailedToResolveAPIKey"}}` (Apigee). The scores page (200, `ACAO: *`) references
`api.foxsports.com/bifrost/v1/...` and an `apiKey` variable in inline JS. That key is FOX's own
front-end credential; using it is the same credential-misuse problem as NFL.com.
**FOX Sports Terms of Use** (https://www.foxsports.com/terms-of-use, "Last Revised: 08/21/2025"):
s.4 "Fox furnishes the Fox Services for your personal, non-commercial use and enjoyment" and "you may
not copy, download, stream, scrape, capture, reproduce, duplicate, archive, upload"; Community
Guidelines s.16(18): no "technology or any automated system such as scripts, spiders, offline readers or
bots in order to collect"; s.11: "UNAUTHORIZED USE, COPYING, REPRODUCTION, ... FRAMING, SCRAPING".

**NBC Sports.** `https://www.nbcsports.com/nfl/scores` -> 200 (573 KB). Scores are Sportradar
widgets loaded through `https://www.nbcsports.com/api/sportradar/widget` (a widget bootstrap, not a
data API). Nothing keyless to use; NBCUniversal terms are standard personal-use terms (not separately
quoted).

**theScore (`api.thescore.com`) - the one real technical candidate.**
Tested 2026-12-18, all 200, `Content-Type: application/json`, `Access-Control-Allow-Origin: *`,
`access-control-allow-credentials: true`, `access-control-allow-methods: GET, PUT, POST, DELETE, PATCH,
OPTIONS`, served by Cloudflare, no key/cookie/token:
- `GET /nfl/events?limit=5` -> 334 events for the 2026 season (2.0 MB; `limit` ignored). Each event has
  `id`, `event_status` (`pre_game`/`in_progress`/`final`), `game_date`, `week`, `season_week`,
  `has_play_by_play_records`, `home_team`/`away_team` (abbreviation, colours, logos), `box_score`
  (`api_uri` + `progress`), `odd`, `tv_listings_by_country_code`, `betradar_id`, `red_zone`,
  `live_box_score`, `standings`, `preview_data`, `recap_data`. Bengals 2026 games found: ids 140583
  (TB@CIN wk1) ... 140780 (KC@CIN wk14, final), 140792 (CIN@CAR Sun Dec 20, `pre_game`), 140812
  (CIN@IND), 140817 (BAL@CIN), 140833 (CLE@CIN).
- `GET /nfl/events?game_date.in=2026-12-20T00:00:00Z,2026-12-22T00:00:00Z` -> 13 games (week 15 slate).
- `GET /nfl/events/current?rpp=20` -> `[]` at test time (no live games); `Cache-Control: max-age=240`.
- `GET /nfl/schedule` -> season groups (HOF, Pre 1-3, weeks 1-18, playoffs) with `event_ids`.
- `GET /nfl/events/140780` -> 108 KB event with `station: "FOX"`, `last_matchup`, `attendance`,
  `twitter_search_query`, `event_details`, full team records.
- `GET /nfl/box_scores/36024` -> 107 KB. **Live-situation fields at top level**: `down`, `distance`,
  `formatted_distance`, `field_position`, `yards_from_goal`, `ball_on`, `team_in_possession`,
  `home_timeouts_left`, `away_timeouts_left`, `under_review`, `progress` (`clock`, `segment`,
  `segment_string`, `status`, `overtime`, `clock_label`), `line_scores` per quarter, `score`,
  `scoring_summary`, `team_records`, `officiating_crew`, `top_performers`. (All situation fields are
  `null` on a final game; populated only while `in_progress`.) `Cache-Control` shows `max-age=10` on live
  games per the third-party write-up, 300 on finals, 7200 on old events.
- `GET /nfl/events/140780/play_by_play_records` -> **167 records, 1.33 MB**. Per play:
  `header` ("1st & 10 on CIN 41"), `play_type` (Kickoff/Rush/Pass/Punt/Field Goal/...), `down`,
  `distance`, `yardline`, `end_yardline`, `field_position`, `direction`, `yards`, `possession`,
  `end_possession`, `is_scoring_play`, `home/away_score_before/after`, `quarter`, `minutes`, `seconds`,
  `progress.clock`, `player1..3`, `tackle1..2` (with headshots), `details` text, `updated_at`.
  (`/nfl/box_scores/{id}/play_by_play_records` and `/scoring_summaries` -> 404; PBP hangs off the event.)
- `GET /nfl/box_scores/36024/player_records` -> 383 KB per-player stat lines.
- Samples: `samples/thescore-*.json`. Third-party write-up that matches my findings (tested
  2026-11-02 per the page): https://sportsapis.dev/thescore-api - it also concludes "a product built on
  this feed needs a licence from theScore".

theScore terms (https://thescoresupport.zendesk.com/hc/en-us/articles/13873292631949-Terms-of-Use,
"Last Revised: January 1, 2023"; `https://www.thescore.com/pages/terms` redirects there):
- Grant of rights: "theScore grants you a limited, non-exclusive, non-transferable, non-sublicensable,
  revocable license to: (i) access and view Content ... from the Service for your personal,
  non-commercial use only".
- User conduct: you shall not "use spiders, crawlers, robots or any other similar means to access the
  Service or substantially download, reproduce or archive any portion of the Service; sell, share,
  transfer, trade, loan or exploit for any commercial purpose any ..." (the sentence continues into
  other prohibitions).
- Web Feeds: "You may not aggregate or otherwise use the Web Feeds, or any parts thereof, to publish,
  publicly display, publicly perform, distribute, or otherwise make available the Service, the Content
  contained therein".
- `https://api.thescore.com/robots.txt`: "# Ban all spiders from the entire site: User-Agent: *
  Disallow: /" (saved: `samples/thescore-api-robots.txt`). `www.thescore.com/robots.txt` allows
  crawling of the HTML site with `Crawl-delay: 1`, which does not extend to the API host.
- theScore (Penn Entertainment) is itself a Genius Sports / Sportradar licensee (`betradar_id` on every
  event); the data is not theirs to sublicense to you.

**Bleacher Report.** `https://layserbeam-cached.bleacherreport.com/gameweeks?sport=nfl` -> **503**
(Varnish). The B/R NFL page (200, 3.9 MB) is a Next.js app; no public JSON located. Warner Bros.
Discovery terms (not quoted) are standard personal-use terms.

**Sofascore.** `https://api.sofascore.com/api/v1/sport/american-football/events/live` -> **403**
`{"error":{"code":403,"reason":"Forbidden"}}`; `https://www.sofascore.com/api/v1/sport/american-football/scheduled-events/2026-12-20`
-> **403**. Stopped after the second 403 per the brief. The terms page itself returns 403 to curl
and a navigation-only shell to WebFetch, but Sofascore's help centre states: "due to agreements with
our data providers, we are unable to share the data sources in the form of API endpoints"
(https://sofascore.helpscoutdocs.com/article/129-sports-data-api-availability). Treat as closed.

**365Scores.** `https://webws.365scores.com/web/games/current/?appTypeId=5&langId=1&timezoneName=America/New_York&userCountryId=1&sports=6`
-> 200, `ACAO: *`, `Cache-Control: max-age=12`, 29 American-football games (NFL + NCAA bowls). Game
objects carry `statusText`, `gameTime`, `gameTimeDisplay`, scores, `hasPointByPoint: false`,
`hasFieldPositions`, `hasBets`. `GET /web/game/?...&gameId=4714880` (KC@CIN) -> 200 with `stages`
(5 quarter/OT entries), `bestOdds`, `spread`, `topPerformers`, `members` - **no plays, no
down/distance**. `GET /web/game/stats/?...&games=4714880` -> empty envelope. Score + quarter only.
Terms: `https://www.365scores.com/pages/terms` returns 200 but the legal text is rendered client-side
(my HTML-to-text pass found no scraping/automation clauses because the body is empty); the earlier
`/terms-and-conditions` path is 404. Could not quote. 365Scores is a betting-affiliated aggregator with
no NFL licence to redistribute; assume prohibited.

**LiveScore.** `https://prod-cdn-public-api.lsmedia1.com/v1/api/app/date/american-football/20261220/0`
-> 200 (13.7 KB), no `Access-Control-Allow-Origin` header, NFL "Regular Season" stage with fixture
rows (`Eid`, `Eps` status, `Tr1/Tr2` scores, `Esd` start). Score-level only; the commentary API
(`prod-cdn-commentary-api.lsmedia1.com`) is soccer-oriented. Terms at
https://www.livescore.com/en/terms/ return 200 but the legal text is client-rendered (no quotable
clauses in the HTML); `/en/terms-of-use/` is 404. LiveScore Group is a betting-media operator; assume
a personal-use licence. Soccer-centric product; not useful here.

**FlashScore.** `https://www.flashscore.com/american-football/usa/nfl/` -> 200 (1.07 MB, `ACAO: *`);
live data arrives over its proprietary feed/websocket, not tested further.
Terms (https://www.flashscore.com/terms-of-use/): "You may not use the Site for any commercial
purpose."; "You may not burden our server on which the Site is hosted with automated requests, nor may
you assist any third party in such activity."; "you are not permitted to use the content of the website
by embedding, aggregating, scraping or recreating it without our express consent"; "no extraction
(copying) or utilization (making available to the public) of Database Content ... is permitted without
our explicit consent."

**Sportsbook apps (DraftKings, FanDuel, bet365).** Not tested. They are Genius Sports licensees with
geo-fenced, account-gated scoreboards whose terms forbid scraping; a gambling operator is also the
wrong provenance for an ad-free fan companion. One sentence is all this deserves.

### 4. Fantasy platforms

**Sleeper.** Documented at https://docs.sleeper.com/ : "a read-only HTTP API that is free to use for
non-commercial purposes"; "No API Token is necessary"; stay under ~1,000 calls/min; call the full
players endpoint at most once a day; "Commercial use requires contacting Sleeper for licensing";
attribute trending data. Documented endpoints: users, leagues, rosters, matchups, transactions, drafts,
`GET /v1/players/nfl`, `GET /v1/players/nfl/trending/{add|drop}`, `GET /v1/state/nfl`. **No per-play,
live score, drive, or in-game endpoint exists.**
Tested (all 200, `access-control-allow-origin: *`, Cloudflare):
- `/v1/state/nfl` -> `{"week":15,"season_type":"regular","season":"2026","leg":15,
  "season_start_date":"2026-09-09","display_week":15,"season_has_scores":true,...}`
  (`s-maxage=60`). Note Sleeper says week 15 while the brief says week 16; Sleeper flips after the
  Monday/Tuesday games. Use it as a sanity check, not a source of truth.
- `/v1/players/nfl/trending/add` -> top adds (`s-maxage=600`).
- `/v1/players/nfl/4984` -> player object (Josh Allen) with `injury_status`, `news_updated`,
  `rotowire_id`, `oddsjam_id`, `kalshi_id`.
- Undocumented: `/schedule/nfl/regular/2026` -> 272 games `{status, date, home, away, week, game_id}`,
  `status` only `pre_game` (63) / `complete` (209) - no clock, no score. `/stats/nfl/2026/15?season_type=regular&position=QB`
  -> weekly fantasy box-score totals per player (`last_modified` epoch), updated during games but
  still weekly aggregates, not plays. `/v1/schedule/...` -> 404.
Sleeper **General Terms of Use** (https://support.sleeper.com/en/articles/5486620-general-terms-of-use,
"Last Updated: December 14, 2026"): 10.2 "a limited, personal, revocable, non-transferable and
non-exclusive right and license to access and use the Services ... for your personal and non-commercial
use"; prohibited conduct: "Crawl or scrape the Services in any way, shape, or form, for any purpose
whatsoever, without the express written consent of Sleeper;" and "Access, query, extract, or receive
any data or content from the Services through any automated means, bot, script, spider, robot, and/or
other technology ... without the express written consent of Sleeper;"; 12.3 "No third-party is
authorized to access, use, scrape, crawl, query, or retrieve any data or content from the Services,
whether directly, through automated means, or through any account ... except pursuant to a sep[arate
agreement]". The docs page's "free for non-commercial purposes" grant is the best reading of
"express written consent" for the documented endpoints; it does not extend to the undocumented
`schedule/`/`stats/` paths, and it does not give you live data anyway.

**Yahoo Fantasy** - OAuth-only fantasy objects, out of scope. **ESPN Fantasy** - out of scope.

### 5. nflverse, GitHub "live" projects, legacy libraries

- **nflverse / nflreadr `load_pbp()`**: data is published as files in the `nflverse-data` GitHub
  releases; the data schedule says player stats update "every night (in the range of 3 am - 5 am ET)
  during the season" and "Game/Schedule data updates [e]very 5 minutes during the season"; PBP lands
  after games, not during. Licence CC-BY-4.0 (see `alternative-data-sources.md`). Not live.
  https://rdrr.io/github/nflverse/nflreadr/f/vignettes/articles/nflverse_data_schedule.Rmd
- **`jlkazan/nfllivepy`** (MIT, 6 commits, undated): "Python package for obtaining live nfl play by
  play data"; README points to the community gist of ESPN v2 endpoints -> it is an **ESPN proxy**.
  https://github.com/jlkazan/nfllivepy
- **`HeavyMedl/nfl-game-data`** (Node): scrapes ESPN for PBP and game details -> **ESPN proxy**.
- **`dcremas/play-by-play`**: archives from ESPN site + core APIs -> **ESPN**, historical.
- **`buffedlizard55-lab/NFLMAIN`**: README (per search snapshot) polls nfl.com and api.nfl.com, "official
  status field comes from api.nfl.com"; repo returned 404 on 2026-12-18 -> **token-gated api.nfl.com**,
  now gone.
- **`nflapi`** (PyPI, Todd Roberts, MIT): "Python wrapper for NFL API" -> **api.nfl.com with the
  site's client token**.
- **griddy** (`jkgriebel93/griddy-docs`): OpenAPI for api.nfl.com; auth doc says copy the bearer from
  browser dev tools; repo 404 now. (`pypi.org/project/griddy` is an unrelated CSS tool.) -> **api.nfl.com**.
- **`BurntSushi/nflgame`, `nflgsis`, `nfl-scrapR`, `KeoniM/NFL_Scraper`, `mcbarlowe/nflscraper`**:
  GameCenter-JSON or nfl.com-HTML era; GameCenter is dead, nflgame is "UNMAINTAINED", NFL_Scraper
  "completed" July 2024 against page structures that have since changed.
- **`sportsapis.dev/thescore-api`**: documentation of theScore's feed (matches my tests), explicitly
  says it is unofficial, no SLA, and "needs a licence from theScore" for a product.
- **Apify "ESPN hidden API" / "superapis/nfl" / Sofascore / 365Scores scrapers**: paid scraper actors
  that re-serve ESPN/Sofascore/365Scores. Paying Apify does not license the underlying data.
- **nfldata.org** ("1999-2025 play-by-play ... free public API" per search): historical; host did not
  resolve from here on 2026-12-18.

Pattern: every "free live NFL API" project on GitHub is a thin client for ESPN (Disney ToU) or
api.nfl.com (NFL ToU + token misuse). None has a licence of its own to pass on.

### 6. Open-source / community live feeds

No permissively-licensed open live feed with NFL play-by-play exists. Open-licensed NFL data
(nflverse CC-BY-4.0; Wikipedia/Wikidata) is post-game. Everything marketed as "open sports API" with
live NFL either re-serves ESPN/Sofascore/365Scores or is a commercial product with a free tier (covered
in `alternative-data-sources.md`).

### 7. NFL's own consumer products

NFL+ (subscription), the NFL app, NFL.com Game Center pages, and "NFL Gametime on X" are consumer
front ends. Their live play-by-play comes from the league's official feed, distributed exclusively by
**Genius Sports**: the NFL extended the deal in June 2025 and Genius "remains the NFL's exclusive
distributor of real-time official play-by-play statistics and Next Gen Stats data to media companies
and sports betting operators globally" (https://www.nfl.com/news/nfl-extends-strategic-partnership-with-genius-sports;
https://www.businesswire.com/news/home/20250611456305/en/). There is no self-serve public API; access is
a negotiated media/betting licence. NGS public pages are the same product, token-gated (see section 1).

## Ranking

By legal cleanliness (best first):
1. Sleeper documented API (non-commercial grant in docs) - but no live data.
2. nflverse files (CC-BY-4.0) - but not live.
3. 365Scores / LiveScore keyless feeds - score-level only, terms not favourable, gambling-affiliated.
4. theScore `api.thescore.com` - undocumented, personal/non-commercial only, robots `Disallow: /`.
5. ESPN (see `espn-api.md`) - same class as theScore.
6. NFL.com / NGS / FOX / CBS / Yahoo - require misusing an embedded key/token or page-context XHR.
7. Sofascore / FlashScore - actively block or explicitly prohibit.

By data depth (best first): api.nfl.com + NGS (token) > theScore ~ ESPN > FOX (key) > CBS/Yahoo
(page-bound) > 365Scores / LiveScore (score only) > Sleeper (state/week only) > nflverse (post-game).

The two lists do not intersect at "live play-by-play": anything deep is closed or terms-prohibited,
anything open is not live.

## Recommendation for WhoDey Tracker

- Do not build the live tab on theScore, ESPN, NFL.com, NGS, FOX, CBS or Yahoo endpoints for a
  published app. The owner's belief that "other apps have free live PBP APIs" is true only in the
  sense that their *internal* feeds are reachable; none of them licenses that data to third parties,
  and theScore's robots.txt and terms say so directly.
- If live in-game situation is a must-have, the honest paths are (a) a licensed commercial feed
  (SportsDataIO / Sportradar / etc. - needs owner approval to pay; see `alternative-data-sources.md`),
  or (b) a deliberately degraded live experience: Sleeper `state/nfl` for week/season, nflverse
  schedule (5-minute refresh) for kickoff/final, and deep links to NFL.com / ESPN / the team app for
  the actual live play-by-play, with post-game PBP from nflverse the next morning.
- Whatever source is chosen, keep `samples/thescore-*.json` as a reference for the field set a good
  live-situation model should have (down, distance, ball_on, possession, timeouts, under_review,
  red_zone, clock, per-play records with score-before/after).
