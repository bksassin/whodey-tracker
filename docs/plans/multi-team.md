# Plan: follow any NFL team (team picker)

Status: Phases 1 to 6 and the website part of Phase 7 are built on `multi-team` and on the preview (2026-12-23). Each phase needs Brandon's OK before it starts.
Written 2026-12-23.

## Goal

Someone who isn't a Bengals fan can pick their team and get the same app: same screens, design and
free setup, with their team's name, colors, division, games, alerts, radio and news. Bengals fans see
no change.

## Decided

- **Name: First Down** (2026-12-23). One app with a team picker (option A below); Who Dey Tracker
  stays as it is until this is ready. Checks so far: the old FIRST DOWN football-information
  registration (3826397) was cancelled in 2017; FIRSTDOWN PLAYBOOK (coaching software, class 9) is
  live, a different product in the same field; a small "First Down" iPhone app (Portuguese, updated
  yearly) exists. Google Play allows duplicate names; Apple doesn't, so an iPhone version would need
  e.g. "First Down: Team Tracker". Do a USPTO TSDR search for "first down" in class 9 before the
  store listing.
- **Icon:** our own color-band icon in the chosen team's colors (no logos). The Android app switches
  its home-screen icon when the team changes (activity-alias, 32 bundled icons; check the plugin is
  free and open source, or write it ourselves). An installed website keeps its install-time icon.
- **Firebase project:** `firstdown-app` (display name "First Down"), created 2026-12-23; site will be
  https://firstdown-app.web.app (`first-down` was already taken by someone else). This branch's
  `.firebaserc` points only at it, so a deploy from here can never reach Who Dey Tracker. Needs the
  Blaze plan (same card) and a $1 budget alert before the server can deploy. Still pointing at
  whodey-tracker.web.app until Phase 6: `SITE_URL` (src/lib/config.ts), share URL
  (src/ads/config.ts), VAPID subject (worker/push/webpush.ts, scripts/vapid-keys.mjs).
- **Separate:** built on branch `multi-team` in `../whodey-tracker-teams`. Preview on a second
  Firebase Hosting site with its own server function and no alert sender until Phase 3; Android test
  build with its own app id so it installs next to Who Dey Tracker. (Second site needs Brandon's OK.)

- **Everything follows the picked team** (Brandon, 2026-12-23): real team name on every screen (never
  "My Team"), news, standings and division, schedule, roster, odds and history, radio, home markets,
  alerts, colors, icon. Nothing Bengals- or Cincinnati-specific may reach another team's fans. Before
  release, walk every screen with several teams picked, including an NFC team.

## Found while checking Phase 1 (with teamId set to the Bears)

- Works: division, seeds, path line, magic numbers, root-for games, bracket.
- Phase 4: road-to-playoffs sentences mix names ("Every Bengals win" beside "Bears win"). The clinch
  line also reads oddly: "if Bears win or tie vs Packers or Bears lose vs Packers (if tiebreakers fall
  right)". Check the logic as well as the wording.

## Phase 2 notes (2026-12-23)

- `?team=<ESPN id>` on schedule, odds, odds-history, roster, injuries, news, live and pregame. Missing =
  Bengals; unknown = 400 before any upstream call. Team routes have the team in their cache key; season,
  standings, league games, bracket, live games, pregame and weather are shared.
- Checked live for all 32 teams: record matches the standings, 17 regular-season games, roster with
  starters and leaders, news, injuries, history since 1999 (Texans 2002). No errors; slowest 2.6 s.
- HTTP max-age now follows our own copy's remaining life. Before, browsers kept the schedule 15 min and
  standings 10 min, which defeated the one-minute re-checks after a final. Who Dey Tracker (main) still
  has that problem.
- Standings re-check every minute for up to 6 h after any team's kickoff once its game is final.
- Bengals.com news is only used for the Bengals; other teams get ESPN news until Phase 5.
- Left for later: past opponents that moved show under the old code (OAK, SD, STL) in odds history, so
  a Chiefs fan sees "OAK" and "LV" apart. Field names bengalsLine/bengalsScore mean "the team's".
- Seen once, not reproduced: Schedule was blank 4 s after opening it with the Bears set; the next seven
  loads took about 0.5 s.

## Phase 3 notes (2026-12-23)

- Each web subscription and Android token stores `teamId` (missing = Bengals, unknown = 400). The app
  re-sends it when the fan picks another team, and retries when back online if that failed.
- `gameAlerts` reads the league scoreboard once per tick, looks up each game that is on, and words
  every alert from both sides. State for all games is one Firestore doc (`alerts/games`), so a tick is
  one read; a doc per team could have passed the free 50,000 reads a day on a Sunday. The old
  `alerts/state` doc is read once if the new one is missing, so merging won't repeat an alert.
- Replayed all 16 Week 15 games at once: 32 of 32 teams correct, and the Bengals' 15 alerts are
  identical to Who Dey Tracker's sender.
- firstdown-app has its own database, VAPID keys (functions/.env, gitignored) and alert sender.
- When merging into Who Dey Tracker: run it outside game time. The Android app must send `teamId`
  (branch `android-app` has its own token code) before its users can follow another team.
- Not yet seen: a real alert on a real phone from this copy, and a full Sunday's running time.

## Team picker (2026-12-23, moved up from Phase 6)

- Settings "Your team" card and the first step of the welcome sheet use the same picker
  (src/components/team/TeamPicker.tsx): 32 teams by division, with search. Closing the welcome without
  picking leaves the Bengals.
- Saved data of other teams is kept (every key has the team), so switching back is instant.
- A switch restarts the open page (scroll, search text, open sections) and moves game alerts.
- "Clear saved data" now asks for the team again after the reload, and an alert subscription the
  settings don't know about is sent to the server again, so it can't stay on the old team.

## Phase 4 notes (2026-12-23)

- Accents: `TEAM_ACCENTS` in src/lib/teamColors.ts, put on the page by src/lib/accent.ts before the first
  render and on every switch. Tests check all 32 for 4.5:1 contrast and for distance from the win, loss,
  tie and live colors. Red teams use their gold, silver, orange or blue, because red already means a loss
  or "live". The Bengals' orange is unchanged.
- Wording: src/lib/teamWording.test.ts runs the text helpers for all 32 teams and scans the source for
  Bengals wording. New wording that names a team must take it from `useMyTeam()`.
- Where to watch: only the Bengals' TV area is known, so other teams never see "Confirmed local" or
  "Likely out of market", and radio shows the national options (`watchTables`). Phase 5 fills this in.
- Road to the playoffs (also ported to Who Dey Tracker, 23d18ba):
  - ESPN's official "eliminated" or "clinched" letter now wins over our cautious math (the Jets, Texans,
    Raiders and Buccaneers said "In the hunt" after being ruled out).
  - "Even winning out still needs 1 Lions loss" ignored that the Bears still play the Lions. The engine now
    proves what winning out does for each goal.
  - Results that need tiebreakers have their own line.
  - Same answers, faster (Patriots about 2.5 s to under 0.2 s on a desktop). In a week with 9 or more games
    that matter, tie results are no longer listed.
- Hosting: /roster, /odds, /learn, /privacy, /tip and /thanks were cached for an hour, so an update showed
  late there. Also ported to Who Dey Tracker.

## Phase 5 notes (2026-12-23)

- Local TV, radio and club news for every team; sources, rules and gaps in docs/research/team-media-2026.md.
- Only primary home markets are called "Confirmed local". Secondary markets are guaranteed road games only.
- Club news feeds are read only where the club's terms offer them (20 clubs, src/lib/clubSites.ts), and
  those terms forbid showing them with ads: turn the feeds off before ever turning ads on.
- Bengals.com's own terms don't offer its feed (also used by Who Dey Tracker). It stays, with photos: the
  owner reports the team said it's fine (Dec 23, 2026).
- Stations and radio change most summers: re-check every August.

## Phase 6 notes (2026-12-23)

- The app is First Down everywhere (config.ts APP_NAME and SITE_URL; appName.test.ts guards the rest).
- Kept on purpose, never shown: calendar event ids and two saved-setting keys with the old name.
- Icon: a 3D football rendered in code (scripts/make-team-icons.mjs; team colors the owner approved are in
  scripts/team-icons/colors.mjs; all 32 in football-3d-all-teams.png). Leather on grass until a team is picked.
  It follows the team in the header, tab, web alerts, the iPhone touch icon and a manifest per team
  (src/lib/teamIcon.ts). A home-screen icon keeps the colors it was added with; Chrome may update it later.
  The Android app's icon switch is Phase 7.
- The tip links are shared with Who Dey Tracker on purpose (the owner); since 2026-12-24 they should return to First Down's /thanks page.

## Phase 7 notes (2026-12-23)

The owner wants to use the Chrome version for now: no Android app or store work until they ask.

Done for the website:
- Nine screens for all 32 teams at 360 px, live data: nothing broken, blank or too wide; every mention of
  the Bengals on another team's screens is an opponent, a division rival, playoff math or a player's college.
- Replayed Packers v Dolphins (Week 15) as a Packers fan: /?replay=401873133 with the Packers picked.
- Real Chrome: installable, team manifest and icons load, Home, Schedule, Standings, Roster and Odds open offline.
- Fixed: the playoff magic number could be far too low, or a live team shown as out of reach, when rivals
  who still play each other can't all reach a win total (magic.test.ts). Also ported to Who Dey Tracker (2a6531c).

- Everyone has to pick a team (the owner's call): `teamPicked` in settings; until then only TeamGate shows and no team
  data loads. Then a how-to (tabs, how to change teams), football help and alerts. The how-to is also under More.
  Installs that still held the old Bengals default are asked once. Before a pick the app is grass green.
- Opening animation (the owner's idea; src/lib/opening.ts, Opening.tsx): first open fills the screen with all 32 logos, which become the football (5.4 s),
  later opens flip the team's logo into its football (1.9 s), nothing within an hour of last use, on direct links or with
  reduced motion. Tap skips; switch in Settings. Replay it with /?intro=full or /?intro=short.

- Real team logos in place of our badges, built into the app (public/logos, scripts/fetch-team-logos.mjs). The owner
  reports an OK from an NFL representative (2026-12-24); keep it in writing, Google Play may ask. Off switch:
  TEAM_LOGOS in src/lib/config.ts. The app icon and alerts stay our own footballs.
- Polish round (2026-12-24): full-screen moment when the followed team scores or wins (src/lib/moment.ts, preview with
  /?moment=touchdown or win), one split-color score panel on Home, Game Center and the game page, green field with
  team end zones, a story-size share picture for finals (src/lib/shareImage.ts, drawn on the phone), a team band on
  every page header.

First Down is the main app since 2026-12-24 (the owner). Who Dey Tracker stays live as it is.

Later, when they ask:
- Android app for First Down: own app id, sends `teamId`, icon switching per team, new APK.
- USPTO class 9 search, store listing and the $25 fee.
- Merge or keep apart from Who Dey Tracker.
- Still unseen: a real alert on a real phone (first chance Packers at Bears, Fri Dec 25, 1:00 PM EST).

## Decide first

1. **Name.** "Who Dey" only fits the Bengals, and the team rep's OK only covers the Bengals.
   - A. One app with a neutral name and a team picker (recommended if other fans will use it).
   - B. "Who Dey Tracker" stays the Bengals edition; other teams are separate editions built from the
     same code (each needs its own name, icon and store listing).
   The code work below is the same for A and B; only Phase 6 differs.
2. **When.** Off-season (after the Super Bowl) is safest: the alert sender and live pages change.
3. **Which teams first.** All 32 at once, or a few to start (radio and news data are per team).

## Where the Bengals are assumed today

- Team id `4` / `BENGALS_ID`: 26 source files, including the server's alert sender
  (`worker/push/watcher.ts`), roster, leaders and depth chart URLs (`worker/upstream/espn.ts`), odds
  and odds history adapters, playoff math (`src/lib/playoffs`), win chance, the field graphic and
  haptics.
- AFC North: 16 files (standings tab, Home record card, path line, mini standings).
- About 78 places in screen text say "Bengals".
- Cincinnati-only data: `src/data/radio.json` (700 WLW etc.), `src/data/home-markets.json`
  (Cincinnati, Dayton, Lexington), the in-market streaming note, and the news feed
  (`worker/upstream/rss.ts`, bengals.com).
- One accent color: `--color-stripe: #FB4F14` in `src/app.css`.
- App name, icon and install text in `vite.config.ts` (manifest) and the Android project.

Already team-neutral: ESPN scores, play-by-play, standings, schedule, rosters, odds; nflverse odds
history; weather and stadiums (all 32 in `worker/data/stadiums.ts`); TV market stations
(`affiliates.json` covers markets, not teams); the 32-team table with colors (`src/lib/teams.ts`,
`src/lib/teamColors.ts`); the bracket and league views.

## Phases

Build in a separate worktree (like the Android app), so the live site stays as it is until the end.

### Phase 1: one "my team" setting, still the Bengals (no visible change)
- Add `teamId` to settings (default `'4'`) and a `useMyTeam()` hook returning the team, its
  division and its colors.
- Replace every `BENGALS_ID` / `'4'` / AFC North use with the hook (client) or a `team` value
  (server). Rename `BengalsPath` etc. to neutral names.
- Tests keep passing with the Bengals as the default; add tests that run the same logic for another
  team (e.g. Steelers, an NFC team).
- Done when: the app looks exactly the same and no code says `'4'` outside the team table.
- Built: `teamId` setting (default `'4'`, unknown saved ids fall back), `teamProfile()` in
  `src/lib/teams.ts`, `useMyTeam()` in `src/hooks/useMyTeam.ts`, division/conference slices of the
  shared standings in `src/lib/myStandings.ts`, Standings `?view=division` (old `afc-north` links
  still work). Server functions take `teamId` (default `DEFAULT_TEAM_ID`); routes and cache keys
  unchanged. Left for later phases: "Bengals" screen text and the Bengals-only notes in
  `plainStandings.ts` / `glossary.ts` (Phase 4), radio, home markets and the bengals.com feed
  (Phase 5), API field names `bengalsScore` / `bengalsLine` / `favorite: 'bengals'` (wire format).

### Phase 2: server per team
- Every team-specific route takes `?team=` (schedule, odds, roster, leaders, depth chart, injuries,
  news, odds history, pregame). Saved copies are kept per team (`schedule:4`, `schedule:8`, ...).
  League-wide data (standings, league games, bracket, live games) stays shared.
- Reject unknown team ids before any upstream call.
- Free-tier check: worst case is 32x the saved copies for team routes; at current traffic that is
  still far under the limits. Re-check the Firebase usage page after launch.
- Done when: `/api/schedule?team=23` returns the Steelers' schedule, and no team means the Bengals
  (so old installed apps keep working).

### Phase 3: alerts per team
- Each push subscription stores its team. The alert sender (`gameAlerts`, every minute) checks every
  team with a game in progress and sends each team's alerts only to its fans. "Us" and "them" in
  alert text come from the subscriber's team.
- Two teams playing each other: each side gets its own wording.
- Existing subscriptions get team `4`.
- Done when: a test subscription for another team gets kickoff, score and final alerts in a replayed
  game, and Bengals subscribers get the same alerts as today.

### Phase 4: team colors and wording
- Accent color per team: a checked table of readable versions on the dark background (some teams'
  main color fails contrast, e.g. Raiders, Jets, Titans, Saints). Swap `--color-stripe` and its
  deep and glow variants at runtime. The orange-band icon stays the app icon.
- Screen text: "Bengals" becomes the team's name; Cincinnati-specific lines are reworded or moved
  into team data. Plain-English (New to football) text checked for each.
- Done when: every screen reads right for 3 test teams, and contrast checks pass for all 32.

### Phase 5: local data per team
- Radio: flagship stations for all 32 (from each team's own published radio network page; source
  noted per team, like `radio.json` today). Fall back to "Team radio network" + a link when unknown.
- Home markets: each team's home TV markets, so "Confirmed local" works for its fans.
- News: per-team feed. Check each source allows this use before adding it (the club sites share one
  platform with `/rss/news`; ESPN team news is the fallback). Thumbnails as today.
- Done when: every team has radio, home markets and news, or a clearly labelled fallback.

### Phase 6: picking a team and the name
- First open: a "Who do you follow?" step in the welcome sheet; Settings gets a team row.
  Switching team clears that team's saved data and re-syncs alerts.
- Option A: new neutral name, icon and store text; bengals-specific wording in About removed.
  Option B: build-time team setting producing a Bengals edition (unchanged) and other editions.
- Done when: a new install can pick any team, and an existing install opens on the Bengals with
  nothing to do.

### Phase 7: release
- Full test run, phone-size checks for several teams, replay a recorded game for a non-Bengals team.
- Deploy server first (old apps keep working because no team means Bengals), then the site, then a
  new APK.

## Rough size

Phases 1-2 are the biggest code change but mechanical. Phase 3 is the riskiest (live alerts).
Phases 4-5 are mostly data gathering and checking. Overall about the roster and bracket features
combined, plus the 32-team data work.

## Costs

No paid services. More saved copies on the server and more alert checks per minute on game days; both
stay in the free tier at this size. A Play Store listing for a renamed app or a second edition needs
the $25 developer account (one fee covers all apps) and your OK.

## Risks

- Alerts: a mistake sends the wrong team's alerts; mitigated by replay tests and doing it off-season.
- Data rights: confirm each team's news and radio source allows this use before adding it.
- Naming and trademarks: other teams' slogans are as protected as "Who Dey"; a neutral name avoids it.

## Android app (2026-12-24)

- Branch `first-down-android`, worktree `first-down-android`. App id `com.sassinsolutions.firstdown`. Website work goes to
  `multi-team` and is merged into this branch; never the other way unless the website should get it.
- Build: `npx vite build && npx cap sync android`, then `gradlew assembleDebug` in `android/` with JAVA_HOME set to Android
  Studio's `jbr` folder and ANDROID_HOME to the SDK. The APK is in `android/app/build/outputs/apk/debug/`.
- `android/app/google-services.json` is not in git: `npx firebase apps:sdkconfig ANDROID --project firstdown-app`.
- On Node 22.11 npm skips `@rolldown/binding-win32-x64-msvc` (it wants 22.12+): copy it from the whodey-tracker-teams
  worktree's node_modules after each install, or update Node.
- Icons: `node scripts/make-android-icons.mjs`. Sharing uses Android's share sheet (src/lib/nativeShare.ts).
- Not done: release signing key, Play listing, a launcher icon per team.
