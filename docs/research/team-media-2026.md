# Local TV, radio and news for all 32 teams (checked December 23, 2026)

The Bengals' own research is in broadcast-and-local-markets.md. This file covers the other 31 teams.

## Home markets (src/data/team-media.json `homeMarkets`)

- Only a team's **primary** market is listed (Green Bay has two: Green Bay and Milwaukee). The NFL
  requires stations there to carry all of the team's games on their network.
- **Secondary** markets must carry only the team's **road** games, so they are left out: the card would
  otherwise promise home games that a station may skip.
  - WKMG Orlando, Nov 2024, on being a Jaguars secondary market: https://clickorlando.com/sports/2024/11/14/heres-why-wkmg-tv-cannot-air-the-miami-dolphins-game-this-sunday-nov-17-2024
  - Wikipedia: "NFL on American television", "NFL television blackout policies".
- The same rule applies to the Bengals' Dayton and Lexington (src/data/home-markets.json): guaranteed for
  road games only, by these sources. Not changed yet.
- Secondary markets with a stated source, for a later "road games guaranteed" note: JAX Orlando; DET
  Lansing, Flint-Saginaw, Toledo; BUF Syracuse, Rochester, Erie; BAL Washington, Harrisburg; CLE Columbus,
  Youngstown, Toledo; PIT Youngstown; NE Providence; NYG Albany; SF Sacramento; LAC San Diego; NO Baton
  Rouge; MIA West Palm Beach; CAR Greensboro, Raleigh-Durham.

## Stations (src/data/affiliates.json)

- 48 markets, 192 rows. 183 agree in both the FCC per-station data and Wikipedia; the rest rest on
  Wikipedia plus the station's site or press. `verify: true` marks subchannel and low-power rows.
- Recent switches included: Miami ABC to WSVN 7.2 (Aug 2025), Atlanta CBS to WUPA 69 (Aug 2025),
  Albuquerque CBS to KOAT 7.4, Birmingham CBS to WVTM 13.4, Greenville CBS to WYFF 4.3 (all Aug 2026),
  St. Louis ABC to KMOV 32.1 (Sep 2026). Re-check every August.

## News (src/lib/clubSites.ts)

- Every club publishes `https://www.<club>/rss/news` in the same format as Bengals.com.
- 20 clubs' terms of use have the "Modular Content" clause: content the club provides "via an RSS feed or
  similar technology" for other sites and services. Conditions: no edits, credit the club, never next to
  advertising or commercial content, remove within 24 hours if asked. The app reads those feeds.
- ATL, BUF, CLE, IND, JAX, MIA, NE, NYJ, TB, TEN, WSH: no such clause was found (for ATL and JAX no website
  terms page was found at all), so ESPN's team news only. BUF, NE and TEN rule out automated reading.
- **Bengals.com** has no such clause either: its terms bar robots and allow text-only links. The feed was
  added earlier on the strength of NFL.com's terms. The owner
  asked the team and reports they said it's fine (Dec 23, 2026; nothing in writing on file), so it stays.

## Radio (src/data/team-media.json `flagships`, one source per team in `radioSource`)

- All 31 come from a 2026 page on the club's own site (weekly "how to watch" guides or releases).
- Changed for 2026: BUF from WGR 550 to 97 Rock (WGRF); HOU to 95.7 The Fan with 610 AM (100.3 dropped).
- NYG: 660 AM is second because it drops the Giants when a Yankees game overlaps.
- LAR: 93.1 JACK FM is left out (named in one club release, but not in the weekly guides).
- GB: the flagship is in Milwaukee, so Green Bay's own WIXX is listed too.
- Re-check every August.
