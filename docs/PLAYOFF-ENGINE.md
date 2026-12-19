# Playoff engine ("Bengals road to the playoffs")

`src/lib/playoffs/` is a pure TypeScript module (no DOM, no fetch). It takes regular-season results and answers: has the focus team clinched anything, what are its magic numbers, how can it clinch this week, and who should fans root for. It is built for one focus team (the Bengals) but works for any team.

## API

```ts
import { roadToPlayoffs, conferenceSeeds } from '@/lib/playoffs'

roadToPlayoffs(input: EngineInput): RoadToPlayoffs
conferenceSeeds(input: EngineInput, conference: 'AFC' | 'NFC'): SeedRow[] // "if the season ended today"
```

### Input (`types.ts`): the engine's own shape; the UI adapts API data to it

```ts
interface EngineTeam  { id; abbr; conference: 'AFC'|'NFC'; division: 'East'|'North'|'South'|'West'; name?: string /* "Steelers", used in text */ }
interface EngineGame  { id; week; homeId; awayId; homeScore: number|null; awayScore: number|null; final: boolean } // regular season only
interface EngineInput { season; teams; games; focusTeamId /* '4' */; currentWeek; wildCards?: number /* default 3 */ }
```

A game counts only when `final` is true and both scores are numbers. Games with unknown team ids are dropped. The list should hold the **whole** regular season, played and unplayed, for all 32 teams (`/api/league-games` has it). The engine cannot see a game that is missing from the list.

### Output (`RoadToPlayoffs`)

| Field | Meaning |
|---|---|
| `status` | `clinched-bye` > `clinched-division` > `clinched-playoffs` > `alive` / `eliminated`. Each stricter value implies the lesser ones. |
| `playoffStatus`, `divisionStatus`, `byeStatus` | `clinched` / `alive` / `eliminated` for each prize separately. |
| `magic` `{ playoffs, division, bye }` | Focus-team wins plus losses by `magicRival.*` needed to clinch. A head-to-head win counts twice. `null` when clinched or impossible. |
| `magicExact` | `true` when the number came from exact enumeration (the two-team division race). Otherwise it is the tiebreaker-free "cannot be caught" bound. |
| `thisWeek` | `canClinchPlayoffs/Division/Bye`, `canBeEliminated`, `scenarios`, and `gamesConsidered` (the games that were enumerated). |
| `thisWeek.scenarios[]` | `{ outcome: 'playoffs'|'division'|'bye', conditions: Condition[], certain }`. Conditions within a scenario are ANDed; separate scenarios are alternatives (OR). `Condition = { gameId, needs: 'homeWin'|'awayWin'|'tie'|'homeWinOrTie'|'awayWinOrTie', text }`, for example "Bengals win at Panthers" or "Patriots lose or tie at Chiefs". |
| `rootFor[]` | `{ gameId, prefer: 'home'|'away'|'tie-ok', tieAlsoHelps, reason }` for this week's other relevant games. `tie-ok` appears only when the winner makes no difference but a tie helps. |
| `remaining[]` | The focus team's unplayed games: `{ gameId, week, opponentId, home }`. |
| `seedIfEndedToday` | Seed under the implemented tiebreakers, or `null` if outside the top 7. |
| `notes[]` | Plain-English caveats to show near the numbers. |

## How it decides

**Win bounds.** For every team, `min` is wins so far (a tie counts as half a win) and `max` is `min` plus its unplayed games. The focus team's floor is its own `min`, assuming it loses out.

**Two modes.**
- *Strict* never relies on a tiebreaker. A rival that can merely **tie** the focus team counts as able to finish ahead. Every clinch the engine reports comes from strict mode (`certain: true`).
- *Lenient* lets every such tie break the focus team's way. An outcome that clinches only in lenient mode is reported with `certain: false`. The UI should label it "depends on tiebreakers".

**Division.**
- No division rival can reach the floor: clinched.
- Exactly one rival can reach it (a two-team race): the engine enumerates every outcome of both teams' unplayed games. That is at most 8 games with four weeks left: 3^n with ties when n ≤ 7, otherwise 2^n. Equal records go through the division tiebreakers. Head-to-head, division record, common games and conference record depend only on these two teams' games, so they are exact. Strength of victory and strength of schedule depend on other games and count as unresolved. The division magic number here is exact: the smallest m such that every outcome with (focus wins + rival losses) ≥ m gives the focus team the title.
- Two or more rivals: the bound only, with the magic number counted against the rival with the most possible wins.

**Playoff spot.** The focus team misses only if it does not win its division AND `wildCards` (3) non-division-winners finish ahead of it.
- In each division, the number of teams that can reach the floor *at the same time* is computed by enumerating the games they still play against each other (≤ 7 games, ties included). Games against anyone else are assumed won.
- At most that number minus one of them can be non-winners, because the winner has the most wins.
- If the total is below 3, the spot is clinched.
- This ignores head-to-head games between rivals in different divisions and all tiebreakers, so it is conservative: it can announce a clinch later than the NFL, never earlier.
- The playoff magic number is counted against the "key rival": the best team still able to reach just below the smallest floor that would clinch.

**Bye (seed 1).** Clinched when no other conference team can reach the floor. The magic number is counted against the conference team with the most possible wins.

**Elimination** is always strict:
- *Division*: a division rival's current wins exceed the focus team's maximum.
- *Bye*: any conference team's current wins exceed that maximum.
- *Playoffs*: division elimination, plus at least 3 non-winners whose current wins already exceed that maximum. This is conservative: the NFL can eliminate a team a week earlier through tiebreakers. For example, the 2026 Week 15 Ravens path "Patriots win AND Browns win/tie" is not detected.

**This week's scenarios.**
1. Pick this week's unplayed games that involve the focus team, or any same-conference team whose maximum reaches the floor. In Week 15 of 2026 that is 7–10 games.
2. Enumerate every outcome: 3^n with ties when n ≤ 9, otherwise 2^n, capped at the 14 most relevant games.
3. For each outcome, run the strict and lenient clinch tests for the rest of the season.
4. The truth table is simplified into readable AND/OR conditions by a small multi-valued Quine–McCluskey-style cover (`dnf.ts`). Each game is restricted to win, loss, tie, "win or tie", "loss or tie", or anything. The focus team's own game is generalised last, so it stays explicit.
5. Each result is also run through a playoff-elimination check, which sets `canBeEliminated`.

**Root for.** For each other enumerated game, the engine applies each result alone and compares this vector in order:
1. playoff magic number
2. division magic number
3. bye magic number
4. number of conference teams that can still reach the floor
5. the same count within the division
6. "pressure": the total of how far those teams can get past the floor

The `reason` describes the first difference. For example: "A Patriots loss makes the Bengals' playoff magic number 2 instead of 3."

## Tiebreakers implemented (`tiebreakers.ts`)

These follow the NFL text at nfl.com/standings/tie-breaking-procedures (2024+ rules).

- **Division, 2 clubs:** head-to-head, division record, common games, conference record, strength of victory (SOV), strength of schedule (SOS).
- **Division, 3+ clubs:** the same steps, with head-to-head as the combined record among the tied clubs. If two clubs remain after others are eliminated, the procedure restarts at step 1 of the two-club format. If three or more remain, it moves on to the next step.
- **Wild card / seeding, 2 clubs from different divisions:** head-to-head (if they played), conference record, common games (minimum 4), SOV, SOS.
- **Wild card, 3+ clubs:** first, all but the highest-ranked club in each division are eliminated (using the division tiebreakers). Then: head-to-head sweep (one club beat each of the others, or one lost to each), conference record, common games (minimum 4), SOV, SOS.
- After one club is picked, the rest restart at step 1.
- Division winners are seeds 1–4, ordered by record and the wild-card procedure. The other clubs follow, and the first three are the wild cards.

**Not implemented:** combined ranking in points scored/allowed (conference and league), net points in common games, net points, net touchdowns, coin toss.
- A tie that survives SOS is *unresolved*. `conferenceSeeds` marks it `unresolvedTie` and orders those clubs alphabetically.
- The clinch math treats it as not clinched in strict mode and clinched in lenient mode.
- In clinch math (`requireComplete`), SOV and SOS are unresolved whenever any game of the season is unplayed, because they depend on games outside the branch being examined. For "if the season ended today" they are computed from games played so far.

## Complexity

With n = relevant games this week (≤ 14), T = teams (32), G = games (272):
- The current-week enumeration does 3^n (n ≤ 9) or 2^n branches. Each branch costs O(G) for the bounds, plus a per-division enumeration of the rivals' head-to-head games (≤ 3^7, usually 1–9 outcomes).
- The two-team exact race adds 3^8 at most. It is cached per model, keyed by the two teams' results, so it runs once per distinct outcome of their games this week.
- Measured on the 2026 Week 15 data (Node, laptop): Bengals ~0.2 s, Bills/Jaguars ~1.7 s (more teams within reach, so more games). Run it once per data refresh, or in a worker if needed.
- The rest of the season is never enumerated league-wide. "Cannot be caught" bounds replace that.

## Validation (2026 Week 15)

`engine.week15-2026.test.ts` runs the engine on the nflverse 2026 regular season (`__fixtures__/games-2026-week15.csv`, fetched 2026-12-19, so Thursday's SF 31, LAC 21 is final). It compares the results with the published scenarios:
- Bleacher Report, "NFL Playoff Picture 2026-27: Bracket, Clinching and Elimination Scenarios Week 15" (Dec 15 2026)
- ClutchPoints, "How Bills, Jaguars, Panthers can clinch division titles in Week 15" (Dec 15 2026)

| Team | Published | Engine (`certain` scenarios) |
|---|---|---|
| Bills, AFC East | Win/tie vs. Bears, OR Patriots loss/tie vs. Chiefs | identical |
| Jaguars, AFC South | Win/tie vs. Texans | identical |
| Broncos, playoffs | Win + Patriots loss/tie, OR tie + Patriots loss | same outcome set, written as (win AND NE lose/tie) OR (win/tie AND NE lose) |
| Panthers, NFC South | Win vs. Bengals AND Buccaneers loss vs. Saints | identical |
| Bears, playoffs | Win/tie vs. Bills, OR Packers loss/tie vs. Dolphins | identical (needs the same-division "can't both win out" refinement: Seahawks and Rams play twice) |
| Ravens, elimination | Loss vs. Steelers, OR Patriots win AND Browns win/tie, ... | `canBeEliminated: true`; the tiebreaker paths are not modelled |
| Bengals | no scenario | no clinch or elimination possible; one uncertain playoff scenario (win at CAR AND Patriots lose: CIN 10 vs NE's max of 10 depends on tiebreakers) |

Not checked: the Lions' and Vikings' multi-condition playoff scenarios.

## Extending

- **More tiebreak steps:** add a `Step` in `tiebreakers.ts` before the `'beyond strength of schedule'` fallback. Steps return a value per club, `'skip'` (not applicable) or `'unresolved'`.
- **Fewer conservative misses:** `playoffClinched` could also enumerate cross-division games among rivals. That cost is exponential, so cap it as `maxSimultaneous` does.
- **Elimination scenarios:** the per-branch `playoffEliminated` result is already computed. Store it in a table and run `minimize` on it to get "eliminated if ..." conditions.
- **Seeding scenarios** (e.g. "clinch the No. 2 seed") need full tiebreaker resolution across hypothetical completions. That is out of scope for the bound approach.
