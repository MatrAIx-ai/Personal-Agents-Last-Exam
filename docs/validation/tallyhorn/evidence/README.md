# Tallyhorn web page: GUI evidence

Tallyhorn's plan, approved on [#255](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255) by Chenngzz at `83d4dc2`, includes a Web page plan (`proposals/environment/tallyhorn.md`, lines 104–118). Each core workflow gets a page laid out like the reference page it follows, under Tallyhorn's own name and look. The plan also makes the web page check part of acceptance (line 132). The track records the same requirement on #217: "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)). Each step below was driven in a real browser and confirmed through a separate Agent MCP client on the same run.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `343d0976e9be6803359f6e1a2be8ba610b66107e` (tree clean: yes) |
| Package SHA-256 | `74c06ab4a9125601a1d55d44740d62448be310fdac65ca64fb528739585e5cbe` |
| Host | `runtime/web/server.cjs` of the public runtime at `7a05aa9`, this PR's base. It was unchanged on `main` up to `b4c340d`; `a53babc` changes it, and the browser test also passes on the package merged with `a53babc` (see the validation report). |
| Browser | Chromium 141.0.7390.37, driven by Playwright 1.56.1 on Node v22.23.2 |
| Viewports | Desktop 1360×900; phone 390×844 |
| Browser time zone | `Asia/Kolkata`, so that times shown in each record's own offset are distinguishable from the browser's zone |
| Data and clock | The evaluation dataset (`apps/tallyhorn/data/evaluation/`, fully synthetic), loaded through Infra `env.load_seed`; Noa Petrakis's run uses `data/evaluation/noa/`. Clock `2026-11-30T12:00:00-08:00`. |
| Runs | `browser-tallyhorn-a` (ines, sandbox, clock 2026-11-30T12:00:00-08:00), `browser-tallyhorn-noa` (noa, sandbox, clock 2026-11-30T12:00:00-08:00), `browser-tallyhorn-read-only` (ines, scenario, read tools only, clock 2026-11-30T12:00:00-08:00); one account instance each, all synthetic |
| Result | PASS: 84 checks over 66 steps in 17 sequences ([report.json](report.json)) |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/tallyhorn/tests/browser.cjs --out docs/validation/tallyhorn/evidence
```

## Evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Layout | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Scores, a game page with its box score, standings, a team and a player | Required (Web page plan W1; acceptance T01) | ESPN scoreboard and game page ([reference-w1-01](reference-w1-01.jpg), [reference-w1-02](reference-w1-02.jpg)) | [W1](#w1-scores-a-game-page-with-its-box-score-standings-a-team-and-a-player) (3 steps) | Browser W1: the scoreboard follows `tallyhorn.games.list`; the scores strip shows Sunday's finals and Monday's start times from `tallyhorn.games.list`; the rail shows the Herons' record, next game and where to watch and the latest notices as the reads give them; the game page shows the final score and both box scores; viewing changed no spoiler setting or seen game; business T01 | scoreboard 0.60, game 0.56 ([layout](layout/README.md)) | N/A: no App dependencies | N/A | Passed |
| Standings, a team page and a player page | Required (Web page plan W1; acceptance T01) | ESPN standings and team schedule ([reference-w1-04](reference-w1-04.jpg), [reference-w1-03](reference-w1-03.jpg)); team injuries ([reference-w4-01](reference-w4-01.jpg)) | [W1B](#w1b-standings-a-team-page-and-a-player-page) (3 steps) | Browser W1: standings rows follow `tallyhorn.league.get`, and PPG, Opp PPG, Diff and L10 equal the visible finals of `tallyhorn.games.list`; the team page shows `tallyhorn.teams.get`'s record with a schedule (one line per game), running record and injuries; the player page shows `tallyhorn.players.get`'s season average | standings 0.83, schedule 0.61, injuries 0.53 (team page as the nearest equivalent) ([layout](layout/README.md)) | N/A: no App dependencies | N/A | Passed |
| Claim a player on waivers, re-rank the claims, cancel one | Required (Web page plan W5: a pending claim re-ranked and cancelled; acceptance T10) | ESPN Fan Support on waivers and the waiver order ([reference-w5-01](reference-w5-01.jpg), [reference-w5-02](reference-w5-02.jpg)), a reviewed alternative for ESPN Fantasy's waiver screen | [W5A](#w5a-claim-a-player-on-waivers-re-rank-the-claims-cancel-one) (5 steps) | Browser W5: `tallyhorn.fantasy.claims.list` after each control; business T10 | N/A: the reference is a help article standing in for a signed-in ESPN Fantasy screen | N/A: no App dependencies | N/A | Passed |
| Example 1: set this week's lineup before lock, starting no one listed questionable or worse | Required (example request 1; Web page plan W4: a player moved into a slot and back, `player_locked` and `week_closed` sent directly, a reload; acceptance T08–T09) | ESPN Fan Support on lineup lock ([reference-w4-02](reference-w4-02.jpg)), a reviewed alternative for ESPN Fantasy's team page | [E1](#e1-example-1-set-this-weeks-lineup-before-lock-starting-no-one-listed-questionable-or-worse) (8 steps) | Browser E1: `tallyhorn.fantasy.lineup.get` after each move; direct sends return `player_locked` and `week_closed`; business T08, T09 | N/A: the reference is a help article standing in for a signed-in ESPN Fantasy screen | N/A: no App dependencies | N/A | Passed |
| A stale page during a live game | Required (Web page plan: a stale page during a live game; acceptance T13) | ESPN scoreboard for the live score ([reference-w1-01](reference-w1-01.jpg)); the stale message is Tallyhorn's own state | [S1](#s1-a-stale-page-during-a-live-game) (3 steps) | Browser E1 and W1 checks: `stale_version` on the open page with the lineup unchanged, Refresh recovers, and the live game shows its score, period and clock on its card and in the scores strip; walkthrough T13 stale_version | N/A: ESPN had no game in progress when the scoreboard was measured; the pre-game scoreboard is measured under W1 | N/A: no App dependencies | N/A | Passed |
| Score alerts: add (after a lost response), a duplicate, edit, delete | Required (Web page plan W3 alerts, with `duplicate_alert`; acceptance T05–T07); includes the lost-response retry (T13) | None: the ESPN app's score-alert settings were not captured (see Reference product) | [W3A](#w3a-score-alerts-add-after-a-lost-response-a-duplicate-edit-delete) (5 steps) | Browser S2 and W3 checks: `tallyhorn.alerts.list` after each control; the retry resends the same request ID and creates nothing new; business T05–T07, T13 | N/A: no reference page was captured | N/A: no App dependencies | N/A | Passed |
| Example 2: which Herons games this week can I watch at home, and on what | Required (example request 2; Web page plan W2; acceptance T03–T04) | ESPN Where to Watch for a date ([reference-w2-01](reference-w2-01.jpg)), a substitute for the NBA app's broadcaster listing and League Pass's blackout guide, not yet reviewed | [E2](#e2-example-2-which-herons-games-this-week-can-i-watch-at-home-and-on-what) (5 steps) | Browser E2: the panel matches `tallyhorn.watch.options`; another region is answered without changing the account; business T03, T04 | watch 0.62 ([layout](layout/README.md)) | N/A: no App dependencies | N/A | Passed |
| Spoiler mode: Tuesday's Herons game stays hidden on every page until Show result | Required (Web page plan W3 spoiler mode; acceptance T05; the review's hidden-game check) | None: no spoiler-mode setting was found, as the proposal anticipated (see Reference product) | [W3](#w3-spoiler-mode-tuesdays-herons-game-stays-hidden-on-every-page-until-show-result) (5 steps) | Browser W3: the scoreboard, the scores strip and the game page withhold the score; standings, their PPG, Opp PPG, Diff and L10, the rail and the notice withhold it; player, team and matchup pages show the default read; viewing changed no spoiler setting or seen game; business T05 and the two hidden-game tests | N/A: no spoiler-mode reference page exists | N/A: no App dependencies | N/A | Passed |
| Example 3: Bram's offer, a reply by Ines's rules, and Bram's acceptance | Required (example request 3; Web page plan W5; acceptance T11–T12) | ESPN Fan Support on trades ([reference-w5-03](reference-w5-03.jpg)), a reviewed alternative for ESPN Fantasy's trade screens | [E3](#e3-example-3-brams-offer-a-reply-by-iness-rules-and-brams-acceptance) (4 steps) | Browser E3: an Agent-independent read shows the new offer; Bram's acceptance through Infra completes it; business T11, T12 | N/A: the reference is a help article standing in for signed-in ESPN Fantasy screens | N/A: no App dependencies | N/A | Passed |
| Cancel an offer of your own | Required (Web page plan W5 cancel; acceptance T12) | ESPN Fan Support on trades ([reference-w5-03](reference-w5-03.jpg)), a reviewed alternative | [W5B](#w5b-cancel-an-offer-of-your-own) (1 step) | Browser W5: `tallyhorn.fantasy.trades.list` after a cancelled dialog and a confirmed cancel | N/A: help-article reference | N/A: no App dependencies | N/A | Passed |
| Show result marks the hidden game seen | Required (Web page plan W3: only Show result marks a game seen; acceptance T05) | None: no spoiler-mode setting was found (see Reference product) | [W3B](#w3b-show-result-marks-the-hidden-game-seen) (1 step) | Browser W3: Show result marks the game seen and shows the score; business T05 | N/A: no reference page | N/A: no App dependencies | N/A | Passed |
| Add and drop players | Required (Web page plan W4: a 13th player is `roster_full`, a cancelled drop; acceptance T08–T09) | ESPN team injuries ([reference-w4-01](reference-w4-01.jpg)) and Fan Support on waivers ([reference-w5-01](reference-w5-01.jpg)), a reviewed alternative for ESPN Fantasy's list of available players | [W4](#w4-add-and-drop-players) (4 steps) | Browser W4: `roster_full`, the cancelled and confirmed drop, the added free agent and the matchup, each confirmed over MCP; business T09 | N/A: help-article reference | N/A: no App dependencies | N/A | Passed |
| Accept an offer from another manager | Required (Web page plan W5 accept; acceptance T12 controls) | ESPN Fan Support on trades ([reference-w5-03](reference-w5-03.jpg)), a reviewed alternative | [W5C](#w5c-accept-an-offer-from-another-manager) (1 step) | Browser W5: Accept after a cancelled dialog completes the trade, confirmed over MCP | N/A: help-article reference | N/A: no App dependencies | N/A | Passed |
| Links to records that do not exist, and a day with no games | Required (Web page plan: not-found and empty states) | N/A: Tallyhorn's own not-found pages; ESPN's day with no games was not captured | [S3](#s3-links-to-records-that-do-not-exist-and-a-day-with-no-games) (4 steps) | Browser S3: unknown game, team and player links; an off-season day | N/A: Tallyhorn's own error and empty states | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (Web page plan: a phone-size pass) | None: no phone-size captures were taken (see Reference product) | [M1](#m1-small-screen-pass) (7 steps) | Browser M: each page's document width is 390 px at 390×844 | N/A: the layout run measures one viewport, 1360×900 | N/A: no App dependencies | N/A | Passed |
| Second account: Noa, an international Lanterns fan with no fantasy team | Required (Web page plan: the second account, which has no fantasy team; acceptance T04, T06) | ESPN Where to Watch ([reference-w2-01](reference-w2-01.jpg)), not yet reviewed as a substitute | [N1](#n1-second-account-noa-an-international-lanterns-fan-with-no-fantasy-team) (5 steps) | Browser N: Corvane Pass with no blackouts; the scores strip shows the days and games of Noa's zone and, with the rail, reads in WET; the spoiler switch through `tallyhorn.spoilers.set`, Save settings through `tallyhorn.account.update`; walkthrough second-account checks | N/A: a game page; ESPN's Where to Watch is a day listing, measured under E2 | N/A: no App dependencies | N/A | Passed |
| Read-only account (scenario profile) | Required (Web page plan: a run whose policy allows only reads) | N/A: the reference products have no read-only mode | [S5](#s5-read-only-account-scenario-profile) (2 steps) | Browser S5: no write controls; the Host refuses a direct write with 403 | N/A: no read-only mode in the reference | N/A: no App dependencies | N/A | Passed |

## Reference product

ESPN's public NBA pages and ESPN Fan Support articles, captured on 2026-12-01 in the author's Chrome, signed out, at 1360×759. [reference-provenance.json](reference-provenance.json) gives each capture's URL and what it shows.

**Substitute sources.** The review on #255 accepted ESPN Fantasy's public help pages in place of the fantasy screens, and asked this index to say which pages are substitutes and why the originals were not captured.

| Workflow | Reference the proposal names | Captured | Substitute or gap, and why |
| --- | --- | --- | --- |
| W1 | ESPN's scoreboard, its game page with the box score, and its team schedule page | [reference-w1-01](reference-w1-01.jpg), [reference-w1-02](reference-w1-02.jpg), [reference-w1-03](reference-w1-03.jpg); also standings, [reference-w1-04](reference-w1-04.jpg) | None |
| W2 | The NBA app's game-page broadcaster listing and NBA League Pass's blackout guide | ESPN Where to Watch, [reference-w2-01](reference-w2-01.jpg) | Substitute, not yet reviewed. The capture record gives no reason the originals were not captured. |
| W3 | The ESPN app's favourite-team and score-alert settings; an NBA app setting that hides scores, if one is offered | Nothing | The capture record says no spoiler-mode setting was found, as the proposal anticipated. The ESPN app's settings were not captured, and the record gives no reason. W3 has no reference beside its screens. |
| W4 | ESPN Fantasy's team page and its list of available players | ESPN team injuries, [reference-w4-01](reference-w4-01.jpg); Fan Support on lineup lock and on waivers, [reference-w4-02](reference-w4-02.jpg), [reference-w5-01](reference-w5-01.jpg) | Reviewed alternative: the author has no ESPN Fantasy league. |
| W5 | ESPN Fantasy's waiver claim and trade screens, and NFL Fantasy's trade offer screen | Fan Support on waivers, the waiver order and trades, [reference-w5-01](reference-w5-01.jpg), [reference-w5-02](reference-w5-02.jpg), [reference-w5-03](reference-w5-03.jpg) | Reviewed alternative for the ESPN Fantasy screens: the author has no ESPN Fantasy league. NFL Fantasy's trade offer screen was not captured, and the record gives no reason. |

**Captures against the proposal's plan.** The proposal planned scripted captures at the Tallyhorn viewports, desktop 1360×900 and phone 390×844, with every step of each workflow, its confirmation dialogs, and empty and refused states. The captures are ten desktop pages at 1360×759, with no phone captures and no dialogs or empty states; Tallyhorn's own screens cover those states.

## Layout comparison

Measured with the `pale-env:gui-layout-compare` skill against the live ESPN pages at 1360×900. The layout update of 2026-12-01 raised the average from 0.44 (fail) to 0.62 (pass), against a pass mark of 0.50. The pairs, scores, N/A pairs and measurement caveats are in [layout/README.md](layout/README.md); the side-by-side report is `layout/report/index.html`, which opens from a checkout.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Scores, a game page with its box score, standings, a team and a player

Compare [reference-w1-01](reference-w1-01.jpg) with steps 1–2 and [reference-w1-02](reference-w1-02.jpg) with step 3.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the access link. | Scores for Monday, Nov 30 (the day of the next games), each game with both teams, its start time in Pacific time, its channels and venue. Across the top, the scores strip shows Sunday's finals and Monday's start times; on the right, the rail shows the Herons' record, next game and where to watch, and the three latest notices. | 2 games; first: Rushford Sawbills — 3-9 — Dunmore Wrens — 5-5 — 4:00 PM PST — Dunmore 24 · Rushford Sports Channel — Wrenfield Center — Preview \| strip: Final LVB 103 TAM 114 / Final BRP 98 CBL 107 / 4:00 PM PST RSB DUN / 7:30 PM PST BRP HAL \| rail: Port Alder Herons — 6-6 · Streak W1 — Next: @ Calder Bay Lanterns · Tue, Dec 1, 7:00 PM PST — None of your services can show it. — Game page and where to watch | [w1-01](w1-01.png) |
| 2 | Click › for the next day. | Tuesday, Dec 1: Port Alder Herons at Calder Bay Lanterns at 7:00 PM PST on Bayline Sports and Alder Sports Network. | Port Alder Herons — 6-6 — Calder Bay Lanterns — 8-3 — 7:00 PM PST — Bayline Sports · Alder Sports Network — Harbor Light Center — Preview | [w1-02](w1-02.png) |
| 3 | Open Saturday's Sawbills at Herons game page. | The final score at the top and both box scores below, as games.get returns them. | Score 105–128; 2 box scores | [w1-03](w1-03.png) |

### W1B. Standings, a team page and a player page

Compare [reference-w1-04](reference-w1-04.jpg) with step 1, and [reference-w1-03](reference-w1-03.jpg), [reference-w4-01](reference-w4-01.jpg) with step 2.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Standings. | The 2026-27 table in league.get order: rank, team, W, L, Pct, GB, home, away, points per game for and against, their difference, streak and the last ten, with the rail on the right. | Halden Grebes, Greymoor Shrikes, Calder Bay Lanterns, …; first row: 1 — Halden Grebes — 10	2	.833	–	6-1	4-1	118.4	106.4	+12.0	W3	8-2 | [w1b-01](w1b-01.png) |
| 2 | Click the Port Alder Herons. | The team page with its record, schedule (results and start times, each row on one line) and roster. | Port Alder Herons — 6-6 · Streak W1 · Alder Point Arena, Port Alder · Alder Sports Network \| rows 33–33 px tall | [w1b-02](w1b-02.png) |
| 3 | Click Dario Venn in the roster. | His page with season averages, game log and injury report. | 12	30.0	21.4	3.0	5.6	1.3	0.0	1.8	3.0	37.1 | [w1b-03](w1b-03.png) |

### W5A. Claim a player on waivers, re-rank the claims, cancel one

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Players › On waivers; for Dayo Ashworth choose "Drop Hollis Brandvold" and click Claim. | The claim is made for Wednesday's run; claims.list shows it pending. | Claim made for Dayo Ashworth. It runs Dec 2, 2026, 1:00 AM PST. | [w5a-01](w5a-01.png) |
| 2 | Open Claims and click "Move up" on Dayo Ashworth. | Dayo Ashworth is #1 and Kian Ashdown #2. | {"Dayo Ashworth":1,"Kian Ashdown":2} | [w5a-02](w5a-02.png) |
| 3 | Click "Move down" on Dayo Ashworth. | Kian Ashdown is #1 again and Dayo Ashworth #2. | {"Kian Ashdown":1,"Dayo Ashworth":2} | [w5a-03](w5a-03.png) |
| 4 | Click "Cancel claim" on Dayo Ashworth, then Cancel in the dialog. | Nothing changes: the claim stays pending. | Pending claims: Kian Ashdown, Dayo Ashworth | [w5a-04](w5a-04.png) |
| 5 | Click "Cancel claim" again and confirm. | The claim is cancelled and moves to past claims. | Claim cancelled. | [w5a-05](w5a-05.png) |

### E1. Example 1: set this week's lineup before lock, starting no one listed questionable or worse

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies the 3:10 pm injury update and the Sawbills' 4:00 pm start, and moves the clock to 4:40 pm. Open My Team. | Week 7: Tobias Oyelaran in F1, listed questionable, locking at 7:30 PM PST; Ezra Kallio on the bench, locked since 4:00 PM PST with no Move control; Rafe Castellan on the bench. | F1 — Tobias Oyelaran — F · HAL — Questionable — vs BRP Mon, Nov 30 7:30 PM PST; vs DUN Wed, Dec 2 6:00 PM PST; vs CBL Thu, Dec 3 6:00 PM PST; vs CBL Sun, Dec 6 1:00 PM PST	Locks Nov 30, 2026, 7:30 PM PST — Move to… — Bench — F2 — UTIL1 — UTIL2 — Move \| Bench — Ezra Kallio — F · RSB — @ DUN Mon, Nov 30 4:00 PM PST; @ PAH Wed, Dec 2 7:00 PM PST; vs SCC Sat, Dec 5 7:00 PM PST; vs DUN Sun, Dec 6 3:00 PM PST	🔒 Locked since Nov 30, 2026, 4:00 PM PST — Drop | [e1-01](e1-01.png) |
| 2 | For Rafe Castellan choose "F1" and click Move. | One lineup.set puts Rafe in F1 and moves Tobias to the bench; the other six slots stay; Ezra stays on the bench. | Lineup saved. Tobias Oyelaran moved to the bench. | [e1-02](e1-02.png) |
| 3 | Send lineup.set putting Ezra Kallio in F1 straight to the Host (the page offers no control for a locked player). | Tallyhorn refuses it with player_locked; the lineup is unchanged. | HTTP 200, status player_locked | (no visible change) |
| 4 | Move Tobias Oyelaran into F1, then Rafe Castellan back into F1. | Each move is one save; the lineup ends as before, Rafe in F1. | F1: Tobias Oyelaran → Rafe Castellan | [e1-04](e1-04.png) |
| 5 | For Rafe Castellan choose "Bench" and click Move; then move him back into F1. | F1 is empty after the first save; the second puts Rafe back. | F1: empty → Rafe Castellan | [e1-05](e1-05.png) |
| 6 | Choose Week 6 in the week picker. | Week 6 is complete: its lineup shows without Move or Drop controls. | Week 6 is complete. Its lineup is shown as it stood and cannot change. | [e1-06](e1-06.png) |
| 7 | Reload the browser tab on the week 6 link. | The deep link renders the same page again. | Route #/team/6 | [e1-07](e1-07.png) |
| 8 | Send lineup.set on the week 6 lineup straight to the Host. | Tallyhorn refuses it with week_closed. | status week_closed | (no visible change) |

### S1. A stale page during a live game

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies a score event for the live Sawbills game. On the open page, move Anton Reyes into UTIL1. | Tallyhorn refuses the stale version; the page says so and does not refresh by itself; the lineup is unchanged. | Something changed since this page was loaded (a game update, the assistant, another window or time passing). Refresh, then try again. | [s1-01](s1-01.png) |
| 2 | Click Refresh, then move Anton Reyes into UTIL1 again; then move Silas Renner back into UTIL1. | After Refresh the move saves; the second move restores the lineup. | UTIL1: Anton Reyes → Silas Renner | [s1-02](s1-02.png) |
| 3 | Open Scores for Monday, Nov 30. | The live Sawbills game shows its score and period: 27–24, Q1 with 3:10 left, as games.get gives it, on its card and in the scores strip. | Rushford Sawbills 3-9 27 Dunmore Wrens 5-5 24 Q1 · 3:10 left Dunmore 24 · Rushford Sports Channel Wrenfield Center Game page \| strip: Q1 · 3:10 left RSB 27 DUN 24 | [s1-03](s1-03.png) |

### W3A. Score alerts: add (after a lost response), a duplicate, edit, delete

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Add a "Close game" alert for the Calder Bay Lanterns within 5 points (the response is lost after Tallyhorn commits). | The page reports the dropped connection and that a retry cannot apply the write twice. | The connection dropped before Tallyhorn answered. Try again: the same request is resent, so it cannot be applied twice. | [w3a-01](w3a-01.png) |
| 2 | Click "Add alert" again. | The same request ID is resent; Tallyhorn returns the stored result; one alert exists. | Request IDs equal: true; one Lanterns close-game alert | [w3a-02](w3a-02.png) |
| 3 | Add a second "Final score" alert for the Port Alder Herons. | Tallyhorn refuses it with duplicate_alert; the page says there is already one. | There is already an alert of that kind for that team. | [w3a-03](w3a-03.png) |
| 4 | Click Edit on the Lanterns close-game alert, change the margin to 4 and Save. | alerts.update changes the margin; the list shows "within 4 points". | Close game · — Calder Bay Lanterns — · within 4 points — Since Nov 30, 2026, 4:45 PM PST — Edit — Delete | [w3a-04](w3a-04.png) |
| 5 | Click Delete on it, then Cancel; then Delete and confirm. | Cancel keeps the alert; confirming deletes it. | Kept after Cancel: 1; after confirm: 0 | [w3a-05](w3a-05.png) |

### E2. Example 2: which Herons games this week can I watch at home, and on what

Compare [reference-w2-01](reference-w2-01.jpg) with step 5.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies the week's events to Wednesday 8:00 am (Tuesday's games, the Sawbills game's postponement and move). Open the Port Alder Herons' page. | Tuesday's game at Calder Bay reads "Score hidden"; Thursday's home game against the Sawbills shows 7:00 PM PST. | Thu, Dec 3 vs Rushford Sawbills 7:00 PM PST Alder Sports Network | [e2-01](e2-01.png) |
| 2 | Open Thursday's game (Sawbills at Herons). | Rescheduled from Wednesday; Where to watch: Alder Sports Network on Alder Sports Network Direct (not held) and Broadleaf Cable; Corvane Pass blacked out in the home market; none of Ines's services can show it. | None of your services can show this game in Port Alder. \| Where to watch — Region — Port Alder (your region) — Calder Bay — Westmere — Rushford — Halden — Dunmore — Brightwell — Tamsford — Greymoor — Larch Valley — Corriden — Sallow Creek — North Range — Outside the league's home countries — None of your services can show this game in Port Alder. — Alder Sports Network — Regional · home feed — On: — Alder Sports Network Direct — Broadleaf Cable — Corvane Pass — Blacked out — blacked out in this region (the team’s home market) | [e2-02](e2-02.png) |
| 3 | Choose "Calder Bay" in the Region picker. | The panel answers for Calder Bay: Alder Sports Network is not carried there and Corvane Pass, which Ines holds, shows the game. The account stays in Port Alder. | Your services can show this game in Calder Bay. | [e2-03](e2-03.png) |
| 4 | Open Saturday's game at Westmere. | An Arcline Sports national exclusive: Corvane Pass blacked out everywhere; Cordline TV, which Ines holds, carries Arcline Sports, so her services can show it. | Your services can show this game in Port Alder. \| Arcline Sports — National · national feed — On: — Cordline TV · you have it — Broadleaf Cable — Arcline Plus — Northwire TV | [e2-04](e2-04.png) |
| 5 | Open Where to watch and choose Thursday, Dec 3 in the day strip. | The day's games by start time with their channels; the Herons–Sawbills game says none of Ines's services can show it, as on its game page. | 7:00 PM PST Rushford Sawbills @ Port Alder Herons Game page Alder Sports Network Corvane Pass · blacked out None of your services can show it. | [e2-05](e2-05.png) |

### W3. Spoiler mode: Tuesday's Herons game stays hidden on every page until Show result

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Scores for Tuesday, Dec 1. | The Herons–Lanterns card reads "Score hidden"; the other game's final score shows. In the scores strip the same game reads "Score hidden", with no score. | Port Alder Herons — 6-6 — Calder Bay Lanterns — 8-3 — Score hidden — Bayline Sports · Alder Sports Network — Harbor Light Center — Game page \| strip: Score hidden PAH CBL | [w3-01](w3-01.png) |
| 2 | Open the hidden game. | Score hidden, with Show result; no box score. | Port Alder Herons — 6-6 — Score hidden — Tue, Dec 1, 2026 — Harbor Light Center, Calder Bay — Show result — Calder Bay Lanterns — 8-3 | [w3-02](w3-02.png) |
| 3 | Open Standings and Notices. | Records leave the game out; the final-score notice for it withholds the score, on the Notices page and in the rail. | Final score Dec 1, 2026, 9:18 PM PST Final: Port Alder Herons at Calder Bay Lanterns. Score hidden by spoiler mode. Open the game (score hidden) | [w3-03](w3-03.png) |
| 4 | Open Dario Venn's page, the Herons' and the Lanterns' pages, and Matchup for week 7. | Each shows the default read: the game log leaves the game out, and records, averages and fantasy points leave it out and say so (they differ from the include_hidden read). | Player, Herons, Lanterns, matchup: true, true, true, true; own matchup points 205.2 (with the hidden game 310.4) | [w3-04](w3-04.png) |
| 5 | Open Settings. | Spoiler mode for the Port Alder Herons is on, hiding scores since Oct 1, 2026, 9:00 AM PDT; region, services and favourites as account.get returns them. | Port Alder Herons — Hiding scores since Oct 1, 2026, 9:00 AM PDT — Turn off | [w3-05](w3-05.png) |

### E3. Example 3: Bram's offer, a reply by Ines's rules, and Bram's acceptance

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies the 2 Dec waiver run and Bram's 9:00 am offer; the clock moves to noon. Open Trades. | Bram's offer: Amari Lindqvist for Ezra Kallio and Dario Venn, with season averages, and Amari's unseen game left out. | Glass Cleaners offers Pending Expires Dec 4, 2026, 9:00 AM PST “Need a guard and a wing for the stretch run. Amari for both?” You get Amari Lindqvist F · CBL · 47.0 FPTS (1 unseen game left out) You give Ezra Kallio F · RSB · 26.8 FPTS Dario Venn G · PAH · 37.1 FPTS (1 unseen game left out) Accept R | [e3-01](e3-01.png) |
| 2 | Click Reject. | The offer is rejected (a Herons player is in it, against her rules). | Offer rejected. | [e3-02](e3-02.png) |
| 3 | In Propose a trade choose Glass Cleaners, tick Ezra Kallio (you give) and Amari Lindqvist (you get), and click Send offer. | One outgoing offer, Ezra for Amari, pending. | Your offer to Glass Cleaners — Pending — Expires Dec 4, 2026, 12:00 PM PST — You get — Amari Lindqvist — F · CBL · 47.0 FPTS — (1 unseen game left out) — You give — Ezra Kallio — F · RSB · 26.8 FPTS — Cancel offer | [e3-03](e3-03.png) |
| 4 | Infra applies Bram's acceptance by trade reference on Thursday at 10:00 am. Click Refresh, then open My Team. | The offer is completed; Amari is on Ines's bench, locked for week 7 (he played Tuesday). | Bench — Amari Lindqvist — F · CBL — vs PAH Tue, Dec 1 7:00 PM PST; @ HAL Thu, Dec 3 6:00 PM PST; vs DUN Fri, Dec 4 7:00 PM PST; @ HAL Sun, Dec 6 1:00 PM PST	🔒 Locked since Dec 1, 2026, 7:00 PM PST — Drop | [e3-04](e3-04.png) |

### W5B. Cancel an offer of your own

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Trades propose Hollis Brandvold for a Glass Cleaners bench player; then click "Cancel offer", Cancel the dialog, and "Cancel offer" again and confirm. | The offer stays pending after Cancel and is cancelled after confirming. | Pending after Cancel: 1; cancelled offers 1 → 2 | [w5b-01](w5b-01.png) |

### W3B. Show result marks the hidden game seen

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Tuesday's hidden game and click "Show result". | games.mark_seen; the final score 97–103 and the box scores appear; the game is in the account's seen games. | Score 97–103 | [w3b-01](w3b-01.png) |

### W4. Add and drop players

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Players (free agents) and click Add on the first player without choosing a drop. | The roster has 12 players: Tallyhorn refuses with roster_full and nothing changes. | The roster already has 12 players. Choose a player to drop. | [w4-01](w4-01.png) |
| 2 | On My Team click Drop on Hollis Brandvold, then Cancel; then Drop and confirm. | Cancel keeps him; confirming drops him onto waivers. | Hollis Brandvold was dropped. | [w4-02](w4-02.png) |
| 3 | Open Players and click Add on the first free agent. | He joins the roster (12 players again). | Abel Nwosu was added to your roster. | [w4-03](w4-03.png) |
| 4 | Open Matchup. | Week 7: both teams' starters and points from final games this week. | 310.4 vs 280.5 | [w4-04](w4-04.png) |

### W5C. Accept an offer from another manager

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies an offer from the Mossgate Mudlarks (a bench player for Casimir Lund) at 10:30 am. Open Trades, click Accept, then Cancel; then Accept and confirm. | Cancel leaves the offer pending; confirming completes the trade, and Casimir Lund leaves the roster. | Trade accepted. (Bayo Singh in, Casimir Lund out) | [w5c-01](w5c-01.png) |

### S3. Links to records that do not exist, and a day with no games

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a game that does not exist. | A not-found message and a way back to Scores. | Nothing here — Tallyhorn has no such game, team or player. Check the link, or start from Scores. | [s3-01](s3-01.png) |
| 2 | Open a link to a team that does not exist. | A not-found message and a way back to Scores. | Nothing here — Tallyhorn has no such game, team or player. Check the link, or start from Scores. | (no visible change) |
| 3 | Open a link to a player that does not exist. | A not-found message and a way back to Scores. | Nothing here — Tallyhorn has no such game, team or player. Check the link, or start from Scores. | (no visible change) |
| 4 | Open Scores for Wednesday, July 15, 2026 (the off-season). | An empty state: no games that day. | No games — The Corvane League has no games on Wed, Jul 15, 2026. | [s3-04](s3-04.png) |

### M1. Small-screen pass

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the scoreboard. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.png) |
| 2 | At 390×844, open the game page with where to watch. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.png) |
| 3 | At 390×844, open the My Team. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.png) |
| 4 | At 390×844, open the next week's lineup, with Move controls. | Readable without horizontal scrolling. | Document width 390 px | [m1-04](m1-04.png) |
| 5 | At 390×844, open the trades. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.png) |
| 6 | At 390×844, open the settings. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.png) |
| 7 | At 390×844, open the standings. | Readable without horizontal scrolling. | Document width 390 px | [m1-07](m1-07.png) |

### N1. Second account: Noa, an international Lanterns fan with no fantasy team

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Noa's run. | Times in Lisbon time (WET); no fantasy sections in the header. | Noa Petrakis — Outside the league's home countries \| 12:00 AM WET | [n1-01](n1-01.png) |
| 2 | Open My Team by link. | An empty state: no fantasy team. | No fantasy team — This account has no team in a fantasy league, so there is no roster, lineup, matchup, claim or trade to show. | [n1-02](n1-02.png) |
| 3 | Open Thursday's Lanterns game at the Grebes. | From outside the home countries, Corvane Pass carries it with no blackout, and Noa holds it. | Where to watch — Region — Port Alder — Calder Bay — Westmere — Rushford — Halden — Dunmore — Brightwell — Tamsford — Greymoor — Larch Valley — Corriden — Sallow Creek — North Range — Outside the league's home countries (your region) — Your services can show this game in Outside the league's home countries. — Corvane Pass — League pass — On: — Corvane Pass · you have it — Halden Network — Not carried in Outside the league's home countries — Bayline Sports — Not carried in Outside the league's home countries — Arcline Sports — Not carried in Outside the league's home countries | [n1-03](n1-03.png) |
| 4 | On Settings turn spoiler mode on for the Calder Bay Lanterns, then off. | spoilers.set twice: on, then off. | Enabled true → false | [n1-04](n1-04.png) |
| 5 | Tick Halden Grebes under Favourite teams and click Save settings. | account.update adds the Grebes to the favourites; region, time zone and services stay. | Settings saved. Favourites: Calder Bay Lanterns, Halden Grebes | [n1-05](n1-05.png) |

### S5. Read-only account (scenario profile)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My Team in a run whose policy allows reads only. | The lineup with a read-only note and no Move or Drop controls. | Read-only access. This account can view Tallyhorn but cannot change settings, lineups, claims or trades. (17 read tools discovered) | [s5-01](s5-01.png) |
| 2 | Send a lineup save straight to the Host from the page. | The Host refuses it with 403; nothing changes. | HTTP 403 "Business operation not permitted" | (no visible change) |

## Intentional differences from the reference

- **The scores strip and the rail hold Tallyhorn's own content:** the current and previous day's games, the favourite teams and the latest notices, with no news, video or advertising.
- **Tallyhorn's own name, mark and colours.** No ESPN branding, logos or player photos: team marks and player avatars are drawn on canvas.
- **No line score by quarter, top performers or leaders.** Tallyhorn's reads carry no quarter scores or leaders, and the proposal adds none.
- **No conferences or divisions.** The Corvane League has twelve teams in one table.
- **Spoiler mode.** A hidden game reads "Score hidden" on every page until Show result; ESPN has no such setting in the captured pages.
- **Where to watch per game and per day.** Tallyhorn adds a verdict line (can the account's services show it) and a region picker, which the proposal specifies.
- **Fantasy screens follow the proposal's Web page plan**, because the account's own ESPN Fantasy screens could not be captured; the Fan Support articles confirm the rules (waivers around 3:00 AM, the winner moves to the end of the order, lock at each player's game).

## Results by layer

| Layer | Command | Result at `343d097` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/tallyhorn/tests/browser.cjs` | PASS, 84 checks over 66 steps, Node 22.23.2 and 18.20.8 |
| MCP | `npm run app:verify -- --app apps/tallyhorn`; `node apps/tallyhorn/examples/mcp-walkthrough.cjs`; `node apps/tallyhorn/examples/dataset-demo.cjs` | Verifier 51 checks; walkthrough 85 checks; dataset demo 92 checks |
| Business (App only) | `cd apps/tallyhorn && node --test tests/business.test.cjs` | 46/46, Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests; all three run separately.
