# Feature ideas: what to add next (research, 2026-12-19)

Scope: features to add to Who Dey Tracker as it is now. The direction stays the same: free, no accounts, no logos, lines shown as information only, no made-up data. This builds on [FEATURES.md](../FEATURES.md), [DATA-SOURCES.md](../DATA-SOURCES.md), [KNOWN-LIMITATIONS.md](../KNOWN-LIMITATIONS.md), [espn-api.md](espn-api.md), [alternative-data-sources.md](alternative-data-sources.md) and [existing-apps-and-fan-needs.md](existing-apps-and-fan-needs.md). It does not repeat their findings. It only adds what is new or newly verified.

New raw samples from 2026-12-19 are in `samples/`:
`espn-siteweb-transactions-2026-12-19.json`, `espn-siteweb-depthchart-2026-12-19.json`, `espn-siteweb-standings-afc-2026-12-19.json`, `espn-siteweb-scoreboard-2026-12-19.json`, `espn-siteweb-summary-401873119.json`, `espn-core-powerindex.json` (+ `-page2`), `espn-core-predictor-401873129.json`, `espn-core-event-powerindex-401873129.json`, `espn-core-draft-2027.json`, `espn-core-draft-2027-rounds.json`, `espn-core-team-stats-2026-12-19.json`, `espn-core-attendance.json`, `espn-core-venue-3874.json`, `nflverse-games-CIN-vs-PIT-recent.csv`, `openmeteo-charlotte-kickoff-2026-12-20.json`, `openmeteo-archive-paycor-2026-12-13.json`, `itunes-search-bengals-podcasts.json`, `rss-bengals-booth-podcast.xml`.

---

## 0. New findings worth knowing first

1. **ESPN FPI already gives playoff odds.** `sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/powerindex` returns 32 teams across 2 pages. Each has `predictives` and `efficiencies`, updated after each run (`lastUpdated: 2026-12-18T16:06Z`). The Bengals row (team 4) reads: `probmakeplayoffs=99%`, `probwindiv=74.9%`, `probmakedivplayoffs=63.7%`, `probmakeconfchamp=28.2%`, `probmaketitlegame=12%`, `probwintitle=4.5%`, `projectedw=11.9`, `projectedl=5.1`, `fpirank=7th`, `sosremainingrank=30th`. A "Playoff odds" card needs no simulation of our own. Credit it as "ESPN FPI".
2. **Pre-game win probability per game.** `.../events/{id}/competitions/{id}/predictor` returns `gameProjection` (for example CAR 37.7%, so CIN 62.3%) and `matchupQuality`. This fills the "No chart / only while live" gap before kickoff.
3. **`summary.winprobability[]` holds the full per-play series.** It had 189 points for 401873119, each `{homeWinPercentage, tiePercentage, playId}`, and it can be joined to plays. A final-game win probability chart is possible from data we already fetch. Plays also carry `isTurnover` and `statYardage` (23 plays of 20+ yards in that game), so the play-by-play filters need no new source.
4. **nflverse `games.csv` has all 467 Bengals games since 1999, plus lines, weather and officials.** Its columns include `spread_line`, `total_line`, `away_moneyline`, `home_moneyline`, `roof`, `surface`, `temp`, `wind`, `referee`, `away_qb_name`, `home_qb_name`, `away_coach` and `home_coach`. Example: CIN vs PIT since 1999 is 58 games, and the Bengals won 17. This one CC-BY file covers head-to-head history, historical closing lines (ATS before ESPN's coverage) and "last time these teams met".
5. **The ESPN rate limit bites fast.** On 2026-12-19, about 8 back-to-back calls from one machine to `site.api.espn.com` drew Akamai `403 Access Denied` HTML, even with a plain `Mozilla/5.0` UA. The same paths on **`site.web.api.espn.com`** returned 200 during the block, and both hosts returned 200 again within minutes. Two recommendations, separate from any new feature:
   - Add `site.web.api.espn.com` as a fallback host in `worker/upstream/http.ts`.
   - Space out first-load fan-out, for example the per-game `/api/odds` calls.

   This matters before the first live Sunday (2026-12-20).
6. **Venue lookups are free.** `core/venues/{id}` returns name, city, state, ZIP, `grass` and `indoor` (Paycor: `grass:false, indoor:false`). Weather needs coordinates, which ESPN does not give. Keep a curated table of about 30 stadiums with latitude, longitude and roof type. These are facts, so there is no licensing issue.

---

## 1. What single-team fans want (new evidence only; see existing-apps-and-fan-needs.md for the rest)

Searches of app-store listings, review aggregators, fan forums and playoff-tool directories (December 2026) back up the earlier research and add these points:

- **Playoff math is the top late-season need.** Fans use separate tools for it: NFLplayoffscenarios.com was recommended on a Bengals message board because "it tracks the different tiebreakers", alongside PFN's Playoff Predictor, Playoff Path Football (iOS), Playoff Computer and Playoff Machine (iOS). Action Network and AtoZ Sports run team pages with "% to make playoffs". Every December, NFL.com, Fox, SI and USA Today publish weekly "clinching scenarios" articles. A single-team app that puts "odds + what has to happen this week" on one card fills a real gap.
- **Notification control.** The most-cited complaint about the official app is forced push opt-in with full-screen prompts (justuseapp summary of 2,117 reviews). Reviewers praise the quarter-by-quarter score push. Of 365Scores, one user says that "no matter how I configure them" alerts arrive for teams they do not follow. Fans want few alerts, chosen by them.
- **Depth chart and roster** show up in fan-made apps and in feature lists of other teams' apps (Jets). App reviewers ask for depth charts where they are missing.
- **Radio while away from a TV.** Bengals.com/audio lists 31 affiliates in OH, KY and WV, plus Westwood One and SiriusXM. NFL rules bar teams from streaming game radio outside their home territory (Browns.com notes this). Fans out of market rely on SiriusXM or NFL+. An app can only point to these options, not provide them.
- **Podcasts.** At least 15 active Bengals podcasts publish in December 2026 (iTunes Search API), including the official Bengals Booth Podcast (Omny RSS, 593 episodes, CORS `*`), The Growler (The Athletic), Locked On Bengals and Cincinnati Bengals Talk.

Grouped by when fans use them:

| Game day | During the week | Offseason |
| --- | --- | --- |
| Kickoff weather and roof; pre-game win %; checklist (time, channel, radio, SiriusXM); score/kickoff push; red-zone/score alerts; out-of-town scores that matter; win-probability chart and big-play/turnover filters after the game; share a final score card | Playoff odds and clinching paths; injuries by day (DNP/LP/FP); depth chart; transactions; team stat ranks; head-to-head history and last meeting; podcasts; webcal that updates itself | Draft order and the Bengals' picks; draft class; transactions and signings; countdowns to the tag window, free agency, draft and schedule release; season-by-season history; roster |

---

## 2. Candidate features: data verification

Effort: S = under a day, M = 1 to 3 days, L = a week or more. Value: 1 to 5 for a Bengals fan. Risk: licensing, ToS or engineering. Accounts: none of these need one.

| # | Feature | Source / exact endpoint | Sample field (observed) | Cadence | Licensing / risk |
| --- | --- | --- | --- | --- | --- |
| 1 | **Playoff odds card** | `core .../seasons/{yr}/powerindex` (2 pages, filter team 4) | `probmakeplayoffs 99%`, `probwindiv 74.9%`, `projectedw 11.9` | After each FPI run (daily in season) | Same ESPN gray area as today. Credit "ESPN FPI". Low. |
| 2 | **Clinching scenarios ("Bengals clinch the division if…")** | Our own compute: remaining schedule from ESPN schedule/scoreboard plus current standings; tiebreakers per NFL rules (nflseedR, MIT, is the reference) | `clincher` on standings entries (`e` = eliminated for MIA/TEN/LAC today; `x`/`y`/`z`/`*` once clinched) | After each game | Our own computation, so no licence issue. Risk: correctness of deep tiebreakers (strength of victory, common games). Limit to "this week's outcomes" (2 to 3 games) and label it. |
| 3 | **Kickoff weather** | Open-Meteo forecast `api.open-meteo.com/v1/forecast?latitude=..&longitude=..&hourly=temperature_2m,apparent_temperature,precipitation_probability,wind_speed_10m,wind_gusts_10m,weather_code` | CAR 2026-12-20 13:00: 51 °F, feels 43, 0 % precip, wind 9 mph, gust 18 | Hourly, 16-day horizon | CC BY 4.0, non-commercial free tier (the app qualifies with no ads served; recheck if sponsor slots ever serve real ads). Indoor/retractable from the curated stadium table. |
| 4 | **Past-game weather** | ESPN `summary.gameInfo.weather` was not present in the final sample; nflverse `games.csv` `temp`, `wind`, `roof`; Open-Meteo archive `archive-api.open-meteo.com/v1/archive` | Paycor 2026-12-13 hourly | Archive: about 5-day lag | Low |
| 5 | **Pre-game win probability** | `core .../events/{id}/competitions/{id}/predictor` | `gameProjection 37.7` (home) | Per BPI run | ESPN gray area. Low. |
| 6 | **Win-probability chart (finals and live)** | `summary.winprobability[]` (already fetched) | 189 points `{homeWinPercentage, playId}` | Per play | None new. Original SVG chart. |
| 7 | **Play filters: scoring, big plays (20+ yd), turnovers, Bengals only** | `summary.drives.previous[].plays[]` (already fetched) | `isTurnover`, `statYardage`, `scoringPlay` | Per play | None new |
| 8 | **Out-of-town scoreboard ("games that matter")** | ESPN `scoreboard` (league week) | Week 15: BAL@PIT, JAX@HOU, NE@KC, DEN@LV, CLE@NYG are AFC games with seeding impact | 15 s live / 10 min otherwise | Same ESPN gray area. Use abbreviations only, no logos. |
| 9 | **Head-to-head and last meeting** | nflverse `games.csv` (CC BY 4.0) | `2026_10_PIT_CIN` 18-38; all-time since 1999 vs PIT 17-41 | Every 15 min on game days | Attribution "nflverse". Only 1999 onwards; say so. |
| 10 | **Historical closing lines / ATS for older seasons** | `games.csv` `spread_line`, `total_line` | `2026_03_CIN_PIT` `spread_line -3.5`, `total_line 42.5` | Same | nflverse sources these from public closing lines. Low. Note that the sign convention differs from ESPN (positive = home favoured). |
| 11 | **Depth chart** | `site.web.api.espn.com/.../teams/cin/depthcharts` (also site.api); nflverse `depth_charts_2026.csv` (dated snapshots) | 3 formations: `Base 4-3 D`, `Special Teams`, `3WR 1TE`; `positions.qb.athletes[].rank` | ESPN timestamp 2026-12-19; nflverse daily | ESPN gray area or CC-BY nflverse. Names, positions and ranks only. Never `headshot`. |
| 12 | **Roster** | ESPN `teams/cin/roster` (73 incl. practice squad and IR); nflverse `roster_2026.csv` | `jersey, position, displayHeight, age, experience.years, college, status.name` | Daily | Drop `headshot`, drop `contract`. Low. |
| 13 | **Player pages (season and game stats)** | ESPN `core .../seasons/{yr}/types/2/athletes/{id}/statistics`; nflverse `stats_player_week_2026.csv` | Burrow `passingYards 3759, rank 1` | ESPN live-ish; nflverse after each window | No headshots (use jersey number on an original tile). Low. |
| 14 | **Team stat ranks vs league** | `core .../seasons/{yr}/types/2/teams/4/statistics` | Each stat has `value, displayValue, rank, perGameValue` (11 categories) | After games | Low |
| 15 | **Transactions feed** | `site.web.api.espn.com/.../transactions?team=4` | 49 this season; "Designated LB Oren Burks to return from injured reserve." 2026-12-16 | Daily-ish | Plain facts in ESPN's wording. Short factual lines are low risk. Low. |
| 16 | **Injuries over the week (practice participation)** | nflverse `injuries_2026.csv` | `practice_status` DNP / Limited / Full, `report_status`, week | 02:00 and 12:00 UTC | CC BY 4.0. Official NFL report semantics. Low. |
| 17 | **Draft: order, picks, class** | ESPN `core .../seasons/2027/draft` (status `SCHEDULED`, rounds empty until order set); nflverse `draft_picks.csv` for history. Projected order before the season ends: compute from standings (nflseedR rules) | `status.type.name "SCHEDULED"`; 2027 `rounds.count 0` | ESPN fills rounds about January | Low. A projected pick must be labelled "projected if the season ended today". |
| 18 | **Podcasts** | Podcast RSS. Official: Bengals Booth (Omny, `access-control-allow-origin: *`, `max-age=60`). Others from the iTunes Search API `itunes.apple.com/search?term=bengals&media=podcast` | `<enclosure url=… type="audio/mpeg">` | Per episode | Link-out (or native `<audio>` of the publisher's enclosure URL, which the feed intends). No artwork rehosting; the official feed art carries club marks, so skip images. Low. |
| 19 | **Radio guide** | Curated: 31 affiliates from bengals.com/audio, SiriusXM channel (from the weekly club "how to watch" post), NFL+ for out-of-market | n/a | Yearly, plus SiriusXM channel weekly | Link to stations and official pages only. Never restream. NFL rules bar out-of-territory streaming, so say "in-market only" for station streams. Low. |
| 20 | **Webcal subscription** | Our own `/api/season.ics` from the Cloud Function | n/a | Calendar clients poll (Google 8 to 24 h) | None. CDN-cache it; about 1 request per subscriber per few hours. |
| 21 | **Web Push (kickoff reminder, score, final)** | Firebase: `web-push` npm (VAPID) in the existing Cloud Function, or FCM (free). Subscriptions in Firestore (no login, keyed by endpoint hash). Sender: Cloud Scheduler job every minute during game windows | n/a | Event-driven | Cost: FCM free; Cloud Scheduler 3 jobs per billing account free, then $0.10/job/month; Firestore and Functions within no-cost quotas at fan scale. iOS needs Home Screen install (16.4+). Privacy policy line required. Medium engineering. |
| 22 | **Share card (final score image)** | Client canvas → PNG → Web Share API (`navigator.share({files})`) or download | n/a | n/a | Original graphic: abbreviations, score, record, team colours as plain fills. No logos and no "WHO DEY" mark as a logo (registered TM). Low. |
| 23 | **Countdowns to key dates** | Existing `key-dates.json` | 2027 tag window Feb 17, FA Mar 11 4 p.m. ET, Draft Apr 29 | Manual | Already partly done (timeline). Adding live countdown chips is S. |
| 24 | **Game-day checklist** | Composed from existing data: kickoff in your time zone, network/channel (WatchCard), radio, SiriusXM, weather, gates T-90 (home games) | n/a | n/a | None |
| 25 | **Season history (record by year, playoff results)** | nflverse `games.csv` from 1999; earlier years would need PFR (forbidden) or Wikipedia (CC BY-SA) | 467 CIN games 1999 onwards | n/a | Keep to 1999 onwards from nflverse. |
| 26 | **Cap space / contracts** | nflverse `contracts` release = OverTheCap data (`historical_contracts.parquet`, "OverTheCap contract data") | n/a | Daily | OTC has no published open licence (its terms page 404'd; nflverse redistributes without a stated CC licence for this release). Spotrac is commercial. **Risky.** Link out only. |
| 27 | **Next Gen Stats** | nflverse `nextgen_stats` | n/a | Nightly | Data is NFL-owned NGS. The NFL Terms ban systematic retrieval. **Do not build.** |

---

## 3. Ranked list

Score = value weighted against effort and risk. Every item works without accounts.

| Rank | Feature | Effort | Value | Risk | Phase |
| --- | --- | --- | --- | --- | --- |
| 1 | Playoff odds card (ESPN FPI) + "games that matter this week" out-of-town scoreboard | S–M | 5 | Low | Week / game day (Nov–Jan) |
| 2 | Kickoff weather (Open-Meteo + curated stadium/roof table) | S | 4 | Low | Game day |
| 3 | Win-probability chart + pre-game win % (predictor) | M | 4 | Low | Game day |
| 4 | Play filters: scoring / big plays / turnovers / Bengals only | S | 4 | Low | Game day |
| 5 | Webcal season subscription (`/api/season.ics`) | S | 4 | Low | Year-round |
| 6 | Web Push: kickoff reminder, Bengals score, final (opt-in, presets) | L | 5 | Medium (engineering, iOS install) | Game day |
| 7 | Head-to-head history + "last meeting" on game pages | S–M | 4 | Low | Week |
| 8 | Depth chart + roster (no headshots) | M | 4 | Low | Week / offseason |
| 9 | Clinching scenarios for this week (limited, labelled) | L | 5 | Medium (tiebreaker correctness) | Dec–Jan |
| 10 | Injury report by day (DNP / LP / FP, from nflverse) | S–M | 4 | Low | Week |
| 11 | Transactions feed + offseason countdown chips | S | 3 | Low | Week / offseason |
| 12 | Share card for finals (original graphic, Web Share) | M | 3 | Low | Game day |
| 13 | Team stat ranks vs league | S | 3 | Low | Week |
| 14 | Player pages (season stats, game logs) | M–L | 3 | Low | Week |
| 15 | Draft hub (projected order → live picks → class) | M | 4 in spring, 1 otherwise | Low | Offseason |
| 16 | Podcasts list (links, latest episode) | S | 2–3 | Low | Week / offseason |
| 17 | Game-day checklist (composed card) | S | 3 | Low | Game day |
| 18 | Radio guide upgrade (all 31 affiliates, SiriusXM per game, in-market note) | S | 2 | Low | Game day |
| 19 | Season history 1999 onwards + historical ATS from nflverse | M | 2 | Low | Offseason |

### Rationale

1. **Playoff odds + games that matter.** It is mid-December and the Bengals are the 4 seed, one game up. "What are our odds and who should I root for" is the question every fan has, and it currently means visiting three other sites. The FPI row is one cached call. "Games that matter" is a filter on the scoreboard we can already parse: AFC games with teams within two games of the Bengals or of the 7 seed.
2. **Kickoff weather.** It is already credited on the More page but not built (KNOWN-LIMITATIONS). One small call, and indoor stadiums need none. It fits the pre-game hero.
3. **Win-probability chart.** The data is already in the summary response. ESPN's per-play chart is "the benchmark" in the fan-needs research. Pre-game % fills the hero before kickoff.
4. **Play filters.** Pure UI on existing data. They make the long Plays tab usable on a phone.
5. **Webcal.** Fans who download the .ics miss flex changes, and the page already promises "coming later". It is about 60 lines in the Cloud Function.
6. **Web Push.** It has the highest retention value and is the opposite of the official app's forced opt-in. It is ranked 6 rather than higher only because of cost in effort: a subscription store, a sender schedule, iOS install friction and a privacy note. It needs no account; the subscription endpoint is the identity. Keep the presets few: "Kickoff in 1 h", "Bengals score", "Final".
7. **Head-to-head.** Covers the deferred "recent matchup history" pre-game item, and one CC-BY file serves all opponents.
8. **Depth chart + roster.** Both listed as deferred. Answers "who's starting with X out". Show names, numbers and positions with no photos.
9. **Clinching scenarios.** Very high value, but only worth shipping if correct. Keep the scope tight: enumerate this week's 2 to 4 relevant game outcomes (Bengals plus division rivals), apply tiebreakers through common games, and show "can't determine yet" beyond that depth rather than guessing. Port only what is needed from nflseedR's MIT logic, with tests against NFL.com's published weekly scenarios.
10. **Injuries by day.** Moves from status-only to the Wednesday–Friday practice grid fans actually follow. nflverse is CC-BY and official-report based.
11. **Transactions + countdowns.** Cheap, and they keep the app alive from January to August (offseason "roster changes" is deferred today).
12. **Share card.** Social reach for a free app. It must be an original graphic to stay clear of trademarks.

---

## 4. Do not build

| Idea | Why not |
| --- | --- |
| Next Gen Stats displays | NFL-owned data; NFL Terms ban systematic retrieval; nflverse redistribution does not change the owner's rights. |
| Cap space / contract tables | OverTheCap has no open licence and Spotrac is commercial. ESPN's roster `contract` field is undocumented and of unknown provenance. Link to OTC instead. |
| Player headshots, team logos, stadium photos (ESPN `venues` images), podcast cover art | Licensed images and club marks. Already a project rule. |
| Restreaming or embedding game radio | Rights belong to the club and iHeart; NFL rules bar out-of-territory streaming. Link to stations, SiriusXM and NFL+. |
| Live video or highlight embeds | No free licensed source; deep-link to official pages instead. |
| Sportsbook links, odds movement alerts, "best line" comparisons, prop bets | Betting calls to action, outside the "lines as information" rule. |
| Inactives at T-90 | Still no free source (NFL.com token-gated; ESPN does not list them reliably). Show "Inactives are announced 90 minutes before kickoff" with a link to the club's page. |
| Scraped Reddit or X feeds | The Reddit Data API needs OAuth and has commercial terms (`samples/reddit-data-api-terms.txt`); X has a paid API. |
| Pro-Football-Reference history before 1999 | PFR forbids tools built on its data. |
| Fan chat, comments, polls with results | Need accounts and moderation. That is the "accounts" phase decision, not now. |
| Our own season simulator ("% to make playoffs" from our model) | ESPN FPI already provides it; a second model invites conflicting numbers. |
| Exact local TV per ZIP from 506sports | All rights reserved (already decided). |

---

## 5. Notes for the later "accounts" discussion

Nothing above requires accounts. Web Push stores one anonymous subscription per device. The only features that would truly need an account are:

- cross-device sync of settings and saved preferences;
- social features (chat, pick'em with friends);
- per-user push preferences that follow a person rather than a device.

That is a useful test for whether accounts are worth it.

## Sources

- ESPN endpoints: samples listed at the top (fetched 2026-12-19).
- nflverse: `raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv`; contracts release `github.com/nflverse/nflverse-data/releases/tag/contracts` (body "OverTheCap contract data").
- nflseedR licence (MIT): https://cran.r-project.org/web/packages/nflseedR/index.html , https://github.com/nflverse/nflseedR
- Open-Meteo: forecast and archive APIs (see samples); terms already cited in alternative-data-sources.md section 11.
- Cloud Scheduler pricing (3 free jobs per billing account, $0.10/job/31 days): https://cloud.google.com/scheduler/pricing
- FCM no-cost: https://firebase.google.com/pricing
- Bengals radio affiliates: https://www.bengals.com/audio ; out-of-territory streaming rule: https://www.clevelandbrowns.com/news/browns-vs-bengals-live-radio-coverage-19481740
- Official app review themes: https://justuseapp.com/en/app/492570103/cincinnati-bengals/reviews
- Playoff tools fans use: https://www.thebengalsboard.com/printthread.php?tid=29348 , https://apps.apple.com/app/id6739893939 , https://atozsports.com/nfl-playoff-predictor/teams/bengals/ , https://www.actionnetwork.com/nfl/bengals-playoff-odds-nfl-postseason-picture-scenarios
- Weekly clinching scenarios (validation reference): https://www.nfl.com/news/playoff-clinching-scenarios-for-week-16-of-2025-nfl-season
- Multi-team app notification complaints: https://apps.apple.com/us/app/-/id571801488 , https://bettorsinsider.com/news/2024/03/05/best-sports-scores-apps-top-10-apps-ranked-for-2024
- Podcasts: `itunes.apple.com/search?term=bengals&media=podcast` (sample saved)
