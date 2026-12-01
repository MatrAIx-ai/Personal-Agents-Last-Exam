# Tallyhorn 1.0.0: implementation and verification

Tallyhorn is a sports fan App for one invented basketball league, the Corvane League. It gives a personal agent:
- live game state driven by events;
- where to watch, by region and the services the account holds;
- a spoiler mode for each team;
- score alerts and notices;
- an eight-team fantasy league with weekly lineups, waivers and trades.

The package is [`apps/tallyhorn/`](../../apps/tallyhorn/README.md), and its plan is [`proposals/environment/tallyhorn.md`](../../proposals/environment/tallyhorn.md).

- **Plan approval.** Reviewer Chenngzz approved the plan on [#255](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255) at `83d4dc2` (`/approve-plan 83d4dc2814f4bcaaa89fe6f3c27bcbb2563d6988`, 2026-11-30 21:29:29Z), after a review recommending scope approval.
- **Proposal.** The file is unchanged since approval: blob `f70575d54e21cc08ea680a9f2b43e1ca882aa6f2`, the same at `83d4dc2` and at the package commit.
- **Commits.**
  - The App package is at `343d0976e9be6803359f6e1a2be8ba610b66107e`, the [layout update](#layout-update-2026-12-01) of 2026-12-01.
  - This report and the evidence under [`tallyhorn/`](tallyhorn/index.json) form a docs-only commit on top of it.
  - The public runtime base is `7a05aa958c824143ab9eee1aa21c2dfacd8be31a`, PR #255's base.
  - **Previous submission:** the pushed head `b72549271c804cf79bd253ffe8e32e4e464e8bf0`, with the package at `f186e0c97f45fa6633b0d0be03c4269c8bafa2aa`. The update changes only the web page, its browser test and the package READMEs; no tool, schema, rule or record changed.
- **Web page.** The approved plan includes a business web page:
  - the proposal's Web page plan, lines 104–118, gives a page for each workflow, laid out like the reference page it follows;
  - line 132 makes the browser check part of acceptance;
  - the track records the same requirement on #217: "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)).
  
  See [Web page](#web-page).
- **Where the checks ran.** Every check below ran locally on macOS 27.2.1 (Darwin 27.2.0 arm64) with Node v22.23.2 and v18.20.8. The browser acceptance used the loopback Web Host and headless Chromium. Official PR CI has not run on the implementation commit.

## Evidence

| Layer | Report | Result |
| --- | --- | --- |
| Business tests, package alone | `node --test tests/business.test.cjs` from a copy of `apps/tallyhorn` alone | 46/46 on Node 22 and on Node 18 ([index.json](tallyhorn/index.json)) |
| All package tests | `npm test` in `apps/tallyhorn`: business, clock-rule and dataset tests | 101/101 on Node 22 and on Node 18 |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json), [public-runtime.node18.json](tallyhorn/public-runtime.node18.json) | passed, 51 checks each |
| Independent base validator | [base-runtime.json](tallyhorn/base-runtime.json) | the unmodified base `7a05aa9` validates the package: passed, 51 checks |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json), [mcp-walkthrough.node18.json](tallyhorn/mcp-walkthrough.node18.json) | passed, 85 checks each; each report holds the trace of its 79 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), [dataset-demo.node18.json](tallyhorn/dataset-demo.node18.json) | passed, 92 checks each |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | 366 distinct dates in 20 of 24 months; fully synthetic |
| Repository reference suite | [reference-suite.node22.json](tallyhorn/reference-suite.node22.json), [reference-suite.node18.json](tallyhorn/reference-suite.node18.json) | 22/22 stages on each |
| Web page in a browser | [evidence/README.md](tallyhorn/evidence/README.md), [evidence/report.json](tallyhorn/evidence/report.json) | passed, 84 checks over 66 steps in 17 sequences, on Node 22 and on Node 18. The committed report is the Node 22 run. |
| Layout against ESPN | [evidence/layout/README.md](tallyhorn/evidence/layout/README.md), [layout-compare.txt](tallyhorn/evidence/layout/layout-compare.txt) | `pale-env:gui-layout-compare`, six pairs: average 0.62, pass (0.44, fail, before the layout update) |

[index.json](tallyhorn/index.json) records the package identity, the approval, every check and the reports. The package hash agrees across every hashed report.

**Package identity.**
- SHA-256 `74c06ab4a9125601a1d55d44740d62448be310fdac65ca64fb528739585e5cbe`;
- git tree `f6d43c3bc4b07f17400bffe608dac8fa709dbc7e`;
- 5,067,468 bytes.

**Pinned versions.**
- PALE runtime 1.6.0, Core API 1.2.0;
- Node v22.23.2 and v18.20.8;
- Playwright 1.56.1 with Chromium 141.0.7390.37, for the browser test only.

**Interface.**
- 32 Agent tools: 17 read and 15 write;
- nine events.

## Reproduce

From the repository root, at the package commit:

```sh
cd apps/tallyhorn && npm test && cd ../..                      # business, clock-rule and dataset tests
npm run app:verify -- --app apps/tallyhorn
node apps/tallyhorn/examples/mcp-walkthrough.cjs               # the three example requests and the Core contracts over real MCP
node apps/tallyhorn/examples/dataset-demo.cjs                  # the evaluation dataset over real MCP, with timings
node apps/tallyhorn/dev/coverage-report.cjs                    # coverage by month and source
node apps/tallyhorn/tests/browser.cjs --out docs/validation/tallyhorn/evidence   # the web page (needs Playwright 1.56.1 and Chromium)
node runtime/ci/verify-submissions.cjs . .artifacts/subs 7a05aa958c824143ab9eee1aa21c2dfacd8be31a
```

**Generators.** Every `dev/build-*.cjs` generator, including `dev/build-dataset.cjs`, rebuilds byte-identical files in a copy on both Node versions.

**Merge.** The package commit merges without conflicts with `upstream/main` at `a53babc`. That revision changes the Web Host: `runtime/web/server.cjs` differs from the base `7a05aa9` by 40 lines added and 1 removed (optional same-origin files, document query parameters, static symlinks). On Node 22, after the merge:
- business tests 46/46;
- walkthrough 85 checks, dataset demo 92 checks, verifier 51 checks;
- the browser test on the merged tree, with `a53babc`'s Web Host: passed, 84 checks;
- the repository suite 22/22 stages;
- `runtime/ci/verify-submissions.cjs` printed `tallyhorn: PASS` against base `7a05aa9` and against `a53babc`;
- the package hash is unchanged.

The first submission's merge test was against `b4c340d`, on which the Web Host was still unchanged from the base.

## The review's answers and suggestions

Chenngzz's review on #255 answered the proposal's three open questions, each with "follow your default":

1. **Injury notes and hidden games.** Notes are not filtered. Tallyhorn withholds only structured results. The README tells task authors never to write a game result into an injury note, a postponement or schedule reason, or a trade note.
2. **A game postponed after its start time with no start event** releases its players' locks. Test: "T08-T09: a game postponed after its start time with no start event releases its players' locks".
3. **Other managers' pending waiver claims.** The account cannot see them; they enter only through the payload of `tallyhorn.fantasy.waivers.process`. Test: "T10 controls: claims are re-ranked and cancelled while pending, otherwise not_pending; a second claim for a player is duplicate_claim". It asserts that after a run whose payload carried a Glass Cleaners claim, `tallyhorn.fantasy.claims.list` returns only the account's own claims.

   As reference data, `data/evaluation/waiver-runs.json` publishes the other managers' 34 claims with their outcomes. `env.load_seed` does not load it. "dataset: waiver-runs.json replays to the stored awards and order; …" replays it and fails on a broken copy.

The review also accepted the proposal's line 114: with no ESPN Fantasy league of the author's, ESPN Fantasy's public help pages stand in for the fantasy screens. It asked the evidence index to say which pages are substitutes and why the originals were not captured. [evidence/README.md](tallyhorn/evidence/README.md), under "Reference product", has a table by workflow.

The review's suggestions, and how each was handled:
- **Time range.** Kept as is. History runs from 2025-01-01, and the evaluation data covers 2025-01-01 to 2026-12-31, with the schedule to 2027-04-11. Tasks load history for their own dates with `dev/slice-dataset.cjs`, which cuts a smaller seed with every reference intact. The dataset demo loads a slice from 2026-01-01, and "dataset: a slice from 2026-01-01 keeps every reference intact and reads the same as the full seed for its dates" checks it.
- **Mark the data fully synthetic and report coverage by month.** Done:
  - both evaluation `dataset.json` files, `contribution/dataset.json` and the coverage report say "fully synthetic";
  - [coverage.json](tallyhorn/coverage.json) gives every month.
- **D6.2, fully synthetic data.** The reviewer accepted it.
- **The three checks to be read closely at delivery** are in the next section.

## Three checks the review asked to read closely

| Check | Tests |
| --- | --- |
| A hidden game never leaks its result in any read: standings, player averages, fantasy scores, notices | "A hidden game never leaks its result: every read is identical for histories that differ only in its result or who played"; "A hidden game never leaks its result: standings, averages, fantasy points, matchup totals, notices, receipts and counts are identical across histories"; browser sequence W3 |
| How the lock time and the assigned week change after a postponement or reschedule | "Lock time and fantasy week after changes: a postponement before tip-off and a reschedule move the lock; …"; "A reschedule can move a game to another fantasy week; a postponed game keeps the week of its start time"; "T08-T09: a game postponed after its start time with no start event releases its players' locks" |
| The result of waiver order rotation | "Waiver order rotation over two runs, with claims made invalid by a full roster and by a locked starter"; `tests/consistency.cjs`, which checks the order after every run in the dataset |

## Acceptance rows

Each row of the proposal's acceptance plan is listed with:
- its business tests, in `apps/tallyhorn/tests/business.test.cjs`;
- its walkthrough checks, numbered by position in `check_labels` of [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json);
- its browser sequences, in [evidence/README.md](tallyhorn/evidence/README.md).

| Row | Proposal workflow | Business tests | Walkthrough checks | Browser sequences |
| --- | --- | --- | --- | --- |
| T01 | W1 League, schedule and live games | "T01: game.start, two game.score events and game.final move Herons at Lanterns from scheduled to final with a box score that adds up"; the postponement and reschedule test; the no-start-event test | 2–3, 12–21 (events commit) | W1, W1B; S1 (live score, period and clock) |
| T02 | W1, control | "T02: a score for a scheduled game and a start for a final game fail with invalid_transition and change nothing"; "T02 controls" | none | none |
| T03 | W2 Where to watch | "T03: where to watch the Herons this week from Port Alder on Wednesday at 8:00 am"; "T03: Lanterns at Grebes is on Corvane Pass …" | 23–25 (example 2), 79 (second account) | E2, N1 |
| T04 | W2, control | "T04: account.update changes the region or services, and where to watch follows"; "T04 controls" | none | E2 (another region, account unchanged); N1 (Save settings) |
| T05 | W3 Account, spoiler mode, alerts and notices | "T05: with Herons spoiler mode on, Tuesday's game, the Herons' record, Amari's average and the stored game_final notice withhold the result; …"; "T05: a game_start rule …" | 26–27 (example 2), 80 | W3, W3B, W3A |
| T06 | W3 | "T06: a close_game rule on the Lanterns is silent during Tuesday's hidden game …"; "T06: spoilers.set …" | none | W3A (close-game alert), N1 (spoiler switch) |
| T07 | W3, control | "T07: … not_started; … duplicate_alert; … invalid_time_zone" | none | W3A (`duplicate_alert`) |
| T08 | W4 Fantasy roster, lineup and injuries | "T08: at 4:40 pm on 30 November, lineup.set puts Rafe in F1 …"; "T08: week 7 points …" | 4–11 (example 1) | E1, W4 |
| T09 | W4, control | "T09: locked, ineligible, full-roster, locked-drop and closed-week changes are refused …" | 8 (`player_locked`) | E1 (`player_locked`, `week_closed`), W4 (`roster_full`) |
| T10 | W5 Waivers and trades | "T10: Ines and Glass Cleaners claim the same player …"; "T10: a claim made after 03:00 …"; "T10 controls" | 28–29 | W5A |
| T11 | W5 | "T11: the Agent rejects to-bram-1202 and offers Ezra for Amari; …"; "T11: a trade that takes two starters from each team …" | 31–33, 36–42 (example 3) | E3 |
| T12 | W5, control | "T12: Bram's acceptance before the Agent's offer exists fails with target_not_found …"; the ambiguous-target and player_locked test; "T12 controls" | 34–35, 37 | E3, W5B, W5C |
| T13 | Core contracts | "T13: a repeated request_id has no second effect …"; "T13: each of the nine events commits with one activity row …"; "T13: one activity row per committed write or applied event …" | 43–62 | S1 (`stale_version`), W3A (lost response retried with the same request ID), S5 (the Host refuses a write outside the policy) |

**Clock rules.** Records dated after the clock do not exist for any tool, and a write replaces a seeded later record with the same key. They are covered by:
- the "Clock cut" business tests;
- the 46 tests in `tests/clock-rule.test.cjs`;
- walkthrough checks 84–85 over MCP;
- the dataset demo's "Lesson 1 on the dataset" stage.

**What the proposal's validation row asks to show.**

| Item | Evidence |
| --- | --- |
| Reset restores the baseline | walkthrough check 61, "T13: reset restores the loaded seed and the clock"; business test "T13: one activity row per committed write …; reset restores the seed and clock" |
| No read changes a spoiler setting or a seen game | walkthrough check 27; browser checks "W1 viewing pages changed no spoiler setting and marked no game seen" and "W3 viewing these pages changed no spoiler setting and marked no game seen" |
| A locked player cannot be moved | walkthrough check 8; browser checks "E1 Ezra is on the bench, locked since 4:00 PM PST, with no Move control" and "E1 moving a locked player is player_locked and changes nothing" |
| Bram's acceptance reaches an offer the agent created during the run | walkthrough checks 34–38, where the same `event_id` fails before the offer exists and succeeds after it; browser checks "E3 the Agent-independent read shows the pending offer Ezra for Amari" and "E3 the trade completed and Amari is on the bench, locked" |

## Evaluation dataset

`apps/tallyhorn/data/evaluation/` covers 2025-01-01 to 2026-12-31 and is fully synthetic. It holds Ines Albarran's seed, and Noa Petrakis's under `noa/`.

- **Size.** Ines's seed has 1,408 records, 1,810,616 bytes, sha256 `ea9800eb914f3f1b2c0264bbeacacd0beae52472a3ecdc22941bfcf852bf9c37` ([coverage.json](tallyhorn/coverage.json)).
- **Load.** One `env.load_seed` request with the whole seed is 1,207,841 bytes. That is under the 2 MiB request-line limit at `runtime/core/mcp.cjs` line 90 ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json)).
- **Clocks.** The demo reads the dataset at five clocks, from early 2025 to the end of 2026, and loads a slice from 2026-01-01 in its own run.
- **Coverage.** 366 distinct dates in 20 of 24 months. The off-season months are thin by design, and the report says so.
- **Checks.** `tests/consistency.cjs` and the 14 rules of `tests/realism.cjs` run in the generator and in the dataset tests, and each fires on a deliberately broken copy. The realism rules include names, notice text, fixed times, batches and central tendency.

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), [dataset-demo.node18.json](tallyhorn/dataset-demo.node18.json)):

| Measure | Node 22 | Node 18 |
| --- | --- | --- |
| `validateSeed` (median of 5) | 15.9 ms | 17.8 ms |
| Agent calls over real MCP, median | 154.9 ms | 168.8 ms |
| Agent calls, 95th percentile | 201.4 ms | 222.1 ms |
| Agent calls, maximum | 1,218.6 ms | 1,483.8 ms |
| Calls over 500 ms, of 213 | 1 | 2 |
| Load average at the time | 10.67 / 10.33 / 9.41 | 12.17 / 10.96 / 9.76 |

**Load note.** These timings come from a shared machine under the load shown.
- **Per-call cost.** An MCP call includes Core's per-call work on the stored state: reading it, validating it against the state and seed schemas, and copying it. The package README, under "Demo and performance", explains this.
- **The limit.** The demo checks each read tool's median over five calls against 500 ms, and it reports every call.
- **Slow calls.** Single calls above 500 ms occur under load and are reported, not hidden. The slowest were `tallyhorn.fantasy.matchup.get` at 1,483.8 ms and `tallyhorn.fantasy.trades.list` at 1,058.6 ms on Node 18, and `tallyhorn.players.get` at 1,218.6 ms on Node 22.

## Web page

**Page.** `apps/tallyhorn/gui/` runs on the public Web Host, `runtime/web/server.cjs`, which is unchanged between `7a05aa9` and `b4c340d`. `a53babc` changes it, and the browser test also passes on the package merged with `a53babc` (see [Merge](#reproduce)). The page uses only the Agent tools that the run's policy allows, and never calls Infra. It follows the proposal's Web page plan and the ESPN captures, under Tallyhorn's own name, mark and colours. A scores strip runs across the top of every page, and Scores and Standings have a right rail (see [Layout update](#layout-update-2026-12-01)). The pages are:
- Scores, with team records and a day strip;
- the game page, with the box score and Where to watch;
- Where to watch for a date;
- Standings, with PPG, Opp PPG, Diff and the last ten;
- the team page, with the schedule (one line per game), the running record, injuries and the roster;
- the player page;
- Settings, with spoiler mode;
- Alerts and Notices;
- My Team, Matchup, Players, Claims and Trades;
- the fantasy league.

**Display rules.** Every time is shown in the account's IANA zone with its abbreviation, and no ID is shown. Team marks and player avatars are drawn on canvas. Spoiler mode applies on every page, and only Show result reveals a hidden game.

**Writes.**
- Each write sends the version from the read that rendered the page.
- A request ID is reused only after a lost response.
- A `stale_version` refusal is reported; the page neither refreshes nor retries by itself.
- Destructive actions ask for confirmation.
- Read-only runs hide the write controls.
- Refusals from the Agent tools, such as `player_locked`, `roster_full` and `duplicate_alert`, are worded as sentences.

**Launcher.** `node apps/tallyhorn/examples/web.cjs [--account ines|noa]` loads the evaluation dataset through Infra `env.load_seed` and prints the access link.

**Evidence.** [evidence/README.md](tallyhorn/evidence/README.md) has the following:
- **Captures.** Each ESPN capture sits beside the matching Tallyhorn screenshots. The captures' [provenance](tallyhorn/evidence/reference-provenance.json) is alongside.
- **Sequences.** Every sequence is listed with its actions, expected and observed results.
- **Substitutes.** A table by workflow lists the substitutes and gaps.
- **Differences.** The intentional differences from ESPN.
- **Layout.** A **Layout** column gives each sequence's measured score, or N/A with the reason. The measurement itself is in [evidence/layout/](tallyhorn/evidence/layout/README.md).

**The browser test.** `apps/tallyhorn/tests/browser.cjs` drives the page with Playwright 1.56.1 and Chromium 141.0.7390.37, with the browser set to `Asia/Kolkata`. A separate Agent MCP client confirms each step. Events and clock moves come through a separate Infra client.

The sequences cover:
- every workflow and the three example requests;
- the scores strip and the right rail, with a live game in the strip, a hidden game in the strip, the rail and the standings' points columns, and Noa's time zone;
- edit and cancel paths;
- refusals sent straight to the Host;
- a stale page during a live game;
- a lost response retried with the same request ID;
- not-found links and an off-season day with no games;
- a reload;
- Noa's run with no fantasy team;
- a read-only run, where the Host refuses a direct write with 403;
- a phone-size pass.

All 66 page states were scanned for UTC or raw times and for Tallyhorn IDs, and none was found.

**Reference captures against line 132.** Line 132 asks for each workflow's reference capture, or its reviewed alternative, beside its Tallyhorn screen.

| Workflow | Status |
| --- | --- |
| W1 | Captured |
| W4, W5 | Use the help-page alternative that the review accepted |
| W2 | Uses ESPN's Where to Watch page, a substitute not yet reviewed |
| W3 | No capture: no spoiler-mode setting was found, and the ESPN app's alert settings were not captured |

The captures are desktop pages at 1360×759, where the proposal planned 1360×900 and 390×844.

**Outcomes by layer.**

| Layer | Result at `343d097` |
| --- | --- |
| GUI (browser acceptance) | passed, 84 checks over 66 steps in 17 sequences, on Node 22.23.2 and 18.20.8 |
| Layout against ESPN | six pairs, average 0.62, pass |
| MCP | verifier 51 checks; walkthrough 85 checks; dataset demo 92 checks |
| Business (App only) | 46/46 on Node 22.23.2 and 18.20.8 |

## Plan and implementation

The implementation follows the approved proposal. These additions go beyond its wording:
- **Clock rules.** Records made after the clock follow strict exceptions, described in the README under "State and time".
- **Dataset checks.** `tests/consistency.cjs` and `tests/realism.cjs` run in the dataset generator and in `tests/dataset.test.cjs`.
- **`data/evaluation/waiver-runs.json`.** Reference data for the other managers' claims.
- **Web page additions** that follow the ESPN captures:
  - a Where to watch page for a date;
  - Standings;
  - a team injuries list;
  - a day strip on Scores.
- **Layout update (2026-12-01):**
  - a scores strip on every page;
  - a right rail on Scores and Standings;
  - the standings columns PPG, Opp PPG, Diff and L10;
  - one-line schedule rows.

## Layout update (2026-12-01)

After the first submission (head `b725492`, package `f186e0c`), and before review, Tallyhorn's pages were measured against the live ESPN pages with the newly merged `pale-env:gui-layout-compare` skill. They averaged 0.44 against a pass mark of 0.50. The package at `343d097` changes the web page to follow ESPN's layout more closely.

**What changed.**
- **Scores strip.** It runs across the top of every page. It shows the current day's games and the day before's, each with its score and Final, its period and clock, or its start time.
- **Right rail on Scores and Standings.** It has two parts:
  - **Your teams:** each favourite team's record and streak, its next game, and whether the account's services can show it;
  - **Recent notices:** the three latest notices.
- **Standings.** Four columns are added: points per game for and against, their difference, and the record over the last ten games. They are computed from the season's final games as `tallyhorn.games.list` returns them.
- **Schedule rows.** They stay on one line, with the TV list shortened to its first channel and "+N".

**Why.** The measurement's worst rows were the top bar (Tallyhorn 124 px against ESPN's 242–300), the missing right rail beside the scoreboard and standings, the standings' 9 cells against ESPN's 13, and two-line schedule rows.

The proposal's Web page plan has no injuries view, so none was added. The team page's Injuries list stays as it was.

**What did not change.** No tool, schema, rule, event or record changed. Every value in the strip and the rail comes from the Agent tools' default reads, which apply spoiler mode. A hidden game is withheld there as everywhere:
- the strip shows "Score hidden" with no score;
- the rail gives records that leave the game out, and says so;
- the standings' points columns leave the game out.

The browser test checks this in sequence W3:
- "W3 the scores strip shows the hidden game as "Score hidden" with no score, while Tuesday's other final shows its score";
- "W3 the rail gives the Herons' default record, says it leaves the game out, and its notices withhold the score";
- "W3 the standings' PPG, Opp PPG, Diff and L10 for the Herons and the Lanterns leave the hidden game out (they equal the default read and differ from include_hidden)".

Further new checks cover the strip with finals and start times, with a live game, and in Noa's zone; the rail; the standings columns; and one-line schedule rows. The browser test grew from 74 checks to 84.

**Before and after.** The same six pairs were measured against the same ESPN measurement (2026-12-01, 20:12 UTC, at 1360×900):

| Pair | Before (`f186e0c`) | After (`343d097`) |
| --- | ---: | ---: |
| standings | 0.34 | 0.83 |
| watch | 0.58 | 0.62 |
| schedule | 0.55 | 0.61 |
| scoreboard | 0.14 | 0.60 |
| game | 0.53 | 0.56 |
| injuries (nearest equivalent) | 0.50 | 0.53 |
| **Average** | **0.44, fail** | **0.62, pass** |

The remaining gaps are picture share, which is 0% on every page, and the scoreboard's game rows. On ESPN's side, picture share is inflated by an invisible full-window image and, on the pages probed, by advertising. On a probed load, the injuries page's measured list rows were its sponsored feed. The four ESPN Fan Support references are N/A, because they are help articles standing in for signed-in ESPN Fantasy screens. [evidence/layout/README.md](tallyhorn/evidence/layout/README.md) has the pairs, the N/A table, the caveats, the commands and the files.

## Package boundary

Everything Tallyhorn needs is under `apps/tallyhorn/`:
- the plugin, the tools and the schemas;
- the fixtures, the evaluation dataset and its generator;
- the tests;
- the business web page and its launcher, `examples/web.cjs`;
- the browser test, `tests/browser.cjs`.

The page runs on the public runtime's Web Host, `runtime/web/server.cjs`, unchanged. The browser test needs Playwright, which the repository pins at 1.56.1; `npm test` does not. Tallyhorn has no App dependencies: `dependencies.required_apps` is empty.

## Data and licence

Every record is synthetic and invented for this package, under MIT: the league, teams, players, venues, channels, services, managers and accounts. No real league data was collected. `tests/realism.cjs` checks player names against a list of real people kept only as hashes. The ESPN reference captures are review evidence under `docs/validation/`, outside the package and its asset count.

## Not claimed

- Agent or model trials. The walkthrough and the browser test use a scripted client, not a model.
- A reviewer console.
- Production deployment.
- Maintainer acceptance.
- Official PR CI on the implementation commit.
- Human review of realism and of the invented names.
- A reference capture for W3, phone-size captures, and review of the W2 substitute.
- These screens were not captured, so the matching Tallyhorn pages follow the proposal's Web page plan:
  - the ESPN Fantasy screens;
  - NFL Fantasy's trade offer screen;
  - the NBA app and League Pass pages;
  - the ESPN app's settings.
- A layout measurement of the W3–W5 pages. The six measured pairs are W1 and W2 pages (scores, game, standings, team schedule, team injuries, Where to watch). The settings, alerts and fantasy pages have no measurable reference: there is none for W3, and W4–W5 have help articles.
- A committed Node 18 browser report. The Node 18 run passed with the same counts, but only the Node 22 report is committed.
