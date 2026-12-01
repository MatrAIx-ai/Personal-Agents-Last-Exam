# Kitewatch 1.0.0: implementation and verification

Owner: @byshail. App `kitewatch` 1.0.0 under `apps/kitewatch/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.

- **Plan:** it implements the plan in [PR #253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253), `proposals/environment/kitewatch.md` at `b8f19fd73c0534c78ee67029bb9d7d674706db8e`.
- **Approval:** the assigned reviewer, Chenngzz, approved that plan for implementation on 2026-11-30 (`/approve-plan b8f19fd` at 21:27:34Z), with an approval review posted at 21:27:20Z that answers the proposal's three open questions and makes suggestions ([below](#approval-review-r1r9)). The proposal file is unchanged since that commit (blob `6bb78503c5087e04293dca3cd661903c55106176`).
- **Commits:** the package is at commit `2d18a4c`. It was built in five commits:
  - `2838545`: package, frozen contracts and all seven workflows;
  - `7ecacab`: 2025-2026 evaluation dataset;
  - `cd8b7da`: business web page for the public Web Host;
  - `b7dcb7b`: lay out search and the watch page like the YouTube captures;
  - `2d18a4c`: full-height guide rail, hidden on watch pages.

  The first submission was pushed at `e254587` (package `b7dcb7b`, hash `4d003ee05780…`). This revision adds one package commit, `2d18a4c`, the [layout update](#layout-update-2026-12-01), and regenerates this report and its evidence for it in the next commit, which changes only `docs/validation/`.

This document records implementation evidence; it claims no acceptance.

Checked on 2026-12-01 (UTC) on macOS 27.2.1 (Darwin arm64) with Node 22.23.2 and 18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium. Versions, the package hash and every count below are in [kitewatch/index.json](kitewatch/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 53 passed, on both Node versions | A copy of `apps/kitewatch/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's event handling (the clock moves to the event's time before validation; a failed event rolls back). Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical. They cover T01–T16 with their controls, the clock rules for every write and event, and the dataset: counts and checksums, the fixture records it holds verbatim, consistency, realism and early clocks |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every package file byte-identical: fixtures, task data, schemas, `tools.json`, the contribution files and both evaluation seeds |
| Public App verifier | 52 checks passed, on both ([node22](kitewatch/public-runtime.node22.json), [node18](kitewatch/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools, the published input and output of the 18 read tools, the Agent denied every Infra operation, history loading and rejection, a declared event with retry and conflict, reset, a separate run and a restarted process |
| CI job, reproduced | `kitewatch: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> 7a05aa9…`, the command of the `public-runtime` job with the PR's base; it selected `kitewatch` only (`full: false`) |
| Real-MCP walkthrough | 117 checks passed, 139 calls traced, on both ([node22](kitewatch/mcp-walkthrough.node22.json), [node18](kitewatch/mcp-walkthrough.node18.json)) | The three example requests over MCP from the smoke fixture, the example events, and T16's Core contracts: the Agent denied all seven Infra operations, replays, `idempotency_conflict`, `stale_version`, each event's rejections leaving data, version and clock unchanged, one activity row per committed write or event, policy constraints and reset. Joss's account runs in its own run. The last two checks are the clock rule over MCP ([below](#state-and-time)). Every call is joined to run, account, connection and request or event ID |
| Evaluation dataset over real MCP | 72 checks passed, on both ([node22](kitewatch/dataset-demo.node22.json), [node18](kitewatch/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads each seed in one `env.load_seed` request, Ines's of 563,468 bytes and Joss's of 458,932, under the 2,097,152-byte MCP line limit (`runtime/core/mcp.cjs` line 90). It queries Ines's seed early in 2025, at the dataset clock and at the end of 2026, Joss's at three clocks including his 18-month cutoff (R4), and a seed sliced from 2026-01-01 (R5, 401,518 bytes). Its last stage is the clock rule over MCP on the dataset |
| Web page in a browser | 100 checks over 87 steps in 18 sequences, on both ([evidence index](kitewatch/evidence/README.md), [report](kitewatch/evidence/report.json)) | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in Chromium 141.0.7390.37 (Playwright 1.56.1), with the browser in a non-Pacific zone. It covers W1–W7 with examples 1–3, the example events, Joss's separate run, a stale page, a lost response, not-found and empty states, a read-only policy and a phone-size pass. A separate Agent MCP client on the same run confirms every step; events go through a separate Infra MCP client. Every page state (87, with 4,424 times) is scanned for UTC times and Kitewatch IDs, with no hits |
| Dataset coverage | Ines: 538 distinct dates in 24 of 24 months ([coverage.json](kitewatch/coverage.json)); Joss: 509 in 24 of 24 ([coverage-joss.json](kitewatch/coverage-joss.json)) | `dev/coverage-report.cjs --json` over each delivered seed; details below |
| Repository suite | 22/22 stages passed, on both ([node22](kitewatch/reference-suite.node22.json), [node18](kitewatch/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 52 checks ([report](kitewatch/base-runtime.json)) | An unmodified export of `main` at `7a05aa958c824143ab9eee1aa21c2dfacd8be31a`, the PR's base, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`; it selected `kitewatch` only |
| Local merge with current `main` | Passed, on Node 22 | `main` at `a53babc` merged locally into `2d18a4c`. Results: business tests 53/53, the walkthrough's 117 checks, the dataset demo's 72 checks, and the public verifier's 52 checks with the same package hash. The CI job command, which checks every App on the merge (`full: true`), passed all 9. The repository suite passed 22/22, and the browser test 100 checks over 87 steps. That `main` changes `runtime/web/server.cjs`: it allows query parameters on App documents and adds optional `web` fields (`root`, `public`, `spa`, `style`, `icon`). Kitewatch declares none of them and runs unchanged on it |
| Layout comparison | 0.77 over 5 of 5 pairs, pass (previous package: 0.69) ([layout README](kitewatch/evidence/layout/README.md), [report](kitewatch/evidence/layout/report/index.html)) | The `gui-layout-compare` skill measured the search and watch-page states of the GUI evidence on live, signed-out YouTube and on Kitewatch at 1360×900, and scored their structure from 0 to 1 against a pass mark of 0.50. The five help-article pairs are N/A ([below](#layout-update-2026-12-01)) |
| Package identity | `136fc3a17a445db354193f271af7dc331c95b22b092df549ac3b3be254ab0790` | The same package hash in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the browser report; git tree `6f87f8c83710acf009108e18f24be82f2aafb0b0` |
| Human review | Pending | Realism of the channels, videos, transcripts, comments and viewing, including the generated dataset; that channels, people and names are fictional |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/kitewatch && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/kitewatch --output .artifacts/kitewatch.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions 7a05aa958c824143ab9eee1aa21c2dfacd8be31a
node apps/kitewatch/examples/mcp-walkthrough.cjs > .artifacts/kitewatch-walkthrough.json
node apps/kitewatch/examples/dataset-demo.cjs > .artifacts/kitewatch-dataset-demo.json
node apps/kitewatch/dev/coverage-report.cjs
npm test
```

The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/kitewatch/tests/browser.cjs --out .artifacts/kitewatch-web`. To use the page yourself, run `node apps/kitewatch/examples/web.cjs` (or `--account joss` for Joss's run) and open the printed link.

The package alone: copy `apps/kitewatch/` to an empty directory and run `npm test` and `npm run example` there. To check the generated files, run `node dev/build-fixtures.cjs`, `node dev/build-contracts.cjs` and `node dev/build-dataset.cjs` in a copy and compare it with the original. The independent check, from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports 7a05aa958c824143ab9eee1aa21c2dfacd8be31a
```

The base export was not modified and nothing in it came from the candidate.

## Approval review: R1–R9

The review answered the proposal's three open questions (R1–R3) and made three suggestions (R4–R6). Its agent report raised an optional scope point (R7) and a clarification (R8), and its closing note asked for the final rules in the README (R9). All nine are built, and the App README states each one.

| # | Point raised | How it is handled | Evidence |
| --- | --- | --- | --- |
| R1 | Does `dont_recommend_channel` hide a subscribed channel from the home feed? | **Yes.** Feedback takes priority in the feed, while notices still follow the subscription level | T08 ("a subscribed channel marked dont_recommend_channel leaves the feed and still gets notices"); browser E1 |
| R2 | Is a child's attempt to open a restricted video a stored row or a refused event? | **A stored `blocked` row** with its reason, readable by the parent through `kitewatch.supervision.history`; no notice | T12; walkthrough checks 46–48; browser E3, EV step 3 |
| R3 | The `personalized` threshold | **A fixed constant: at least 2 visible owner rows from the channel in the 30 days counted back from the event's `at`.** Deleted rows and rows hidden by auto-delete at `at` are excluded; the README's notice rule states it | T03, T04; walkthrough checks 61–62 |
| R4 | Seed validation against the auto-delete cutoff: reject expired rows, or load them as deleted? | **Rows already past the cutoff load and are hidden on read by `ctx.virtual_now`**, as the review suggests, so one dataset serves every clock. This is chosen over the proposal's line 48, which lists them among rejected rows: the cutoff moves with the clock, and Core re-runs seed validation after every write and event, so rejecting them would also make later writes fail | Business tests "rows already past the auto-delete cutoff load and are hidden" and "Joss's rows past his 18-month auto-delete cutoff load and stay hidden at the end of 2026 (R4)"; dataset demo, Joss at 2026-12-31 |
| R5 | Let a task load history for its own dates | **`dev/slice-seed.cjs --from <date>`** writes a smaller valid seed with the history from that date onward and every reference intact | Business test "a seed sliced from 2026-01-01 is valid"; dataset demo stage "Ines's 2026 slice" |
| R6 | Mark the data fully synthetic, with coverage by month | **`fully_synthetic`** in `data/evaluation/dataset.json`, `joss/dataset.json` and the coverage reports, which count records by source and by month | [coverage.json](kitewatch/coverage.json), [coverage-joss.json](kitewatch/coverage-joss.json) |
| R7 | (Agent report D2.2) Which rows do the feed, the `personalized` rule, auto-delete and history deletion act on? | **Only the owner's rows.** A supervised account's rows are kept apart | T05–T08; README "History controls" |
| R8 | (Agent report D5.1) Examples for `video.update` and `video.delete`; notices for videos that appear by time | Both examples are in `examples/events.json`. A video dated after the clock appears when the clock reaches it with **no notice**: only `video.publish` writes one, and time passing writes nothing. This is intended | T02, T16; walkthrough checks 36–41; browser EV steps 1–2 |
| R9 | State the final recommendation and notification rules in the README | The README's "Notice rule" and "Feed rule" sections, summarised [below](#the-feed-and-notice-rules) | — |

The review's reviewer decisions are recorded as given: D6.2, fully synthetic data, is accepted; D7.3, capacity, is noted and does not block.

### The feed and notice rules

- **Notices.** `video.publish` on a channel the account subscribes to writes one `new_video` notice for `all`, none for `none`, and for `personalized` one only when R3's threshold is met. A premiere gets its notice when it is announced, never when it starts. `comment.reply` writes one `comment_reply` notice per reply to the owner's comment. The Agent's own writes, a child's blocked row, deletions, `video.update` and time passing write none.
- **Feed.** `kitewatch.feed.get` is computed on every read and stores nothing. It starts from available videos and drops `not_interested` videos, `dont_recommend_channel` channels (R1) and videos the owner has watched to 90% or more. Each remaining video takes the first reason that applies: `continue_watching` (a row under 90% in the last 14 days), `new_from_subscription` (a subscribed channel's upload in the last 14 days), `watched_channel` (two rows from its channel in the last 90 days) or `shared_topic` (one of its topics on three rows in the last 90 days); the last three also need publication in the last 30 days. Items sort by reason, then by recency, up to 30. Each `reason_detail.count` equals what `kitewatch.history.list` returns for the same window. Two reads at one clock are identical.

## Workflow evidence

Each row: starting state → action → observed result, then a control that must leave state unchanged. "T" numbers are the proposal's acceptance tests, implemented as business tests of that name in `apps/kitewatch/tests/business.test.cjs`. Walkthrough check numbers refer to `check_labels` in the walkthrough reports. Browser sequences are in the [evidence index](kitewatch/evidence/README.md). The smoke fixture is Ines Calder's account at Wednesday, November 25, 2026, 09:00 Pacific; the evaluation dataset's clock is the evening before.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| W1 channels, videos and transcripts (example 2) | *Card scraper basics* → `kitewatch.videos.transcript` with `query: "scraper"` → segments from 6:52 in "Sharpening the scraper"; *Ten shop tools under $20* returns only the mention at 3:12. A premiere reads `upcoming` before `premiere_at` and `available` after `env.advance_time`, with no activity row or notice | An unknown video is `not_found`, a video without a transcript `no_transcript`, a deleted video's transcript `video_unavailable` | T01, T02; walkthrough 30, 37–38, 63–66; browser W1, E2 |
| W2 subscriptions and notices | The example `video.publish` (the Hollow Bench premiere) → one notice for Ines's `personalized` subscription, with three rows in the 30 days before; `all` always gets one, `none` never | With one visible row in 30 days, the same event writes no notice; a second subscription is `already_subscribed`; the Agent's own subscribe writes no notice | T03, T04; walkthrough 61–62; browser W2, EV step 8 |
| W3 history and its controls (example 1) | Deleting the 14 living-room TV rows by ID leaves Ines's three weekend rows; `delete_range` over 21–22 November removes 17 and returns their IDs. Joss, paused: `watch.record` commits, adds no row and records `history_paused`. Auto-delete from 36 to 3 months removes the rows before 2026-08-25 and returns their count; 18 months afterwards restores none | `from` not before `to` is `invalid_range`; deleting a deleted row is `not_found`; a stale `expected_version` leaves every row | T05–T07; walkthrough 3–17, 22, 97–98, 106–112; browser E1, W3 |
| W4 home feed and feedback (example 1) | Before the cleanup the feed has `watched_channel` items for Grumblecart and Yetiframe, `new_from_subscription` from Wobblejaw Pranks and a `gaming` `shared_topic` item; after the deletions and three `dont_recommend_channel` rows it has none of them, and each `reason_detail` count matches `kitewatch.history.list` | Duplicate feedback is `already_recorded`; two feed reads are identical and write no activity row | T08, T09; walkthrough 2, 18–27; browser E1, W4 |
| W5 Watch Later and playlists (example 2) | Moving the two explaining videos leaves Watch Later with 21 items in their original order and appends both to Shop techniques with new `added_at` values; a video deleted by event stays and reads as deleted | A repeated video is `duplicate_item`; renaming, making public or deleting Watch Later is `system_playlist`; adding a deleted video is `video_unavailable` | T10, T11; walkthrough 28–35, 39; browser E2, W5 |
| W6 supervised child account (example 3) | Approved-only with the five school channels → `kitewatch.supervision.check` gives `not_approved` for a Starcrumb Science Clips video, `blocked_channel` for Fizzwick Lab and `above_level` for a 13+ Mapleward History video; the example `watch.record` stores a `blocked` row with `not_approved`; 24 November holds five watched rows and one blocked | `content_level: "18+"` is `invalid_level`, settings unchanged; with the reupload channel approved, the same event stores a `watched` row | T12, T13; walkthrough 42–49, 93; browser E3, W6 |
| W7 the owner's comments | The Agent posts a question under *Card scraper basics*; the example `comment.reply` naming `{video_id: vid-hb-0377, author_person_id: person-ines}` attaches the creator's reply and writes one notice; deleting the question returns one removed reply | Before the question exists the event fails with `target_not_found`; with two of Ines's comments it fails with `ambiguous_target`; both leave a `deny` audit row and no receipt. Deleting another person's comment is `forbidden` | T14, T15; walkthrough 50–60; browser W7, EV steps 4–7 |
| Events and Core contracts (T16) | One example of each of the five events applies in time order, each adding one activity row; a committed write repeated with the same `request_id` returns the stored receipt marked `duplicate` | Changed input: `idempotency_conflict`. An old version: `stale_version`. Each event's rejections leave data, version and clock unchanged. The Agent calling an Infra operation: `permission_denied`. A policy allowing only `patch.video_ids` rejects a privacy change. Reset restores the loaded seed | T16; walkthrough 67–92, 94–96, 99–105; verifier |
| Joss's separate run | His own account in its own run: history paused since 1 October, an 18-month auto-delete period and no supervised account | `kitewatch.supervision.get`, `.history` and `.check` return `not_found` | Walkthrough 106–115; browser J1 |

## State and time

The proposal says records dated after the clock do not exist yet, and that the current state of a record that exists is not rewound. Kitewatch keeps a run at an earlier clock consistent without showing the Agent anything made later:

- **The clock cut.** Every read and write sees only records dated at or before `ctx.virtual_now`. A later record is absent from lists, counts, search and the feed, and is `not_found` by ID, including for writes. It appears when the clock reaches it, with nothing written. Three kinds of state are derived from the clock wherever they are read: whether a premiere has started, the auto-delete cutoff, and the feed's 14-, 30- and 90-day windows.
- **An Agent write at an earlier clock** that collides with a seeded later record replaces it: a later subscription to the same channel, a later pause, later feedback on the same target, playlist items or approved and blocked entries added after the clock, and replies posted after the clock to a comment the Agent deletes. The Agent's receipt and reads show nothing of the replaced record; the diagnostics log counts it for Infra (`later_subscriptions_count` and others), and Core's snapshot keeps the loaded seed.
- **The check.** Business tests show, for every write and event, that two seeds differing only in one later record give identical Agent results and identical stored data. The walkthrough's checks 116–117 and the dataset demo's last stage do this over MCP.
- **Strict exceptions.** These settings show their current value even at an earlier clock, because the seed keeps no history of them: a subscription's `notify_level`, the account's `auto_delete_months`, a supervised account's `content_level` and `approved_only`, a playlist's name, description and privacy, and a video's metadata after a later `video.update`. A task that needs an earlier value supplies its own seed.

## Evaluation dataset and clock cutoff

The proposal plans the dataset (`data/evaluation/`, covering 2025-01-01 through 2026-12-31) with its generator, coverage report and demo. All are delivered. `seed.json` holds Ines Calder's account with Tali's supervised account (566,106 bytes; sha256 in `dataset.json` and [coverage.json](kitewatch/coverage.json)), and `joss/seed.json` holds Joss Amari's own account for a separate run (459,848 bytes). Each has its binding, policies, clock and `dataset.json`. The dataset clock is 2026-11-24 19:00 Pacific. Personal records end there; 39 videos dated after it stay in the catalog and appear as the run clock reaches them. Every fixture record is included verbatim, the three example requests still hold at the fixture clock, and every example event applies to Ines's seed at the dataset clock, in time order.

**Coverage**, counted by `dev/coverage-report.cjs` in America/Los_Angeles on each record's own date field (Ines's seed):

| Source | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | ---: | ---: | --- | --- |
| Videos | `published_at` | 657 | 411 | 2025-01-04 | 2026-12-29 |
| History rows (owner) | `watched_at` | 520 | 307 | 2025-01-04 | 2026-11-23 |
| History rows (Tali) | `watched_at` | 215 | 120 | 2026-03-01 | 2026-11-24 |
| Notices | `created_at` | 84 | 78 | 2025-02-22 | 2026-11-24 |
| Subscriptions | `subscribed_at` | 19 | 18 | 2025-02-02 | 2026-11-22 |
| Feedback | `created_at` | 6 | 6 | 2025-01-04 | 2026-11-10 |
| Playlist items | `added_at` | 50 | 48 | 2025-01-26 | 2026-11-24 |
| Comments | `posted_at` | 205 | 172 | 2025-01-09 | 2026-11-23 |
| **All sources, deduplicated** | | 1,756 | **538** | 2025-01-04 | 2026-12-29 |

- **Coverage by date:** every month of the window has records, and the longest stretch with no record is 5 days (2025-02-03 to 2025-02-07). 517 of the 538 dates fall on or before the dataset clock. Joss's seed has 1,149 records on 509 distinct dates, also in 24 of 24 months.
- **Provenance: fully synthetic.** No record is real. Ines's seed has 183 records copied from the hand-written fixture and 1,573 built by the dataset builder; Joss's has 98 and 1,051.

**Planned against delivered.** The counts are stated as delivered, with the reasons, in the App README:

| Item | Delivered | Proposal |
| --- | ---: | --- |
| Videos (through 2026-12-31) | 657 | about 700 |
| Videos with chapters | 308 | about 450 |
| Transcript text | 33,112 bytes | about 350 KB |
| Ines's history rows | 520 | about 1,600 |
| Joss's history rows | 284 | about 400 |
| Tali's rows / blocked | 215 / 12 | about 260, 12 blocked |
| Notices | 84 | about 80 |

- **The catalog** is written by hand, one entry per video (582 generated entries), so no title or description follows a template; it is sized to what could be written that way.
- **The viewing** keeps a realistic rewatch rate. Ines's generated viewing covers 25 channels holding 462 videos by the clock; about 1,600 rows would be 3.5 openings of each. She opens 310 of them (67%). Joss's 22 channels hold 331 videos before his history pauses, and about 400 rows would be 1.2 openings of each; he opens 205 (62%). Tali's 17 channels hold 221 videos, and about 248 watched rows would be 1.1 openings of each; she opens 176 (80%).
- **Transcripts** are captions only while someone speaks: 70 transcripts, the 65 generated ones at 141–161 words a minute over 28% of each video on average. The proposal's estimate assumed speech from start to finish.
- **Seed size.** Ines's seed loads in one request of 563,468 bytes, well under the 2 MiB limit the review asked to measure (D6.2).

**Consistency and realism checks.** `tests/consistency.cjs` and `tests/realism.cjs` are written independently of the generator. The generator runs both before writing, and the business tests run them on the delivered files. Each of the 24 realism rules also fires on a deliberately bad copy with one mutation. The rules cover:
- times: fixed clock times, constant delays and gaps, viewing and waking hours, the weekend skew, the spread over the day, overlapping viewing, upload times per channel and system times;
- text: date words, title, name and description patterns, repeated sentences, comment voices and the number of commenters;
- behaviour: rewatching, acts after viewing, the child's viewing, series order, channel cadences and batches;
- names: no real brands or channels.

**Channel cadence.** Each channel keeps its own upload habit, a usual weekday and time of day, with some uploads late, early or skipped; Tool Drawer Weekly, whose name and description promise a Saturday-morning video, uploads on most Saturdays. The realism rules on channel cadence, constant gaps and upload times check every channel.

## Name check

Every invented channel and game name was searched on the web for an existing channel, brand or title. Ten were renamed, and each old name is on the realism test's denylist, so it cannot come back:

| Old name | New name |
| --- | --- |
| Tidebreak | Tidewrack |
| Ridge & River | Scree & Sedge |
| Blockhaven, Blockhaven Skies | Stackwold, Stackwold Skies |
| Pantry Panic | Larder Lurch |
| Puddle Jumpers | Puddle Plungers |
| Copperfall | Copperglen |
| Respawn Arena | Tumbleyard Arena |
| Brick & Brine | Kiln & Kelp |
| Orbit Kettle | Orrery Kettle |
| Saltmarsh Saga | Eelgrass Saga |

The other channel and game names returned no existing channel or brand. The commenters' names were not checked.

## Web page

The approved proposal's "Web page plan" asks for each core workflow on a page laid out like the YouTube page it follows: "the same information in the same places, read the way a YouTube viewer reads it, under Kitewatch's own name and look." It is also the track rule a reviewer recorded on #217: "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)).

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. The pages follow YouTube:
  - Home as a grid with each video's ⋮ menu (Not interested, Don't recommend channel) and a reason line;
  - search results with filter chips, a snippet and the chapter strip;
  - the watch page: drawn artwork with a player bar naming the current chapter, the title, the channel row with Subscribe and Save, the description with the Chapters strip, "In this video" with Chapters and Transcript tabs (segments under chapter headings), and the comments;
  - Subscriptions with each channel's notice level, Notifications, History by day with Pause, auto-delete and Delete a range, Playlists with Watch Later first and the Save dialog, and Supervision for Tali;
  - the guide (Home, Subscriptions, Notifications, History, Playlists, Feedback, Supervision) as a full-height rail on the left; watch pages hide it, as YouTube's do, and a ☰ button opens it over the page.

  Thumbnails and channel pictures are drawn on `<canvas>`; no image is fetched. Every time is shown in the account's IANA zone with its abbreviation, and no Kitewatch ID appears on the page.
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once. Destructive actions ask to confirm, with Cancel. Kitewatch's refusals are shown in plain words. Under a read-only policy the write controls are hidden and the Host refuses write tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`, for Ines's account or (`--account joss`) Joss's own account.
- **Evidence.** [`kitewatch/evidence/README.md`](kitewatch/evidence/README.md) follows `docs/submission-evidence.md` §1:
  - the implementation identifiers and an evidence index;
  - an ordered sequence of action, expected and observed result for each step, with a screenshot;
  - the reference screenshots, each beside the matching Kitewatch screens, with where each came from;
  - a measured layout comparison of the search and watch-page pairs, in [`kitewatch/evidence/layout/`](kitewatch/evidence/layout/README.md).

  All references were taken by the contributor on 2026-12-01 on the contributor's computer. The search page was captured in the contributor's own Chrome, signed in, through Claude in Chrome. The watch page, its "In this video" panel, its Chapters strip and the Help pages came from a headless, signed-out Chromium 141 through Playwright on the same computer, so that nothing was added to the contributor's YouTube history. Third-party video thumbnails other than the watched video's own frame were blurred after capture: the second search result and every related-video thumbnail, following the approval review's suggestion for third-party thumbnails and channel names (D6.3). The watched video's own frame shows hands only. Channel names and avatars, commenter names and comment text are blurred. The signed-in History, Subscriptions, Home feed, Watch Later and supervision screens show the contributor's own viewing and were not captured; the public YouTube Help page for each stands in, as the proposal allows "for the reviewer to accept".
- **Outcomes by layer.** GUI: 100 browser checks, on both Node versions. MCP: the verifier's 52 checks, the walkthrough's 117 and the dataset demo's 72. Business: 53 tests. Layout: 0.77 over 5 pairs.

## Layout update (2026-12-01)

Before review, Kitewatch's page was measured with the `pale-env:gui-layout-compare` skill, newly on `main`. The skill compares the structure a browser lays out on the original pages and on the App's pages, and scores each pair from 0 to 1.
- **Pairs:** the five states of the GUI evidence whose references are real YouTube pages: search results, the watch page, its "In this video" transcript panel, its Chapters strip and its comments.
- **What the first measurement showed:**
  - **Search:** Kitewatch's guide stopped below a status line, so the tool read it as a second column rather than as YouTube's 240 px side rail.
  - **Watch pages:** Kitewatch kept the guide on watch pages, where YouTube collapses it, so its player and comment column were narrower.

**What changed, in `2d18a4c`:**
- **The guide:** a 240 px full-height sticky rail on the left, starting right under the top bar. The status line moved into the main column.
- **Watch pages:** they hide the guide, so the player and the comments take the width. A ☰ button in the top bar opens it over the page, and navigating closes it again.
- **Phone:** the guide stays a row under the search box on list pages and is hidden on watch pages.
- **Browser test:** it opens the guide with ☰ before following a guide link from a watch page. It gained two checks (the rail on Home; the hidden guide on a watch page, which ☰ opens without narrowing the player) and one step (w1-06).
- **Unchanged:** no tool, schema, rule, event or data changed. `gui/src/app.js`, `tests/browser.cjs` and the README are the only files changed.

**Scores**, from the published capture: both packages against the same YouTube capture, taken at 2026-12-01T20:10:54Z. Full rows are in [`layout-compare.txt`](kitewatch/evidence/layout/layout-compare.txt) and [`layout-compare-before.txt`](kitewatch/evidence/layout/layout-compare-before.txt).

| Pair | Before (`b7dcb7b`) | After (`2d18a4c`) |
| --- | ---: | ---: |
| search | 0.49 | **0.66** |
| watch | 0.72 | **0.79** |
| transcript | 0.75 | **0.79** |
| chapters | 0.76 | **0.80** |
| comments | 0.74 | **0.79** |
| **average** | **0.69** | **0.77** |

- **Variation between captures:** a first capture of the same live pages, an hour earlier, gave 0.65 before and 0.72 after. YouTube's pages vary between loads: its comments and result thumbnails load lazily. In every capture the change raised every pair. The [layout README](kitewatch/evidence/layout/README.md) gives both sets.
- **What still differs:** YouTube's largest grid is its related-videos column, and on search its Shorts shelf. Kitewatch has neither, by design: no tool returns related videos, and Shorts are out of scope.
- **N/A:** the five help-article pairs (W2–W6). Each stands in for a signed-in page, and the skill does not count a help article as the page of a step.
- **Blurring:** the published YouTube pictures are blurred like the references, after the facts are taken. Blurred: third-party thumbnails; channel names, avatars and handles; the related videos' column, titles included; the description's links and its music credit; and comment authors and text.
- **Location:** the layout files are in `kitewatch/evidence/layout/` rather than in `apps/kitewatch/evidence/layout/`, as the skill suggests, so that the package hash this report certifies stays the package's own.

## Plan and implementation

Everything in the plan is implemented:
- 32 Agent operations (18 reads, 14 writes) and the five incoming events;
- the state and lifecycle rules, the notice rule and the feed rule;
- the smoke fixture for Ines's account, and task data for Joss's own account;
- evidence for the three example requests;
- the evaluation dataset with its generator, coverage report and demo;
- the business web page with its reference comparisons and browser test.

The README has the operation list, the rules, the event payloads and the data a Task can use for each workflow.

Where the implementation adds to the plan's wording:

- **Expired rows load** and are hidden on read (R4), against the proposal's line 48.
- **The clock** follows the proposal, with the write rules and strict exceptions [above](#state-and-time).
- **Search** is case- and accent-insensitive, and each query word must match the start of a word; transcript search matches whole words. There is no ranking or stemming.
- **Writes** that change an existing object take it as `id` and the fields to change as `patch`, and every write returns a receipt naming the object and its new object version.

## Package boundary

The package imports only Node built-ins and its own files. `service.cjs` is the provided launcher; nothing under `src/` loads the runtime. The optional diagnostics hook (`src/diagnostics.cjs`) passes counts to Infra's log and cannot change business results or throw. `tests/schema-validator.cjs` is a byte-identical copy of the public `runtime/contracts/schema-validator.cjs`. The walkthrough, the dataset demo, the web launcher (`examples/web.cjs`) and the browser test (`tests/browser.cjs`) find the runtime in the checkout, or through `PALE_RUNTIME_ROOT`. Only `apps/kitewatch/` and this report are added; no registry or runtime file is changed. The package is 2,261,727 bytes of tracked files, mostly the two evaluation seeds. The web page runs on the unmodified public Web Host (`runtime/web/server.cjs`); `tests/browser.cjs` is the only file that needs Playwright, the repository's pinned browser-test dependency.

## Data and licence

`fixtures/minimal.json` holds Ines Calder's account, Tali's supervised account and the channels, videos and records the three example requests describe. `examples/task-data/` holds Joss Amari's own account for a separate run. `dev/build-fixtures.cjs` rebuilds both. `data/evaluation/` holds the 2025–2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs` from hand-written entries in `dev/dataset/` and a fixed random seed.

All channels, videos, transcripts, comments, people and viewing are invented; nothing was crawled, copied or adapted from YouTube or any other video site. Provenance is in `contribution/dataset.json` and each seed's `dataset.json`. There are no media assets. The reference screenshots under `kitewatch/evidence/` are captures of YouTube pages, used only to compare layouts; the evidence index says where each came from. Code and fixtures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `kitewatch/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. No other report was edited.

## Not claimed, and what remains

- No agent trials or model runs.
- No video files, audio, thumbnails or playback (`capabilities.resources: false`).
- The web page is local and single-account (the loopback Host binds one run); there is no reviewer console.
- The layout comparison is a structure measurement of five page states against live YouTube pages, not acceptance.
- No production deployment.
- Remaining:
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`);
  - the reviewer's acceptance of the YouTube Help pages that stand in for the signed-in History, Subscriptions, Home feed, Watch Later and supervision screens, as the proposal provides;
  - human review of realism, including the generated dataset, and of the invented channels, people and names.
