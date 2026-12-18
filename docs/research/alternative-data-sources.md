# Alternative (non-ESPN) data sources for the Bengals companion PWA

Research date: 2026-12-17/18 (NFL week 15). All claims below were verified by fetching the
real endpoint/page with curl on that date unless explicitly marked *unverified*. Samples live in
`docs/research/samples/` (files prefixed `nflverse-`, `thesportsdb-`, `rss-`, `openmeteo-`, `nws-`,
`wikipedia-`, plus `*-terms*.txt` / `*-pricing*.txt` text extracts of the terms pages quoted here).
ESPN's undocumented endpoints are covered in a separate report by the other agent; this document
covers everything else.

Project constraints applied: $0 cost, no trials that convert, no ads, only sources whose terms
permit use in a free public fan web app, real data only.

## 1. Comparison table

| Source | Cost | License / terms (short) | Auth | Rate limit | Freshness | Features it can serve | Verdict |
|---|---|---|---|---|---|---|---|
| **nflverse-data** (GitHub releases) | $0 | **CC-BY-4.0** (`LICENSE.md` in `nflverse/nflverse-data`; GitHub reports `cc-by-4.0`) | none | GitHub CDN; no documented limit | Nightly + after each game window; games file every 15 min on game days; **not live in-game** | Schedule, final scores, PBP (post-game), player/team weekly stats, rosters, injuries, depth charts, draft picks, players, NGS, snap counts | **PRIMARY** for schedule/stats/roster/injuries/draft; **no CORS on release assets** (needs our own fetch layer) |
| **nflverse/nfldata `games.csv`** (raw.githubusercontent) | $0 | No LICENSE file in `nfldata`; same file is republished in `nflverse-data@schedules` under CC-BY-4.0 | none | none documented; `Cache-Control: max-age=300` | Same file as above (schedules job every 15 min on game days) | Schedule, scores, stadium, kickoff, odds, ESPN/PFR/GSIS id crosswalk | **PRIMARY schedule**, fetchable **directly from the browser** (`Access-Control-Allow-Origin: *`) |
| **TheSportsDB v1 (free key `123`)** | $0 (dev/test only); $9/mo Premium | Terms (14/12/2026): free API "while developing and testing"; publishing an app on an app store requires Premium; attribution optional | key in URL (`123`) | 30 req/min; 429 on breach | Season schedule updated; live scores **premium only** | Schedule (per-round), last/next game, venue; **no US TV, no NFL standings, no livescore on free** | **Backup only for schedule; not suitable as primary; live/standings NOT free** |
| **balldontlie NFL** | Free tier exists; $9.99/mo ALL-STAR per league; $39.99 GOAT | Terms not published in docs (*unverified*) | API key (free account at app.balldontlie.io; card only for trial) | **5 req/min** free | Unknown | Free: teams, players, games only. Standings/injuries/stats = ALL-STAR; plays/roster = GOAT | **NO** (free tier too thin, 5 rpm) |
| **API-Sports American Football** | Free 100 req/**day**; paid tiers (pricing page is Cloudflare-blocked to bots; from their own guide: "100 requests per day", "no credit card required") | Terms page not fetchable (403); *unverified* | API key (account) | 100/day | Live supported on paid; free too small to poll | Games, standings, injuries, stats (paid realistically) | **NO** (100/day cannot sustain live polling; terms unverifiable) |
| **Tank01 NFL (RapidAPI)** | BASIC $0 = **1,000 req/month, hard limit**; PRO $10 (1,000/day, $0.01 overage) | RapidAPI account required; provider ToS not reviewed | RapidAPI key | 1,000/month on BASIC | Live in-game on paid | Live box scores, PBP, odds, fantasy | **NO** (about 33 req/day budget; free tier is for evaluation only) |
| **MySportsFeeds** | No free tier. "Personal" NFL from $5/mo (CAD) if you qualify; commercial from $39/mo | Commercial vs personal pricing; free *trial* on request only | API key (paid) | n/a | Non-live on cheapest tiers | Everything, but paid | **NO** |
| **NFL.com / api.nfl.com** | n/a | ToS 1.3: "Systematic retrieval of data... is prohibited"; 11(f) bans bots that "harvest or otherwise collect information" | Private OAuth tokens (undocumented) | n/a | n/a | n/a | **NOT PERMITTED** (no public API, no official ICS feed found) |
| **Bengals.com RSS** (`/rss/news`, `/rss/audio`) | $0 | NFL ToS 6 "Modular Content... via an RSS feed... provided on a voluntary basis" (syndication-intended); headline+link+attribution only | none | none | Minutes (pubDate of newest item = 17 Dec 23:07 GMT) | Team news headlines, links, images | **PRIMARY news** (and it sends `access-control-allow-origin: *`) |
| **Google News RSS** | $0 | Feed `<copyright>`: "solely for the purpose of rendering Google News results within a personal feed reader for personal, non-commercial use. Any other use of the feed is expressly prohibited." | none | undocumented | Minutes | Headlines | **NOT PERMITTED** for an app |
| **Bing News RSS** | $0 | Feed `<copyright>`: "may not be used... other than rendering Bing results within an RSS aggregator for your personal, non-commercial use... requires express written permission from Microsoft" | none | undocumented | Minutes | Headlines | **NOT PERMITTED** for an app |
| **Yahoo Sports NFL RSS** | $0 | Generic copyright; no explicit syndication license found | none | undocumented | Minutes | League headlines (team feed 404) | Avoid (no clear permission; no team feed) |
| **Cincinnati Enquirer RSS** | $0 | n/a | n/a | n/a | n/a | n/a | **Blocked**: HTTP 402 "Access Restricted" (Gannett) |
| **Reddit r/bengals** | $0 (non-commercial) | Data API Terms (rev. 20 Jul 2026): must use OAuth "Access Info", no UA masking; commercial use needs a separate agreement | OAuth app registration required | ~100 QPM per OAuth client (third-party summaries; the wiki page returned 403 to us) | Live | Fan discussion headlines | Possible later, server-side only; **unauthenticated access is blocked (403/429)** |
| **Pro-Football-Reference** | $0 | "you should not create websites or tools based on data you scrape from Sports Reference" | n/a | n/a | n/a | n/a | **NOT PERMITTED** (but nflverse republishes some PFR-derived data under CC-BY-4.0) |
| **Wikipedia (REST + Action API)** | $0 | Text **CC BY-SA 4.0** (ToU 7.1; attribution 7.7; share-alike 7.8); API etiquette asks for a descriptive `User-Agent`/`Api-User-Agent` | none | Serial requests; backoff on 429 | Crowd-edited | Offseason context (draft dates, season summaries) | OK with attribution + share-alike; recommend curated JSON instead for key dates |
| **Open-Meteo** | $0 non-commercial | **CC BY 4.0**; "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute"; ads/subscriptions count as commercial (we have none) | none | 10k/day | Hourly model runs | Game-day forecast (temp, precip prob, wind, WMO code) | **PRIMARY weather** (CORS `*`) |
| **NWS api.weather.gov** | $0 | "open data, free to use for any purpose"; "A User Agent is required"; rate limit "not public" | none (UA header) | undisclosed; 403 without UA | Hourly | 7-day / hourly forecast for Paycor grid (ILN 35,38) | **Backup weather** (CORS `*`) |

## 2. nflverse (recommended backbone)

### 2.1 What it is and licensing

* `nflverse/nflverse-data` is the "Automated nflverse data repository": GitHub release assets per
  dataset (csv, csv.gz, parquet, rds). Repo license file `LICENSE.md` = **Creative Commons
  Attribution 4.0 International** (GitHub API: `spdx_id: CC-BY-4.0`). The builder repo
  `nflverse/nflverse-pbp` is also CC-BY-4.0. `nflreadr`/`nfl_data_py`/`nflreadpy` (client libraries)
  are MIT, but we do not need them: we read the files directly.
* `nflverse/nfldata` (Lee Sharpe's `data/games.csv`) has **no LICENSE file** and the README only
  credits nflfastR/nflscrapR. The identical file is republished every run as the
  `nflverse-data@schedules` release (`games.csv`, `games.parquet`, `timestamp.txt`), which *is*
  covered by nflverse-data's CC-BY-4.0. Attribution plan: an "About / Data" page crediting
  "nflverse (nflverse-data, CC BY 4.0) and Lee Sharpe (nfldata)".
* The nflverse org has no additional usage policy (`nflverse-org` repo contains only
  CODE_OF_CONDUCT, GOVERNANCE, README, internship doc).

### 2.2 Schedule file (`games.csv`), tested

Fetched `https://github.com/nflverse/nfldata/raw/master/data/games.csv` (7,549 rows incl. header,
seasons 1999-2026). Sample: `samples/nflverse-games-2025-2026.csv` (2025+2026 rows).

Columns (exact header):
`game_id,season,game_type,week,gameday,weekday,gametime,away_team,away_score,home_team,home_score,location,result,total,overtime,old_game_id,gsis,nfl_detail_id,pfr,pff,espn,ftn,away_rest,home_rest,away_moneyline,home_moneyline,spread_line,away_spread_odds,home_spread_odds,total_line,under_odds,over_odds,div_game,roof,surface,temp,wind,away_qb_id,home_qb_id,away_qb_name,home_qb_name,away_coach,home_coach,referee,stadium_id,stadium`

Findings:
* **2026 rows exist** for all 17 CIN games, with scores filled for played games
  (e.g. `2026_14_KC_CIN ... KC,20,CIN,30 ... result 10, total 50`) and blank
  `away_score/home_score/result/total/overtime` for future games (`2026_15_CIN_CAR`,
  `2026_16_CIN_IND` Sat 16:30, `2026_17_BAL_CIN` Thu 2026-12-31 20:15, `2026_18_CLE_CIN`
  2027-01-10). `result` = home_score - away_score (negative = away win).
* **Kickoff**: `gameday` (YYYY-MM-DD) + `gametime` (HH:MM, **Eastern**, 24h) + `weekday`.
  No timezone column; treat as America/New_York.
* **Stadium**: `stadium` and `stadium_id` (e.g. `CIN00,Paycor Stadium`; the Madrid game shows
  `location=Neutral`, `stadium=Bernabeu`). `roof` (outdoors/closed/dome...), `surface`, and
  post-game `temp`/`wind`.
* **game_type values** present in the whole file: `REG`, `WC`, `DIV`, `CON`, `SB`. **No `PRE`
  rows at all** (0 preseason rows for 2026). Playoff rows use week 19+ (e.g. `2025_19_LA_CAR,2025,WC,19`).
  Preseason must come from ESPN.
* **TV network: NOT present.** No broadcast column of any kind. TV must come from ESPN
  (`competitions[].broadcasts`) or a manually curated field.
* **Bye weeks are implicit**: CIN simply has no week-6 row in 2026. Derive byes as
  `{1..18}` minus weeks present.
* **ID crosswalk** is the killer feature: every row carries `espn` (e.g. `401873129` for
  CIN@CAR), `pfr`, `gsis`, `old_game_id`, `ftn`, `pff`. This lets us join nflverse schedule rows
  to ESPN live objects without string matching.
* Odds columns (`spread_line`, `total_line`, moneylines) are present; we should not show them
  (no gambling features) but they are harmless.

### 2.3 Other datasets, tested (headers + 2026 rows verified)

| Release | File tested | Header (abridged) | 2026 status (observed 2026-12-17) |
|---|---|---|---|
| `injuries` | `injuries_2026.csv` (4,790 rows) | `season,season_type,game_type,team,week,gsis_id,position,full_name,first_name,last_name,report_primary_injury,report_secondary_injury,report_status,practice_primary_injury,practice_secondary_injury,practice_status` | Week 15 CIN rows present (e.g. B.J. Hill, Illness, DNP). Official NFL injury-report semantics. |
| `rosters` | `roster_2026.csv` | `season,team,position,depth_chart_position,jersey_number,status,full_name,...,birth_date,height,weight,college,gsis_id,espn_id,sportradar_id,yahoo_id,...,pfr_id,...,years_exp,headshot_url,...,week,game_type,status_description_abbr,...,entry_year,rookie_year,draft_club,draft_number` | `week=15` snapshot; 85 CIN rows; includes `espn_id` and NFL headshot URLs. |
| `weekly_rosters` | not downloaded (102 assets, updated 2026-12-17T17:03Z) | per-week roster history | available |
| `depth_charts` | `depth_charts_2026.csv` | `dt,team,player_name,espn_id,gsis_id,pos_grp_id,pos_grp,pos_id,pos_name,pos_abb,pos_slot,pos_rank` | From 2025 on, rows are timestamped (`dt`) snapshots, not week-keyed. |
| `draft_picks` | `draft_picks.csv` | `season,round,pick,team,gsis_id,pfr_player_id,cfb_player_id,pfr_player_name,hof,position,category,side,college,age,to,allpro,probowls,seasons_started,w_av,car_av,dr_av,games,...` | 2026 CIN picks present (R2 #41 Cashius Howell, R3 #72 Tacario Davis, R4 #128 Connor Lew...). PFR-derived but republished CC-BY-4.0 by nflverse. |
| `stats_player` | `stats_player_week_2026.csv` | `player_id,player_name,player_display_name,position,position_group,headshot_url,season,week,season_type,game_id,team,opponent_team,completions,attempts,passing_yards,passing_tds,passing_interceptions,sacks_suffered,...,passing_epa,passing_cpoe,...,carries,rushing_yards,...,receptions,...` (long) | Burrow week 14 vs KC row present (20/31, 217 yds). |
| `stats_team` | `stats_team_week_YYYY.*` (446 assets) | team weekly aggregates | updated 2026-12-17T13:06Z |
| `pbp` | `play_by_play_2026.csv.gz` (14.5 MB gz, **372 columns**) | nflfastR schema incl. EPA/WP | Latest games = week 14 (e.g. `2026_14_KC_CIN`). `timestamp.txt` = `2026-12-17 12:04:00 EST`. |
| `players`, `players_components` | daily | master player table | 2026-12-17 |
| `nextgen_stats`, `pfr_advstats`, `snap_counts`, `ftn_charting`, `espn_data` (QBR), `contracts`, `officials`, `teams` (`teams_colors_logos.csv`), `combine`, `trades` | - | - | all updating in-season |

Note: `player_stats` (old release) was last updated 2025-05-07; it is superseded by `stats_player`.
Do not use it.

### 2.4 Update cadence (from https://status.nflverse.com and the nflreadr "data schedule" article)

Quoted from the nflreadr article: play-by-play is "update[d] after each game window during the
season"; raw JSON parsing is "usually available within about 15 minutes after a game ends";
stat corrections re-run "Wednesday-to-Thursday night"; schedules are "Updated whenever the
underlying games file changes, which happens every few minutes on game days"; rosters/depth
charts/injuries are "Updated by the same daily workflow"; injuries "only during the season".

Cron table from status.nflverse.com (cron times are UTC; months 9-12,1,2 = in-season):

| Job | Cron | Meaning |
|---|---|---|
| PBP + player/team stats | `0 5 * 9-12,1,2 *` + event triggers | daily 05:00 UTC, plus runs after TNF, early/late Sunday windows, SNF/MNF |
| Raw PBP release | `*/15 * * 9-12,1,2 *` | every 15 min (raw JSON release, not the parsed pbp) |
| Games (schedules/scores) | `*/15 0-1,8-23 * 9-12,1,2 *`, `0 2-7 * 9-12,1,2 *`, `0 7 * 3-8 *` | every 15 min 08:00-01:59 UTC in season, hourly overnight, daily 07:00 UTC off-season |
| Rosters / depth charts / officials / injuries | `0 2 * * *`, `0 12 * 9-12,1,2 *` | daily 02:00 UTC, plus 12:00 UTC in season "for injury reports the NFL API gets late" |
| Players | `0 3 * * *` | daily |
| Draft picks | `0 0 * 9-12,1 3`, `0 0 1-15 2 *`, `0 0 23-30 4 *`, `0 0 1-5 5 *` | Wednesdays in season; daily Feb 1-15 and Apr 23-May 5 (around the draft) |
| PFR snap counts/advstats, FTN | every 6 h | in season |
| NGS | `0 2 * 9-12,1,2 *` | nightly in season |
| ESPN QBR | `0 7,15 * 9-12,1,2 *` | twice daily |

The workflow YAML in `nflverse-pbp/.github/workflows/update_data.yaml` confirms the schedule is
driven from "guga31bb's crontab via workflow_dispatch" (not GitHub cron), with a lock so two
updates never overlap. **Conclusion: nflverse PBP is post-game only** (minutes-to-hours after a
window); live in-game play-by-play must come from ESPN.

Observed asset timestamps on 2026-12-17/18 (UTC): schedules 04:46 (12/18), pbp 17:04, rosters
17:03, injuries 17:01, depth_charts 17:01, stats_player 13:06, draft_picks 05:03 (12/16),
pfr_advstats 00:01 (12/18).

### 2.5 CORS: browser fetch feasibility (tested with `Origin: https://example.com`)

| URL pattern | Result |
|---|---|
| `https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv` | `200`, **`Access-Control-Allow-Origin: *`**, `Cache-Control: max-age=300`; browser-fetchable |
| `https://github.com/nflverse/nfldata/raw/master/data/games.csv` | `302` with **empty** ACAO on the redirect hop; do not use this form from a browser, use raw.githubusercontent.com directly |
| `https://github.com/nflverse/nflverse-data/releases/download/<tag>/<file>` | `302` to `https://release-assets.githubusercontent.com/...?jwt=...` and the final `200` has **no `Access-Control-Allow-Origin` header**; **not fetchable from a browser** |

Implication: everything except `games.csv` needs a server-side step. Zero-cost option that fits
the constraints: a **GitHub Actions workflow (free for public repos) on a cron** that downloads
the needed nflverse assets, filters to CIN (and trims the 372-column pbp to what the UI needs),
and commits small JSON files into the PWA's static assets (served with CORS by GitHub Pages or
any static host). Alternative: a Cloudflare Worker free tier as a read-through cache. Raw sizes
are not client-friendly anyway (pbp 2026 = 14.5 MB gzipped; injuries 4,790 rows league-wide).

## 3. TheSportsDB

Tested with the documented free key `123` (`/api/v1/json/123/...`). NFL `idLeague=4391`;
**Cincinnati Bengals `idTeam=134923`** (134922 is Baltimore). Samples: `samples/thesportsdb-*.json`.

| Endpoint | Free-key result |
|---|---|
| `searchteams.php?t=Cincinnati Bengals` | works; 64 fields incl. `strStadium: Paycor Stadium` |
| `eventsnext.php?id=134923` | **1 event** only (CAR vs CIN 2026-12-20, `strTimestamp 2026-12-20T18:00:00` UTC, `strTimeLocal 13:00:00`, `strVenue Bank of America Stadium`, `strStatus NS`) |
| `eventslast.php?id=134923` | **1 result** (CIN 30 KC 20, `strStatus FT`) |
| `eventsseason.php?id=4391&s=2026` | **only 15 events**, all August preseason (free limit "Schedule Season: 15"); useless for a season view |
| `eventsround.php?id=4391&r=15&s=2026` | **all 16 week-15 games** (50 fields each); usable per-week schedule fallback |
| `lookuptable.php?l=4391&s=2026` | **empty response** (docs: league tables "Limited to featured soccer leagues ONLY"); no NFL standings |
| `eventstv.php?d=2026-12-20&s=American Football` | 1 listing (TVNZ+, New Zealand); not useful for US broadcasts |
| `lookupevent.php?id=...` | 51 fields: **no `strTVStation`/broadcast field exists on events**; venue is `strVenue/strCity/strCountry`; status in `strStatus` (`NS`/`FT`); `strPostponed`; quarter scores only as HTML in `strResult` |
| v1 `livescore.php?l=4391` | HTTP 200 but empty payload on the free key |
| v2 `/api/v2/json/livescore/4391` with `X-API-KEY: 123` | HTTP 400 `{"Message":"Invalid Premium API key: Signup here: https://www.thesportsdb.com/pricing"}` |

CORS: v1 and v2 send `Access-Control-Allow-Origin: *`. The live endpoint carries
`Cache-Control: public, max-age=10`.

Rate limits (documentation page): "Free: 30. Premium: 100. Business: 120" requests per minute;
breaching returns "429" and you must "wait another minute until requests will work again".

Pricing page (verbatim): "Free Sports API $0/mo ... Most queries limited 30 requests per minute";
"Single Developer $9/mo 2 min livescore (Soccer, NFL, NBA, MLB, NHL) ... 100 requests per
minute"; "Small Business $20/mo ... 120 requests per minute Private API Key". Payment via
Patreon or PayPal.

Terms of use (page says "Last updated: 14/12/2026"), verbatim:
> "Free API Usage: You may use the free API to look up data and artwork while developing and
> testing your projects. Publishing an app that uses the API on an app store requires a Premium
> or Business subscription."
> "Commercial use for Premium and Business subscribers: All Premium and Business subscribers ...
> may use TheSportsDB API and its data for any personal or commercial purpose, except reselling
> the API itself."
> "Attribution to TheSportsDB is welcome but never required for using our API or data."
> "Local caching: You may import data from our official API endpoints and store it locally ..."
> "Please do not scrape our website."
> Artwork: "Artwork marked unknown must not be used in app store submissions or publicly,
> including published apps, websites ..."

Blunt assessment: the free key is explicitly scoped to "developing and testing". A web PWA is
not literally "on an app store", but the intent of the terms is that a *published* app pays $9/mo,
and the free limits (1 next/last event, 15-event season cap, no standings, no livescore) make it
weak anyway. **Treat as an emergency per-week schedule fallback at most; do not build on it.**

## 4. balldontlie NFL API

From https://nfl.balldontlie.io/ (docs fetched): base URL `https://api.balldontlie.io/nfl/v1`.
Tiers: Free (5 req/min), ALL-STAR $9.99/mo (60 rpm), GOAT $39.99/mo (600 rpm), ALL-ACCESS
$299.99/mo; "ALL-STAR and GOAT are priced per league". Endpoint gating (from the docs table):
Free = Teams, Players, Games; ALL-STAR adds Player Injuries, Active Players, Team Standings, Snap
Counts, Stats, Season Stats, Team Stats, Team Season Stats; GOAT adds Advanced stats, Plays,
Betting Odds, Player Props, DFS, Fantasy, Player Designations, Team Roster.
Key: "You can obtain an API key by creating a free account at" app.balldontlie.io; for the 7-day
trial "A payment method is required at signup; there is no charge until the trial ends"
(a trial that converts, which our rules exclude). No terms-of-use text was found in the docs.
We did not create an account. **Verdict: no.** The free tier only duplicates what nflverse gives
us for free without a key, at 5 rpm.

## 5. API-Sports "API-American-Football"

Host `v1.american-football.api-sports.io`. Their pricing/terms/docs pages returned HTTP 403 to
WebFetch and to a plain-UA curl ("Just a moment... Enable JavaScript and cookies"), so the terms
could not be quoted and are *unverified*. From API-Sports' own API-NFL guide as surfaced in
search: "The free tier gives you 100 requests per day and access to every endpoint and
competition" and "no credit card required". 100 req/day is below what a game-day live view needs
(polling every 30 s for a 3.5-hour game is about 420 calls). No signup was attempted.
**Verdict: no.**

## 6. RapidAPI: Tank01 NFL and friends

Parsed the plan JSON embedded in
`rapidapi.com/tank01/api/tank01-nfl-live-in-game-real-time-statistics-nfl/pricing`
(`samples/tank01-rapidapi-pricing-extract.txt`):

| Plan | Price | Quota | Limit type | Overage |
|---|---|---|---|---|
| BASIC | $0/mo | **1,000 requests / MONTH** | **hard** | $0 (blocked at cap) |
| PRO | $10/mo | 1,000 / day | soft | $0.01 per request |
| ULTRA | $25/mo | 15,000 / day | soft | $0.01 |
| MEGA | $100/mo | 500,000 / day | soft | $0.01 |

RapidAPI docs describe Basic as "Free with a Hard Limit in place" (callers "will be blocked from
making more calls once the limit is reached"). So the free tier is safe from surprise billing but
useless for us (about 33 calls/day). RapidAPI also requires an account; some "freemium" APIs there
require a card even on free plans. Other RapidAPI NFL listings (API-Sports mirror: 100/day) are no
better. **Verdict: no.**

## 7. MySportsFeeds

`/feed-pricing/` (fetched): "We're aiming to make detailed sports data available to everyone,
whether for COMMERCIAL or PERSONAL use ... All listed prices are also in Canadian dollars";
"Personal Use ... You may Qualify! (Contact us to start your free trial)"; "NFL starting at $39
per month for CORE feeds and Non-Live access" (commercial); "PERSONAL Pricing ... NFL starting at
$5 per month". There is **no free tier** anymore, only a trial on request. **Verdict: no.**

## 8. NFL.com, api.nfl.com, ICS calendars

* NFL Terms of Service (fetched `nfl.com/legal/terms`): section 1.3 prohibits "Systematic
  retrieval of data or other content from the Services, whether to create or compile, directly or
  indirectly" and states "Any other use, including for any commercial purposes, is strictly
  prohibited without our express prior written consent." Section 11(f): you agree not to "use any
  engine, software, tool, agent or other device or mechanism (including, browsers, spiders, robots,
  avatars or intelligent agents) to navigate or search the Services to harvest or otherwise collect
  information". The page "does not mention APIs or developer programs". `api.nfl.com` requires
  undocumented OAuth client credentials. **There is no permitted public NFL API. Do not use it.**
* Section 6 "Modular Content": content "capable of being incorporated, including as a module or
  via an RSS feed or similar technology ... We provide Modular Content, if at all, on a voluntary
  basis." This is the hook that makes the team RSS feed (section 9) the sanctioned way to show
  headlines.
* ICS: `nfl.com/schedules` has no `.ics`/`webcal` links. `bengals.com/schedule` has an
  "Add to Calendar" button pointing at `/schedule/add-to-calendar`, which is an HTML page with a
  JavaScript calendar-sync widget (`data-mobile-id`/`data-desktop-id`, `addToCalendar/ag/s?text=`,
  a third-party sync service), **not a public `.ics` URL**. Third-party ICS feeds exist
  (calendarlabs, smartcalendars, sportsbrackets) but are unofficial with unknown licensing.
  **Recommendation: generate our own `.ics` from the nflverse schedule** (we already have
  kickoff, opponent, stadium, ESPN id); add TV network from ESPN when known.

## 9. News headlines

Tested each feed with curl and an `Origin` header to check CORS (`samples/rss-*.xml`).

| Feed | Status | CORS | Terms | Verdict |
|---|---|---|---|---|
| `https://www.bengals.com/rss/news` | 200, `application/rss+xml`, **100 items**, each with `title`, `description`, `link`, `pubDate`, `guid`, `media:content`/`enclosure` image | **`access-control-allow-origin: *`** (direct browser fetch works) | NFL ToS section 6 Modular Content via RSS; show title + short description + link + "via Bengals.com"; do not republish article bodies | **PRIMARY** |
| `https://www.bengals.com/rss/audio` | 200 RSS (podcasts) | `*` | same | nice-to-have |
| `https://www.bengals.com/rss/`, `/rss/video`, `/rss/photos` | 404 | - | - | not available |
| Google News RSS `news.google.com/rss/search?q=Cincinnati+Bengals` | 200, 128 KB | none | `<copyright>`: "This XML feed is made available solely for the purpose of rendering Google News results within a personal feed reader for personal, non-commercial use. Any other use of the feed is expressly prohibited." (the 2006 Google News ToU additionally bans taking results "and reformat and display them") | **NOT PERMITTED** |
| Bing News RSS `bing.com/news/search?q=...&format=rss` | 200 | none | `<copyright>`: "These XML results may not be used, reproduced or transmitted in any manner or for any purpose other than rendering Bing results within an RSS aggregator for your personal, non-commercial use. Any other use of these results requires express written permission from Microsoft Corporation." | **NOT PERMITTED** |
| Yahoo `sports.yahoo.com/nfl/rss.xml` | 200, 286 KB league-wide | none | only "Copyright (c) 2026 Yahoo! Inc. All rights reserved." | avoid; `/nfl/teams/cin/rss.xml` = 404 |
| Cincinnati Enquirer (`cincinnati.com/.../rss/`, `rssfeeds.cincinnati.com/...`) | **402 "Access Restricted"** | - | - | blocked |
| Reddit `r/bengals/.rss`, `hot.json` | 404 feed-not-found / **403** / **429** even with a descriptive UA (`x-ratelimit-remaining: 0.0`) | none | Data API Terms (effective 2023-06-19, revised 2026-07-20): "You must use the Access Info we provided you (e.g., the OAuth token) ... and you will not misrepresent or mask either the user agent or OAuth identity"; "If you are interested in using the Data APIs for commercial purposes ... you will need to enter into a separate agreement with Reddit." | Only via a registered OAuth app, server-side; defer |
| ESPN news endpoint | - | - | - | see the other agent's report |

Because only Bengals.com sends CORS headers, any other feed would need the same GitHub-Actions /
Worker fetch layer as nflverse, but the two big aggregators are off-limits regardless of CORS.

## 10. NFL Draft and offseason data

* **nflverse `draft_picks`** (CC-BY-4.0): full history incl. 2026; updated Wednesdays in season and
  daily around the draft (Apr 23-May 5). Good for "Bengals draft class" views and pick history.
  Live draft-night ticking must come from ESPN (other agent).
* **Pro-Football-Reference**: Sports Reference data-use page (fetched): "Please do not attempt to
  aggressively spider data from our web sites"; "This means that you should not create websites or
  tools based on data you scrape from Sports Reference"; site terms clause 5 forbids using "any
  automated means to access or use the Site" without permission. **Do not scrape PFR.** (nflverse's
  PFR-derived releases are their republication under CC-BY-4.0; use those.)
* **Wikipedia**: the REST summary endpoint works with `access-control-allow-origin: *`
  (`samples/wikipedia-summary-2026-bengals.json`, `wikipedia-2027-draft.json`: "scheduled to be held
  on the National Mall in Washington, D.C. from April 29 to May 1, 2027"). Text is CC BY-SA 4.0
  (ToU 7.1; attribution per 7.7 by linking the article; 7.8 share-alike for modified text).
  Etiquette: "API requests to Wikimedia wikis must include a meaningful User-Agent header"
  (browsers: use `Api-User-Agent`). Fine for a linked blurb, but share-alike makes it a poor
  fit for mixing into our own data model.
* **Official key dates**: no machine-readable feed exists. The NFL publishes an article each year
  ("2026-27 National Football League Important Dates", nfl.com/news/...) and operations.nfl.com has
  a calendar page. **Recommendation: maintain `data/key-dates.json` by hand once a year** (about 15
  entries), citing the NFL article. Verified 2027 entries from that article: franchise/transition
  tag window Feb 17-Mar 3 (4 p.m. ET deadline); Scouting Combine Mar 1-8 (Indianapolis);
  negotiation period noon Mar 9 to 3:59 p.m. ET Mar 11; **2027 League Year + free agency 4 p.m.
  ET Mar 11**; Annual Meeting Mar 21-24; offseason workouts Apr 5 (new HC) / Apr 19 (returning HC,
  i.e. Zac Taylor); RFA offer-sheet deadline Apr 23; **NFL Draft Apr 29-May 1, 2027 (Washington,
  D.C.)**; rookie programs May 17; Spring Meeting May 25-26. Super Bowl LXI Feb 14, 2027 (SoFi).
  The schedule release date is never pre-announced (historically mid-May); store it as `null` with
  a "TBA (usually mid-May)" label and fill it in when announced.

## 11. Weather (game day)

* **Open-Meteo**: tested
  `https://api.open-meteo.com/v1/forecast?latitude=39.0955&longitude=-84.5161&hourly=temperature_2m,precipitation_probability,wind_speed_10m,weather_code&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America/New_York&forecast_days=7`
  gives 200, no key, `access-control-allow-origin: *`, and exposes `x-ratelimit-*` headers
  (`samples/openmeteo-paycor.json`). Terms (verbatim): "You may only use the free API services
  for non-commercial purposes"; "Less than 10'000 API calls per day, 5'000 per hour and 600 per
  minute"; "Websites or apps that have subscriptions or display advertisements" are commercial;
  "The data obtained through the API is provided under the terms of the CC-BY 4.0 licence", so
  show "Weather data by Open-Meteo.com". Our app (no ads, no subscriptions) qualifies.
  Forecast horizon up to 16 days; for a game next Sunday the hourly series around kickoff is ideal.
* **NWS api.weather.gov**: tested `/points/39.0955,-84.5161` which maps to grid `ILN/35,38`, then
  `/gridpoints/ILN/35,38/forecast` (period "Tonight 30 F ... 6 mph") (`samples/nws-*.json`).
  `access-control-allow-origin: *`; **403 without a User-Agent** (browsers always send one, so a
  client-side call works, though NWS asks for an identifying UA, which only a server-side caller
  can set; acceptable as a backup). Terms (verbatim): "All of the information presented via the
  API is intended to be open data, free to use for any purpose"; "A User Agent is required to
  identify your application"; "The rate limit is not public information". US-only coverage (fine:
  Paycor plus US away venues; the Madrid game would have needed Open-Meteo).

## 12. Recommended primary / backup per feature

| Feature | Primary | Backup | Notes |
|---|---|---|---|
| Season schedule (dates, kickoff, opponent, stadium, bye, playoff rounds) | nflverse `games.csv` via raw.githubusercontent.com (browser-direct, CORS ok) | ESPN team schedule (other agent); TheSportsDB `eventsround` per week (last resort) | Preseason + TV network only from ESPN. Join on the `espn` id column. |
| Final scores / results | nflverse `games.csv` (15-min cadence on game days) | ESPN scoreboard | |
| Live score / clock / live PBP / win probability | **ESPN only** | none free (TheSportsDB live = $9/mo; Tank01/API-Sports quotas too small) | nflverse pbp arrives after the game window. |
| Standings / playoff picture | ESPN standings | compute W-L-T + division record from nflverse `games.csv` (tie-breakers beyond the basic ones are complex) | TheSportsDB has no NFL table. |
| Player / team stats (weekly, season, EPA) | nflverse `stats_player_week_2026`, `stats_team_week_2026` (CC-BY) | ESPN athlete/team stats | Needs the fetch layer (no CORS on release assets); pre-filter to CIN. |
| Roster / depth chart | nflverse `rosters` (week snapshot) + `depth_charts` | ESPN roster/depth chart | nflverse rows carry `espn_id` + headshot URL. |
| Injuries | nflverse `injuries_2026` (official report + practice status, 02:00/12:00 UTC) | ESPN injuries | |
| Draft (history, current class) | nflverse `draft_picks` | ESPN draft (live picks) | |
| Offseason key dates | curated `key-dates.json` (from the NFL "Important Dates" article) | Wikipedia summary (CC BY-SA, attribution) | No feed exists. |
| News | Bengals.com `/rss/news` (CORS ok, headline+link) | ESPN news endpoint | Google/Bing RSS prohibited; Enquirer blocked; Reddit needs OAuth. |
| Calendar export | self-generated `.ics` from the nflverse schedule | - | No official ICS feed. |
| Weather | Open-Meteo (no key, CORS, CC BY 4.0) | NWS api.weather.gov | Attribution line required for Open-Meteo. |

Attribution block for the app's About page (minimum): "Schedule, stats, rosters, injuries and
draft data: nflverse (nflverse-data, CC BY 4.0) and Lee Sharpe/nfldata. Weather: Open-Meteo.com
(CC BY 4.0) / National Weather Service. News headlines link to Bengals.com. This app is not
affiliated with the Cincinnati Bengals or the NFL."

## 13. Things that failed or surprised

1. GitHub **release assets have no CORS header** on the final `release-assets.githubusercontent.com`
   hop, while `raw.githubusercontent.com` does. So only `games.csv` is browser-direct; everything
   else needs a tiny fetch/cache layer.
2. nflverse `games.csv` has **no TV network** and **no preseason** rows; byes are implicit.
3. The TheSportsDB free key caps `eventsseason` at 15 rows, returns an empty NFL standings table,
   has no broadcast field on events, and its terms now say the free key is for "developing and
   testing".
4. Google News and Bing News RSS feeds both embed a copyright clause restricting use to a
   "personal feed reader" / "RSS aggregator for your personal, non-commercial use". They are off
   the table despite being trivial to fetch.
5. Bengals.com's own RSS (`/rss/news`) exists, is rich (100 items with images), and even sends
   `access-control-allow-origin: *`.
6. The Enquirer returns HTTP 402 to feed fetches; Reddit returns 403/429 to anything without OAuth.
7. Tank01's "free" tier is 1,000 requests per **month** (hard-capped, no overage), not per day.
8. API-Sports' and api-football's pricing/terms pages are Cloudflare-gated to non-browser clients,
   so their terms remain unverified; their 100/day free quota rules them out anyway.
9. NWS silently 403s without a User-Agent; Open-Meteo only adds CORS headers when an `Origin`
   header is present (normal for browsers).
