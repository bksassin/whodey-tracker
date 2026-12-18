# Phase 1 Research and Planning Report

Cincinnati Bengals fan companion PWA (working folder: `whodey-tracker`)
Prepared 2026-12-18. Status: awaiting approval before Phase 2 (design) and Phase 3 (development).

Supporting research (all in `docs/research/`, with ~95 raw API samples in `docs/research/samples/`):

| Document | Covers |
| --- | --- |
| `espn-api.md` | Empirical test of ESPN's undocumented JSON endpoints, field maps, CORS, rate behaviour, terms assessment |
| `alternative-data-sources.md` | nflverse, TheSportsDB, balldontlie, API-Sports, Tank01, MySportsFeeds, NFL.com, news feeds, draft data, weather |
| `broadcast-and-local-markets.md` | 2026 broadcast distribution, home-market rules, Cincinnati stations, coverage maps, ZIP-to-market pipeline, flex rules |
| `existing-apps-and-fan-needs.md` | Official Bengals app and competitors, review themes, game-day and offseason needs, Top 10 opportunities, assets and trademark notes |
| `stack-and-hosting.md` | Free hosting limits (verified), architecture options, request math, stack versions, PWA reality check, cost table |
| `design-direction.md` | Visual identity, layout system, three dashboard modes, secondary screens, user journeys, accessibility |

Everything below was verified by fetching live endpoints or vendor pages on 2026-12-17/18. Nothing is from memory alone. Where a claim rests on a single or informal source it is marked.

---

## 0. Executive summary and decisions needed

The app is buildable, completely free, with one honest caveat.

- **Every core feature has a free data path.** Schedule, results, standings, rosters, injuries, stats, draft picks and news all come from permitted or open sources (nflverse under CC-BY 4.0, Bengals.com RSS, public-domain government data). Hosting on Cloudflare's free tier costs nothing with generous ceilings.
- **Live game data has exactly one free source: ESPN's undocumented endpoints.** They work well (score, clock, possession, down and distance, field position, timeouts, drives, play-by-play, box score, win probability), send permissive CORS headers, and have been used openly by hobby projects for a decade. But the Disney Terms of Use that govern them prohibit automated extraction, and ESPN has never authorized third-party use. Every paid provider's "free tier" either is not free, is capped far below game-day needs, or forbids published apps. There is no fully-licensed free alternative for live play-by-play.
- **Local "where to watch" is partially solvable.** National network per game is free and reliable. Cincinnati, Dayton and Lexington carriage is rule-based (home markets must carry the game). Any other market's CBS/FOX carriage is decided midweek and only published in copyrighted maps and a token-gated NFL.com tool, so the app will say "likely, unconfirmed" and link to the official lookup, never guess.

Decisions I need from you before Phase 2:

1. **ESPN as the live source.** Accept the documented gray area (section 5.1) for live scoring, play-by-play and standings, with the mitigations listed, or ship a "schedule and final scores only" live experience from nflverse (updated every 15 minutes on game days, no clock or plays). I recommend accepting ESPN for a free, ad-free, non-commercial fan app, behind an abstraction so it can be swapped.
2. **Proxy-first versus direct polling.** I recommend proxy-first: one Cloudflare Worker fetches ESPN on a game-aware schedule and every user reads the cached copy. ESPN sees one well-behaved client, and users' IPs never touch ESPN. The ceiling is roughly 150 users polling for a full game per day on the free tier. Direct browser polling (which ESPN's CORS headers allow) removes that ceiling but multiplies ESPN's traffic by user count; it stays available behind a config flag if the app outgrows the proxy.
3. **Public app name.** "Who Dey" is a registered mark of the club, so the public name should be neutral. I suggest **Cincy Gameday** (or Stripes Companion, Queen City Kickoff, Jungle Report; "The Jungle" is a nickname, not a registered mark as far as the research found). The folder can stay `whodey-tracker`.
4. **Accounts you would need to create** (free, no card): a GitHub account with a public repository, and a Cloudflare account. I will not create either. Everything else needs no account.
5. **Scope confirmations**: odds and betting content excluded entirely (fans praised ad-free, bet-free apps); game-day weather via Open-Meteo (free, non-commercial, attribution) included; push notifications deferred to a later phase.
   - *Superseded 2026-12-18 by owner decision:* betting lines are now shown as information only (spread, total, ATS record via ESPN/DraftKings; no sportsbook links; toggle in Settings).

---

## 1. Existing Bengals app features

The official Cincinnati Bengals app (YinzCam build) offers news, video, photos, NFL-engine stats and drive charts, standings, depth chart, fantasy tracker, schedule with Ticketmaster integration, Bengals Radio game-day stream, push alerts, stadium check-in and club ordering, and a home screen that changes by season phase. iOS rates it 4.8 (2.1K ratings); Google Play 3.3 (2.76K). It is 232 MB, bundles the Nielsen SDK, is marked "Contains Advertising", and may use location while closed.

Recurring complaints across 2021 to 2026 reviews: Ticketmaster hand-offs that log users out, "API 500" errors on Manage Tickets, white screens and slow launch on game day, forced push and location opt-in screens, pre-roll ads, a radio stream that restarts, late or dead-link notifications, and a removed full-schedule view. Praise: quick ticket access, quarter-score alerts, one-stop news.

Bengals.com's schedule hub has no ICS export and shows Eastern Time only. Its "How to watch" page links out to NFL.com's Ways to Watch locator. The radio page lists affiliates by state and notes that the radio stream is in-market only inside the app.

General NFL apps (NFL, ESPN, Yahoo, theScore, CBS, FOX, Sofascore, 365Scores) all offer live scores, play-by-play, box scores, standings, schedule, news and alerts; ESPN and Yahoo add win probability. Only NFL.com's Ways to Watch does a ZIP-based local lookup, and it assumes a TV provider equals all networks. Fan pain points: ads, re-login loops, slow launch on game day, betting modes, alert spam, bloat. The apps fans praise are the minimal ones (Apple Sports, Plain Text Sports).

Full detail: `docs/research/existing-apps-and-fan-needs.md`, sections 1 to 2.

## 2. Opportunities to improve the fan experience

Ranked by fan value against feasibility:

1. Ad-free, login-free, fast live tracker that stays readable from across the room.
2. Per-game "where to watch" card with local affiliate and channel, streaming option, radio and out-of-market guidance, in the user's time zone.
3. Calendar subscription (webcal) and per-game .ics with correct handling of flex and TBD kickoffs.
4. Offline-first schedule, standings and roster with a time-zone selector and optional Eastern display.
5. A T-90 pre-game hub: inactives, injury status, weather, referee, broadcast crew.
6. Quiet, opt-in notification presets (kickoff, scoring, final) in a later phase.
7. Offseason milestone tracker that says "not announced" instead of guessing.
8. A real desktop and tablet layout.
9. Stadium-day checklist (clear bag, gates open T-90, cashless).
10. Betting-free by default.

## 3. Available free and permitted data sources

| Source | Cost | Licence / terms | Auth | Rate limit | Freshness | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| nflverse (`nflverse-data`, `nfldata/games.csv`) | Free | CC-BY 4.0 (stated in repo LICENSE) | None | GitHub CDN | Schedule every 15 min on game days; stats and PBP daily plus after game windows; rosters/injuries twice daily | **Primary for schedule, results, stats, rosters, injuries, depth chart, draft picks** |
| ESPN site and core APIs (undocumented) | Free | Disney ToU forbids automated extraction; no third-party authorization | None | None observed (30 rapid requests, no 429); User-Agent denylist on `site.api` | Live: 5 to 10 s edge cache | **Only free live source; gray area (section 5.1)** |
| Bengals.com RSS (`/rss/news`) | Free | NFL ToS section 6 treats RSS as voluntarily provided modular content; headline and link only | None | Unknown | Minutes | **Primary for news** |
| ESPN news endpoint and RSS | Free | Same as ESPN above | None | Unknown | Minutes | Backup for news (headline and link only) |
| Open-Meteo | Free | Non-commercial, under 10,000 calls/day, CC BY 4.0 attribution | None | 10,000/day | Hourly | **Primary for game-day weather** |
| NWS api.weather.gov | Free | US government, any purpose; requires a User-Agent | None | Unpublished | Hourly | Backup for weather |
| Census Geocoder, FCC block API, Census ZCTA gazetteer | Free | Public domain | None | Unpublished | Static | **ZIP and coordinates to county** |
| Zippopotam.us (GeoNames data) | Free | ODbL API, GeoNames CC BY; attribution | None | Unpublished; cached 4 h | Static | ZIP to lat/lon, city, state |
| FCC LMS `facility.dat` and public-files API | Free | Public domain | None | Daily file | Daily | Source for the curated affiliate table |
| Wikipedia REST API | Free | CC BY-SA 4.0 (share-alike) | None | Reasonable use | Live | Cross-check for affiliates and market names only |
| TheSportsDB (free key) | Free key; live is $9/mo | Free API is for "developing and testing"; publishing requires Premium | Key | 30/min | Standings empty for NFL; 1 event per call | **Not suitable** |
| balldontlie NFL | Free tier | Standings and injuries are $9.99/mo per league | Key | 5/min | Varies | Not suitable |
| API-Sports American Football | 100 req/day | Terms page blocked; unverified | Key | 100/day | Varies | Not suitable |
| Tank01 (RapidAPI) | 1,000 req/month hard cap | RapidAPI terms | Key | 1,000/month | Live | Not suitable (one game of polling exhausts a month) |
| MySportsFeeds | No free tier (from $5/mo CAD personal) | Commercial | Key | n/a | n/a | Not suitable |
| NFL.com / api.nfl.com | n/a | ToS bans systematic retrieval; no public API; no official ICS | Token | n/a | n/a | Deep links only |
| Google News and Bing News RSS | Free | Copyright clause limits to personal feed readers | None | n/a | n/a | **Not permitted** for an app |
| Reddit | n/a | OAuth required; 403/429 otherwise | OAuth | n/a | n/a | Not used |
| Pro-Football-Reference | n/a | Data-use page forbids tools built on scraped data | n/a | n/a | n/a | **Not permitted** |
| 506sports.com coverage maps | Free to view | All rights reserved; anti-bot; no API | n/a | n/a | Weekly (Wednesday) | Link out only |

Key empirical facts:

- nflverse `games.csv` is browser-fetchable (`Access-Control-Allow-Origin: *` on raw.githubusercontent.com) and includes an ESPN game-id crosswalk per row (for example CIN at CAR is ESPN event 401873129), which lets the app join open schedule data to ESPN live data. It has no TV network column, no preseason rows, and byes are implicit. GitHub release assets (the other nflverse datasets) do not send CORS headers, so those go through a scheduled job.
- ESPN `site.api` and `sports.core.api` both send `Access-Control-Allow-Origin: *`, but OPTIONS preflight returns 403, so requests must use no custom headers. `teams/cin` lacks CORS. A User-Agent denylist blocks `node-fetch`, `wget`, `Java`, `Scrapy` and any UA containing a URL in parentheses.
- Bengals.com RSS sends `access-control-allow-origin: *` and returns 100 items.

## 4. Features supported by each data source

| Feature | nflverse | ESPN | Bengals.com RSS | Gov/open geo | Curated JSON |
| --- | --- | --- | --- | --- | --- |
| Full schedule (reg, post), results, venue, kickoff ET | Yes | Yes | | | |
| Preseason schedule | No | Yes | | | |
| TV network per game | No | Yes (`broadcasts`, national only) | | | Fallback |
| Kickoff confirmed vs TBD | Placeholder time only | `timeValid:false` | | | |
| Bye week | Implicit (missing row) | `byeWeek` on schedule, `teamsOnBye` on scoreboard | | | |
| Season phase and week | Derivable | `season.type` 1 to 4 plus `calendar` date ranges | | | |
| Live score, quarter, clock, status | No (15-min game-day updates, final scores) | Yes | | | |
| Possession, down, distance, yard line, red zone, timeouts | No | Yes (`situation`; timeouts only on `situation`) | | | |
| Drives, play-by-play, scoring plays | After the game | Yes (live) | | | |
| Box score, team and player stats, leaders, win probability | Weekly/daily | Yes (live) | | | |
| Standings with seed, streak, division record, clinch | Basic W-L derivable | Yes (`standings?group=12` is AFC North) | | | |
| Roster, depth chart, injuries (official status and practice) | Yes | Yes | | | |
| Draft picks (Bengals 2026 class present) | Yes | Yes (core API rounds) | | | |
| Transactions | No | Yes (`transactions` endpoint) | | | |
| News headlines with links | | Yes | Yes | | |
| Weather at Paycor | | | | Open-Meteo / NWS | |
| ZIP to county | | | | Yes | |
| County to TV market | | | | No open source | Curated footprint plus picker |
| Market to CBS/FOX/NBC/ABC station | | | | FCC (messy) | Curated 210 by 4 table |
| Network to streaming service | | | | | Yearly table |
| Offseason key dates | | | | | Curated, dated |

## 5. Limitations and data reliability issues

### 5.1 ESPN: the central risk

The endpoints are undocumented and unlicensed. ESPN's public developer API was shut down in 2014 with no replacement. The Disney Terms of Use (which name ESPN; last updated 2024-05-24) grant a personal, non-commercial licence and in section 2.B(x) prohibit using "a robot, spider, script, or other automated means" to access, monitor, copy or extract content, including "compiling any collection of data". Section 2.B(ix) prohibits circumventing protections, which is relevant to User-Agent choice.

Mitigating facts: raw game facts (scores, schedules, play results) are not copyrightable in the US; the exposure is contractual. No public record of ESPN acting against hobby projects was found; observed enforcement is technical (UA denylist, preflight 403). Risks in order of likelihood: silent breakage when fields change; blocking of the proxy's IP or UA; a takedown if the app became popular, monetised or ESPN-branded.

Mitigations the plan adopts: one server-side cache with game-aware polling (scoreboard and situation every 15 to 30 s only while a Bengals game is in progress, hourly otherwise, daily in the offseason); a fixed honest User-Agent without a URL; facts only (no ESPN logos, team logos, headshots, article text, injury comments, odds or ticket links); "Data via ESPN" attribution with an unaffiliated disclaimer; schema validation with drift alerts; nflverse and RSS fallbacks behind a `GameSource` interface so the app degrades to "schedule plus last known score" rather than breaking; no bulk storage or redistribution; stays free and ad-free.

One shape is still unverified: the live `situation` and `drives.current` structure on the summary endpoint, because no game was live during testing. The core API `situation` resource was verified. The Bengals play at Carolina on Sunday 2026-12-20 at 1:00 PM ET, which is the first chance to record a real live fixture.

### 5.2 Other reliability notes

- nflverse schedule rows carry a placeholder kickoff for TBD games (Week 18 shows 13:00), so TBD detection must come from ESPN's `timeValid` or from flex-window rules.
- ESPN `isTBDFlex` was false even for the TBD Week 18 game; do not rely on it.
- ESPN scores are strings on the scoreboard but objects on the schedule endpoint; normalisation is required.
- GitHub Actions cron has a 5-minute minimum, routine delays at the top of the hour, and auto-disables after 60 days of inactivity on public repos; it is fine for slow data, never for live.
- Cloudflare Workers Free returns 429 on `/api/*` once the 100,000 requests/day cap is hit, with no fallback to static assets; the client needs a circuit breaker.
- Netlify's free plan now charges 15 of 300 monthly credits per production deploy; Deno Deploy sunsets in April 2027. Neither is used.

## 6. Local broadcast coverage feasibility

| Capability | Verdict | Basis |
| --- | --- | --- |
| National network per game | Fully free | ESPN `broadcasts`; Bengals.com schedule as fallback |
| Network to streaming service | Fully free, yearly manual refresh | 2026 table in the broadcast research doc |
| Cincinnati station for every game | Fully free, rule-based | WKRC 12 CBS, WXIX 19 FOX, WLWT 5 NBC, WCPO 9 ABC (FCC LMS verified); Prime Video TNF simulcasts on WCPO (2024, 2025), ESPN-only MNF on WLWT |
| Dayton and Lexington carriage | Free, rule-based | NFL home-market rule; AP 2010 and Bengals.com 2023 name Cincinnati, Dayton, Lexington (not an official NFL list) |
| Louisville, Columbus, Huntington, Indianapolis carriage | Partial: "likely, unconfirmed" plus link | Decided weekly by CBS/FOX; only 506sports and NFL.com have it, neither reusable |
| Full weekly regional map | Manual only, or link out | 506sports images are copyrighted; NFL.com uses a token-gated private API and its ToS bans harvesting |
| ZIP to county | Fully free | Zippopotam or Census gazetteer, then Census Geocoder or FCC block API |
| County to Nielsen market | Not feasible exactly | Nielsen data is proprietary; GitHub copies are unlicensed. Use curated footprint counties, a nearest-market heuristic, and a "pick your market" list |
| Market to local station | Partially free, needs curation | FCC LMS is public domain but free-text; Wikipedia is clean but CC BY-SA. Generate from FCC, diff against Wikipedia, hand-verify, refresh each August |
| Flex and TBD labelling | Fully free | SNF: twice in Weeks 5 to 10 and any week 11 to 17, 12 days' notice (6 days in Weeks 14 to 17); MNF Weeks 12 to 17, 12 days; TNF twice in Weeks 13 to 17, 21 days; Week 18 fully TBD |
| Postponement and cancellation | Fully free | ESPN `STATUS_POSTPONED` / `STATUS_CANCELED`; rescheduled games get a new date, so the app diffs dates |
| Radio | Fully free, static | 700 WLW, ESPN 1530, 102.7 WEBN, 31 affiliates; in-market mobile stream rule |

Classification the Where to Watch card will use, evaluated in order: National listing (NBC, ESPN/ABC, NFL Network, Prime Video, Netflix); Confirmed local (CBS/FOX and user in Cincinnati, Dayton or Lexington); Regional unconfirmed (CBS/FOX and any other market, with the user's affiliate named and links to the official lookup); Out-of-market (clearly outside the footprint: lead with Sunday Ticket or radio, keep the official links); Unknown (no market set, preseason outside the preseason network, or international user). It never says a game is unavailable because data could not be found.

## 7. Offseason data availability

| Need | Source | Status |
| --- | --- | --- |
| Previous season record and results | nflverse, ESPN | Free |
| Draft picks (round, pick, player) | nflverse `draft_picks` (CC-BY), ESPN core draft rounds | Free; 2026 Bengals class verified present |
| Roster changes, trades, signings | ESPN `transactions`; nflverse roster diffs | Free (ESPN gray area applies) |
| Injury and depth chart | nflverse | Free |
| League key dates (combine, new league year, draft, schedule release, camp) | No machine-readable feed exists | Curated, dated `key-dates.json` with "announced" or "expected" flags |
| Schedule release | nflverse and ESPN once published | The app shows "2027 schedule not announced yet" until then |
| News | Bengals.com RSS, ESPN news | Free |

Published 2027 dates (verified on NFL.com): Senior Bowl Jan 30; Super Bowl LXI Feb 14; franchise tag window Feb 17 to Mar 3; Combine Mar 1 to 8; new league year Mar 11 at 4 PM ET; league meeting Mar 21 to 24; Draft Apr 29 to May 1 in Washington, D.C. Not announced: Pro Bowl, schedule release (2026's was May 14), OTAs, minicamp, Bengals camp, Hall of Fame Game, preseason, cutdown, trade deadline.

## 8. Live game tracking capabilities

With ESPN: live score, quarter, clock, status, possession, down and distance, yard line, red-zone flag, timeouts (from `situation`), last play, current and previous drives with plays, scoring plays, team and player stats, leaders, win probability, injuries, venue and weather. The core `status` and `situation` resources are about 0.25 KB gzipped each with a 10-second edge cache, so polling is cheap. The original field graphic in the design is fully supported by `yardLine`, `possession` and `isRedZone`.

Without ESPN: final scores and results within about 15 minutes of the end of a game window (nflverse `games.csv`), no clock, no plays. The app would show "Final scores update within 15 minutes; live tracking unavailable" rather than fabricate anything.

Polling policy: 20 s while a Bengals game is in progress and the tab is visible; 15 s in the red zone; 60 s at halftime; paused when hidden (TanStack Query's default); resumed on focus; off when no game is within 4 hours; exponential backoff and a one-hour stop after repeated 403s; "Updated Ns ago" shown with amber at 90 s and red on failure.

## 9. Estimated operating and hosting costs

| Item | Monthly cost | Free ceiling | Realistic risk of exceeding |
| --- | --- | --- | --- |
| Static hosting (Cloudflare Workers Static Assets on `*.workers.dev`) | $0 | Unlimited requests | None |
| Worker API requests | $0 | 100,000/day, 10 ms CPU | Proxy-mode live polling beyond about 150 full-game pollers/day |
| Cron Triggers | $0 | 5 per account | None (one dispatcher cron) |
| KV | $0 | 100K reads, 1,000 writes/day | Only if snapshots are written sub-minute all day |
| GitHub public repo and Actions | $0 | Unlimited standard-runner minutes | None |
| Fonts (SIL OFL), icons (ISC/MIT), libraries (MIT) | $0 | | None |
| Domain | $0 | `*.workers.dev` subdomain | Optional domain is about $10/year and would unlock the Cache API; not required |
| Push delivery (later) | $0 | Push services are free to publishers | None |
| Total | $0 | | |

Game-day math at 20-second polling for 3.5 hours is 630 polls per user per game. Through the proxy: 100 users use 64 percent of the daily Worker cap; 1,000 users exceed it 33 minutes in. Mitigations: edge coalescing (one upstream fetch per interval), hidden-tab pause, adaptive intervals, and the direct-polling flag if ever needed.

## 10. Recommended technology stack

| Area | Choice | Why |
| --- | --- | --- |
| Build | Vite 8 | Fast, first-class PWA and Cloudflare plugins |
| UI | React 19.3, TypeScript 7.1 (6.x fallback pinned) | Ecosystem fit; the whole team of tools targets it |
| Styling | Tailwind CSS 4 | CSS-first theme tokens for the palette, tiny output |
| Server state | TanStack Query 5 | `refetchInterval`, background pause, focus refetch, persister for offline |
| Routing | TanStack Router 1.x | Type-safe search params (week, season), route-level code splitting |
| PWA | vite-plugin-pwa 2 (Workbox 7) | Precache shell, runtime cache for `/data/*`, update toast, icon and splash generation |
| Settings | Zustand 5 with persist | Broadcast location, time zone, preferences in localStorage |
| Validation | Zod 4 (`zod/mini` on the client) | Validate every upstream payload at the Worker and every JSON on the client |
| Dates | Native `Intl.DateTimeFormat` | Temporal is not in stable Safari; one tested `formatKickoff(date, tz)` helper |
| Worker | Hono 5 on Cloudflare Workers, wrangler 4 | 14 KB, typed routes, ETag and cache middleware, same code under Vitest |
| Tests | Vitest 5, Testing Library, Playwright, MSW 3 | MSW replays recorded ESPN fixtures (pregame to red zone to final) in unit, browser and `?sim=` dev mode |
| Calendar | `ics` 3 | Client-side .ics; Worker-served webcal |
| Fonts | Fontsource (Inter, Big Shoulders Display), latin subset | OFL, self-hosted |
| QA | Lighthouse CI, axe-core Playwright | Free, on Actions |

Rejected: Next.js (SSR gravity wasted on a static SPA), SvelteKit, Astro, Solid (ecosystem fit); Preact kept as a bundle-budget escape hatch. Hosting alternatives rejected: Vercel Hobby (non-commercial clause and 30-day pause on overage; workable but Cloudflare is cleaner), Netlify (credit-based deploy charges), GitHub Pages (no headers, no functions), Deno Deploy (sunsetting), Fly.io and Render (wrong shape, cold starts).

## 11. Recommended application structure

Architecture: a hybrid of three patterns.

- **Slow data as static JSON.** A GitHub Actions cron (every 15 minutes on game days, hourly otherwise, daily in the offseason) fetches nflverse, Bengals.com RSS and ESPN schedule/standings/news, filters to the Bengals, validates with Zod, and deploys small JSON files under `/data/` (schedule, standings, roster, injuries, draft, news, key-dates, affiliates, streaming map, config). Reads cost zero Worker requests and are cached by the service worker for offline.
- **Live data through a narrow Worker proxy.** `/api/live/*` routes with per-route TTLs, in-isolate coalescing, ETag and 304, a fixed User-Agent and backoff, serving the ESPN scoreboard summary and core `status`/`situation` resources only while a Bengals game is near or in progress. A `config.json` flag can switch clients to direct ESPN polling if scale ever demands it.
- **Everything behind one data service.** `packages/shared` defines the domain types (Game, Team, Standing, LiveState, WatchInfo) and Zod schemas. Adapters (`espn`, `nflverse`, `rss`, `weather`, `fixtures`) map upstream shapes to those types. The UI never sees an ESPN field name, so a source can be replaced without touching components.

Repository shape (npm workspaces, public GitHub repo):

```
apps/web            Vite + React PWA
workers/api         Hono Worker: serves apps/web/dist as static assets plus /api/*
packages/shared     domain types, zod schemas, season-phase and where-to-watch rules
packages/fixtures   labelled test fixtures (recorded games, simulated states)
scripts/snapshot    GitHub Actions job that builds /data/*.json
docs/               this report, research, ADRs, runbooks
```

Season-phase algorithm (runs on the client from cached data, no manual switching):

1. Load the Bengals schedule for the current season (all phases) and the ESPN season calendar.
2. **Game Day** if a Bengals game's date, in the user's time zone, is today; or a Bengals game is `in` progress regardless of date (overtime past midnight); or a game went final today (post-game view until local midnight). Postponed games do not trigger Game Day.
3. **Offseason** if no Bengals game remains in the current season (all completed, or the Bengals were eliminated and ESPN's calendar is in postseason or offseason) and the next scheduled Bengals game of any phase is more than 21 days away or unknown.
4. **Regular Season** otherwise, including preseason, the bye week, and the window between Week 18 and a playoff game whose opponent is not yet known (shown as "Playoffs: matchup TBD").
5. Transitions are evaluated every minute and on every data refresh, using verified status fields, never scheduled times alone.

## 12. Proposed designs and user journeys

Summarised here; full detail in `docs/research/design-direction.md`.

- **Identity "The Jungle at night"**: near-black warm backgrounds, one hot orange accent reserved for headlines, numerals and interactive elements, white and gray text, Big Shoulders Display for display numerals and Inter for body, both SIL OFL and self-hosted. An original procedural stripe texture at low opacity (deliberately not the helmet stripe arrangement), an original SVG football field, Lucide icons plus a few hand-drawn originals, four animations total, all honouring reduced motion. A persistent "Unofficial fan app" chip.
- **Layout**: single column on phones, two columns on tablets, a real three-column desktop layout with a left rail. Bottom tabs: Home, Schedule, Game Center, Standings, More. Nine card primitives shared by every screen.
- **Modes**: one dashboard whose card order changes. Regular Season leads with the next game and a Where to Watch card; Game Day moves through pre-game matchup, live scoreboard with the field graphic and freshness indicator, and a post-game final with performers and updated standings; Offseason leads with last season's summary, a countdown or an explicit "not announced", a dated milestone timeline, draft and roster moves.
- **Journeys** covered: Sunday pre-kickoff check, phone propped up during the game, midweek TBD kickoff, an out-of-market fan in Virginia, March offseason, airplane mode.

## 13. MVP feature list

In scope for the first release (core first, in this order):

1. Project scaffold, design tokens, component primitives, bottom and rail navigation, PWA install and offline shell.
2. Data service with adapters, Zod schemas, fixtures, and the snapshot job producing `/data/*.json`.
3. Schedule screen: 2024 to 2026 seasons, preseason/regular/postseason, bye row, status chips (final, live, TBD time, postponed, canceled), per-game .ics.
4. Standings: AFC North with seed, streak, division record, clinch text; conference table.
5. Settings: ZIP, market picker, optional geolocation, time zone, Eastern toggle, clear.
6. Where to Watch card with the five-class rules, 2026 streaming table, Cincinnati footprint affiliates, radio line.
7. Dynamic dashboard with Regular Season, Game Day (pre, live, post) and Offseason modes driven by the season-phase algorithm.
8. Live Game Center and Game Details: score, clock, possession, down and distance, field graphic, timeouts, scoring plays, drives, play-by-play, box score, leaders, freshness and stale indicators.
9. News list (Bengals.com RSS primary, ESPN headlines secondary; headline, source, time, link only).
10. Offseason content: previous season, draft picks, key-dates timeline, "not announced" states.
11. Game-day weather line (Open-Meteo with attribution).
12. README, deployment runbook, data-source documentation, known limitations.

Deferred: push notifications, season calendar subscription (webcal), player profiles, historical matchups, playoff scenario calculator, stadium-day checklist, curated weekly coverage overrides.

## 14. Future development roadmap

| Phase | Scope | Notes |
| --- | --- | --- |
| 2. Design | Token sheet, component library, high-fidelity layouts for the nine screens listed in the brief, presented for review | Original art only |
| 3a. Core build | Items 1 to 8 of the MVP in small milestones, each demoable | First real live fixture recorded during a Bengals game |
| 3b. Content build | Items 9 to 12 | |
| 4. QA | Independent QA pass against the brief's test list with labelled fixtures for states that cannot be tested live | Mobile and desktop, offline, rate-limit and failure injection, mode transitions, time zones |
| 5. Launch prep | Source, README, free deployment instructions, data documentation, limitations, maintenance plan | |
| Later 1 | Webcal season subscription; richer post-game (win probability chart) | Both free |
| Later 2 | Opt-in Web Push (VAPID keys in Worker secrets, subscriptions in D1, cron fan-out) | iOS requires Home Screen install |
| Later 3 | Player profiles and season stats from nflverse; historical matchups | Free |
| Later 4 | Curated weekly regional coverage overrides; maintainer tooling | Manual |
| Later 5 | Playoff scenarios | Needs careful rules; free data |

Maintenance that recurs by design: refresh the network-to-streaming table and affiliate table each August; update `key-dates.json` as the NFL announces dates; re-record ESPN fixtures and re-run schema checks before each season.

---

## Feature feasibility matrix

Legend: **Full** = fully supported for free; **Partial** = partially supported for free; **Unavailable** = not available from verified free sources; **Manual** = dependent on manual updates; **Future** = potential future improvement.

| Feature | Status | Source and note |
| --- | --- | --- |
| Current record, AFC North position | Full | ESPN standings; nflverse backup for W-L |
| Next game, opponent, home/away, date, kickoff | Full | nflverse plus ESPN |
| TV network (national) | Full | ESPN `broadcasts` |
| Local broadcast: Cincinnati, Dayton, Lexington | Full (rule-based) | Home-market rule plus curated affiliates |
| Local broadcast: other markets | Partial | "Likely, unconfirmed" with official links; weekly overrides are Manual |
| Local channel number | Partial / Manual | Curated FCC-derived table; subchannels flagged "verify" |
| Streaming service per network | Full / Manual yearly | 2026 table |
| Confirmed vs unconfirmed coverage labels | Full | Rule engine |
| Countdown to kickoff | Full | Hidden when kickoff is TBD |
| Most recent result, recent performance | Full | nflverse, ESPN |
| Recent Bengals news | Full | Bengals.com RSS, ESPN headlines; headline and link only |
| Game Day auto-activation | Full | Schedule plus verified status |
| Pre-game: records, venue, where to watch | Full | |
| Pre-game: injuries and inactives | Partial | Injury report from nflverse and ESPN; inactives at T-90 only via ESPN roster status, to be verified live |
| Pre-game: recent matchup stats | Partial | nflverse historical results; detailed series stats are Future |
| Live score, quarter, clock, LIVE indicator | Full (ESPN gray area) | Verified status, not schedule |
| Possession, down and distance, field position | Full (ESPN gray area) | `situation` |
| Scoring plays, play-by-play, drives | Full (ESPN gray area) | Live shape to be confirmed on game day |
| Live team and player stats | Full (ESPN gray area) | |
| Timeouts remaining | Full (ESPN gray area) | Only on `situation`, not on competitors |
| Original field graphic | Full | Driven by `yardLine`, `possession`, `isRedZone` |
| Post-game: final, record, performers, scoring summary, team stats | Full | |
| Updated standings after a game | Full | ESPN refreshes within minutes |
| Delays, overtime, postponements, rescheduling | Full | Status fields plus date diffing |
| Offseason: previous season record and results | Full | |
| Offseason: countdown to next game or "not announced" | Full | |
| Offseason: NFL key dates | Manual | Curated JSON with announced/expected flags |
| Offseason: draft info and Bengals picks | Full | nflverse, ESPN core |
| Offseason: roster changes, trades, signings | Partial | ESPN transactions (gray area); nflverse roster diffs |
| Offseason: training camp info, preseason schedule | Partial | Preseason schedule from ESPN; camp dates Manual |
| Full schedule: pre, reg, post, prior seasons, byes | Full | Preseason from ESPN only |
| Status chips: completed, upcoming, live, postponed, canceled, TBD | Full | |
| Season switcher | Full | |
| Broadcast settings: ZIP, market, geolocation, time zone, clear | Full | Public-domain geo APIs; local storage only |
| ZIP to exact Nielsen market | Unavailable | Approximate plus picker instead |
| Where to Watch five-class card | Full / Partial | As in section 6 |
| Live tracker auto-refresh with rate respect and background pause | Full | |
| Last-updated and stale indicators | Full | |
| Standings: AFC North, pct, division record, highlight | Full | |
| Conference standings and playoff picture | Full / Partial | Seeds and clinch text from ESPN; scenario math is Future |
| Game details: quarter scores, stats, leaders, scoring, venue, broadcast, box score, PBP | Full (ESPN gray area) | |
| Current roster | Full | nflverse, ESPN |
| Player profiles and season stats | Future | nflverse weekly stats |
| Injury reports | Full | nflverse (official status and practice) |
| Historical season records | Full | nflverse back to 1999 |
| Game reminders | Future | Needs push |
| Add game to calendar (.ics) | Full | Client-side |
| Subscribe to season calendar (webcal) | Future (free) | Worker-served .ics |
| Push notifications | Future (free) | VAPID on Workers, D1 subscriptions; iOS needs Home Screen install |
| Historical opponent matchups | Future | nflverse |
| Playoff scenarios | Future | |
| Add to home screen, offline schedule, time zone auto-detect, Eastern toggle | Full | |
| No accounts, no database for users | Full | Local storage only |

Everything marked Full or Partial can be delivered with zero recurring cost. The only paid item anywhere in the plan is an optional custom domain, which is not required.

---

## Awaiting your approval

Please confirm the five decisions in section 0 (ESPN acceptance, proxy-first, public name, the two free accounts, scope confirmations) and any changes to the MVP list. Phase 2 (design system and layouts) starts on your go-ahead.

---

## Post-research update (2026-12-18)

After this report, a second survey looked for other live play-by-play sources, free or paid (`docs/research/live-pbp-providers.md` and `docs/research/live-pbp-public-endpoints.md`). No free source is both live and licensed for a published app. Consumer-app feeds that are reachable without a key (theScore, 365Scores, LiveScore) either forbid automated use or carry scores only. NFL.com and Next Gen Stats need a token. Sleeper and nflverse are clean but not live. Paid options start at about $6–40 per month (Highlightly, balldontlie GOAT, RealtimeSportsAPI, Tank01), and the official feed (Sportradar) is quote-only. The owner chose to build the MVP free-only: ESPN's undocumented endpoints behind the Cloudflare Worker proxy (server-side cache, game-aware polling, honest User-Agent, facts only), with nflverse as the schedule fallback. No paid provider was registered for or bought. The current state of the build is in `README.md` and `docs/FEATURES.md`.
