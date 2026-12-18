# ESPN undocumented JSON endpoints — empirical evaluation

Tested 2026-12-17/18 (late 2026 regular season, NFL week 15 in progress; Thursday night SF @ LAC had just gone final; no game was live during testing). All numbers, field names and header values below come from real responses saved in `docs/research/samples/espn-*.json`. Nothing here is from memory; where something could not be observed (live-game `situation`), that is flagged explicitly.

Bengals: ESPN team id `4`, abbreviation `cin`/`CIN`, uid `s:20~l:28~t:4`, franchise venue id `3874` (Paycor Stadium), division group id `12` (AFC North), conference group id `8` (AFC).

---

## 1. Endpoint table

| # | Endpoint (all GET, no auth) | Purpose | Key params observed | Raw size / gzip | Cache-Control observed | Sample file |
|---|---|---|---|---|---|---|
| 1 | `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard` | League scoreboard for the *current* week (all games), status, score, records, situation, odds, broadcasts, leaders, headlines | `week=N`, `seasontype=1|2|3`, `dates=YYYY` (season year) or `dates=YYYYMMDD` (single day), `limit=N` | 288 KB / 24 KB | `max-age` 1–10 s (counts down; edge TTL ~10 s) | `espn-scoreboard*.json` |
| 2 | `.../nfl/teams/cin/schedule` | Bengals full-season schedule with results, TV, venue, `byeWeek` | `season=YYYY`, `seasontype=1|2|3` | 336 KB | not captured separately (site.api default) | `espn-schedule*.json` |
| 3 | `.../nfl/teams/cin` (or `/teams/4`) | Team info: record (with `playoffSeed`, `streak`, division record), `nextEvent`, colors, logos, venue | none | 21 KB / 2.8 KB | `max-age=141` (edge TTL ~2.5 min) | `espn-team.json` |
| 4 | `.../nfl/summary?event=<id>` | Game detail: boxscore, drives/plays, scoring plays, leaders, win probability, gameInfo (venue, weather, officials, attendance), injuries, pickcenter, standings | `event=<eventId>` | 595 KB (final), 142 KB (pregame) | `max-age=1` | `espn-summary-*.json` |
| 5 | `https://site.api.espn.com/apis/v2/sports/football/nfl/standings` | Standings by conference; `?group=8` = AFC (with 4 division children), `?group=12` = AFC North only, `?level=3` = conf → div tree | `group=<id>`, `level=3`, `season=YYYY`, `type=2` | 161 KB (league) / 35 KB (group=12) | `max-age=16` | `espn-standings*.json` |
| 6 | `.../nfl/news?team=4` | Team-filtered news (6 items default) | `team=4`, `limit=N` | 61 KB | `max-age=1` | `espn-news*.json` |
| 7a | `.../nfl/injuries` | League-wide injury report (32 teams) — **8.8 MB** | `team=4` filters to one team (274 KB) | 8.8 MB / 274 KB | site.api default | `espn-injuries*.json` |
| 7b | `.../nfl/teams/cin/roster` | 73-man roster incl. practice squad, IR, coach, contracts | none | 338 KB | site.api default | `espn-roster.json` |
| 7c | `.../nfl/teams/cin/depthcharts` | Depth chart by formation (Base 4-3 D, Special Teams, 3WR 1TE) | none | 196 KB | | `espn-site-depthchart.json` |
| 7d | `.../nfl/teams/cin/statistics` | Season team stats + opponent stats, 11 categories | `season=` | 88 KB | | `espn-team-statistics-site.json` |
| 7e | `.../nfl/teams/cin/athletes/statistics` | Per-player season stats for the team | | 522 KB | | `espn-site-athletes-stats.json` |
| 7f | `.../nfl/transactions?team=4` | Paged transaction log (25/page) | `team=4` | 5 KB | | `espn-site-transactions.json` |
| 7g | `.../nfl/teams` | All 32 teams (ids, abbreviations, colors) | | 149 KB | | `espn-site-teams.json` |
| 8a | `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/types/2/weeks/16/events` | HATEOAS list of `$ref` links to events | `limit=` | 1.9 KB | `max-age=80, stale-while-revalidate=7200` | `espn-core-week16-events.json` |
| 8b | `.../seasons/2026/draft`, `/draft/rounds`, `/draft/status`, `/draft/athletes` | Draft: rounds with picks (team/athlete `$ref`), status | | 61 KB / 105 KB | core default | `espn-core-draft*.json` |
| 8c | `.../seasons/2026/types/2/teams/4/statistics` | Team season stats (11 categories, with league `rank` per stat) | | 79 KB | | `espn-core-team-stats.json` |
| 8d | `.../seasons/2026/types/2/teams/4/record` | Overall/Home/Road/vs Div/vs Conf records with `playoffSeed`, `streak`, `gamesBehind` | | 10 KB | | `espn-core-team-record.json` |
| 8e | `.../seasons/2026/types/2/teams/4/leaders` | Team statistical leaders (14 categories; athletes are `$ref`) | | 62 KB | | `espn-core-team-leaders.json` |
| 8f | `.../seasons/2026/types/2/athletes/3915511/statistics` | Player season stats with `rank`, `perGameValue` | | 33 KB | | `espn-core-athlete-stats.json` |
| 8g | `.../events/<id>/competitions/<id>/situation` and `/status`, `/plays?limit=400`, `/probabilities`, `/drives` | Live-game resources (tiny). `situation` returns `down, distance, yardLine, isRedZone, homeTimeouts, awayTimeouts, lastPlay.$ref` | | 0.4 KB / 0.3 KB / 844 KB | | `espn-core-competition-*.json`, `espn-core-plays.json` |
| 8h | `.../seasons/2026` | Season object: start/end dates, current `type` and current `week` number with dates, list of 4 types | | 6 KB | | `espn-core-season.json` |
| 8i | `.../seasons/2026/teams/4/depthcharts`, `/athletes`, `.../teams/4/injuries` | `$ref`-heavy equivalents of 7b/7c/7a | | | | `espn-core-depthchart.json` etc. |
| — | `https://cdn.espn.com/core/nfl/scoreboard?xhr=1`, `.../schedule?xhr=1&year=2026&week=16` | Page-data JSON used by espn.com itself (wraps same `sbData`/schedule structures plus ads/analytics) | | 506 KB / 317 KB | | `espn-cdn-*.json` |

Endpoints that **failed or were not useful**:

| Endpoint | Result |
|---|---|
| `site.api.../nfl/leaders` | **404** `{"code":404}` |
| `sports.core.../seasons/2025/draft/rounds/1` | **404** (individual round not addressable; use `/draft/rounds` list) |
| `site.api.../nfl/teams/cin/events` | 200 but empty body (`[]`-ish, 2 bytes) |
| `site.api.../nfl/draft?year=2026` | 200 but **ignores `year`**: always returns the upcoming (2027) draft with empty `picks` |
| `site.api.../nfl/injuries?team=4` | Works, but returns a different shape (flat `injuries[]` + `team`) than the league endpoint (`injuries[].{id,displayName,injuries[]}`) |
| `site.api.../nfl/scoreboard?limit=5` | 200, but one request took **60 s** (every other request in the session was < 1 s) — treat as a timeout-prone outlier, not a feature |
| `robots.txt` on both API hosts | 403 (Akamai "Access Denied" on site.api; nginx 403 on core) |
| OPTIONS preflight on site.api | **403** (see CORS section) |

---

## 2. Scoreboard (`/scoreboard`) — observed structure

Top level: `leagues[]`, `season`, `week`, `events[]`, `provider`.

- `season`: `{"type":2,"year":2026}`. **`season.type` values** (from `leagues[0].calendar[].value`): `1` Preseason, `2` Regular Season, `3` Postseason, `4` Off Season.
- `week`: `{"number":15}`; when teams are on bye it also carries `week.teamsOnBye[]` (team objects with id/abbreviation/displayName/logos) — seen in `?week=14` (DAL, ARI).
- `leagues[0].season`: `{year, startDate:"2026-08-06T07:00Z", endDate:"2027-02-16T07:59Z", type:{id:"2",type:2,name:"Regular Season",abbreviation:"reg"}}`.
- `leagues[0].calendar[]` — **season phase date ranges**, usable for phase detection:

| label | value | startDate | endDate | entries |
|---|---|---|---|---|
| Preseason | "1" | 2026-08-06T07:00Z | 2026-09-06T06:59Z | 4 weeks |
| Regular Season | "2" | 2026-09-06T07:00Z | 2027-01-13T07:59Z | 18 weeks |
| Postseason | "3" | 2027-01-13T08:00Z | 2027-02-16T07:59Z | 4 (WC, Div, Conf, SB) |
| Off Season | "4" | 2027-02-16T08:00Z | 2027-08-01T06:59Z | 0 |

  Each `entries[]` item has `label`, `alternateLabel`, `detail`, `value` (week number as string), `startDate`, `endDate`.
- `leagues[0].calendarType: "list"`, `calendarIsWhitelist: true`, `calendarStartDate`, `calendarEndDate`.

**Parameters** (all verified):
- No params → current week (`week.number: 15`), 16 events.
- `?week=16&seasontype=2&dates=2026` → week 16 of 2026 regular season (16 events, `season.type:2`). `dates=YYYY` here means *season year*, not a day.
- `?week=1&seasontype=3&dates=2025` → 2025 postseason wild-card round (6 events, `season:{type:3,year:2025}`). Note ESPN's 2025 *season* postseason was played Jan 2026.
- `?week=1&seasontype=1&dates=2026` → 2026 preseason week 1 (1 event: Hall of Fame game).
- `?dates=20261214` (YYYYMMDD) → games on that calendar day only (1 event, MNF). Response then has `week` but **no top-level `season`**.
- `?limit=N` caps `events[]`.

**`events[]`**: `id` (e.g. `"401873129"`), `uid`, `date` (ISO `2026-12-20T18:00Z`), `name` ("Cincinnati Bengals at Carolina Panthers"), `shortName` ("CIN @ CAR"; neutral-site games use "VS", e.g. "CIN VS ATL"), `season {year,type,slug}`, `week {number}`, `competitions[]`, `links[]` (Gamecast/Box Score/Highlights/Play-by-Play/Recap hrefs on espn.com), `status` (same object as competition status).

**`competitions[0]`** keys: `id, uid, date, attendance, type{id,abbreviation:"STD"}, timeValid, neutralSite, conferenceCompetition, playByPlayAvailable, recent, venue, competitors[], notes[], status, broadcasts[], leaders[], format, tickets[], startDate, broadcast (string), geoBroadcasts[], odds[], highlights[], headlines[]` (`headlines`/`highlights` only on completed games; `situation` only while live; `tickets`/`odds` only pre-game).

- `status`: `{clock:0, displayClock:"0:00", period:0..4(5=OT), type:{id, name, state, completed, description, detail, shortDetail}}`.
  - Observed `type.name`/`state`: `STATUS_SCHEDULED`/`pre` (id "1"), `STATUS_FINAL`/`post` (id "3", `completed:true`). Live games use `state:"in"` (`STATUS_IN_PROGRESS`, `STATUS_HALFTIME`, `STATUS_END_PERIOD` etc.) — **not observed in this session**; treat `state` (`pre|in|post`) as the primary switch, not `name`.
  - `detail` is a pre-rendered string in **EST** ("Sun, December 20th at 1:00 PM EST"); `shortDetail` "12/20 - 1:00 PM EST". Use `date` (UTC) instead and format locally.
- `competitors[]` (2): `id, uid, type:"team", order, homeAway:"home"|"away", team{...}, score` (**string**, e.g. `"30"`), `winner` (bool; only present when final), `linescores[] {value, displayValue, period}` (only when started), `curatedRank{current:99}`, `statistics[]` (empty), `records[] {name:"overall"|"Home"|"Road", abbreviation, type:"total"|"home"|"road", summary:"9-4"}`, `leaders[]` (empty on scoreboard).
  - `team`: `id, uid, location, name, abbreviation, displayName, shortDisplayName, color ("fb4f14"), alternateColor, isActive, venue{id}, links[], logo, logoDark`.
- `venue`: `{id:"3628", fullName:"Bank of America Stadium", address:{city,state,country}, indoor:false}`.
- `broadcasts[]`: `[{market:"national", names:["Fox"]}]`; `broadcast` (string) `"Prime Video"`; `geoBroadcasts[]`: `{type:{id:"1",shortName:"TV"}, market:{id:"1",type:"National"}, media:{shortName:"Fox"}, lang:"en", region:"us"}`. Network names seen: `Fox`, `CBS`, `NBC`, `ESPN`, `NFL Net`, `Prime Video`. Market types seen: `National` only (every NFL game is a national broadcast in ESPN's data; no home/away local splits observed).
- `odds[]`: provider `{id:"100", name:"DraftKings"}`, `details:"CIN -3.5"`, `overUnder:55.5`, `spread:3.5`, `awayTeamOdds/homeTeamOdds {favorite, underdog, team, favoriteAtOpen}`, `moneyline{home/away{close{odds,link}, open{odds}}}`, `pointSpread`, `total`, plus DraftKings deep links. (Betting content — probably exclude from a fan app.)
- `leaders[]`: 3 categories `passingYards`, `rushingYards`, `receivingYards`; each `leaders[0] {displayValue:"3759 YDS, 30 TD, 7 INT", value, athlete{id, fullName, displayName, shortName, headshot, jersey, position{abbreviation}, team{id}, links}}`. Pre-game these are season leaders; post-game they are game leaders.
- `tickets[]`: `{summary:"Tickets as low as $99", numberAvailable, links[] (vividseats)}`.
- `headlines[]` (final only): `{type:"Recap", description (AP recap lede), shortLinkText, video[]}`.
- `situation`: **not present** on `pre`/`post` games. The core-API `situation` resource for a finished game returned `{down:0, yardLine:67, distance:10, isRedZone:false, homeTimeouts:0, awayTimeouts:0, lastPlay:{$ref}}` — these are the authoritative field names. Community documentation reports the scoreboard embeds the same object during live games with additional `downDistanceText`, `shortDownDistanceText`, `possessionText`, `possession` (team id) and an inlined `lastPlay{id, type, text, scoreValue, team, drive{...}}` — **unverified here; verify on game day before relying on it.**

Freshness: `Cache-Control: max-age` on the scoreboard ticked 10→1 across 20 back-to-back requests, i.e. the edge re-fetches roughly every 10 s. The `summary` endpoint showed `max-age=1`. `meta.lastUpdatedAt` in summary is a usable server-side timestamp.

---

## 3. Team schedule (`/teams/cin/schedule`)

Top level: `timestamp`, `status:"success"`, `season` (**always the current season** regardless of params: `{year:2026,type:2,name,displayName,half:1}`), `requestedSeason` (`{year,type,name,displayName}` — reflects what you asked for), `team` (includes `recordSummary:"9-4"`, `standingSummary:"1st in AFC North"`, `groups:{id:"12",parent:{id:"8"},isConference:false}`, `clubhouse` link, color, logos), `events[]`, `byeWeek: 6`.

- **Bye weeks do not appear as events.** They are only exposed via top-level `byeWeek` (number). 2026 = week 6, 2025 = week 10. 17 events for a full regular season.
- `events[]`: `id, date, name, shortName, season{year,displayName}, seasonType{id,type,name,abbreviation}, week{number,text:"Week 14"}, timeValid, competitions[], links[]`.
- `competitions[0]`: `id, date, attendance, type{id,text,abbreviation,slug,type}, timeValid, neutralSite, boxscoreAvailable, ticketsAvailable, venue{fullName, address{city,state,zipCode,country}}` (no venue id here), `competitors[]`, `notes[]`, `broadcasts[]`, `tickets[]` (future only), `status`.
- `status` includes **`isTBDFlex: false`** in addition to the scoreboard status fields.
- **TBD kickoff**: Week 18 CLE @ CIN shows `date:"2027-01-10T05:00Z"` (= midnight ET placeholder), `timeValid:false`, `broadcasts:[]`. Every confirmed game has `timeValid:true`. So: `timeValid===false` ⇒ show "TBD" and hide the time; the date portion is still usable.
- `broadcasts[]` per game: `{type:{id:"1",shortName:"TV"}, market:{id:"1",type:"National"}, media:{shortName:"Fox"}, lang:"en", region:"us", partnered:false}`. Streaming-only games show `type:{id:"4",shortName:"Streaming"}` with `media.shortName:"Prime Video"` (seen in the summary header; Bengals wk17 shows `Prime Video`).
- `competitors[]`: `id, type, order, homeAway, winner (final only), team{...}, score:{value:30, displayValue:"30"}` (**object here, string on scoreboard**), `leaders[]` (`passingLeader`, `rushingLeader`, `receivingLeader` with `displayValue` like "20/31, 217 YDS"), `record[] {id, abbreviation, displayName:"Record Year To Date", type:"total"|"home"|"road", displayValue:"9-4"}`, `curatedRank`.
- `?season=2026&seasontype=1` → 3 preseason games (weeks 2–4; `season` in response still says Regular Season — ignore it). `seasontype=3` for 2026 and 2025 → `events: []` (postseason not yet scheduled / no 2025 playoff games for CIN). `?season=2025` → full 2025 regular season (17 events, byeWeek 10).

---

## 4. Team info (`/teams/cin`)

`team` keys: `id, uid, slug, location, name, nickname, abbreviation, displayName, shortDisplayName, color:"fb4f14", alternateColor:"000000", isActive, logos[] (17 variants incl. 4096px brand files — cannot use), record, groups:{id:"8",parent:{id:"9"},isConference:true}` (**note: this says conference, while the schedule endpoint's `groups` says division 12 — inconsistent between endpoints**), `links[]` (clubhouse, roster, stats, schedule, photos, tickets, draftpicks, transactions, injuries, depthchart), `franchise{id, venue{fullName:"Paycor Stadium", address{city,state,zipCode}, grass:false, indoor:false}}`, `nextEvent[]`.

- **No `standingSummary` here** — get "1st in AFC North" from the schedule endpoint's `team.standingSummary` instead.
- `record.items[]` (`type: total|home|road`) each with `summary` ("9-4") and `stats[] {name,value}`. The `total` item has: `wins, losses, ties, winPercent, gamesPlayed, pointsFor, pointsAgainst, pointDifferential, differential, avgPointsFor, avgPointsAgainst, streak (1 = W1; sign indicates W/L), playoffSeed (4), gamesBehind, divisionWins/Losses/Ties, divisionRecord, divisionWinPercent, leagueWinPercent, OTWins, OTLosses, lockedDivRank, points`.
- `nextEvent[0]`: a full event object identical in shape to a schedule event (date, name, shortName, week, seasonType, `competitions[0]` with venue, broadcasts, status incl. `isTBDFlex`, tickets, competitors with `record`). Exactly one item observed. After the season ends this presumably becomes empty — handle `[]`.

---

## 5. Game summary (`/summary?event=<id>`)

Tested on the most recent completed Bengals game (**401873119**, KC @ CIN, week 14, final 30-20), the Thursday-night final (401873124) and the upcoming game pre-game (401873129).

Top-level keys (final): `boxscore, format, gameInfo, drives, leaders, injuries, broadcasts, pickcenter, odds, againstTheSpread, scoringPlays, news, winprobability, header, article, videos, wallclockAvailable, meta, standings`.
Pre-game keys: same minus `drives`/`scoringPlays`, plus `lastFiveGames`, `predictor`, `ticketsInfo`.

- **`header`**: `id, uid, season{year,type,current}, timeValid, week (number), league{...}, links[], competitions[0]{id, date, neutralSite, boxscoreAvailable, commentaryAvailable, liveAvailable, onWatchESPN, recent, wallclockAvailable, boxscoreSource:"full", playByPlaySource:"full", competitors[], status{type{...}, isTBDFlex}, broadcasts[], boxscoreMinutes}`.
  - `competitors[]`: `id, uid, order, homeAway, winner, team, score (string), linescores[{displayValue}], record[{type, summary, displayValue}], possession (bool)`. **No `timeouts` field on competitors** (final or pregame). Timeouts remaining must come from the `situation` object (`homeTimeouts`/`awayTimeouts`) or be derived from `Timeout` plays.
  - `broadcasts[]` here carry `isNational:true`, and streaming games have `type.shortName:"Streaming"`, `station:"Prime Video"`, `media.callLetters`.
- **`boxscore.teams[]`** (2): `team, homeAway, displayOrder, statistics[] {name, displayValue, label}`. 25 team stats: `firstDowns, firstDownsPassing, firstDownsRushing, firstDownsPenalty, thirdDownEff ("8-13"), fourthDownEff, totalOffensivePlays, totalYards, yardsPerPlay, totalDrives, netPassingYards, completionAttempts ("19/34"), yardsPerPass, interceptions, sacksYardsLost ("2-9"), rushingYards, rushingAttempts, yardsPerRushAttempt, redZoneAttempts ("0-2"), totalPenaltiesYards ("14-129"), turnovers, fumblesLost, defensiveTouchdowns, possessionTime ("25:28")`.
- **`boxscore.players[]`** (2): `team, displayOrder, statistics[]` with 10 categories: `passing, rushing, receiving, fumbles, defensive, interceptions, kickReturns, puntReturns, kicking, punting`. Each has `name, text ("Kansas City Passing"), keys[], labels[], descriptions[], totals[], athletes[] {athlete{id, displayName, shortName, jersey, position, headshot, links}, stats[] (strings aligned with keys)}`. Passing keys: `completions/passingAttempts, passingYards, yardsPerPassAttempt, passingTouchdowns, interceptions, sacks-sackYardsLost, adjQBR, QBRating`.
- **`drives`**: `{previous[]}` for a final game (19 drives). **No `current` key on final games**; a `current` drive object is expected while live (unverified). Drive: `id, description ("7 plays, 27 yards, 4:39"), team{...}, start{period{type,number}, clock{displayValue}, yardLine (0-100 from offense's own goal... see below), text:"CIN 35"}, end{...,text:"KC 38"}, timeElapsed{displayValue}, yards, isScore, offensivePlays, result:"FG", shortDisplayResult, displayResult:"Field Goal", plays[]`.
  - `yardLine` is a 0–100 absolute field position (CIN 35 → 35; KC 38 → 62), not team-relative. `text` carries the human form.
- **Plays** (`drives.previous[].plays[]`, 189 in the game): `id, sequenceNumber, type{id, text, abbreviation}, text ("J.Burrow pass short right to J.Chase to CIN 39 for 4 yards (C.Conner)."), awayScore, homeScore, period{number}, clock{displayValue}, scoringPlay, priority, modified, wallclock (ISO), teamParticipants[], isPenalty, statYardage, start{down, distance, yardLine, yardsToEndzone, downDistanceText:"1st & 10 at CIN 35", shortDownDistanceText:"1st & 10", possessionText:"CIN 35", team{id}}, end{...}, isTurnover, yardsAfterCatch`.
  - Play `type.text` values seen: `Kickoff, Pass Reception, Rush, Penalty, Pass Incompletion, Field Goal Good, Official Timeout, Punt, End Period, Timeout, Rushing Touchdown, Pass Interception Return, Sack Opp Fumble Recovery, Two-minute warning, End of Half, Sack, Passing Touchdown, Fumble Recovery (Own), End of Game`.
  - Timeout plays: `text:"Timeout #1 by CIN at 10:09."`, `type.abbreviation:"TO"` — timeouts remaining can be reconstructed by counting these per half.
  - The core-API `plays` resource additionally provides `shortText`, `alternativeText`, `scoreValue`, `clock.value` (seconds), `team.$ref`, `probability.$ref`.
- **`scoringPlays[]`**: `id, type{id,text,abbreviation}, text ("Evan McPherson 56 Yd Field Goal"), awayScore, homeScore, period{number}, clock{value,displayValue}, team{...}, scoringType{name:"field-goal", displayName, abbreviation}`.
- **`leaders[]`** per team: `passingYards, rushingYards, receivingYards, sacks, totalTackles` with athlete + `displayValue`.
- **`winprobability[]`**: one entry per play: `{homeWinPercentage, tiePercentage, playId}` (empty array pre-game). Pre-game `predictor`: `{homeTeam{id, gameProjection:"37.6"}, awayTeam{gameProjection:"62.1"}}`.
- **`gameInfo`**: `venue{id, guid, fullName, address, grass, images[]}`, `attendance: 66501`, `officials[] {fullName, position{name}, order}`, and pre-game `weather{temperature, highTemperature, lowTemperature, conditionId, gust, precipitation, link (AccuWeather)}`. Weather was absent on the completed game.
- **`injuries[]`** per team: `injuries[] {status, date, athlete{displayName, position}, details{type, location, detail, side, returnDate, fantasyStatus}, type{id, name:"INJURY_STATUS_QUESTIONABLE", abbreviation:"Q"}}`.
- **`broadcasts`** top-level: `[]` on the Bengals final; populated on the TNF final (`station:"Prime Video"`). Prefer `header.competitions[0].broadcasts`.
- **`pickcenter[]`/`odds`/`againstTheSpread`**: DraftKings lines (`details:"KC -1.5", overUnder:49.5, spread, moneyline, pointSpread, total`). Betting — omit.
- **`article`**: AP recap `{headline, description, story (HTML), published, byline, links, images}`; `news.articles[]` (6). **`standings`**: embedded conference standings groups (same stats shape as section 6).
- **`meta`**: `{gameState:"post", lastUpdatedAt, firstPlayWallClock, lastPlayWallClock, syncUrl}`.
- **`format`**: `{regulation{periods:4, clock:900}, overtime{periods:1, clock:600, slug:"sudden-death"}}`.

---

## 6. Standings (`apis/v2/.../standings`)

- No params → `{uid, id, name:"NFL", children[2]}` where children are conferences (`id "8"` AFC, `"7"` NFC), each with `standings.entries[16]` (no division grouping).
- `?group=8` → AFC with `children[4]`: `4` AFC East, **`12` AFC North**, `13` AFC South, `6` AFC West; each child has `standings.entries[4]`.
- `?group=12` → AFC North only (35 KB). **Best endpoint for the division table.**
- `?level=3` → full tree conference → division.
- `?season=2026&type=2` accepted.
- Entry: `{team{id, uid, location, name, abbreviation, displayName, shortDisplayName, isActive, logos, links}, stats[]}`. Order of entries is the standings order (CIN 9-4, CLE 8-5, PIT 8-5, BAL 4-9 at test time). `note` was absent.
- `stats[]` items `{name, displayName, shortDisplayName, description, abbreviation, type, value, displayValue, summary?}`: `wins, losses, ties, winPercent (".692"), overall (summary "9-4"), Home, Road, "vs. Div." (type vsdiv, "2-2"), "vs. Conf." (vsconf "6-3"), divisionRecord ("2-2"), divisionWins/Losses/Ties, streak ("W1"), playoffSeed ("4"), gamesBehind ("-"), pointsFor, pointsAgainst, pointDifferential ("+86"), differential, lockedDivRank`.
- **Clinchers**: a `clincher` stat appears **only when applicable**: `{name:"clincher", displayValue:"z", description:"Clinched Division"}` (SF) and `displayValue:"e", description:"Eliminated from Playoff Contention"` (MIA, TEN, LAC, ATL, NO, ARI). Use `description` rather than guessing the letter legend.
- Core API alternative: `sports.core.../seasons/2026/types/2/groups/12/standings` lists `overall` and `playoff` standing tables via `$ref` (requires follow-up fetches).

---

## 7. News (`/news?team=4`)

`{header:"NFL News", link, articles[]}`; default 6 articles, `limit=3` honored. Article: `id, nowId, contentKey, type ("Story"|"Media"|"Preview"), headline, description, published, lastModified, premium (bool), byline (Stories only), categories[] (type team/athlete/editorialindicator with teamId), images[] {name, type:"header", credit ("Jason Miller/Getty Images"), caption, url (a.espncdn.com), width, height}, links{web{href: "https://www.espn.com/..."}, api, sportscenter, mobile}`.

- `team=4` filtering is loose: league-wide stories tagged with all 32 teams are included; only ~half the items were Bengals-specific.
- `Media` items are video clips (`links.web.href` → espn.com/video/clip/...); no `byline`.
- **Images carry third-party credits (Getty, AP)** — these are licensed to ESPN, not to us. Only `headline`, `description`, `published`, and an outbound `links.web.href` should be used, with "via ESPN" attribution.

---

## 8. Injuries, roster, depth chart, transactions

- **Injuries** (`/injuries`): `{timestamp, status, season, injuries[32] {id, displayName, injuries[]}}`. Per-injury: `id, longComment, shortComment, status ("Questionable"|"Out"|"Doubtful"|"Injured Reserve"|"Active"|"Suspension"), date, athlete{displayName, shortName, position{abbreviation}, notes{items[]}, ...}, source{description:"basic/manual"}, type{id, name, abbreviation (Q/O/D/IR/A)}, details{type:"Hip", location, detail, side, returnDate, fantasyStatus}` — `details` is absent for `Active` entries. Comments are RotoWire-sourced editorial text (licensed content; display at most status + body part, not the comments). CIN had 25 entries, of which 21 were "Active" (returned-from-injury notes). Use `?team=4` (274 KB) rather than the 8.8 MB league file.
- **Roster** (`/teams/cin/roster`): `{timestamp, season, athletes[] grouped by position:"offense"|"defense"|"specialTeam"|"injuredReserveOrOut"|"suspended"|"practiceSquad", coach[{firstName,lastName,experience}], team}`. 73 athletes. Player: `id, firstName, lastName, fullName, displayName, shortName, jersey, position{abbreviation}, height/displayHeight, weight/displayWeight, age, dateOfBirth, debutYear, experience{years}, college, birthPlace, headshot{href}, status{name:"Active"|"Day-To-Day"|"Practice Squad"}, injuries[{status,date}], contract{salary, yearsRemaining, signedThrough}` (salary data probably not something to display).
- **Depth chart** (`/teams/cin/depthcharts`): 3 formations; `positions.qb.athletes[] {rank, athlete{id, displayName, shortName, injuries[]}}`.
- **Transactions** (`/transactions?team=4`): `{count, pageIndex, pageSize:25, pageCount, transactions[] {date, description}}`.

---

## 9. Core API (`sports.core.api.espn.com`)

HATEOAS style: most nested objects are `{"$ref": "http://sports.core.api.espn.com/..."}` (note `http://`, and some refs inside site.api responses point at the internal `sports.core.api.espn.pvt` host, which is unreachable). Lists are paged (`count, pageIndex, pageSize, pageCount, items[]`, `?limit=`).

- `/seasons/2026` — `year, startDate, endDate, type{...current type incl. week{number:15, startDate:"2026-12-16T08:00Z", endDate:"2026-12-23T07:59Z"}}, types.items[4]` (preseason/regular/post/off with dates). Good single call for **"what week is it"**.
- `/seasons/2026/types/2/weeks/16/events` — 16 `$ref`s only (must fetch each event).
- `/events/<id>` — full event with `competitions[0]` capability flags (`timeoutsAvailable, possessionArrowAvailable, liveAvailable, playByPlayAvailable, ...`) and `$ref`s to `situation, status, odds, broadcasts, details (plays), leaders, drives, probabilities, predictor, officials`.
- `/events/<id>/competitions/<id>/situation` — **393 bytes**: `down, distance, yardLine, isRedZone, homeTimeouts, awayTimeouts, lastPlay{$ref}`. Ideal for a cheap live-poll if the scoreboard's embedded situation is insufficient.
- `/events/<id>/competitions/<id>/status` — 316 bytes: `clock, displayClock, period, type{...}`.
- `/events/<id>/competitions/<id>/plays?limit=400` — 189 plays with `shortText`, `scoreValue`, `clock.value`.
- `/events/<id>/competitions/<id>/probabilities` — per-play `homeWinPercentage, awayWinPercentage, tiePercentage, secondsLeft`.
- `/seasons/2026/types/2/teams/4/record` — 5 record items incl. **vs. Div / vs. Conf**, `playoffSeed`, `streak: "W1"`, `gamesBehind`.
- `/seasons/2026/types/2/teams/4/statistics` — 11 categories, each stat has `value, displayValue, rank, perGameValue`.
- `/seasons/2026/types/2/teams/4/leaders` — 14 categories (`passingLeader, rushingLeader, receivingLeader, passingYards, ... quarterbackRating, receptions`), athletes as `$ref`.
- `/seasons/2026/types/2/athletes/3915511/statistics` — Burrow: `passingYards value 3759, rank 1, perGameValue 289`.
- `/seasons/2026/teams/4/depthcharts`, `/athletes?limit=`, `/teams/4/injuries` (57 `$ref`s) — exist but `$ref`-only.
- **Draft**: `/seasons/2026/draft` → `{year, displayName:"2026 National Football League Draft", numberOfRounds:7, startDate:"2026-04-24T00:00Z", endDate, status{$ref}, rounds{$ref}, athletes{$ref}, positions, needs}`. `/draft/status` → `{round:7, type{name:"COMPLETED", state:"post"}}`. `/draft/rounds` → 7 rounds, each `picks[] {status{name:"SELECTION_MADE"}, pick, overall, round, traded, athlete{$ref}, team{$ref}}`. Bengals 2026 picks: R2 #41, R3 #72, R4 #128 (traded), R4 #140 (traded), R6 #189, R7 #221 (traded), R7 #226 (no first-rounder). Draft athlete object: `fullName, displayName, position, college{$ref}, displayHeight, displayWeight, attributes[], analysis[], pick{$ref}, athlete{$ref}`. Expect ~7 + N follow-up fetches to render a Bengals draft class; the core API `max-age=80, stale-while-revalidate=7200` makes that cacheable. The `site.api .../nfl/draft` endpoint ignores `year` (always upcoming draft, empty picks) — not useful for history.

---

## 10. App feature → field map

| Feature | Source | Fields |
|---|---|---|
| **Season phase detection** | `scoreboard.leagues[0].calendar[]` (value 1–4 with start/end) or `core /seasons/2026` (`type`, `type.week`) | compare now against `startDate`/`endDate`; `scoreboard.season.type` and `week.number` give the current phase/week directly; off-season = calendar value "4" |
| **Next game** | `teams/cin` → `nextEvent[0]` (fallback: schedule `events[]` first with `status.type.state==="pre"`) | `date` (UTC), `name`, `shortName`, `week.number/text`, `competitions[0].competitors[].homeAway/team.abbreviation/record[]`, `venue.fullName/address`, `broadcasts[0].media.shortName`, `timeValid` + `status.isTBDFlex` (TBD handling), `neutralSite` |
| **Record / standing summary** | `teams/cin.record.items[type=="total"]` (`summary`, `wins/losses/ties`, `streak`, `playoffSeed`, `divisionRecord`); `teams/cin/schedule.team.standingSummary` ("1st in AFC North"), `.recordSummary` | — |
| **AFC North standings** | `standings?group=12` → `standings.entries[]` | `team.abbreviation`, stats `overall.summary`, `winPercent.displayValue`, `divisionRecord`, `vs. Conf.`, `streak`, `playoffSeed`, `pointDifferential`, optional `clincher.displayValue/description` |
| **Live score** | scoreboard event (poll ~15–30 s while `state==="in"`) | `competitions[0].competitors[].score` (string), `linescores[]`, `status.displayClock`, `status.period`, `status.type.detail` |
| **Possession / down & distance / field position / red zone** | scoreboard `competitions[0].situation` (live only — unverified) or core `competitions/<id>/situation` | `down`, `distance`, `yardLine` (0–100), `isRedZone`, `possession` (team id; scoreboard only), `downDistanceText`/`possessionText` (scoreboard only), `lastPlay.text` |
| **Timeouts** | `situation.homeTimeouts` / `awayTimeouts` (core verified, scoreboard expected); fallback count `type.text==="Timeout"` plays per half | — |
| **Drives / plays** | `summary.drives.previous[]` (+ `current` when live, unverified) | drive `description`, `result`, `start.text`, `end.text`, `isScore`; play `text`, `clock.displayValue`, `period.number`, `start.downDistanceText`, `type.text`, `scoringPlay`, `isTurnover`, `awayScore/homeScore` |
| **Scoring summary** | `summary.scoringPlays[]` | `text`, `period.number`, `clock.displayValue`, `team.abbreviation`, `scoringType.abbreviation`, running `awayScore/homeScore` |
| **Box score (team)** | `summary.boxscore.teams[].statistics[]` | `name`, `label`, `displayValue` |
| **Box score (players)** | `summary.boxscore.players[].statistics[]` | `name`, `labels[]`, `athletes[].athlete.displayName`, `athletes[].stats[]` |
| **Leaders** | `summary.leaders[]` (game) / scoreboard `competitions[0].leaders[]` (season pre-game, game post-game) / core team leaders (season) | `name`, `leaders[0].displayValue`, `athlete.displayName/shortName/jersey/position.abbreviation` |
| **Win probability** | `summary.winprobability[]` (last item = current), pre-game `summary.predictor` | `homeWinPercentage` |
| **Broadcast network** | schedule/nextEvent `competitions[0].broadcasts[].media.shortName` + `type.shortName` (TV/Streaming); scoreboard `broadcasts[0].names[0]` | values: Fox, CBS, NBC, ESPN, NFL Net, Prime Video |
| **Venue** | `competitions[0].venue.fullName/address`, `neutralSite`, `teams/cin.franchise.venue` (grass/indoor) | — |
| **Weather** | `summary.gameInfo.weather` (pre-game only, AccuWeather-sourced) | `temperature`, `conditionId`, `gust`, `precipitation` — better to use our own weather source |
| **News** | `news?team=4` | `headline`, `description`, `published`, `links.web.href`, `type`; drop `images` |
| **Injuries** | `injuries?team=4` (or `summary.injuries[]`) | `athlete.displayName`, `athlete.position.abbreviation`, `status`, `type.abbreviation`, `details.type`, `details.returnDate`, `date`; skip `longComment/shortComment` |
| **Roster** | `teams/cin/roster` | group `position`, `jersey`, `displayName`, `position.abbreviation`, `displayHeight/Weight`, `age`, `experience.years`, `college`, `status.name` |
| **Depth chart** | `teams/cin/depthcharts` | `depthchart[].name`, `positions.<pos>.athletes[].rank/athlete.displayName` |
| **Draft** | core `/seasons/<yr>/draft/rounds` filtered on `team.$ref` ending `/teams/4?` then fetch `athlete.$ref` | `round`, `overall`, `traded`, athlete `fullName`, `position.abbreviation`, `displayHeight/Weight`, college via `$ref` |
| **Season team stats** | `teams/cin/statistics` (site) or core team statistics (adds `rank`) | category `name`, stat `name/displayValue/rank` |

---

## 11. What is NOT available (or not usable)

- **Logos / headshots / photos**: available (`team.logos[]`, `athlete.headshot`, venue `images`, news `images`) but ESPN/Getty/AP-licensed and NFL trademarks — do not display.
- **Timeouts remaining on the scoreboard/summary competitor objects**: not present; only in `situation` (live) or derivable from plays.
- **Local (home/away market) broadcast info**: all NFL games are `market.type:"National"`; no regional affiliate or radio data.
- **Bye weeks as schedule rows**: only `byeWeek` number.
- **Playoff bracket / "in the hunt" scenarios**: only `playoffSeed` and `clincher` on standings; no tiebreak explanation.
- **Historical draft via site.api**: `?year` ignored; use the core API.
- **Explicit "flex-scheduled" marker**: only `isTBDFlex` (always `false` in sample, incl. week 18 where the time is TBD — so it does not reliably flag TBD; use `timeValid`).
- **Stable error semantics**: unknown ids return `{"code":404,"message":"Error invoking GET: http://sports.core.api.espn.pvt/..."}` (leaks internal host); unknown paths return `{"code":404}`.
- **Any documentation, changelog, SLA or versioning**; field shapes already differ between endpoints (score string vs object; `record` vs `records`; `broadcasts` shapes; `groups` conference vs division).
- **Live `situation`/`drives.current` shape** could not be verified in this session (no live game).

---

## 12. CORS and HTTP headers (observed)

`GET https://site.api.espn.com/.../scoreboard` with `Origin: https://example.com`:

```
HTTP/1.1 200 OK
Content-Type: application/json;charset=UTF-8
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET,PUT,POST,DELETE,OPTIONS,HEAD
Access-Control-Expose-Headers: content-length,location
Cache-Control: max-age=6
```

`sports.core.api.espn.com`: `access-control-allow-origin: *`, `Cache-Control: max-age=80, stale-while-revalidate=7200`, `vary: Accept-Encoding`.

- **Browsers can call both hosts directly** for simple GETs (no custom headers). `OPTIONS` preflight returns **403**, so any request that triggers a preflight (custom headers such as `Authorization`, `X-Requested-With`, or non-simple content types) will fail in a browser. Plain `fetch(url)` is fine.
- **Compression**: `gzip` is served when `Accept-Encoding: gzip` is sent (scoreboard 288 KB → 24 KB; team 21 KB → 2.8 KB). Browsers and Node's `fetch` request it automatically; raw `curl` does not.
- **Caching**: `Cache-Control: max-age` is a countdown of the edge TTL: scoreboard ~10 s, summary ~1 s (effectively uncached), standings ~16 s, team ~141 s (≈2.5 min), news ~1 s, core API 80 s + `stale-while-revalidate=7200`. No `ETag`/`Last-Modified` on site.api responses, so conditional requests are not possible; our own proxy should set its own TTLs.
- **No rate-limit headers** of any kind (`RateLimit-*`, `Retry-After`, `X-RateLimit-*`) were present.

---

## 13. Rate behaviour and User-Agent filtering

- 20 back-to-back sequential scoreboard GETs: all `200`, 0.13–0.30 s each, no 429, no slow-down. 10 parallel GETs to the team endpoint: all `200`, 0.07–0.13 s.
- One anomalous 60-second response (`?limit=5`) occurred once; every repeat was sub-second. Build timeouts (≈5–8 s) and retries into the proxy.
- **User-Agent denylist at the edge (Akamai)** — surprising and important. The same URL returns `403 Forbidden` purely based on UA substring:

| UA | Result |
|---|---|
| (empty), `curl/8.4.0`, `python-requests/2.31`, `node`, `undici`, `axios/1.6.0`, `Go-http-client/1.1`, `okhttp/4.9`, `PostmanRuntime/7.32`, `HTTPie/3.2`, `Cloudflare-Workers`, `Vercel Edge Functions`, `Mozilla/5.0 ...`, `WhoDeyTracker/1.0` | 200 |
| `node-fetch`, `node-fetch/1.0`, `Node.js`, `node.js`, `NodeJS`, `Java/17`, `java/17`, `Java`, `Scrapy/2.11`, `wget/1.21`, `Deno/1.40`, `Bun/1.0` | **403** |
| Any UA containing a URL in parentheses, e.g. `WhoDeyTracker/1.0 (+https://example.com)` or `(https://example.com)` | **403** |

  Node 22 native `fetch` (UA `node`) succeeded from this machine. Practical rule: send a fixed UA like `Mozilla/5.0 (compatible; WhoDeyTracker/1.0)` from the proxy and never include a URL or the words node/java/wget in it. This filtering was only observed on `site.api.espn.com`; `sports.core.api.espn.com` returned 200 to the `node-fetch` UA. It is also evidence that ESPN actively polices automated clients at the edge (residential IP was used here; datacenter IPs may be treated differently — untested).

---

## 14. Terms of use and licensing assessment

### What governs these endpoints

`site.api.espn.com` and `sports.core.api.espn.com` are the backends of espn.com and the ESPN app. There is **no developer program, documentation, API key, or licence** for them. ESPN's public developer API (which required keys, was free-for-noncommercial, and capped at 2,500 calls/day) was announced closed on **12 August 2014** with keys disabled on **8 December 2014**; ESPN's stated reason was to "better align engineering resources with the growing demand to develop core ESPN products on our API platform," and no replacement for third parties was offered ([App Developer Magazine](https://appdevelopermagazine.com/the-world-wide-leader-in-sports-leaves-developers-in-a-world-of-hurt-as-espn-closes-public-api/), [TechCrunch 2012 on the original program](https://techcrunch.com/2012/03/05/espn-developer-center-and-apis)). Since then the only "documentation" is community reverse-engineering (e.g. [Zuplo's guide](https://zuplo.com/blog/2024/10/01/espn-hidden-api-guide), [gist by akeaswaran](https://gist.github.com/akeaswaran/b48b02f1c94f873c6655e7129910fc3b), [gist by nntrn](https://gist.github.com/nntrn/ee26cb2a0716de0947a0a4e9a157bc1c)), plus commercial scraper marketplaces ([Apify](https://apify.com/jungle_synthesizer/espn-hidden-api-multi-sport-scores-scraper), [sportsapis.dev](https://sportsapis.dev/espn-api)) that themselves warn usage "may violate ESPN's terms of service".

ESPN's own site is governed by the **Disney Terms of Use** (disneytermsofuse.com, "Last Updated: May 24, 2024"), which explicitly names ESPN in its scope ("which may be branded Disney, ABC, ESPN, Marvel, ..."). Relevant clauses, quoted verbatim from https://disneytermsofuse.com/english/:

- **§2.A Consumer License** — the only grant is "a limited, non-exclusive, non-sublicensable, non-transferable license to access and use ... for your personal, noncommercial use only," "with no right to reproduce, distribute, communicate to the public, make available to the public, or transform any Disney Product".
- **§2.B(x)** — you agree not to "access, monitor, copy or extract the Disney Products using a robot, spider, script, or other automated means, ... for the purposes of creating or developing any AI Tool, data mining or web scraping or otherwise compiling, building, creating or contributing to any collection of data, data set or database (other than for a public search engine's use of spiders for creating search indices to the extent not disallowed by Disney, including through the applicable robots.txt files or NOINDEX or NOFOLLOW meta-tags)".
- **§2.B(ii)–(iv)** — not to "copy the Disney Product (except as expressly permitted by us)", "rebroadcast, transmit or perform the Disney Product", or "create derivative works of the Disney Product or any part thereof".
- **§2.B(vi)** — not to display the Products "by framing, mirroring, or utilizing similar techniques".
- **§2.B(vii)** — not to "access or use the Disney Products in a manner that suggests an association with our products, services or brands".
- **§2.B(viii)** and **§3.H** — not to "use the Disney Products for any commercial or business-related use or build a business utilizing the Disney Products"; "we do not allow uses of the Disney Products, or other Disney intellectual property, that are commercial or business-related, including uses in marketing or branding".
- **§2.B(ix)** — not to "bypass, modify, defeat, tamper with or circumvent any of the functions or protections of the Disney Products" (relevant to the UA-based 403s above: spoofing a UA to get around a block is arguably circumvention).
- **§2.C** — "Any attempt to perform any of the restricted actions listed above is a violation of the rights of Disney"; **§1.H** — Disney "may terminate or suspend your access to any Disney Products ... if we have objective reason to believe you have used the Disney Products in violation of any provision of this Agreement".
- The ToU does not mention "API" at all. `robots.txt` on both API hosts returns 403 (so there is no robots-level permission or denial); `www.espn.com/robots.txt` disallows a list of AI crawlers (GPTBot, anthropic-ai, CCBot, ...) and some paths, which signals an active anti-automation stance.

### Plain assessment

- This is an **undocumented, unlicensed API with no authorization for third-party use**. A server that polls it on behalf of app users is, on a literal reading, "automated means" compiling data (§2.B(x)) and republishing it (§2.A/§2.B(ii)). A fan app that is free and non-commercial is in the best possible posture under the ToU, but "noncommercial" does not make automated extraction permitted.
- Raw sports facts (scores, schedules, standings, play results) are **not copyrightable in the US** (*Feist*; *NBA v. Motorola* on real-time game facts), which limits copyright exposure for the numbers themselves. The ToU is a contract/trespass theory, not copyright, and the editorial content (AP recap text, RotoWire injury comments, Getty/AP images, ESPN logos, team logos/NFL marks, DraftKings odds, AccuWeather) **is** protected and must not be re-displayed.
- **Realistic risk**: No public record was found of ESPN sending cease-and-desist letters or suing hobby projects over these endpoints; the endpoints have been used openly for 10+ years, many open-source projects and scrapers depend on them, and ESPN's observed enforcement is technical (UA denylist, preflight 403, probable IP reputation rules) rather than legal. The practical risks, in order of likelihood, are: (1) **silent breakage** — fields renamed, endpoints removed, no notice; (2) **blocking** of our proxy's IP/UA, especially from datacenter ranges or under heavy polling; (3) a **takedown/C&D** if the app became popular, monetised, or presented ESPN-branded content; (4) **ToU breach** exposure to the operator personally (the user, not end users). Risk (3)/(4) rises sharply with any monetisation, ads, or ESPN branding.
- This document is an engineering assessment, not legal advice.

### Mitigations (recommended if we proceed)

1. **Single server-side proxy/cache** (e.g. a scheduled worker) — one upstream fetch per interval regardless of user count: scoreboard/situation every 15–30 s only while a Bengals game is `state:"in"`, schedule/standings/team hourly, roster/news a few times a day, nothing during the off-season beyond a daily check. Never let browsers hit ESPN directly (even though CORS would allow it) — that multiplies traffic and exposes end users' IPs to ESPN's bot rules.
2. **Honest, fixed User-Agent** without a URL (e.g. `Mozilla/5.0 (compatible; WhoDeyTracker/1.0)`), `Accept-Encoding: gzip`, sensible timeouts and exponential backoff on 403/429/5xx; stop polling for an hour after repeated 403s.
3. **Facts only**: display scores, clock, down/distance, records, standings, schedule, network name, venue name, player names/positions/numbers, injury status + body part. Do **not** render ESPN logos, team logos/headshots/venue photos (NFL/Getty), recap/article text, injury comments, odds/betting links, ticket links, or news images. Link out to `links.web.href` for news with the headline only.
4. **Attribution**: "Data via ESPN" with a link, plus a clear "independent, unofficial, not affiliated with ESPN, the NFL or the Cincinnati Bengals" disclaimer (addresses §2.B(vii)).
5. **Fallback/abstraction**: wrap ESPN behind an internal `GameSource` interface with a secondary source (e.g. nflverse CSVs for schedule/results/rosters, NWS/Open-Meteo for weather, official team RSS for news) so that the app degrades to "schedule + last known score" rather than breaking when ESPN changes.
6. **Schema validation at the proxy** (zod or similar) with alerting on shape drift; log upstream `Cache-Control`/status to detect throttling early.
7. **Keep it free and ad-free**; revisit this assessment before any monetisation.
8. **Do not store/redistribute bulk data** (no public mirror of ESPN responses, no historical database beyond what the app needs) — this keeps us furthest from §2.B(x)'s "collection of data, data set or database" language.
