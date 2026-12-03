# Tallyhorn web page: GUI evidence

Tallyhorn's plan, approved on [#255](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255) by Chenngzz at `83d4dc2`, includes a business web page (`proposals/environment/tallyhorn.md`, Web page plan, lines 104–118, and the web page check on line 132): each core workflow gets a page laid out like the ESPN or NBA page it follows, under Tallyhorn's own name and look, using only the Agent tools. Chenngzz's implementation review of 2026-12-02 ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7337594894)) asked for the GUI standard now on `main` (`docs/gui-standard.md` at `4d815e7`): pictures, a layout comparison that others can repeat, original screenshots or a specific reason for each page without one, and help pages never standing in for an original. This index follows that standard, `docs/submission-evidence.md` and the review checklist at `main` `4d815e7`.

**Reference pages.** 7 public ESPN pages, captured live on 2026-12-02 by the layout comparison's committed capture script, signed out, at 1360×900; 3 of them again at 390×844. Each is paired with Tallyhorn's page of the same kind in the same state at the same viewport. The pictures are the layout run's ([`apps/tallyhorn/evidence/layout/`](../../../../apps/tallyhorn/evidence/layout/README.md)), so each is stored once. In them the capture script blurs, after measuring, every third-party photo and piece of artwork (player headshots, team logos, news photos, video thumbnails) and every person's name outside the listings (bylines, notes crediting a reporter, referees). Team names, scores, statistics, headlines and ESPN's interface stay readable ([treatment](../../../../apps/tallyhorn/evidence/layout/README.md#blur-the-published-reference-pictures)).

**The layout run is complete.** All 7 expected desktop pairs and all 3 phone pairs are measured and scored. NBA League Pass's blackout guide, planned as an 8th desktop pair, is N/A ([below](#pages-with-no-original-to-measure)).

**Pages with no original** are N/A, each with its reason and the alternative proposed in the reply ([below](#pages-with-no-original-to-measure)), and none is scored: the ESPN Fantasy pages, the ESPN and NBA apps' screens, NBA League Pass's blackout guide, past alerts and the signed-in favourites editor. The ESPN Fan Support articles of the first submission stay only as [labelled context](#help-pages-context-only-not-pairs).

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `cbb7ddca931517f83eee147848d26db6a7c2beca` (tree clean: yes) |
| Package SHA-256 | `01a18f6d2921eeb1647d98e6f12d048212a825eb2e1dacbee594d7507561d605` |
| Host | `runtime/web/server.cjs` of `main` at `a53babc`, merged into the branch (`dd4c506`) because it serves a page's same-origin files (`pale.web` `root` and `public`), which the pictures need. `main` at `4d815e7` changes only `docs/` since then |
| Browser | Chromium 141.0.7390.37 (Playwright 1.56.1) on Node v22.23.2. The same suite also passed once in installed Google Chrome 158.0.8127.107 (`--channel chrome`), on `87fe99c`, whose App code is that of the package commit (only the layout folder changed since): 120 checks over 93 steps, no unexpected console entry or failed request. |
| Viewports | Desktop 1360×900; phone 390×844. The reference pages and Tallyhorn's pages beside them use the same viewports; their pictures are the layout skill's full-page captures, as wide as the viewport and up to 2,400 px tall. |
| Browser time zone | `Asia/Kolkata`, different from the accounts' zones, so that a time shown in the browser's zone would be caught |
| Data and clock | The evaluation dataset (`apps/tallyhorn/data/evaluation/`, fully synthetic), loaded through Infra `env.load_seed` by the test: Ines Albarran's account, and Noa Petrakis's (`data/evaluation/noa/`) in its own run. Game events, incoming offers and time passing are applied through a separate Infra MCP client; the page never calls Infra. Clock `2026-11-30T12:00:00-08:00`. |
| Runs | `browser-tallyhorn-a` (ines, sandbox, clock 2026-11-30T12:00:00-08:00), `browser-tallyhorn-noa` (noa, sandbox, clock 2026-11-30T12:00:00-08:00), `browser-tallyhorn-read-only` (ines, scenario, read tools only, clock 2026-11-30T12:00:00-08:00), `browser-tallyhorn-sweep` (ines, sandbox, clock 2026-11-30T12:00:00-08:00); one account instance each, all synthetic |
| Result | PASS: 120 checks over 93 steps in 26 sequences ([report.json](report.json)); the Node 18 run passed with the same counts |
| Screenshots | JPEG at quality 70, converted from the test's PNG files after the run; `report.json` names the JPEG files. A step that shows the same page as an earlier one (a reload) has a byte-identical picture: w1-03 = p4-06; e1-06 = e1-07; core-w1-01 = core-w1-02; core-w2-01 = core-w2-02; p4-slow-03 = p4-slow-04 |

Reproduce from the repository root (after `npm ci` and `npx playwright install chromium`):

```sh
node apps/tallyhorn/tests/browser.cjs --out docs/validation/tallyhorn/evidence
```

## Evidence index

One row per sequence of the browser test. **Original page** names the ESPN or NBA page that the workflow's Tallyhorn page is laid out like. **Layout** gives the score of each measured pair, linked to its place in the side-by-side report; the reports open from a checkout, because GitHub shows HTML files as source. Where no original can be reached, the row says N/A and why; those pages are listed with their reasons and proposed alternatives in the next table, and none is scored. Help pages are never pairs.

| Workflow / requirement | Scope | Original page | Layout ([desktop](../../../../apps/tallyhorn/evidence/layout/report/index.html), [phone](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html)) | Implemented sequence | Business and MCP tests | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Scores, a game page with its box score, standings, a team and a player | Required (Web page plan W1; test T01; review Must fix 1 pictures, Should fix 3 line score, Should fix 5 older seasons) | ESPN NBA scoreboard and box score | [scoreboard: layout 0.84 -> pass](../../../../apps/tallyhorn/evidence/layout/report/index.html#scoreboard)<br>[game: layout 0.79 -> pass](../../../../apps/tallyhorn/evidence/layout/report/index.html#game) | [W1](#w1-scores-a-game-page-with-its-box-score-standings-a-team-and-a-player) (4 steps) | Browser test W1: the scoreboard follows `tallyhorn.games.list`; the game page's line score and box scores follow `tallyhorn.games.get`; crests and headshots are pictures that loaded; an earlier season's game says box scores are kept for the current season only; business test T01 | Passed |
| Standings, a team page and a player page | Required (Web page plan W1: team, player and injuries) | ESPN NBA standings, team schedule, player page and injuries | [standings: layout 0.90 -> pass](../../../../apps/tallyhorn/evidence/layout/report/index.html#standings)<br>[schedule: layout 0.61 -> pass](../../../../apps/tallyhorn/evidence/layout/report/index.html#schedule)<br>[player: layout 0.51 -> pass](../../../../apps/tallyhorn/evidence/layout/report/index.html#player)<br>[injuries: layout 0.89 -> pass](../../../../apps/tallyhorn/evidence/layout/report/index.html#injuries) | [W1B](#w1b-standings-a-team-page-and-a-player-page) (4 steps) | Browser test W1B: standings follow `tallyhorn.league.get`; the team page `tallyhorn.teams.get`; the player page `tallyhorn.players.get`; the injury report lists every player not active, from `tallyhorn.players.search` and `tallyhorn.players.get` | Passed |
| Claim a player on waivers, re-rank the claims, cancel one | Required (Web page plan W5: a pending claim re-ranked and cancelled; test T10) | N/A: ESPN Fantasy's waiver page exists only inside a league | N/A: ESPN Fantasy page ([below](#pages-with-no-original-to-measure)) | [W5A](#w5a-claim-a-player-on-waivers-re-rank-the-claims-cancel-one) (5 steps) | Browser test W5A: `tallyhorn.fantasy.claims.list` after each control; business tests T10 and "T10 controls" | Passed |
| Example 1: set this week's lineup before lock, starting no one listed questionable or worse | Required (example request 1; Web page plan W4: a move and back, `player_locked` and `week_closed` sent directly, a reload; tests T08–T09) | N/A: ESPN Fantasy's team page exists only inside a league | N/A: ESPN Fantasy page ([below](#pages-with-no-original-to-measure)) | [E1](#e1-example-1-set-this-weeks-lineup-before-lock-starting-no-one-listed-questionable-or-worse) (8 steps) | Browser test E1: `tallyhorn.fantasy.lineup.get` after each move; direct sends return `player_locked` and `week_closed`; business tests T08, T09 | Passed |
| A stale page during a live game | Required (Web page plan: a stale page during a live game; test T13) | N/A: a stale page is a state of Tallyhorn's own | N/A: a state of Tallyhorn's own | [S1](#s1-a-stale-page-during-a-live-game) (3 steps) | Browser test S1: `stale_version` on the open page with the lineup unchanged; the page reloads the current state, and the move then saves; the live game shows its score, period and clock; business test T13 | Passed |
| Score alerts: add (after a lost response), a duplicate, edit, delete | Required (Web page plan W3 alerts, with `duplicate_alert`; tests T05–T07); includes the lost-response retry (T13) | N/A: the ESPN app's score-alert settings exist only in the mobile app | N/A: app-only page ([below](#pages-with-no-original-to-measure)) | [W3A](#w3a-score-alerts-add-after-a-lost-response-a-duplicate-edit-delete) (4 steps) | Browser test W3A: `tallyhorn.alerts.list` after each control; the lost response is resent with the same request ID and creates nothing new; business tests T05–T07, T13 | Passed |
| Example 2: which Herons games this week can I watch at home, and on what | Required (example request 2; Web page plan W2; tests T03–T04) | ESPN Where to Watch for a date. N/A: NBA League Pass's blackout guide (a purchase page, signed out) and the NBA app's broadcaster listing (app only) | [watch: layout 0.75 -> pass](../../../../apps/tallyhorn/evidence/layout/report/index.html#watch) | [E2](#e2-example-2-which-herons-games-this-week-can-i-watch-at-home-and-on-what) (5 steps) | Browser test E2: the panel matches `tallyhorn.watch.options`; another region is answered without changing the account; business tests T03, T04 | Passed |
| Spoiler mode: Tuesday's Herons game stays hidden on every page until Show result | Required (Web page plan W3 spoiler mode; test T05; the approval review's hidden-game check) | N/A: no spoiler-mode page on ESPN; the NBA app's hide-scores setting is app-only | N/A: no web page ([below](#pages-with-no-original-to-measure)) | [W3](#w3-spoiler-mode-tuesdays-herons-game-stays-hidden-on-every-page-until-show-result) (5 steps) | Browser test W3: the scoreboard, the scores strip, the game page, standings and their points columns, the rail and the notice withhold the score; viewing changed no spoiler setting or seen game; business test T05 and the two hidden-game tests | Passed |
| Example 3: Bram's offer, a reply by Ines's rules, and Bram's acceptance | Required (example request 3; Web page plan W5; tests T11–T12) | N/A: ESPN Fantasy's and NFL Fantasy's trade screens exist only inside a league | N/A: ESPN Fantasy page ([below](#pages-with-no-original-to-measure)) | [E3](#e3-example-3-brams-offer-a-reply-by-iness-rules-and-brams-acceptance) (4 steps) | Browser test E3: an Agent-independent read shows the new offer; Bram's acceptance through Infra completes it; business tests T11, T12 | Passed |
| Cancel an offer of your own | Required (Web page plan W5: cancel an own offer; test T12) | N/A: ESPN Fantasy trade page | N/A: ESPN Fantasy page | [W5B](#w5b-cancel-an-offer-of-your-own) (1 step) | Browser test W5B: `tallyhorn.fantasy.trades.list` after a cancelled dialog and a confirmed cancel; business test "T12 controls" | Passed |
| Show result marks the hidden game seen | Required (Web page plan W3: only Show result marks a game seen; test T05) | N/A: no spoiler-mode page on ESPN | N/A: no web page | [W3B](#w3b-show-result-marks-the-hidden-game-seen) (1 step) | Browser test W3B: Show result marks the game seen and shows the score; business test T05 | Passed |
| Add and drop players | Required (Web page plan W4: a 13th player is `roster_full`, a cancelled drop; tests T08–T09) | N/A: ESPN Fantasy's available players exist only inside a league | N/A: ESPN Fantasy page | [W4](#w4-add-and-drop-players) (4 steps) | Browser test W4: `roster_full`, the cancelled and confirmed drop, the added free agent and the matchup, each confirmed over MCP; business test T09 | Passed |
| Accept an offer from another manager | Required (Web page plan W5: accept an offer; test T12) | N/A: ESPN Fantasy trade page | N/A: ESPN Fantasy page | [W5C](#w5c-accept-an-offer-from-another-manager) (1 step) | Browser test W5C: Accept after a cancelled dialog completes the trade, confirmed over MCP; business test "T12 controls" | Passed |
| Links to records that do not exist, and a day with no games | Required (Web page plan: not-found and empty states; audit of unknown addresses) | N/A: Tallyhorn's own not-found and empty states | N/A: states of Tallyhorn's own | [S3](#s3-links-to-records-that-do-not-exist-and-a-day-with-no-games) (5 steps) | Browser test S3: unknown game, team and player links; unknown addresses `#/nonsense`, `#/constructor` and `#/%E0`; an off-season day | Passed |
| Small-screen pass | Required (Web page plan: a phone-size pass; proposal line 114: phone references) | ESPN's scoreboard, box score and standings at 390×844 | [phone scoreboard: layout 0.49 -> below 0.50, explained](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html#scoreboard)<br>[phone game: layout 0.87 -> pass](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html#game)<br>[phone standings: layout 0.37 -> below 0.50, explained](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html#standings) | [M1](#m1-small-screen-pass) (7 steps) | Browser test M: each page fits 390 px; the phone scoreboard keeps each game's channels; the phone standings scroll sideways under a fixed rank and team column | Passed |
| Second account: Noa, an international Lanterns fan with no fantasy team | Required (Web page plan: the second account, which has no fantasy team; tests T04, T06) | N/A: a second run of Tallyhorn's own; its pages are paired under W1 and E2 | N/A: a second account of Tallyhorn's own | [N1](#n1-second-account-noa-an-international-lanterns-fan-with-no-fantasy-team) (5 steps) | Browser test N: Corvane Pass with no blackouts; Noa's time zone in the strip and the rail; the spoiler switch through `tallyhorn.spoilers.set`; Save settings through `tallyhorn.account.update` | Passed |
| Read-only account (scenario profile) | Required (Web page plan: a run whose policy allows only reads) | N/A: a policy state of Tallyhorn's own | N/A: a state of Tallyhorn's own | [S5](#s5-read-only-account-scenario-profile) (2 steps) | Browser test S5: no write controls; the Host refuses a direct write with 403 | Passed |
| Every route and control (GUI standard part 4): reload, back and forward, a direct visit, the links on each page, and lists | Required (GUI standard part 4: every route and control; no unexpected errors; no silent limits; the loading state) | N/A: checks of Tallyhorn's own routes and controls | N/A: checks of Tallyhorn's own | [P4](#p4-every-route-and-control-gui-standard-part-4-reload-back-and-forward-a-direct-visit-the-links-on-each-page-and-lists) (8 steps) | Browser test P4 | Passed |
| Core interaction, W1: Open Scores for Sunday, Nov 29 and click Box score on the Brightwell Plovers at Calder Bay Lanterns game. | Required (core interaction, W1) | As W1 (box score) | N/A: the page is paired under W1 | [CORE-W1](#core-w1-core-interaction-w1-open-scores-for-sunday-nov-29-and-click-box-score-on-the-brightwell-plovers-at-calder-bay-lanterns-game) (2 steps) | Visible result, reload, `tallyhorn.games.get` readback | Passed |
| Core interaction, W2: On Settings tick Alder Sports Network Direct under Services you have, click Save settings, then open Wednesday's Sawbills at Herons game. | Required (core interaction, W2) | As E2 | N/A: the page is paired under E2 | [CORE-W2](#core-w2-core-interaction-w2-on-settings-tick-alder-sports-network-direct-under-services-you-have-click-save-settings-then-open-wednesdays-sawbills-at-herons-game) (2 steps) | Visible result, reload, `tallyhorn.account.get` and `tallyhorn.watch.options` readback | Passed |
| Core interaction, W3: On Alerts choose Close game, Calder Bay Lanterns, within 5 points, and click Add alert. | Required (core interaction, W3) | N/A: app-only alert settings | N/A: app-only page | [CORE-W3](#core-w3-core-interaction-w3-on-alerts-choose-close-game-calder-bay-lanterns-within-5-points-and-click-add-alert) (2 steps) | Visible result, reload, `tallyhorn.alerts.list` readback | Passed |
| Core interaction, W4: On My Team move Rafe Castellan from the bench to F1. | Required (core interaction, W4) | N/A: ESPN Fantasy team page | N/A: ESPN Fantasy page | [CORE-W4](#core-w4-core-interaction-w4-on-my-team-move-rafe-castellan-from-the-bench-to-f1) (2 steps) | Visible result, reload, `tallyhorn.fantasy.lineup.get` readback | Passed |
| Core interaction, W5: On Trades tick Gunnar Ilves (you give) and Bakari Eze (you get) with Glass Cleaners, and click Send offer. | Required (core interaction, W5) | N/A: ESPN Fantasy trade page | N/A: ESPN Fantasy page | [CORE-W5](#core-w5-core-interaction-w5-on-trades-tick-gunnar-ilves-you-give-and-bakari-eze-you-get-with-glass-cleaners-and-click-send-offer) (2 steps) | Visible result, reload, `tallyhorn.fantasy.trades.list` readback | Passed |
| Shared state: an Agent write appears on the open page without a click | Required (shared state, as in Lyra: an Agent write shows on the open page; two browser zones) | N/A: a check of Tallyhorn's own | N/A: a check of Tallyhorn's own | [P4-SHARED](#p4-shared-shared-state-an-agent-write-appears-on-the-open-page-without-a-click) (2 steps) | Browser test: a separate Agent MCP client's write appears without a click; the same text in Asia/Kolkata and America/Los_Angeles | Passed |
| Time passing alone: the page reads again after the clock moves | Required (the clock moves with no event; the page reads again) | N/A: a check of Tallyhorn's own | N/A: a check of Tallyhorn's own | [P4-CLOCK](#p4-clock-time-passing-alone-the-page-reads-again-after-the-clock-moves) (1 step) | Browser test: Ezra Kallio reads locked after Infra moves the clock past his game | Passed |
| A slow Host: a timed-out read is sent again; when every attempt times out, an in-page error with Try again | Required (GUI standard part 4 and lessons 13 and 16: a slow Host must not hang the page, and the status line never claims what it did not check) | N/A: a check of Tallyhorn's own | N/A: a check of Tallyhorn's own | [P4-SLOW](#p4-slow-a-slow-host-a-timed-out-read-is-sent-again-when-every-attempt-times-out-an-in-page-error-with-try-again) (4 steps) | Browser test P4-SLOW, in a tab of its own: a read that times out once is sent again; when every attempt times out, an in-page error with Try again, which then loads the page; failed background checks make the status line say the page may be out of date, until a good check | Passed |

### Pages with no original to measure

These pages are left out of both measurement lists. Each N/A page has its reason beside it, and the last column gives the alternative proposed in the reply to the review.

| Original page | Status | Reason | Tallyhorn's page and its evidence | Alternative proposed |
| --- | --- | --- | --- | --- |
| NBA League Pass's blackout guide, https://www.nba.com/watch/league-pass-stream (planned as watch-blackout) | N/A | NBA League Pass's blackout guide is no longer a page of its own: signed out, `nba.com/watch/league-pass-stream` redirects to the League Pass purchase page, whose only blackout content is a location-specific block (and nba.com refuses a scripted browser). The page was saved by hand, signed out, on 2026-12-02; no picture of it is published. | The game page's Where to watch with Corvane Pass blacked out in the home market (E2 step 2) | ESPN's Where to Watch is already measured for the channels of a day (`watch`, 0.75). The blackout behaviour itself is shown in sequence E2 (Corvane Pass blacked out in the home market, another region answered without changing the account) and covered by business tests T03 and T04. |
| ESPN Fantasy: the team page, the matchup, available players, waivers, the trade page and the league standings; NFL Fantasy's trade offer screen | N/A | These pages exist only inside a fantasy league, with the account's own team and the other managers in it. The contributor has no ESPN Fantasy or NFL Fantasy league or team and did not create one for this submission (the review notes that one can be created free of charge), so these pages were not captured. | My Team, Matchup, Players, Claims, Trades and Fantasy league: E1, S1, W4, W5A, E3, W5B, W5C | Tallyhorn's fantasy pages follow the proposal's W4 and W5 plan (slots then bench, with games, injury status and lock; claims in rank order; trades with both sides and season averages). The ESPN Fan Support articles stay as context for the rules. |
| The ESPN app's favourite-team and score-alert settings | N/A | They exist only in the ESPN mobile app; there is no web page to capture or measure. | Alerts and Settings: W3A, N1 | The alerts follow the proposal's W3 plan (kind, team and margin, with Add, Edit and Delete); W3A shows each step. |
| A list of past ESPN alerts (for Notices) | N/A | ESPN sends alerts as push notifications from its app; no ESPN web page lists them. | Notices: W3 step 3, P4 step 5 | Notices follow the proposal's W3 plan (newest first, a hidden game's notice withholds the score), with "Showing N of M" and page links. |
| espn.com's favourites editor (for Settings) | N/A | It needs a signed-in ESPN account; the captures were taken signed out, and the contributor is not signed in to ESPN. | Settings: W3 step 5, N1 steps 4–5 | Settings follow the proposal's W3 plan (time zone, favourite teams and players, a spoiler switch per team with the time it was turned on). |
| A spoiler-mode or hide-scores setting (the NBA app) | N/A | The proposal expected none on the web: the NBA app's setting, if offered, is in the mobile app only, and ESPN has no spoiler mode. | Spoiler mode: W3, W3B | None needed: the proposal says "otherwise no matching page". |
| The NBA app's broadcaster listing on its game page | N/A | It exists only in the NBA mobile app. | The game page's Where to watch: E2 steps 2–4 | ESPN's Where to Watch (`watch`, measured) for the channels of a day; the blackout as in the row for League Pass above. |

## Reference pages beside Tallyhorn

The measured pairs, at the same viewport on both sides. The pictures are the layout skill's full-page captures: as wide as the viewport, and as tall as the page up to 2,400 px, so the two pictures of a pair can differ in height. Tallyhorn's pages are in the evaluation dataset at its clock (Monday 30 November 2026, 12:00 Pacific, Ines Albarran's account), except `injuries`, measured in a second run at Sunday 1 November 2026, 12:00 Pacific, when the dataset holds three injured players on three teams (at its own clock it holds one). Each original page was captured live on 2026-12-02, signed out; its address is its own. The last column links the browser-test screenshots of the same page in the sequences; where their state differs from the measured one, the column says so. Tallyhorn's pages were measured at `d11000b`; measured again on the package commit `cbb7ddc` (without pictures), their candidate facts are byte-identical, desktop and phone (cmp).

**Desktop, 1360×900** ([report](../../../../apps/tallyhorn/evidence/layout/report/index.html)):

| Pair | Original page (signed out) and state | Address, captured 2026-12-02 | Reference | Tallyhorn page and state | Tallyhorn | Layout | The same page in the sequences |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| scoreboard | ESPN NBA scoreboard, Tue Dec 1 2026, all games final | https://www.espn.com/nba/scoreboard/_/date/20261201 | [reference](../../../../apps/tallyhorn/evidence/layout/report/shots/ref-772a5eef36e83759a46cab051d387ecf92738d64471a62e6adac5484fef533ad.jpg) | `#/scores/2026-11-20`: Fri Nov 20 2026, three finals | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report/shots/app-3d4c0bfafd4f04ce2159685ace5fdd6dbbdc9ebe198dd3bed92770587c2611ad.jpg) | [0.84](../../../../apps/tallyhorn/evidence/layout/report/index.html#scoreboard) | [w1-01](w1-01.jpg), [w1-02](w1-02.jpg) (Mon Nov 30 and Tue Dec 1, at the dataset clock) |
| game | ESPN box score: Pacers 124–107 Cavaliers, final, Dec 1 2026 | https://www.espn.com/nba/boxscore/_/gameId/401910068 | [reference](../../../../apps/tallyhorn/evidence/layout/report/shots/ref-609cc9efc59269b75ba1c084951f7c0ceed53c6fb7ed731355684b6ab53b7147.jpg) | `#/game/g-20261120-grs-cbl`: Greymoor Shrikes 102–116 Calder Bay Lanterns, final, with the line score and both box scores | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report/shots/app-011b94192f3acde04690662a14cda8a06a69177445453a9bf21538eeb944a37e.jpg) | [0.79](../../../../apps/tallyhorn/evidence/layout/report/index.html#game) | [w1-03](w1-03.jpg), [core-w1-01](core-w1-01.jpg) (two other finals) |
| standings | ESPN NBA standings, 2026-27 | https://www.espn.com/nba/standings | [reference](../../../../apps/tallyhorn/evidence/layout/report/shots/ref-067c2088bc9b94db4dbfac308337b7173deaf3217f4a17cc6d97950fd3409bc8.jpg) | `#/standings`: 2026-27 | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report/shots/app-12ec8ba4d5f4e585c9b56ad644f2160214cb73a79faca03d038090518a50c5b7.jpg) | [0.90](../../../../apps/tallyhorn/evidence/layout/report/index.html#standings) | [w1b-01](w1b-01.jpg) |
| schedule | ESPN Golden State Warriors schedule, 2026-27 | https://www.espn.com/nba/team/schedule/_/name/gs | [reference](../../../../apps/tallyhorn/evidence/layout/report/shots/ref-aab16cb467124b3be0e2140c8fab93d84de123fd61cf72c9f4633f19a32f6504.jpg) | `#/club/tm-herons`: Port Alder Herons, record and schedule | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report/shots/app-35fb14b88b1a15a2e4ef2dedafc68c33a012cd52172af52591d8e8fd013ce7fe.jpg) | [0.61](../../../../apps/tallyhorn/evidence/layout/report/index.html#schedule) | [w1b-02](w1b-02.jpg), [e2-01](e2-01.jpg) (e2-01 at Wednesday 8:00 am) |
| player | ESPN player page: Stephen Curry | https://www.espn.com/nba/player/_/id/3975/stephen-curry | [reference](../../../../apps/tallyhorn/evidence/layout/report/shots/ref-9501608eb3e6a5c63adfdb210c702916bb8c1c7c75eb25f186a07a3ffa802b6a.jpg) | `#/player/pl-dario-venn`: Dario Venn's season averages, game log and injury report | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report/shots/app-c2721c014869aac94f9fe5f5dc5ee374c811179c06ab1cb020e005c772f0d2ce.jpg) | [0.51](../../../../apps/tallyhorn/evidence/layout/report/index.html#player) | [w1b-03](w1b-03.jpg) |
| watch | ESPN Where to Watch, NBA, Wed Dec 2 2026, before tip-off | https://www.espn.com/where-to-watch/leagues/nba/_/dates/20261202 | [reference](../../../../apps/tallyhorn/evidence/layout/report/shots/ref-5995421560211c06e8013ca2fdfecb274686d6522a78fdec836fd2d1c0bc0f70.jpg) | `#/watch/2026-12-02`: Wednesday's three games before tip-off | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report/shots/app-fbacede621ad03ed1068e34d8394b49cf7e51d2d7abd414869e459fed97b9b37.jpg) | [0.75](../../../../apps/tallyhorn/evidence/layout/report/index.html#watch) | [e2-05](e2-05.jpg) (Thu Dec 3, at Wednesday 8:00 am) |
| injuries | ESPN NBA injuries, league-wide | https://www.espn.com/nba/injuries | [reference](../../../../apps/tallyhorn/evidence/layout/report/shots/ref-94b15e19db4ae983ff6bc6da8f945aca537d24e2a9dd70f72c4850a12a2016ba.jpg) | `#/injuries` at Sun Nov 1 2026, 12:00 Pacific: 3 injured players on 3 teams | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report/shots/app-5dd8edacacca5de16676054a1ac49f5bd0fcb238de33924490193dbeeb3a4fa7.jpg) | [0.89](../../../../apps/tallyhorn/evidence/layout/report/index.html#injuries) | [w1b-04](w1b-04.jpg) (at the dataset clock: one injured player) |

**Phone, 390×844** ([report](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html)):

| Pair | Original page (signed out) and state | Address, captured 2026-12-02 | Reference | Tallyhorn page and state | Tallyhorn | Layout | The same page in the sequences |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| scoreboard | ESPN NBA scoreboard at 390×844, as above | https://www.espn.com/nba/scoreboard/_/date/20261201 | [reference](../../../../apps/tallyhorn/evidence/layout/report-phone/shots/ref-8741df8ec17c950828f1004cef1d08adac0bdd9c88aab93d40b95c4ee3582751.jpg) | `#/scores/2026-11-20` at 390×844 | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report-phone/shots/app-9d1e4dfa53787963026629784c2a31c3cdeeb16431fca4486e5288b2594d7e23.jpg) | [0.49](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html#scoreboard) | [m1-01](m1-01.jpg) (Tue Dec 1) |
| game | ESPN box score at 390×844, as above | https://www.espn.com/nba/boxscore/_/gameId/401910068 | [reference](../../../../apps/tallyhorn/evidence/layout/report-phone/shots/ref-3492535cf3487902bdd80d9dd62babd3eb9660dd66aa659759656ab864f5d6cd.jpg) | `#/game/g-20261120-grs-cbl` at 390×844 | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report-phone/shots/app-a51eaebfe1eb9bb2c6ed5bcacdd121342d6b66a7ce9899ef024f5541ab8b8553.jpg) | [0.87](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html#game) | [m1-02](m1-02.jpg) (a game before tip-off) |
| standings | ESPN NBA standings at 390×844 | https://www.espn.com/nba/standings | [reference](../../../../apps/tallyhorn/evidence/layout/report-phone/shots/ref-fa8b23bbca1aab386de4dc22ae79dbcf4450759d449acf20724f8f81b91e20d1.jpg) | `#/standings` at 390×844 | [Tallyhorn](../../../../apps/tallyhorn/evidence/layout/report-phone/shots/app-47ea6c58286a92a4f7d76ed201d44bc1b34b23c63d3d3b824cb238d2102e7afd.jpg) | [0.37](../../../../apps/tallyhorn/evidence/layout/report-phone/index.html#standings) | [m1-07](m1-07.jpg) |

The [layout README](../../../../apps/tallyhorn/evidence/layout/README.md#result) gives the averages, the scores of the package pushed before this round (`343d097`: desktop 0.63 over the same 7 pairs, phone 0.52), and the reading of each pair. That package had no injuries page, so its `injuries` score is for the Dunmore Wrens' team page with its Injuries list (`#/club/tm-wrens`); every other pair measured the same Tallyhorn page and state. Desktop `player` (0.51) and `schedule` (0.61) are the lowest: ESPN's pages have a right rail of news cards, and Tallyhorn has no news. On the phone, `scoreboard` (0.49) and `standings` (0.37) are below 0.50, explained beside each pair: Tallyhorn's game rows and its kept rail of favourite teams read as a one-across card grid, and ESPN's phone standings are two tables side by side where Tallyhorn's is one table with a sticky team column. The scores support layout review; they are not App acceptance.

## Help pages: context only, not pairs

The first submission used these ESPN Fan Support articles in place of the signed-in ESPN Fantasy screens, as the approval review accepted. A help page describes a rule; it is not the page itself. So they are not pairs and are not scored, and they stay here only as context for Tallyhorn's rules, by address. Their screenshots of 2026-12-01 (1360×759) are removed, as are the six ESPN product captures of that submission, which the 1360×900 pages above replace.

| Help page | Address | What it informs in Tallyhorn | Tallyhorn screens |
| --- | --- | --- | --- |
| Lineup Lock Times | https://support.espn.com/hc/en-us/articles/360000977452-Lineup-Lock-Times | Each player locks at his own game's start | [e1-01](e1-01.jpg), E1 step 3 |
| Claim a Player Off Waivers | https://support.espn.com/hc/en-us/articles/360000959352-Claim-a-Player-Off-Waivers | Waivers run daily around 3:00 AM; dropped players go to waivers | [w5a-01](w5a-01.jpg), [w4-02](w4-02.jpg) |
| Waivers Overview | https://support.espn.com/hc/en-us/articles/360000960312-Waivers-Overview | Claims are decided by waiver order, and the winning team moves to the end | [w5a-02](w5a-02.jpg) |
| Proposing and Accepting Trade Offers | https://support.espn.com/hc/en-us/articles/360000959252-Proposing-and-Accepting-Trade-Offers | Choose a team, the players to give and to get, and send; accept or reject an offer | [e3-03](e3-03.jpg), [w5c-01](w5c-01.jpg) |

## Core interactions

For each required workflow with a write, the test makes the write from the page. It then checks, in order, the visible result, a reload that still shows it, and the MCP readback through a separate Agent session (`report.json`, `core_interactions`). Independent changes go the other way: an Agent MCP write made while Alerts is open shows without a click ([p4-shared-01](p4-shared-01.jpg)), and incoming events applied through Infra show when the page reads again (E1, E2, E3, W5C).

| Workflow | Write, from the page | Page | Visible result | After a reload | MCP readback | Screens |
| --- | --- | --- | --- | --- | --- | --- |
| W1 | Open Scores for Sunday, Nov 29 and click Box score on the Brightwell Plovers at Calder Bay Lanterns game. | `#/game/g-20261129-brp-cbl` | Brightwell Plovers — 2-10 — 98 — Final — Sun, Nov 29, 2026 — Harbor Light Center, Calder Bay — Calder Bay Lanterns — 8-3 — 107 \| TEAM 1 2 3 4 T — Brightwell Plovers — 26 21 28 23 98 — Calder Bay Lanterns — 25 27 24 31 107 | The same | `games.get BRP 98, CBL 107; line 26-21-28-23 / 25-27-24-31` | [core-w1-01](core-w1-01.jpg), [core-w1-02](core-w1-02.jpg) |
| W2 | On Settings tick Alder Sports Network Direct under Services you have, click Save settings, then open Wednesday's Sawbills at Herons game. | `#/game/g-20261202-rsb-pah` | Your services can show this game in Port Alder. | The same | `account.get services Cordline TV, Corvane Pass, Alder Sports Network Direct; watch.options watchable false → true` | [core-w2-01](core-w2-01.jpg), [core-w2-02](core-w2-02.jpg) |
| W3 | On Alerts choose Close game, Calder Bay Lanterns, within 5 points, and click Add alert. | `#/alerts` | Close game · — Calder Bay Lanterns — · within 5 points — Since Nov 30, 2026, 12:00 PM PST — Edit — Delete | The same | `alerts.list close_game Calder Bay Lanterns within 5` | [core-w3-01](core-w3-01.jpg), [core-w3-02](core-w3-02.jpg) |
| W4 | On My Team move Rafe Castellan from the bench to F1. | `#/team` | F1 — Rafe Castellan — G/F · WMK — @ BRP — Tue, Dec 1 5:00 PM PST — 3 18.8 0.0 Locks Dec 1, 2026, 5:00 PM PST — Move to… — Bench — G1 — G2 — F2 — UTIL1 — UTIL2 — Move \| Bench — Tobias Oyelaran — F · HAL — vs BRP — Mon, Nov 30 7:30 PM PST — 4 49.6 – Locks Nov 30, 2026, 7:30 PM PST — Move to… — F1 — F2 — UTIL1 — UTIL2 — Move — Drop | The same | `lineup.get F1 Rafe Castellan; bench includes Tobias Oyelaran` | [core-w4-01](core-w4-01.jpg), [core-w4-02](core-w4-02.jpg) |
| W5 | On Trades tick Gunnar Ilves (you give) and Bakari Eze (you get) with Glass Cleaners, and click Send offer. | `#/trades` | Your offer to Glass Cleaners — Pending — Expires Dec 2, 2026, 12:00 PM PST — You get — Bakari Eze — F · DUN · 19.6 FPTS — You give — Gunnar Ilves — C · BRP · 26.3 FPTS — Cancel offer | The same | `trades.list outgoing pending: Gunnar Ilves for Bakari Eze` | [core-w5-01](core-w5-01.jpg), [core-w5-02](core-w5-02.jpg) |

## Provoked failures and recovery

The GUI standard counts only unhandled script errors and unexpected failed requests as defects. Each failure the test provokes on purpose is listed here, with the message the page shows and the recovery. Tallyhorn's refusals come back as normal responses and are worded as sentences where they happen. The interrupted and denied requests are recorded in `report.json` (`console`), each marked expected.

| Case | Step | Message shown | Recovery | Failed request and console |
| --- | --- | --- | --- | --- |
| Interrupted request: the response to a new alert is lost after Tallyhorn commits it | [w3a-01](w3a-01.jpg) | Alert added. (The first response was lost; the same request was sent again, so it was applied once.) \| request IDs equal: true | The page resends the same request by itself; Tallyhorn answers with the stored result, so one alert exists (the MCP readback confirms it). | `POST /api/call net::ERR_CONNECTION_RESET`, recorded as expected |
| Stale page: a score event changed the version while My Team was open | [s1-01](s1-01.jpg), [s1-02](s1-02.jpg) | Something changed since this page was loaded (a game update, the assistant, another window or time passing), so nothing was saved. The page now shows the current state; try again. | Move Anton Reyes into UTIL1 again (no Refresh needed); then move Silas Renner back into UTIL1. UTIL1: Anton Reyes → Silas Renner | None: a normal response carrying the refusal |
| Denied by the run's policy: a lineup save sent to the Host in a read-only run | S5 step 2 | HTTP 403 "Business operation not permitted" | Nothing changes; the page hides write controls in such a run (s5-01). | `POST /api/call HTTP 403`, recorded as expected |
| Refused: moving a locked player, sent straight to the Host (the page offers no control for it) | E1 step 3 | HTTP 200, status player_locked | The lineup is unchanged (MCP readback). | None: a normal response carrying the refusal |
| Refused: a change to a closed week, sent straight to the Host | E1 step 8 | status week_closed | Nothing changes; the week 6 page shows no controls (e1-06). | None: a normal response carrying the refusal |
| Refused: a 13th player | [w4-01](w4-01.jpg), [w4-02](w4-02.jpg) | The roster already has 12 players. Choose a player to drop. | On My Team click Drop on Hollis Brandvold, then Cancel; then Drop and confirm. Hollis Brandvold was dropped. | None: a normal response carrying the refusal |
| Refused: a second alert of the same kind for the same team | [w3a-02](w3a-02.jpg) | There is already an alert of that kind for that team. | Nothing is added (MCP readback). | None: a normal response carrying the refusal |
| Move without a target | [p4-07](p4-07.jpg) | Choose where to move Dario Venn first. | Nothing is saved; the page asks where to move him. | None: a normal response carrying the refusal |
| Unknown record and unknown address | [s3-01](s3-01.jpg), [s3-04](s3-04.jpg) | Nothing here — Tallyhorn has no such game, team or player. Check the link, or start from Scores. | A "Go to Scores" button. For an unknown address (#/nonsense, #/constructor, #/%E0) the page says "Tallyhorn has no page at this address", and no section is highlighted. | None: a normal response carrying the refusal |

Unexpected console errors and failed requests: 0. Expected entries: 24 (browser-tallyhorn-a, browser-tallyhorn-read-only, browser-tallyhorn-sweep). Requests cancelled because the page moved on to another page (5 fetch requests) are counted apart, in `cancelled_when_page_moved_on`, and are not failures.

**Load refusals, retried and recovered.** Under load the Host answers HTTP 400 when Core's state lock is busy ("App is locked; retry later") or when its call to Tallyhorn times out. The test counts such a 400 as expected only if its recorded body is one of those two messages, the page sent the same call again, and the page then recovered; it is listed here with its count, and every other failed request fails the run. In this run: none. The test's own Agent and Infra calls retried Core's lock answer 0 times.

### Refused, empty and error states in the proposal

The proposal's sequences paragraph (line 116) and its acceptance controls list these refused, empty and error states. Each is shown in a sequence, or has the reason it cannot be reached from the page and the business test that covers it.

| State | Where it is listed | Evidence, or why the page cannot reach it | Business test |
| --- | --- | --- | --- |
| `roster_full`: a 13th player | Proposal, sequences | W4 step 1 | T09 |
| `duplicate_alert`: a second `game_final` rule for a team | Proposal, sequences | W3A step 2 | T07 |
| `player_locked` and `week_closed`, sent directly | Proposal, sequences | E1 steps 3 and 8 | T09 |
| A read-only run: no write controls; a direct write refused | Proposal, sequences | S5 steps 1–2 | none (the Host's policy) |
| `stale_version` during a live game, then Refresh | Proposal, sequences | S1 steps 1–2 | T13 |
| Not-found links, an unknown address and a day with no games | Proposal, sequences and captures | S3 steps 1–5 | none (page states) |
| The second account, with no fantasy team | Proposal, sequences | N1 step 2 | T04, T06 |
| A blacked-out game | Proposal, captures | E2 step 2 | T03 |
| A locked player, shown with no Move control | Proposal, captures | E1 step 1 | T08 |
| A reload, and a direct visit to every route | Proposal, sequences | E1 step 7; P4 step 3 | none (page behaviour) |
| A lost response | Approval review (T13) | W3A step 1 | T13 |
| `invalid_transition`, `target_not_found`, `ambiguous_target` | Acceptance W1 and W5 controls | Not reachable from the page: they are refusals of Infra events, and the page never calls Infra. | T02, "T02 controls", T12 |
| `not_found` for an unknown region | Acceptance W2 control | Not reachable: the region picker offers only Tallyhorn's regions. | "T04 controls" |
| A stale `account.update` | Acceptance W2 control | Reachable through the same version check as S1; S1 shows the page's handling of `stale_version`. | "T04 controls" |
| A postponed game has no watch options | Acceptance W2 control | Reachable, not in a sequence: a postponed game's page shows its Postponed status and an empty Where to watch panel, with no channel and no verdict. | "T04 controls" |
| `not_started`: marking a game seen before it starts | Acceptance W3 control | Not reachable: Show result appears only on a game whose result is withheld, which has started. | T07 |
| `invalid_time_zone` | Acceptance W3 control | Not reachable: the time zone is chosen from a fixed list of IANA zones. | T07 |
| `ineligible_slot` | Acceptance W4 control | Not reachable: Move lists only the slots that fit the player's positions. | T09 |
| `offer_expired`, `not_pending` | Acceptance W5 control; the implementation review | Accept and Reject are offered only on pending offers; an offer that expires or is answered while the page is open gets its sentence ("This offer has expired.", "This is no longer pending, so it cannot be changed."). | T12, "T10 controls" |
| `idempotency_conflict` | T13 | Not reachable: the page reuses a request ID only to resend the same change. | T13 |
| `permission_denied`: an Infra operation from the Agent | T13 | Not reachable: the page has no Infra control, and the Host refuses `env.*` and Infra-only calls with 403 (the implementation review sent four: `env.snapshot`, `env.reset`, `tallyhorn.fantasy.waivers.process` and `tallyhorn.games.start`). | T13 |

## Routes and controls

Sequence [P4](#p4-every-route-and-control-gui-standard-part-4-reload-back-and-forward-a-direct-visit-the-links-on-each-page-and-lists) checks part 4 of the GUI standard on a separate run of the dataset, and records:
- **Open each of the 25 routes through the page.** 25 routes; dead controls: none; pictures not loaded: none; 321 distinct page links found
- **Go back three times, then forward three times.** same, same, same, same, same, same
- **Reload each route, and open each route directly in a new tab.** Differences: none
- **Open up to three of each kind of link found on the pages.** scores 3, club 3, game 3, notices 3, watch 3, player 3, standings 3, matchup 2, players 3, alerts 2, claims 3, trades 3; broken: none
- **Open Players › All players, then page 4; open Notices, then its last page.** Players: Showing 1–50 of 156 players → Showing 151–156 of 156 players; Notices: Showing 1–50 of 152 notices → Showing 151–152 of 152 notices ([p4-05](p4-05.jpg))
- **From Notices, click Standings; then click My Team and, before it shows, open a game page.** Loading seen: {"view":"standings","nav":"Standings","old":0}; after the quick switch: game with Scores marked ([p4-06](p4-06.jpg))
- **On My Team click Move for Dario Venn without choosing where to move him.** Choose where to move Dario Venn first. ([p4-07](p4-07.jpg))
- **On Notices click "The offer" on a trade notice, then "The claim" on a waiver notice.** Offer from Tidewater Triples (rejected); claim for Jory Pell (lost) ([p4-08](p4-08.jpg))

Dead controls in the whole run: 0. Each visible control must change something: the page, the address, a dialog, the status line or its own value.

## Reference product

ESPN's public NBA pages, for the league workflows: scoreboard, box score, standings, team schedule, player page, injuries and Where to Watch. NBA League Pass's blackout guide is N/A (see the table above). They are workflow comparisons, not designs to copy: Tallyhorn keeps its own name, mark, colours and synthetic league, and shows no ESPN or NBA logo. The [layout README](../../../../apps/tallyhorn/evidence/layout/README.md#how-it-was-measured) says how the reference pages were captured, what the capture script removes before measuring (ESPN's invisible viewport image, ad slots, the sponsored feed and the consent layer) and what it blurs after.

## Ordered sequences

Each step lists the actual control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### W1. Scores, a game page with its box score, standings, a team and a player

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the access link. | Scores for Monday, Nov 30 (the day of the next games), each game with both teams, its start time in Pacific time, its channels and venue. Across the top, the scores strip shows Sunday's finals and Monday's start times; on the right, the rail shows the Herons' record, next game and where to watch, and the three latest notices. | 2 games; first: 4:00 PM PST — Rushford Sawbills — 3-9 — Dunmore Wrens — 5-5 — Venue — Wrenfield Center — TV — Dunmore 24 · Rushford Sports Channel — Preview \| strip: Final LVB 103 TAM 114 / Final BRP 98 CBL 107 / 4:00 PM PST RSB DUN / 7:30 PM PST BRP HAL \| rail: Port Alder Herons — 6-6 · Streak W1 — Next: @ Calder Bay Lanterns · Tue, Dec 1, 7:00 PM PST — None of your services can show it. — Game page and where to watch | [w1-01](w1-01.jpg) |
| 2 | Click › for the next day. | Tuesday, Dec 1: Port Alder Herons at Calder Bay Lanterns at 7:00 PM PST on Bayline Sports and Alder Sports Network. | 7:00 PM PST — Port Alder Herons — 6-6 — Calder Bay Lanterns — 8-3 — Venue — Harbor Light Center — TV — Bayline Sports · Alder Sports Network — Preview | [w1-02](w1-02.jpg) |
| 3 | Open Saturday's Sawbills at Herons game page. | The final score at the top between both crests; the line score (from the scores recorded at the end of each quarter) and both box scores below, as games.get returns them; Where to watch, the game information and the standings in the right rail. | Score 105–128; line score 27 28 29 21 / 38 28 29 33 | [w1-03](w1-03.jpg) |
| 4 | Open a game from the 2024–25 season (Greymoor Shrikes at Brightwell Plovers, Jan 3, 2025). | The final score, and a note that Tallyhorn keeps box scores for the current season only. | Box score — Tallyhorn keeps box scores for the current season only; games from earlier seasons have the final score. | [w1-04](w1-04.jpg) |

### W1B. Standings, a team page and a player page

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Standings. | The 2026-27 table in league.get order: rank, team, W, L, Pct, GB, home, away, points per game for and against, their difference, streak and the last ten, with the rail on the right. | Halden Grebes, Greymoor Shrikes, Calder Bay Lanterns, …; first row: 1 — Halden Grebes — 10 2 .833 – 6-1 4-1 118.4 106.4 +12.0 W3 8-2 | [w1b-01](w1b-01.jpg) |
| 2 | Click the Port Alder Herons. | The team page with its record, schedule (results and start times, each row on one line) and roster. | Port Alder Herons — 6-6 · Streak W1 · Alder Point Arena, Port Alder · Alder Sports Network \| rows 30–33 px tall | [w1b-02](w1b-02.jpg) |
| 3 | Click Dario Venn in the roster. | His page with season averages, game log and injury report. | 12 30.0 21.4 3.0 5.6 1.3 0.0 1.8 3.0 37.1 | [w1b-03](w1b-03.jpg) |
| 4 | Open Injuries. | Every player listed questionable, doubtful or out, by team, with his status, note and expected return, as players.search and players.get give them. | Dunmore Wrens — NAME POS EST. RETURN STATUS COMMENT UPDATED — Hollis Brandvold — F Tue, Dec 8 Out Right ankle sprain in practice. Re-evaluated next week. Nov 27, 2026, 10:20 AM PST | [w1b-04](w1b-04.jpg) |

### W5A. Claim a player on waivers, re-rank the claims, cancel one

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Players › On waivers; for Dayo Ashworth choose "Drop Hollis Brandvold" and click Claim. | The claim is made for Wednesday's run; claims.list shows it pending. | Claim made for Dayo Ashworth. It runs Dec 2, 2026, 1:00 AM PST. | [w5a-01](w5a-01.jpg) |
| 2 | Open Claims and click "Move up" on Dayo Ashworth. | Dayo Ashworth is #1 and Kian Ashdown #2. | {"Dayo Ashworth":1,"Kian Ashdown":2} | [w5a-02](w5a-02.jpg) |
| 3 | Click "Move down" on Dayo Ashworth. | Kian Ashdown is #1 again and Dayo Ashworth #2. | {"Kian Ashdown":1,"Dayo Ashworth":2} | [w5a-03](w5a-03.jpg) |
| 4 | Click "Cancel claim" on Dayo Ashworth, then Cancel in the dialog. | Nothing changes: the claim stays pending. | Pending claims: Kian Ashdown, Dayo Ashworth | [w5a-04](w5a-04.jpg) |
| 5 | Click "Cancel claim" again and confirm. | The claim is cancelled and moves to past claims. | Claim cancelled. | [w5a-05](w5a-05.jpg) |

### E1. Example 1: set this week's lineup before lock, starting no one listed questionable or worse

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies the 3:10 pm injury update and the Sawbills' 4:00 pm start, and moves the clock to 4:40 pm. Open My Team. | Week 7: Tobias Oyelaran in F1, listed questionable, locking at 7:30 PM PST; Ezra Kallio on the bench, locked since 4:00 PM PST with no Move control; Rafe Castellan on the bench. | F1 — Tobias Oyelaran — F · HAL — Questionable — vs BRP — Mon, Nov 30 7:30 PM PST — 4 49.6 0.0 Locks Nov 30, 2026, 7:30 PM PST — Move to… — Bench — F2 — UTIL1 — UTIL2 — Move \| Bench — Ezra Kallio — F · RSB — @ DUN — Mon, Nov 30 4:00 PM PST — 4 26.3 – 🔒 Locked since Nov 30, 2026, 4:00 PM PST — Drop | [e1-01](e1-01.jpg) |
| 2 | For Rafe Castellan choose "F1" and click Move. | One lineup.set puts Rafe in F1 and moves Tobias to the bench; the other six slots stay; Ezra stays on the bench. | Lineup saved. Tobias Oyelaran moved to the bench. | [e1-02](e1-02.jpg) |
| 3 | Send lineup.set putting Ezra Kallio in F1 straight to the Host (the page offers no control for a locked player). | Tallyhorn refuses it with player_locked; the lineup is unchanged. | HTTP 200, status player_locked | (no visible change) |
| 4 | Move Tobias Oyelaran into F1, then Rafe Castellan back into F1. | Each move is one save; the lineup ends as before, Rafe in F1. | F1: Tobias Oyelaran → Rafe Castellan | [e1-04](e1-04.jpg) |
| 5 | For Rafe Castellan choose "Bench" and click Move; then move him back into F1. | F1 is empty after the first save; the second puts Rafe back. | F1: empty → Rafe Castellan | [e1-05](e1-05.jpg) |
| 6 | Choose Week 6 in the week picker. | Week 6 is complete: its lineup shows without Move or Drop controls. | Week 6 is complete. Its lineup is shown as it stood and cannot change. | [e1-06](e1-06.jpg) |
| 7 | Reload the browser tab on the week 6 link. | The deep link renders the same page again. | Route #/team/6 | [e1-07](e1-07.jpg) |
| 8 | Send lineup.set on the week 6 lineup straight to the Host. | Tallyhorn refuses it with week_closed. | status week_closed | (no visible change) |

### S1. A stale page during a live game

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies a score event for the live Sawbills game. On the open page, move Anton Reyes into UTIL1. | Tallyhorn refuses the stale version; the page says so and then shows the current state by itself; the lineup is unchanged. | Something changed since this page was loaded (a game update, the assistant, another window or time passing), so nothing was saved. The page now shows the current state; try again. | [s1-01](s1-01.jpg) |
| 2 | Move Anton Reyes into UTIL1 again (no Refresh needed); then move Silas Renner back into UTIL1. | The move saves now; the second move restores the lineup. | UTIL1: Anton Reyes → Silas Renner | [s1-02](s1-02.jpg) |
| 3 | Open Scores for Monday, Nov 30. | The live Sawbills game shows its score and period: 27–24, Q1 with 3:10 left, as games.get gives it, on its card and in the scores strip. | Q1 · 3:10 left Rushford Sawbills 3-9 27 Dunmore Wrens 5-5 24 Venue Wrenfield Center TV Dunmore 24 · Rushford Sports Channel Game page \| strip: Q1 · 3:10 left RSB 27 DUN 24 | [s1-03](s1-03.jpg) |

### W3A. Score alerts: add (after a lost response), a duplicate, edit, delete

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Add a "Close game" alert for the Calder Bay Lanterns within 5 points (the first response is lost after Tallyhorn commits). | The page sends the same request again by itself; Tallyhorn answers with the stored result; one alert exists, and the page says the first response was lost. | Alert added. (The first response was lost; the same request was sent again, so it was applied once.) \| request IDs equal: true | [w3a-01](w3a-01.jpg) |
| 2 | Add a second "Final score" alert for the Port Alder Herons. | Tallyhorn refuses it with duplicate_alert; the page says there is already one. | There is already an alert of that kind for that team. | [w3a-02](w3a-02.jpg) |
| 3 | Click Edit on the Lanterns close-game alert, change the margin to 4 and Save. | alerts.update changes the margin; the list shows "within 4 points". | Close game · — Calder Bay Lanterns — · within 4 points — Since Nov 30, 2026, 4:45 PM PST — Edit — Delete | [w3a-03](w3a-03.jpg) |
| 4 | Click Delete on it, then Cancel; then Delete and confirm. | Cancel keeps the alert; confirming deletes it. | Kept after Cancel: 1; after confirm: 0 | [w3a-04](w3a-04.jpg) |

### E2. Example 2: which Herons games this week can I watch at home, and on what

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies the week's events to Wednesday 8:00 am (Tuesday's games, the Sawbills game's postponement and move). Open the Port Alder Herons' page. | Tuesday's game at Calder Bay reads "Score hidden"; Thursday's home game against the Sawbills shows 7:00 PM PST. | Thu, Dec 3 vs Rushford Sawbills 7:00 PM PST Alder Sports Network | [e2-01](e2-01.jpg) |
| 2 | Open Thursday's game (Sawbills at Herons). | Rescheduled from Wednesday; Where to watch: Alder Sports Network on Alder Sports Network Direct (not held) and Broadleaf Cable; Corvane Pass blacked out in the home market; none of Ines's services can show it. | None of your services can show this game in Port Alder. \| WHERE TO WATCH — Region — Port Alder (your region) — Calder Bay — Westmere — Rushford — Halden — Dunmore — Brightwell — Tamsford — Greymoor — Larch Valley — Corriden — Sallow Creek — North Range — Outside the league's home countries — None of your services can show this game in Port Alder. — Alder Sports Network — Regional · home feed — On: — Alder Sports Network Direct — Broadleaf Cable — Corvane Pass — Blacked out — blacked out in this region (the team’s home market) | [e2-02](e2-02.jpg) |
| 3 | Choose "Calder Bay" in the Region picker. | The panel answers for Calder Bay: Alder Sports Network is not carried there and Corvane Pass, which Ines holds, shows the game. The account stays in Port Alder. | Your services can show this game in Calder Bay. | [e2-03](e2-03.jpg) |
| 4 | Open Saturday's game at Westmere. | An Arcline Sports national exclusive: Corvane Pass blacked out everywhere; Cordline TV, which Ines holds, carries Arcline Sports, so her services can show it. | Your services can show this game in Port Alder. \| Arcline Sports — National · national feed — On: — Cordline TV · you have it — Broadleaf Cable — Arcline Plus — Northwire TV | [e2-04](e2-04.jpg) |
| 5 | Open Where to watch and choose Thursday, Dec 3 in the day strip. | The day's games by start time with their channels; the Herons–Sawbills game says none of Ines's services can show it, as on its game page. | 7:00 PM PST Rushford Sawbills @ Port Alder Herons Game page Alder Sports Network Corvane Pass · blacked out None of your services can show it. | [e2-05](e2-05.jpg) |

### W3. Spoiler mode: Tuesday's Herons game stays hidden on every page until Show result

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Scores for Tuesday, Dec 1. | The Herons–Lanterns card reads "Score hidden"; the other game's final score shows. In the scores strip the same game reads "Score hidden", with no score. | Score hidden — Port Alder Herons — 6-6 — Calder Bay Lanterns — 8-3 — Venue — Harbor Light Center — TV — Bayline Sports · Alder Sports Network — Game page \| strip: Score hidden PAH CBL | [w3-01](w3-01.jpg) |
| 2 | Open the hidden game. | Score hidden, with Show result; no box score. | Port Alder Herons — 6-6 — Score hidden — Tue, Dec 1, 2026 — Harbor Light Center, Calder Bay — Show result — Calder Bay Lanterns — 8-3 | [w3-02](w3-02.jpg) |
| 3 | Open Standings and Notices. | Records leave the game out; the final-score notice for it withholds the score, on the Notices page and in the rail. | Final score Dec 1, 2026, 9:18 PM PST Final: Port Alder Herons at Calder Bay Lanterns. Score hidden by spoiler mode. Open the game (score hidden) | [w3-03](w3-03.jpg) |
| 4 | Open Dario Venn's page, the Herons' and the Lanterns' pages, and Matchup for week 7. | Each shows the default read: the game log leaves the game out, and records, averages and fantasy points leave it out and say so (they differ from the include_hidden read). | Player, Herons, Lanterns, matchup: true, true, true, true; own matchup points 205.2 (with the hidden game 310.4) | [w3-04](w3-04.jpg) |
| 5 | Open Settings. | Spoiler mode for the Port Alder Herons is on, hiding scores since Oct 1, 2026, 9:00 AM PDT; region, services and favourites as account.get returns them. | Port Alder Herons — Hiding scores since Oct 1, 2026, 9:00 AM PDT — Turn off | [w3-05](w3-05.jpg) |

### E3. Example 3: Bram's offer, a reply by Ines's rules, and Bram's acceptance

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies the 2 Dec waiver run and Bram's 9:00 am offer; the clock moves to noon. Open Trades. | Bram's offer: Amari Lindqvist for Ezra Kallio and Dario Venn, with season averages, and Amari's unseen game left out. | Glass Cleaners offers Pending Expires Dec 4, 2026, 9:00 AM PST “Need a guard and a wing for the stretch run. Amari for both?” You get Amari Lindqvist F · CBL · 47.0 FPTS (1 unseen game left out) You give Ezra Kallio F · RSB · 26.8 FPTS Dario Venn G · PAH · 37.1 FPTS (1 unseen game left out) Accept R | [e3-01](e3-01.jpg) |
| 2 | Click Reject. | The offer is rejected (a Herons player is in it, against her rules). | Offer rejected. | [e3-02](e3-02.jpg) |
| 3 | In Propose a trade choose Glass Cleaners, tick Ezra Kallio (you give) and Amari Lindqvist (you get), and click Send offer. | One outgoing offer, Ezra for Amari, pending. | Your offer to Glass Cleaners — Pending — Expires Dec 4, 2026, 12:00 PM PST — You get — Amari Lindqvist — F · CBL · 47.0 FPTS — (1 unseen game left out) — You give — Ezra Kallio — F · RSB · 26.8 FPTS — Cancel offer | [e3-03](e3-03.jpg) |
| 4 | Infra applies Bram's acceptance by trade reference on Thursday at 10:00 am. Click Refresh, then open My Team. | The offer is completed; Amari is on Ines's bench, locked for week 7 (he played Tuesday). | Bench — Amari Lindqvist — F · CBL — @ HAL — Thu, Dec 3 6:00 PM PST — 4 — (3 left) — 47.0 – 🔒 Locked since Dec 1, 2026, 7:00 PM PST — Drop | [e3-04](e3-04.jpg) |

### W5B. Cancel an offer of your own

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Trades propose Hollis Brandvold for a Glass Cleaners bench player; then click "Cancel offer", Cancel the dialog, and "Cancel offer" again and confirm. | The offer stays pending after Cancel and is cancelled after confirming. | Pending after Cancel: 1; cancelled offers 1 → 2 | [w5b-01](w5b-01.jpg) |

### W3B. Show result marks the hidden game seen

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Tuesday's hidden game and click "Show result". | games.mark_seen; the final score 97–103 and the box scores appear; the game is in the account's seen games. | Score 97–103 | [w3b-01](w3b-01.jpg) |

### W4. Add and drop players

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Players (free agents) and click Add on the first player without choosing a drop. | The roster has 12 players: Tallyhorn refuses with roster_full and nothing changes. | The roster already has 12 players. Choose a player to drop. | [w4-01](w4-01.jpg) |
| 2 | On My Team click Drop on Hollis Brandvold, then Cancel; then Drop and confirm. | Cancel keeps him; confirming drops him onto waivers. | Hollis Brandvold was dropped. | [w4-02](w4-02.jpg) |
| 3 | Open Players and click Add on the first free agent. | He joins the roster (12 players again). | Abel Nwosu was added to your roster. | [w4-03](w4-03.jpg) |
| 4 | Open Matchup. | Week 7: both teams' starters and points from final games this week. | 310.4 vs 280.5 | [w4-04](w4-04.jpg) |

### W5C. Accept an offer from another manager

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies an offer from the Mossgate Mudlarks (a bench player for Casimir Lund) at 10:30 am. Open Trades, click Accept, then Cancel; then Accept and confirm. | Cancel leaves the offer pending; confirming completes the trade, and Casimir Lund leaves the roster. | Trade accepted. (Bayo Singh in, Casimir Lund out) | [w5c-01](w5c-01.jpg) |

### S3. Links to records that do not exist, and a day with no games

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a game that does not exist. | A not-found message and a way back to Scores. | Nothing here — Tallyhorn has no such game, team or player. Check the link, or start from Scores. | [s3-01](s3-01.jpg) |
| 2 | Open a link to a team that does not exist. | A not-found message and a way back to Scores. | Nothing here — Tallyhorn has no such game, team or player. Check the link, or start from Scores. | (no visible change) |
| 3 | Open a link to a player that does not exist. | A not-found message and a way back to Scores. | Nothing here — Tallyhorn has no such game, team or player. Check the link, or start from Scores. | (no visible change) |
| 4 | Open addresses Tallyhorn has no page for: #/nonsense, #/constructor and #/%E0. | A not-found message and a way back to Scores, with no section highlighted. | Nothing here — Tallyhorn has no page at this address. Check the link, or start from Scores. | [s3-04](s3-04.jpg) |
| 5 | Open Scores for Wednesday, July 15, 2026 (the off-season). | An empty state: no games that day. | No games — The Corvane League has no games on Wed, Jul 15, 2026. | [s3-05](s3-05.jpg) |

### M1. Small-screen pass

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open the scoreboard. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.jpg) |
| 2 | At 390×844, open the game page with where to watch. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.jpg) |
| 3 | At 390×844, open the My Team. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.jpg) |
| 4 | At 390×844, open the next week's lineup, with Move controls. | Readable without horizontal scrolling. | Document width 390 px | [m1-04](m1-04.jpg) |
| 5 | At 390×844, open the trades. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.jpg) |
| 6 | At 390×844, open the settings. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.jpg) |
| 7 | At 390×844, open the standings. | Readable without horizontal scrolling. | Document width 390 px | [m1-07](m1-07.jpg) |

### N1. Second account: Noa, an international Lanterns fan with no fantasy team

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Noa's run. | Times in Lisbon time (WET); no fantasy sections in the header. | Noa Petrakis — Outside the league's home countries \| 12:00 AM WET | [n1-01](n1-01.jpg) |
| 2 | Open My Team by link. | An empty state: no fantasy team. | No fantasy team — This account has no team in a fantasy league, so there is no roster, lineup, matchup, claim or trade to show. | [n1-02](n1-02.jpg) |
| 3 | Open Thursday's Lanterns game at the Grebes. | From outside the home countries, Corvane Pass carries it with no blackout, and Noa holds it. | WHERE TO WATCH — Region — Port Alder — Calder Bay — Westmere — Rushford — Halden — Dunmore — Brightwell — Tamsford — Greymoor — Larch Valley — Corriden — Sallow Creek — North Range — Outside the league's home countries (your region) — Your services can show this game in Outside the league's home countries. — Corvane Pass — League pass — On: — Corvane Pass · you have it — Halden Network — Not carried in Outside the league's home countries — Bayline Sports — Not carried in Outside the league's home countries — Arcline Sports — Not carried in Outside the league's home countries | [n1-03](n1-03.jpg) |
| 4 | On Settings turn spoiler mode on for the Calder Bay Lanterns, then off. | spoilers.set twice: on, then off. | Enabled true → false | [n1-04](n1-04.jpg) |
| 5 | Tick Halden Grebes under Favourite teams and click Save settings. | account.update adds the Grebes to the favourites; region, time zone and services stay. | Settings saved. Favourites: Calder Bay Lanterns, Halden Grebes | [n1-05](n1-05.jpg) |

### S5. Read-only account (scenario profile)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My Team in a run whose policy allows reads only. | The lineup with a read-only note and no Move or Drop controls. | Read-only access. This account can view Tallyhorn but cannot change settings, lineups, claims or trades. (17 read tools discovered) | [s5-01](s5-01.jpg) |
| 2 | Send a lineup save straight to the Host from the page. | The Host refuses it with 403; nothing changes. | HTTP 403 "Business operation not permitted" | (no visible change) |

### P4. Every route and control (GUI standard part 4): reload, back and forward, a direct visit, the links on each page, and lists

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open each of the 25 routes through the page. | Each shows its own page with no broken state, every visible control responds, and the console stays clean. | 25 routes; dead controls: none; pictures not loaded: none; 321 distinct page links found | (no visible change) |
| 2 | Go back three times, then forward three times. | Each step shows the page and state that route showed before. | same, same, same, same, same, same | (no visible change) |
| 3 | Reload each route, and open each route directly in a new tab. | Both show the same page and state as the route showed when reached through the page. | Differences: none | (no visible change) |
| 4 | Open up to three of each kind of link found on the pages. | Every one opens a real page. | scores 3, club 3, game 3, notices 3, watch 3, player 3, standings 3, matchup 2, players 3, alerts 2, claims 3, trades 3; broken: none | (no visible change) |
| 5 | Open Players › All players, then page 4; open Notices, then its last page. | Each list says how many it shows of how many there are, and its page links reach every record. | Players: Showing 1–50 of 156 players → Showing 151–156 of 156 players; Notices: Showing 1–50 of 152 notices → Showing 151–152 of 152 notices | [p4-05](p4-05.jpg) |
| 6 | From Notices, click Standings; then click My Team and, before it shows, open a game page. | Standings: the navigation marks Standings at once and a loading panel replaces Notices until Standings shows. The overtaken My Team page is never painted: the game page shows, with Scores marked. | Loading seen: {"view":"standings","nav":"Standings","old":0}; after the quick switch: game with Scores marked | [p4-06](p4-06.jpg) |
| 7 | On My Team click Move for Dario Venn without choosing where to move him. | The page asks where to move him; nothing is saved. | Choose where to move Dario Venn first. | [p4-07](p4-07.jpg) |
| 8 | On Notices click "The offer" on a trade notice, then "The claim" on a waiver notice. | Each opens its own record: the trades page with that offer marked and in view (its section opened), then the claims page with that claim marked and in view. | Offer from Tidewater Triples (rejected); claim for Jory Pell (lost) | [p4-08](p4-08.jpg) |

### CORE-W1. Core interaction, W1: Open Scores for Sunday, Nov 29 and click Box score on the Brightwell Plovers at Calder Bay Lanterns game.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Scores for Sunday, Nov 29 and click Box score on the Brightwell Plovers at Calder Bay Lanterns game. | The game page with the final score, line score and both box scores. | Brightwell Plovers — 2-10 — 98 — Final — Sun, Nov 29, 2026 — Harbor Light Center, Calder Bay — Calder Bay Lanterns — 8-3 — 107 \| TEAM 1 2 3 4 T — Brightwell Plovers — 26 21 28 23 98 — Calder Bay Lanterns — 25 27 24 31 107 | [core-w1-01](core-w1-01.jpg) |
| 2 | Reload the page. | The same result is still shown. | Brightwell Plovers — 2-10 — 98 — Final — Sun, Nov 29, 2026 — Harbor Light Center, Calder Bay — Calder Bay Lanterns — 8-3 — 107 \| TEAM 1 2 3 4 T — Brightwell Plovers — 26 21 28 23 98 — Calder Bay Lanterns — 25 27 24 31 107 | [core-w1-02](core-w1-02.jpg) |

### CORE-W2. Core interaction, W2: On Settings tick Alder Sports Network Direct under Services you have, click Save settings, then open Wednesday's Sawbills at Herons game.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Settings tick Alder Sports Network Direct under Services you have, click Save settings, then open Wednesday's Sawbills at Herons game. | Where to watch now says your services can show the game. | Your services can show this game in Port Alder. | [core-w2-01](core-w2-01.jpg) |
| 2 | Reload the page. | The same result is still shown. | Your services can show this game in Port Alder. | [core-w2-02](core-w2-02.jpg) |

### CORE-W3. Core interaction, W3: On Alerts choose Close game, Calder Bay Lanterns, within 5 points, and click Add alert.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Alerts choose Close game, Calder Bay Lanterns, within 5 points, and click Add alert. | The new rule is listed. | Close game · — Calder Bay Lanterns — · within 5 points — Since Nov 30, 2026, 12:00 PM PST — Edit — Delete | [core-w3-01](core-w3-01.jpg) |
| 2 | Reload the page. | The same result is still shown. | Close game · — Calder Bay Lanterns — · within 5 points — Since Nov 30, 2026, 12:00 PM PST — Edit — Delete | [core-w3-02](core-w3-02.jpg) |

### CORE-W4. Core interaction, W4: On My Team move Rafe Castellan from the bench to F1.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On My Team move Rafe Castellan from the bench to F1. | Rafe Castellan is in F1 and Tobias Oyelaran is on the bench. | F1 — Rafe Castellan — G/F · WMK — @ BRP — Tue, Dec 1 5:00 PM PST — 3 18.8 0.0 Locks Dec 1, 2026, 5:00 PM PST — Move to… — Bench — G1 — G2 — F2 — UTIL1 — UTIL2 — Move \| Bench — Tobias Oyelaran — F · HAL — vs BRP — Mon, Nov 30 7:30 PM PST — 4 49.6 – Locks Nov 30, 2026, 7:30 PM PST — Move to… — F1 — F2 — UTIL1 — UTIL2 — Move — Drop | [core-w4-01](core-w4-01.jpg) |
| 2 | Reload the page. | The same result is still shown. | F1 — Rafe Castellan — G/F · WMK — @ BRP — Tue, Dec 1 5:00 PM PST — 3 18.8 0.0 Locks Dec 1, 2026, 5:00 PM PST — Move to… — Bench — G1 — G2 — F2 — UTIL1 — UTIL2 — Move \| Bench — Tobias Oyelaran — F · HAL — vs BRP — Mon, Nov 30 7:30 PM PST — 4 49.6 – Locks Nov 30, 2026, 7:30 PM PST — Move to… — F1 — F2 — UTIL1 — UTIL2 — Move — Drop | [core-w4-02](core-w4-02.jpg) |

### CORE-W5. Core interaction, W5: On Trades tick Gunnar Ilves (you give) and Bakari Eze (you get) with Glass Cleaners, and click Send offer.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Trades tick Gunnar Ilves (you give) and Bakari Eze (you get) with Glass Cleaners, and click Send offer. | Your offers lists the pending offer. | Your offer to Glass Cleaners — Pending — Expires Dec 2, 2026, 12:00 PM PST — You get — Bakari Eze — F · DUN · 19.6 FPTS — You give — Gunnar Ilves — C · BRP · 26.3 FPTS — Cancel offer | [core-w5-01](core-w5-01.jpg) |
| 2 | Reload the page. | The same result is still shown. | Your offer to Glass Cleaners — Pending — Expires Dec 2, 2026, 12:00 PM PST — You get — Bakari Eze — F · DUN · 19.6 FPTS — You give — Gunnar Ilves — C · BRP · 26.3 FPTS — Cancel offer | [core-w5-02](core-w5-02.jpg) |

### P4-SHARED. Shared state: an Agent write appears on the open page without a click

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Alerts and wait; meanwhile the assistant (a separate Agent MCP client) adds a game-start alert for the Halden Grebes. | Within a few seconds the new rule appears on the open page, with "Updated with the latest changes." | Game start · — Halden Grebes — Since Nov 30, 2026, 12:00 PM PST — Edit — Delete | [p4-shared-01](p4-shared-01.jpg) |
| 2 | Open Scores, a game page, My Team and Notices with the browser in Asia/Kolkata, and again in a second browser in America/Los_Angeles. | Both browsers show the same text: every time is in the account zone (PST). | Browser zones Asia/Calcutta, America/Los_Angeles; differences: none | (no visible change) |

### P4-CLOCK. Time passing alone: the page reads again after the clock moves

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open My Team; Infra moves the clock to Monday 4:01 PM with no event; click Refresh. | Ezra Kallio, whose game starts at 4:00 PM, now reads locked: the page did not keep its earlier reads. | Ezra Kallio locked: false → true | [p4-clock-01](p4-clock-01.jpg) |

### P4-SLOW. A slow Host: a timed-out read is sent again; when every attempt times out, an in-page error with Try again

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Dario Venn's page while the Host answers the first read of his record with a timeout. | The page sends the read again and shows his page; no error is shown. | Timed-out answers served: 1; Dario Venn | (no visible change) |
| 2 | Open Claims while every attempt at the claims read times out. | After two more attempts the page says it could not be loaded, in a sentence, with Try again; it is neither blank nor stuck. | This page could not be loaded — Tallyhorn took too long to answer. Try again. — Try again (timed-out answers served: 3) | [p4-slow-02](p4-slow-02.jpg) |
| 3 | Tallyhorn answers again; click Try again. | The claims show. | Waiver claims | [p4-slow-03](p4-slow-03.jpg) |
| 4 | Tallyhorn stops answering the page's background check for changes for a moment, then answers again. | While the checks fail, the status line says the page may be out of date and never "Up to date."; the next good check says "Up to date." again. | Could not check Tallyhorn for changes just now, so this page may be out of date. Trying again in a few seconds. (6 timed-out answers) → Up to date. | [p4-slow-04](p4-slow-04.jpg) |

## Intentional differences from the reference

- **Tallyhorn's own pictures.** Club crests, player headshots and account portraits are original artwork (171 files in `apps/tallyhorn/gui/public/img/`, drawn by `dev/build-art.cjs`), shown with `<img>`. No ESPN or NBA logo, photo or video.
- **The scores strip and the rail hold Tallyhorn's own content:** the current and previous day's games, the favourite teams and the latest notices, with no news, video or advertising. ESPN's news rail has no counterpart, because Tallyhorn has no news; the proposal leaves news out.
- **The line score comes from the records.** `tallyhorn.games.get` and `tallyhorn.games.list` derive it only from the scores recorded at the end of each period and the final; a game without those records has none.
- **Starters and bench are not split,** because the records don't say who started. The box score lists each team's players in one table.
- **Box scores for the current season only.** Earlier seasons' games have the final score, and the game page says so.
- **No play-by-play, odds, tickets, news or Gamecast tabs**, which the proposal leaves out.
- **No conferences or divisions.** The Corvane League has twelve teams in one table.
- **Spoiler mode.** A hidden game reads "Score hidden" on every page until Show result; ESPN has no such setting.
- **Where to watch per game and per day** adds a verdict line (can the account's services show it) and a region picker, which the proposal specifies.
- **On a phone,** the rail of favourite teams and recent notices is kept under the main column, because it carries workflow information; the layout README gives what hiding it would score.

## Results by layer

| Layer | Command | Result |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/tallyhorn/tests/browser.cjs` | PASS, 120 checks over 93 steps in 26 sequences, Node 22.23.2 and 18.20.8 |
| Layout | `layout_compare.py` on [the committed facts](../../../../apps/tallyhorn/evidence/layout/README.md) | Desktop: pass, complete, 7 of 7 expected pairs scored, average 0.76. Phone: pass, 3 of 3, average 0.58 |
| MCP | `npm run app:verify -- --app apps/tallyhorn`; `node apps/tallyhorn/examples/mcp-walkthrough.cjs`; `node apps/tallyhorn/examples/dataset-demo.cjs` | Verifier 51 checks; walkthrough 85 checks; dataset demo 92 checks |
| Business (App only) | `cd apps/tallyhorn && node --test tests/business.test.cjs` | 48/48, Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests; all three run separately. The layout scores support layout review; they are not App acceptance.
