# Features

Checklist of what the MVP actually contains, derived from the routes and components in `src/` (not from the plan). The list follows the core features in the brief and the MVP list in [PHASE1-RESEARCH-REPORT.md](PHASE1-RESEARCH-REPORT.md) section 13.

Legend: **Done** = implemented and reachable in the app. **Partial** = some of it is implemented. **Deferred** = not implemented.

Status as of 2026-12-18. Live-game items are implemented but have only been exercised with `?sim=` fixtures; the first real live check is Sunday 2026-12-20 (see [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md)).

## App shell and PWA

| Feature | Status | Notes |
| --- | --- | --- |
| Bottom tabs (phone) and left rail (desktop): Home, Schedule, Game Center, Standings, More | Done | `src/components/layout/AppShell.tsx`, `nav.ts`. Game Center tab shows a live dot during a game. |
| Tap the active tab to scroll to the top | Done | Tab bar and left rail; smooth unless reduced motion (UX audit N3, 2026-12-19). |
| Header location pill | Done | Shows the ZIP (phone) or market (desktop) when set; when not set it reads "Set" and opens the "Where do you watch?" sheet (audit P3). |
| Installable PWA (manifest, icons, service worker) | Done | `vite-plugin-pwa` in `vite.config.ts`; original icons in `public/icons/`. |
| Offline shell and offline data | Done | App shell precached; slow data cached by the service worker and persisted to IndexedDB for 7 days; offline banner. |
| Update prompt (no forced reload mid-game) | Done | `registerType: 'prompt'`, `UpdatePrompt.tsx`. |
| Page titles and live score in the tab title | Done | `useDocumentTitle` on every route ("Schedule · Who Dey Tracker"); game pages "KC at CIN · Week 14", live "CIN 17-13 KC · Q2 10:56", finals "FINAL CIN 30-20 KC". Game Center shows the live / final score the same way. App badge dot (`navigator.setAppBadge`) while a game is live, cleared on final or leaving the page (A9, N7, D2). |
| Manifest polish | Done | `short_name: "Who Dey"`, `orientation: "any"` (no portrait lock), `categories: ["sports"]`, shortcuts to Schedule, Game Center and Standings. No store screenshots (A10). |
| In-app install button / iOS install instructions | Deferred | Users install from the browser menu. |
| Unofficial notice in the footer and About | Done | `UnofficialFooter.tsx` on every page; the header chip was removed on 2026-12-18 by owner decision. |
| Sponsor / ad slot scaffold (house card, no ads served) | Done | `src/ads/`. Since 2026-12-19 the house card is a "Free and ad-free" share-the-app card (Web Share API, copies the link where sharing is unavailable; owner decision). Left rail under Settings (desktop), bottom of right rail (xl), end of page above the footer (phone). Hidden by `?ads=off`, Reduced data mode, or Settings > "Show the share-the-app card". See `src/ads/README.md`. |

## Home dashboard (`/`)

| Feature | Status | Notes |
| --- | --- | --- |
| Automatic mode switching: Regular Season, Game Day, Offseason | Done | `resolveDashboardMode()` in `src/lib/season.ts`. |
| Game Day sub-phases: pre-game, live, post-game | Done | Driven by live status, not by scheduled time alone. |
| Next game: opponent, home/away, date, kickoff in your time zone, countdown | Done | Countdown hidden when kickoff is TBD. |
| Next game betting line (information only) | Done | "Line: CIN -3.5 · O/U 55.5" on the next-game hero, game-day hero and Next up card; "Kickoff line" once ESPN has the closing line. Hidden by the setting. |
| Current record and division standing | Done | `RecordStrip`, `MiniStandings`. Streak reads "Won 1" / "Lost 2" (not "W1", which looked like Week 1); the last-5 pips show the opponent under each (audit H2, H3). |
| Most recent result | Done | `LastResultCard`. |
| Where to Watch card on the dashboard | Done | Regular season and pre-game. While live, a one-line version (network, local station, radio flagship) sits under the live hero (`WatchLine`, audit C6). |
| Pre-game: both teams' records, venue, where to watch, injury report | Done | `GameDayPregameHero`, `WatchCard`, `InjuryList`. |
| Pre-game: inactives | Deferred | Not available from the sources used. |
| Pre-game: recent matchup history | Deferred | |
| Live hero: score, clock, situation, freshness | Done | `LiveHero`. |
| Post-game: final, record, leaders, scoring summary, line score, updated standings, next game | Done | `PostGameHero` and live components. |
| Playoff pending ("matchup TBD") state | Done | `PlayoffPendingHero`. |
| News headlines | Done | Bengals.com RSS and ESPN; headline, source, time, link. |
| News thumbnails from both feeds (hotlinked, lazy, 16:9, "Show article images" toggle, off in Reduced data) | Done | Owner decision 2026-12-18. |
| Postponed / canceled banner | Done | For games within 10 days. Says a new date is not announced yet; it does not detect the rescheduled date. |
| Onboarding prompt to set location | Done | `OnboardingPrompt` ("Where do you watch?" sheet). Since 2026-12-19 it never opens by itself: the Where to Watch card's "Find my local channel" button and the header "Set" pill open it, so a shared link shows the page, not a sheet (audit O1). After "Skip for now" the card drops back to a quiet "Set your TV market" link. |

## Game Center (`/game-center`) and game details (`/game/:id`)

| Feature | Status | Notes |
| --- | --- | --- |
| Live score, quarter, clock, LIVE indicator | Done | |
| Possession, down and distance, ball position | Done | `SituationLine`. |
| Original field graphic | Done | `FieldPanel`, `FieldGraphic`; red zone highlighted. |
| Timeouts remaining | Done | From the core `situation` resource when the summary lacks it. |
| Last play | Done | |
| Scoring plays | Done | |
| Drives and play-by-play | Done | `DriveList` on the Plays tab. |
| Line score (quarter scores) | Done | |
| Leaders, team stats, player stats (box score) | Done | Summary and Box score tabs. |
| Win probability | Done | Shown only while a game is in progress. No chart. |
| "Updated … ago" freshness and stale/error indicators | Done | Amber after 90 s, red on error. |
| Adaptive polling, pause when hidden | Done | 20 s, 15 s red zone, 60 s breaks; 1/min from 30 min before kickoff. |
| Venue, kickoff, TV networks for upcoming games | Done | Game info card. |
| No game today: last game's box score and next game | Done | Game Center. |
| Odds card on game pages (open, close or current, moneylines, result vs the line for finals) | Done | `OddsCard` in `src/components/odds`. Information only, no sportsbook links. |
| "Line CIN -3.5" chip on the live scoreboard | Done | Only while live and not in a replay. |
| Game pages for the current and previous season | Done | |
| Sticky mini scoreboard while live | Done | `MiniScoreBar`: "KC 3 – 3 CIN · Q2 10:56 · 1st & Goal · KC 1" appears when the scoreboard scrolls away (IntersectionObserver), under the header in Game Center and under the section nav on game pages; overlay, no layout shift; tap to jump back; no motion with reduced motion (UX audit C2). |
| Clear result on finals | Done | W/L/T chip from the Bengals' side next to Final on the game page and Game Center scoreboard; losing score dimmed (also Home post-game hero); no "Updated … ago" on finals unless a fetch failed (G1, G2). |
| Back link on game pages | Done | "← Back" returns to where the fan came from (`useCanGoBack`); direct or shared links show "← Schedule" (N1, G7). |
| Scoring plays newest first while live | Done | Chronological on finals; small "Newest first" / "In order" caption (C3). |
| Tap "Updated … ago" to refresh now | Done | `FreshnessIndicator` `onRefresh` (44 px hit area, spinning icon while fetching), wired via `useLiveRefresh` on game pages, Game Center and the live hero (N2). |
| Scoring credited to the team that scored | Done | Worker `scoringPlaysFrom` uses ESPN `scoringPlay.team`, else the score change; drive chips read "CIN TD" / "KC FG" by scorer, so a defensive fumble-return TD on a KC drive shows as CIN (G6). |
| Odds card after the story on finals; no win probability on finished games in Game Center | Done | Final game pages: line score, scoring, leaders, team stats, then odds (G4). `FullGame` shows win probability only while live (G9). |
| Upcoming game page: countdown, TV line, Add to calendar; no empty tabs | Done | Hero shows "Kickoff in 1d 10h 50m" (ticks once a minute, every second in the final hour; hidden when kickoff is TBD), the TV network and local station, and an "Add to calendar" button (same .ics as Schedule). Box score and Plays tabs are hidden until kickoff; a hidden tab in the URL falls back to Summary. The "Kickoff conditions" card sits under the hero (A7, U1-U3, 2026-12-19). |
| Kickoff conditions card (upcoming games) | Done | `PregameCard` from `usePregame`: WMO-code icon, temperature, summary, "Feels like 43° · Wind 9 mph, gusts 18 · 0% rain" (snow wording for snow codes, humidity only at 70%+), venue line with roof and surface; "Forecast for 1:00 PM kickoff"; `weatherNote` instead for domes or games more than ~15 days out. Beside it (stacked on phones) the ESPN FPI pre-game win chance as a split bar, Bengals side orange, plus matchup quality. Credit "Weather data by Open-Meteo.com". Loading skeleton; renders nothing on error (B2, B3 half, 2026-12-19). |
| Kickoff weather teasers | Done | Home game-day hero: "51° Clear · Wind 9 mph · ESPN FPI: CIN 62%" linking to the game page (skipped when neither exists). Next-up card: "51° Clear forecast at kickoff" when the game is within 7 days. Final game pages: a compact "Conditions at kickoff" card (archive weather plus the pre-game FPI number) after the line score. |
| Share a final | Done | Share icon next to the Final chip: Web Share API ("Bengals 30, Chiefs 20 · Final" + link), else copies the link and flashes "Link copied" (`ShareButton`, D1). |

## Schedule (`/schedule`)

| Feature | Status | Notes |
| --- | --- | --- |
| Preseason, regular season, postseason | Done | Segmented control. |
| Season switcher | Done | Current season and the two before it. |
| Bye week row | Done | |
| Status chips: final (W/L, OT), live, TBD time, flex window, postponed, canceled | Done | |
| Times in your time zone, optional Eastern alongside | Done | |
| Add one game to calendar (.ics) | Done | Per-game button. |
| Download whole season (.ics) | Done | One file; does not update itself. |
| Subscribe to season calendar (webcal) | Deferred | The page says it is coming later. |
| Jump to next game | Done | Instant scroll to the next game, only when the URL has no `?week=`. |
| Keeps your place (`?week=`) | Done | The week in the middle of the screen is kept in the URL (replace, so Back doesn't step through weeks). Back from a game, reload or a shared link returns to that week instead of re-jumping (audit S2). Parsed in `src/lib/scheduleSearch.ts`. |
| Betting lines per game (information only) | Done | Upcoming: "Line CIN -3.5 · O/U 55.5" (current line). Past: "Close KC -1.5 · O/U 49.5" with a Covered / Missed / Push badge and Over / Under. Via ESPN (DraftKings). Hidden by Settings > "Show betting lines". |
| Season ATS and over/under record | Done | "ATS 7-6-0 · O/U 7-6" above the list, regular season and playoffs, once a final game has a line. |

## Standings (`/standings`)

| Feature | Status | Notes |
| --- | --- | --- |
| View switcher: AFC North · AFC · NFC · League | Done | Radio group with arrow keys; `?view=` in the URL (replace, not push), last choice kept in sessionStorage. |
| AFC North: W-L-T, pct, division record, streak, seed, Bengals highlighted | Done | |
| AFC and NFC by seed with playoff cut line, or by division (four tables) | Done | "By seed / By division" toggle; eliminated rows dimmed. |
| Playoff % column (ESPN FPI) | Done | Hidden when FPI is unavailable; "—" per team when null. |
| League view: all eight divisions | Done | 1 / 2 / 4 columns (phone / md / xl), AFC North outlined, abbr + record + playoff %, letter legend. |
| Playoff picture, AFC and NFC | Done | Two columns (stacked on phones): seeds 1–7 (bye tag on 1), "In the hunt", eliminated. Seeds from ESPN. |
| Road to the playoffs (Bengals only) | Done | `RoadToPlayoffs.tsx` + `useRoadToPlayoffs`: status chip, magic numbers (playoffs, division, bye) with rival and exact / at-most hint, this week's clinch scenarios, who to root for (6, then "Show all"), remaining games, ESPN FPI projection and odds. Computed in the browser by `src/lib/playoffs` (docs/PLAYOFF-ENGINE.md), once per data refresh. |
| Bengals path line on Home | Done | One line in the record strip (and the post-game hero) during the regular season, e.g. "4 seed · 1 up on Browns in the North · magic number 3 for a playoff spot"; links to Standings. |
| Clincher legend | Done | Only the codes that appear, plus Playoff %. |

## Where to watch

| Feature | Status | Notes |
| --- | --- | --- |
| National network per game | Done | From ESPN broadcasts. |
| Five classes: National, Confirmed local, Regional not confirmed, Likely out of market, Unknown | Done | `src/lib/watch.ts`. |
| Local station and channel for 8 footprint markets | Done | `src/data/affiliates.json`; "verify" rows flagged. |
| Streaming services per network (2026 table) | Done | Needs yearly refresh. |
| Radio (flagships, streaming rules) | Done | |
| Links to the official lookup and 506sports map | Done | |
| Exact Nielsen market from ZIP | Deferred | Not feasible with free data; nearest-market heuristic plus picker instead. |
| Weekly regional coverage overrides | Deferred | |

## Settings (`/settings`)

| Feature | Status | Notes |
| --- | --- | --- |
| ZIP code to TV market | Done | Via Zippopotam.us; marked approximate. Placeholder "5-digit ZIP" (was "45202", which looked prefilled). |
| Device location to TV market | Done | One-shot, coarse; marked approximate. |
| Pick market from a list | Done | Treated as certain. |
| Time zone (auto or chosen) and Eastern toggle | Done | |
| Clear all saved data | Done | Settings, cached data, reload. |
| Reduced data mode | Partial | Toggle is saved but not read by the polling code; it does hide the sponsor slot. |
| Show betting lines toggle | Done | Default on. Off hides every line, badge, record and card, and stops the `/api/odds` request. |
| Show the share-the-app card toggle | Done | Default on. Hides the house card everywhere. No ads are served either way. |
| No accounts; everything stored locally | Done | |
| Data sources | Done | One line linking to More > Data sources (the full list); the duplicate list and unofficial notice were removed from Settings (audit M2). |
| Test data picker (fixtures) | Done | Local development hosts only (localhost, 127.0.0.1, *.local); hidden on the deployed site since 2026-12-18. Settings > "Test data & replay" (`TestDataCard.tsx`). Lists every fixture with its description and opens `/?sim=<name>`; "Exit test data" returns to live data. Shown only on localhost / 127.0.0.1 / [::1] / *.local (same rule as the Worker). |
| Replay a finished game as if live | Done | Same card, so visible only on a local dev host since 2026-12-18 (the `?replay=` URL still works anywhere). Pick a finished game of the current season and a speed (2/5/15/30 s per play); opens Game Center in REPLAY mode. Real ESPN plays, time-shifted, labelled "REPLAY" in a banner (Pause/Resume, Slower/Faster, Exit replay) and on the scoreboard. See DATA-LAYER.md "Replay". |

## Game alerts (Web Push)

| Feature | Status | Notes |
| --- | --- | --- |
| Opt-in game alerts, no account | Done | Settings > Game alerts (`AlertsCard.tsx`, `/settings#alerts`). One anonymous push subscription per device; nothing else is sent. Also linked from More > Game alerts and the Get the app section. |
| Three alert types, saved instantly | Done | Kickoff reminder (30 minutes before), Every score (kickoff then each score, one notification that updates in place), Final score. Default all on; kept in `cg.settings.v1` and re-sent with the subscription on change. |
| Send a test, turn off | Done | Test is rate limited by the server ("Try again in a minute" within 60 s). Turn off removes the server record and the browser subscription. |
| States | Done | Server off ("Alerts aren't available right now"), unsupported browser, iPhone in Safari (add to Home Screen first, links to More > Get the app), notifications blocked (per-platform how-to), off, on. Pure helpers in `src/lib/push.ts` with tests. |
| Notification look and tap | Done | `public/push-sw.js` (imported into the Workbox worker): app icon, white band badge for the Android status bar (`public/icons/badge-96.png`, `scripts/make-badge-icon.mjs`). Tapping focuses an open app window and goes to the game, or opens one. |
| iPhone | Partial | iOS 16.4+ only, and only when opened from the Home Screen (Apple's rule). |
| Lock screen Live Activities, home screen widgets | Deferred | Need native iOS / Android apps; a web app cannot add them. |

## Offseason

| Feature | Status | Notes |
| --- | --- | --- |
| Previous season record and results | Done | `OffseasonHero`, `PrevSeasonResults`. |
| Countdown to next game, or "not announced" | Done | |
| NFL key-dates timeline with announced / not announced | Done | Curated `key-dates.json`. |
| Draft info and Bengals picks | Deferred | |
| Roster changes, trades, signings | Deferred | |
| Training camp dates | Partial | Only as a key-dates row (currently "Not announced"). |

## Odds history (`/odds`)

| Feature | Status | Notes |
| --- | --- | --- |
| Range chips (this season, last 5 seasons, since 2019, since 1999, playoffs only) | Done | `?range=` in the URL. Defaults to this season once it has 4 played games with a line, else the last 5 seasons. Only games with a closing line count. |
| Summary tiles: ATS, over/under, straight up as favorite and as underdog | Done | Pushes are not counted in percentages. |
| Splits (16 dimensions) | Done | `?split=`: home/away, favorite/underdog, spread size, division, overtime, opponent (AFC North first), stadium (2+ games), roof, surface, kickoff temperature and wind (domes count as indoors), month, day/time and primetime (Eastern), Bengals QB, head coach. Pure helper `src/components/odds/history/splits.ts` with tests. |
| Game log | Done | Newest first, 25 at a time with Show more; two-line rows on phones, a table on wider screens; More opens QBs, coaches, referee, stadium, surface, moneyline. |
| Links and setting | Done | More page row; "History since 1999" link in the Schedule ATS strip. With Show betting lines off the page still works and says so, with a link to Settings. |
| Source | Done | `/api/odds-history` (nflverse games.csv, CC-BY 4.0). Information only, no sportsbook links. |

## More (`/more`)

| Feature | Status | Notes |
| --- | --- | --- |
| About, unofficial notice, no-logos statement | Done | |
| Data sources list | Partial | Lists Open-Meteo (not used) and "US Census / FCC" for ZIP lookup (actually Zippopotam.us). Needs correcting in `src/lib/config.ts`. |
| How data freshness works | Done | |
| Fixture links (dev builds only) | Done | |
| Developer shortcuts: replay a finished game, test fixtures | Done | Whole section shown only on a local dev host since 2026-12-18. |

## Not started (deferred)

| Feature | Notes |
| --- | --- |
| Player profiles and season stats | nflverse planned. |
| Current roster, depth chart | |
| Historical opponent matchups | |
| Historical season records beyond the last three seasons | Schedule switcher shows three seasons. |
| Browser end-to-end and accessibility test suites | Unit tests only. |
