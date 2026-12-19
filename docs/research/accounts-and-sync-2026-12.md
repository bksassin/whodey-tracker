# Accounts and sync: what would a login be for?

Research date: 2026-12-19. Scope: Who Dey Tracker as it is today (Firebase Hosting + one Cloud Function on Blaze, settings in localStorage via `src/store/settings.ts` key `cg.settings.v1`, cached data in IndexedDB, no accounts, no analytics). The brief says accounts must never be required. Pricing and limits below were checked against Firebase and Google Cloud pages on this date (sources at the end); legal notes are general guidance, not legal advice.

## Short answer

Almost nothing this app does today needs an account. Settings are about ten small fields, and the only one that is mildly personal is `zip`. Most "account" features can be done on the device, with a share link or a QR code. The one feature that really needs a shared server-side identity is a **friends pick'em against the spread with a leaderboard**. Even that works with **invisible anonymous accounts** plus an invite link. Real sign-in (Google or email link) only earns its keep when someone wants their picks back on a new phone.

Recommended order: (0) local features and QR settings transfer, no backend; (1) Web Push with no accounts; (2) pick'em with anonymous auth, only if friends actually want it; (3) optional Google or email-link sign-in, only to recover or move an anonymous identity.

## 1. What an optional account would enable

Value is to a typical Bengals fan using this app (1 = nice to have, 5 = reason to install). Complexity: S = 1-2 days, M = 3-5 days, L = 1-2 weeks, for a solo developer on this codebase.

| Idea | Value | Needs an account? | No-account way | Complexity |
| --- | --- | --- | --- | --- |
| Settings sync across devices | 2 | No. Settings change rarely and are tiny. | One-time "Send settings to another device": QR code or link carrying the settings in the URL fragment; export/import JSON as a fallback. | S |
| Push preferences that follow the user | 2 (push itself is 5) | No. Push subscriptions are per device and per browser anyway, so each device subscribes and keeps its own preferences. | Firestore doc keyed by a random subscription id (section 2). | M to L (push itself) |
| Pick'em / predictions vs the spread among friends | 4 for a friend group, 1 alone | Yes, some identity, but **anonymous auth is enough**. Picks must be stored on a server and locked at kickoff by the server. | Strictly local picks with a shareable "my picks" card work for bragging but not for a leaderboard. | L |
| Friends leaderboard of ATS picks | 4 (same group) | Same as pick'em; it is the same feature. | None that you can trust. Scores you report yourself can be faked. | Included in the row above |
| Shared watch-party planning | 2 | No. | Share a link to `/game/:id` plus the existing .ics "add to calendar" button and the Where to Watch card. The Web Share API opens the phone's share sheet. Use whatever chat the group already has. | S |
| Personal notes or ratings per game | 2 | No. | IndexedDB per game id, included in export/import. | S |
| "My attended games" log | 3 (fans like "they're 5-1 when I'm there") | No. | Local list of game ids plus a computed record. Shareable as a card. | S |
| Saved share cards (final score, record, my picks, attended record) | 3 | No. | Draw the card in the browser on a canvas, then share it as an image with the Web Share API or download it. Nothing is stored. | M |
| Cross-device replay position | 1 | No. | Replay is dev-only now. Put the position in the `?replay=` URL if it is ever wanted. | Skip |

Takeaway: one row out of eight truly needs a server-side identity.

## 2. Account-free alternatives

### 2.1 Web Push without accounts

- How it works: the browser subscribes with your VAPID public key and gets a push endpoint. The app stores `{endpoint, keys, prefs, tz}` in a Firestore doc whose id is a random UUID kept on the device. A scheduled function sends pushes. You can send directly with the `web-push` npm package and VAPID; FCM is optional. FCM is free, but it adds its SDK and a Firebase Messaging service worker that would run alongside Workbox.
- Preferences: offer presets, because the fan-needs research found people hate spam and forced opt-in. Options: "Final score only", "Kickoff reminder + final", "Scoring plays", "Injury report / inactives". Always opt-in, never prompt on first load.
- Sender: one scheduled Cloud Function that runs only in game windows, for example every minute from 30 minutes before kickoff to the final. It reuses the existing ESPN client and cache, diffs the state, and fans out to subscribers. That is about 300 invocations per game, a few thousand a season, against 2M free invocations a month. Cloud Scheduler gives a few jobs free per billing account; one job is enough. Prune any subscription that returns 404 or 410.
- Firestore cost: one write per subscribe or preference change, plus reads of every subscriber per push (20 friends x about 10 pushes a game is 200 reads, against 50K a day free). Effectively $0.
- iOS: push needs iOS/iPadOS 16.4+ and the app added to the Home Screen. Subscribing from a Safari tab is impossible. Show a "Add to Home Screen first" hint on iOS. Declarative Web Push (iOS 18.4+) is optional; keep the service-worker `push` handler for Chrome, Edge and Firefox.
- Security rules: clients may `create`, `update` and `delete` only `pushSubs/{id}` where they hold the id, with schema and size checks. No `list`. Only the function (Admin SDK) reads the whole collection.

### 2.2 "Sync with a code"

Two options. Prefer A.

- **A. Zero backend (recommended):** encode the settings as base64url JSON in the URL **fragment**, for example `https://<host>/import#s=eyJ0aW1lWm9uZSI6...`, and show it as a QR code. The fragment is never sent to the server. The payload is under 400 bytes, so the QR stays small. The receiving device shows "Apply these settings?" before writing anything. Leave out `zip`, or ask before sending it; `marketId` is enough. It also works for sending a friend "my setup" (TV market, time zone).
- **B. Short code via Firestore (only if A is not enough, for example to move notes and attended games that are too big for a QR):** device A writes `syncCodes/{code}` with `{payload, expireAt: now + 10 min}` and shows a 6-word code (66 bits from a 2048-word list, so it cannot be guessed) or a QR. Device B does a `get` by id, applies the payload, and deletes the doc. A Firestore TTL policy on `expireAt` cleans up leftovers. TTL deletes are billed as normal deletes (20K a day free) and usually run within 24 hours, so rules must also refuse reads after `expireAt`. Rules: `create` only if `expireAt <= request.time + duration.value(15,'m')` and the payload is under 8 KB; `get` only if not expired; no `list` and no `update`.

### 2.3 Export/import JSON

Do it regardless. "Download my data" writes `whodey-tracker-backup.json` (settings, notes, attended games, local picks) and "Import" reads it back after a confirm step. It is the honest privacy story ("your data, your file"), and it works offline and on every platform.

### 2.4 URL-encoded settings

This is the same mechanism as 2.2 A. Use the fragment, not the query string. A query string reaches Hosting logs, and the safety rule is to never put personal data in query strings.

## 3. If accounts are added later

### 3.1 Firebase Auth options

- **Anonymous auth (invisible accounts):** one call on first use of a feature that needs it, with no UI. The uid lives in that browser's IndexedDB. It can later be upgraded with `linkWithCredential` / `linkWithPopup` (Google or email link) and keep the same uid and data.
- **Google sign-in:** free, one tap, works in PWAs. Use `signInWithRedirect` carefully on iOS standalone PWAs; test popup versus redirect on an installed iPhone.
- **Email link (passwordless):** no passwords to store. Limit: **5 emails a day on Spark, 25,000 a day on Blaze**; Blaze is fine.
- **Sign in with Apple: avoid.** Setting it up needs a paid Apple Developer Program membership (US$99 a year), which breaks the $0 goal. Apple's rule that apps offering third-party login must also offer Sign in with Apple applies to App Store apps, not to a PWA.
- **Phone/SMS:** skip. It is billed per SMS after the first 10 a day.

### 3.2 Pricing and free tiers (checked 2026-12-19)

| Item | Free allowance | Note |
| --- | --- | --- |
| Firebase Auth with Identity Platform, Tier 1 (email, social, anonymous) | 50,000 MAU a month | Anonymous users count as MAU **unless automatic clean-up is on**. Inactive users are stored free. |
| Legacy Firebase Auth (not upgraded) | No MAU charge listed for email, social or anonymous | Fine at this scale. Upgrading is needed only for extras such as anonymous auto-clean-up, blocking functions and MFA. |
| Anonymous auto-clean-up (Identity Platform) | Deletes anonymous accounts **older than 30 days** | **Do not turn it on** if anonymous users hold a season of picks. Either leave it off, or require linking to Google or email before joining a league. |
| Sign-up rate limit | 100 new accounts per hour per IP | Fine. A watch party on one Wi-Fi network will not hit it. |
| Cloud Firestore | 1 GiB stored, 50K reads, 20K writes and 20K deletes a day, 10 GiB egress a month | A 20-person league is a few hundred operations a week. |
| FCM | No charge | |
| Cloud Functions (Blaze) | 2M invocations, 400K GB-s and 200K CPU-s a month | |

Keep the $1 budget alert. A runaway listener (for example `onSnapshot` on a whole collection on every page) is the realistic way to spend money. Use one-off `get` calls and cache the leaderboard.

### 3.3 Legal and UX changes needed before any server-side user data

- **Privacy policy page** (More > Privacy), in plain language: what is stored (anonymous id, display name, picks, push endpoint), where (Google Firebase, US region), why, how long, how to delete, and a contact. It is needed even for push alone, because a push endpoint is a device identifier.
- **Deletion in the app, not by email:** "Delete my data" removes the Firestore docs and the auth user (`user.delete()`, re-authenticating if needed) and clears local storage. Also publish a web URL that explains deletion. Apple (guideline 5.1.1(v)) and Google Play require in-app deletion for listed apps. A PWA is not bound by those rules, but it is the norm friends will expect, and the app would need it anyway if it were ever wrapped for a store.
- **GDPR basics, if anyone in the EU or UK might use it:** collect the minimum; lawful basis is that the user asked for the feature (contract) or consented (push); honour access and deletion requests (export plus delete covers both); accept Google's data processing terms in the Firebase console; no tracking, analytics or third-party SDKs. US state privacy laws such as the CCPA have revenue and user thresholds a free hobby app will not meet.
- **Age:** state that leagues and accounts are for ages 13+ (COPPA). The app is not aimed at children.
- **Pick'em wording:** keep it "predictions, for bragging rights", with no stakes, prizes, entry fees or sportsbook links, to fit the "information only, no betting calls to action" rule in the README. This is an owner decision to record in the brief.
- **UX:** never gate existing features behind sign-in. A sign-in button appears only inside the pick'em area and in Settings > "Use on another device". Accounts are never required.

### 3.4 Firestore security rules sketch (stage 2)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function signedIn() { return request.auth != null; }
    function isMember(lid) { return exists(/databases/$(db)/documents/leagues/$(lid)/members/$(request.auth.uid)); }

    match /users/{uid} {                       // display name only
      allow read, write: if signedIn() && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['displayName','createdAt'])
        && request.resource.data.displayName is string
        && request.resource.data.displayName.size() <= 24;
    }
    match /leagues/{lid} {
      allow get: if signedIn();                 // via invite link (lid is a random id)
      allow create: if signedIn() && request.resource.data.ownerUid == request.auth.uid;
      match /members/{uid} {
        allow read: if signedIn() && isMember(lid);
        allow create, delete: if signedIn() && request.auth.uid == uid;
      }
      match /picks/{pickId} {                  // pickId = uid + '_' + gameId
        allow read: if signedIn() && isMember(lid);
        allow create, update: if signedIn() && isMember(lid)
          && request.resource.data.uid == request.auth.uid
          && pickId == request.auth.uid + '_' + request.resource.data.gameId
          && request.resource.data.side in ['CIN','OPP']
          && request.time < get(/databases/$(db)/documents/games/$(request.resource.data.gameId)).data.kickoff;
      }
    }
    match /games/{gameId} { allow read: if true; allow write: if false; }  // kickoff and closing spread, written by the function
    match /pushSubs/{id}  { allow create, update, delete: if true /* plus schema checks */; allow read: if false; }
  }
}
```

The function, which already fetches odds, writes `games/{id}` with the kickoff time and the closing spread, and grades picks after the final. Clients never write results. The pick doc id makes it one pick per user per game. Hiding other members' picks until kickoff needs either a "reveal" step in the function or a separate `revealedPicks` collection; that is a v2 nicety.

### 3.5 What NOT to store server-side

ZIP code, device location, the TV market (it stays local), real names, email (beyond what Firebase Auth keeps for email-link users), birthdays, contacts, IP addresses in your own collections, browsing or viewing history, attended-games logs and notes (keep them local), anything about money or wagers, and analytics events. Do not enable Google Analytics for Firebase.

## 4. Recommended staged path

| Stage | What | Identity | Effort | Running cost |
| --- | --- | --- | --- | --- |
| 0. Now | Export/import JSON; "Send settings to another device" QR and fragment link; "My games" attended log with an "I was there" record; per-game notes and rating; share cards (canvas + Web Share). All local, included in "Clear all saved data". | None | 3-5 days total | $0, no backend change |
| 1. Next | Web Push with presets (kickoff reminder, final, scoring plays, injury report); Firestore `pushSubs`; one scheduled sender for game windows; iOS Home Screen hint; privacy page; "Turn off notifications and delete my subscription". | None (random subscription id) | 5-8 days | $0 |
| 2. Only if 5+ friends ask | Pick'em vs the closing spread: leagues by invite link, display name only, picks locked at kickoff by rules, graded by the function, season leaderboard, share card of standings. | Anonymous auth, invisible. Auto-clean-up **off**. | 1.5-2 weeks | $0 at friends scale |
| 3. Only if people lose picks when changing phones | "Keep my picks on other devices": link the anonymous account to Google or an email link; in-app account deletion; privacy page update; 13+ note. | Optional real sign-in (Google, email link). No Apple, no SMS. | 4-6 days | $0 (Blaze: 25K email links a day) |

### Go/no-go checklist (use before stages 2 and 3)

- [ ] At least 5 real people (not hypothetical) said they would use it this season.
- [ ] It cannot be done with local storage, a share link or a QR code (re-check section 1).
- [ ] Every existing feature still works signed out and offline. Nothing is gated.
- [ ] The privacy page is written and linked from More and from the sign-in or join screen.
- [ ] In-app "Delete my data" works end to end (Firestore docs, auth user, local storage) and is tested.
- [ ] Security rules are written, run in the emulator with deny tests (another user's picks, edits after kickoff, `list` on `pushSubs`), and deployed.
- [ ] The $1 budget alert is set; no `onSnapshot` on whole collections; Analytics stays off.
- [ ] No ZIP code, location, email or IP addresses in app collections (section 3.5).
- [ ] Pick'em copy has no stakes or prizes and no sportsbook links; the owner signs off on the wording in the brief.
- [ ] The owner is willing to answer deletion and data requests and to keep the function running for a whole season. If not, stop at stage 1.

## Sources

- Firebase pricing: https://firebase.google.com/pricing
- Identity Platform pricing (Tier 1 50K MAU, anonymous users and clean-up, SMS): https://cloud.google.com/identity-platform/pricing
- Firebase Auth limits (email link 5/day Spark, 25K/day Blaze; 100 accounts/hour/IP): https://firebase.google.com/docs/auth/limits
- Anonymous auth, linking, and 30-day auto-clean-up: https://firebase.google.com/docs/auth/web/anonymous-auth
- Firestore TTL policies (billed as deletes, usually within 24 h): https://firebase.google.com/docs/firestore/ttl
- Web Push for Home Screen web apps on iOS 16.4+: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Declarative Web Push (iOS 18.4): https://webkit.org/blog/16535/meet-declarative-web-push/
- Fan needs (notification complaints, quiet presets): docs/research/existing-apps-and-fan-needs.md
