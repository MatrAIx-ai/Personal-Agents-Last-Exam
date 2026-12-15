# Turnrow 1.0.0: implementation and verification

Owner: @byshail. App `turnrow` 1.0.0 under `apps/turnrow/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.

- **Plan:** it implements the plan in [PR #254](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254), `proposals/environment/turnrow.md` at `13b35ce679b6cf464438f7a377d9b7ee6826a720`.
- **Approval:** the assigned reviewer, Chenngzz, reviewed that plan on 2026-11-30 at 21:28:32Z ("Ready for scope approval") and approved it for implementation at 21:28:45Z ([`/approve-plan` for that commit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254#issuecomment-7292464387)). The review answers the proposal's three questions and accepts its reference alternative ([below](#approval-review-answers-and-the-web-page)). The proposal file is unchanged since that commit (blob `8e89122c761d8d2e7a22a6c05da2047e75cf90f6`).
- **Current package (2026-12-15):** `65955d3`, package hash `2326856144b957381aed70e36d6ce6f2c845b92371adb4c2129f32c1487a6227`: real venues and events, real seating charts and photographs (`48dd9cd`, 2026-12-14), and the page under a busy Host (`65955d3`) ([Revision of 2026-12-14 and 2026-12-15](#revision-of-2026-12-14-and-2026-12-15-real-data-and-a-busy-host)). The sections after that one describe the first submission and the revision of 2026-12-06 and are kept as a historical record: their figures (fully synthetic data with invented venues and names, Pacific time, dollars, 1,924 records, 48 tests, the canvas map, 5 layout pairs) do not describe the current package.
- **Commits:** the first submission's package was at commit `851a60d`; the revision of 2026-12-06 ([below](#revision-of-2026-12-06-historical)) is at `7ef129f` (package hash `4eb5129a5a20521804bd650bef603212faac975c86ecb3bb46fe81b4652d1aa8`). The first submission was built in five commits:
  - `36af645`: the package, frozen contracts and all seven workflows;
  - `8ee5da8`: the 2025–2026 evaluation dataset;
  - `0a07cdf`: the business web page;
  - `7dfb1b2`: authored names, varied system times and spread listings in the dataset;
  - `851a60d`: the event page laid out as in the StubHub captures (map with prices, "How many tickets?", order summary and price breakdown).

  This report was added in the next commit, which changed only `docs/validation/`. The revision of 2026-12-06 is the merge of `main` at `4d815e7` (`9182f48`, for the Web Host's picture routes) and seven package commits: `bb93010` (pictures, event top row, filters, order cards, record links, credits page), `4b56f9d`, `5e1caab` and `42d708d` (the browser test only) `201abc5` (pictures with a visible problem replaced after a look at their own size, and the README wording that went with it), `701e779` (pictures that name real stadiums or repeat a subject replaced, the wording about people, and the licence links) and `f44310f` (the layout comparison with StubHub under `apps/turnrow/evidence/layout/`, no change to the page, tools or data). This report is updated in the commit after them, which changes only `docs/validation/`. **History was rewritten before any push:** the layout commit was first `038f88d` and the report commit after it `4196edd`; both were replaced (the commit before them, `701e779`, is unchanged) because the picture of `explore-home` in `038f88d` showed the contributor's location chip, "Recently viewed" row and favourite team unblurred. The ids `038f88d` and `4196edd` no longer exist on this branch; `f44310f` is the layout commit that replaced `038f88d`, and the package hash, tree, file count and byte count in this report are those of `f44310f`. The `event-price-breakdown` layout pair was added later in `e46e79d`, and its README corrected in `7ef129f` (evidence only); the package hash, tree, file count and byte count above are of `7ef129f`.

This document records implementation evidence; it claims no acceptance.

First submission (historical): checked on 2026-12-01 (UTC) on macOS 27.2.1 (Darwin arm64) with Node v22.23.2 and v18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium. Versions, the package hash and every count below are in [turnrow/index.json](turnrow/index.json), next to the raw reports.

**Automated outcome on the current package: passed** ([below](#runs-on-the-committed-package-65955d3-tree-clean-node-v22235-2026-12-15)). Independent reproduction, official CI on the implementation commit and human review are still to come.

## Evidence

*Historical: this table records the first submission and the revision of 2026-12-06. The current package's runs are in [Revision of 2026-12-14 and 2026-12-15](#revision-of-2026-12-14-and-2026-12-15-real-data-and-a-busy-host).*

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 48 passed, on both Node versions | A copy of `apps/turnrow/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's handling: every input and result is checked against `tools.json`, the seed is re-validated after each call, and a read that changes data fails. They cover T01–T15 with their controls, the clock rule for every write and event, the time zone, and the dataset: counts and checksum, consistency, the 28 realism rules (each also fired on a bad copy), and early clocks |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every file byte-identical: fixtures, Owen's task data, schemas, `tools.json`, the contribution files and the evaluation seed |
| Public App verifier | 49 checks passed, on both ([node22](turnrow/public-runtime.node22.json), [node18](turnrow/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools, the published input and output of the 15 read tools, the Agent denied the Infra operations, history loading and rejection, a declared event with retry and conflict, reset, a separate run and a restarted process |
| CI job, reproduced | `turnrow: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> 7a05aa9…`, the command of the `public-runtime` job; it selected `turnrow` only (`full: false`) |
| Real-MCP walkthrough | 83 checks passed, 83 calls traced, on both ([node22](turnrow/mcp-walkthrough.node22.json), [node18](turnrow/mcp-walkthrough.node18.json)) | The three example requests over MCP, each from its smoke fixture at its own clock; Owen's separate run; a clock walk; T15's Core contracts (the Agent denied every Infra operation, replays, `idempotency_conflict`, `stale_version`, one activity row per committed write or event); and the clock rule over MCP. Every call is joined to run, account, connection and request or event ID |
| Evaluation dataset over real MCP | 16 checks passed, on both ([node22](turnrow/dataset-demo.node22.json), [node18](turnrow/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json` (1,924 records) in one `env.load_seed` request of 1,159,472 bytes, under the 2,097,152-byte MCP line limit of `runtime/core/mcp.cjs` (line 90). It queries the seed at 2025-06-15, at the dataset clock and at 2026-12-31; recomputes example 2 on the dataset; shows the clock rule over MCP; and loads a slice from 2026-01-01 (1,349 records) in its own run |
| Web page in a browser | First submission (package `851a60d`): 120 checks over 86 steps in 13 sequences, on both; revision of 2026-12-06 (package `7ef129f`): 148 checks over 95 steps in 14 sequences, Node 22 only, see [below](#revision-of-2026-12-06-historical) ([evidence index](turnrow/evidence/README.md), [report](turnrow/evidence/report.json)) | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in Chromium 141 (Playwright 1.56.1), with the browser in Asia/Kolkata. It covers W1–W7 with examples 1–3, Owen's separate run, a stale page, a lost response, not-found and empty states, a read-only policy, a launcher restart and a phone-size pass. A separate Agent MCP client on the same run confirms every step, as proposal line 141 requires (98 MCP calls); events and time passing go through a separate Infra MCP client. Every page state (86) is scanned: no UTC or raw time, no time without PST or PDT, and none of 1,931 record IDs, seat codes or section codes |
| Dataset coverage | 610 distinct dates in 24 of 24 months ([coverage.json](turnrow/coverage.json)) | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Repository suite | 22/22 stages passed, on both ([node22](turnrow/reference-suite.node22.json), [node18](turnrow/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 49 checks ([report](turnrow/base-runtime.json)) | An unmodified export of `main` at `7a05aa958c824143ab9eee1aa21c2dfacd8be31a`, the base of PR #254 and the runtime revision the plan pins, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`; it selected `turnrow` only |
| Local merge with current `main` | Passed, on Node 22 | `main` at `b4c340d` merged locally, without conflicts, into the package. Results: business tests 48/48, the walkthrough's 83 checks, the dataset demo's 16 checks, and the public verifier's 49 checks with the same package hash. The CI job command selected `turnrow` only and passed. The repository suite passed 22/22 |
| Package identity | `8c786aabba3c8392e94b714a6ae08e0e2009b064951564b0cf0c220426fe3215` for the first submission (`851a60d`); `4eb5129a5a20521804bd650bef603212faac975c86ecb3bb46fe81b4652d1aa8` for the revision (`7ef129f`; `b449a3e0c4651f4fcece120f88825c947db0ceed88d10c76d689ac9c69894cc5` at `f44310f` and `8fa229eb7a4a4324a4728d62a515c6991ff7cfa33da9a223d3be8840ef0cf1e3` at `201abc5`, both superseded), see [below](#revision-of-2026-12-06-historical). The reports listed in this table, and the screenshots and `report.json` under `turnrow/evidence/`, are those of the first submission | The same package hash in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the browser report; git tree `963a91590c8297d14c20e5bcbaa431d95ef2f2a9` |
| Human review | Pending | Realism of the shows, market, sales, purchases and household history, including the generated dataset; that venues, teams, performers and people are fictional |

## Revision of 2026-12-14 and 2026-12-15: real data and a busy Host

The implementation review of 2026-12-09 (Chenngzz, on `f5a16a8`, package `7ef129f`; [comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254#issuecomment-7550437505)) asked, under the project's new rules, for a real seating chart instead of the canvas map, for no wording that calls the content invented, and for mostly real data. The contributor's plan for the data (2026-12-09) was answered on 2026-12-12 ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254#issuecomment-7646987449)) and on 2026-12-14 ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/254#issuecomment-7690943520)). The 12-14 answer accepted the move to European venues and the Volksoper's schedule from Wayback captures. This revision is two package commits:

- `48dd9cd` (2026-12-14): the real data; package hash `57fadc86c0ce17a9e275720b442c6742b1a7c5390a93922b4b610e63a107e483`, git tree `5ffcb777f65a8c00a925c23b4052835135e7f406`, 187 files, 10,515,599 bytes. Its runs are historical ([below](#runs-on-the-committed-package-65955d3-tree-clean-node-v22235-2026-12-15)).
- `65955d3` (2026-12-15): the page under a busy Host ([below](#the-page-under-a-busy-host-2026-12-15)), the import scripts' required folders (`TURNROW_RAW` and `PICTURE_CACHE`, no default), the README's account of Ines's own records (338 → 333 → 335), and the layout README's account of the blank map pane, with no new capture. Package hash `2326856144b957381aed70e36d6ce6f2c845b92371adb4c2129f32c1487a6227`, git tree `3191f2ad2dc23116a6aead59692a8e3d4fb53a18`, 187 files, 10,535,741 bytes. The data, the pictures and the tools are those of `48dd9cd`.

This report is updated in the commit after `65955d3`, which changes only `docs/validation/`.

### Must fix (review of 2026-12-09)

| Point | What was done | Where |
| --- | --- | --- |
| 1. Replace the canvas section map with a real seating chart per venue, stored locally with source and licence | The event page shows the venue's own chart from Wikimedia Commons, whole (`gui/public/img/chart/<venue>.jpg`), with a caption that links to its credit; under it, the sections with tickets for the chosen quantity are buttons grouped by the chart's levels, each with its cheapest all-in price, so choosing a section still filters the listings. `sectionMap` and every `<canvas>` are gone; `dev/check-pictures.cjs` fails if the page draws on a canvas. The three charts: the Olympiastadion's (a photograph of the plan displayed at the stadium, CC BY-SA 3.0, used under freedom of panorama, § 59 UrhG, as the credits page says), the Waldbühne's (OpenStreetMap, CC BY-SA 2.0) and the Volksoper's (released by the house, CC BY-SA 3.0). To have a free chart for every venue, the venues moved to Berlin and Vienna (below). | `apps/turnrow/gui/src/app.js` (`seatingPlan`), `gui/public/img/credits.json`, README "Web page" and "Pictures" |
| 2. Remove the "invented" and "standing in for" wording; keep source, author and licence on the credits page | The footer is only the "Picture credits" link; alt text is the reviewed description of what the picture shows, then the record ("Hertha BSC playing Borussia Dortmund at the Olympiastadion · Hertha BSC v SV Darmstadt 98"); the credits page lists every picture's Commons page, author and licence, and names the data sources. No page, alt text or picture credit calls the content invented or a stand-in (the package README uses the word only to say that no page does, and that no show change of a real event is invented). | `gui/src/app.js` (`altOf`, `showCredits`) |
| 3. Make most of the data real; keep only the user's own records synthetic, with the reason; report the real share by kind and month | 703 real events in `apps/turnrow/data/real/events.json`, facts only, each with its source URL: in 2025–2026, 33 Hertha BSC home games (the DFL's pages), 20 other Olympiastadion events and 31 Waldbühne concerts (the venues' pages as the Internet Archive saved them) and 582 Volksoper performances (the house's schedule pages, likewise); 37 more already announced for 2027. The three venues (Wikidata) and the 79 sections read off their charts are real. Market listings, sellers, fee amounts and Ines's own records stay synthetic, each kind with its reason. **Real share** (`dev/coverage-report.cjs`): 748 of 1,264 records (59.2%); 666 of 1,182 dated records (56.3%), 17 of 24 months mostly real; public kinds only 748 of 929 (80.5%); the old top-level figure 669 of 1,185 (56.5%). | README "Real data"; [coverage.json](turnrow/coverage.json) |

### Should fix (review of 2026-12-09)

| Point | Status |
| --- | --- |
| 1. Page title "Turnrow" | Done: `gui/index.html` |
| 2. No "Market seller 4170" | Done: sellers and buyers are an ordinary first name and an initial ("Anna L."); `tests/realism.cjs` fails on any other label and on "Market seller" anywhere |
| 3. Say which part of the Sell form is missing | Done: the form names the part ("Tick at least one seat to list.", "Enter a floor for “Match the lowest”…", "“Sell in pairs only” needs an even number of seats…"), and a refusal from the tool names its field |
| 4. Mention the price cap in the empty result | Done: "No tickets for 2 tickets up to €40.00 each" with "Raise the price limit, or try another quantity or section, or set a price alert." |
| 5. Accessible names on listing rows | Done: each listing row is a button named by its section, row, seats, quantity and all-in price; the order cards' buttons (Edit, Delist, Transfer, Cancel sale, Report a problem, Refund, Withdraw, Edit and Delete alert) name their record |
| 6. Move `docs/validation/turnrow/` to `apps/turnrow/evidence/` | Not done (not blocking); the layout evidence is in `apps/turnrow/evidence/layout/` |
| 7. Capture the StubHub event page again with its map drawn, and measure `event-page` again | Not done, by decision: no new capture was made; the contributor went ahead with the saved pages. The saved event page's map pane is blank because StubHub paints its map with script (MapLibre) into one `<canvas>`, and the saved MHTML keeps that element but no `<script>` element and none of the painted pixels, so nothing draws the map when the file is opened. `event-page` stays measured against the saved page (0.59) and labelled qualitative; `event-price-breakdown` stays N/A. The layout README says this under "The blank map pane, and why there is no new capture" |

### The data answers of 2026-12-12 and 2026-12-14

- **Sources (12-12, point 1).** Real venues and events, by month across 2025-01 to 2026-12: as above. MusicBrainz was not needed. Listings, prices and sellers stay synthetic and in proportion: 181 market listings in the window (a few per upcoming show) against 666 events, so the real records stay the main body.
- **Seat maps (12-12, point 2).** A real chart per venue; no venue in the United States has a freely licensed, readable chart on Commons, so the venues are now the Olympiastadion Berlin, the Waldbühne Berlin and the Volksoper Wien, each with its own Commons chart.
- **Sellers (12-12, point 3).** Ordinary names, no numbers.
- **Real share and reasons (12-12).** By record kind and by month in the coverage report and the README, with a reason on every synthetic kind; months that stay mostly synthetic are explained (the Volksoper's summer closure and Ines's season-seat issue in July and August; the market for the shows ahead of the clock in October to December 2026).
- **European venues (12-14).** Kept, in StubHub's page style, with prices in euros: € on every page and "EUR" stated at checkout and in the price breakdown. The README's "Changes against the proposal" table describes the change of venues, currency and time zone, the renamed IDs (from the real title and the date), the examples' moves to real shows, the removed synthetic show changes and the announced 2027 events.
- **Volksoper from Wayback captures (12-14).** Facts only (date, time, work, house); each record that uses a capture carries the capture URL and its timestamp, `data/real/captures.json` lists all 35 captures the import read, and `data/evaluation/dataset.json` names them in each source's collection method.
- **Real share by kind and month (12-14).** As above; the env-real-data skill's `check_real_data.py` was not run, because it needs `evidence/data/real-data.json` and per-record labels, which this package (like Kinodex) does not ship; the coverage report gives the same tables.

### The page under a busy Host (2026-12-15)

- **The cause.** When an MCP client holds Core's file lock (an assistant reading back to back), Core gives up waiting after 2.5 s (`runtime/core/mcp.cjs`, lines 19–21) and the Web Host answers the page for it: 403 "Business operation not permitted" on `/api/call` when its own `tools/list` failed (`runtime/web/server.cjs`, line 101), 400 "Tool discovery failed" on `/api/tools` (line 93), Core's lock answer as a 400 (`{"code":-32001,"message":"App is locked; retry later. No write was committed."}`), or 400 "MCP request timed out". None of them ran the tool. Before `65955d3` the page showed those words on its status line. `runtime/` is unchanged.
- **What the page does** (`apps/turnrow/gui/src/app.js`: `hostBusy`, `patiently`, `busyView` and `write`):
  - a read, and the tool list on `/api/tools`, that meets one of these answers is asked again after about 0.4, 0.9, 1.8 and 3.5 s, each up to a quarter longer at random (6.6 to 8.3 s in all). A 403 is asked again only when it is "Business operation not permitted" for a tool the page discovered; 403 "Invalid request token" never is;
  - a write is sent once, as before. A busy answer keeps its request ID (a timed-out write may have been applied); the page says "Turnrow is busy right now and did not answer in time. Try again: the same request is resent, so it cannot be applied twice.", and trying again resends the same request;
  - when the retries run out, a calm page takes the view's place: "Turnrow is busy right now", "Turnrow is answering other requests and could not load this page in time. Nothing was changed.", and **Try again**. The Host's and Core's words never reach the screen.
- **No background check.** Turnrow's page never re-reads by itself: it has no timer, a write from a stale page is refused as `stale_version`, and step S1 of the browser test checks that the open page does not change by itself. The rule "a background-freshness warning only after two consecutive failed checks" has nothing to apply to, so there is no such warning and no "one failed background check" step.
- **Browser steps** (sequence `b1` in the [evidence index](turnrow/evidence/README.md#b1-a-busy-host-reads-asked-again-the-busy-page-and-a-write-sent-once)). Each answer is planted in the Host's own words and shape:
  1. four 403s on `turnrow.account.get`, then an answer: My tickets shows after 9.3 s, with no error, busy page or Host text;
  2. one 400 "Tool discovery failed" on `/api/tools`: Sales shows;
  3. 403, 400 "MCP request timed out", 403, 400 "MCP request timed out" (tool list), then Core's lock 400: the busy page with Try again, no error and no Host or Core text;
  4. Try again shows Purchases;
  5. Core's lock 400 on `turnrow.alerts.create`: one request is sent, the dialog says Turnrow is busy, nothing is saved;
  6. "Save alert" again resends the same request ID, and one alert is saved.
- **Refusal classifier.** The browser test accepts a refused call only when a step planted it, the read-only step provoked it (its direct write to the Host), or it was a busy answer (a lock or timeout 400, the tool-list 400, or the 403 for a discovered tool) that the page sent again and got answered. Any other refused call fails the run, and the browser's console line for each accepted one is marked expected. In the run below: 11 planted, 1 provoked, 0 busy answers asked again with success, 0 other.
- **Load check** ([load-check.cjs](turnrow/evidence/load-check.cjs), [load-check.json](turnrow/evidence/load-check.json)). The Host with the evaluation dataset at its clock; the page in Google Chrome 159.0.8154.59 at 1360×900; 2 MCP clients on the same run reading back to back (the account, a word search, an event's listings, the wallet); 120 s per run, then 12 s for a retry to finish. With no background check, an idle page sends nothing, so the navigating run is the one that tests the page.

  | Run | MCP reads (locked) | Page answers | 400 or 403 | Busy answers | Asked again with success | Reached the screen |
  | --- | ---: | ---: | ---: | ---: | ---: | ---: |
  | Idle on Explore | 969 (0 locked) | 0 | 0 | 0 | 0 | 0 |
  | Idle on Explore | 974 (0 locked) | 0 | 0 | 0 | 0 | 0 |
  | Navigating: a new view every 4 s, or as soon as a slower one finished (24 views; the slowest took 8.3 s) | 783 (0 locked) | 152 | 0 | 0 | 0 | 0 |

  **0 busy answers occurred and 0 reached the screen** (0 busy pages, 0 errors, 0 with raw text), out of 152 page answers; the MCP clients made 2,726 reads, 0 of them refused by the lock. The check passed. No busy answer occurred under this load, so the planted steps of `b1` are what shows the page handling one.

### Departures to note

- **Ines's own records are 335** (154 wallet tickets): the phase-1 count of 333 plus two box-office seats for Ronja Räubertochter on 18 December 2026, which the browser test sells in W2, as the first submission's dataset did for the 18 December show. The README's change table gives the steps: 338 in the submitted dataset, 333 once the synthetic show changes went (a refund row and four notices), then 335.
- **37 events after the window** (Hertha's January to May 2027 home games, the DFB-Pokal final, U2, the Backstreet Boys, Lollapalooza Berlin and 21 Waldbühne concerts) are in the seed so that Explore shows the coming season; 33 are announced by the dataset clock. They are counted apart and do not change the window's share. The stadium's 2027 concerts were read from its live page on 2026-12-14 (no archived capture holds them yet); their start times are typical, marked so.
- **`turnrow.shows.search`** gained an optional `offset` and a `next_offset` in its result (additive), so the page reads every show; a business test pages through all of them.
- **Pictures.** 77 Commons files (58 event pictures for 136 show titles, 3 venues, 13 views, 3 charts), each chosen by looking at it; 24 candidates were refused with reasons. Like Kinodex, no file with a personality-rights restriction, no frame of a video and no studio or label publicity photograph is used.
- **Layout.** 4 pairs, average 0.72 (`event-listing-selected` 0.85, `explore-search` 0.75, `explore-home` 0.71, `event-page` 0.59, qualitative); `event-price-breakdown` is N/A, because a modal dialog does not change the page structure the skill measures; no new StubHub capture was made (should fix 7, above). Not measured again on `65955d3`: none of the measured pages changed (the busy page appears only when the Host stays busy past the retries).

### Runs on the committed package (`65955d3`, tree clean), Node v22.23.5, 2026-12-15

| Run | Result |
| --- | --- |
| `node --test tests/business.test.cjs` (in `apps/turnrow`) | 49/49, with the seed-size test: every shipped seed, as compact JSON, under 1,950,000 bytes (the evaluation seed is 1,154,712) |
| `node tests/consistency.cjs`, `node tests/realism.cjs` | exit 0 |
| `node runtime/cli.cjs verify --app apps/turnrow --output <file>` | passed, 49 checks, package hash above ([public-runtime.revision.node22.json](turnrow/public-runtime.revision.node22.json)) |
| `node apps/turnrow/examples/mcp-walkthrough.cjs` | passed, 83 checks ([mcp-walkthrough.node22.json](turnrow/mcp-walkthrough.node22.json)) |
| `node apps/turnrow/examples/dataset-demo.cjs` | passed, 16 checks; the seed (1,226 records) loads in one `env.load_seed` request of 1,174,218 bytes, 56% of the 2,097,152-byte line limit ([dataset-demo.node22.json](turnrow/dataset-demo.node22.json)) |
| `node apps/turnrow/examples/run.cjs` | runs |
| `node dev/check-pictures.cjs` | ok, 77 pictures, 4,902,775 bytes |
| `node dev/coverage-report.cjs --json` | unchanged ([coverage.json](turnrow/coverage.json)) |
| `dev/import-real-events.cjs --offline`, `dev/collect-pictures.cjs --offline` | with `TURNROW_RAW` and `PICTURE_CACHE` set to the contributor's folders, both rebuild `data/real/` and `gui/public/img/` byte for byte (in a copy of the package); with either unset, the script stops with exit code 2 and says what to set |
| `TURNROW_BROWSER_CHANNEL=chrome TURNROW_TEST_PORT_BASE=8900 node apps/turnrow/tests/browser.cjs` | passed: 163 checks over 104 steps in 16 sequences, 145 MCP confirmations, 596 picture requests (none failed), 104 page states scanned with no hit; refused calls: 11 planted, 1 provoked, 0 busy answers asked again with success, 0 other; Google Chrome 159.0.8154.59 driven by Playwright 1.56.1 (the repository's pin), browser in Asia/Kolkata, at 1360×900, 800×900 and 390×844 ([browser-acceptance.revision.node22.json](turnrow/browser-acceptance.revision.node22.json); the 95 screenshots and the ordered sequences in the [evidence index](turnrow/evidence/README.md)). The Picture credits link works at 390, 800 and 1360 px (sequence `m2`) |
| `node docs/validation/turnrow/evidence/load-check.cjs 8900 <out> --chrome` | passed: 0 busy answers, 0 reached the screen, over 2 idle runs and 1 navigating run of 120 s with 2 MCP clients ([load-check.json](turnrow/evidence/load-check.json); above) |

*Historical:* the runs on `48dd9cd` (2026-12-14): business tests 49/49, the verifier's 49 checks, the walkthrough's 83, the dataset demo's 16, and the browser test's 156 checks over 98 steps in 15 sequences with 137 MCP confirmations, in Google Chrome 158.0.8127.108. Their reports were replaced by those above; they are in git history (commit `3860171`).

**Not rerun on this package:** Node 18; the repository suite (`npm test` at the root); the CI job command and the independent base validator; the local merge with current `main`; a browser run in Playwright's own Chromium; the layout measurement (no measured page changed). The reports for Node 18 (`*.node18.json`), `reference-suite.*.json` and `base-runtime.json` are the first submission's, kept as a historical record.

## Revision of 2026-12-06 (historical)

The review of PR #254 on commit `c13d7932` asked for real pictures and for page changes to match the GUI standard in `docs/gui-standard.md`. This revision answers its Must fix 1–4 and Should fix 2–7. Must fix 1–3, the layout comparison with StubHub, is in `apps/turnrow/evidence/layout/` ([below](#layout-comparison-with-stubhub-must-fix-13)). It leaves out Should fix 1 (moving the evidence from `docs/validation/` to `apps/turnrow/evidence/`). The business tools, the data and the evaluation dataset are unchanged; so is every file outside `apps/turnrow/gui/`, `apps/turnrow/dev/`, `apps/turnrow/contribution/`, `apps/turnrow/evidence/`, the two READMEs, `LICENSE` and `tests/browser.cjs`.

- **Pictures (Must fix 4).** `apps/turnrow/gui/public/img/` holds 58 photographs from Wikimedia Commons (CC0, public domain, CC BY or CC BY-SA), resized to 640×384 JPEG, 2,734,459 bytes in all: 27 show-title pictures (the event thumbnail on Explore, the event page, My tickets and the order cards, and the large picture at checkout), 3 venue pictures and 28 seat-view pictures (`view/<venue>-<level>-<n>.jpg`), which serve the 49 sections of the three venues: a level's sections take its pictures in turn, so a section shows the same one on every show and two sections of the larger levels can share one. Turnrow's shows, venues and sections are invented, so each picture shows a kind of subject (a drum kit, a pitch, a theatre auditorium, the stands) and its alt text says it stands in. People are shown by initials; the section map is the only drawn picture, and `poster()` is gone. `dev/collect-pictures.cjs` and `dev/check-pictures.cjs` (with `dev/pictures/`: search phrases, 208 rejected titles with reasons, and a reviewed description for each file) follow Dayline's. Screening: a keyword filter, the OpenCV 4.11 Haar-cascade face detector over every file (4 shipped files flagged; each shows no person to the eye: ledger books, a stone tunnel, a floodlight mast, a running track and pitch) and contact sheets of every file at 420 px tiles, with the files that show boards or marks looked at again at their own 640 px size, over several rounds that rejected 208 candidates (players, crowds, readable sponsor, club and maker names, real stadiums, off-topic subjects). The audit round that followed replaced 8 pictures: the ones whose Commons titles name Allianz Arena, Olympiastadion Munich, Stanford Stadium and M. A. Chidambaram Stadium, a second floodlight mast and a second running track. No picture shows a recognisable person; small distant figures may remain (the README and the credits page say so), and a few shipped titles still name real grounds. The three public-domain credits now carry a Commons licensing link. It does not guarantee that nothing is left: a small figure, lettering on an object, or a recognisable real building can remain, several sports pictures show similar grass or a track, three seat close-ups show painted seat numbers that do not match a listing's seats, and the venue pictures are real halls and grounds elsewhere in the world (Orrin Hall's is a black and white photograph of an ornate hall). The Host serves the folder from `contribution/gui.json` (`root: "gui/public"`), which needs the Host of `main` at `4d815e7`; `contribution/assets.catalog.json` documents it through `dev/build-contracts.cjs`, which still rebuilds every contribution file byte-identically.
- **Page (Should fix 2–7).** The event's thumbnail, title, time and venue are one 70 px row, and the section map starts at y=239 px at 1360×900 in the browser test (the review put it about 320 px lower than on StubHub). Explore has category, city and first and last day, kept in the address. Sales, Purchases and My listings are order cards (picture, event, status; seats, money, timing). A notice's **Open** goes to its own record (`#/sales/<sale>` and the like; an unknown record is Not found). A notice says "Showing N of M listings" when `total` exceeds the listings returned; the dataset has no show over 200 listings, so the browser test alters the response to reach that path and says so. A Picture credits page (`#/credits`) lists every photograph. The README says that `runtime/web/server.cjs` alone gives the smoke fixture and that `examples/web.cjs` loads the evaluation dataset.
- **Rerun on the final package (`7ef129f`, tree clean, only `apps/turnrow/evidence/` added since `701e779`), Node v22.23.5 only:**
  - `npm test`: 48/48 in `apps/turnrow` (the business tests), and 22/22 stages at the repository root (run this time, on `7ef129f`). The business tests also ran at `e46e79d` (48/48) before the last README-only package commit.
  - `npm run app:verify -- --app apps/turnrow`: passed, 49 checks, package hash `4eb5129a5a20521804bd650bef603212faac975c86ecb3bb46fe81b4652d1aa8`, git tree `b1f906bc6d8f3cbb73c75a460ef5e5d5f97b092c`, 163 files, 7,429,128 bytes (161 files and 7,130,686 bytes at `f44310f`; 144 files and 5,996,853 bytes at `201abc5`; 79 files and 3,067,849 bytes in the first submission). The report is [public-runtime.revision.node22.json](turnrow/public-runtime.revision.node22.json).
  - `node tests/browser.cjs`: passed, 148 checks over 95 steps in 14 sequences (the new sequence `p1` covers the top row, the pictures, the filters, the order cards, the record links, the listings notice and the credits page, with a reload, back, forward and a direct visit for each new address), 112 MCP confirmations, 418 picture requests all answering 200, 95 page states scanned with no hit. The report's package hash is the one above. Chromium 159.0.8154.6 driven by Playwright 1.65.2 (not the pinned 1.56.1), browser in Asia/Kolkata, 1360×900 and 390×844. Its report is committed as [browser-acceptance.revision.node22.json](turnrow/browser-acceptance.revision.node22.json); the 86 screenshots it wrote were not committed.
  - `node dev/check-pictures.cjs`, `dev/build-contracts.cjs` (no file changed) and `tests/consistency.cjs`: passed.
- **After the delta audit (2026-12-06, `701e779`) and the layout evidence (`f44310f`, then the `event-price-breakdown` pair in `e46e79d` and `7ef129f`):** the picture, credits and wording changes above, and the layout folder, were the only changes; `node dev/check-pictures.cjs` passes (58 files, 2,734,459 bytes) and the recorded face-detector result (the same 4 files flagged) was not rerun. The browser run, `npm test`, the verifier and the package hash above are of the final package (`7ef129f`); the earlier hashes (`b449a3e0…` at `f44310f`, `a18dcf14…` at `e46e79d`, `8fa229eb…` at `201abc5`) are superseded.
- **Not rerun:** Node 18 on every item; a browser run in installed Google Chrome (the acceptance run used Playwright's Chromium 159.0.8154.6, Playwright 1.65.2 instead of the pinned 1.56.1; the layout measurement used installed Google Chrome 158.0.8127.108 with Playwright 1.56.0); the face detector over the pictures; the walkthrough, the dataset demo, the coverage report, the independent base validator, the CI job command and the local merge with `main` (the Host of `main` at `4d815e7` is merged in, and the 49 verifier checks and the browser run pass on it). The 77 screenshots, 11 reference captures and `report.json` under `turnrow/evidence/`, and the evidence index, are those of the first submission and show the earlier page (drawn posters, label-and-value cards); they were not regenerated. The counts in the other rows of the table above are the first submission's.

### Layout comparison with StubHub (Must fix 1–3)

`apps/turnrow/evidence/layout/` holds the measurement made with the `gui-layout-compare` skill (scripts unmodified), at 1360×900 on both sides, against StubHub pages the contributor saved (seven files, five of them paired) from live sessions (MHTML, kept outside the repository): **pass, average 0.74 over 5 pairs, every pair scored**.

| Pair | Score |
| --- | ---: |
| `event-listing-selected` (checkout of one listing: order summary and total) | 0.81 |
| `event-price-breakdown` (another listing's checkout with StubHub's "Price Breakdown" dialog open, against Turnrow's "Price breakdown" dialog opened from the order summary; the skill reads the page's structure, which the dialog does not change, so the score equals the checkout pair's and does not measure the dialog, see the layout README; the four pairs with distinct facts average 0.72) | 0.81 |
| `explore-home` | 0.78 |
| `explore-search` (the search "concert", paired with Turnrow's Concerts filter) | 0.70 |
| `event-page` (flagged by the skill as more alike `event-price-breakdown`, whose facts equal `event-listing-selected`'s; the same kind of page, see the layout README) | 0.58 |

- **Checked before use:** each saved page's title and picture were looked at: the home page, the results for "concert", the event page of Olivia Rodrigo at Intuit Dome (12 Jan 2027) and its checkout (also with the price dialog open) and payment step; none is a sign-in, error, cookie, region or bot-check page. Two flaws of the saved files are stated in the layout README: the event page's map pane was empty, and parts of the search page were still loading. The contributor's browser extension (Rakuten Cash Back) had drawn an overlay on every page; it is removed before measuring and recorded.
- **Privacy:** each reference picture was blurred (every photograph, artwork, the account avatar, and every personalised area: location pickers and chips, "Recently viewed", "Your favourite team", followed or saved items) and the stored picture was viewed at full size; no personal name, e-mail, phone, address, card or billing detail was on the pages, and the repository was searched for the contributor's name and for e-mail addresses (no hit).
- **Not paired, recorded as N/A:** `checkout-payment` (no Turnrow page matches: Turnrow has no card entry); the quantity dialog and the filtered search (not collected: no capture exists); `event-price-breakdown-payment` was not opened and is unused; the seller side, the signed-in buyer pages, price alerts, notices and the changed-event pages, with the help articles of the first submission recorded as substitutes, not pages. The list is in the layout README and in the [evidence index](turnrow/evidence/README.md#layout-comparison-with-stubhub-gui-layout-compare).
- **No page was below 0.50,** so none was changed for this measurement (nor the Price breakdown dialog). The first measure of `explore-search` with the text search "concert" was 0.03 (Turnrow's search matches titles and performers and returns nothing); it is paired with the Concerts filter instead.
- **The four earlier pairs were not measured again** (their facts and pictures are those of `f44310f`); `--only event-price-breakdown` measured the new pair and the report was assembled again. **Run on the package of `701e779`;** the commit that adds the folder (`f44310f`) and the two that add the fifth pair (`e46e79d`, `7ef129f`) differ only in `apps/turnrow/evidence/`.

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/turnrow && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/turnrow --output .artifacts/turnrow.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions 7a05aa958c824143ab9eee1aa21c2dfacd8be31a
node apps/turnrow/examples/mcp-walkthrough.cjs > .artifacts/turnrow-walkthrough.json
node apps/turnrow/examples/dataset-demo.cjs > .artifacts/turnrow-dataset-demo.json
node apps/turnrow/dev/coverage-report.cjs
npm test
```

The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/turnrow/tests/browser.cjs --out .artifacts/turnrow-web`; the runs of 2026-12-14 and 2026-12-15 used the installed Google Chrome (`TURNROW_BROWSER_CHANNEL=chrome`, Web Hosts on `TURNROW_TEST_PORT_BASE=8900` to 8909). The load check: `node docs/validation/turnrow/evidence/load-check.cjs 8900 .artifacts/turnrow-load-check.json --chrome` (one Web Host at a time, on the port given). To use the page yourself, run `node apps/turnrow/examples/web.cjs` (or `--account owen` for Owen's run) and open the printed link.

The package alone: copy `apps/turnrow/` to an empty directory and run `npm test` and `npm run example` there. To check the generated files, run `npm run build:fixtures`, `npm run build:contracts` and `npm run build:dataset` in a copy and compare it with the original. The independent check, from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports 7a05aa958c824143ab9eee1aa21c2dfacd8be31a
```

The base export was not modified and nothing in it came from the candidate.

## Approval review: answers and the web page

| Point raised | Answer in the review | How it is built | Evidence |
| --- | --- | --- | --- |
| Late delivery: accepted with a fee before the show starts, or the sale cancelled at `deliver_by` | Accept it before the show starts and deduct a 20% late fee | **A sale delivered after `deliver_by` is accepted until the show starts, as `delivered_late`, and 20% of the subtotal comes off its payout (`late_fee_rate_bp: 2000`). With no delivery by the start, the sale reads `failed` and carries the 40% penalty (`seller_penalty_rate_bp: 4000`), dated at the start.** The README states both final values | T05 ("delivery on Friday is delivered_late with a $40.80 late fee and a $142.80 payout; with no delivery the sale reads failed at the start") |
| `match_lowest`: all active listings in the section, or only those that can sell the same quantity | Compare all active listings in the same section, excluding the seller's own; make the price visible to the Agent | **Every other active listing in the same section, excluding the seller's own, whatever quantity it can sell. The price in effect is the larger of `floor_cents` and the smaller of the listing price and $1.00 below the cheapest such listing.** `turnrow.listings.get` returns `price_in_effect_cents` and names the floor and the listing matched; `listings.search` and `my_listings.list` do too, and the tool descriptions state the rule | T04 (both tests) |
| Secondary domain | Keep Shopping & groceries | Shopping & groceries | `app.json` |
| Line 121: public help pages instead of the signed-in seller delivery, payout and claim pages | Acceptable; the evidence index must say which pages come from alternative sources and why | The [evidence index](turnrow/evidence/README.md) marks each reference as a product page or a help page and says why; W6 has no reference ([below](#web-page)) | `turnrow/evidence/reference-provenance.txt` |
| Suggestions: data before the first session, fully synthetic data | Load the full window; mark the data fully synthetic | The seed covers 2025-01-01 to 2026-12-31 and loads at any clock (the clock cut). `dataset.json` and the coverage report mark it fully synthetic | Dataset demo; [coverage.json](turnrow/coverage.json) |

**The web page.** The approved plan includes it (proposal lines 47, 103, 109–121 and 141): a business web page on the public Web Host that uses only the 27 Agent tools, each workflow laid out like the StubHub or SeatGeek page it follows, "the same information in the same places, read the way a fan using those sites reads it". A track reviewer has since also recorded on #217 that "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)). The page is in `gui/`, and its evidence is in [turnrow/evidence/README.md](turnrow/evidence/README.md) ([below](#web-page)).

## Workflow evidence

*Historical (first submission): the names, prices and times below are the first submission's synthetic data. The same workflows run on the real-data shows now (Hänsel und Gretel, Hertha BSC v SV Darmstadt 98, Chicago, Ronja Räubertochter), in euros and Berlin time; see the [evidence index](turnrow/evidence/README.md).*

Each row: starting state → action → observed result, then a control that must leave state unchanged. "T" numbers are the proposal's acceptance tests, implemented as business tests of that name in `apps/turnrow/tests/business.test.cjs`. The walkthrough checks are labelled in the reports above. Browser sequences are in the [evidence index](turnrow/evidence/README.md). The smoke fixtures hold Ines Varela's account at each example's own clock; the evaluation dataset's clock is Thursday 3 December 2026, 09:00 Pacific.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| W1 shows and rules | `shows.get` for *Sable Coast* → the 1.20 cap, the 24-hour cutoff and `mobile_transfer` only; *The Glass Orchard* → `price_cap_ratio: null` | An unknown show is `not_found` | T01; walkthrough; browser W1, S3 |
| W2 listings (example 1) | F9–F10 at $102.00, `all_together`, expiring Thursday 18:30 → `active`; past `expires_at` it reads `expired` with no activity row. A `match_lowest` listing at $102.00 with a $96.50 floor reads $96.50 after a market listing at $95.00 appears in Section 104 | `above_price_cap` ($103.00), `invalid_split`, `delivery_method_not_allowed`, `no_payout_method` (Owen), `ticket_unavailable`, `invalid_floor`, `invalid_deadline` and `invalid_state` leave state unchanged | T02–T04 and controls; walkthrough; browser W2, E1, O1 |
| W3 sales, delivery and payouts (example 1) | The example `sale.create` matches the Agent's listing by show alone; delivery on Wednesday → `delivered`, a $183.60 payout `pending` that reads `paid` after 15 December 23:00 and writes no notice. Delivery on Friday is `delivered_late` with a $40.80 late fee; no delivery reads `failed` at the start. `sales.cancel` charges the 40% penalty | `split_not_allowed`, `target_not_found` after the expiry, `ambiguous_target` without seats, `recipient_mismatch`; a failed event changes nothing | T05–T07 and controls; walkthrough; browser W3 |
| W4 buying (example 2) | Two seats from `lst-sj-124b` → $148.36 with `deliver_by` 15 December 12:00; a later `purchase.deliver` adds two `held` tickets and one notice | `max_total_cents: 14000` is `price_above_max` and charges nothing; `split_not_allowed`; `own_listing`; `purchase.deliver` with no match or two matches fails | T08, T08–T09 controls; walkthrough; dataset demo; browser E2 |
| W5 guarantee claims (example 3) | A `not_delivered` claim on 3 December asking for replacement, then the example decision → `replaced` claim and purchase, two Row C tickets, one notice. In a separate run a `refund` decision adds a $204.36 refund row | `too_early`, `claim_exists`, `claim_window_closed`, `not_eligible` and a decision with no open claim leave state unchanged | T10, T11 controls; walkthrough; browser W5, E2, W7 |
| W6 price alerts | An alert for two adjacent seats at or under $70.00 stays active; the Row M pair at $58.00 ($67.46 all-in) triggers it once with one notice | An alert a listing already satisfies is `already_true` and stores nothing; `duplicate_alert`; updating a triggered alert is `invalid_state` | T12, T13 controls; walkthrough; browser W6 |
| W7 show changes | Cancelling the Saltjacks game refunds the $148.36 purchase, closes its open claim and the active alert, and writes one notice. Postponing *Sable Coast* pauses the F7–F8 listing and holds the F9–F10 payout; rescheduling to 26 December reactivates it and moves `pays_on`. After a reschedule, `purchases.refund` returns the all-in total within the refund window | Outside the window a refund is `not_eligible`; `invalid_change` for an earlier reschedule or after the start | T14 (three tests); walkthrough; browser W7 |
| Owen's separate run | Owen Pratt's account in Harlow Bend, with no payout method, loads in its own run with its own binding | A listing is `no_payout_method` | T02 controls; walkthrough; browser O1 |
| Events and Core contracts | The five example events apply in time order, each adding one activity row; a repeated `request_id` returns the stored receipt marked `duplicate`, so a retried purchase charges once | Changed input: `idempotency_conflict`. An old version: `stale_version`. A failed event stores nothing and can be retried. The Agent calling an Infra operation: `permission_denied` | T15 (three tests); walkthrough; verifier; browser W2 (lost response, stale page) |

## The clock rule

The proposal says that a record dated after the clock does not exist yet, and that time passing writes nothing. Turnrow keeps a run at an earlier clock consistent without showing the Agent anything made later:

- **The clock cut.** Every read rewinds the seed to the clock (`catalog.visible`): later records are absent from lists, searches and counts and `not_found` by ID, later edits, sales, deliveries, payouts, refunds, decisions, triggers, removals and show changes are not applied, and stored statuses are recomputed from what remains.
- **Writes and events replace the seeded future they touch.** A write or event at the clock replaces the seeded future of the records it touches and of every account record connected to them: a listing with its tickets and sales; a ticket with the listings and sales that hold it and its purchase; a purchase with its tickets and claims; and, for `show.change`, every account record for the show. Business tests cover every write and event; the dataset demo shows over MCP that two seeds differing only in one later listing and its sale give identical `tools/call` results and identical stored data around an Agent write.
- **Strict rules.** A write cuts a connected show's later changes, since their effects are stored on the account's records; and a new ID is made unique against the records that exist at the clock, so it never depends on a later one. Both are in the README ("State and time").

## Evaluation dataset and clock cutoff

*Historical (first submission): the figures in this section are of the fully synthetic dataset of 2026-12-01. The current dataset (real venues and events, 1,226 records) is described in [Revision of 2026-12-14 and 2026-12-15](#revision-of-2026-12-14-and-2026-12-15-real-data-and-a-busy-host), the package README and [coverage.json](turnrow/coverage.json).*

The proposal plans the dataset (`data/evaluation/`, covering 2025-01-01 through 2026-12-31) together with its generator, coverage report and demo. All are delivered. `seed.json` holds Ines Varela's account and the market around it (1,924 records, 1,750,342 bytes; sha256 in `dataset.json` and [coverage.json](turnrow/coverage.json)), with its binding, policies, clock and `dataset.json`. The dataset clock is 2026-12-03 09:00 Pacific. The account's records end there; market listings, their price changes and removals continue to 2026-12-19 and appear as the run clock reaches them. Every smoke-fixture record of the three example requests is included verbatim.

**Coverage**, counted by `dev/coverage-report.cjs` in America/Los_Angeles on each record's own date field:

| Source | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | ---: | ---: | --- | --- |
| Shows announced | `announced_at` | 66 | 23 | 2025-01-06 | 2026-11-02 |
| Show changes | `changes[].at` | 4 | 4 | 2025-04-22 | 2026-03-20 |
| Market listings | `created_at` | 1,517 | 463 | 2025-01-20 | 2026-12-19 |
| Market price changes | `price_history[].at` | 901 | 401 | 2025-01-28 | 2026-12-18 |
| Market removals | `removed_at` | 106 | 75 | 2025-02-14 | 2026-12-18 |
| Wallet tickets | `imported_at` | 152 | 35 | 2025-01-10 | 2026-11-06 |
| Own listings | `created_at` | 33 | 33 | 2025-02-01 | 2026-10-22 |
| Own listing edits | `price_history[].at` | 58 | 56 | 2025-02-08 | 2026-10-25 |
| Delistings | `delisted_at` | 2 | 2 | 2025-07-30 | 2025-09-27 |
| Sales | `sold_at` | 30 | 30 | 2025-02-11 | 2026-10-26 |
| Sale deliveries | `delivered_at` | 29 | 29 | 2025-02-12 | 2026-10-26 |
| Payouts paid | `payout.paid_at` | 29 | 28 | 2025-02-24 | 2026-11-03 |
| Purchases | `purchased_at` | 14 | 14 | 2025-03-23 | 2026-11-20 |
| Purchase deliveries | `delivered_at` | 12 | 12 | 2025-03-23 | 2026-11-04 |
| Refunds | `refunds[].at` | 2 | 2 | 2025-09-12 | 2026-03-20 |
| Claims filed | `filed_at` | 2 | 2 | 2025-09-11 | 2026-10-06 |
| Claims decided | `decided_at` | 2 | 2 | 2025-09-12 | 2026-10-08 |
| Alerts created | `created_at` | 26 | 26 | 2025-03-01 | 2026-11-18 |
| Alerts triggered | `triggered_at` | 17 | 16 | 2025-03-12 | 2026-11-26 |
| Alerts deleted | `deleted_at` | 3 | 3 | 2025-06-02 | 2026-06-27 |
| Ledger rows | `at` | 16 | 16 | 2025-03-23 | 2026-11-20 |
| Notices | `created_at` | 65 | 62 | 2025-02-11 | 2026-11-26 |
| **All sources, deduplicated** | | 3,086 | **610** | 2025-01-06 | 2026-12-19 |

- **Coverage by date:** every month of the window has records; the longest stretch with none is 12 days, after the last listing date (2026-12-20 to 2026-12-31). 594 of the 610 dates fall on or before the dataset clock.
- **Provenance:** every record is synthetic: 15 are copied from the hand-written fixtures and 3,071 were generated; none are real. The data is marked fully synthetic, as the review asked.

**Size against the proposal.** 66 shows (about 60), 42 Saltjacks home games (about 40), 722 row ranges (about 720), and 876 market listings for shows after the clock and 641 for earlier ones (about 900 and 600).

**Consistency and realism checks.** `tests/consistency.cjs` and `tests/realism.cjs` are written independently of the generator. The business tests run both on the delivered files and on deliberately bad copies; each of the 28 realism rules fires on its own mutation. The rules cover the season calendar and holidays, start times and theatre runs, lead times, the hours sellers and Ines act and a weekend skew, fixed clock times and constant delays, prices within the cap and their drift, money to the cent, rare late and failed deliveries, free text and its date, real-world names, authored names, times that vary to the second per source, no batches (at most 3% of a kind on one day, except two real-world releases: a season's tickets issued to season-seat holders, and the season schedule), the buyer and seller pools, and overlapping actions. The four claim and decision notes share no opening and no word 5-gram. Notices are system messages that follow fixed templates, as real platforms' do.

**Timings.** Core validates the seed after every call. The demo validates the full seed in process three times: 35.3, 23.7 and 17.7 ms on Node 22, and 34.7, 22.3 and 19.2 ms on Node 18. The demo times every MCP call against the runtime client's 6 s request timeout. On Node 22: 72 calls, median 153 ms, slowest 1,812.4 ms (`turnrow.listings.get`), 1 over 500 ms. On Node 18: 72 calls, median 183.5 ms, slowest 1,547.4 ms (`turnrow.listings.search`), 1 over 500 ms. These ran on a machine shared with other builds, with a load average of about 6 to 14 during the collection (`uptime` before the browser runs); single calls vary with that load. Pooled over four earlier Node 18 runs (304 calls, load average near 8), the README records p50 161.9 ms, p95 260.2 ms and max 1,616.2 ms.

**Clock cutoff.** Every read and write goes through `catalog.visible(data, ctx.virtual_now)`. A record dated after the clock is absent from lists, counts and search, and is `not_found` by ID, including for writes. It appears when the clock reaches it, with nothing written. Moving the clock with `env.advance_time` or an event changes no stored record. The dataset demo checks this at three clocks, and the business tests check it on the smoke fixtures and the dataset at earlier clocks.

## Web page

*Historical in its details (Pacific time, the section map, the first submission's counts); the current page is described in the package README and the [evidence index](turnrow/evidence/README.md).*

The plan's web page is in `0a07cdf`, and `851a60d` lays the event page out as in the StubHub captures.

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. Each page follows the product a fan would use for that job, under Turnrow's own name, mark and colours:
  - the event page as on StubHub: the event header above the tickets, a section map with each section's lowest all-in price, "How many tickets?", listing rows with section, row and seats, "2 tickets together" and the all-in price "incl. fees", and an order summary with a price breakdown;
  - the sell flow, My listings, Sales, Payments, Purchases and Claims, built from the plan and the StubHub and SeatGeek help pages on fees, repricing, delivery deadlines, payouts, FanProtect and event changes;
  - Price alerts, from the plan alone.

  Every time is shown in the account's time zone from `turnrow.account.get` (America/Los_Angeles), with PST or PDT, whatever offset a record carries and whatever zone the browser uses. Records are named, never shown by ID: IDs inside stored notice and payment texts are replaced with what the reads call them.
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once. Delist, Cancel sale, Refund, Withdraw claim and Delete alert ask to confirm. Turnrow's refusals are shown in plain words, in the dialog or form that caused them. Under the read-only `scenario` policy the write controls are hidden and the Host refuses write tools.
- **Judgement calls.**
  - No tool returns the run's clock. The page shows what the reads derive at the clock (`listing_open`, `started`, `ended`, `late`), never the browser's date.
  - A reschedule notice quotes the event's new time as the event wrote it; the page shows the time from the show's change record instead, in the account's zone.
  - Example 2 needs a "Soonest delivery" sort on the dataset, where 42 side-by-side pairs cost $75.00 or less each and only 124 B arrives before Ines's flight.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`, for Ines's account or (`--account owen`) Owen's own account.
- **Evidence.** [`turnrow/evidence/README.md`](turnrow/evidence/README.md) follows `docs/submission-evidence.md` §1:
  - the implementation identifiers and an evidence index;
  - an ordered sequence of action, expected and observed result for each step, with a screenshot;
  - the reference screenshots, each beside the matching Turnrow screens, with where each came from.

  The StubHub event page, its listings, the checkout order summary and the price breakdown are product screens, captured signed out (the checkout was opened only to read the summary; nothing was bought). **Help pages are used in place of product screens in W2, W3, W5 and W7:** the seller's sell flow, sales, payouts, claim and order pages need a signed-in seller account, which the contributor does not have, so the public StubHub and SeatGeek help pages for those steps are used, as proposal line 121 proposed and the approval review accepted. **W6 has no reference:** SeatGeek's event page and its tracking alerts answered the capturing browser with a bot check, which was not solved. The captures also depart from line 121's capture plan: they are single screens at 1360×740 (product pages) and 1360×703 (help pages), taken signed out in the contributor's Chrome through a browser extension, rather than full pages at 1360×900 and 390×844 covering every step; and there are no hand captures from a signed-in account. [`turnrow/evidence/reference-provenance.txt`](turnrow/evidence/reference-provenance.txt) records each capture's URL, date, viewport and browser.
- **Outcomes by layer.** GUI: 120 browser checks, on both Node versions (first submission); 148 on Node 22 after the revision of 2026-12-06. MCP: the verifier's 49 checks, the walkthrough's 83 and the dataset demo's 16. Business: 48 tests.

## Plan and implementation

Everything in the plan is implemented:
- 27 Agent operations (15 reads, 12 writes) and the five incoming events;
- the state and lifecycle rules for listings, sales, payouts, purchases, claims and alerts;
- the smoke fixtures for the three example requests, and Owen's task data for his separate run;
- evidence for the three example requests;
- the evaluation dataset with its generator, coverage report and demo;
- the business web page and its browser acceptance.

The README has the operation list, the rules, the event payloads and the data a Task can use for each workflow.

Where the implementation adds to the plan's wording:

- **The two settled rules** (late delivery, `match_lowest`) are as the review answered, [above](#approval-review-answers-and-the-web-page).
- **Choices the proposal leaves open**, each in the README's table: times follow America/Los_Angeles, so summer records are −07:00; a listing's tickets share one show, section and row (`ticket_unavailable` says why otherwise); a postponed show takes no new listings (`listing_closed`); fees are basis points rounded half up, and the cap per ticket is rounded down; own and market listings share one ID namespace; a refunded purchase's tickets become `void`.
- **The clock** follows the proposal, with the clock rule and its strict rules [above](#the-clock-rule).
- **Search** is case- and accent-insensitive, and each query word must match the start of a word. There is no ranking or stemming.
- **Writes** that change an existing object take it as `id` and the fields to change as `patch`, and every write returns a receipt naming the object.

## Package boundary

The package imports only Node built-ins and its own files. `service.cjs` is the provided launcher; nothing under `src/` loads the runtime. `tests/schema-validator.cjs` is a byte-identical copy of the public `runtime/contracts/schema-validator.cjs`. The walkthrough, the dataset demo, the web launcher `examples/web.cjs` and the browser test `tests/browser.cjs` find the runtime in the checkout, or through `PALE_RUNTIME_ROOT`. Only `apps/turnrow/` and this report are added; no registry or runtime file is changed. The package is 3,067,849 bytes of tracked files, mostly the evaluation seed. The web page runs on the unmodified public Web Host, `runtime/web/server.cjs`; `tests/browser.cjs` is the only file that needs Playwright, the repository's pinned browser-test dependency.

## Data and licence

`fixtures/` holds Ines Varela's account for the three example requests (`sell-pair.json`, `two-seats.json`, `never-arrived.json`), each at its own clock. `examples/task-data/` holds Owen Pratt's account for the separate run. `dev/build-fixtures.cjs` rebuilds both. `data/evaluation/` holds the 2025–2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs` from hand-written outlines in `dev/dataset/` and a fixed random seed.

Historical (first submission and the revision of 2026-12-06): all venues, teams, performers, shows, people, buyers, sellers and texts were invented. Since 2026-12-14 the venues, sections and events are real (facts only, from the DFL, the venues' own pages and Wikidata, each record with its source URL) and the account, market, sellers and texts are synthetic; the rest of this paragraph is historical: nothing was crawled, copied or adapted from real listings, sales or orders. Provenance is in `contribution/dataset.json` and `data/evaluation/dataset.json`. As of the revision of 2026-12-06 the page shows real photographs from Wikimedia Commons in `gui/public/img/` (58 JPEG files, each credited with its Commons page, author and licence in `credits.json`, and listed on the page's Picture credits page; `LICENSE` keeps them under their own licences). They are web-page files, not Core assets: `assets` in the catalog stays empty. The section map is the only drawn picture. The first submission had no pictures: posters and section maps were drawn on the page from the records. The reference screenshots under `turnrow/evidence/` are captures of public pages, used only to compare layouts; the evidence index says where each came from. Code and fixtures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `turnrow/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. No other report was edited.

## Not claimed, and what remains

- No agent trials or model runs.
- The web page is local and single-account (the loopback Host binds one run); there is no reviewer console.
- No production deployment, payments, ticket transfers or external marketplaces.
- The layout comparison (`gui-layout-compare`) is in `apps/turnrow/evidence/layout/` and, since 2026-12-14, covers 4 pairs (average 0.72; `event-page` labelled qualitative, because the saved StubHub page's map pane is blank; `event-price-breakdown` N/A); earlier it covered 5 pairs; every other original page is N/A with its reason, and two captures (quantity dialog, filtered search) were not collected. No new StubHub capture was made. It is a layout measurement, not acceptance. The GUI screenshots and the evidence index are under `docs/validation/turnrow/evidence/`, not `apps/turnrow/evidence/` (Should fix 6 of 2026-12-09).
- No reference screens for W6 price alerts, and help pages instead of signed-in screens for the seller pages, as accepted in the approval review.
- Remaining:
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`);
  - human review of realism: the real events and their synthetic market, account and prices;
