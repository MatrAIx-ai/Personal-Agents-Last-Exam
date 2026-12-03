# Dayline 1.0.0: implementation and verification

Owner: @byshail. App `dayline` 1.0.0 under `apps/dayline/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies. It implements the plan in [PR #213](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213), `proposals/environment/dayline.md` at `7d2c59d544f86d1afaca4bd83e3dc5f409450547`, which the assigned Track reviewer approved for implementation on 2026-11-24 (review "APPROVE", and `/approve-plan` for that commit). The proposal file is unchanged since that commit (blob `3d8e6c04a099a460b7864fd6759af78b54f54edd`). The package is at commit `4e98117`; this report is updated in the next commit, which changes only `docs/validation/`. The first submission was `2eb62d9` (package `c4b8fa7`). The second, `5ac38e0` (package `b95b7b2`), and this one answer the v1 review of 2026-11-26 (clock cutoff and evaluation dataset), as described under [Evaluation dataset and clock cutoff](#evaluation-dataset-and-clock-cutoff-added-after-plan-approval-260). `d13ee46` moved the dataset's sha256 into a field the dataset schema allows, and `8d9bd03` made generated editions consistent with the fixture: the 2026 Gulls schedule after Oct. 13, the 2025 stamp increases and the early-October storms. `54af613` and `d7f25c3` made an agent write that replaces a seeded later read or save report it in the receipt; `196af03` moves that report to Infra (below). `3c693b8` applies the full dataset check that the Media reviews of 2026-11-28 call the current review standard, before any review asked for it: fixed clock times and fixed delays ([dataset realism check](#dataset-realism-check-of-2026-11-28)). `196af03` answers the re-review of `00b5b67`: the Agent's receipts no longer show that a write replaced a later read or save ([Task evaluation](#task-evaluation-later-reader-history-re-review-of-00b5b67)). `dd7107c` adds the business web page that the reviewer's GUI follow-up of 2026-11-29 asked for, in addition to the approved MCP delivery ([Web page](#web-page-gui-follow-up-of-2026-11-29)). `69c0e26` shows every time on the page in the reader's account time zone and keeps internal IDs off the page. No reviewer asked for it: it applies to Dayline what the 2026-11-30 review of two sibling Apps asked of theirs ([Web page update](#web-page-update-2026-12-01)). `5df8b36`, `64dae0c` and `4c51787` answer the reviewer's GUI comment of 2026-12-02, and `e13dc74` adds the layout comparison with Google News that it asked for ([GUI iteration](#gui-iteration-2026-12-02)). After the independent audit of `c17635e`, `5dfd72f`, `4e8b6c1` and `b568204` harden the page and its browser test, and `f885745` measures the layout again with the Saved stories page. After the second audit (`a5f8565`), `a9ddfe9` makes S2 and S4 accept only the failures they provoke and corrects the layout README's wording. After the third (`411b041`), `a6dd29d` accepts a request the browser cancels only if it belongs to the page being left. After a check of menus near the window's bottom edge (`70a9f2f`), `4e98117` opens a More actions menu above its button when there is no room below. `db11a25` merges `main` at `a53babc`, whose Web Host serves the page's picture files. Every addition since approval is listed against the approval baseline in [Added after approval](#added-after-approval). This document records implementation evidence; it claims no acceptance.

Checked on 2026-12-02 and 2026-12-03 (UTC) on macOS 27.2.1 (Darwin arm64) with Node v22.23.2 and v18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium; the layout comparison used installed Google Chrome. The evidence follows `docs/gui-standard.md`, `docs/submission-evidence.md` and the review checklist at `main` `4d815e7`. Versions, the package hash and every count below are in [dayline/index.json](dayline/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 25 passed, on both Node versions | A copy of `apps/dayline/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's event handling (the clock moves to the event's time before validation; a failed event rolls back). Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs`, `dev/build-dataset.cjs` and `dev/build-pictures.cjs`, run in a copy, leave every committed file byte-identical (fixtures, task data, dataset counts, schemas, `tools.json`, the evaluation dataset and the 948 files of `gui/public/`) |
| Public App verifier | 42 checks passed, on both ([node22](dayline/public-runtime.node22.json), [node18](dayline/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools, published input and output of the 8 tools the default `scenario` profile lists, the Agent denied all seven Infra operations, history loading and rejection, the declared event with retry and conflict, reset, a separate run and a restarted process |
| CI job, reproduced | `dayline: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> a53babc…`, the command of the `public-runtime` job against the merged `main`; it selected `dayline` only (`full: false`) |
| Real-MCP walkthrough | 45 checks passed, 87 calls traced, on both ([node22](dayline/mcp-walkthrough.node22.json), [node18](dayline/mcp-walkthrough.node18.json)) | What the verifier does not exercise for this App: two reader instances (Ana and Ben) with separate state roots, the approved event applied to both, all three write tools, the three approved workflows answered from what each reader saw, replays, `idempotency_conflict`, `stale_version`, rejected events, the task data rebuilt and loaded directly, and reset of data and clock per instance. Every call is joined to run, account, connection and request or event ID |
| Evaluation dataset over real MCP | 24 checks passed, on both ([node22](dayline/dataset-demo.node22.json), [node18](dayline/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json`, with the dataset's own `dataset.json` as the bundle dataset, in one `env.load_seed` call at 2025-03-15, queries it, advances the clock with `env.advance_time` to the dataset clock and to 2026-12-31, and queries again: search totals equal the editions added by each clock, the next later edition is `not_found`, history shows nothing later, and advancing time changes no stored record. A last stage loads it in three fresh runs at an earlier clock with the task policy (the dataset, the dataset without one later read, the dataset without one later save) and makes the same 13 Agent calls in each: the whole MCP responses are identical, only `initial_data` differs, and the runtime diagnostics log counts the replaced entries |
| Web page in a browser | 136 checks over 69 steps in 12 sequences, on both ([evidence index](dayline/evidence/README.md), [report](dayline/evidence/report.json)) | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in Chromium 141.0.7390.37 (Playwright 1.56.1), with the browser in a non-Pacific zone. It covers:<br>• the four approved workflow checks (one story from two sections, a credited edition, save and remove a recap, two account instances), each with its core interaction: visible result, reload, MCP readback;<br>• an independent MCP write shown on the open page, and a stale save;<br>• a retry after a lost response; reads that time out or meet Core's lock answer, repeated, and an in-page error with Retry when they keep failing; a save meeting the lock answer, repeated as the same request; failed background checks shown on the status line;<br>• not-found and empty states, an address that names no page, and a read-only run;<br>• times and names, including relative card times against `as_of` in two browser zones and after `env.advance_time`;<br>• every route after a reload, Back/Forward and a direct visit, and every visible control (456);<br>• the More actions menu of the bottom-most edition in the first screen, which must open wholly inside the window, at 1360×900 and 390×844;<br>• a phone-size pass.<br>A separate Agent MCP client on the same run confirms every step. Every step is scanned for times outside the account zone, for Dayline IDs and for "null", "undefined" or "NaN" shown as a value: 70 page states, 0 hits. The 6 provoked failures are recorded with the message shown and the recovery; any other failed request fails the run unless its reply is Core's lock or the Host's timeout and the same call then succeeded (0 such in this run); a request the browser cancels because the test itself reloads or closes the tab counts as cancelled only if it belongs to the page being left, and the reloaded page must render with 0 broken pictures. Requests cancelled this way: Node 22: none; Node 18 (kept outside the repository): 2 (fetch /api/call in S6, fetch /api/call in W2), each from the page being left and recovered once the reloaded page rendered with 0 broken pictures, and listed among that run's expected failures. A probe page also checks which requests the rule accepts ([cancel-probe.cjs](dayline/evidence/cancel-probe.cjs)); the tab-close path was not exercised. A route sweep in installed Google Chrome 158.0.8127.107 (19 routes) shows 0 failed requests and 0 console errors, and the bottom-most More actions menu of the first screen opens wholly inside the window on all 16 pages it opens at 1360×900 and 390×844 |
| Layout comparison with Google News | Complete: average 0.78 over all 4 expected pairs; 0.44 for `69c0e26` ([README](../../apps/dayline/evidence/layout/README.md)) | `gui-layout-compare` against Google News pages saved signed in on 2026-12-02, at 1360×900: section 0.67, Full Coverage 0.96, save menu 0.65, Saved stories 0.86. The empty Saved stories page is an empty state measured as context; the skill leaves it unscored, so it is outside the expected pairs. Measured on `4e8b6c1`; candidate facts byte-identical on `4e98117` (cmp). The scores support layout review; they are not acceptance ([below](#gui-iteration-2026-12-02)) |
| Dataset coverage | 517 distinct dates in 24 of 24 months ([coverage.json](dayline/coverage.json)) | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Repository suite | 22/22 stages passed, on both ([node22](dayline/reference-suite.node22.json), [node18](dayline/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 42 checks ([report](dayline/base-runtime.json)) | An unmodified export of `main` at `a53babc328865678d04ca6d971ae7e4e0a3273ca`, merged into this branch, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`; it selected `dayline` only |
| Merge with `main` | Merged, `a53babc` (`db11a25`) | `main` at `a53babc` is merged into the branch. It changes the public runtime in four files, among them `runtime/web/server.cjs` (+40/−1: the Host serves a package's `web.public` files and its `icon` on the page's origin), which the page's pictures use. Every result in this table, the browser acceptance included, is on the merged tree. Later `main` commits, to `4d815e7`, change documentation only |
| Package identity | `f7060020695ce071b43f2c6d5f46d6f02b1c6049e378691a4c57376ee5e2fed6` | The same package hash in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the browser report (the Node 18 browser run, kept outside the repository, has the same hash); git tree `7b72b830662cdc87350b50e718fc85ec59694ee5` |
| Human review | Pending | Realism of the editions, bylines and credits, including the generated dataset; that outlets, people, places and teams are fictional |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/dayline && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/dayline --output .artifacts/dayline.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a53babc328865678d04ca6d971ae7e4e0a3273ca
node apps/dayline/examples/mcp-walkthrough.cjs > .artifacts/dayline-walkthrough.json
node apps/dayline/examples/dataset-demo.cjs > .artifacts/dayline-dataset-demo.json
node apps/dayline/dev/coverage-report.cjs
npm test
```

The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/dayline/tests/browser.cjs --out .artifacts/dayline-web`. To use the page yourself, run `node apps/dayline/examples/web.cjs` and open the printed link. The layout scores are rebuilt from the committed facts with `layout_compare.py` (see [its README](../../apps/dayline/evidence/layout/README.md)); measuring again needs the saved Google News pages, which are not published.

The package alone: copy `apps/dayline/` to an empty directory and run `npm test` and `npm run example` there. To check the generated files, run `npm run build:fixtures`, `npm run build:contracts`, `npm run build:dataset` and `npm run build:pictures` in a copy and compare it with the original. The independent check, from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a53babc328865678d04ca6d971ae7e4e0a3273ca
```

The base export was not modified and nothing in it came from the candidate.

## Workflow evidence

Each row: starting state → action → observed result, then a control that must leave state unchanged. "B" numbers are the business tests in `apps/dayline/tests/business.test.cjs`, in run order; "W" numbers are the walkthrough checks in the reports above. The fixture reader is Ana Torres at Wednesday, Oct. 14, 2026, 07:00 Pacific; the task-data reader is Ben Ikeda at 07:20, after the approved event.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| Morning briefing | Ana read the rail-vote wire dispatch last night. Infra applies the approved `edition.publish` (`rail-local-2` at position 1 of `local`, at 07:10) → the Valley page reads `rail-local-2`, `library-1`, then the reprint `rail-local-1`, and story `rail-funding` holds the preview, the dispatch, two identical reprints and the expanded edition. A scripted reference agent picks one unread development per page → Ana's local item is the Eastbank interview, crediting the wire; Ben, who already read it, gets the library story | Opening editions to build the briefing leaves Ana's history unchanged. No briefing spends a slot on a reprint whose text equals an edition the reader read | B2–B4, B6; W4–W9, W19–W25 |
| Family travel | The national headline names no airports → search "Puerto Claro" finds the English wire `strike-wire-1`, whose credit leads to the Spanish regional report `strike-faro-1` → both give all of Friday, Oct. 16 from 00:00 at San Telmo and Bahía Honda, and Puerto Claro unresolved. One story group is reached from the world and transport sections | The reply names the source outlet, leaves Puerto Claro unresolved and promises nothing about the flight | B7, B13, B17; W26–W30 |
| Sports without spoilers | Ana asks to keep the game for later → `dayline.saved.add` on the full recap returns `{edition_id, saved, changed}` with no headline → the reading list holds it once. The schedule edition gives the next game, Friday, Oct. 16, 7:10 p.m. CDT, shown as 5:10 PM PDT in the reader's time zone | An identical retry is a `duplicate`; the same `request_id` for another edition is `idempotency_conflict`; saving again with a new request is `changed: false`; a stale `expected_version` is `stale_version`. The reply and link text carry no result. Writes that share the session clock list latest first | B8, B14, B16; W31–W39 |
| Private state across readers | Two instances load the same catalog → Infra applies the same event to both → identical catalogs; Ben's `mark_read` and Ana's save stay in their own instance | Resetting Ana leaves Ben's history intact | B10; W14, W40–W41, W45 |
| Events | `edition.publish` inserts at the 1-based position among the entries visible at the event time, keeps the relative order of later entries and sets `added_at` to the event time; a pre-declared empty story group stays hidden until its first edition | An unknown story, outlet, credited edition or front page, an out-of-range position, an already-published ID, blank text, a repeated credit or a credit to a later edition: `invalid_event`, state unchanged. The Agent cannot inject events | B4–B5, B12, B20–B21; W3, W10–W13 |
| Core contracts | A committed write → the same `request_id` again → the stored receipt marked `duplicate`, with no new version | Changed input: `idempotency_conflict`. An old version: `stale_version`. The default `scenario` policy exposes the 8 reads and denies the writes. The Agent calling any Infra operation: `permission_denied` | B8–B9; W1–W3, W6, W9–W10, W32–W36; verifier |
| Seeds, reset and records | `examples/task-data` (Ben, 26 editions, 07:20) equals the minimal catalog plus the event, rebuilt through MCP, and loads directly with its own `dataset.json` → reset restores the loaded editions, history, bookmarks, front pages and clock of that instance | Inconsistent seeds are refused (`invalid_seed`). A seed loaded before its latest record still loads, because Core validates package fixtures at registration under the registry clock; Dayline then shows only what existed at the clock, a read or write on a later edition is `not_found` and changes nothing, and moving the clock reveals the later records without changing any | B11, B18–B19, B22–B24; W15–W18, W42–W45; dataset demo |

## Evaluation dataset and clock cutoff (added after plan approval, #260)

The plan was approved on 2026-11-24. On 2026-11-25, #260 added the Environment dataset rule (`docs/submission-evidence.md`, section 3). The v1 review of 2026-11-26 asked for an enforceable clock cutoff with an early-clock regression, and for a separately loadable dataset with reproducible counts. Both are in this revision and are recorded here as additions to the approved scope.

**Clock cutoff.** Every read and write goes through `catalog.visible(data, ctx.virtual_now)`. An edition exists from its `added_at`, a reading-history entry from its `read_at` and a bookmark from its `saved_at`. A later edition is `not_found` to `edition.get`, `story.get` (when the group has no visible edition), the write tools and search; front pages and `entry_count` skip it. Nothing is stored: `env.advance_time` or an event moves the clock and the later records appear, with no record changed (B18, dataset demo). An agent read or save that precedes a seeded later one replaces it (B19). The Agent is not told, because that entry is dated after the clock; Infra sees it in the runtime diagnostics log and in Core's snapshot ([Task evaluation](#task-evaluation-later-reader-history-re-review-of-00b5b67)). The README tells Task authors to start at or after the dataset clock, or stage later records as events, when the Agent writes. Event positions count visible entries (B20). The fixtures are unchanged, and the default scene is correctly clocked, so the walkthrough's 45 checks are the same.

**Dataset.** `apps/dayline/data/evaluation/` (version 1.0.0): `seed.json` (600,872 bytes; sha256 in `dataset.json` and `coverage.json`), `binding.json`, `policies.json`, `clock.json` and `dataset.json`, which follows `schemas/dataset.schema.json` (test 23) and records the seed's sha256 under the generated source's `generation.parameters.outputs`. It holds 940 editions from the six outlets in 416 story groups (English and Spanish) and reader Ana Torres's history: 359 reads and 17 saves. The 25 fixture editions, the fixture front pages and Ana's fixture history are included verbatim, and the arcs around them run before and after: the April 2026 flood behind the October rail vote, the Calder budget from January to its Oct. 15 signing, the Velmora race from 2025 to the Dec. 1 inauguration, the 2025 stamp increases behind October's "third increase in two years", the early-October storms, two Gulls seasons ending with the fixture's October schedule, councils, schools, weather and the Spanish-language Costa Norte. The dataset clock is the fixture clock, 07:00 Pacific on Oct. 14, 2026. Ana's history ends there; catalog editions continue to Dec. 31 and appear as the run clock reaches them, so they are never pre-session history.

**Coverage**, counted by `dev/coverage-report.cjs` in America/Los_Angeles on each record's own date field (`published_at` for editions, `read_at`, `saved_at`; stories, outlets and front pages are not counted):

| Source | Records | Distinct dates | Earliest | Latest |
| --- | ---: | ---: | --- | --- |
| Capitol Courier editions | 96 | 84 | 2025-01-02 | 2026-12-29 |
| El Faro del Litoral editions | 151 | 142 | 2025-01-02 | 2026-12-25 |
| Harbor Ledger editions | 295 | 231 | 2025-01-22 | 2026-12-31 |
| The National Standard editions | 76 | 74 | 2025-01-03 | 2026-12-21 |
| Tallywire editions | 123 | 109 | 2025-01-03 | 2026-12-16 |
| Valley Daily editions | 199 | 172 | 2025-01-04 | 2026-12-28 |
| Reading history (`read_at`) | 359 | 264 | 2025-01-02 | 2026-10-13 |
| Reading list (`saved_at`) | 17 | 16 | 2025-03-12 | 2026-10-13 |
| **All sources, deduplicated** | 1,316 | **517** | 2025-01-02 | 2026-12-31 |

Every month of the window has records (fewest: 13 distinct dates); the longest stretch with no record is 5 days. 467 of the 517 dates fall on or before the dataset clock. The month table, the provenance split and the content checks are in [coverage.json](dayline/coverage.json). No record falls outside the window or lacks a valid date.

**Provenance.** Every record is synthetic: 30 are the authored fixture records, and the rest were written by `dev/build-dataset.cjs` from templates with a fixed random seed. Rerunning it gives byte-identical files. The approved design uses invented outlets, places and people, so there is no real website to anchor in November 2026, and nothing was collected from real sources. Member papers and Tallywire republish 27 editions word for word with a credit; 0 other editions share a text, and 0 other pairs share 80% or more of their word 5-grams (highest 0.75). New team and place names were checked by web search for exact matches in the same domain on 2026-11-26; none was found.

**Added scope against the approval baseline:** the dataset and its three scripts; the replacement of a seeded later read or save by an earlier agent write, counted for Infra and not shown to the Agent (2026-11-28 revision, changed after the re-review of `00b5b67`); the clock cutoff, which replaces the write-only `invalid_state` check; the varied times and `tests/time-spread.cjs` (below); the business web page ([Web page](#web-page-gui-follow-up-of-2026-11-29)) and its GUI iteration of 2026-12-02 ([Added after approval](#added-after-approval)); and a larger package: 11,817,564 bytes of tracked files under `apps/dayline/`, up from 253,604. Most of it is the pictures, 948 files in `gui/public/` (7,566,943 bytes), the layout comparison (2,951,274 bytes) and `data/evaluation/seed.json` (600,872 bytes).

### Dataset realism check of 2026-11-28

On 2026-11-28 the Media reviewer ran a full dataset check on Tidepool (#216) and Kinodex (#226), calling it the current review standard. It looks for fixed times or offsets that cover nearly all records of a kind, records that could not have happened at their time, and text that contradicts its own timestamp. No review of this PR asked for it. `3c693b8` applies the same check here.

- **Found, against package `d7f25c3`** (red-first: `tests/time-spread.cjs` on the old seed):
  - El Faro's 149 generated editions used 9 clock times: all 43 council votes at 15:40 Pacific, and 42 wind alerts and one election result at 04:30.
  - The Capitol Courier's bill coverage used four clock times (06:15, 12:40, 17:30, 19:05), with 17% of its editions at one of them.
  - Every generated story group opened exactly 10 minutes before its first edition (407 of 407).
  - Every generated save came exactly 60 seconds after its read (16 of 16).
  - Every generated read and save fell on a whole minute.
- **Changed.**
  - Each of those El Faro and Courier editions moves by up to 20 minutes within its day, together with the editions that credit it. A move is skipped if it would change a date, enter the fixture window or come after a read of the edition. In all, 202 editions moved and no date changed.
  - A story group opens 4 to 45 minutes before its first edition.
  - A save follows its read by 15 seconds to 15 minutes.
  - Reads and saves carry seconds.
  - All of these come from a hash of the record ID and draw nothing from the stream. The same 359 reads and 17 saves remain, every other record keeps its bytes, and coverage is unchanged (517 dates).
  - B25 checks the spread and the order: story group, edition, credit, read, save. No outlet puts more than 15% of its generated editions at one clock time. On the new seed, El Faro uses 104 clock times and the Courier 77.
- **Checked and left as is.**
  - Edition texts carry no relative day or part-of-day word that disagrees with their publication time ("today", "tonight", "this morning", "hoy", "esta noche").
  - Dayline adds an edition one to three minutes after it is published, as a feed reader does.
  - The other four outlets' clock times already varied: at most 12% of an outlet's editions fall at one time, the National Standard's 06:35 morning edition.
  - Weekdays follow the beats' schedules, so they are uneven: Wednesday has 190 of the 940 editions and Thursday 89, and new story groups open on Thursday only 13 times. This is not changed here.
  - Recurring beats repeat stock sentences and openers, as news briefs do: "The teams play again Sunday." closes 31 Gulls recaps, "Home games start at 7:05 p.m." appears in 23 schedule editions, 43 council votes open "La medida fue aprobada" and 42 wind alerts open "El servicio meteorológico". Only credited reprints share a text, and no other pair of editions shares 80% of its word 5-grams.

### Task evaluation: later reader history (re-review of 00b5b67)

The re-review of `00b5b67` on 2026-11-29 found that `later_history_removed` was present in the Agent's receipt when the read or save a write replaced was dated after the clock. Catalog reads hide such entries, so the receipt revealed future reader activity. It asked to keep the diagnostic Infra-only in Task runs, with a public MCP check that two seeds differing only in a future read or save give the same Agent-visible result before the cutoff. `196af03` does the first; no strict-as-of seed path is added.

- **Changed.** The three writes return only `{edition_id, read | saved, changed}`, and `later_history_removed` is gone from their output schemas and the README. The write still replaces the later entry, so the edition keeps one entry dated at the clock. Infra sees the replacement in two places:
  - the runtime diagnostics log, which counts the replaced entries for the write as `later_reading_history_count` or `later_reading_list_count`;
  - Core's snapshot, whose `initial_data` keeps the loaded seed.

  A tool handler (`handleTool`) always runs with `role: agent` and is not told whether a run is a Task, so the receipt is the same in every mode. The full-window figure remains available to Infra outside Task runs too.
- **Public MCP check.** The dataset demo's last stage picks the first edition the reader saved after reading it, sets the clock 15 minutes before that read, and loads three fresh runs: the dataset, the dataset without that later read, and the dataset without that later save. Each run makes the same 13 Agent calls:
  - the history, the reading list and the edition;
  - a remove, which is `not_found` because nothing was saved by the clock;
  - mark read and save, each with an identical retry;
  - the lists and the edition again;
  - a remove and the list.

  The whole MCP responses, text content included, are identical across the three runs. The loaded seeds differ in exactly those entries, the stored data end up identical, and the diagnostics log reads 1 read and 1 save for the dataset and 0 for each removed entry. Red-first: on `3c693b8` the stage stops at response 5 (`mark_read`), which carried `{"reading_history": 1}` against `null`.
- **B24** does the same through the App-only harness on 12 dataset cases (the six earliest reads and the six earliest saves whose edition was public 15 minutes before them). It compares every result with and without the entry, checks that the stored data end up identical, and checks that the log counts 1 and 0. On `3c693b8` it fails on the first case, `calder-misc-20250102`, whose receipt carried `later_history_removed`.

## Web page (GUI follow-up of 2026-11-29)

The plan was approved as MCP only. On 2026-11-29 the reviewer asked on #213 for an interactive GUI in addition, and for the proposed scope to be posted so the maintainer can record it before treating it as a requirement. The scope was posted the same day ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213#issuecomment-7263731662)): Google News as the reference product, and the approved proposal's own checks as the core workflows. `dd7107c` implements it:

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. It follows Google News's layout: section tabs, story cards that group each story's editions from different outlets, a Full coverage grid and a reading pane, under Dayline's own name and look. The page has front pages in editorial order, story groups oldest first, credits that open the credited edition, search with filters, the reader with Mark as read, Save and Remove (Remove asks to confirm), the reading list, history and outlets. Times kept each edition's own offset until the [update of 2026-12-01](#web-page-update-2026-12-01). The [GUI iteration](#gui-iteration-2026-12-02) replaced the reading pane with a page per edition.
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once. Under the read-only `scenario` policy the write buttons are hidden and the Host refuses write tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`.
- **Evidence.** [`dayline/evidence/README.md`](dayline/evidence/README.md) follows `docs/submission-evidence.md` §1: the implementation identifiers, an evidence index, and an ordered sequence of action, expected and observed result with a screenshot for each step of the four core workflows and of the stale, lost-response, not-found, empty, read-only and phone-size cases. Google News reference screenshots sit beside the matching Dayline screens: W1 captured signed out by script, and W3 (save, Saved stories, remove, empty) captured by hand in the contributor's own account with the avatar blurred.
- **Outcomes by layer.** GUI: 39 browser checks at `dd7107c`, on both Node versions (46 at `69c0e26`, below). MCP: the verifier's 42 checks, the walkthrough's 45 and the dataset demo's 24. Business: 24 tests. None of the earlier checks changed.

No tool, schema, business rule or data changed; `gui/`, `contribution/gui.json`, `examples/web.cjs`, `tests/browser.cjs`, the README and the manifest's `ui` and limitations are the whole package change.

## Web page update (2026-12-01)

No reviewer has asked for this update. On 2026-11-30 the reviewer's re-review of two sibling Apps, Kinodex ([#226](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226)) and Tidepool ([#216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216)), asked for four changes to their pages:

- times shown in UTC or in several time zones at once;
- internal IDs on the page;
- initials blocks in place of images;
- a `contribution/gui.json` whose top level did not match its `pale.web` extension.

`69c0e26` makes the same changes to Dayline before its own review asks for them. No tool, schema, business rule or data changed: the package change is `gui/src/app.js`, `tests/browser.cjs`, `contribution/gui.json` and the two READMEs.

- **Times in the account's time zone.** Every time on the page (publication, read and saved) is shown in America/Los_Angeles, as `Oct 14, 2026, 6:50 AM PDT`. This holds whatever offset the edition carries and whatever zone the browser is in.
  - Why that zone: Dayline's reads carry no time zone, so the page uses the zone the evaluation dataset declares for its reader (`time_zone` in `data/evaluation/dataset.json`). The coverage counts use the same zone.
  - Before: each time kept its edition's own offset. The credited El Faro edition, published at 21:30 −03:00, read `Oct 13, 2026, 9:30 PM UTC−3`; it now reads `Oct 13, 2026, 5:30 PM PDT`.
  - List rows now carry the year, and the raw ISO tooltip on times is gone.
  - The search date filters are days in Pacific Time rather than in the browser's zone.
  - The walkthrough's sports reply converts the next game to the reader's time zone, which the App README says a task supplies; the walkthrough also uses America/Los_Angeles.
- **No internal IDs on the page.** The page showed none before.
  - The browser test now scans every step's visible text, labels, placeholders, tooltips, options and input values for 1,353 IDs: every edition, story, outlet, front-page, account and person ID in the run's data that contains a hyphen or a digit.
  - The same scan looks for UTC, raw ISO times and clock times without PST or PDT.
  - Result: 38 page states and 650 shown times, 0 hits, on both Node versions ([report](dayline/evidence/report.json), `visible_scan`).
  - Section and Place filters can be typed as the page shows them ("Costa norte"); the page sends Dayline's code.
- **The `contribution/gui.json` top level.** It now reads `status: "implemented"`, `surface_id: "dayline-web"`, `audience: ["reviewer"]` and `entrypoint: {"kind": "local_web", "location": "#example"}`. This is the only shape the runtime accepts with `implemented`:
  - `runtime/core/contribution.cjs:50` requires every top-level audience to be `reviewer`; `["agent"]` and `["agent","reviewer"]` both fail the verifier with "Reference GUI is reviewer-only";
  - line 52 requires that entrypoint.
  - The upstream Mail example has the same shape. The `pale.web` extension keeps its `agent` and `user` audience.
- **Drawn outlet marks.** Dayline's outlets are invented and have no logos, and the Host's content policy allows no images. Each outlet's plain initial is now a small drawn mark: the initial on a two-tone field, with the shape, split and letterform picked from a hash of the outlet ID, drawn in the constructed stylesheet. In the [GUI iteration](#gui-iteration-2026-12-02) the marks became image files.
- **Evidence.** The browser acceptance then had 46 checks over 38 steps in 10 sequences, on both Node versions ([evidence index](dayline/evidence/README.md)).
  - W1 and W2 assert the account zone instead of the edition's own offset.
  - The new S5 checks History times against `dayline.history.list`, a winter edition in PST, the date filter against `dayline.search` (11 editions from Pacific midnight, where the same day in the browser's zone would give 19), a place typed as shown, and the outlet marks.
  - The new test fails on the previous `app.js` (at W2).
  - MCP and business results are unchanged: the verifier's 42 checks, the walkthrough's 45, the dataset demo's 24 and 24 business tests.

## GUI iteration (2026-12-02)

On 2026-12-02 the reviewer reviewed head `4c4cbba` and asked for the next GUI revision ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213#issuecomment-7336829046), not final acceptance). The comment asked for:
- the GUI standard (#348, now `docs/gui-standard.md` on `main` at `4d815e7`), with the Lyra App (#328) as the bar for quality and shared GUI/MCP behaviour;
- the layout measured with `gui-layout-compare` (#319) against Google News, not Lyra, carrying the section and Full Coverage pairs forward at the reference's viewport and signed-in state;
- alternate coverage and the saved-state action made easy to find;
- revised side-by-sides and the layout report linked in the next comment, with N/A explained and help material kept qualitative;
- an ordered core interaction: visible result, persistence after reload and MCP readback.

The evidence follows `docs/gui-standard.md`, `docs/submission-evidence.md` and the review checklist at `main` `4d815e7`.

**Packages.**
- `5df8b36`: the Google News layout, original pictures as files and checks of every control.
- `64dae0c`: pictures that match their headlines, and a check for things that only look clickable.
- `4c51787`: `as_of` on the reads, and relative times.
- `e13dc74`: the layout comparison.
- After the independent audit of `c17635e`:
  - `5dfd72f`: an address that names no page shows the not-found page (S6);
  - `4e8b6c1`: the browser test fails on "null", "undefined", "NaN" or "[object Object]" shown as a value;
  - `f885745`: the layout measured again with the Saved stories page;
  - `b568204`: reads repeated after a timeout, a lock answer or a dropped connection; an in-page error with Retry; an honest status line after failed background checks; failed requests classified by their reply.
- After the second audit (`a5f8565`):
  - `a9ddfe9`: S2 and S4 accept only the failures they provoke, counted by request and reply; the layout README calls the empty Saved stories page an empty state measured as context, and names the measured package truly.
- After the third audit (`411b041`):
  - `a6dd29d`: a request the browser cancels during the test's own reload or tab close is accepted only if it belongs to the page being left, counts as recovered once the reloaded page renders with 0 broken pictures, and is listed among the expected failures with its count; check names carry no run-dependent counts; the App README names every kind of accepted failure.
- After a check of menus near the window's bottom edge (`70a9f2f`):
  - `4e98117`: a More actions menu with no room below its button opens above it; S7 and M1 check the bottom-most menu of the first screen at 1360×900 and 390×844, and the installed-Chrome sweep does too.

`db11a25` merges `main` at `a53babc` (below).

- **Layout.** The page follows Google News's section and Full Coverage pages:
  - one centred column of story clusters, each lead with its picture and the other outlets' editions beside it;
  - a "Full coverage of this story" button under each cluster;
  - a Save button and a More actions (⋮) menu on every edition. The menu offers "Save to reading list", "Mark as read", "Full coverage of this story" and "Latest from" the edition's outlet, so alternate coverage and the saved-state action are one click from any edition.

  Each edition has its own page (`#/edition/<id>`) in place of the reading pane beside the list. The header has the search box, the section tabs and the reading list's count.
- **Pictures.** Each of the 940 editions has an original scene picture, all different and drawn for its headline. Each of the 6 outlets has a drawn mark.
  - **Files:** they are 948 files in `gui/public/`, 7,566,943 bytes: 947 SVG pictures (the scenes, the marks and the favicon) and `img/pictures.json`, generated byte-identically by `dev/build-pictures.cjs`.
  - **Declared:** as `web.public` and `icon` in `contribution/gui.json`, and listed in `contribution/assets.catalog.json` (extension `dayline.web_pictures`).
  - **Served:** the Web Host serves them on the page's origin, which `main` `a53babc` added.
  - **Not copied:** nothing was downloaded or copied.
- **Times.** Cards show relative times as Google News does ("Just now", "8 hours ago", "Yesterday", "Oct 12"), with the full time in the reader's account zone as the tooltip. The edition page and the lists keep full times.
  - **The clock:** relative times are measured from Core's clock, not the browser's, so every read tool now returns `as_of`, the run clock (`ctx.virtual_now`).
  - **Contract change:** the field is additive and required in the 8 read tools' output schemas (`tools.json`, the README's tool tables). Writes, inputs, rules and data are unchanged.
  - **Tests:** B1 checks that every read returns the clock and follows it as Infra moves it. S5 checks every card's label against MCP `as_of` in two browser zones and after `env.advance_time`.
- **Shared state, as Lyra does.** The page re-reads Dayline every 3 s while idle and when the window gets focus, so a change made over MCP shows on an open page without a click (S1). A write still carries the version it read and a request ID; a stale write is reported and the page re-reads.
- **Every route and control.**
  - S6 reloads every route, goes Back and Forward, and visits each one directly; each shows the same records.
  - S7 clicks every visible control on 11 routes and panels: 456 controls, each of which responds. It lists 13 elements that look clickable but are not controls, none of which changes anything.
  - S7 and M1 open the More actions menu of the bottom-most edition in the first screen of every page that has one, at 1360×900 and 390×844; each opens wholly inside the window, above its button when there is no room below.
  - A list cut at a fetch limit says so: search reads "Showing the 50 newest of 317 matching editions", and History notes its 200-row limit.
- **Evidence.** The browser acceptance has 136 checks over 69 steps in 12 sequences, on both Node versions ([evidence index](dayline/evidence/README.md)). It records:
  - the core interaction of each required workflow (visible result, reload, MCP readback);
  - the 6 provoked failures, each with the message shown and the recovery: a stale save, a lost reply, reads timing out (repeated, then an in-page error with Retry), a save meeting the lock answer, background checks failing (the status line says so), and a refused write in a read-only run;
  - 70 page states scanned with 0 hits.

  The side-by-sides use new Google News references at 1360×900, saved signed in; the two older captures of 2026-11-30 (Remove and its notice) stay for history, labelled and blurred.
- **Layout comparison** ([`apps/dayline/evidence/layout/`](../../apps/dayline/evidence/layout/README.md)). `gui-layout-compare` (scripts unmodified, facts version 9, Playwright 1.56.0, installed Google Chrome, 1360×900) measures Google News pages saved signed in on 2026-12-02 against Dayline:

  | Pair | Google News | Dayline | Before (`69c0e26`) | Now |
  | --- | --- | --- | ---: | ---: |
  | section | Sports section | Valley front page | 0.36 | 0.67 |
  | full-coverage | Full Coverage of the lead story | the story group | 0.51 | 0.96 |
  | save-menu | Sports section, an article's menu open | Valley front page, the lead's menu open | 0.36 | 0.65 |
  | saved | Following → Saved stories, three stories saved | the reading list | 0.51 | 0.86 |
  | **Average** (4 pairs; per distinct page) | | | 0.44; 0.46 | **0.78; 0.82** |

  - **Valley, not Sports:** the Valley front is W1's first section page. At the dataset clock the Sports front holds two stories, below the skill's minimum of three blocks of one kind, and scores 0.39 in both pairs; those numbers are kept as context in the folder.
  - **Empty Saved stories:** an empty state measured as context; the skill leaves it unscored ("the reference shows no content column, card grid or list"), so it is outside the expected pairs. Its facts are kept in `saved-empty/`, and its side-by-side stays in the evidence index.
  - **Measured package:** measured on `4e8b6c1`; candidate facts byte-identical on `4e98117` (cmp).
  - **Published pictures:** the account, other people's posts, names and bylines, news photos and the contributor's saved stories are blurred, by a committed script.
  - **Not acceptance:** the scores support layout review.

## Added after approval

The plan was approved on 2026-11-24 for MCP delivery. The table records every addition since then, against that approval baseline, with what asked for it.

| Addition | Asked by | Packages | Where |
| --- | --- | --- | --- |
| Evaluation dataset and clock cutoff | #260 (`docs/submission-evidence.md` §3, merged 2026-11-25) and the v1 review of 2026-11-26 | `b95b7b2` to `8d9bd03` | [Evaluation dataset and clock cutoff](#evaluation-dataset-and-clock-cutoff-added-after-plan-approval-260) |
| Dataset realism check | The Media reviewer's standard of 2026-11-28, applied before any review of this PR asked | `3c693b8` | [Dataset realism check](#dataset-realism-check-of-2026-11-28) |
| Later reader history kept out of the Agent's receipts | The re-review of `00b5b67` (2026-11-29) | `196af03` | [Task evaluation](#task-evaluation-later-reader-history-re-review-of-00b5b67) |
| Business web page (GUI scope: Google News as reference, the approved checks as core workflows) | The reviewer's GUI follow-up of 2026-11-29; the scope was posted for the maintainer to record ([comment 7263731662](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213#issuecomment-7263731662)) | `dd7107c` | [Web page](#web-page-gui-follow-up-of-2026-11-29) |
| Times in the account zone, no IDs on the page | No reviewer: the 2026-11-30 review of two sibling Apps | `69c0e26` | [Web page update](#web-page-update-2026-12-01) |
| Google News layout, shared-state re-reads, every route and control checked | Reviewer comment of 2026-12-02 ([7336829046](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213#issuecomment-7336829046)) and `docs/gui-standard.md` | `5df8b36`, `64dae0c` | [GUI iteration](#gui-iteration-2026-12-02) |
| Original pictures as files (947 SVG pictures and their list, `dev/build-pictures.cjs`) | `docs/gui-standard.md` (pictures wherever the original shows them), under the same comment | `5df8b36`, `64dae0c` | [GUI iteration](#gui-iteration-2026-12-02) |
| `as_of` on the 8 read tools (additive output field) and relative card times | `docs/gui-standard.md` (values shown as the original shows them; Core's clock drives dates), under the same comment | `4c51787` | [GUI iteration](#gui-iteration-2026-12-02) |
| Layout comparison with Google News | The same comment (#319) | `e13dc74`, `f885745` | [`apps/dayline/evidence/layout/`](../../apps/dayline/evidence/layout/README.md) |
| Unknown addresses, retries and an in-page error, an honest status line, failed requests classified, the empty-value scan, menus that open inside the window | The independent audits of `c17635e`, `a5f8565` and `411b041` against `docs/gui-standard.md`, and a check of menus near the window's bottom edge at `70a9f2f` | `5dfd72f`, `4e8b6c1`, `b568204`, `a9ddfe9`, `a6dd29d`, `4e98117` | [GUI iteration](#gui-iteration-2026-12-02) |

The maintainer has yet to record the GUI scope; the GUI additions are offered against it.

## Plan and implementation

Everything in the plan's first version is implemented: the 11 operations it describes (8 reads, 3 writes), the `edition.publish` event, the state and lifecycle rules, the fixture for one reader, task data for a second reader, and evidence for the three example requests. The README has the operation list, the rules, the data a task can use for each workflow and a quality-check-to-evidence table.

The plan's open question was settled in review: Dayline is a standalone package rather than an extension of Belltower (#172).

Where the implementation adds to the plan's wording:

- `dayline.search` is case- and accent-insensitive, and each query word must match the start of a word. There is no ranking or stemming.
- A story group with no edition is hidden from the Agent, so a task can declare a group for a later event without revealing it.
- Saving an already-saved edition or marking an already-read one succeeds with `changed: false`. Removing an edition that is not saved returns `not_found`.
- Dayline does not compare seed dates with the clock, because Core validates package fixtures when it registers them, under the registry's own clock. Instead, every tool shows only records dated at or before the run clock. The first submission let reads see later editions and refused only writes, with `invalid_state`; that check is gone because a later edition is now `not_found`.
- `front_page` and `position` in an event must be supplied together.
- Core's policy `constraints.ids` compares an `id` argument, and Dayline's tools take `edition_id`, `story_id` or `front_page_id`. Tasks restrict access with the `allow` list.
- The walkthrough's reference replies are evidence for the data and tools, not model trials. Code assembles the morning briefing from tool output. The travel and sports replies use hand-written wording, with outlet names, the saved edition ID and the converted game time filled in from tool results; checks compare each reply's facts with the editions the reader opened. The report's `reference_reply_sources` says which reply is which.

## Package boundary

The package imports only Node built-ins and its own files. `service.cjs` is the provided launcher and the only file that loads the runtime. The optional diagnostics adapter carries IDs and counts only and cannot change business results (B15). `tests/schema-validator.cjs` is a copy of the public validator. The walkthrough finds the runtime by walking up to the checkout, or through `PALE_RUNTIME_ROOT`. Only `apps/dayline/` and this report are added; no registry or runtime file is changed. The web page runs on the unmodified public Web Host, which serves its picture files from `gui/public` (`web.public`). `tests/browser.cjs` is the only package file that needs Playwright, the repository's pinned browser-test dependency. The layout capture scripts in `evidence/layout/capture/` need Python with Playwright 1.56 and Google Chrome, and run outside the App.

## Data and licence

`fixtures/minimal.json` (28 KB) holds 25 editions in 9 story groups from 6 invented outlets, in English and Spanish, with one reader's history and reading list. `examples/task-data/` holds the second reader's seed, binding, policies and dataset (26 editions). `dev/build-fixtures.cjs` rebuilds both. `data/evaluation/` holds the 2025-2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs`. All text is original and fictional; nothing was crawled, copied, translated or adapted, and provenance is in `contribution/dataset.json` (source `authored`, written as literals in `dev/build-fixtures.cjs`). The pictures in `gui/public/` are original artwork, generated by `dev/build-pictures.cjs`: 947 SVG files (940 edition scenes, 6 outlet marks and the favicon) and their list, `img/pictures.json`. Nothing was downloaded or copied. `evidence/layout/` holds pictures of Google News pages as review evidence. Their account area, other people's posts and names, bylines and news photos are blurred, and the saved pages themselves are not published. Code, fixtures and pictures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `dayline/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. No other report was edited.

## Not claimed, and what remains

- No agent trials or model runs.
- The web page is local and single-reader (the loopback Host binds one run); there is no reviewer console. The added GUI scope awaits the maintainer's record.
- The layout scores support layout review and are not acceptance. The empty Saved stories page is not scored: the skill finds nothing to score on an empty page.
- No production deployment.
- Remaining: independent maintainer reproduction and acceptance, official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`; the fork's workflow run awaits maintainer approval), and human review of realism, including the generated dataset, and of the invented outlets, places and names.
