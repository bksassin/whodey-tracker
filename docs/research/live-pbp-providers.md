# Live NFL play-by-play / live-scoring data providers: priced, verified comparison

Researched 2026-12-18 for the Bengals companion PWA (independent, unofficial, ad-free, free to
users). Nothing was purchased, no accounts or trials were created, no card was entered; every
figure below comes from a public page fetched that day (URL cited) or, where marked
**unverified**, from a third-party page because the vendor's page was blocked. Previously
established facts (ESPN terms, nflverse, balldontlie Free, Tank01 BASIC, API-Sports Free,
MySportsFeeds "no free tier") are not re-argued; see `alternative-data-sources.md` and
`espn-api.md`.

Polling model used throughout: one server-side poller (our proxy) polls every 20 s for 3.5 h per
game = **630 calls/game**; 21 Bengals games (3 preseason + 17 regular + up to 4 playoff,
Aug-Feb) = **~13,230 calls/season**. Because the PWA talks to our proxy, user count does not
multiply provider calls. "Season" cost = 7 monthly bills (Aug-Feb) unless annual is cheaper.

Samples saved this pass: `samples/thesportsdb-v2-livescore-example-league.json`,
`samples/thesportsdb-v2-livescore-example-all.json`, `samples/sleeper-state-nfl.json`,
`samples/sleeper-stats-2026-week15-sample.json`, `samples/goalserve-nfl-pricing-extract.txt`,
`samples/tank01-rapidapi-boxscore-endpoint-extract.txt`. No other provider has a keyless live
endpoint to sample.

---

## 1. Master comparison table

Legend: Y = documented, N = documented as absent, ? = not documented / could not verify.
"Situation" = down, distance, yard line, possession, timeouts. Prices USD/month unless noted.

| Provider | Tier | Price/mo | Live score + clock | Situation | PBP text | Box score | Quota | Card / trial | Terms verdict | Overall verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| **balldontlie NFL** | Free | $0 | score by quarter, `status`; no clock | N | N | N | 5 req/min | none | clean (any personal/commercial use) | duplicates nflverse |
| | ALL-STAR | $9.99 ($95.90/yr) | same as Free | N | N | player/team game stats (live cadence undocumented) | 60 req/min, no monthly cap | 7-day GOAT trial needs card, auto-converts | clean | adds standings/injuries, not live detail |
| | GOAT | $39.99 ($383.90/yr) | via `/plays` (clock_display, period) | down/dist/yard line/possession text; timeouts N | Y (`text`, `short_text`, win probability) | Y | 600 req/min | as above | clean, no attribution required | **best-documented hobby PBP; live latency unverified** |
| **Tank01 (RapidAPI)** | BASIC | $0 | Y | ? | Y (`playByPlay=true`) | Y "delivered LIVE" | 1,000/month hard | RapidAPI account | no ToS on listing; source undisclosed | ~1.5 games/month: no |
| | PRO | $10 | Y | ? | Y | Y | 1,000/day soft, $0.01 overage | RapidAPI account (card for paid) | same | one-game Sundays fit; overage risk |
| | ULTRA | $25 | Y | ? | Y | Y | 15,000/day soft | same | same | cheapest "everything live", licence murky |
| | MEGA | $100 | Y | ? | Y | Y | 500,000/day soft | same | same | overkill |
| **API-Sports (API-American-Football)** | Free | $0 | Y (`timer`, quarter) — **unverified** | ? | events list only (TD/FG type) | team/player stats | 100/day, hard | no card (reported) | **terms page Cloudflare-blocked, unverified** | 100/day cannot sustain polling |
| | Pro / Ultra / Mega | $13 / $23 / $33 (**reported, not vendor-verified**) | Y | ? | events only | Y | 7,500 / 75,000 / 150,000 per day, hard, no overage | card | unverified | cheap but no down/distance documented |
| **TheSportsDB** | Free | $0 | N (v2 livescore returns 400) | N | N | N | 30 req/min | none | free key = "developing and testing" only | no |
| | Single Developer (Premium) | $9 (Patreon/PayPal) | score, `strStatus`, `strProgress`, 2-min updates | N | N | N | 100 req/min | Patreon | "any personal or commercial purpose" | score-only; too thin |
| **Highlightly** | Basic | $0 | period, clock, score | yardLine on drive events only; no down/dist/possession fields | drive `plays[]` strings | Y | 100/day | no card | build apps OK; no proxy/mirror; "publicly available data, authorised data feeds" | 100/day: no |
| | paid ("from $5.99"; blog: $7.99 for 7,500/day, up to $44.99 for 65,000/day) | $5.99-44.99 | as above | partial | drive strings | Y | 7,500+/day | ? | as above | cheapest live state with some PBP; small vendor |
| **RealtimeSportsAPI** | Free | $0 | **no live on Free** | – | – | final box only | 125 calls/mo (1,000 first 30 days) | no card | commercial OK, no attribution, no resale | no |
| | Starter | $29 ($290/yr) | quarter, clock, status | `situation.downDistanceText`, `possessionText` on plays | Y (`text`, `shortText`, type, athletes) | Y | 10,000 calls/mo + WebSocket (2 conn) | **7-day trial, no card** | commercial OK; source undisclosed ("upstream source"), 20-30 s behind, no SLA | strong feature fit; provenance question |
| **The Odds API** | Free | $0 | final/in-play score only, ~30 s, no clock | N | N | N | 500 credits/mo | none | display in apps OK incl. commercial; no raw resale | scores only |
| | 20K credits | $30 | same | N | N | N | 20,000/mo | card | same | odds product, not PBP |
| **SportsGameOdds** | Amateur | $0 | "Game Status", scores | N | N | "Box Scores" listed | 2,500 objects/mo, 10 req/min, 10-min update | "payment info may be needed" for free | end-user display OK; no bulk export | 10-min updates: no |
| | Rookie | $99 | 3-min updates | N | N | Y | 100k objects/mo | card | same | over budget, odds-centric |
| **TheRundown** | Free | $0 | "internal use", 5-min delay | – | – | – | 20K data points/day | no card | Free/Starter "internal business or personal use" | no |
| | Ultra (PBP tier) | $599 | real-time | start_down/distance/yard line | Y | Y | 500M/mo | card | display rights at Ultra+ | way over budget |
| **MySportsFeeds** | Personal | from **CAD $5** "CORE feeds and Non-Live access" (must qualify) | non-live at base | DETAILS add-on (price on request) | DETAILS add-on ("play-by-play") | DETAILS add-on | ? | 14-day trial on request | attribution ("status as authors ... must always be acknowledged") | price for live+DETAILS unknown |
| | Commercial | from CAD $39 non-live | add-ons | add-ons | add-ons | add-ons | ? | trial | same | ? |
| **SportsDataIO** | Free trial | $0, 30 days | scrambled data; NFL docs say trial = UEFA CL only | – | – | – | "small daily call limit" | no card | "cannot be used for analysis or display" | evaluation only |
| | Discovery Lab | reported $99 (Fantasy) / $149 (Fantasy+Odds); **price not on vendor page** | **one-day delay, "not suitable for live applications"** | – | – | – | 100-1,000 calls/day | ? | "personal projects"; "Not licensed for commercial redistribution" | not live |
| | Commercial licence | quote only ("we don't publish a single price list") | Y, 3-s PBP delta | Y | Y | Y | "Unlimited API calls" | sales | commercial contract | enterprise |
| **Sportradar NFL Official (v7)** | Trial | $0, 30 days | real production data, 3-s TTL | down/yfd/possession/location/timeouts | Y (`description`) + drives | Y | **1,000 req / rolling 30 days, 1 QPS** | registration, no card | **"internal testing and evaluation purposes only"; no "publication or display"** | cannot be used in a public app |
| | Production | contact sales (B2B) | same | same | same | same | negotiated | contract | "powered by Sportradar" logo, display on named Properties | **cleanest licence, price unknown** |
| **Goalserve** | NFL/NCAA live data | **$300/mo; 6 mo $1,500; 12 mo $1,500 (sale $1,200)** | Y ("timer", `drive`, `ball_on` attrs) | drive / ball_on; down/dist ? | scoring events + "play by play data" | Y | not stated | 14- or 30-day trial (pages disagree) | subscription auto-renews, non-refundable | $300/mo: no |
| **Entity Sports** | NFL | $500/mo or $5,000/yr; preseason $100/mo | "Live Score" | ? | "Play By Play" | "Player Stats, Team Stats" | 3,000,000 calls | ? | ? | over budget |
| **EndzoneAPI** | Free / Starter $19 | $0 / $19 | **daily refresh, not live** | historical | historical (nflverse-style 160 cols) | historical | 500 credits/mo free | no card | derive-and-display OK; no feed resale | not live |
| **Sleeper** | public API | $0 | `state/nfl` only; player stat lines (undocumented endpoint) update during games | N | N | fantasy stat lines | "stay under 1000 API calls per minute" | none | "free to use for non-commercial purposes"; attribution for trending | no game state |
| **Yahoo Fantasy** | OAuth app | $0 | fantasy points only | N | N | N | unspecified throttling | app review | mandatory "Fantasy data provided by Yahoo Fantasy" + logo | no |
| **FantasyNerds** | Standard | $499/yr | not listed | N | N | N | ? | annual auto-renew, no refunds | personal + small-business commercial OK | no live |
| **Genius Sports** | – | sales only | official NGS/PBP | Y | Y | Y | – | – | media companies and sportsbooks only | not available to indie devs |
| **Stats Perform (Opta)** | – | sales only, "enterprise-level clients" | ? | ? | ? | ? | – | – | enterprise | no |
| **LSports / Broadage / Enetpulse / BetsAPI** | – | sales only / BetsAPI Cloudflare-blocked | NFL listed (LSports, Broadage); Enetpulse no NFL mention | ? | ? | ? | – | demo / 14-day trial (Broadage) | sportsbook-oriented | no |
| **Sportmonks** | – | – | **no American football product** ("Three sports today": football, cricket, F1) | – | – | – | – | – | – | n/a |
| **Apify "superapis/nfl" actor** | pay-per-use | from $1 / 1,000 requests + platform | scrapes nfl.com: state, score, quarter, clock, possession | down/distance per play | Y | Y | – | Apify account | **scraper of nfl.com; NFL ToS 1.3 forbids systematic retrieval** | not a licence |
| **API Ninjas** | Free | $0 | "schedules and scores" | N | N | N | 3,000/mo, 100/hr | none | Free = no commercial use, attribution required | no |

---

## 2. Per-provider detail (quotes and URLs)

### 2.1 balldontlie NFL (https://nfl.balldontlie.io/)

* Tiers (docs page): "ALL-STAR $9.99 / $95.90/year", "GOAT $39.99 / $383.90/year", "ALL-ACCESS
  $299.99 / $2,879.90/year"; rate limits "GOAT at 600, ALL-STAR at 60, and Free at 5" requests
  per minute. No monthly request cap is documented, only the per-minute limit.
* Endpoint gating (docs table): Free = Teams, Players, Games; ALL-STAR adds Player Injuries,
  Active Players, Team Standings, Snap Counts, Stats, Season Stats, Team Stats, Team Season
  Stats; GOAT adds Advanced Rushing/Passing/Receiving Stats, **Plays**, Betting Odds, Player
  Props, DFS, Fantasy Football, Player Designations, Team Roster.
* `/nfl/v1/plays` (docs + OpenAPI https://www.balldontlie.io/openapi/nfl.yml): "Retrieve
  play-by-play data for NFL games, ordered chronologically by wallclock time"; requires
  `game_id`. Play fields: `start_down`, `start_distance`, `end_down`, `end_distance`,
  `end_down_distance_text`, `start_yard_line`, `end_yard_line`, `end_possession_text`,
  `clock_display`, `period`, `text`, `short_text`, scores, scoring flag, participants, **win
  probability**, wallclock. No timeouts field. The game object has `status` /
  `status_state` (`scheduled | in_progress | final | ...`) and quarter scores, but "does not
  include down, distance, yard line, possession, clock".
* **Live cadence is not documented anywhere** (the spec's `updated_at` "Does not guarantee
  source freshness"). The only "LIVE ... real-time" wording is on odds/props. Treat live PBP as
  plausible but unverified until tested in a trial.
* Trial: "Each league subscription offers a 7-day trial of the GOAT tier (all endpoints, 5
  req/min during the trial)"; "A payment method is required at signup; there is no charge until
  the trial ends"; "One trial per league per account." (Auto-converting trial: owner approval
  required before starting.)
* Terms (https://www.balldontlie.io/terms): s.6 "You may use Data you lawfully obtain for any
  lawful personal or commercial purpose, subject to these Terms"; "publishing, displaying,
  distributing, sublicensing, selling or reselling Data" allowed except to build a substitute
  sports-data API; "No attribution ... separate commercial license" needed; s.10 "All fees are
  non-refundable", "Subscription cancellations take effect at the end of the current billing
  period", "No partial refunds will be issued."
* Other needs: standings, injuries, rosters (GOAT, "only available starting with the 2025
  season"), snap counts ("up to 8 hours after a game"), odds. **No news, no draft, no
  broadcast network.**
* Reliability: no Reddit/forum reports found either way; third-party review notes "The docs
  name no status page" (https://sportsapis.dev/apis/balldontlie).
* Verdict: the only sub-$40 option whose play-by-play fields and licence are both fully
  documented. Needs a trial to confirm in-game latency before relying on it.

### 2.2 Tank01 NFL (RapidAPI)

* Listing https://rapidapi.com/tank01/api/tank01-nfl-live-in-game-real-time-statistics-nfl
  (payload parsed 2026-12-18): public plans BASIC $0 / 1,000 per **month** hard; PRO $10 /
  1,000 per day soft, $0.01 overage; ULTRA $25 / 15,000 per day soft; MEGA $100 / 500,000 per
  day soft. Listing metadata: rating 4.5 (46 votes), 3,862 subscribers, RapidAPI
  `avgLatency 279` ms, `avgSuccessRate 100`, **`termsOfService: null`**.
* `getNFLBoxScore` description (saved extract): "Retrieves the entire box score for a game
  either in progress or already completed ... NOTE: Play by play data can be retrieved using
  playByPlay=true ... Every stat here is delivered LIVE except for snap counts." Listing blurb:
  "Delivering Accurate Real Time Game Statistics. Play By Play, ADP ... Updated Standings
  immediately after every game ... player news, fantasy news, and top headlines, all updated
  multiple times an hour." `gameStatusCode` 0-4 documented at
  https://www.tank01.com/Guides_Game_Status_Code_NFL.html; endpoints returning status:
  `getNFLScoresOnly`, `getNFLBoxScore`, `getNFLGamesForDate`, `getNFLGamesForWeek`,
  `getNFLTeamSchedule`, `getNFLGameInfo`.
* Not documented: the exact live situation fields (down/distance/possession) in the box score,
  update interval in seconds, and **where the data comes from** (no licence or source
  statement; the listing has no terms of service). Reliability: no independent reviews found;
  RapidAPI the platform has a Trustpilot score of 1.5/5 (provider complaints, not Tank01).
* Other needs: schedule, depth charts, rosters, injuries ("updated with roster updates"), news,
  odds, standings. No draft, no broadcast network.
* Verdict: feature-rich and cheap (ULTRA $25 covers any polling pattern), but a one-person
  RapidAPI listing with no licence text and an unknown upstream. Acceptable only as a
  fallback the owner is comfortable with.

### 2.3 API-Sports / API-American-Football

* Vendor pages (`api-sports.io/pricing`, `/terms`, `/documentation/nfl/v1`,
  `api-football.com/pricing`, `/terms`, the API-NFL beginner's guide, and the RapidAPI mirror)
  all returned HTTP 403 Cloudflare challenges to WebFetch, curl with a browser UA, and the
  built-in browser (challenge never cleared). RapidAPI mirror now says "API not found".
* Reported only (https://highlightly.net/blogs/best-nfl-apis-in-2026, a competitor): "Free tier:
  100 requests per day"; "Pro is $13 per month for 7,500 daily requests, Ultra is $23 per month
  for 75,000, and Mega is $33 per month for 150,000. Prepaying for 3, 6, or 12 months lowers
  the price by 10%, 20%, or 30%"; "There are no overage charges. Requests stop once the daily
  limit is reached." api-football.com/pricing search snippet: "Free at 100 requests/day, Pro at
  7,500/day, and Ultra at 75,000/day". Earlier research: "no credit card required" for Free.
* Live depth: the `games` object has a `timer`/quarter and scores and a `games/events` list of
  scoring events; **no evidence of down/distance or play text**. Terms: **unverified**.
* Verdict: cheap live score + clock, but not play-by-play, and the licence could not be read.
  Do not pick until the terms page can be read.

### 2.4 TheSportsDB Premium

* Pricing (https://www.thesportsdb.com/pricing): "Single Developer $9/mo 2 min livescore
  (Soccer, NFL, NBA, MLB, NHL) ... 100 requests per minute"; "Small Business $20/mo ... 120
  requests per minute Private API Key"; payment via Patreon/PayPal.
* v2 livescore fields (vendor example `api/v2/examples/livescore_league.json`, saved): only
  `intHomeScore`, `intAwayScore`, `strStatus`, `strProgress`, `strEventTime`, `updated` plus
  ids/badges. No clock beyond progress, no possession, no plays. The `livescore_all` example
  contains no American-football row.
* Terms (fetched earlier): Premium "may use TheSportsDB API and its data for any personal or
  commercial purpose, except reselling the API itself"; attribution "never required".
* Verdict: licence is clean and cheap, but 2-minute score-only updates do not meet the live
  brief. Backup for schedule only.

### 2.5 Highlightly

* Free tier (https://highlightly.net/): "provide a free Basic tier with 100 API requests per
  day", "No credit card required", "Plans start at $5.99/month with up to 40% off on annual
  billing". Its blog gives "Paid plans begin at $7.99 per month for 7,500 daily requests. The
  top tier is $44.99 per month for 65,000 daily requests" (figures differ between the two pages;
  the pricing page itself is behind the dashboard).
* NFL OpenAPI (https://highlightly.net/documentation/american-football/docs.json): match
  state `period`, `clock`, `description` (Scheduled / In progress / Half time / Finished),
  `score` per period; events have `team`, `start`/`end` (`clock`, `period`, `yardLine`),
  `plays` (array of strings), `result` ("Punt"), `description` ("5 plays, 6 yards, 3:17"),
  `isScoringPlay`. **No possession, down, distance or timeouts fields.** Endpoints: matches,
  box-score, lineups, players, teams, standings, head-to-head, odds, highlights. No injuries or
  news.
* Terms (https://highlightly.net/terms): s.2.2 data "is sourced from publicly available data,
  authorised data feeds"; s.6.1 "You may store the data ... and use it to build and operate
  Your own applications", no "proxy, pass-through, or mirror"; s.4.1 "The 'free' or 'Basic' plan
  ... is not subject to the same terms as paid plans"; refunds only within 14 days and only if
  no calls made.
* Verdict: cheapest live clock + drive summaries, usable for a "drive ticker"; not real
  down-and-distance. Provenance ("publicly available data") suggests scraping.

### 2.6 RealtimeSportsAPI

* https://realtimesportsapi.com/faq and /apis/nfl: "Free tier: 1,000 calls in the first 30
  days, then 125 calls/month, 1 call/second"; Starter $29 (10,000 calls), Growth $49 (25,000),
  Pro $99 (50,000), Business $179, Scale $299; "Annual billing costs 10 months' price";
  overage "$2 per 1,000, capped at $100/month by default". Live data "needs the free 7-day
  Starter trial (no card) or a paid plan". "WebSocket support is available on all paid plans"
  (Starter 2 connections).
* Latency (vendor): "typically 20-30 seconds behind live, with no SLA, so it is not suited to
  in-play betting"; source "checked about every 5 seconds".
* NFL fields: scoreboard `status.state/period/clock/detail`, team scores; play-by-play with
  `text`, `shortText`, `type`, `period`, `clock`, `homeScore`, `awayScore`, `scoringPlay`,
  `situation.downDistanceText` ("1st & 10 at LAC 18"), `situation.possessionText`,
  `yardsGained`, `athletes`; box scores; injuries by team; news; single-book odds.
* Terms (https://realtimesportsapi.com/terms): s.4.2 "Resell or redistribute API data without
  authorization" prohibited; s.7.1 "You may not claim ownership of this data or use it to
  create competing services"; 7-day money-back; no attribution clause; commercial use allowed
  on all plans per FAQ.
* Not stated: the upstream data source. Field names (`shortText`, `downDistanceText`,
  `possessionText`, `wallClock`) mirror ESPN's schema, which suggests it relays ESPN.
* Verdict: best feature match under $30 with a no-card trial, but an unnamed upstream means
  we may be buying laundered ESPN data.

### 2.7 The Odds API, SportsGameOdds, TheRundown (odds-first vendors)

* The Odds API (https://the-odds-api.com/, /liveapi/guides/v4/): Starter free "500 credits
  per month"; paid 20,000 credits $30, 100,000 $59; `/scores` "Live scores update approximately
  every 30 seconds", fields `completed`, `scores[{name,score}]`, `last_update`; no clock or
  plays; cost 1 credit (2 with `daysFrom`). Terms: "Displaying our data in a UI, website, or
  mobile app, including for commercial use" permitted; "Attribution to The Odds API is not
  required". Verdict: score-only; 500 credits is under one game of 20-s polling.
* SportsGameOdds (https://sportsgameodds.com/pricing, /terms, /llms.txt): Amateur free
  "2,500 objects/month, 10 req/min", "Update frequency on free tier is 10 minutes"; Rookie
  $99 (3-min), Pro $299 (sub-minute). Lists "Live Scores", "Game Status", "Box Scores" on all
  plans; no play-by-play documented. Terms: "Make the Service or Data available to third
  parties except to end users" prohibited; free plans "Payment info may be needed". Verdict: no.
* TheRundown (https://therundown.io/pricing/api,
  https://docs.therundown.io/.../get-play-by-play-for-an-event.md): Free $0 "20,000 data
  points a day", "data delayed 5 minutes", "Free and Starter are for internal business or
  personal use"; "Live game state and play-by-play require an Ultra plan or higher" = $599/mo.
  PBP fields `description`, `football.start_down`, `start_distance`, `start_yard_line`,
  `display_clock`, `period`, scores. Verdict: real PBP, enterprise price.

### 2.8 MySportsFeeds

* https://www.mysportsfeeds.com/feed-pricing/: "All listed prices are also in Canadian
  dollars"; "PERSONAL Pricing If you qualify ... NFL starting at $5 per month for CORE feeds and
  Non-Live access"; COMMERCIAL "NFL starting at $39 per month for CORE feeds and Non-Live
  access"; add-ons: "DETAILS Access to feeds for boxscores, lineups, play-by-play, etc.";
  access levels "varying from Non-Live through Near-Realtime"; "Contact us to start your free
  trial"; data-feeds page: "14-day automatic FREE trial".
* **Price of Personal + DETAILS + near-realtime is not published** (the API-docs page needs a
  login; the price table is only on the account page). Terms (/terms-use/): "Our status (and
  that of any identified contributors) as the authors of content on our site must always be
  acknowledged"; "You may not use any part of the content on our site for any purpose which is
  in competition with our site"; otherwise "please contact info@mysportsfeeds.com".
* Verdict: potentially the cheapest licensed PBP if the personal tier qualifies, but the live
  price is a black box until we e-mail them (owner decision).

### 2.9 SportsDataIO (incl. FantasyData brand and Discovery Lab)

* Free trial (https://sportsdata.io/developers, /free-trial): "30-day free trial", "instant
  access, no credit card required", "Player names, scores, and stats are scrambled — realistic
  but not real", "Data is not real — cannot be used for analysis or display", "Small daily call
  limit". NFL docs page repeats on every endpoint: "The SportsDataIO API Free Trial only provides
  access to the UEFA Champions League (Competition ID: 3)".
* Replay (https://sportsdata.io/developers/replay): "100% free to use and unlimited forever",
  "streams recorded production data on a simulated timeline" (NFL 2023-2025 packages) — a
  test harness, not live.
* Discovery Lab (https://discoverylab.sportsdata.io/, /developers): "Personal projects and
  hobby apps with real data", "100–1,000 API calls per day depending on tier", "Data is delayed
  by one day — not suitable for live applications", "Not licensed for commercial
  redistribution", "no credit card required" for last-season data. Prices reported by search
  snippets as Fantasy $99/mo or $599/yr, Odds $99, both $149/$899 — **not visible on the
  vendor pages fetched; unverified.**
* Commercial (https://sportsdata.io/pricing): "we don't publish a single price list", "Our
  licenses are for commercial use. For personal projects, use Discovery Lab", "Trial data is
  scrambled (intentionally inaccurate) so it can't be used in production", "Unlimited API
  calls". NFL live feeds: Games [Live & Final] 5-s interval, Play By Play [Live & Final] 1 min,
  Play By Play Delta 3 s, Injuries 5 min, Depth Charts 5 min, Player Details - by Injured 1 min.
  ToS (/terms-of-service): "No content may be copied, distributed, republished, uploaded,
  posted or transmitted in any way" outside the licence.
* Verdict: nothing live under a sales contract; not a hobby option.

### 2.10 Sportradar NFL Official API v7 (official NFL licensee)

* Trial (https://developer.sportradar.com/getting-started/docs/your-account): "Trials last 30
  days", "1,000 requests (quota) per rolling 30 days", "1 QPS", "Trial access provides the same
  real-world data as production", "production is reserved for Sportradar customers".
* Live feeds (https://developer.sportradar.com/football/docs/nfl-ig-live-game-retrieval,
  /football/reference/nfl-play-by-play): "the feed refreshes on a 3-second TTL while the game is
  in progress"; boxscore has status, quarter, clock, `summary` with "both teams' points,
  timeouts, and challenges", `situation` "(down, distance, possession, and ball location)",
  `last_event`, `scoring_plays`, `scoring_drives`; PBP has drives (`start_reason`,
  `end_reason`, `play_count`, `duration`, `first_downs`, `gain`, `inside_20`) and plays
  (`description`, `clock`, `play_type`, `start_situation`/`end_situation` with `down`, `yfd`,
  `possession`, `location`, `statistics`). "Away team timeouts remaining"/"Home team timeouts
  remaining" in boxscore. Win probability not listed. Also schedule, standings, rosters,
  weekly injuries, depth charts, draft (summary, prospects, trades), transactions; no news or
  broadcast network.
* Terms (https://developer.sportradar.com/sportradar-updates/page/master-terms-and-conditions-for-non-betting-services):
  "Free Trial" = "non-commercial use ... for internal testing and evaluation purposes only";
  s.3.1 "Client is not authorized ... any use involving publication or display of the Data or
  Content in any form or media"; s.3.2 no "make the Service available to any third party".
  Paid: s.2.12 "include on the Properties a 'powered by Sportradar' logo"; s.2.3(vii) display
  only "on the Properties authorized".
* Pricing: unpublished ("B2B contract model"); third-party directory places it at "$1,000+/mo
  ... enterprise pricing with custom contracts" (https://sportsapis.dev/apis/sportradar).
  1,000 trial calls = about 1.5 games of polling.
* Verdict: the gold-standard feed and the only one that would make the app's data provenance
  unimpeachable; the trial cannot legally power a public page, and production needs a sales
  quote.

### 2.11 Goalserve

* https://www.goalserve.com/en/sport-data-feeds/nfl-api/prices (saved extract): "NFL/NCAA live
  data $300 [1 month] $1500 [6 months] $1500 [12 months] $1200 SALE"; "US Sports Package $400
  ... $2500 SALE"; "Full Package (All Sports) $800". Description page: "detailed boxscores, live
  player stats and play by play data, historical statistics for every game since 2010, team
  rosters and injuries reports, depth charts, pregame odds, player props"; "Free 14 days trial
  available" (homepage says "free 30 days trial"). Sample XML shows `timer`, `drive`, `ball_on`
  attributes and quarter scoring events. Terms: subscriptions "automatically renew", "paid
  Subscription fees are non-refundable". Reliability: only vendor self-claims ("99% uptime")
  found. Verdict: $300/mo = $1,500-2,100 per season; no.

### 2.12 Entity Sports, LSports, Broadage, Enetpulse, BetsAPI, StatsHub, Sportmonks

* Entity Sports (https://www.entitysport.com/pricing/): "NFL ... Live Score, Play By Play,
  Player Stats, Team Stats, Match Fantasy ... 30,00,000 API Calls ... $500 [mo] $5000 [yr]";
  "NFL Preseason ... $100". Over budget.
* LSports (https://www.lsports.eu/): lists "American Football"; "Book a demo"; "Trusted by
  major sportsbooks worldwide". Sales only.
* Broadage (https://broadage.com/): "NFL, MLB, NBA, NHL ... livescores, live events, boxscores";
  "GET A QUOTE"; "START 14 DAYS FREE TRIAL". Sales only.
* Enetpulse (https://enetpulse.com/): "100+ sports", no NFL named on the page; "pricing model
  for you" via sales; "Test period available".
* BetsAPI: pricing page Cloudflare-blocked (curl, WebFetch and browser); not verified.
* StatsHub: no sports-data vendor by that name surfaced in search; treat as non-existent.
* Sportmonks (https://www.sportmonks.com/): "Three sports today" — football (soccer), cricket,
  Formula 1. **No NFL product in 2026.**

### 2.13 Fantasy-side APIs (completeness)

* Sleeper (https://docs.sleeper.com/): "free to use for non-commercial purposes", "For commercial
  use ... reach out to us directly", "stay under 1000 API calls per minute", read-only, no key.
  Keyless samples saved: `state/nfl` (week 15, `season_has_scores: true`) and the undocumented
  `stats/nfl/regular/2026/15` player stat lines (`pts_ppr`, `rush_yd`, ...). No game clock,
  score or plays. Useful only for fantasy-style player lines.
* Yahoo Fantasy (https://sports.yahoo.com/developer): OAuth 2.0; "real-time fantasy data";
  must display "Fantasy data provided by Yahoo Fantasy" plus logo; no game state or PBP.
* FantasyNerds (https://api.fantasynerds.com/getting-started/pricing): "Standard $499" per
  year ("personal use, hobby projects, or commercial use by businesses with" <1,000 paying
  customers / <$500K revenue), "Extended Commercial $2,999"; draft, rankings, projections,
  injuries, depth charts, news; no live scoring listed.
* Fantasy Football Data Pros (https://www.fantasyfootballdatapros.com/): now "Fantasy Data
  Pros", a course/blog; no public API found.
* EndzoneAPI (https://endzoneapi.com/pricing): "500 credits every month", "No credit card
  required", Starter $19; nflverse-style 160-column PBP but "refresh once daily"; pre-game odds
  only. Terms: "You can't pass the data on as a dataset, feed or API of its own."
* Apify `superapis/nfl` (https://apify.com/superapis/nfl.md): "from $1.00 / 1,000 api
  requests", "NFL (nfl.com) data", play-by-play "with down, distance, yards gained", games with
  "score, quarter, clock and team in possession". It is a scraper of nfl.com; NFL ToS s.1.3
  prohibits "Systematic retrieval of data" (see `alternative-data-sources.md` s.8). Not a
  licence.
* API Ninjas (https://api-ninjas.com/pricing): Free "3,000" calls/month, "Evaluation and demo
  purposes only", commercial "No"; Developer $39. NFL coverage is "schedules and scores" only.

### 2.14 The NFL's own data programmes (GSIS, Next Gen Stats, Genius Sports)

* NFL press release (https://www.nfl.com/news/nfl-extends-strategic-partnership-with-genius-sports):
  "Genius Sports will remain the NFL's exclusive distributor of real-time, official play-by-play
  statistics, proprietary Next Gen Stats ('NGS') data and the NFL's official sports betting data
  feed to media companies and sports betting operators globally"; "The new extended deal will
  run through the end of the 2027-28 season"; Second Spectrum (Genius-owned) supplies the
  broadcast augmentation engine.
* Sportradar held the GSIS/NGS media-distribution role from 2015 and still sells the "NFL
  Official" API (https://www.sportsvideo.org/2015/05/19/sportradar-us-formerly-sportsdata-continues-to-grow-inks-deal-with-nfl/).
* No self-serve Genius Sports developer programme exists; its portal is sales-gated and aimed
  at "sportsbooks, broadcasters, and analytics products". Stats Perform: "products and pricing
  are tailored to meet the requirements of large and small enterprise-level clients"
  (https://www.statsperform.com/faqs/stats-perform-faqs-pricing-licensing/, via search; page
  itself 403).
* Conclusion: the NFL does not license GSIS/NGS to independent developers directly. The only
  licensed routes are Sportradar (contract) or Genius Sports (media/sportsbook contract);
  everyone else in this document is either a sub-licensee of unknown standing or a scraper.

---

## 3. Season-cost table (hobby-budget tiers, <= ~$40/mo)

Assumptions: 630 calls/game, 21 games, one server-side poller; "Aug-Feb" = 7 monthly bills.

| Provider / tier | Price | Season (7 mo) | Annual option | Quota check vs 630 calls/game (3/min) | Live content you actually get |
|---|---|---|---|---|---|
| balldontlie ALL-STAR | $9.99 | $69.93 | $95.90 | 60 req/min: OK (no monthly cap) | score by quarter + status only; no clock |
| balldontlie GOAT | $39.99 | $279.93 | $383.90 | 600 req/min: OK | plays w/ down/dist/yard line/possession text/WP (live cadence unverified) |
| Tank01 PRO | $10 | $70 | – | 1,000/day soft; 1 game-day = 630 + extras; 2 polled endpoints = ~$2.60 overage/day | box score + PBP "delivered LIVE" |
| Tank01 ULTRA | $25 | $175 | – | 15,000/day: OK | same |
| API-Sports Pro (reported) | $13 | $91 (less 10-30% prepay) | – | 7,500/day hard: OK | score + timer + scoring events; no down/distance |
| TheSportsDB Premium | $9 | $63 | – | 100 req/min: OK | score + progress, 2-min updates |
| Highlightly entry | $5.99-7.99 | $42-56 | ~40% off annual | 7,500/day (reported): OK | period/clock/score + drive strings |
| RealtimeSportsAPI Starter | $29 | $203 | $290 | 10,000 calls/mo; Dec (5 games) = 3,150 polls: OK; WebSocket avoids polling | clock/quarter + full PBP w/ situation text; 20-30 s lag |
| The Odds API 20K | $30 | $210 | – | 20,000 credits/mo: OK | score only, 30-s |
| MySportsFeeds Personal + DETAILS + live | CAD $5 base; live/DETAILS unpriced | unknown | – | unknown | PBP/boxscore if add-on bought |
| Sportradar trial | $0 | n/a | – | 1,000 calls/30 days = 1.5 games | full official feed, evaluation only |
| Free tiers (Tank01 BASIC 1,000/mo; API-Sports 100/day; Odds API 500/mo; RealtimeSportsAPI 125/mo; TheRundown 5-min delay; SGO 10-min) | $0 | $0 | – | none survive 630 calls/game | – |

Over budget for reference: Goalserve $300/mo (season $1,500-2,100), Entity Sports $500/mo
($5,000/yr), TheRundown Ultra $599/mo, SportsDataIO/Sportradar/Genius quote-only.

---

## 4. Ranked shortlist

**Best free option: none is both live and licensed.** Every free tier either has no live data
(TheSportsDB free, EndzoneAPI, Discovery Lab's one-day delay), too little quota (Tank01 BASIC
1,000/month, API-Sports 100/day, Odds API 500/month, RealtimeSportsAPI 125/month) or a delay
(TheRundown 5 min, SportsGameOdds 10 min). Sportradar's trial is real and free but "internal
testing and evaluation purposes only". Practical free stack remains: nflverse for post-game and
season data, Sleeper `state` for week/season, and ESPN only with the ToS caveat already
documented.

**Best under $10/mo: Highlightly entry plan ($5.99-7.99)**, giving period, clock, score, box
score and drive summaries with play strings, no card for the free tier to prototype; runner-up
balldontlie ALL-STAR ($9.99) for clean licensing + standings/injuries/stats but no clock or
plays. TheSportsDB Premium ($9) is clean but 2-minute score-only.

**Best under $40/mo: balldontlie GOAT ($39.99, $383.90/yr)** — documented play-by-play
(down, distance, yard line, possession text, clock, play text, win probability), 600 req/min,
and terms that explicitly allow "publishing, displaying" for "any lawful personal or commercial
purpose" with no attribution. Caveat: the docs never state in-game refresh rate; the 7-day
trial (card required, auto-converts) is the only way to confirm. Runner-up: RealtimeSportsAPI
Starter ($29; no-card 7-day trial; WebSocket; situation text; 20-30 s lag; undisclosed upstream).
Third: Tank01 ULTRA ($25; "delivered LIVE"; no licence text, unknown upstream).

**Best official / clean-licence option at any price: Sportradar NFL Official API v7**
(production contract; 3-second TTL boxscore + PBP with down/yfd/possession/location/timeouts and
drives; mandatory "powered by Sportradar" logo; price by quote, third-party estimates $1,000+/mo).
Genius Sports is the NFL's exclusive distributor but only sells to media companies and
sportsbooks. For a free fan app, the realistic "clean" path is to ask Sportradar sales for a
non-commercial / pre-revenue quote and use their 30-day trial purely to validate the feed —
with owner approval before any registration.

---

## 5. Could not be verified

* API-Sports pricing and terms: every vendor URL (api-sports.io and api-football.com) returned a
  Cloudflare challenge to WebFetch, curl and the built-in browser; the RapidAPI mirror returns
  "API not found". Prices above are from a competitor's roundup.
* BetsAPI pricing (Cloudflare), Stats Perform FAQ (403), Sportmonks American-football page
  (404 — product does not exist), FantasyNerds `/api` (404; pricing found at
  `api.fantasynerds.com/getting-started/pricing`).
* SportsDataIO Discovery Lab prices ($99/$149) are search-snippet only; vendor pages show tiers
  without numbers.
* MySportsFeeds live-access and DETAILS add-on prices (behind login).
* balldontlie and Tank01 in-game refresh rates (not documented; need a trial key).
* RealtimeSportsAPI and Highlightly upstream data sources (not disclosed).
* Reliability: no Reddit or forum threads about any of the hobby vendors were found; the only
  signals are Tank01's RapidAPI rating (4.5/5, 46 votes) and API-Sports' March 2024 hosting
  incident (https://api-sports.betteruptime.com/incident/344580).
