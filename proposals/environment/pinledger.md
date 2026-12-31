# Environment Track proposal

**PR title format:** `[Environment Proposal] [Games & play] PinLedger personal bowling scorecards`

## 1. App and domains

- **Authors / GitHub handles (required):** Yichen Guo ([@eason-hk-barcelona](https://github.com/eason-hk-barcelona)).
- **Reference app or website / URL (required):** PinLedger is a single-player scorebook inspired by the pin buttons and ten-frame sheet in [Bowling Genius](https://www.bowlinggenius.com/). Scoring follows the standard tenpin examples in [USBC Keeping Score](https://bowl.com/keeping-score). The saved history and practice filters are local additions.
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** A bowler asks an agent to finish a game they paused last night, correct a misheard bonus roll and compare the final result with their recent league games. The agent has to tell a completed game from an unfinished sheet, distinguish practice from league play and preserve rolls that were already correct.

One screen holds a ten-frame grid, pin buttons from 0 to 10, an undo action and a history panel. Each account has at most one open card. The player supplies pin counts. No simulated lane, physics or multiplayer service is required.

| Action | Observable result | Control |
| --- | --- | --- |
| Start or resume | Choose practice or league when starting. Resume the active game by ID after a break. Show the current frame, remaining pins, settled score and unresolved bonuses. | Opening a saved game is read-only. Starting another game while one is open requires an explicit discard of the current ID and revision. |
| Record and correct | Append one roll, or undo the last roll of the open game and enter a replacement. Recompute the entire card from the remaining rolls. | Reject an impossible count, a stale undo and an extra ball after the game ends. A zero counts as a roll. |
| Save and compare | Review the completed total, confirm the save, then filter history by game kind and date. Show the count and mean for the last three saved league games. | Exclude incomplete, discarded and practice games from this statistic. For fewer than three, show the actual count. No result is shown for an empty selection. |

**Scoring example.** Through frame nine the rolls are `8–1, X, 7–3, 9–0, X, X, 8–1, 6–4, X`. The first two rolls in frame ten are 7 and 3. They complete the prior strike bonus and settle the score through frame nine at 153. A final 8 gives 171. Undoing the 8 and recording 9 changes the total to 172. The saved ledger must contain just one result for that game.

[TableRound #303](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/303) handles tournament entries and results. [Draw Desk #841](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/841) controls seating. [Task #783](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/783) uses bowling score logs for substitute selection. PinLedger records each delivery and resolves bonuses inside a private game. It has no roster, venue booking, handicap or tournament workflow. None of the above is a dependency.

## 3. Potential app connections

- **Internal personal apps (required):** None. The active sheet and saved games stay in the user's scorebook.
- **Other apps and websites (required):** None at runtime. No lane hardware, live competition feed, public standings or score submission.

### Integration details

- **Operations and access (required):** One HTML page, CSS and plain JavaScript on the [Web Host](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/web/README.md). Use seven Agent MCP operations. `list` and `get` read the history and cards. `start`, `roll`, `undo`, `discard` and `save` call the same Node handlers as the page. Only Infra can seed histories, advance the clock, export a snapshot or reset.
- **State and lifecycle (required):** Scope game IDs to the bound account and run. Store the game kind, raw rolls, timestamp, revision and status. Derive totals from rolls. Use Core request IDs and expected versions for writes. A duplicate delivery of a request returns its receipt. Two consecutive rolls of 7 require distinct request IDs and legal rack states. Reject reused keys with changed arguments. Recheck status and revision before acting. A saved or discarded card is immutable. Reset restores the original account seed and clock.
- **Events and notifications (required):** No incoming events or notifications. Time stamps come from `ctx.virtual_now`. A second authorized client can enter a roll while the first has an earlier revision open. The first must refresh before correcting the card.
- **Shared data and dependencies (required):** Self-contained package, local registry example and [PALE runtime 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/runtime/README.md) with Core API 1.2.0. Integer counts and UTF-8 JSON only. No remote service, media or external database.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | One numeric keypad, a ten-frame table, an inline history panel and one deterministic scorer. Use the public reference to compare partial, bonus and finished states. | Check each control and the active frame on desktop and phone. Record a roll, undo, correction, confirmation and reload in order. | 1.5–2 |
| Data and image collection | Record the applicable [USBC rules](https://bowl.com/rules/usbc-playing-rules/) and version dates, collect authorized reference views with invented scores. | Test published scoring examples independently. Keep original captures local. No photos, logos, public results or bulk crawling. | 0.25 |
| Synthetic data and assets | Generate six personal histories with about 240 games from 2025-01-01 through 2026-12-31 UTC. Vary practice, league sessions, missing weeks and unfinished cards. | Validate roll sequences and totals independently. Count unique game IDs by start date and status by month. Record gaps, source labels and distinct dates. Separate the one-game smoke seed. | 0.75 |
| App integrations | Register the seven tools, GUI and standalone fixtures. Load accounts through Core in separate seeds below 2 MiB. | Read both active and past cards through Agent MCP and GUI. Reject cross-account IDs. No other App integration. | 0.5–1 |
| Validation and reset | Business tests, Node 18/22, `npm run app:verify`, MCP, browser cases and reset. Check a perfect game, misses, consecutive strikes, spares and both tenth-frame bonus paths. | Compare saved totals with a second scorer. Capture a rejected extra roll and stale correction. Index test commands, versions, snapshots, dates and `gui-layout-compare` results. | 1–1.5 |

- **Milestones, owners and dependencies (required):** Yichen Guo owns implementation and maintenance. Day 1 covers reference agreement and scorer tests, days 2–4 the package and page, days 5–7 histories and integration evidence. Target a runnable first submission in this PR by day 8 after plan approval.
- **Resources and total effort (required):** 4–5.5 person-days on local Node and Chromium. Target under 5 MB of fixtures. No paid services, GPU or framework build.
- **Scope boundary and open questions (required):** Please confirm the private-only account history and manual comparison for the history panel. The reference calculator exposes scoring behavior and no historical player directory. The public 2026–27 rulebook supplies the scoring rules applicable in November 2026. All personal scores are synthetic. Confirm any additional data requirement before implementation. Exclude handicaps, foul rulings, score changes after saving and variants such as nine-pin.
- **License and external dependencies (required):** MIT for original implementation and synthetic fixtures. Cite the scoring rules and reference pages. Do not redistribute rulebooks, site artwork or player records. No external service at evaluation time.
