# Tallyhorn 1.0.0: implementation and verification

> **Status of this document.** Its sections describe package `9925354` unless a line says otherwise. Eight revision sections follow at the end: the picture revision of 2026-12-05 (`912709b`), the real-data revision of 2026-12-12 (`17fe86c`), which moved the league to the real NBA, the revision of 2026-12-14 (`94728ad`, after `0c07e5f`, `832ff9e`, `858e4ad` and `faf94dd`), which answers the re-review of that day, and the revision of 2026-12-16 (code `d89df68`, `527325d`, `4e59f72`, `1926bc1` and `b1e548c`, evidence `1c9ef3e`, after two independent audits; earlier rounds, `16d9fd7`, `6e92517` and `627dd0e`, then `cac11d9`, `bd1d46c` and `e31ff66`, then `a3d7e2e`, `fd957aa` and `03495dc`, and the evidence commits `69c8074`, `310e224` and `6bb86af` with the docs commits `21a963e` and `0a008b9`, are superseded in this branch), which answers the re-review of that day and moves the evidence into the package. Then the revision of 2026-12-18 (code `298b505`, then `a4b70a7`, `34a3e6e`, `d6ebd02`, `a6f9214`, `626078f` and `c067acd` after independent audits, evidence `83f1bac`; the evidence commits `1c9ef3e`, `4762697`, `a96783e`, `8334c31` and `17f7d25` and the docs commits `1c87f3e`, `73cab22`, `6006eec`, `719c18e`, `616ca0c` and `acffab3` are superseded in this branch) applies the GUI points of a re-review of another App of the same contributor. Where they disagree with the sections above (the league, the data and its provenance, the pictures, the tool count, the browser count, the layout scores, the real share), the last section is current, and the earlier figures are historical.
>
> **The package now under review** and its evidence table are in the last section, [A page load overtaken by a newer one](#after-the-audits-of-2026-12-18-a-page-load-overtaken-by-a-newer-one); the [write and page load that overlap](#after-the-audits-of-2026-12-18-a-write-and-a-page-load-that-overlap), the [claim ranks and plain words](#after-the-audit-of-2026-12-18-claim-ranks-per-waiver-run-and-a-removed-record-in-plain-words) and the [Revision of 2026-12-18](#revision-of-2026-12-18-plain-words-loading-time-and-claim-numbering) before it give that day's other points and the loading times, and the revision of 2026-12-16 the answers to that day's re-review and audits. The evidence table below is the one for `9925354`, the one in the revision of 2026-12-12 is for `17fe86c`, and the one in the revision of 2026-12-14 for `94728ad`. Since 2026-12-16 the GUI evidence is in `apps/tallyhorn/evidence/`; links in the earlier sections were changed to it, and their words describe the evidence of their own package.

Tallyhorn is a sports fan App for the NBA. Since the revision of 2026-12-12 its league, teams, arenas, seasons, schedule and scores are the real NBA's; its players and the account's records are synthetic (until then the league was one authored for Tallyhorn, the Corvane League, which the sections above describe). It gives a personal agent:
- live game state driven by events;
- where to watch, by region and the services the account holds;
- a spoiler mode for each team;
- score alerts and notices;
- an eight-team fantasy league with weekly lineups, waivers and trades.

The package is [`apps/tallyhorn/`](../../apps/tallyhorn/README.md), and its plan is [`proposals/environment/tallyhorn.md`](../../proposals/environment/tallyhorn.md).

- **Plan approval.** Reviewer Chenngzz approved the plan on [#255](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255) at `83d4dc2` (`/approve-plan 83d4dc2814f4bcaaa89fe6f3c27bcbb2563d6988`, 2026-11-30 21:29:29Z), after a review recommending scope approval.
- **Implementation review.** Chenngzz reviewed the submission at `f9d85c7` (package `343d097`) on 2026-12-02 and requested changes ([review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7337594894)). This round answers it point by point ([below](#implementation-review-of-2026-12-02)) and lists the GUI work it added after approval ([below](#added-after-approval)).
- **Policy revision.** This evidence follows `docs/gui-standard.md`, `docs/submission-evidence.md` and the review checklist (`docs/review/app-implementation-checklist.md`) at `main` `4d815e7`.
- **Proposal.** The file is unchanged since approval: blob `f70575d54e21cc08ea680a9f2b43e1ca882aa6f2`, the same at `83d4dc2` and at the package commit.
- **Commits.** The App package is at `9925354cc3f03663d3066d2c42d8adfca9c266df`. Since the previous submission (head `f9d85c7`, package `343d097`), this round adds eighteen commits:
  - `dd4c506`: a merge of `main` at `a53babc`, whose Web Host serves a page's same-origin files, which the pictures need;
  - `123dc28`: original pictures, pagination, loading states, the review's page changes and the control checks;
  - `0f1c9b9`: the line score from recorded quarter scores only, Lyra-style shared state and the checklist fixes;
  - `54d9532`: phone layouts for the scoreboard, the game page and the standings;
  - `d11000b`: a not-found page for unknown addresses;
  - `db7e4d9`: the layout comparison with ESPN, in `apps/tallyhorn/evidence/layout/`;
  - `e10eb99`: a tab icon, a scan for empty values on every page (it found players with no injury update showing an empty date, now "No injury reported.") and retries for a slow Host;
  - `6d4bd60`: failed requests classified (a lock or timeout answer counts as expected only when the page retried and recovered), and a status line that says when a background check failed;
  - `87fe99c`: the browser test names the browser that ran;
  - `cbb7ddc`: NBA League Pass's blackout guide recorded as N/A, so the layout run was complete;
  - `7e9d66e`: the validation evidence for `cbb7ddc`, which this report replaces;
  - `ab1fe81`: the fixes of an independent audit: a slow Host never leaves a blank page, every workflow step is read back over MCP, headshots on Matchup and Claims;
  - `be47100`: six ESPN Fantasy layout pairs, from pages saved while signed in to an ESPN public league, and the scripts for seven reference pictures of ESPN screens;
  - `f493fc6`: the validation evidence for `be47100`, which this report replaces;
  - `1f0f05d`: the fixes of a second audit, text and capture only: the NFL Fantasy N/A reason, the ESPN app's alert settings for a followed team as an eighth picture, and the homepage's game card blurred behind the favourites editor;
  - `a4bdd8a`: the validation evidence for `1f0f05d`, which this report replaces;
  - `fdd6fc0`: a page whose reads all fail on a fresh load still shows its section tabs, with the requested section marked; the run's tool list is read like the other reads, so the Host's own wording never shows; and the hand-saved pages are described as saved in the contributor's Brave browser (Chromium);
  - `9925354`: `fantasy-team` and `fantasy-players` measured again on the final page code, after the layout re-check found their content width 1–4 px off (a native drop-down 3–4 px wider in today's render; the cause is not identified); no score changes at two decimals.

  This report and the evidence under [`tallyhorn/`](tallyhorn/index.json) form a docs-only commit on top of it.
- **Base.** PR #255's base is `7a05aa9`; `main` at `a53babc` is merged into the branch (`dd4c506`), and every check below ran on the merged tree. `main` has since moved to `4d815e7`, which changes 2 files, all under `docs/`.
- **Where the checks ran.** Every check below ran locally on macOS 27.2.1 (Darwin 27.2.0 arm64) with Node v22.23.2 and v18.20.8, on 2026-12-03 (UTC). The browser acceptance used the loopback Web Host and headless Chromium, and installed Google Chrome once; it ran on the package commit `9925354`. The layout comparison used installed Google Chrome. Official PR CI has not run on the implementation commit.

This document records implementation evidence; it claims no acceptance.

## Evidence

This table is the evidence for `9925354` (historical); the current package's table is in [Revision of 2026-12-16](#revision-of-2026-12-16-malformed-addresses-the-dialogs-name-the-re-reviews-gui-points-and-the-evidence-in-the-package).

| Layer | Report | Result |
| --- | --- | --- |
| Business tests, package alone | `node --test tests/business.test.cjs` from a copy of `apps/tallyhorn` alone, with only `PATH` and `LANG` set | 48/48 on Node 22 and on Node 18 ([index.json](tallyhorn/index.json)) |
| All package tests | `npm test` in `apps/tallyhorn`: business, clock-rule and dataset tests | 103/103 on Node 22 and on Node 18 |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in that order in a copy (at `9925354` the list also had `dev/build-art.cjs`, which the revision of 2026-12-05 deleted) | every committed file byte-identical, on both |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 51 checks, on Node 22 and on Node 18 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> a53babc328865678d04ca6d971ae7e4e0a3273ca` | `tallyhorn: PASS` on both |
| Independent base validator | [base-runtime.json](tallyhorn/base-runtime.json) | an unmodified export of `main` at `a53babc` validates the package: passed, 51 checks |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 85 checks on each Node version; the report holds the trace of its 79 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json) | passed, 92 checks on each Node version |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | 366 distinct dates in 20 of 24 months; fully synthetic |
| Repository reference suite | [reference-suite.node22.json](tallyhorn/reference-suite.node22.json) | 22/22 stages on each Node version |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 134 checks over 101 steps in 26 sequences, on Node 22 and on Node 18, and once in installed Google Chrome; on the package commit `9925354` |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md), [desktop report](../../apps/tallyhorn/evidence/layout/report/index.html), [phone report](../../apps/tallyhorn/evidence/layout/report-phone/index.html) | Desktop 1360×900: pass, complete, 13 of 13 expected pairs scored, average 0.68 (0.57 for `343d097`). Phone 390×844: pass, 3 of 3, average 0.58 (0.52). The scores support layout review; they are not App acceptance. |

Only the Node 22 copies of the verifier, walkthrough, dataset demo and suite reports are committed (the review's Should fix 8); the Node 18 runs gave the results above with the same package hash, and [index.json](tallyhorn/index.json) records them. It also records the package identity, the approval, the review, every check and the reports. The package hash agrees across every report of this package.

**Package identity.**
- SHA-256 `1cf26c4d4252ab7d9e58bb0d70b7714bd92d2f70aa146503403aa881c6fe25d2`;
- git tree `a4174a22a2e3e42559e5e061799349dc9ca6fcf3`;
- 10,492,937 bytes in 311 files, of which 548,311 bytes were the 171 drawn pictures (replaced on 2026-12-05 by 12 Commons photographs) and 4,723,143 bytes the layout comparison.

**Pinned versions.**
- PALE runtime 1.6.0, Core API 1.2.0;
- Node v22.23.2 and v18.20.8;
- the browser test: Chromium 141.0.7390.37 (Playwright 1.56.1), and installed Google Chrome 158.0.8127.107 for one run;
- the layout comparison: Playwright 1.56.0 (Python 3.13.7) with installed Google Chrome 158.0.8127.107.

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
node apps/tallyhorn/tests/browser.cjs --out apps/tallyhorn/evidence   # the web page (needs Playwright and Chromium); until 2026-12-16 its evidence was in docs/validation/tallyhorn/evidence/
node runtime/ci/verify-submissions.cjs . .artifacts/subs a53babc328865678d04ca6d971ae7e4e0a3273ca
cd apps/tallyhorn/evidence/layout && python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "Tallyhorn and ESPN (1360 x 900)" --no-report
```

The last command's output is byte-identical to `apps/tallyhorn/evidence/layout/layout-compare.txt`; the [layout README](../../apps/tallyhorn/evidence/layout/README.md#how-it-was-measured) gives the capture commands and the phone and before runs.

**The `main` merge.** `main` at `a53babc` is merged into the branch (`dd4c506`) without conflicts, because its Web Host serves a page's same-origin files (`pale.web` `root` and `public`), which the pictures need. So the merge test is the branch itself: every check above, including the browser test, ran on the merged tree, with `a53babc`'s `runtime/web/server.cjs`.

## Implementation review of 2026-12-02

Chenngzz's review of `f9d85c7` ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7337594894)) gave four Must fix and nine Should fix items. Each has a status.

| Item | Status | What changed | Evidence |
| --- | --- | --- | --- |
| Must fix 1: real pictures | Superseded by the revision of 2026-12-05 (the drawn pictures were not accepted; see the last section) | 171 picture files of original artwork in `gui/public/img/`: 12 club crests, 156 player headshots and 3 portraits (the two account holders and a fantasy manager), drawn by `dev/build-art.cjs`. The Web Host serves them same-origin through `pale.web` `root` and `public`, and the page shows them with `<img>`: a crest beside each club, player headshots, and the account's portrait in the header | Browser checks "W1 the crests and headshots are pictures (img elements with the record's name as alt text) that loaded" and P4 ("pictures not loaded: none"); the generators rebuild the pictures byte-identically |
| Must fix 2: original screenshots for the Fantasy pages and the ESPN app's alert settings | Done | The contributor joined an ESPN public league. Six ESPN Fantasy pages (team, players, recent activity, propose trade, league scoreboard and standings) were saved by hand in the contributor's Brave browser (Chromium), signed in, on 2026-12-03 and are measured as layout pairs, blurred. The ESPN app's alert settings for a followed team (with its app-wide news alerts, Trending Alerts, beside them), its followed teams, spoiler settings, Where to Watch and one game's Watch Options, espn.com's favourites editor and ESPN Fantasy's claim screen are shown beside Tallyhorn's screens as blurred reference pictures. Still N/A, each with its reason: the screen for reviewing a trade offer (none has been received), NFL Fantasy's trade offer screen (a separate product; its reason is under [Reference pages against line 132](#web-page)), a list of past alerts, NBA League Pass's blackout guide, and the favourites editor as a pair (a dialog). Help articles stay only as labelled context | [pairs](../../apps/tallyhorn/evidence/README.md#reference-pages-beside-tallyhorn); [pictures](../../apps/tallyhorn/evidence/README.md#espn-screens-shown-as-pictures); [N/A table](../../apps/tallyhorn/evidence/README.md#pages-with-no-original-to-measure); [help pages](../../apps/tallyhorn/evidence/README.md#help-pages-context-only-not-pairs) |
| Must fix 3: a layout comparison others can repeat | Done | `apps/tallyhorn/evidence/layout/`: the unmodified skill scripts of `main` `a53babc`, with the preprocessing in the committed `capture/measure.py`, which removes ESPN's invisible 99999×99999 image, the ad slots, the sponsored feed and the consent layer before measuring and records, per page, which facts that changed. The injuries pair now compares two injury lists: Tallyhorn gained a league-wide injuries page (`#/injuries`). 13 desktop pairs (7 public pages and 6 ESPN Fantasy pages) and 3 phone pairs are expected, and all are scored. NBA League Pass's blackout guide, planned as a desktop pair, is N/A: it is no longer a page of its own: signed out, `nba.com/watch/league-pass-stream` redirects to the League Pass purchase page, whose only blackout content is a location-specific block (and nba.com refuses a scripted browser). | [layout README](../../apps/tallyhorn/evidence/layout/README.md); re-running `layout_compare.py` reproduces the committed text byte for byte |
| Must fix 4: pagination on Players and Notices | Done | Players and Notices show 50 at a time with "Showing N of M" and page links; the other lists the page cut silently now show in full | Browser P4 step 5: "Players: Showing 1–50 of 156 players → Showing 151–156 of 156 players; Notices: Showing 1–50 of 152 notices → Showing 151–152 of 152 notices" |
| Should fix 1: layout output in `apps/tallyhorn/evidence/layout/` | Done | The old `docs/validation/tallyhorn/evidence/layout/` is removed | [layout README](../../apps/tallyhorn/evidence/layout/README.md) |
| Should fix 2: a loading state, and faster page switches | Done | A page switch shows a loading panel at once, with the new section marked, and an overtaken page is never painted. Reads are reused until the state version changes, and the page sends one call at a time, so the page no longer competes with itself for Core's state lock; a lock refusal caused by another client is sent again after a short pause. Timed at `db7e4d9` at load average 21, clicking Standings, Trades and Settings in the navigation five times each from Scores: the loading panel showed within 20 ms, and the content followed after a median of 0.54, 0.43 and 0.57 s (single switches 0.35–2.7 s) | Browser P4 step 6, from Notices: the loading panel showed at once, with Standings marked and none of the old page under it; after a quick switch from My Team to a game page, the game page showed, with Scores marked |
| Should fix 3: a line score, and starters and bench | Line score done; starters and bench not split | `tallyhorn.games.get`, `tallyhorn.games.list` and the schedule of `tallyhorn.teams.get` return a derived `line_score`, built only from the score recorded at the end of each period and the final; where a period's end was not recorded, as in earlier seasons, there is none ([added after approval](#added-after-approval)). Starters and bench are not split, because the records don't hold who started; nothing is added that the records do not hold | Browser check "W1 the game page shows the final score, the line score games.get derives from the recorded quarter ends, and both box scores line by line" |
| Should fix 4: My Team data columns | Done | My Team has columns for the next game, games this week (GP), the season average (AVG), this week's fantasy points (FPTS) and the lock | Browser E1 and W4 screenshots |
| Should fix 5: older seasons' box scores | Stated on the game page | An earlier season's game shows its final score and says "Tallyhorn keeps box scores for the current season only; games from earlier seasons have the final score." The README says the same | Browser W1 step 4 |
| Should fix 6: a side-by-side trade form with statistics | Done | Propose a trade shows both rosters side by side, each player with his season GP, PTS, REB, AST and FPTS, and a total for each side | Browser E3 step 3, core interaction W5 |
| Should fix 7: the right rail on the game and team pages | Done | The game page's rail holds Where to watch, the game information and the standings with both teams marked; the team page's rail holds its injuries and the standings | Browser check "W1 the game page has a right rail with Where to watch, the game information and the standings with both teams marked" |
| Should fix 8: duplicated Node 18 and Node 22 reports | Done | Only the Node 22 copies are committed; index.json records the Node 18 results | [index.json](tallyhorn/index.json), `node18_reports` |
| Should fix 9: the same viewport for reference and implementation screenshots | Done | The reference pages are captured at 1360×900, the browser test's viewport, and 3 again at 390×844. The 1360×759 captures of the first submission are removed | [Reference pages beside Tallyhorn](../../apps/tallyhorn/evidence/README.md#reference-pages-beside-tallyhorn) |

The review's minor point, sortable standings, is done: each column header sorts the table, and the sort is in the address. The points the review could not run are now covered by `tests/browser.cjs`, which passes on Node 22 and 18:
- the write controls, clicked one by one: Move, Drop, Add, Claim, the claim order, Trade, Accept, Reject, Cancel offer, the alerts and Settings;
- Refresh, Back and Forward, a reload and a direct visit of every route, and every dialog's Cancel and confirm;
- the phone viewport;
- Noa's run and the read-only `scenario` run;
- events and the virtual clock, applied through a separate Infra client while the page is open.

## Added after approval

The approved plan (proposal at `83d4dc2`, approved on 2026-11-30) had a web page with no picture files (proposal lines 52 and 118: "no logos, photos"), and help pages in place of the fantasy screens. The implementation review of 2026-12-02 ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7337594894)) asked for the GUI standard, now on `main` as `docs/gui-standard.md` (`4d815e7`). Against that approval baseline, this round adds:

- **Pictures** (superseded by the revision of 2026-12-05: 12 Commons club photographs, no drawn files): 171 files of original artwork in `gui/public/img/` (548,311 bytes), drawn by `dev/build-art.cjs` and rebuilt byte-identically; `contribution/gui.json` declares `root` and `public` so that the Host serves them (Must fix 1).
- **A derived output field, `line_score`,** on `tallyhorn.games.get`, `tallyhorn.games.list` and the schedule of `tallyhorn.teams.get`: the score of each period, built in `src/catalog.cjs` only from the scores recorded at the end of each period and the final. No stored data, event or input changed; a game without those records, and a hidden game, have `null` (Should fix 3).
- **A league-wide injuries page** (`#/injuries`), so that the injuries pair compares two injury lists (Must fix 3).
- **Phone layouts** for the scoreboard, the game page and the standings, after the phone pairs of the layout comparison (proposal line 114: phone references).
- **The layout comparison** in `apps/tallyhorn/evidence/layout/` (4,723,143 bytes), with its capture scripts (Must fix 3, Should fix 1), including six ESPN Fantasy pairs from pages saved signed in, and eight blurred reference pictures of ESPN screens in `docs/validation/tallyhorn/evidence/` (Must fix 2).
- **The page changes the review asked for:** pagination, the loading state, sortable standings, My Team columns, the side-by-side trade form and the rails on the game and team pages (Must fix 4; Should fix 2, 4, 6, 7), and a not-found page for unknown addresses.
- **Shared state, as in Lyra (#328):** the page re-reads Tallyhorn every 3 seconds while idle and when the window regains focus; a lost reply is resent with the same request ID; a conflict is shown, then the current state is reloaded.
- **Found by the audits of other Apps, applied here:** a tab icon (installed Chrome no longer logs a failed `/favicon.ico`); a scan for empty values on every route, which found the empty injury date; timed-out reads sent again, then an in-page error with Try again on a navigation, a reload or a direct visit; a status line that says when a background check failed; failed requests counted as expected only when identified, retried and recovered.
- **The `main` merge** (`a53babc`) for the Host's same-origin files.
- **In the real-data revision of 2026-12-12** (asked in the implementation review of 2026-12-09, which requires real data, and the data plan agreed on 2026-12-12):
  - the real NBA in place of the authored league: the snapshot `data/real/` and its importers (`dev/import-balldontlie.cjs`, `dev/import-venues.cjs`, `dev/import-real-names.cjs`, `dev/real-league.cjs`);
  - a new record kind, `league_dates`, and a new read tool, `tallyhorn.league.calendar` (33 Agent tools), with a Calendar page, for the league's dated events in the months without games;
  - the compact seed form (`src/compact.cjs`), so that one `env.load_seed` request stays under the 2 MiB line limit; the tools read and return the same records;
  - `data/evaluation/league-events.json`, the real results after the dataset clock;
  - the default season follows the clock (`tallyhorn.league.get`, `tallyhorn.teams.get`).

The package grew from 5,067,468 to 10,492,937 bytes: the pictures and the layout comparison are most of the difference.

## The approval review's answers and suggestions

Chenngzz's review on #255 answered the proposal's three open questions, each with "follow your default":

1. **Injury notes and hidden games.** Notes are not filtered. Tallyhorn withholds only structured results. The README tells task authors never to write a game result into an injury note, a postponement or schedule reason, or a trade note.
2. **A game postponed after its start time with no start event** releases its players' locks. Test: "T08-T09: a game postponed after its start time with no start event releases its players' locks".
3. **Other managers' pending waiver claims.** The account cannot see them; they enter only through the payload of `tallyhorn.fantasy.waivers.process`. Test: "T10 controls: claims are re-ranked and cancelled while pending, otherwise not_pending; a second claim for a player is duplicate_claim". It asserts that after a run whose payload carried a Glass Cleaners claim, `tallyhorn.fantasy.claims.list` returns only the account's own claims.

   As reference data, `data/evaluation/waiver-runs.json` publishes the other managers' 34 claims with their outcomes. `env.load_seed` does not load it. "dataset: waiver-runs.json replays to the stored awards and order; …" replays it and fails on a broken copy.

The approval review also accepted the proposal's line 114: with no ESPN Fantasy league of the contributor's, ESPN Fantasy's public help pages stood in for the fantasy screens. The implementation review then asked that help pages not count as original screenshots. The contributor then joined an ESPN public league, so ESPN Fantasy's own pages are measured as six layout pairs. The help pages are labelled context only, and the pages still without a measurable original are N/A with their reasons ([evidence index](../../apps/tallyhorn/evidence/README.md#pages-with-no-original-to-measure)).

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
- its browser sequences, in [evidence/README.md](../../apps/tallyhorn/evidence/README.md).

| Row | Proposal workflow | Business tests | Walkthrough checks | Browser sequences |
| --- | --- | --- | --- | --- |
| T01 | W1 League, schedule and live games | "T01: game.start, two game.score events and game.final move Herons at Lanterns from scheduled to final with a box score that adds up"; the postponement and reschedule test; the no-start-event test | 2–3, 12–21 (events commit) | W1, W1B; S1 (live score, period and clock); core interaction W1 |
| T02 | W1, control | "T02: a score for a scheduled game and a start for a final game fail with invalid_transition and change nothing"; "T02 controls" | none | none: Infra events, which the page never sends |
| T03 | W2 Where to watch | "T03: where to watch the Herons this week from Port Alder on Wednesday at 8:00 am"; "T03: Lanterns at Grebes is on Corvane Pass …" | 23–25 (example 2), 79 (second account) | E2, N1; core interaction W2 |
| T04 | W2, control | "T04: account.update changes the region or services, and where to watch follows"; "T04 controls" | none | E2 (another region, account unchanged); N1 (Save settings) |
| T05 | W3 Account, spoiler mode, alerts and notices | "T05: with Herons spoiler mode on, Tuesday's game, the Herons' record, Amari's average and the stored game_final notice withhold the result; …"; "T05: a game_start rule …" | 26–27 (example 2), 80 | W3, W3B, W3A |
| T06 | W3 | "T06: a close_game rule on the Lanterns is silent during Tuesday's hidden game …"; "T06: spoilers.set …" | none | W3A (close-game alert), N1 (spoiler switch); core interaction W3 |
| T07 | W3, control | "T07: … not_started; … duplicate_alert; … invalid_time_zone" | none | W3A (`duplicate_alert`) |
| T08 | W4 Fantasy roster, lineup and injuries | "T08: at 4:40 pm on 30 November, lineup.set puts Rafe in F1 …"; "T08: week 7 points …" | 4–11 (example 1) | E1, W4; core interaction W4 |
| T09 | W4, control | "T09: locked, ineligible, full-roster, locked-drop and closed-week changes are refused …" | 8 (`player_locked`) | E1 (`player_locked`, `week_closed`), W4 (`roster_full`) |
| T10 | W5 Waivers and trades | "T10: Ines and Glass Cleaners claim the same player …"; "T10: a claim made after 03:00 …"; "T10 controls" | 28–29 | W5A |
| T11 | W5 | "T11: the Agent rejects to-bram-1202 and offers Ezra for Amari; …"; "T11: a trade that takes two starters from each team …" | 31–33, 36–42 (example 3) | E3; core interaction W5 |
| T12 | W5, control | "T12: Bram's acceptance before the Agent's offer exists fails with target_not_found …"; the ambiguous-target and player_locked test; "T12 controls" | 34–35, 37 | E3, W5B, W5C |
| T13 | Core contracts | "T13: a repeated request_id has no second effect …"; "T13: each of the nine events commits with one activity row …"; "T13: one activity row per committed write or applied event …" | 43–62 | S1 (`stale_version`), W3A (lost response retried with the same request ID), S5 (the Host refuses a write outside the policy) |

**Clock rules.** Records dated after the clock do not exist for any tool, and a write replaces a seeded later record with the same key. They are covered by:
- the "Clock cut" business tests;
- the 46 tests in `tests/clock-rule.test.cjs`;
- walkthrough checks 84–85 over MCP;
- the dataset demo's "Lesson 1 on the dataset" stage;
- the browser check "P4 after the clock moves with no event, Refresh shows the new state (Ezra Kallio locked), as lineup.get does" (P4-CLOCK).

**What the proposal's validation row asks to show.**

| Item | Evidence |
| --- | --- |
| Reset restores the baseline | walkthrough check 61, "T13: reset restores the loaded seed and the clock"; business test "T13: one activity row per committed write …; reset restores the seed and clock" |
| No read changes a spoiler setting or a seen game | walkthrough check 27; browser checks "W1 viewing pages changed no spoiler setting and marked no game seen" and "W3 viewing these pages changed no spoiler setting and marked no game seen" |
| A locked player cannot be moved | walkthrough check 8; browser checks "E1 Ezra is on the bench, locked since 4:00 PM PST, with no Move control" and "E1 moving a locked player is player_locked and changes nothing" |
| Bram's acceptance reaches an offer the agent created during the run | walkthrough checks 34–38, where the same `event_id` fails before the offer exists and succeeds after it; browser checks "E3 the Agent-independent read shows the pending offer Ezra for Amari" and "E3 the trade completed and Amari is on the bench, locked, as lineup.get gives him" |

## Evaluation dataset

`apps/tallyhorn/data/evaluation/` covers 2025-01-01 to 2026-12-31 and is fully synthetic. It holds Ines Albarran's seed, and Noa Petrakis's under `noa/`. This round changed no seed, record or event. The output schemas of `tallyhorn.games.get`, `tallyhorn.games.list` and the schedule of `tallyhorn.teams.get` gain the derived `line_score` field, and `app.json`'s notes now describe the pictures.

- **Size.** Ines's seed has 1,408 records, 1,810,616 bytes, sha256 `ea9800eb914f3f1b2c0264bbeacacd0beae52472a3ecdc22941bfcf852bf9c37` ([coverage.json](tallyhorn/coverage.json)).
- **Load.** One `env.load_seed` request with the whole seed is 1,208,599 bytes. That is under the 2 MiB request-line limit at `runtime/core/mcp.cjs` line 90 ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json)).
- **Clocks.** The demo reads the dataset at five clocks, from early 2025 to the end of 2026, and loads a slice from 2026-01-01 in its own run.
- **Coverage.** 366 distinct dates in 20 of 24 months. The off-season months are thin by design, and the report says so.
- **Checks.** `tests/consistency.cjs` and the 14 rules of `tests/realism.cjs` run in the generator and in the dataset tests, and each fires on a deliberately broken copy. The realism rules include names, notice text, fixed times, batches and central tendency.

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json); the Node 18 run's figures are in [index.json](tallyhorn/index.json), `checks.dataset_demo.node18`):

| Measure | Node 22 | Node 18 |
| --- | --- | --- |
| `validateSeed` (median of 5) | 33 ms | 18 ms |
| Agent calls over real MCP, median | 179.9 ms | 206.7 ms |
| Agent calls, 95th percentile | 258.5 ms | 295.6 ms |
| Agent calls, maximum | 1,235.6 ms | 1,269.3 ms |
| Calls over 500 ms, of 213 | 2 | 4 |
| Load average at the time | 11.58 / 16.98 / 17.02 | 10.25 / 14.13 / 15.83 |

**Load note.** These timings come from a shared machine under the load shown.
- **Per-call cost.** An MCP call includes Core's per-call work on the stored state: reading it, validating it against the state and seed schemas, and copying it. The package README, under "Demo and performance", explains this.
- **The limit.** The demo checks each read tool's median over five calls against 500 ms, and it reports every call.
- **Slow calls.** Calls over 500 ms occur under load and are reported, not hidden: 2 of 213 on Node 22 and 4 of 213 on Node 18, at the loads shown. The slowest call was `tallyhorn.league.get` at 1,235.6 ms on Node 22, and `tallyhorn.fantasy.roster.get` at 1,269.3 ms on Node 18.

## Web page

**Page.** `apps/tallyhorn/gui/` runs on the public Web Host, `runtime/web/server.cjs` of `main` at `a53babc` (merged into the branch), which serves the page's same-origin files declared in `contribution/gui.json` (`pale.web` 1, `root: gui`, `public: gui/public`). The page uses only the Agent tools that the run's policy allows, and never calls Infra. It follows the proposal's Web page plan and ESPN's pages, under Tallyhorn's own name, mark and colours. A scores strip runs across the top of every page, and a right rail sits beside the main column. The pages are:
- Scores, with team records, a day strip and the channels of each game;
- the game page, with the line score, both box scores and Where to watch;
- Where to watch for a date;
- Standings, sortable, with PPG, Opp PPG, Diff and the last ten;
- the team page, with the schedule (one line per game), the running record, injuries and the roster;
- the player page, with the season averages, the game log and every injury update;
- Injuries, league-wide;
- Settings, with spoiler mode;
- Alerts and Notices;
- My Team, Matchup, Players, Claims and Trades;
- the fantasy league.

An address with no page shows "Not found" with a link to Scores, and no section is highlighted.

**Display rules.** Every time is shown in the account's IANA zone with its abbreviation, and no ID is shown. Each club's picture is a Commons photograph (from 2026-12-05; `9925354` had drawn crests, headshots and portraits), and players and people show initials. Spoiler mode applies on every page, and only Show result reveals a hidden game. On a phone, the scoreboard shows compact game rows with the channels below, the game page's sections run full width, and the standings scroll sideways under a fixed rank and team column.

**Shared state and writes.**
- The page re-reads Tallyhorn every 3 seconds while idle and when the window regains focus, so a change made by the assistant, another window or an incoming event shows without a click.
- Each write sends the version from the read that rendered the page.
- A lost response is resent at once with the same request ID, so it cannot be applied twice.
- A `stale_version` refusal is shown, then the current state is reloaded; nothing is retried by itself.
- Destructive actions ask for confirmation.
- Read-only runs hide the write controls.
- Refusals from the Agent tools, such as `player_locked`, `roster_full` and `duplicate_alert`, are worded as sentences.

**Launcher.** `node apps/tallyhorn/examples/web.cjs [--account ines|noa]` loads the evaluation dataset through Infra `env.load_seed` and prints the access link; `--fixture` serves the smoke fixture.

**Evidence.** [evidence/README.md](../../apps/tallyhorn/evidence/README.md) has:
- **the evidence index**, one row per sequence, with its original page, its layout score or the N/A reason, its tests and its verdict;
- **the pages with no original**, each with its reason and the alternative proposed;
- **the reference pages beside Tallyhorn**, at the same viewport, each with its address, capture date, Tallyhorn route and state;
- **the ESPN screens shown as pictures**, each beside Tallyhorn's screens;
- **the help pages**, as labelled context only;
- **the core interactions**, the provoked failures and their recovery, and the proposal's refused and empty states;
- **the routes and controls** check, the ordered sequences and the intentional differences.

**The browser test.** `apps/tallyhorn/tests/browser.cjs` drives the page in Chromium 141.0.7390.37 (Playwright 1.56.1), with the browser set to `Asia/Kolkata`. The same suite also passed once in installed Google Chrome 158.0.8127.107 (`--channel chrome`): 134 checks over 101 steps, no unexpected console entry or failed request. A separate Agent MCP client confirms each step. Events and clock moves come through a separate Infra client.

The sequences cover:
- every workflow and the three example requests;
- 5 core interactions: the visible result, a reload and the MCP readback;
- edit and cancel paths, and refusals sent straight to the Host;
- a stale page during a live game, and a lost response retried with the same request ID;
- an Agent write shown on the open page without a click, and the same text in two browser time zones;
- every route by the page, by Back and Forward, by reload and by direct visit, every link kind, every visible control, and the lists' "Showing N of M";
- not-found links, unknown addresses and an off-season day with no games;
- Noa's run with no fantasy team, and a read-only run, where the Host refuses a direct write with 403;
- a phone-size pass.

All 160 page states were scanned for UTC or raw times and for Tallyhorn IDs, and none was found. There were no dead controls and no unexpected console errors or failed requests.

**Reference pages against line 132.** Line 132 asks for each workflow's reference capture, or its reviewed alternative, beside its Tallyhorn screen.

| Workflow | Status |
| --- | --- |
| W1 | ESPN's scoreboard, box score, standings, team schedule, player page and injuries: measured pairs, at 1360×900; scoreboard, box score and standings also at 390×844 |
| W2 | ESPN's Where to Watch: a measured pair. The ESPN app's Where to Watch and one game's Watch Options: pictures, in place of the NBA app's broadcaster listing. NBA League Pass's blackout guide: N/A, a purchase page signed out (see the layout section) |
| W3 | The ESPN app's alert settings for a followed team, its app-wide news alerts (Trending Alerts), Manage Following and Spoiler Settings (in place of the NBA app's hide-scores setting), and espn.com's favourites editor: pictures, because they are app screens or a dialog. A list of past alerts: N/A, ESPN lists none on the web |
| W4, W5 | ESPN Fantasy's team page, Add Players, Recent Activity, Propose Trade, league Scoreboard and Standings: measured pairs, at 1360×900; its claim screen: a picture. N/A: the screen for reviewing a trade offer (none has been received), and NFL Fantasy's trade offer screen: "NFL Fantasy (fantasy.nfl.com, named in the proposal) is a separate product from ESPN Fantasy; the contributor is in no NFL Fantasy league and has received no trade offer there. The trade pair uses ESPN Fantasy's propose-trade screen." ESPN Fan Support articles are labelled context only |

Each N/A has its reason and a proposed alternative in the [evidence index](../../apps/tallyhorn/evidence/README.md#pages-with-no-original-to-measure).

**Outcomes by layer.**

| Layer | Result at `9925354` |
| --- | --- |
| GUI (browser acceptance) | passed, 134 checks over 101 steps in 26 sequences, on Node 22.23.2 and 18.20.8, and in installed Google Chrome; on the package commit `9925354` |
| Layout against ESPN | desktop: pass, complete, 13 of 13 pairs, average 0.68; phone: pass, 3 of 3, average 0.58 |
| MCP | verifier 51 checks; walkthrough 85 checks; dataset demo 92 checks |
| Business (App only) | 48/48 on Node 22.23.2 and 18.20.8 |

## Layout comparison

`apps/tallyhorn/evidence/layout/` holds the measurement, made with the `pale-env:gui-layout-compare` skill's scripts, unmodified, from `main` `a53babc`, with Playwright 1.56.0 and installed Google Chrome 158.0.8127.107; every facts file has `facts_version` 9. The public ESPN pages were captured live, signed out, on 2026-12-02; the six ESPN Fantasy pages were saved by hand in the contributor's Brave browser (Chromium), signed in, on 2026-12-03, and measured from those files. Brave's ad blocking may have removed ad slots from the saved pages; the capture script removed the ones left. Tallyhorn's pages were measured at `d11000b` (the 7 public pairs and the 3 phone pairs), `ab1fe81` (4 of the ESPN Fantasy pairs) and `fdd6fc0` (fantasy-team and fantasy-players again); measured again, without pictures, on the package commit `9925354`, their candidate facts are byte-identical, desktop and phone (cmp).

**The run is complete:** every expected pair is scored, 13 at 1360×900 and 3 at 390×844. espn.com's favourites editor, planned for Settings, is a dialog, so it is shown as a picture instead. NBA League Pass's blackout guide, planned as a desktop pair, is N/A and is in neither list. NBA League Pass's blackout guide is no longer a page of its own: signed out, `nba.com/watch/league-pass-stream` redirects to the League Pass purchase page, whose only blackout content is a location-specific block (and nba.com refuses a scripted browser). Instead: ESPN's Where to Watch is already measured for the channels of a day (`watch`, 0.75). The blackout behaviour itself is shown in sequence E2 (Corvane Pass blacked out in the home market, another region answered without changing the account) and covered by business tests T03 and T04.

| Pair | Original page | Tallyhorn route and state | `343d097` | `9925354` |
| --- | --- | --- | ---: | ---: |
| scoreboard | ESPN NBA scoreboard, Tue Dec 1 2026, all games final, https://www.espn.com/nba/scoreboard/_/date/20261201 | `#/scores/2026-11-20`: Fri Nov 20 2026, three finals | 0.60 | 0.84 |
| game | ESPN box score: Pacers 124–107 Cavaliers, final, Dec 1 2026, https://www.espn.com/nba/boxscore/_/gameId/401910068 | `#/game/g-20261120-grs-cbl`: Greymoor Shrikes 102–116 Calder Bay Lanterns, final, with the line score and both box scores | 0.56 | 0.79 |
| standings | ESPN NBA standings, 2026-27, https://www.espn.com/nba/standings | `#/standings`: 2026-27 | 0.90 | 0.90 |
| schedule | ESPN Golden State Warriors schedule, 2026-27, https://www.espn.com/nba/team/schedule/_/name/gs | `#/club/tm-herons`: Port Alder Herons, record and schedule | 0.66 | 0.61 |
| player | ESPN player page: Stephen Curry, https://www.espn.com/nba/player/_/id/3975/stephen-curry | `#/player/pl-dario-venn`: Dario Venn's season averages, game log and injury report | 0.31 | 0.51 |
| watch | ESPN Where to Watch, NBA, Wed Dec 2 2026, before tip-off, https://www.espn.com/where-to-watch/leagues/nba/_/dates/20261202 | `#/watch/2026-12-02`: Wednesday's three games before tip-off | 0.75 | 0.75 |
| injuries | ESPN NBA injuries, league-wide, https://www.espn.com/nba/injuries | `#/injuries` at Sun Nov 1 2026, 12:00 Pacific: 3 injured players on 3 teams | 0.61 | 0.89 |
| fantasy-team | ESPN Fantasy team page: a 10-team public league's roster after its draft, starters by slot and then the bench; the season starts Mon Dec 7, https://fantasy.espn.com/basketball/team | `#/team`: the Alder Street Hoopers, week 7, starters by slot and then the bench | 0.38 | 0.52 |
| fantasy-players | ESPN Fantasy Add Players: the free agents, https://fantasy.espn.com/basketball/players/add | `#/players`: the free agents, 1–50 of 60 | 0.47 | 0.45 |
| fantasy-claims | ESPN Fantasy Recent Activity: one entry, "Draft completed", https://fantasy.espn.com/basketball/recentactivity (at `9925354`; saved again on 2026-12-05 with six entries, which scores 0.87 on the final package) | `#/claims`: one pending claim, then the past claims | 0.37 | 0.36 |
| fantasy-trade | ESPN Fantasy Propose Trade: both rosters, one player chosen on each side (J. Brunson and T. Young), nothing sent, https://fantasy.espn.com/basketball/team/trade | `#/trades`: Propose a trade with Glass Cleaners, both rosters, nothing sent | 0.49 | 0.92 |
| fantasy-matchup | ESPN Fantasy league Scoreboard: week 1's five matchups before the first game, all 0–0, https://fantasy.espn.com/basketball/league/scoreboard | `#/matchup`: week 7 as it starts, the Alder Street Hoopers against Glass Cleaners, 0.0–0.0 | 0.62 | 0.63 |
| fantasy-standings | ESPN Fantasy League Standings: 10 teams, all 0–0, https://fantasy.espn.com/basketball/league/standings | `#/league`: the Mossgate League's 8 teams after week 6, with the waiver order | 0.72 | 0.72 |
| **Desktop average** | | | **0.57** | **0.68: pass, complete** |
| phone scoreboard | ESPN NBA scoreboard at 390×844, as above, https://www.espn.com/nba/scoreboard/_/date/20261201 | `#/scores/2026-11-20` at 390×844 | 0.49 | 0.49 |
| phone game | ESPN box score at 390×844, as above, https://www.espn.com/nba/boxscore/_/gameId/401910068 | `#/game/g-20261120-grs-cbl` at 390×844 | 0.72 | 0.87 |
| phone standings | ESPN NBA standings at 390×844, https://www.espn.com/nba/standings | `#/standings` at 390×844 | 0.36 | 0.37 |
| **Phone average** | | | **0.52** | **0.58: pass** |

- **The `343d097` column** measures the package reviewed on 2026-12-02 against the same references. Every pair measured the same Tallyhorn page and state in both columns except `injuries`: that package had no injuries page, so its score is for the Dunmore Wrens' team page with its Injuries list (`#/club/tm-wrens`).
- **The two states chosen,** with the alternatives' scores recorded in the layout README: the injuries pair is measured at Sunday 1 November 2026, 12:00 Pacific, when the dataset holds three injured players on three teams (at its own clock it holds one, and the pair scored 0.48); Where to Watch is of Wednesday 2 December, the same date as ESPN's, three games before tip-off.
- **What the capture script removes before measuring,** and the facts each removal changes, are in `reference.cleaning.json` and the README: ESPN's invisible viewport image, the ad slots, the sponsored feed and the consent layer. The picture share fell from 38–58% to 0–14% on ESPN's side.
- **The ESPN Fantasy pairs** average 0.60 (0.51 for `343d097`); the 7 public pairs average 0.76. Every Fantasy pair loses on the top bar, because Tallyhorn's holds its scores strip. `fantasy-claims` scores 0.36, because ESPN's Recent Activity held only the draft, so it has no list for the skill to compare; `fantasy-players` (0.45) and `fantasy-team` (0.52) are low because ESPN splits its player list and roster into three tables side by side; `fantasy-trade` scores 0.92, the two rosters side by side on both. The layout README reads each pair.
- **The published reference pictures are blurred** by the same script after measuring: every third-party photo and piece of artwork, bylines, notes crediting a reporter and the referees' names, and on the signed-in pages every fantasy team and manager name, the league's name and the account. The facts and the scores don't change.
- **The phone rail is kept.** Hiding the rail of favourite teams and notices on phones would raise the phone average to 0.65; it carries workflow information, so it stays.
- **Reproduction.** Re-running `layout_compare.py` on the committed facts reproduces the four text files byte for byte; each picture is stored once, in the reports' `shots/` folders.

The scores support layout review; they are not App acceptance.

## Layout update (2026-12-01)

Before review, Tallyhorn's pages were measured against the live ESPN pages with the newly merged skill, and the package at `343d097` followed ESPN's layout more closely: a scores strip on every page, a right rail on Scores and Standings, four more standings columns (PPG, Opp PPG, Diff, L10) and one-line schedule rows. That measurement (six pairs, 0.44 before and 0.62 after) is superseded by the one above: the review found it could not be repeated (a modified script, uncommitted preprocessing) and that ads were counted on ESPN's side. Its files, in `docs/validation/tallyhorn/evidence/layout/`, are removed in this round.

## Plan and implementation

The implementation follows the approved proposal. These additions go beyond its wording:
- **Clock rules.** Records made after the clock follow strict exceptions, described in the README under "State and time".
- **Dataset checks.** `tests/consistency.cjs` and `tests/realism.cjs` run in the dataset generator and in `tests/dataset.test.cjs`.
- **`data/evaluation/waiver-runs.json`.** Reference data for the other managers' claims.
- **Web page additions** that follow the ESPN pages: a Where to watch page for a date; Standings; a day strip on Scores; and the layout update of 2026-12-01.
- **The GUI work added after approval** is listed [above](#added-after-approval).

## Package boundary

Everything Tallyhorn needs is under `apps/tallyhorn/`:
- the plugin, the tools and the schemas;
- the fixtures, the evaluation dataset and its generator;
- the pictures and their collector and checker, `dev/collect-pictures.cjs` and `dev/check-pictures.cjs` (`9925354`: the generator `dev/build-art.cjs`);
- the tests;
- the business web page and its launcher, `examples/web.cjs`;
- the browser test, `tests/browser.cjs`;
- the layout comparison, `evidence/layout/`, where the GUI standard places it.

The page runs on the public runtime's Web Host, `runtime/web/server.cjs` of `main` at `a53babc`, unchanged. The browser test needs Playwright, which the repository pins at 1.56.1; `npm test` does not. Tallyhorn has no App dependencies: `dependencies.required_apps` is empty.

## Data and licence

**Since 2026-12-12** the league, teams, arenas, seasons, schedule, scores and league calendar are real, from balldontlie (its terms permit copying, storing and publishing the data), Wikidata (CC0) and Wikipedia and news pages (facts only, no text copied); the club pictures are Commons photographs of the arenas under their own licences. The rest stays synthetic, authored for this package, under MIT ([Revision of 2026-12-12](#revision-of-2026-12-12-the-real-nba)). **At `9925354`:** every record was synthetic, authored for this package, under MIT: the league, teams, players, venues, channels, services, managers and accounts. The club pictures (from 2026-12-05) are Commons photographs, each under its own licence (CC BY or CC BY-SA, in `gui/public/img/CREDITS.json`); at `9925354` they were drawings under the same MIT licence. No real league data was collected. `tests/realism.cjs` checks player names against a list of real people kept only as hashes. The ESPN reference pictures in `apps/tallyhorn/evidence/layout/`, and the eight reference pictures of ESPN screens in `docs/validation/tallyhorn/evidence/`, are review evidence, blurred as described in the layout README; the page never loads them, and they are not App assets.

## Not claimed

- Agent or model trials. The walkthrough and the browser test use a scripted client, not a model.
- A reviewer console.
- Production deployment.
- Maintainer acceptance.
- Official PR CI on the implementation commit.
- Human review of realism and of the authored names.
- Layout pairs for ESPN Fantasy's screen for reviewing a trade offer, NFL Fantasy's trade offer screen, a list of past alerts, NBA League Pass's blackout guide and espn.com's favourites editor, each N/A in the evidence index with its reason and a proposed alternative; and for the ESPN app's screens and ESPN Fantasy's claim screen, shown as pictures; the maintainer's agreement on these alternatives, and on the GUI work added after approval, is still to come.
- Starters and bench in the box score: the records don't hold who started.

## Revision of 2026-12-05

The picture revision (`912709b`) answers the GUI review at `d0afe30`: Commons photographs of each club's namesake with credits in place of the drawn pictures, initials for players, and the fantasy pages brought closer to ESPN Fantasy. Its evidence is in [the GUI evidence index](../../apps/tallyhorn/evidence/README.md#revision-of-2026-12-05-real-pictures-and-the-fantasy-pages): the browser test passes (135 checks, 101 steps), the layout comparison passes (desktop 0.77, phone 0.58), and `fantasy-claims` rose to 0.87 once ESPN's Recent Activity page was saved again with six entries. The runtime, dataset and MCP runs above were not repeated. This document's earlier sections describe `9925354`. It claims no acceptance.

## Revision of 2026-12-12: the real NBA

*Historical since 2026-12-14: this section describes package `17fe86c`; its real share (74.3%), injury report (at most three players at once), layout figures and evidence are superseded by the [revision of 2026-12-14](#revision-of-2026-12-14-records-as-of-the-game-and-a-full-injury-report).*

This revision answers Chenngzz's implementation review of `1dc9534` ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7550443983), 2026-12-09) and follows the data plan she agreed on 2026-12-12 ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7646992573)), with one exception that the reply asks her to accept: the players stay synthetic (below). The package commit is `17fe86c384e98e5233dde07446dfa7e5fbde2137`; this report and the evidence under [`tallyhorn/`](tallyhorn/index.json) are a docs-only commit on top of it. Where this section and the sections above disagree, this section is current. Before the push, an independent audit checked the package against the GUI standard, the evidence and dataset rules and every point of her reviews, and a second pass checked the fixes. Its findings are fixed, except the two listed under "Not claimed" below (the thin injury report and line scores before 2026-27).

**What the review asked, and what changed.**

| Item | Status | What changed | Evidence |
| --- | --- | --- | --- |
| Data: real share 0%, a must-fix | Done; the players are the exception | The league, its 30 teams, five seasons (2024-25 to 2026-27, each season's play-in and playoffs as a season record of its own) and 3,146 games with their schedules, tip-offs, final scores and end-of-quarter scores come from balldontlie's free tier. The 30 arenas come from Wikidata (CC0). Each season's national TV partners, and the real network of the 36 conference-final, Finals and 2025 opening-night games, come from English Wikipedia and NBC. 53 dated league events (draft, free agency, Summer League, camps, the NBA Cup, the playoffs) come from Wikipedia (46) and news pages (7: NBC Sports, Bleacher Report, CBS Sports, the Associated Press on US News); no ESPN or NBA.com page is used | [coverage.json](tallyhorn/coverage.json); package README, "Real data" |
| The players | Synthetic, with the reason; the reply asks her to accept it | balldontlie's free tier lists players with their latest team, but it has no current-roster endpoint, no box scores and no injuries. Current rosters cannot be read from it reliably, and authored stat lines and injury reports would be attributed to real people. So the 390 players are synthetic, 13 a team, and none shares a real player's name (the generator refuses the names of all 7,513 players in the list). The paid tiers were not used | `dataset.json`; `dev/import-real-names.cjs` |
| The source on each record | Done | In `data/real/` each committed record carries its source's id (balldontlie id, Wikidata item) or its page (`source_url`); `dataset.json` declares the sources (`balldontlie`, `wikidata`, `wikipedia`, `news-reports`) and how each seed record maps to its snapshot record (game IDs are `g-<date>-<away>-<home>`, the date in the home arena's zone) | `data/evaluation/dataset.json`, `transformations` |
| Real, mixed and synthetic, with a reason per kind | Done | Game records are mixed: their date, tip-off, teams and scores are real; their box scores (2026-27), event minutes and carriage are synthetic, and the box scores and carriage have rows of their own. Injuries, regional carriage, the other national assignments, services and the account's records (alerts, seen marks, spoiler switches, notices, the fantasy league) are synthetic, each with its reason | `npm run dataset:coverage` |
| Real share by kind and by month | Done | Ines: 2,715 of 3,656 counted dated records are real or mixed (74.3%): 2,662 mixed (the games) and 53 real (the league calendar); every month of 2025-01 to 2026-12 has some. Of the kinds a public source publishes, 2,715 of 2,837 are real or mixed (95.7%). October 2026 is the one month where synthetic records outnumber real and mixed ones (169 to 91): 158 of the 169 are the fan's own fantasy draft (96 picks on 14 October) and lineups; its public kinds are 89.2% real or mixed (all 88 games and 3 league dates), and the free sources have no preseason games to add. Of the 528 catalog records without a date, 71 are real; the 390 synthetic players are most of the rest. Noa's seed is 90.7% real or mixed | [coverage.json](tallyhorn/coverage.json) |
| Terms URL and date in `contribution/dataset.json` | Done | `https://www.balldontlie.io/terms`, last updated 20 October 2026, read on 12 December 2026 (first on 9 December); also in `data/real/*.json` and `data/evaluation/dataset.json` | `contribution/dataset.json` |
| National TV on real games | Done for the games with a source | Both Finals are on ABC alone, both seasons' conference finals on their real networks, and NBC's 2025 opening night on NBC; every play-in and playoff game is national only. Which partner carried any other game has no source this App may reuse and stays synthetic | `data/real/national-tv.json` |
| The season shown at a clock | Fixed | The default season (standings, team pages, `tallyhorn.league.get`) is the latest regular season begun by the clock, and each game on Scores shows its own season's records. Before, the season was always 2026-27, so a clock in 2025 showed next season with every team at 0-0. The fantasy pages hold the 2026-27 league only; before its draft the Fantasy league, My Team and Matchup pages say the season has not started | Dataset demo, "the season at the clock" checks at five clocks |
| GUI 1: "invented" wording on Picture credits | Done | The page says each club picture is a Commons photograph of the team's home arena, credited there with its page, author and licence, and that a player is shown by his initials | Browser P4 (the credits route) |
| GUI 2: tab title "Tallyhorn · PALE" | Done | The title names the page: "Standings · Tallyhorn", "Game · Tallyhorn" | `gui/src/app.js`, `renderNav` |
| GUI 3: an alert row broken over three lines | Done | One line at 1360 px; on a phone a row wraps before a separator, never after one | Browser W3A screenshots |
| GUI 4: margin 40, and bad addresses | Done | The margin field is limited to 1–30 and its message gives the range; a bad date or week (`#/scores/2026-13-45`, `#/watch/2026-13-45`, `#/matchup/99`, `#/team/99`) shows "Not found" with what was wrong; the margin field is hidden for alert kinds that have none | Browser W3A, S3 |
| GUI 5: "Cancel" beside "Cancel claim" | Done | The dialog's buttons are "Cancel claim" and "Keep claim" | Browser W5A step 4 |
| GUI 6: "Offer sent." out of view | Done | After Send offer the page scrolls to the message and the new offer | Browser core interaction W5 |
| GUI 7: internal IDs as checkbox names | Done | Each Settings checkbox is named by its service or team | `gui/src/app.js`, Settings |
| Pictures: keep them real when the data moves to a real league | Done | 30 Wikimedia Commons photographs of the teams' home arenas (CC BY or CC BY-SA in 26 cases, public domain or CC0 in 4), each with its page, author, licence and collection date in `gui/public/img/CREDITS.json` and on the Picture credits page. No club logos or player photographs | `node apps/tallyhorn/dev/check-pictures.cjs`: ok, 30 club pictures, 769,563 bytes |

**Other changes.**
- **Compact seed form** (`src/compact.cjs`): the real league makes the seed about 4.3 MB written out in full, over the 2 MiB request-line limit of `runtime/core/mcp.cjs` line 90, and `env.load_seed` sends the seed in one request. The seed leaves out empty update fields and default regional feeds, and writes box-score lines as arrays; `plugin.cjs` expands it on entry, so the tools read and write the same records as before. One load request is 1,888,423 bytes.
- **A league calendar:** a new read tool, `tallyhorn.league.calendar` (33 Agent tools: 18 read and 15 write), and a Calendar page, for the 53 dated league events. They fill the off-season months, which have no games. ESPN has no such page, so it is N/A in the layout comparison.
- **The results after the clock:** `data/evaluation/league-events.json` holds the events of the 48 real games played after the dataset clock up to 11 December, so a run that advances time sees those games finish.
- **Fixtures and examples** are re-based on real games: Ines follows the Trail Blazers in Portland; the week of 30 November uses the real schedule (Monday's Nuggets at Pistons and Pelicans at Kings, the Timberwolves at the Trail Blazers on Tuesday, the Jazz at the Trail Blazers on Thursday, the Grizzlies at the Trail Blazers on Saturday). What the scenario needs beyond the real schedule is authored and labelled so: the Jazz game's postponement and new date exist only as example events (`examples/events.json`), and Saturday's game is carried by Prime Video alone, as a synthetic feed assignment.
- **Checks:** the realism rule "real data" compares every team, arena and game of both seeds with the committed snapshot, read directly rather than through the builders' mapping, and three hand-checked results (the 2025 Finals' Game 7 and two opening-night games of 2025-26); `tests/consistency.cjs` checks 1,230 games and 82 a team in each complete regular season.
- **Page changes:** the 15 section tabs fit at 1360 px; the player's game log has ESPN's FG, 3PT, FT, BLK, STL and TO columns; a finished game's Where to watch says it has ended; a playoff game's rail shows its regular season's standings; Where to watch reads the whole day in one call; each game on Scores shows its own season's records; before the 2026-27 draft the Fantasy league, My Team and Matchup pages say the season has not started (no "Week null"); Send offer with nothing ticked asks for a player; a not-found record's tab says "Not found".
- **Policy revision:** `docs/gui-standard.md`, `docs/submission-evidence.md` and the review checklist are unchanged on upstream `main` at `40393ae` (checked 2026-12-12); `main` has moved only in proposal automation (`.github/`, `docs/`, `scripts/`, `tests/`), not in `runtime/` or the layout skill.

**Evidence for `17fe86c`.**

| Layer | Report | Result |
| --- | --- | --- |
| All package tests | `npm test` in `apps/tallyhorn`, in the working tree and in a `git archive` of the commit | 103/103 on Node v22.23.5, both |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in a `git archive` of the commit | every committed file byte-identical |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 52 checks, on Node v22.23.5 |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 91 checks; the report holds the trace of its 85 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json) | passed, 102 checks (among them the season at the clock at five clocks); one load request of 1,888,423 bytes, under the 2,097,152-byte line limit |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | 481 distinct dates in 24 of 24 months; 74.3% of dated records real or mixed, 95.7% of the public kinds |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 135 checks over 101 steps in 26 sequences, in installed Google Chrome 158.0.8127.108 (Playwright 1.56.1) on Node v22.23.5, on the package commit |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md) | Desktop 1360×900: pass, 0.77 over 13 pairs, every pair at or above 0.50 (`player` 0.53, `fantasy-team` 0.55 lowest); phone 390×844: pass, 0.57 (scoreboard 0.48 and standings 0.37 as pairs, as in the earlier rounds). The references are unchanged; Tallyhorn's side was measured again on 2026-12-12 on the final page code |

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json)): `validateSeed` on the full dataset took a median of 38.3 ms over five runs (at most 50.8 ms; the limit asked for is 250 ms). The 228 Agent calls over real MCP took a median of 310.9 ms, a 95th percentile of 328.0 ms and at most 352.0 ms; none took over 500 ms (load average 3.34 / 3.63 / 3.42). On the authored league the median was about 160–180 ms: Core's per-call work on the stored state (reading, validating and copying it) and the App's reads now cover 3,146 games instead of 864. The demo checks each read tool's median over five calls against 500 ms and reports every call. The package README quotes an earlier demo run of the same day on the same code (40.0 ms; 310.3 ms median).

**Package identity.** Commit `17fe86c384e98e5233dde07446dfa7e5fbde2137`; SHA-256 `be0cbc8d085af6eb9cc32d298006af1bf0d0ef96347f6f1bab71deb4ca6b37e0`; git tree `0833250e068be2ef43dbbef5cca54c6f975ace80`; 17,018,116 bytes in 184 files, of which 9,035,745 bytes are `data/` (the real snapshot and both seeds), 5,215,193 bytes the layout comparison and 769,563 bytes the 30 arena photographs.

**Not run in this revision:** the Node 18 runs, the CI job reproduction, the independent base validator and the repository reference suite. `base-runtime.json` and `reference-suite.node22.json` still describe `9925354`. The runtime and the base are unchanged.

**Not claimed:**
- Real players, box scores, injury reports, or per-game carriage outside the 36 games with a source; the free sources do not have them.
- A full injury report: it is thin (at most three players out at once), because injuries are synthetic and more of them would make synthetic records the majority.
- Line scores before 2026-27: the snapshot has every game's quarter scores, but writing them into the seed for the earlier seasons would take one load request over the 2 MiB limit, so those games keep the final score only, as the proposal says.
- A fantasy view of 2025-26: the fantasy league's rosters and lineups start at the 2026-27 draft (14 October 2026); the earlier claims, trades and weekly results are history only.

## Revision of 2026-12-14: records as of the game, and a full injury report

This revision answers Chenngzz's re-review of `6340e60` (package `17fe86c`), posted on 2026-12-14 ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7690551072)). Its recommendation was "Small fixes", with two must-fix points and no should-fix point; it accepted the real data and the reason for keeping the players synthetic. The revision also applies the rules now asked of every PR: a Picture credits link in the page itself at every width, the qualitative label for layout pairs whose data differ, scores taken from the screen they are presented with, and no "invented" or "stand-in" wording on the pages.

The revision has five package commits, each with its evidence commit:
- `0c07e5f` answered both points, with an injury report of 2,400 updates that left synthetic records the majority (Ines 45.7% real or mixed);
- `832ff9e` recorded each injury as one spell of its status changes, which keeps the report as full with 1,610 updates and makes real records the majority again, and corrected a layout label;
- `858e4ad` answered an independent audit of `832ff9e`. The page retries the Host's HTTP 403 that a busy lock causes (the cause of the intermittent 403 seen in two browser runs, below). The game page's standings rail shows the table as of the game's day. The injury-day figures are restated for the day sets they describe, and a few words are corrected;
- `faf94dd` took that day in the league's time zone rather than the account's. On `858e4ad` the rail was one game ahead of the records on 29 of Noa's 5,874 team-games (her zone is Europe/Lisbon); with `faf94dd` it agrees on every final of both accounts. It also documented the tie order as Tallyhorn's own. The data are unchanged in both;
- the current package, `94728ad`, answers an independent audit of `faf94dd` under load. With one or two MCP clients reading back to back beside the page, a chain of busy-lock retries could run out and put the "may be out of date" line on the screen for a few seconds, and a chain that ended in Core's lock answer showed Core's raw JSON. The page now sends a busy read again up to four times with longer pauses, says only that Tallyhorn was busy when every attempt fails, and shows the "may be out of date" line only after two failed checks in a row. The rail's title names the league's zone ("(ET)"), and the page names time zones as people say them. The data are unchanged.

This report and the evidence under [`tallyhorn/`](tallyhorn/index.json) are a docs-only commit on top of `94728ad`; the evidence commits of the earlier packages (`abdfbfb`, `f10be17`, `c9d18d5`, `1504e83`) are replaced. Where this section and the sections above disagree, this section is current; the figures above it for `17fe86c` and earlier packages, and those of `0c07e5f`, `832ff9e`, `858e4ad` and `faf94dd`, are historical.

**What the re-review asked, and what changed.**

| Item | Status | What changed | Evidence |
| --- | --- | --- | --- |
| Must fix 1: past games show today's records (`gui/src/app.js:556-558`, `:569`) | Fixed | Every game read (`tallyhorn.games.list`, `tallyhorn.games.get`, the schedule in `tallyhorn.teams.get`) has a new field, `team_records`: both teams' regular-season wins and losses as of that game. A final includes the game; a scheduled, in-progress or postponed game shows the records before it. A play-in or playoff game shows the whole regular season before it, and its `season_id` names that season. Hidden games are left out unless `include_hidden`, as in the standings, so no record reveals a withheld result. Scores and the game page print this field instead of the season's standings as of now. The game page's standings rail agrees with it: for a final it shows the table as it stood at the end of the game's day in the league's time zone, from a new `as_of` input of `tallyhorn.league.get`, titled "Standings as of Oct 21, 2025 (ET)", naming the league's zone; for a game not yet final, "Standings now". Standings follow the league's day (America/New_York): a team plays at most once on a league day, so that table holds both teams' records beside the game in any account zone. The game's own date and time stay in the account's zone, so for Noa a late US game's hero date can be the day after the rail's. It never shows a later or final table (a play-in or playoff game shows its regular season's table as of its day, which is the final one). The field and the input are additive; `tools.json` and the contracts describe them. On a phone, a record no longer breaks across lines beside a long team name | Business tests "W1 records as of the game: opening night of 2025-26 ..." (the Thunder 1-0 and the Rockets 0-1 on `games.list`, `games.get` and the team schedule; the Thunder's schedule counting up to 64-18; a scheduled game; the 2025 Finals' Game 7 with 68-14 and 50-32; a hidden final) and "W1 standings as of a day ..." (opening night's table: the Warriors and the Thunder 1-0, 26 teams 0-0, the Lakers and the Rockets 0-1; then every final of both accounts, 5,874 team-games each, Ines in Pacific time and Noa in Lisbon: the table as of the game's league day holds both teams' `team_records`, 0 mismatches); browser W1 step 5 (`#/scores/2025-10-21` and the game page, its rail against `league.get` with `as_of`); the two "never leaks" business tests, which compare every read, `team_records` included, across histories |
| Must fix 2: the injury report is nearly empty | Fixed | The limit of three injured players at once is gone. `dev/dataset/injuries.cjs` simulates a league's injury report day by day from a fixed seed. Each injury is one spell that records only its status changes, at most three updates: the first listing, at most one change, and the return; no update repeats the status before it. Most spells are multi-week or long (median 26 days), so the report stays full with few records. At the dataset clock `#/injuries` lists 59 players on 28 teams: 20 teams list two or more (11 two, 7 three, 2 four), 8 one and 2 none; 52 are out and 7 questionable. Sampled at noon Pacific on each of the window's 319 regular-season days (the seasons' dates, up to the clock), it lists 58.5 players on average, on 26.3 teams, 17.9 of them listing two or more. The first two days list 9 and 39 players, because the seed holds no update from before 1 January 2025 and the injuries under way then are posted again over the window's first three days; from 3 January 2025 it lists 36 to 75 players, on at least 22 teams. On the 130 play-in and playoff days it lists 43.2 on 22.8 teams, and on the other 250 days 19.9 on 13.7. A team lists at most five players at once, and four in 2026-27, so no team's minutes swing beyond the realism rules. The 1,610 updates stay synthetic with the reason the coverage report already gives, and stay consistent with the games: a player listed out has no stat line while out | Package README, Evaluation dataset, "Injuries"; [coverage.json](tallyhorn/coverage.json); realism and consistency checks (`tests/dataset.test.cjs`); browser W1B step 4 |
| The injury volume against the proposal | Follows from the re-review's request | The approved proposal planned "about 120" injury updates, and the dataset held 121. The re-review asked for a realistic report, not for a volume; such a report over the window takes about 717 injuries, and each is recorded as one spell of at most three status changes, so the dataset holds 1,610 updates. The first package of this revision held 2,400, with daily-style progress updates; recording status changes only cut that by a third for the same report | Package README, "Injuries" |
| The real share | Real records are the majority again | Ines: 2,715 of 5,143 dated records are real or mixed (52.8%; 74.3% before the revision, 45.7% in its first package), and 62.8% of the kinds a public source publishes. Noa: 60.6%. Synthetic records outnumber real and mixed ones in 10 of 24 months: the play-in and playoff months, three off-season months, October 2025 and 2026 (camp injuries; the fantasy draft) and November 2026 (Ines's fantasy records). The coverage report gives the share by kind and by month, and a table of each kind's records in each month ("Real share by kind and month") | [coverage.json](tallyhorn/coverage.json) (`monthly` holds each kind's count per month) |
| Picture credits link at every width | Done | A footer under every page links Picture credits; the section tab links it too, but on a phone that tab is scrolled out of view | Browser M1: the footer link at 390×844, 800 px and 1360 px, each opening the credits page |
| Qualitative labels | Done | Wirewalk's rule (#209): a pair is qualitative when its two sides show different data and that difference, not the layout, explains its lowest-agreeing rows. Content Tallyhorn has no source for (video, news, real players' photographs) counts as different data; a module Tallyhorn could fill from its own records counts as layout. Desktop `scoreboard` and `player` are qualitative (ESPN's highlight videos, headshots and news about real players, which Tallyhorn's synthetic players do not have); they stay in the averages. The first package also labelled phone `game` qualitative, in error: ESPN's counted picture there is the arena photograph under Game Information, which Tallyhorn shows too. The current package's layout README labels it layout, like the others | [layout README](../../apps/tallyhorn/evidence/layout/README.md#one-rule-for-the-qualitative-label) |
| Scores from the screen | Done | The injuries pair is measured at the dataset clock, like every other pair, so each score is of the screen in its own picture (it was measured at 11 December 2025, when the dataset held three injured players) | Layout README, "What changed in the revision of 2026-12-14" |
| Wording on pages | Done | No "invented" or "stand-in" on any page; the browser test's visible-text scan now checks every page state for them | Browser check "No page state calls its records or pictures invented or stand-ins" |

**Decisions taken in this revision,** each beyond what the re-review named (also listed in the package README, "Build status"):
- **The seed's compact form and schema** were extended (`src/compact.cjs`, `schemas/seed.schema.json`): a game's team IDs when its ID names them, its scheduled venue when it is the home arena, and a final's period when it is 4 are left out, and an injury update may be an array (its event ID being its ID). Seeds in either form validate; `plugin.cjs` counts records and object IDs on the expanded form, and seed validation checks the expanded injury update. Ines's seed is 1,791,179 bytes compact (1,877,010 before the revision with 121 injury updates; Noa's 1,654,709), and a new dataset test keeps both seeds under 1,950,000 bytes.
- **An additive output field,** `injury` on each player of `tallyhorn.players.search`: his latest injury update (status, note, expected return, update time), as `players.get` gives it. The Injuries page reads the whole report in one call instead of one `players.get` per player, and the team page's injuries rail likewise.
- **An additive input field,** `as_of` on `tallyhorn.league.get`: the standings as they stood at the end of a day in the league's time zone (`league.time_zone`, America/New_York), counting only the games that started on or before it. The game page's rail uses it. The league's day, not the account's: with the account's day (`858e4ad`), a Saturday-night game and a Sunday matinee fell on one local day in Lisbon, and 29 of Noa's team-games showed a table one game ahead of the records.
- **A changed tie order, Tallyhorn's own, in every standings read, the default ones included.** Teams level on win percentage rank by more wins, then fewer losses (added in this revision), then team name. "Fewer losses" ranks a team yet to play above one that has lost, so it changes a table only before every team has won a game; none of the dataset's tables at its clock changes. This is not the NBA's published tiebreak procedure (head-to-head record, division leader, division and conference records and so on), which Tallyhorn does not implement.
- **The page retries the Host's busy-lock 403.** The intermittent HTTP 403 "Business operation not permitted" that stopped two full browser runs (one on `0c07e5f`'s working tree, one on `832ff9e`'s before its commit, both in run A) has this cause, which the independent audit found and reproduced. Core takes a file lock on the run's state for every request and gives up after 2.5 s with "App is locked; retry later" (`runtime/core/mcp.cjs`, lines 19-21). Before each call the Host reads the run's tool list from Core; under concurrent MCP calls (the test's Agent and Infra clients beside the page) that read can lose the lock race, and `runtime/web/server.cjs` (line 101) then answers the call with 403 "Business operation not permitted", even for a tool the run allows; for `/api/tools` it answers 400 "Tool discovery failed". The page retried only Core's 400 "App is locked". It now treats that 403, for a tool it discovered from `/api/tools`, and the tool list's 400 "Tool discovery failed" (the same cause, on the tool list), as the same busy lock, and sends the call again. A 403 for a tool it did not discover, or "Invalid request token", is a refusal and is not sent again. The runtime is unchanged; that the Host reports a Core error as 403 is a runtime matter, noted for its owners.
  - **The retry budget (`94728ad`).** `858e4ad` and `faf94dd` sent a busy call again three times, after 0.3, 0.6 and 0.9 s. An independent audit of `faf94dd` under load (one or two MCP clients reading back to back beside the page, four runs of 120 s) counted 28 real 403s and 8 lock 400s. One chain of four ran out and showed the "may be out of date" line for a few seconds. Planted answers also showed that a chain ending in Core's lock answer put Core's raw JSON (`{"code":-32001,…}`) on the page. A busy read, the tool list included, is now sent again up to four times, after about 0.4, 0.9, 1.8 and 3.5 s, each with up to a quarter more at random (6.6 to 8.3 s of pauses in all). A busy write is still sent again at most three times, after 0.3, 0.6 and 0.9 s, with its request ID.
  - **When every attempt fails,** whichever answer came last, the page says "Tallyhorn was busy with other requests and did not answer. Try again." (a new message). A page that was loading shows it on a panel headed "Tallyhorn is busy right now", with Try again.
  - **Background checks (`94728ad`).** One idle check that runs out of attempts shows nothing; the "may be out of date" line shows only after two failed checks in a row. A redraw that an idle check starts and that finds Tallyhorn busy also shows nothing: the page keeps its content and the version it was read at, and the check counts as failed. The load test below gives what reached the screen.
- **Browser-test changes:**
  - W3 told the default read from the `include_hidden` read by the player's fantasy average; on the new box scores both rounded to the same value, so the check compares games played (one fewer by default) and checks that the page shows the default read's games played.
  - In W1B the test reads `players.get` one player at a time, because dozens at once outlast its MCP client's 6 s timeout behind Core's lock, and pauses the page's idle re-reads meanwhile, as S1 does.
  - The test counts the Host's busy-lock 403 (and the tool list's 400) as expected only on the terms it set for Core's lock answer: for a tool the page discovered, sent again by the page, and recovered from, now within 45 s, as a real chain of five attempts can take that long. HTTP errors it records name their tool.
  - P4-SLOW plants busy-lock answers and records every error state the page shows meanwhile:
    - four 403s and then an answer, on a navigation (step 2) and on a background check (step 11): nothing shows at any moment;
    - five busy answers, 403s and Core's lock answer mixed and ending with Core's (step 3): the calm busy panel and status line, with no raw JSON or Host wording; Try again then loads the page (step 4);
    - two background checks in a row that run out of attempts (step 12): nothing shows after the first, the "may be out of date" line after the second, then "Up to date.";
    - a background redraw that runs out of attempts (step 13): nothing shows, and the next check redraws.
    It still checks that a 403 "Invalid request token" and a 403 for a tool the page did not discover are each sent once (steps 5 and 6). Its timed-out background check (step 9) now expects the line after two failed checks, six attempts, not one.
  - W1 checks the opening-night game page's rail, titled "Standings as of Oct 21, 2025 (ET)", against `league.get` with `as_of`.
- **One dataset-test mutation scaled:** the notice-text mutation turns game-final notices into injury notices, as the smaller report has fewer injury notices than the rule's limit; the rule is unchanged.
- **Time zones by name (`94728ad`).** Scores, Where to watch and the Settings picker name a zone as people say it, "Pacific Time (Los Angeles)" or "Western European Time (Lisbon)", from the browser's generic zone names, instead of its IANA name; the stored value is unchanged. The game page's rail title names the league's zone, "Standings as of Oct 21, 2025 (ET)", because on Noa's account 2,570 of the 3,146 game pages date the game a day after the rail's league day.
- **Commits:** each package is committed alone, under `apps/tallyhorn/`, and its evidence in a docs-only commit under `docs/validation/` with the reports of one full run on that package.
- **Also:** the asset catalog's picture description said "a photograph for each invented club, of what the club is named after"; it now says each team's home arena, as the pictures are. The game page's spoiler banner said the records "stay hidden", while it shows records that leave the hidden game out; it now says "the records leave this game out". The coverage report's provenance texts say "synthetic" where they said "invented", and since `94728ad` so does the package README. The README's demo timings quoted runs that no committed report holds; it now points to this report for them.

**Layout, Tallyhorn's side** (references unchanged):

| Pair | Before this revision (2026-12-12) | Now | Label |
| --- | ---: | ---: | --- |
| scoreboard | 0.83 | 0.83 | qualitative |
| game | 0.79 | 0.79 | – |
| standings | 0.90 | 0.90 | – |
| schedule | 0.61 | 0.85 | – |
| player | 0.53 | 0.53 | qualitative |
| watch | 0.77 | 0.77 | – |
| injuries | 0.89 (measured at 2025-12-11, 3 players) | 0.93 (at the dataset clock, 59 players) | – |
| fantasy-team | 0.55 | 0.55 | – |
| fantasy-players | 0.85 | 0.85 | – |
| fantasy-claims | 0.87 | 0.87 | – |
| fantasy-trade | 0.96 | 0.96 | – |
| fantasy-matchup | 0.67 | 0.67 | – |
| fantasy-standings | 0.76 | 0.76 | – |
| **Desktop average, 13 pairs** | **0.77** | **0.79: pass** | |
| scoreboard (phone) | 0.48 | 0.48 | – |
| game (phone) | 0.87 | 0.87 | – |
| standings (phone) | 0.37 | 0.37 | – |
| **Phone average, 3 pairs** | **0.57** | **0.57: pass** | |

Every page has the footer, so all 16 pairs were measured on 2026-12-14 between 09:15 and 09:18 UTC, in one run at the dataset clock. After the injury report was rebuilt as spells, the nine pairs whose page text changed (desktop `game`, `schedule`, `player`, `injuries`, `fantasy-team`, `fantasy-players`, `fantasy-trade`, `fantasy-standings`, and phone `game`) were measured again between 10:33 and 10:35 UTC; the other seven pages show the same text on both datasets. Python 3.13.18, Playwright 1.56.0 and installed Google Chrome 158.0.8127.108. After the rail and the phone records changed, the four pairs whose pages change (desktop `game` and `scoreboard`, phone `scoreboard` and `game`; only the two game pages' text changed) were measured a third time, between 13:21 and 13:23 UTC on `858e4ad`'s page code: every score is unchanged, and all four comparison files are byte-identical to the 10:35 ones. Two pictures changed, desktop `game` (its rail, "Standings as of Nov 20, 2026") and phone `scoreboard` (each record on one line). Counting the rail's day in the league's time zone (`faf94dd`) changed no measured page: all 13 routes at both sizes show the same text on `858e4ad` and `faf94dd` (compared in Chrome), as Ines's Pacific day and the league's day agree for every game. The rail title's "(ET)" and the zone named as "Pacific Time (Los Angeles)" on Scores and Where to watch (`94728ad`) change the text of five measured pages, and those five pairs were measured a fourth time, between 16:04 and 16:06 UTC on the page code `94728ad` commits: desktop `scoreboard`, `game` and `watch`, phone `scoreboard` and `game`. Every fact is unchanged, so every score and all four comparison files are as before. Four pictures changed in place (desktop `scoreboard`, `game` and `watch`, phone `scoreboard`); the phone `game` picture is byte-identical, as its rail lies below its 2,400 px capture. The references and the before facts are unchanged, and `layout_compare.py --no-report` reproduces the four comparison files byte for byte. `schedule` rose because Golden State now lists injured players, whose reports in the team page's rail read as a column of cards like ESPN's news rail.

**Evidence for `94728ad`.**

| Layer | Report | Result |
| --- | --- | --- |
| All package tests | `npm test` in `apps/tallyhorn`, in the working tree and in a `git archive` of the commit | 106/106 on Node v22.23.5 (business 50, clock-rule 46, dataset 10), both |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in a `git archive` of the commit | every committed file byte-identical, before and after the tests ran there |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 52 checks, on Node v22.23.5 |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 91 checks; the report holds the trace of its 85 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json) | passed, 102 checks; one load request of 1,802,551 bytes, under the 2,097,152-byte line limit |
| Seed size | `tests/dataset.test.cjs`, "each seed is under 1,950,000 bytes in the compact form" | passed: Ines 1,791,179 bytes (5,595 records), Noa 1,654,709 bytes (5,493 records) |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | 553 distinct dates in 24 of 24 months; 2,715 of 5,143 dated records real or mixed (52.8%), 2,715 of 4,326 of the public kinds (62.8%); Noa 60.6%; `monthly` gives each kind's count per month |
| Realism and consistency | `realism()` of `tests/realism.cjs` and `consistency()` of `tests/consistency.cjs` on both seeds (the dataset tests also run them, and check that each realism rule fires on a broken copy) | no problems on either seed |
| Pictures | `node apps/tallyhorn/dev/check-pictures.cjs` | ok: 30 club pictures, 769,563 bytes, each with its Commons page, author and an allowed licence |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 150 checks over 113 steps in 26 sequences, in installed Google Chrome 158.0.8127.108 (Playwright 1.56.1) on Node v22.23.5, on the package commit (tree clean); no unexpected console entry; 75 failures provoked by steps, 73 of them planted (43 timeouts, 24 Host 403s "Business operation not permitted", 5 Core lock answers and 1 "Invalid request token"); no real busy-lock answer, and its test clients needed no lock retry |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md) | Desktop 1360×900: pass, 0.79 over 13 pairs, every pair at or above 0.50; `scoreboard` and `player` qualitative. Phone 390×844: pass, 0.57 (`scoreboard` 0.48 and `standings` 0.37 as pairs, as before); no pair qualitative. Tallyhorn's side measured on 2026-12-14 at the dataset clock, four pairs again on `858e4ad`'s page code and five on `94728ad`'s, with every fact unchanged; `faf94dd` changed no measured page |
| Rail against records | the business test "W1 standings as of a day ..." (in `npm test`), and the same comparison through the catalog on the committed tree | every final of both accounts, 5,874 team-games each (Ines in Pacific time, Noa in Lisbon): the table as of the game's league day holds both teams' `team_records`, 0 mismatches |
| The busy lock under sustained load | `evidence/load-test.json` (in `docs/validation/tallyhorn/evidence/` until 2026-12-16, now in git history): a Host on a `git archive` of the commit, the page idle on Scores in Chrome 158 headless (its check every 3 s), and two Agent MCP clients making back-to-back `tallyhorn.games.list` reads; three runs of 120 s, each followed by 25 s for the last chain to end. An observer in the page records every error state it shows (a failing status line or a failed-page panel), however brief | Idle, three runs of 120 s (load average 3.8 to 5.6): 15 real busy answers (11 Host 403s "Business operation not permitted" and 4 Core lock answers, HTTP 400), all on the idle check's `tallyhorn.account.get`, in 14 retry chains. The longest held two in a row and got through 8.5 s after its first busy answer. No chain ran out, and none of the 15 reached the screen: the observer recorded no error state, so a reader saw "Up to date." throughout. A supplementary run that moved to a new page every 4 s gave 14 busy answers in 9 chains, the longest three in a row, on a navigation's `tallyhorn.games.list` (through after 9.8 s) and on the idle check (11.1 s). None ran out and nothing reached the screen; on that navigation the reader waited those seconds longer for the page. No chain ran out under load in these runs, so the busy panel and the "may be out of date" line are covered by P4-SLOW's planted steps |

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json)): `validateSeed` on the full dataset took a median of 40.2 ms over five runs (at most 51.7 ms; the limit asked for is 250 ms). The 228 Agent calls over real MCP took a median of 345.6 ms, a 95th percentile of 367.4 ms and at most 404.6 ms; none took over 500 ms (load average 4.6 / 4.8 / 5.0, with other work running on the machine). The slowest read tool's median over five calls was `tallyhorn.players.search` at 362.5 ms.

**Package identity.** Commit `94728ad01f485b752f67bbd259046f61e00e47be`; SHA-256 `73f4f3b2725beada014d26eb0a5116c10e5c9f58f79f77c7e84ad3812add52f6`; git tree `60f0fa6bf96f7c7708929fa41cd72afaca4e91c1`; 16,861,145 bytes in 184 files, of which 8,476,453 bytes are `data/` (the real snapshot and both seeds), 5,525,338 bytes the layout comparison and 769,563 bytes the 30 arena photographs. Historical:
- `faf94ddfdaf3e2a853982f5ccf45047047126b80`, SHA-256 `a28d60a43d039e0e53c6fab33f9b96170246607b34bbd86ac501ea2b7ff42c9a`, 16,843,367 bytes, with the same data; its run passed the same set (browser 145 checks over 108 steps, `npm test` 106/106, verifier 52, walkthrough 91, demo 102). Its evidence commit `1504e83` said, from one load run on `858e4ad`, that the page retried each of six real busy-lock 403s with nothing shown. That was true of that run, but an audit under load then saw one exhausted chain reach the screen, so it does not describe sustained load; the load test above replaces it;
- `858e4ad727141a4b7d70d0129164e7e5d297b40b`, SHA-256 `4f34f5241bffdb6780c524f511b0545df5332b3e9feae2b72cb345ee25143a14`, 16,838,770 bytes, with the same data; its run passed the same set (browser 145 checks over 108 steps, `npm test` 106/106, verifier 52, walkthrough 91, demo 102), with the rail one game ahead of the records on 29 of Noa's team-games;
- `832ff9e4813497dfbf156b16ddcb32b161af6217`, SHA-256 `8e5183f132664b6a6881599b2ee567962d9cadaf4b42cb87f509c73eccecbda8`, 16,821,643 bytes, with the same data; its run passed the same set (browser 141 checks over 105 steps, `npm test` 105/105, verifier 52, walkthrough 91, demo 102 with a load request of 1,802,551 bytes);
- `0c07e5f2c7d6c4ae484ce82df47e1a51793ec8b6`, SHA-256 `a3ff724f8702f3fdbe4a7eacd3d693a2be77a25e27a8dfd428f32b5a58548d5e`, 17,107,515 bytes; its run passed the same set (browser 141 checks, `npm test` 105/105, verifier 52, walkthrough 91, demo 102 with a load request of 1,915,724 bytes), with 2,400 injury updates and a real share of 45.7%.

**Commits.** The package commit `94728ad` changes only `apps/tallyhorn/`, on top of `faf94dd` and its evidence commit `1504e83` (and the earlier packages with theirs); this report and the evidence under [`tallyhorn/`](tallyhorn/index.json) are a docs-only commit on top of it, and replace the earlier evidence files.

**Not run in this revision:** the Node 18 runs, the CI job reproduction, the independent base validator and the repository reference suite; `base-runtime.json` and `reference-suite.node22.json` still describe `9925354`. The runtime and the base are unchanged.

**Not claimed:**
- Real players, box scores or injury reports: the injury report is a simulation for the synthetic players, not any team's real report, and a team of 13 lists fewer players than ESPN's page shows for a real team of 15 to 18. The 80 named players of the fixtures' ten teams stay healthy from 6 November 2026 (the example requests and `examples/events.json` hold their lines).
- Line scores before 2026-27 and a fantasy view of 2025-26, as in the revision of 2026-12-12.

## Revision of 2026-12-16: malformed addresses, the dialog's name, the re-reviews' GUI points, and the evidence in the package

Chenngzz re-reviewed commit `cb629fb` (package `94728ad`) on 2026-12-16 and recommended small fixes ([review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255#issuecomment-7760153574)): both must-fixes of the review before were fixed, and the interaction pass found two new problems. The re-reviews of #226, #253 and #254 that day found further GUI problems in those Apps; the contributor applied every one of them to Tallyhorn too, since one PR's finding applies to all, and moved this App's evidence into the package, as #254's reviewer asked of Turnrow. This revision ends in seven commits: `d89df68`, `527325d`, `4e59f72`, `1926bc1` and `b1e548c` (the code), `1c9ef3e` (the evidence, `apps/tallyhorn/evidence/` only) and this docs-only commit. Earlier rounds of it are superseded in this branch. The first, `16d9fd7`, `6e92517` and `627dd0e`: before submission an audit found that its accept dialog read "Accept <team>’s offer?", a fantasy team's name in the possessive, and that its edit panel closed with Escape only from its fields. The second, `cac11d9`, `bd1d46c` and `e31ff66`, fixed those; the same day two more GUI points followed (values from the address, and a real Host restart). The third, `a3d7e2e`, `fd957aa` and `03495dc`, applied them; an independent audit of it before submission found one must-fix and further points ([After the independent audit](#after-the-independent-audit-of-2026-12-16)), which `d89df68` and `527325d` answer, with an evidence commit `69c8074`; further GUI points then followed (a page whose record has gone, a true status line, the loading state and the tab title, panels at phone width, writes made again at one instant, and the wording of every text in the package), which `4e59f72` applies, so `69c8074` is superseded in this branch too; a second audit of `4e59f72`, `310e224` and `21a963e` found one must-fix and nits ([After a second audit](#after-a-second-audit-of-2026-12-16)), which `1926bc1` answers, so those three are superseded in this branch as well; `b1e548c` then words two READMEs plainly, so `6bb86af` and `0a008b9` are superseded too. Every figure below is from the runs on `b1e548c` and `1c9ef3e`, except two scratch measurements named as such under [The dataset demo under load](#the-dataset-demo-under-load).

### The re-review, point by point

| Review point | Status | Evidence |
| --- | --- | --- |
| Must fix 1: a malformed escape (`#/player/%E0%A4%A`, `#/game/%E0%A4%A`, `#/club/%E0%A4%A`) shows "Some fields are missing or not valid" with Try again | Fixed | `route()` (`gui/src/app.js`) treats a part that cannot be decoded as an address with no page: Not found, with the tab title "Not found · Tallyhorn", as `#/player/pl-nobody` shows. The same holds after every page name that takes a part, and for `#/search/%E0%A4%A`, an address with no page (16 addresses in all), and a record name that Tallyhorn refuses as not valid is Not found too. A fresh load of `#/player/%E0%A4%A` shows Not found and the next click opens Standings, because the page reads its session before the address. Browser G1 steps 1–2 at 1360 px and step 16 at 390 px ([evidence README](../../apps/tallyhorn/evidence/README.md#g1-addresses-tab-titles-the-status-line-records-changed-elsewhere-an-ended-session-panels-required-fields-and-wording-gui-standard-of-2026-12-16)) |
| Must fix 2: the delete dialog of a final-score alert says "Game final alerts …" while the list says "Final score" | Fixed | The dialog takes the list's name (`KIND_LABEL`): "Final score alerts for the Miami Heat will stop." (G1 step 7, checked word for word); a close game's margin is named too. Every other dialog and label was checked for the same mismatch: the list now says "within 1 point" for a margin of 1 (it said "1 points"), and the accept dialog says "Accept the offer from Mossgate Mudlarks?" with "Accept offer", as the Trades list speaks of offers ("Mossgate Mudlarks offers"; it said "Accept this trade?"); W5C checks those words against `tallyhorn.fantasy.trades.list`. |
| Note: the Host answers 403 "Business operation not permitted" when Core's lock is busy | For Infra; the page's handling is unchanged | The page still sends such a call again for a discovered tool (P4-SLOW); the load check below saw 12 busy answers, all asked again with success, and nothing on screen |
| Not verified: `tests/browser.cjs` | Run | 210 checks over 158 steps in 29 sequences, in installed Chrome, on the code commit |
| Not verified: Node 18, Noa's account and the `scenario` profile | Partly | The browser test's N1 (Noa) and S5 (`scenario`) sequences ran; Node 18 was not run in this revision |
| Not verified: two-tab stale writes on the fantasy pages | Covered by the page's version check | Every write sends the version the page was read at; S1 shows a stale lineup save refused and the page read again, and G1 step 12 a stale delete that makes the record deleted elsewhere disappear |
| The dataset demo exited 1 once while the reviewer's browser pass loaded the machine | Fixed | See [The dataset demo under load](#the-dataset-demo-under-load) |

### The re-reviews' GUI points, one by one

| Point | Before | Now, and the proof |
| --- | --- | --- |
| Malformed addresses | The read was refused as `invalid_arguments` ("Some fields are missing or not valid") on `game`, `club`, `player` and `standings`; on the list pages the page before showed under the address | Not found everywhere; `decodeURIComponent` is guarded in `route()`, the one place that decodes the address; the session is read before the first `route()` (G1 steps 1–2, 16) |
| Empty and unknown addresses | `#/game/`, `#/club/`, `#/player/` and the like showed the schema message; an unknown claim or offer showed the list without it | Not found for an empty record part, more parts than a page takes, and a record the address names that does not exist (a game, team, player, season, alert, claim or offer); `#/nonsense` was already Not found. Blank search words show the whole list, never a search for blanks (G1 steps 3–4) |
| Scope of Not found; values from the address | A date that was no calendar day and a week Tallyhorn refused were Not found; an unknown player list, sort column or trade partner fell back without a word; an unknown region was Not found; search words over the tool's limit failed the whole page; a failed page always offered Try again | Only the record an address names is Not found. Dates, weeks, page numbers, lists, sort columns, regions, trade partners and search words are checked against the tool's schema and the league before the read; a value the page cannot use leaves the page standing with a sentence saying what it shows instead (G2 steps 1–2: ten addresses, and `#/scores/2026-02-31` showing the current day). The search box has `maxlength` 200, `tallyhorn.players.search`'s limit, and its own message: 201 characters typed or in the address leave Players standing, and a search right after works (G2 steps 3–4). A part of a page with reads of its own (rails, Where to watch beside a game, the points columns, injury reports, the trade form, My Team's week points) says so in place when unread, and the rest stands. A failed page offers Try again only when it can help; a refusal given again offers Go to Scores (P4-SLOW) |
| Extreme values (added after the audit) | `tallyhorn.games.list` with `date` or `to_date` 9999-12-31 and `tallyhorn.watch.options` with a range ending there answered `internal_error`, and `#/scores/9999-12-31` and `#/watch/9999-12-31` (also › from Dec 30, 9999) showed Core's "App handler failed"; the date picker had no limits | Every date, date-time, week, count and version argument of every tool answers 0000-01-01, 0001-01-01, 9999-12-31, date-times at both ends (±14:00 and −23:59), 0, −1, 2^53 and 1.5 with `invalid_arguments`, an App refusal or a valid, often empty, result, in three account zones (business tests "Extreme values: …", two tests); over MCP the browser test's independent client sends 29 reads and 8 refused writes at those values: each gives its expected answer and the state version does not move (G3 step 1). The page's days are Jan 1, 0001 to Dec 31, 9999: `#/scores/9999-12-31` and `#/watch/9999-12-31` are empty days, ‹ and › stop at both ends, the picker has `min` and `max`, and a day outside gets the page's own sentence (G3 steps 2–4). Any answer the page has no sentence for, and a fault in the page, read "Tallyhorn could not answer this request." with Go to Scores; Core's words appear in no scanned page state (G3 step 5; a check over every scanned state) |
| Pages already standing, and a record that has gone (added after the audit) | A refused read on a standing page could replace it with Not found, and a write's refusal said "The page now shows the current state" before the page had read it again | Not found applies while a page is opened; on a standing page a refused read keeps the page, with the refusal on the status line. One exception: when the record the address names no longer exists, the page becomes Not found within one 3 s re-read, on Refresh, and after a write refused as stale: an alert deleted over MCP (G3 steps 8–10, with Back and opening the address again still working), and a claim after Infra's `env.reset` on a sixth Host, since claims and offers are only ever cancelled or decided (G3 steps 19–21). A status line is said only after the redraw ("What this page showed no longer exists in Tallyhorn…"; after a refused write "Nothing was saved: …"); the steps record every status change to show it. Since `1926bc1`, when the re-read itself fails only its failure shows, and a write made whose redraw fails says so (G3 steps 11–12, below). Players' roster, the alert forms' teams, My Team's points and averages and the current day are parts that fail in place; `#/standings` with its league read refused is its own failure, not Not found (G3 step 6) |
| Tab titles | By section only ("Game · Tallyhorn"), and a failed page kept the section's | A game by its teams and date, a team and a player by their names, Matchup by its week; Not found, "Not loaded", "Busy" and "Session ended" have their own (G1 steps 5 and 14; P4-SLOW checks "Not loaded · Tallyhorn" on fresh failed loads at both sizes) |
| Status line | "Up to date." stayed while a page change loaded; each page change read the account again | "Loading <page>…", "Checking for changes…", "Saving…"; "Up to date." only after a read. A page change reuses the state version that the last account read found while it is under 5 s old and checks it with the page's own reads (each reports the version it saw); it reads the account only when all its reads were kept ones, and reads the page again when one saw another version. The tool list is read once per page load (G1 step 6: `tallyhorn.games.list` only). After the audit: a redirect after a write (Save closes the alert's panel onto the list) says "Loading your alerts…" over the loading panel, then "Alert updated." (G3 step 7). Later points, already met by the page's design: a change of view inside a page that waits on a read (a standings sort, the players lists, a week, a region, a day) changes the address, so the loading panel shows at once, and the tab title changes at once to the destination's ("Team · Tallyhorn" while a team loads), checked in G3 step 16; no redirect after a delete keeps a deleted record's name, since records that can be deleted (alerts) are never in a tab title |
| Stale records | Only `stale_version` made the page read again; the 3 s check skipped a page with a focused field or an open dialog without a word, and kept checking after an ended session | `not_found`, `not_pending` and `offer_expired` read again too; the 3 s check still reads the version while a field has the focus or a dialog is open and says on the status line that something changed elsewhere, keeping what was typed; it pauses while the tab is hidden, never reads `/api/tools`, and stops after an ended session (a 401 or a 403 "Invalid request token") until the page is reloaded, as in Kitewatch (G1 steps 10–12 and 14). The load check below ran 3 runs of 120 s with 2 MCP clients: 0 on screen |
| A real Host restart | A restarted Host's 401 "Access link required" read as an ended session, with a Reload page button that cannot help, and a pasted new link needed a reload | The 401 shows "This page's access link is no longer valid. Open the link the Host printed." in the page and on the status line, with no button and no word of trying again, and the background check stops. A real restart in the browser test (stopped and started again on the same port and state folder): no request in 9 s, the old link keeps the view, the new link pasted into the same tab opens Scores in place and the check runs again (G2 steps 6–8). Any open dialog closes on a change of address and writes nothing (G2 step 5). After the audit: browser Back from an open edit panel closes it, with the focus on its Edit button (G3 step 13) |
| Menus and panels | The alert's Edit was a link with no `aria-expanded`; Escape did not close its panel; after a confirmed dialog the focus fell to the page body | Edit carries `aria-expanded` and `aria-controls`; Edit, Cancel, Save and Escape (from anywhere in the alert's row) close the panel with the focus back on Edit; after a confirmed dialog the focus goes to the same button of the same record or, when the record has gone, to the page heading; Escape closes Past offers (G1 steps 7, 8 and 13). The dialogs were already native `<dialog>`s that close with Escape. After the audit: the same at 390 px for the edit panel, the delete and Drop dialogs and Past offers, and Back closing the panel (G3 step 18); after any change of page the focus is on the new page's heading, never the page body (G3 step 14). Tallyhorn has no drawer that exists only at phone width (the section tabs scroll sideways); at 390 px every panel and dialog closes on Escape (G3 step 18) |
| Forms | The margin did not say it was required | "Within (points, 1 to 30, required)"; an empty margin gets Tallyhorn's sentence, and the field has no `required` attribute, so no browser bubble (G1 step 9) |
| Wording | "Game final alerts", "within 1 points", "Accept this trade?" | As in must fix 2 |
| Busy lock | Already met; a 403 "Invalid request token" or a 403 for an undiscovered tool reached the page in the Host's words | Unchanged retries; the two refusals are worded by the page ("Your Tallyhorn session has ended…", "That is not available to this account."), and any other Host refusal gets the page's own sentence (P4-SLOW, G1 step 14) |
| Writes made again at one instant (added after the audit) | Not tested | Met without a fix, now tested: the page's clock does not move, so every ordinary sequence happens at one instant. Two business tests ("9b: …") add, delete and add again an alert, cancel and make again a claim, cancel and propose again an offer, move a lineup and back, and turn spoiler mode and favourites off and on, at one unchanged clock and right after each of the week's 20 events at its own instant: no ID collision and no seed or internal code in 200+ writes, while a second active alert of a kind for a team and a second pending claim for a player still fail. IDs come from the account and each write's request ID, and no seed rule compares records at one instant. From the page: an alert added, deleted and added again, and a claim made, cancelled and made again, at the run's unchanged clock (G3 step 17) |
| Pictures, lists and words on pages | Met | Real photographs only, with the Picture credits link visible at 390, 800 and 1360 px (G1 step 16); Players and Notices page to the end (P4); no "invented"/"stand-in" wording, no ID, raw enum or ISO time on any of the 217 page states scanned; no measured page changed (below). Since `4e59f72` no in-package text uses the word the reviewers ruled out ("invented") for Tallyhorn's records: the generators, the importers' comments, the realism checks and the generated `dataset.json` files say "authored" or "written for Tallyhorn"; the word stays only in marked quotes of the rule |

### After the independent audit of 2026-12-16

Before submission, an independent audit of `a3d7e2e`, `fd957aa` and `03495dc` (with a fresh browser run, a real Host restart and planted refusals in installed Chrome at 1360 and 390 px) found one must-fix, one should-fix and several nits, and listed three browser steps it missed. `d89df68` answers each, and adds extreme values for every tool, pages already standing, and the loading state after a redirect; `527325d` adds one browser-test check; `4e59f72` applies the GUI points that followed (above). Browser sequence G3 checks them ([evidence README](../../apps/tallyhorn/evidence/README.md#g3-extreme-values-an-answer-the-page-has-no-sentence-for-parts-refused-in-place-panels-and-focus-gui-standard-2c-2b-2d-4-5b-and-6-audit-of-2026-12-16)).

| Audit point | Status | Evidence |
| --- | --- | --- |
| Must fix: `#/scores/9999-12-31` and `#/watch/9999-12-31` (also › from Dec 30, 9999) showed Core's "App handler failed"; over MCP `tallyhorn.games.list` and `tallyhorn.watch.options` answered `internal_error` for a range ending on 9999-12-31 | Fixed | The day after 9999-12-31 has no date: `addDays` (`src/domain-utils.cjs`) now returns none outside the years 0000 to 9999, and a range that ends on 9999-12-31 runs to the end of time (`dayRange`, `src/operations.cjs`); `watch.options`' default week is cut at that day; days in the years 0 to 99 are no longer read as 1900 to 1999. `tallyhorn.fantasy.trades.propose` refuses an `expires_at` after 9999-12-30T00:00:00Z, so an offer's local expiry stays in the year 9999 in every zone. Business tests "Extreme values: …" (both fail on `a3d7e2e`'s code with "Invalid time value"); G3 steps 1–4. The page maps any status it has no sentence for, and any fault of its own, to "Tallyhorn could not answer this request." with Go to Scores (G3 step 5); both browser-test RAW patterns and the scan of every page state include Core's words |
| Should fix: a planted refusal of `fantasy.roster.get` on Players, of `league.get` on Alerts, or of the shared current-day `games.list` replaced the page with the generic view; `#/standings` with `league.get` refused showed Not found | Fixed | Players lists its players without Add and Claim, and Alerts its alerts with a note in place of the forms; each says so in place, and Refresh reads the page whole; `#/standings`, which names no season, shows its own failure, not Not found (G3 step 6). The current day falls back to the account zone's date with the same note (code and `gui/README.md`; the step plants the other refusals) |
| Nit: My Team's week points, when unreadable, showed on the status line only | Fixed | A note above the lineup (G3 step 6); the season averages have one too |
| Nit: a Save after the alert was deleted elsewhere made the whole Alerts page Not found under "try again" | Fixed: a record that has gone makes the page Not found, with a true status line | The page still becomes Not found, since the alert the address names no longer exists, but the status line now says so only after the redraw: "Nothing was saved: what this page showed no longer exists in Tallyhorn…", never "try again" (G3 step 10) |
| Nit: Matchup offered "Week 26 ›" on the last week | Fixed | Only weeks the league has are linked (G3 step 15) |
| Nit: search words of punctuation alone listed every player | Fixed | "Search words need a letter or a digit.", by the box and from the address (G3 step 15) |
| Nit: browser Back from the edit panel left the focus on the page body | Fixed | The focus returns to the alert's Edit button (G3 step 13, and at 390 px step 18); after any other change of page it is on the page heading (G3 step 14) |
| Nit: the dataset demo's 1,000 ms MCP limit is looser for regressions outside the handler | Kept, as the audit judged acceptable | The 120 ms handler check guards the App's own work; the reasons are under [The dataset demo under load](#the-dataset-demo-under-load) |
| Nit: the realism row's `node apps/tallyhorn/tests/realism.cjs` checked nothing | Fixed | Run directly, it now checks realism and consistency on both accounts and exits 1 on a problem (evidence table below) |
| Nit: "`#/search/%E0%A4%A` included", as if Tallyhorn had a search page | Fixed | The App README, this report and `index.json` say it is Not found as an address with no page |
| Nit: `report.json` stored a stopped Host's access token | Fixed | Step addresses keep only `#access=…` |
| Missing browser steps: panels closing on Back, a forced part-failure with the page standing, menus and focus at 390 px | Added | G3 steps 13, 6 and 18 |
| A redirect after a write shows "Loading…" | Fixed | G3 step 7 |
| Found by the new steps: Where to watch on a day with no games failed with a fault in the page (a local name hid its date formatter), older than this round | Fixed | `#/watch/9999-12-31` is an empty day (G3 step 2); the off-season's `#/watch/2026-07-15` was checked in Chrome the same way |

### After a second audit of 2026-12-16

A second independent audit, of `4e59f72`, `310e224` and `21a963e` (installed Chrome at 1360 and 390 px, a real Host restart, planted refusals, 138 same-instant writes and 196 extreme values over MCP), reproduced every claim and found one must-fix and nits. `1926bc1` answers each (and `b1e548c` words two READMEs plainly) ([evidence README](../../apps/tallyhorn/evidence/README.md#after-the-audit-of-2026-12-16-the-calendars-ends-parts-in-place-panels-and-focus)).

| Audit point | Status | Evidence |
| --- | --- | --- |
| Must fix (a true status line): a write refused as stale whose re-read failed (an HTTP 500, a refused read, the busy 403 five times) showed the read's failure and, in the same millisecond, "…The page now shows the current state; try again." over a page that was not redrawn; a stale Add also put it in the form's box. `4e59f72` had moved the sentence after `refresh()`, which swallowed its own failure | Fixed | `refresh()` now answers whether it redrew the page (`{redrawn: true}`, or `{redrawn: false, error}`, or superseded by a newer page load), and every caller says its words only after a redraw: the refused write then shows only the read's failure (G3 step 11, an HTTP 500 planted on `alerts.list` after a stale delete); the background check says "Updated with the latest changes." only after a redraw |
| Sibling on the same path: a write made whose redraw read failed still said "Alert added." while the alert was not on screen | Fixed | "Alert added. Tallyhorn could not show it yet: Tallyhorn could not answer that request just now. Choose Refresh to see it." (G3 step 12); Refresh then shows the alert. The same holds for every write, and for the Save that closes a panel onto the list |
| Nit: the validation doc said "invented" in current prose (lines ~382 and ~391) | Fixed | This report says "authored" or "synthetic" throughout; the word stays only in marked quotes of earlier text or of the rule |
| Nit: a page whose own read was refused (Standings, Matchup, Settings) said "Some fields are missing or not valid." on a page with no fields | Fixed | "Tallyhorn could not read what this page shows just now." with Go to Scores; the forms keep their own sentence (G3 step 6, `#/standings`) |
| Nit: Settings had no fallback for its `league.get` | Fixed | Settings stands with "The list of teams for your favourites could not be read just now…" in place, and Save then leaves the favourites as they are (G3 step 6) |
| Nit: the browser test's bucket for cancelled requests took any `ERR_ABORTED` image or fetch | Fixed | It counts a cancellation apart only while one of the test's own `goto`, `reload` or Reload-page clicks runs, or within 3 s of its end; any other cancellation is a failure (4 in the committed run) |
| Reads outside the page's main read path keep their content dimmed with a cue | Met by design | Every read is made by a page view inside `refresh()`: a sort, a players list, a week, a region and a day are address changes, so each shows the loading panel (G3 step 16, G1 step 6); no panel search, preview or dialog reads anything on its own |

### The dataset demo under load

The reviewer's first run of `examples/dataset-demo.cjs` exited 1 while their browser pass loaded the machine; alone it passed. Its last check required each read tool's median MCP call time to be under 500 ms, and the slowest median alone was 457.7 ms. About nine tenths of every MCP call is Core's own work (reading, validating and copying the whole stored state): unloaded, every read takes 363.3–389.7 ms over MCP, while the App's handlers take 17.8–32.1 ms in process. So 500 ms left a margin that a loaded machine uses up: with 14 CPU-bound processes beside a browser test, the slowest median was 523.5 ms (a scratch run of the first round's code before its commit, load average 28.9; the App's handlers and the demo's checks are the same in `a3d7e2e`; the new checks passed it, the slowest handler median being 40.8 ms).

The demo now times each read twice, after one untimed warm-up call each time:
- **its handler in process** (`plugin.handleTool` on a fresh copy of the stored seed, as Core calls it): median under 120 ms. That is the App's own work, so it catches a slower read in Tallyhorn's code at any load: with a 200 ms delay put into `tallyhorn.players.search` (in a scratch copy of the first round's code only) the demo fails at that check, with that read's handler median at 238.9 ms (it stops there, before the MCP pass). A read 200 ms slower over MCP would still be under the new 1,000 ms, so the handler check, not the MCP limit, is the regression guard;
- **its MCP call**, what an assistant waits for: median under 1,000 ms, on its lowest median over up to three passes; a further pass runs only while a read is over the limit. The reason for the higher limit is the one above: Core's share moves with the machine's load. The App README says so ("Demo and performance").

Three runs on the final package while a browser test ran beside them ([dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json)):

| Run | Load average at the end | Slowest handler median (limit 120 ms) | Slowest MCP median (limit 1,000 ms) | Passes | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | 6.99 / 6.21 / 6.43 | 32.5 ms (`tallyhorn.fantasy.league.get`) | 406.3 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |
| 2 | 7.79 / 6.71 / 6.59 | 32.2 ms (`tallyhorn.fantasy.league.get`) | 402.9 ms (`tallyhorn.games.list`) | 1 | passed, 103 checks |
| 3 | 8.07 / 7.1 / 6.75 | 34.0 ms (`tallyhorn.fantasy.league.get`) | 416.3 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |

The committed [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json) is a run on the final package with no browser test beside it (other work on the machine kept its load average near 6): 103 checks, slowest handler median 32.6 ms, slowest MCP median 393.7 ms.

### The evidence in the package

`docs/validation/tallyhorn/evidence/` moved to [`apps/tallyhorn/evidence/`](../../apps/tallyhorn/evidence/README.md), next to the layout comparison already there: the browser test's screenshots and `report.json`, the reference pictures and the evidence README. `load-test.json`, made by a script outside the repository, is replaced by `load-check.json` from `tests/load-check.cjs` in the package. The links of the App README, the evidence README, this report and [index.json](tallyhorn/index.json) were changed; `index.json` says that the paths `evidence/...` in its earlier revision entries meant the old folder, whose files are in git history.

- **Two hashes.** `runtime/verify.cjs`'s `digestTree` hashes every file under `apps/tallyhorn/`, so a report inside the package cannot state the hash of the package that holds it. The browser test's and the load check's reports name the **code hash** (`code_sha256`): the same walk over `apps/tallyhorn/` with its top-level `evidence/` left out (`node apps/tallyhorn/dev/code-hash.cjs`), with the code commit. The **package hash**, evidence included, is the verifier's; it is recorded only here, in `index.json` and in the verifier, walkthrough and dataset-demo reports of `docs/validation/tallyhorn/`.
- **Clean tree.** `code_tree_clean: true` in those reports means `apps/tallyhorn/` outside `evidence/` was clean at the code commit; the runs themselves write into `evidence/`.
- **Size.** `evidence/` is review evidence, not part of the media-bundle budget (`docs/submission-evidence.md`). No App test or budget counts it: the seed-size test reads `data/evaluation/`, the pictures check `gui/public/img/`, and the asset catalog declares no evidence file. Both still pass (below).

### Layout

No measured page changed. The 16 measured routes (13 at 1360×900, 3 at 390×844) were opened on `94728ad`'s page and on `a3d7e2e`'s, and then measured again on `d89df68`'s, `527325d`'s, `4e59f72`'s and `1926bc1`'s page at the dataset clock (`b1e548c` changes only two READMEs, so its page is `1926bc1`'s) with the committed capture script (`measure.py app` into a scratch copy, Python 3.13.18, Playwright 1.56.0, Google Chrome 159.0.8154.107): every fact is identical to the committed ones, field for field, so the committed facts, pictures and reports stand. `layout_compare.py` on the committed facts reproduces the committed reports byte for byte: desktop **0.79 over 13 pairs, pass**, every pair at or above 0.50 (`scoreboard` and `player` qualitative); phone **0.57 over 3 pairs, pass**.

### Evidence for `b1e548c` and `1c9ef3e` (superseded in this branch by the revision of 2026-12-18)

| Layer | Report | Result |
| --- | --- | --- |
| All package tests | `npm test` in `apps/tallyhorn`, in the tree and from the package alone (a `git archive` of `apps/tallyhorn` only, with no runtime beside it) | 110/110 (business 54, clock-rule 46, dataset 10) on Node v22.23.5: in the tree, from the package alone at the code commit `b1e548c`, and in a scratch copy of the merge with `main` |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in a `git archive` of the evidence commit `1c9ef3e` | every committed file byte-identical (since `4e59f72` the generated `dataset.json` files say "authored" where they said otherwise; the seeds are unchanged) |
| Importers | `dev/import-balldontlie.cjs` and `dev/import-real-names.cjs` from the local raw balldontlie dump of 2026-12-12, in the same copy (no API key: the importers read only the dump) | `data/real/` and `dev/dataset/real-player-names.json` byte-identical. `dev/import-venues.cjs` reads Wikidata over the network and was not run |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 52 checks, 0 not passed (the `business` and `event-example` stages passed), on Node v22.23.5, package SHA-256 `41f5c0df…` |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 91 checks; the report holds the trace of its 85 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), and three runs beside a browser test in [dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json) | passed, 103 checks, one load request of 1,802,565 bytes under the 2,097,152-byte line limit; beside a browser test: 3 of 3 passed (table above) |
| Seed size | `tests/dataset.test.cjs`, "each seed is under 1,950,000 bytes in the compact form" | passed (in `npm test`); the seeds are unchanged |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | regenerated byte-identical: 2,715 of 5,143 dated records real or mixed (52.8%), unchanged |
| Realism and consistency | `node apps/tallyhorn/tests/realism.cjs`: since `d89df68` it runs realism and consistency on both accounts and exits 1 on a problem; the dataset tests also run both, and check that each realism rule fires on a broken copy | no problems on either account (3,146 games, 390 players each) |
| Pictures | `node apps/tallyhorn/dev/check-pictures.cjs` | ok: 30 club pictures, 769,563 bytes, each with its Commons page, author and an allowed licence |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 210 checks over 158 steps in 29 sequences, in installed Google Chrome 159.0.8154.107 (Playwright 1.65.1) on Node v22.23.5, on the code commit `b1e548c` (`code_sha256` `eb21bc50…`, tree clean outside `evidence/`); no unexpected console entry; 93 failures provoked by steps, 77 of them planted (43 a timeout, 24 a 403 "Business operation not permitted", 5 Core's lock answer, 3 a 403 "Invalid request token", 2 an HTTP 500); G3's planted Core answers and refusals are normal responses and make no console line; 219 page states scanned, no hit; 7 requests cancelled by the test's own navigations, counted apart |
| Load check | [evidence/load-check.json](../../apps/tallyhorn/evidence/load-check.json) | passed: 3 runs of 120 s with 2 MCP clients reading back to back (2 idle on Scores, 1 moving to another page every 4 s) in installed Google Chrome 159.0.8154.107; 143 page answers, 12 busy answers (9 lock 403 (discovered tool), 3 lock 400 (Core, -32001)), all asked again with success; 0 other refusals; 0 reached the screen (a part of a page that could not be read now counts too); 795 MCP reads answered, 24 found the lock busy |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md) | Desktop 0.79 over 13 pairs, phone 0.57 over 3 pairs, both pass; no measured page changed (re-measured on `1926bc1`, the same page as `b1e548c`) |
| `main` | `git merge-tree` of the evidence commit with upstream `main` at `02a6c57` (upstream `main` has since moved to `2fab224d`; see the revision of 2026-12-18) | clean (merge tree `5201a4e`); `main` changes nothing under `apps/tallyhorn/`, `runtime/` or `package.json` since the merge base. In a scratch copy of the merged tree the verifier passed with 52 checks and the same package hash, and `npm test` gave 110/110 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> 02a6c570be386b9b0fb52437439313efafc66eb5` from the worktree at the evidence commit | `tallyhorn: PASS`; its selection is Tallyhorn only, and its report is the verifier's (52 checks, the same package hash) |

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json)): `validateSeed` on the full dataset took a median of 42.8 ms over five runs (at most 56.1 ms; the limit asked for is 250 ms). Each read's handler in process: medians 17.5 to 32.6 ms (slowest `tallyhorn.fantasy.league.get`, limit 120 ms). Each read over MCP: medians 357.8 to 393.7 ms on one pass (slowest `tallyhorn.players.search`, limit 1,000 ms). All 228 Agent calls: median 368.9 ms, 95th percentile 393.2 ms, at most 443.1 ms (load average 5.8 / 6.02 / 6.46, 18 CPUs).

**Package identity.** Code commit `b1e548ccc97075c864a77d5c71fdbd65b3b57946`, code hash `eb21bc50252f19a4e2f2d1c3211ab5680794e96cc4960b00ba1b9a0cf05d73ec`. Evidence commit `1c9ef3e34b0069324dad20d9be93ede25c6da9d8`; the package at that commit: SHA-256 `41f5c0dfc6c910bc111fd5da56568b435368c8bb33978c778972d5a113db6b38`, git tree `d49b91f96d138e3778ffb51759af63ee26fd4fe1`, 27,867,218 bytes in 313 files, of which 16,341,698 bytes in 179 files are `evidence/` (the layout comparison included). Superseded in this branch: `a3d7e2e` with `fd957aa` (package `f0cd823a…`: 183 checks over 137 steps in 28 sequences, 106/106 tests); `527325d` with `69c8074` (package `a31b5044…`: 200 checks over 149 steps in 29 sequences, 108/108 tests); `4e59f72` with `310e224` and `21a963e` (package `f208e840…`: 208 checks over 156 steps in 29 sequences, 110/110 tests); and `1926bc1` with `6bb86af` and `0a008b9` (package `e2d97adf…`: 210 checks over 158 steps in 29 sequences, 110/110 tests). Historical: `94728ad`, SHA-256 `73f4f3b2725beada014d26eb0a5116c10e5c9f58f79f77c7e84ad3812add52f6`, and the packages before it, as in the revision of 2026-12-14.

**Commits.** In the first round, `16d9fd7` changed only `apps/tallyhorn/` outside `evidence/`, `6e92517` only `apps/tallyhorn/evidence/` (the moved and new evidence), and `627dd0e` only `docs/validation/` (this report, `index.json`, the reports, and the removal of the old `docs/validation/tallyhorn/evidence/`). In the second, `cac11d9` (the accept dialog, the edit panel's Escape), `bd1d46c` and `e31ff66`, with the same scopes. In the third, `a3d7e2e` (values from the address, a real Host restart, the browser test's G2), `fd957aa` and `03495dc`. These rounds are superseded in this branch. In the fourth, `d89df68` (the audit's points, extreme values, pages already standing), `527325d` (one browser-test check) and `4e59f72` (the later GUI points: records that have gone, the loading state, writes at one instant, wording) changed only `apps/tallyhorn/` outside `evidence/`; `69c8074` changed only `apps/tallyhorn/evidence/` (the runs on `527325d`, superseded in this branch); `310e224` changed only `apps/tallyhorn/evidence/` (the runs on `4e59f72`) and `21a963e` only `docs/validation/`, both superseded in this branch; `1926bc1` (the second audit's points) and `b1e548c` (two READMEs in plain words) change only `apps/tallyhorn/` outside `evidence/`; `6bb86af` changed only `apps/tallyhorn/evidence/` (the runs on `1926bc1`) and `0a008b9` only `docs/validation/`, both superseded in this branch; `1c9ef3e` changes only `apps/tallyhorn/evidence/` (the runs on `b1e548c`), and this docs-only commit only `docs/validation/`.

**Not run in this revision:** the Node 18 runs, the independent base validator and the repository reference suite (`base-runtime.json` and `reference-suite.node22.json` still describe `9925354`), and `dev/import-venues.cjs` (network). The runtime is unchanged.

## Revision of 2026-12-18: plain words, loading time and claim numbering

On 2026-12-17 the reviewer re-reviewed another App of the same contributor (Tidepool, [#216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216)) and found GUI faults that are not specific to it: a session message naming "the Host", a failed favicon request, a malformed link, slow page loads, template text and drawn tiles on real records, and ambiguous episode numbers. A finding on one App applies to every App of the contributor, so this revision checks each on Tallyhorn and fixes what applies. It ends in three commits: `298b505` (the code, on top of `b1e548c`), `4762697` (the evidence, `apps/tallyhorn/evidence/` only) and this docs-only commit. The evidence commit `1c9ef3e` and the docs commits `1c87f3e` and `73cab22` are superseded in this branch. Nothing here changes Tallyhorn's tools, data or seeds.

### Point by point

| Point | Status | Evidence |
| --- | --- | --- |
| Session wording: a page whose session has ended named "the Host" and told the reader to open the link it "printed" | Fixed | "Your session has ended. Open Tallyhorn again from your link." (a 403 ended session keeps Reload page and says "open Tallyhorn again from your link"); checked word for word after a real Host restart (browser G2 step 6). Every page state the browser test scans (220 in that run) is now also checked for words of the platform behind the page: the Host, the runtime, Core, MCP, tools, seeds, fixtures, synthetic or demo data, the environment, an AI agent, an access link or a "printed" link: no hit. The sections below widen the list (datasets, instances, Infra, "this run", "the run", "run was reset") and the steps: in the run on `c067acd`, 229 page states, no hit. "Free agent", basketball's own term, stays |
| A failed resource such as `/favicon.ico` | Already met | `gui/index.html` links `/favicon.svg`; the browser test records every failed request and console error on every route: none unexpected |
| A malformed link, opened directly and followed from an open page | Already met | Not found with its own tab title, never "URI malformed", an uncaught error or the page before (G1 steps 1–3, a fresh load in step 2, 390 px in step 16) |
| Slow page loads | Improved, measured (below) | Each page draws its own content as soon as its own reads are done; the scores strip and the parts beside it (the rail of your teams and notices, Where to watch and the standings beside a game, My Team's week points and averages) follow with a "Loading…" line in their place, while the status line and `aria-busy` wait for them, so the rules for a busy Host, stale reads and true status lines are unchanged. The rail reads the favourite teams' next games and where to watch them in one read each, whatever the number of favourites. A page change inside the App still reads only what changed (one read) |
| Template text on real records | None found | The real kinds (the league, 5 seasons, 30 teams, 30 arenas, 3,146 games, 53 league dates) have no description, notes or summary field; the league dates' names are the events' own names, with their sources ("NBA trade deadline", "NBA Cup semifinals" at Las Vegas). The one free-text field on a game ("Picked up for NBC.") belongs to the synthetic scenario, and notices are synthetic messages, not descriptions of real records |
| Drawn tiles on real records | None found | All 30 teams show a Commons photograph of their arena; arenas, games and league dates show no picture, as on ESPN's pages for them. Initials appear only on synthetic records: the 390 players, the account's people and the fantasy teams |
| Ambiguous numbering | Fixed | A claim's rank is its place among the claims for the same waiver run, so with pending claims for two runs the Claims page showed two "#1" in one list, and offered Move up on the first claim of the second run (a rank of 0, refused). The page now shows one group per run ("For the waiver run of …"), each ranked from #1, with Move up and Move down only inside a group (G3 step 22). Standings ranks, fantasy weeks, the waiver order and jersey numbers (per team) have no repeats |
| Upstream `main` | Checked | Upstream `main` is now `2fab224d` (docs, a skill and its test only). `git merge-tree --write-tree` with the evidence commit: clean, merge tree `04e313e`; `main` changes nothing under `apps/tallyhorn/`, `runtime/` or `package.json` since the merge base. The CI reproduction passes against the new base (below) |

### Loading time, before and after

Measured in headless Google Chrome 159 at 1360×900 against a Host with the evaluation dataset at its clock (Ines's account), on this machine with other work running (load average 5 to 7). "First content" is the time until the page's own content is on screen; "complete" is the time until every part has been read and `aria-busy` is off. Calls are the page's requests to the Host (`/session`, `/api/tools` and `/api/call`). Each call takes about 0.4 to 0.5 s, almost all of it Core's own work on the whole stored state, and the page sends its calls one at a time (Core holds one lock per App), so the number of calls before the content sets the time. Before: `73cab22`'s code; after: `298b505`'s.

| Page | Before: first content (= complete) | Calls | After: first content | Calls before it | After: complete | Calls in all |
| --- | --- | --- | --- | --- | --- | --- |
| Home (Scores), cold open from the link | 4.66 s | 10 | 2.01 s | 5 | 4.89 s | 10 |
| Home, reload | 4.55 s | 10 | 1.83 s | 5 | 4.55 s | 10 |
| Standings | 4.53 s | 10 | 2.37 s | 6 | 4.51 s | 10 |
| A game page (box score) | 4.53 s | 10 | 1.81 s | 5 | 4.69 s | 10 |
| My Team | 3.98 s | 9 | 2.50 s | 6 | 4.18 s | 9 |
| Players, all | 2.92 s | 7 | 2.50 s | 6 | 3.04 s | 7 |
| A team page | 3.44 s | 8 | 2.98 s | 7 | 3.56 s | 8 |
| Where to watch | 2.88 s | 7 | 2.46 s | 6 | 3.03 s | 7 |
| Notices | 2.34 s | 6 | 1.90 s | 5 | 2.48 s | 6 |
| Players, next page; Notices, next page | 0.67 s; 0.60 s | 1; 1 | 0.62 s; 0.62 s | 1; 1 | the same | 1; 1 |
| A page change inside the App (Scores → Standings, and back) | 0.60 s; 0.60 s | 1; 1 | 0.60 s; 0.61 s | 1; 1 | the same | 1; 1 |

No page reads one record per row on opening: the rail's favourite teams take one games read and one where-to-watch read in all (two per team before), and a page change reads neither the tool list nor the league, services or account again when nothing changed.

### Evidence for `298b505` and `4762697` (superseded in this branch by the section below)

| Layer | Report | Result |
| --- | --- | --- |
| All package tests | `npm test` in `apps/tallyhorn`, in the tree and from the package alone (a `git archive` of `apps/tallyhorn` only, with no runtime beside it) | 110/110 (business 54, clock-rule 46, dataset 10) on Node v22.23.5: in the tree, from the package alone at the code commit `298b505`, and in a scratch copy of the merge with `main` `2fab224d` |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in a `git archive` of the evidence commit `4762697` | every committed file byte-identical |
| Importers | `dev/import-balldontlie.cjs` and `dev/import-real-names.cjs` from the local raw balldontlie dump of 2026-12-12, in the same copy (no API key: the importers read only the dump) | `data/real/` and `dev/dataset/real-player-names.json` byte-identical. `dev/import-venues.cjs` reads Wikidata over the network and was not run |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 52 checks, 0 not passed (the `business` and `event-example` stages passed), on Node v22.23.5, package SHA-256 `7f8a550c…` |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 91 checks; the report holds the trace of its 85 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), and three runs beside a browser test in [dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json) | passed, 103 checks, one load request of 1,802,565 bytes under the 2,097,152-byte line limit; beside the browser test from a fresh archive: 3 of 3 passed (table below) |
| Seed size | `tests/dataset.test.cjs`, "each seed is under 1,950,000 bytes in the compact form" | passed (in `npm test`); the seeds are unchanged |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | regenerated byte-identical: 2,715 of 5,143 dated records real or mixed (52.8%), unchanged |
| Realism and consistency | `node apps/tallyhorn/tests/realism.cjs` | no problems on either account (3,146 games, 390 players each) |
| Pictures | `node apps/tallyhorn/dev/check-pictures.cjs` | ok: 30 club pictures, 769,563 bytes, each with its Commons page, author and an allowed licence |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 212 checks over 159 steps in 29 sequences, in installed Google Chrome 159.0.8154.112 (Playwright 1.65.1) on Node v22.23.5, on the code commit `298b505` (`code_sha256` `ad9e32e7…`, tree clean outside `evidence/`); no unexpected console entry; 81 failures provoked by steps, 77 of them planted; 220 page states scanned, no hit; 6 requests cancelled by the test's own navigations, counted apart |
| Web page, from a fresh archive | the same test from a `git archive` of the evidence commit (no `.git`, so its report has no commit and no clean-tree flag) | passed, 212 checks over 159 steps in 29 sequences, the same `code_sha256` `ad9e32e7…`, no unexpected console entry, 220 page states scanned, no hit |
| Load check | [evidence/load-check.json](../../apps/tallyhorn/evidence/load-check.json) | passed: 3 runs of 120 s with 2 MCP clients reading back to back (2 idle on Scores, 1 moving to another page every 4 s); 141 page answers, 12 busy answers (6 lock 403 (discovered tool), 6 lock 400 (Core, -32001)), all asked again with success; 0 other refusals; 0 reached the screen; 735 MCP reads answered, 21 found the lock busy |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md) | Desktop 0.79 over 13 pairs, phone 0.57 over 3 pairs, both pass; no measured page changed: the 16 routes measured again on `298b505`'s page give every fact unchanged |
| `main` | `git merge-tree --write-tree` of the evidence commit with upstream `main` at `2fab224d` | clean (merge tree `04e313e`); `main` changes nothing under `apps/tallyhorn/`, `runtime/` or `package.json` since the merge base. In a scratch copy of the merged tree the verifier passed with 52 checks and the same package hash, and `npm test` gave 110/110 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` from the worktree at the evidence commit | `tallyhorn: PASS`; its selection is Tallyhorn only, and its report is the verifier's (52 checks, the same package hash) |

**The dataset demo beside a browser test** ([dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json)), three runs on the final package while the browser test from a fresh archive ran beside them:

| Run | Load average at the end | Slowest handler median (limit 120 ms) | Slowest MCP median (limit 1,000 ms) | Passes | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | 10.09 / 8.58 / 8.09 | 39.9 ms (`tallyhorn.fantasy.league.get`) | 451.7 ms (`tallyhorn.games.list`) | 1 | passed, 103 checks |
| 2 | 8.58 / 8.62 / 8.17 | 33.6 ms (`tallyhorn.players.search`) | 413.7 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |
| 3 | 7.96 / 8.41 / 8.14 | 34.5 ms (`tallyhorn.fantasy.league.get`) | 405.1 ms (`tallyhorn.games.list`) | 1 | passed, 103 checks |

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), a run with no browser test beside it): `validateSeed` on the full dataset took a median of 47.8 ms over five runs (at most 62.9 ms; the limit asked for is 250 ms). Each read's handler in process: medians 17.8 to 35.6 ms (slowest `tallyhorn.fantasy.league.get`, limit 120 ms). Each read over MCP: medians 380.0 to 405.2 ms on one pass (slowest `tallyhorn.players.search`, limit 1,000 ms). All 228 Agent calls: median 396.0 ms, 95th percentile 432.3 ms, at most 481.7 ms (load average 7.42 / 8.49 / 7.98, 18 CPUs).

**Package identity.** Code commit `298b505f83744ec5768b91afef265ef0675ccb0e`, code hash `ad9e32e74fc52bb1b4fbd6d8897d0636bd33b0be693b2d9ee1c3f4796677ca78`. Evidence commit `4762697903cdadfad6d041d787a64c1062b465d1`; the package at that commit: SHA-256 `7f8a550cc1b6e74bc70d677ec2a5d4f8b12b6b250e8390792c4d34965882681e`, git tree `5f9fea9dfc8c09213814fdf13e9143fe714c32cc`, 27,954,316 bytes in 314 files, of which 16,418,163 bytes in 180 files are `evidence/` (the layout comparison included). Superseded in this branch: `b1e548c`'s evidence `1c9ef3e` (package `41f5c0df…`: 210 checks over 158 steps in 29 sequences, 110/110 tests), with the packages before it as in the revision of 2026-12-16.

**Commits.** `298b505` changes only `apps/tallyhorn/` outside `evidence/` (the page, the browser test and the two READMEs), `4762697` only `apps/tallyhorn/evidence/` (the runs on `298b505`), and this docs-only commit only `docs/validation/`.

**Not run in this revision:** the Node 18 runs, the independent base validator and the repository reference suite (`base-runtime.json` and `reference-suite.node22.json` still describe `9925354`), and `dev/import-venues.cjs` (network). The runtime is unchanged.

## After the audit of 2026-12-18: claim ranks per waiver run and a removed record in plain words

An independent audit of the revision above, and the follow-up on the claim numbering, give one more set: `a4b70a7` (the code, on top of `6006eec`), `a96783e` (the evidence, `apps/tallyhorn/evidence/` only), `8334c31` (one row of the evidence README that still quoted the earlier sentence for a removed record) and this docs-only commit. The evidence commit `4762697` and the docs commits `6006eec` and `719c18e` are superseded in this branch. The tools' behaviour, the data and the seeds are unchanged; two tool descriptions are clearer.

| Point | Before | After | Evidence |
| --- | --- | --- | --- |
| Claim ranks count within a waiver run | With pending claims for two runs, the Claims page listed "Kian Ashdown #1 (Runs Dec 2)" and "Joel Lawson #1 (Runs Dec 9)" in one list, and Move up on Joel sent a rank of 0, answered "Some fields are missing or not valid." (reproduced in Chrome on `73cab22`'s page) | One group per run under "For the waiver run of" and the run's date and time, each ranked from #1; a group's first claim has no Move up and its last no Move down, so no control can send a rank outside its run (this part came with `298b505`) | Browser G3 step 22 ([g3-22](../../apps/tallyhorn/evidence/g3-22.jpg)) |
| A move inside a group | Not checked in the browser | "Saving…", then the redraw, and only then "Claim moved down."; `tallyhorn.fantasy.claims.list` over MCP returns the new order, and the other run is untouched | G3 step 23 |
| A stale move | Not checked for claims | After the assistant moves the claims back over MCP, the page's move is refused (`stale_version`) with the page's own sentence; the page redraws with the assistant's order. Every rank the page sent was between 1 and the size of its group | G3 step 24 |
| The tools' own handling | Right, but the descriptions said only "a rank among the account's pending claims" | Unchanged: a rank of 0, below 0 or over 50 (2^53 included) is outside the input schema (1 to 50), so Core refuses it with `invalid_arguments` before the App runs (the page's "Some fields are missing or not valid." came from that, not from a check that treats a present rank as missing); a rank past the end of its run places the claim last. The descriptions of `tallyhorn.fantasy.claims.create` and `.update` now say that the rank counts within the claim's waiver run and that past the end is last | Business test "T10 controls: a claim's rank is its place among the claims for the same waiver run…" (`npm test`, 111) |
| A record removed elsewhere | "What this page showed no longer exists in Tallyhorn: it was removed elsewhere (deleted, or the run was reset)." and "Nothing was saved: … (deleted, or the run was reset)." | "What this page showed no longer exists in Tallyhorn: it was removed elsewhere." and "Nothing was saved: what this page showed no longer exists in Tallyhorn. It was removed elsewhere." | G3 steps 8–10 and 19–21 |
| Words of the platform | The scan looked for the Host, the runtime, Core, MCP, tools, seeds, fixtures, synthetic or demo data, the environment, an AI agent, an access link and a "printed" link | It also looks for datasets, instances, Infra, "this run", "the run" and "run was reset"; the waiver run's own phrases ("the next run", "not valid at the run", "will not run", "For the waiver run of …") are basketball's and stay, as "Free agent" does. A search of every string the page can show for reset, instance, seed, dataset, fixture and Infra finds none | 222 page states scanned, no hit |

### Evidence for `a4b70a7`, `a96783e` and `8334c31` (superseded in this branch by the section below)

| Layer | Report | Result |
| --- | --- | --- |
| All package tests | `npm test` in `apps/tallyhorn`, in the tree and from the package alone (a `git archive` of `apps/tallyhorn` only, with no runtime beside it) | 111/111 (business 55, clock-rule 46, dataset 10) on Node v22.23.5: in the tree, from the package alone at the code commit `a4b70a7`, and in a scratch copy of the merge with `main` `2fab224d` |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in a `git archive` of the evidence commit `8334c31` | every committed file byte-identical (`tools.json` included, with the two new descriptions) |
| Importers | `dev/import-balldontlie.cjs` and `dev/import-real-names.cjs` from the local raw balldontlie dump of 2026-12-12, in the same copy (no API key: the importers read only the dump) | `data/real/` and `dev/dataset/real-player-names.json` byte-identical. `dev/import-venues.cjs` reads Wikidata over the network and was not run |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 52 checks, 0 not passed (the `business` and `event-example` stages passed), on Node v22.23.5, package SHA-256 `a6fb789c…` |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 91 checks; the report holds the trace of its 85 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), and three runs beside a browser test in [dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json) | passed, 103 checks, one load request of 1,802,565 bytes under the 2,097,152-byte line limit; beside the browser test from a fresh archive: 3 of 3 passed (table below) |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | regenerated byte-identical |
| Realism and consistency | `node apps/tallyhorn/tests/realism.cjs` | no problems on either account (3,146 games, 390 players each) |
| Pictures | `node apps/tallyhorn/dev/check-pictures.cjs` | ok: 30 club pictures, 769,563 bytes, each with its Commons page, author and an allowed licence |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 214 checks over 161 steps in 29 sequences, in installed Google Chrome 159.0.8154.112 (Playwright 1.65.1) on Node v22.23.5, on the code commit `a4b70a7` (`code_sha256` `68a3332f…`, tree clean outside `evidence/`); no unexpected console entry; 81 failures provoked by steps, 77 of them planted; 222 page states scanned, no hit; 10 requests cancelled by the test's own navigations, counted apart |
| Web page, from a fresh archive | the same test from a `git archive` of the evidence commit `8334c31` (no `.git`, so its report has no commit and no clean-tree flag) | passed, 214 checks over 161 steps in 29 sequences, the same `code_sha256` `68a3332f…`, no unexpected console entry, 222 page states scanned, no hit |
| Load check | [evidence/load-check.json](../../apps/tallyhorn/evidence/load-check.json) | passed: 3 runs of 120 s with 2 MCP clients reading back to back (2 idle on Scores, 1 moving to another page every 4 s); 145 page answers, 14 busy answers (11 lock 403 (discovered tool), 3 lock 400 (Core, -32001)), all asked again with success; 0 other refusals; 0 reached the screen; 759 MCP reads answered, 25 found the lock busy |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md) | Desktop 0.79 over 13 pairs, phone 0.57 over 3 pairs, both pass; the 16 routes measured again on `298b505` gave every fact unchanged, and `a4b70a7` changes only the two sentences for a record removed elsewhere, which no measured route shows |
| `main` | `git merge-tree --write-tree` of the evidence commit `8334c31` with upstream `main` at `2fab224d` | clean (merge tree `d81025a`); `main` changes nothing under `apps/tallyhorn/`, `runtime/` or `package.json` since the merge base. In a scratch copy of the merged tree the verifier passed with 52 checks and the same package hash, and `npm test` gave 111/111 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` from the worktree at the evidence commit | `tallyhorn: PASS`; its selection is Tallyhorn only, and its report is the verifier's (52 checks, the same package hash) |

**The dataset demo beside a browser test** ([dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json)), three runs on the final package while the browser test from a fresh archive ran beside them:

| Run | Load average at the end | Slowest handler median (limit 120 ms) | Slowest MCP median (limit 1,000 ms) | Passes | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | 9.58 / 9.63 / 9.98 | 34.7 ms (`tallyhorn.fantasy.league.get`) | 422.9 ms (`tallyhorn.games.get`) | 1 | passed, 103 checks |
| 2 | 8.68 / 9.41 / 9.86 | 35.0 ms (`tallyhorn.fantasy.league.get`) | 427.8 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |
| 3 | 8.48 / 9.05 / 9.66 | 33.2 ms (`tallyhorn.fantasy.league.get`) | 426.2 ms (`tallyhorn.fantasy.league.get`) | 1 | passed, 103 checks |

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), a run with no browser test beside it): `validateSeed` on the full dataset took a median of 44.2 ms over five runs (at most 58.5 ms; the limit asked for is 250 ms). Each read's handler in process: medians 18.4 to 38.7 ms (slowest `tallyhorn.players.search`, limit 120 ms). Each read over MCP: medians 394.4 to 441.1 ms on one pass (slowest `tallyhorn.league.get`, limit 1,000 ms). All 228 Agent calls: median 400.8 ms, 95th percentile 445.1 ms, at most 502.3 ms (load average 9.42 / 9.43 / 9.41, 18 CPUs).

**Package identity.** Code commit `a4b70a79f28146d86e9bd6bf2eb596697e70f251`, code hash `68a3332ff1987ef8954f0a62ae2fed32c0f5950319b16096138613a298601320`. Evidence commits `a96783e88be02f8d64dab9bc3d3d2fd564a1f62e` (the runs) and `8334c31f9d81099b74727b0550d303af8b658988` (one README row); the package at `8334c31`: SHA-256 `a6fb789cde36e2cfda6950c12a8dc90f77bbb8ebda19b0f38dd373a1a9eb727d`, git tree `e5f612fb5c68cb26f5dccf3c22521d11603978fb`, 28,122,299 bytes in 316 files, of which 16,577,310 bytes in 182 files are `evidence/` (the layout comparison included). Superseded in this branch: the docs commit `719c18e` (which described the package at `a96783e`, `19f57f16…`, before that row was fixed), `298b505`'s evidence `4762697` (package `7f8a550c…`: 212 checks over 159 steps in 29 sequences, 110/110 tests) and its docs `6006eec`, with the packages before them as in the sections above.

**Commits.** `a4b70a7` changes only `apps/tallyhorn/` outside `evidence/` (the page's two sentences, two tool descriptions in `dev/build-contracts.cjs` and `tools.json`, a business test, the browser test and the two READMEs), `a96783e` only `apps/tallyhorn/evidence/` (the runs on `a4b70a7`, and the restart rows now quote the page's current sentence), `8334c31` only `apps/tallyhorn/evidence/README.md` (the row for an alert deleted while its panel is open now quotes the page's current sentence; the code hash is unchanged, so the browser and load runs stand, and every report tied to the package hash was run again on it), and this docs-only commit only `docs/validation/`.

**Not run in this set:** the Node 18 runs, the independent base validator and the repository reference suite (`base-runtime.json` and `reference-suite.node22.json` still describe `9925354`), and `dev/import-venues.cjs` (network). The runtime is unchanged.

## After the audits of 2026-12-18: a write and a page load that overlap

Independent audits of the page found that a write and a page load could overlap in ways the status line and the page's busy state did not follow. Since `298b505` the page draws its own content before its scores strip and side parts; a write button on a freshly redrawn page could start a write in that window, and the load then said "Up to date." and cleared `aria-busy` with the write still pending. A stale write's re-read, overtaken by a newer load, released the page early and its refusal was never said; the header's Refresh, the page's fields and a link followed meanwhile could all act during a write. This set fixes it: `34a3e6e`, `d6ebd02` and `a6f9214` (the code, on top of `616ca0c`; each audited before the next step), `17f7d25` (the evidence, `apps/tallyhorn/evidence/` only) and this docs-only commit. The evidence commits `a96783e` and `8334c31` and the docs commits `719c18e` and `616ca0c` are superseded in this branch. The tools, data and seeds are unchanged.

### The rule the page now keeps

While a write is pending (sent, its answer not yet drawn) and while a page read is in flight:

- **Status words.** "Saving…" stays until the write's own words; a load never says "Loading…" or "Up to date." over it. A refusal (stale, gone, decided) is always said, on whichever page is showing, after that page is drawn, even when that page's own load fails.
- **Busy state.** `aria-busy` stays true, and whichever of the write and the load finishes last releases the page; an overtaken load, an overtaken write or the background check never does. A write whose words were left to a newer load ends only when that load says them.
- **Controls.** Every write button, the page's fields and other buttons (fields the page shows read-only stay so), and the header's Refresh are disabled and dimmed during a write; after the early redraw of a load, the page's write buttons stay disabled until the load is complete. A link may still be followed: the busy state and the words follow the new page.
- **Nothing dropped silently.** A write that cannot start (one is pending, or the page is loading) sends nothing and says so ("Still saving the previous change. Nothing else was sent; try again when it is done."). No caller treats an unsent write as done. The confirmation dialog closes before its write starts, and its opener is disabled during a write.
- **Late answers.** A background check's answer that comes back after a write started, or after the page was read again, is dropped, so the page's version and account never move back.
- **Session ended during a write.** The page goes straight to the calm "Your session has ended" view, busy until it is drawn.
- **The Picture credits page** says "Loading the picture credits…" while it loads, like the other pages.

### Browser steps, and the code each fails on

Each step plants delays (about 5 s on a write, about 2 s on reads), samples the page every 20 ms (aria-busy, the status line, every enabled button, field and open dialog button, and the header's Refresh), and asserts the final words. "Before" is the page of `a4b70a7` (the head `616ca0c`), run with the same test (with its checks recording rather than stopping, so every step ran); step 28 there, after a fix to the step itself, and the step-27 refinement against `d6ebd02` were run as a short separate check with the step's own delays and sampling.

| Step | Case | Fails on the code before | What the code before did |
| --- | --- | --- | --- |
| G3 25 | Refresh, then a write clicked as the page is redrawn (the strip's read slowed) | Yes | Add alert enabled in the window, the write sent, "Up to date." said while it was pending |
| G3 26 | A slowed write, then the header's Refresh and the Claims tab (background check running) | Yes | Refresh enabled; "Checking for changes…" and "Loading your claims…" over "Saving…"; `aria-busy` false before "Alert added." |
| G3 27 | A stale delete, then Refresh and the Standings tab during its re-read, then Refresh again while the refusal waits for that page | Yes, on `a4b70a7` and on `d6ebd02` | `a4b70a7`: Refresh enabled, "Up to date." and the refusal never said. `d6ebd02`: Refresh enabled again in 345 of 529 samples while the refusal waited |
| G3 28 | At 390 px, the background check's answer handed to the page late, during a slowed write | Yes, on the controls | Refresh and the form's fields and buttons enabled during the write. The late answer itself changed nothing there either, and cannot: the page sends one call at a time, so a check's answer always arrives before a write that started after it is even sent, and the check already skipped while a write was pending |
| G3 29 | A held Save in an alert's panel, then another team chosen and Save clicked again (forced) | Yes | The team field stayed enabled during the save; "Loading your alerts…" over "Saving…" |
| G3 30 | A second claim's Move up clicked 500 ms into a write (forced) | No, and cannot | Write buttons were already disabled during a write, so the click sent nothing there too |
| G3 7 | The redirect after a save (expectation changed) | Yes | "Loading your alerts…" over the loading panel instead of "Saving…" |

### Evidence for `a6f9214` and `17f7d25` (superseded in this branch by the section below)

| Layer | Report | Result |
| --- | --- | --- |
| All package tests | `npm test` in `apps/tallyhorn`, in the tree and from the package alone (a `git archive` of `apps/tallyhorn` only, with no runtime beside it) | 111/111 (business 55, clock-rule 46, dataset 10) on Node v22.23.5: in the tree, from the package alone at the code commit `a6f9214`, and in a scratch copy of the merge with `main` `2fab224d` |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in a `git archive` of the evidence commit `17f7d25` | every committed file byte-identical |
| Importers | `dev/import-balldontlie.cjs` and `dev/import-real-names.cjs` from the local raw balldontlie dump of 2026-12-12, in the same copy (no API key: the importers read only the dump) | `data/real/` and `dev/dataset/real-player-names.json` byte-identical. `dev/import-venues.cjs` reads Wikidata over the network and was not run |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 52 checks, 0 not passed (the `business` and `event-example` stages passed), on Node v22.23.5, package SHA-256 `938b31ba…` |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 91 checks; the report holds the trace of its 85 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), and three runs beside a browser test in [dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json) | passed, 103 checks, one load request of 1,802,565 bytes under the 2,097,152-byte line limit; beside the browser test from a fresh archive: 3 of 3 passed (table below) |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | regenerated byte-identical |
| Realism and consistency | `node apps/tallyhorn/tests/realism.cjs` | no problems on either account (3,146 games, 390 players each) |
| Pictures | `node apps/tallyhorn/dev/check-pictures.cjs` | ok: 30 club pictures, 769,563 bytes, each with its Commons page, author and an allowed licence |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 220 checks over 167 steps in 29 sequences, in installed Google Chrome 159.0.8154.112 (Playwright 1.65.1) on Node v22.23.5, on the code commit `a6f9214` (`code_sha256` `3bb47449…`, tree clean outside `evidence/`); no unexpected console entry; 81 failures provoked by steps, 77 of them planted; 228 page states scanned, no hit; 11 requests cancelled by the test's own navigations, counted apart |
| Web page, from a fresh archive | the same test from a `git archive` of the evidence commit `17f7d25` (no `.git`, so its report has no commit and no clean-tree flag) | passed, 220 checks over 167 steps in 29 sequences, the same `code_sha256` `3bb47449…`, no unexpected console entry, 228 page states scanned, no hit |
| Load check | [evidence/load-check.json](../../apps/tallyhorn/evidence/load-check.json) | passed: 3 runs of 120 s with 2 MCP clients reading back to back (2 idle on Scores, 1 moving to another page every 4 s); 140 page answers, 14 busy answers (10 lock 403 (discovered tool), 4 lock 400 (Core, -32001)), all asked again with success; 0 other refusals; 0 reached the screen; 771 MCP reads answered, 18 found the lock busy |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md) | Desktop 0.79 over 13 pairs, phone 0.57 over 3 pairs, both pass; the 16 routes measured again on `298b505` gave every fact unchanged, and this set changes only what the page does while a write is pending or a page is loading (and the Picture credits page's loading words), which no measured page at rest shows |
| `main` | `git ls-remote` of upstream `main`: `2fab224d`, unchanged; `git merge-tree --write-tree` of the evidence commit `17f7d25` with it | clean (merge tree `831da97`); `main` changes nothing under `apps/tallyhorn/`, `runtime/` or `package.json` since the merge base. In a scratch copy of the merged tree the verifier passed with 52 checks and the same package hash, and `npm test` gave 111/111 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` from the worktree at the evidence commit | `tallyhorn: PASS`; its selection is Tallyhorn only, and its report is the verifier's (52 checks, the same package hash) |

**The dataset demo beside a browser test** ([dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json)), three runs on the final package while the browser test from a fresh archive ran beside them:

| Run | Load average at the end | Slowest handler median (limit 120 ms) | Slowest MCP median (limit 1,000 ms) | Passes | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | 8.79 / 7.91 / 7.28 | 32.3 ms (`tallyhorn.players.search`) | 404.2 ms (`tallyhorn.games.list`) | 1 | passed, 103 checks |
| 2 | 7.01 / 7.41 / 7.15 | 34.3 ms (`tallyhorn.players.search`) | 384.8 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |
| 3 | 8.36 / 7.64 / 7.26 | 34.9 ms (`tallyhorn.fantasy.league.get`) | 402.0 ms (`tallyhorn.fantasy.league.get`) | 1 | passed, 103 checks |

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), a run with no browser test beside it): `validateSeed` on the full dataset took a median of 41.4 ms over five runs (at most 55.4 ms; the limit asked for is 250 ms). Each read's handler in process: medians 17.7 to 31.7 ms (slowest `tallyhorn.fantasy.league.get`, limit 120 ms). Each read over MCP: medians 370.1 to 404.4 ms on one pass (slowest `tallyhorn.fantasy.league.get`, limit 1,000 ms). All 228 Agent calls: median 375.2 ms, 95th percentile 407.5 ms, at most 456.8 ms (load average 5.12 / 5.50 / 6.37, 18 CPUs).

**Package identity.** Code commits `34a3e6e8a7152b5078eb2f2a688312c5b311bada`, `d6ebd027746a23c1a65ff0534191a1b8508be1f6` and `a6f92141ba49081cdde61e4b14378afd21b07b69`; code hash at `a6f9214` `3bb47449ab0e688cf8418c08e44dbbcdb516c5a12307260d3a59b93ef2c0ccb8`. Evidence commit `17f7d254f9622e39ebcbb2ffe3af9e65ed4288fe`; the package at that commit: SHA-256 `938b31ba9d5b21cabbcb1ebccd5d0213214b3fd2f14a51debc03ac8aba1ec493`, git tree `4d3d4e4cd0160cf2256ff694a35368fdb1663a8e`, 28,724,462 bytes in 322 files, of which 17,146,546 bytes in 188 files are `evidence/` (the layout comparison included). Superseded in this branch: `a4b70a7`'s evidence `a96783e` and `8334c31` (package `a6fb789c…`: 214 checks over 161 steps in 29 sequences, 111/111 tests) and the docs commits `719c18e` and `616ca0c`, with the packages before them as in the sections above.

**Commits.** `34a3e6e`, `d6ebd02` and `a6f9214` change only `apps/tallyhorn/` outside `evidence/` (the page, the browser test and the two READMEs), `17f7d25` only `apps/tallyhorn/evidence/` (the runs on `a6f9214`), and this docs-only commit only `docs/validation/`.

**Not run in this set:** the Node 18 runs, the independent base validator and the repository reference suite (`base-runtime.json` and `reference-suite.node22.json` still describe `9925354`), and `dev/import-venues.cjs` (network). The runtime is unchanged.

## After the audits of 2026-12-18: a page load overtaken by a newer one

Two more faults of the same kind, found by an independent audit after the section above: a page load that a newer one had taken over could still draw its page, and going back to a page while another page loaded could leave the other page's loading panel under the first page's tabs. Two code commits fix them: `626078f` and `c067acd` (on top of `acffab3`, each audited before the next step), then `83f1bac` (the evidence, `apps/tallyhorn/evidence/` only) and this docs-only commit. The evidence commit `17f7d25` and the docs commit `acffab3` are superseded in this branch. The tools, data and seeds are unchanged.

| Fault | Before | After | Browser step, and the code it fails on |
| --- | --- | --- | --- |
| An overtaken page load painted its page | After its own reads returned, a page load checked whether a newer load had taken over only when it had reused the last state version. A game page whose read was slow, overtaken by a click on Standings, was drawn at `#/standings` (its box score and tab title, "Miami Heat at Cleveland Cavaliers…"), and so was My Team overtaken by Scores, until the newer page was drawn | The load stops before it draws anything (content, Not found, tab title or render mark) as soon as a newer one has taken over | G3 step 31: the older page's main read held 4 s, another page followed 300 ms after it is sent, the address, heading, tab title and loading panel sampled every 20 ms. On `acffab3` the game's tab title showed at `#/standings` in 91 of 449 samples, and My Team's at `#/scores` in 31 of 447; now none of 517 and 469 |
| Going back while another page loads | Back to the page still drawn (its link, or browser Back) before the other page was drawn kept the other page's loading panel ("Loading the standings…", "Loading your team…") under the first page's tabs, with "Checking for changes…", for about 4.8 s | The page keeps its content during a load only when it shows the content of the address it drew last; otherwise it draws its own loading panel under its own tabs ("Loading scores…"). The same test decides the status words, the Not-found rule for a page already standing and when a failure replaces the page | G3 step 31 at 390 px (My Team, then back to Scores) checks the loading panel too. On `626078f` My Team's panel stayed under Scores in 241 of 495 samples, and Standings' in 242 of 437; now none |
| A stale write's refusal while a newer page loads (refined) | Since `d6ebd02` a write overtaken by a newer page load released the page at once, so the header's Refresh came back on while the refusal waited for that page | The write ends only when the newer load says its words: until then the page stays busy with every write control and the header's Refresh off | G3 step 27, extended: the newer page's read slowed 2 s, a forced Refresh click in that window. On `d6ebd02` Refresh was enabled in 345 of 529 samples; now none (this part came with `a6f9214`) |

A dialog or panel that opens after a read, once the page has been left, has no path in Tallyhorn: the confirmation dialogs open at once on the click and close (sending nothing) when the address changes; the alert's edit panel and the trade form are addresses of their own, drawn by the page load; and the parts drawn after a page are placed only while that load is current and their place is still on the page.

### Evidence for `c067acd` and `83f1bac`

| Layer | Report | Result |
| --- | --- | --- |
| All package tests | `npm test` in `apps/tallyhorn`, in the tree and from the package alone (a `git archive` of `apps/tallyhorn` only, with no runtime beside it) | 111/111 (business 55, clock-rule 46, dataset 10) on Node v22.23.5: in the tree, from the package alone at the code commit `c067acd`, and in a scratch copy of the merge with `main` `2fab224d` |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/build-contracts.cjs` again, in a `git archive` of the evidence commit `83f1bac` | every committed file byte-identical |
| Importers | `dev/import-balldontlie.cjs` and `dev/import-real-names.cjs` from the local raw balldontlie dump of 2026-12-12, in the same copy (no API key: the importers read only the dump) | `data/real/` and `dev/dataset/real-player-names.json` byte-identical. `dev/import-venues.cjs` reads Wikidata over the network and was not run |
| Public App verifier | [public-runtime.node22.json](tallyhorn/public-runtime.node22.json) | passed, 52 checks, 0 not passed (the `business` and `event-example` stages passed), on Node v22.23.5, package SHA-256 `100ef8b4…` |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](tallyhorn/mcp-walkthrough.node22.json) | passed, 91 checks; the report holds the trace of its 85 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), and three runs beside a browser test in [dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json) | passed, 103 checks, one load request of 1,802,565 bytes under the 2,097,152-byte line limit; beside the browser test from a fresh archive: 3 of 3 passed (table below) |
| Dataset coverage | [coverage.json](tallyhorn/coverage.json) | regenerated byte-identical |
| Realism and consistency | `node apps/tallyhorn/tests/realism.cjs` | no problems on either account (3,146 games, 390 players each) |
| Pictures | `node apps/tallyhorn/dev/check-pictures.cjs` | ok: 30 club pictures, 769,563 bytes, each with its Commons page, author and an allowed licence |
| Web page in a browser | [evidence/README.md](../../apps/tallyhorn/evidence/README.md), [evidence/report.json](../../apps/tallyhorn/evidence/report.json) | passed, 221 checks over 168 steps in 29 sequences, in installed Google Chrome 159.0.8154.112 (Playwright 1.65.1) on Node v22.23.5, on the code commit `c067acd` (`code_sha256` `20bd4935…`, tree clean outside `evidence/`); no unexpected console entry; 81 failures provoked by steps, 77 of them planted, and one load refusal the page sent again and recovered from; 229 page states scanned, no hit; 7 requests cancelled by the test's own navigations, counted apart |
| Web page, from a fresh archive | the same test from a `git archive` of the evidence commit `83f1bac` (no `.git`, so its report has no commit and no clean-tree flag) | passed, 221 checks over 168 steps in 29 sequences, the same `code_sha256` `20bd4935…`, no unexpected console entry, 229 page states scanned, no hit |
| Load check | [evidence/load-check.json](../../apps/tallyhorn/evidence/load-check.json) | passed: 3 runs of 120 s with 2 MCP clients reading back to back (2 idle on Scores, 1 moving to another page every 4 s); 143 page answers, 14 busy answers (13 lock 403 (discovered tool), 1 lock 400 (Core, -32001)), all asked again with success; 0 other refusals; 0 reached the screen; 831 MCP reads answered, 10 found the lock busy |
| Layout against ESPN | [layout README](../../apps/tallyhorn/evidence/layout/README.md) | Desktop 0.79 over 13 pairs, phone 0.57 over 3 pairs, both pass; the 16 routes measured again on `298b505` gave every fact unchanged, and this set changes only what the page does while a page is loading, which no measured page at rest shows |
| `main` | `git ls-remote` of upstream `main`: `2fab224d`, unchanged; `git merge-tree --write-tree` of the evidence commit `83f1bac` with it | clean (merge tree `8217925`); `main` changes nothing under `apps/tallyhorn/`, `runtime/` or `package.json` since the merge base. In a scratch copy of the merged tree the verifier passed with 52 checks and the same package hash, and `npm test` gave 111/111 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` from the worktree at the evidence commit | `tallyhorn: PASS`; its selection is Tallyhorn only, and its report is the verifier's (52 checks, the same package hash) |

**The dataset demo beside a browser test** ([dataset-demo-under-load.node22.json](tallyhorn/dataset-demo-under-load.node22.json)), three runs on the final package while the browser test from a fresh archive ran beside them:

| Run | Load average at the end | Slowest handler median (limit 120 ms) | Slowest MCP median (limit 1,000 ms) | Passes | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | 4.30 / 4.01 / 3.17 | 32.6 ms (`tallyhorn.fantasy.league.get`) | 392.8 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |
| 2 | 3.63 / 3.84 / 3.19 | 30.4 ms (`tallyhorn.fantasy.league.get`) | 375.7 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |
| 3 | 5.20 / 4.35 / 3.46 | 32.2 ms (`tallyhorn.players.search`) | 398.8 ms (`tallyhorn.players.search`) | 1 | passed, 103 checks |

**Timings** ([dataset-demo.node22.json](tallyhorn/dataset-demo.node22.json), a run with no browser test beside it): `validateSeed` on the full dataset took a median of 43.4 ms over five runs (at most 58.2 ms; the limit asked for is 250 ms). Each read's handler in process: medians 16.6 to 29.5 ms (slowest `tallyhorn.fantasy.league.get`, limit 120 ms). Each read over MCP: medians 345.0 to 374.1 ms on one pass (slowest `tallyhorn.players.search`, limit 1,000 ms). All 228 Agent calls: median 353.0 ms, 95th percentile 375.6 ms, at most 425.4 ms (load average 4.75 / 4.72 / 4.42, 18 CPUs).

**Package identity.** Code commits `626078f2899701f2a9ece70f714db49edaf468ee` and `c067acd6c8ea3698467ab3e02e241989dcc5667c` (after `34a3e6e`, `d6ebd02` and `a6f9214`); code hash at `c067acd` `20bd4935a6640240f40992dc18ffb131da06e208507329f3f776e7eb503052ee`. Evidence commit `83f1bacd8b9a3dc267cce1fffaa4f67341816256`; the package at that commit: SHA-256 `100ef8b45b6139cbf75f55d38a54aa2073387e95599d5086497a527a03c7ef0a`, git tree `8a9084ddf4bd8b44fa5921f825884e27bd6e67e8`, 28,850,698 bytes in 323 files, of which 17,266,491 bytes in 189 files are `evidence/` (the layout comparison included). Superseded in this branch: `a6f9214`'s evidence `17f7d25` (package `938b31ba…`: 220 checks over 167 steps in 29 sequences, 111/111 tests) and the docs commit `acffab3`, with the packages before them as in the sections above.

**Commits.** `626078f` and `c067acd` change only `apps/tallyhorn/` outside `evidence/` (the page, the browser test and the GUI README), `83f1bac` only `apps/tallyhorn/evidence/` (the runs on `c067acd`), and this docs-only commit only `docs/validation/`.

**Not run in this set:** the Node 18 runs, the independent base validator and the repository reference suite (`base-runtime.json` and `reference-suite.node22.json` still describe `9925354`), and `dev/import-venues.cjs` (network). The runtime is unchanged.
