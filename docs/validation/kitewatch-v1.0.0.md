# Kitewatch 1.0.0: implementation and verification

Owner: @byshail. App `kitewatch` 1.0.0 under `apps/kitewatch/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.

- **Plan:** it implements the plan in [PR #253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253), `proposals/environment/kitewatch.md` at `b8f19fd73c0534c78ee67029bb9d7d674706db8e`.
- **Approval:** the assigned reviewer, Chenngzz, approved that plan for implementation on 2026-11-30 (`/approve-plan b8f19fd` at 21:27:34Z), with an approval review posted at 21:27:20Z that answers the proposal's three open questions and makes suggestions ([below](#approval-review-r1r9)). The proposal file is unchanged since that commit (blob `6bb78503c5087e04293dca3cd661903c55106176`).
- **Commits:** the package is at commit `13490c6`. It was built in eighteen commits and one merge of `main`:
  - `2838545`: package, frozen contracts and all seven workflows;
  - `7ecacab`: 2025-2026 evaluation dataset;
  - `cd8b7da`: business web page for the public Web Host;
  - `b7dcb7b`: lay out search and the watch page like the YouTube captures;
  - `2d18a4c`: full-height guide rail, hidden on watch pages;
  - `b70bb20`: merge of `main` at `a53babc`, whose Web Host serves an App's public folder;
  - `02c2f99`: original pictures, working position controls, Show more on the child's history, relative dates and the guide highlights;
  - `2a3c2bd`: the notifications panel under the bell, a pinned player on phones and larger playlist pictures;
  - `484755f`: messages as toasts instead of a status line, in-page messages when a page cannot load, and a not-found page;
  - `0281ef8`: the layout comparison with YouTube, in `apps/kitewatch/evidence/layout/`;
  - `8754b78`: no stray "null" after Tali's search results, and a browser-test scan for words of code where a value belongs;
  - `11d7b2c`: a tab icon (the kite mark, `gui/public/favicon.svg`), so installed Chrome asks for no missing `/favicon.ico`;
  - `57200c5`: a read asked again after a Host timeout or Core's lock answer, and a browser check that accepts a failed request only when it is recovered and listed;
  - `6239dd3`: a message when the background check fails, cleared by the next good re-read, so the page never implies it is current when it could not check;
  - `07aa119`: the five signed-in phone layout pairs, the signed-in reference pictures with YouTube's own interface text readable, and README corrections (19 routes, the top bar's Refresh and account);
  - `3efe9f3`: Home's ⋮ menu opens right under ⋮, or above it when the window has no room below, so it is always inside the window, with a browser check at 1360×900 and 390×844;
  - `ee0eeb7`: the bell's panel ends inside the window at phone width, and a browser check that the lowest ⋮ menu and the bell's panel open inside the window on every page at 1360×900 and 390×844;
  - `7c4cfc3`: the layout README names the package each change belongs to, and the bell check waits for the panel's rows and checks that See all is reachable at the end of its list;
  - `13490c6`: the guide is drawn from static data before any read, so a fresh load whose reads fail still shows it with its section marked (lesson 24), with a browser check at 1360×900 and 390×844; the saved YouTube pages are named as saved in Brave (lesson 25).

  The previous revision was pushed at `8fe5455` (package `2d18a4c`, hash `136fc3a17a44…`). This revision answers Chenngzz's implementation review of 2026-12-02 ([below](#implementation-review-of-2026-12-02)) in the commits from `02c2f99` to `13490c6`, and regenerates this report and its evidence in the next commit, which changes only `docs/validation/`.

This document records implementation evidence; it claims no acceptance.

Checked on 2026-12-02 (UTC) on macOS 27.2.1 (Darwin arm64) with Node 22.23.2 and 18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium. The evidence follows `docs/gui-standard.md`, `docs/submission-evidence.md` and `docs/review/app-implementation-checklist.md` on `main` at `4d815e7` (#348, merged 2026-12-02; the latter two are unchanged since `a53babc`). Versions, the package hash and every count below are in [kitewatch/index.json](kitewatch/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 53 passed, on both Node versions | A copy of `apps/kitewatch/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's event handling (the clock moves to the event's time before validation; a failed event rolls back). Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical. They cover T01–T16 with their controls, the clock rules for every write and event, and the dataset: counts and checksums, the fixture records it holds verbatim, consistency, realism and early clocks |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every package file byte-identical: fixtures, task data, schemas, `tools.json`, the contribution files and both evaluation seeds. `dev/build-pictures.cjs` rewrites `gui/public/img/` byte-identical |
| Public App verifier | 52 checks passed, on both ([node22](kitewatch/public-runtime.node22.json), [node18](kitewatch/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools, the published input and output of the 18 read tools, the Agent denied every Infra operation, history loading and rejection, a declared event with retry and conflict, reset, a separate run and a restarted process |
| CI job, reproduced | `kitewatch: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> a53babc…`, the command of the `public-runtime` job with the branch's base since `main` was merged; it selected `kitewatch` only (`full: false`) |
| Real-MCP walkthrough | 117 checks passed, 139 calls traced, on both ([node22](kitewatch/mcp-walkthrough.node22.json), [node18](kitewatch/mcp-walkthrough.node18.json)) | The three example requests over MCP from the smoke fixture, the example events, and T16's Core contracts: the Agent denied all seven Infra operations, replays, `idempotency_conflict`, `stale_version`, each event's rejections leaving data, version and clock unchanged, one activity row per committed write or event, policy constraints and reset. Joss's account runs in its own run. The last two checks are the clock rule over MCP ([below](#state-and-time)). Every call is joined to run, account, connection and request or event ID |
| Evaluation dataset over real MCP | 72 checks passed, on both ([node22](kitewatch/dataset-demo.node22.json), [node18](kitewatch/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads each seed in one `env.load_seed` request, Ines's of 564,194 bytes and Joss's of 459,658, under the 2,097,152-byte MCP line limit (`runtime/core/mcp.cjs` line 90). It queries Ines's seed early in 2025, at the dataset clock and at the end of 2026, Joss's at three clocks including his 18-month cutoff (R4), and a seed sliced from 2026-01-01 (R5, 402,244 bytes). Each request is 726 bytes longer than in the previous revision, because it carries the asset catalog, which now names the pictures' folder. Its last stage is the clock rule over MCP on the dataset |
| Web page in a browser | 174 checks over 161 steps in 29 sequences, on both ([evidence index](kitewatch/evidence/README.md), [report](kitewatch/evidence/report.json)) | `tests/browser.cjs` starts the Web Host of `main` at `a53babc` on the evaluation dataset and drives the real controls in Chromium 141.0.7390.37 (Playwright 1.56.1), with the browser in a non-Pacific zone. It covers W1–W7 with examples 1–3, the example events, an ordered core interaction per workflow (action, reload, MCP readback), every route by a direct visit, a reload, Back and Forward, every kind of visible control on 11 routes (196 used, 0 without a reaction), dates in two browser zones, a change made over MCP appearing without a click, Joss's separate run, a stale page, a lost response, a failed page load, not-found links and addresses, empty states, a read-only policy and a phone-size pass. A separate Agent MCP client on the same run confirms every step; events go through a separate Infra MCP client. Every page state (161, with 5,265 times) is scanned for UTC times and Kitewatch IDs, with no hits. 14 expected failures are provoked and recorded; there is no other script error or failed request. The Node 18 run is in a fresh clone at `13490c6`. The whole browser test also passed in installed Google Chrome 158.0.8127.107 (`--chrome`): 174 checks over 161 steps. Route sweep in installed Google Chrome 158.0.8127.107 (`channel: 'chrome'`, [`chrome-sweep.cjs`](kitewatch/evidence/chrome-sweep.cjs)): 15 addresses, every picture loaded, 0 failed requests, 0 console errors; on Home, 13/13 ⋮ menus (every one on the first screen, and one at the window's bottom edge) open inside the window |
| Dataset coverage | Ines: 538 distinct dates in 24 of 24 months ([coverage.json](kitewatch/coverage.json)); Joss: 509 in 24 of 24 ([coverage-joss.json](kitewatch/coverage-joss.json)) | `dev/coverage-report.cjs --json` over each delivered seed; details below |
| Repository suite | 22/22 stages passed, on both ([node22](kitewatch/reference-suite.node22.json), [node18](kitewatch/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 52 checks ([report](kitewatch/base-runtime.json)) | An unmodified export of `main` at `a53babc328865678d04ca6d971ae7e4e0a3273ca`, the branch's base since `main` was merged, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`; it selected `kitewatch` only |
| Local merge with current `main` | Passed, on Node 22 | `main` at `4d815e7` merged locally into `13490c6`; the merge changes `docs/app-contribution.md` and `docs/gui-standard.md` only. Results: business tests 53/53, the walkthrough's 117 checks, the dataset demo's 72 checks, the public verifier's 52 checks with the same package hash, the CI job command (kitewatch: PASS, selection {"full":false,"ids":["kitewatch"]}), the repository suite (22/22 stages passed) and the browser test (174 checks over 161 steps) |
| Layout comparison | Desktop 0.75 over 12 of 12 pairs, phone 0.88 over 9 of 9 (picture revision, `28c1c202`; `13490c6` and the earlier package: 0.70 and 0.69); complete, pass (package `2d18a4c`: 0.66 and 0.65 against the same references) ([layout README](../../apps/kitewatch/evidence/layout/README.md), [report](../../apps/kitewatch/evidence/layout/report/index.html), [phone report](../../apps/kitewatch/evidence/layout/phone/report/index.html)) | The unmodified `gui-layout-compare` skill measured the main page of every workflow except supervision on YouTube (the signed-in pages saved by the contributor, on the desktop and on YouTube's phone site; the public pages live) and on Kitewatch at 1360×900 and 390×844, and scored their structure from 0 to 1 against a pass mark of 0.50. Kitewatch's desktop side was measured at `484755f`, its phone side at `6239dd3`. Between `484755f` and `13490c6` the web page changes only in one line of the child search on the Supervision page, which no layout pair measures, in the tab icon (`gui/public/favicon.svg`, linked from `gui/index.html`), in how the page asks a read again after a Host timeout or Core's lock answer, and in the message shown when the background check fails, in where Home's ⋮ menu opens and in the bell panel's height at phone width (both always inside the window; the facts are taken with every menu and panel closed), and in the guide being drawn before any read, which shows on a page that cannot load (`git diff 484755f 13490c6 -- apps/kitewatch/gui`). Kitewatch's side was measured on `484755f` (desktop) and `6239dd3` (phone); measured again on `13490c6` the same way, `candidate.json` and `phone/candidate.json` are byte-identical to the committed files (`cmp`). Feedback, supervision, an empty watch history and phone notifications are N/A ([below](#implementation-review-of-2026-12-02)) |
| Package identity | `d8e362a92549620f34005c44a20532618d16aa5caa882d8298cbeae476d9087b` | The same package hash in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the browser report; git tree `38753aa2e31a4296cca290d7bcb91707d16e3545` |
| Human review | Pending | Realism of the channels, videos, transcripts, comments and viewing, including the generated dataset; that channels, people and names are fictional |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/kitewatch && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/kitewatch --output .artifacts/kitewatch.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a53babc328865678d04ca6d971ae7e4e0a3273ca
node apps/kitewatch/examples/mcp-walkthrough.cjs > .artifacts/kitewatch-walkthrough.json
node apps/kitewatch/examples/dataset-demo.cjs > .artifacts/kitewatch-dataset-demo.json
node apps/kitewatch/dev/coverage-report.cjs
npm test
```

The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/kitewatch/tests/browser.cjs --out .artifacts/kitewatch-web`, and `node docs/validation/kitewatch/evidence/extra-states.cjs --out .artifacts/kitewatch-extra` for the extra states of the evidence index. The layout comparison is re-run as its [README](../../apps/kitewatch/evidence/layout/README.md) says, with `PYTHONDONTWRITEBYTECODE=1` before each `python3` command (Python then writes no `__pycache__` into the package, which would change its hash). To use the page yourself, run `node apps/kitewatch/examples/web.cjs` (or `--account joss` for Joss's run) and open the printed link.

The package alone: copy `apps/kitewatch/` to an empty directory and run `npm test` and `npm run example` there. To check the generated files, run `node dev/build-fixtures.cjs`, `node dev/build-contracts.cjs` and `node dev/build-dataset.cjs` in a copy and compare it with the original. The independent check, from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a53babc328865678d04ca6d971ae7e4e0a3273ca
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

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1, with `"public": "gui/public"`) for the public Web Host of `main` at `a53babc`. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and its pictures and forwards only the Agent tools the run's policy allows. The pages follow YouTube:
  - Home as a grid of video pictures with each video's ⋮ menu (Not interested, Don't recommend channel) and a reason line;
  - search results with filter chips, a snippet and the chapter strip; a channel's Videos with Latest and Oldest;
  - the watch page: the video's picture with the position, the current chapter and a disabled Play (no playback); the title, the channel row with Subscribe and Save, the description with the Chapters strip, "In this video" with Chapters and Transcript tabs, and the comments. Chapter cards, transcript times and the position slider move the position, which the address keeps;
  - Subscriptions with each channel's notice level; the notifications panel under the bell, with See all opening the Notifications page; History by day with Pause, auto-delete and Delete a range; Playlists with Watch Later first and the Save dialog; Supervision for Tali, with Show more on her history;
  - the guide as a full-height rail on the left, marking the section of the page; watch pages hide it, as YouTube's do, and a ☰ button opens it over the page.

  Pictures (from 2026-12-05: Commons photographs, JPEG video, channel and commenter pictures from `dev/collect-pictures.cjs`; at `13490c6` they were original SVG artwork from `dev/build-pictures.cjs`), shown as `<img>` with the record's title or name as `alt`. Ages read like YouTube's ("4 days ago"), from the run clock that `kitewatch.account.get` returns, with the full time in the account's IANA zone on hover; no Kitewatch ID appears on the page. Like Lyra, the page re-reads the account's version every 3 seconds while idle and on window focus, and re-renders in place when anything changed elsewhere.
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is refused with a message that stays, and the page reloads the current state under it; a lost response is resent once at once with the same request and applied once. Destructive actions ask to confirm, with Cancel. Messages show only when something happens, as a toast at the bottom left: a confirmation hides after 4 seconds, an error or refusal stays until dismissed. A page that cannot load says so in the page with Retry, and an address that is no page shows Not found. Under a read-only policy the write controls are hidden and the Host refuses write tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`, for Ines's account or (`--account joss`) Joss's own account.
- **Evidence.** [`kitewatch/evidence/README.md`](kitewatch/evidence/README.md) follows `docs/submission-evidence.md` §1:
  - the implementation identifiers and an evidence index with the layout score of each workflow's pairs;
  - 21 reference pairs (12 desktop, 9 phone): the YouTube page and the Kitewatch page in the same state at the same viewport (the transcript pair is the one stated exception), with each one's source, capture time and blurring;
  - reference pictures of YouTube's Save dialog, its "Pause watch history" confirmation, its History with watch history paused and its page for a video that does not exist, each beside Kitewatch's own;
  - the N/A pairs with their reasons and the alternatives proposed;
  - every error, empty and read-only state the proposal lists, with where it is shown or why the page cannot reach it;
  - the core interactions, the expected failures, the routes and controls;
  - an ordered sequence of action, expected and observed result for each step, with a screenshot.

  The YouTube references come from the layout comparison ([below](#implementation-review-of-2026-12-02)). Every published YouTube picture blurs every third-party picture and every person's name outside video titles (titles stay readable, as the blur rule asks, even where one names its creator). On the signed-in pages everything the account shows is blurred (its history, subscriptions, playlists and notifications, every picture, and the account's name, avatar and menu), while YouTube's own menus, buttons and headings stay readable. The signed-in pages were saved as MHTML in the contributor's own account; the MHTML files are not published.
- **Outcomes by layer.** GUI: 174 browser checks, on both Node versions. MCP: the verifier's 52 checks, the walkthrough's 117 and the dataset demo's 72. Business: 53 tests. Layout: desktop 0.70 over 12 pairs, phone 0.69 over 9 at 13490c6 (0.75 and 0.88 after the picture revision of 2026-12-05).

## Implementation review of 2026-12-02

Chenngzz reviewed `8fe5455` on 2026-12-02 ([review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7337581920)) and requested changes to the GUI evidence and the pictures, under the GUI standard (#348). This revision answers every Must fix and Should fix item; the reply on the PR goes through them one by one.

| Review item | What changed | Evidence |
| --- | --- | --- |
| Must fix 1: real YouTube pages, not Help articles | Home, Subscriptions, the notifications panel, History, Playlists and Watch Later were saved as MHTML in the contributor's own account and measured from those files, and at 390×844 the same pages of YouTube's phone site except notifications (the phone site has no bell, and its notifications address opens an empty page); the search results, a channel's Videos tab, the watch page (as it opens, with its transcript, and with its comments) and a public playlist were captured live, signed out. YouTube's Save dialog, its "Pause watch history" confirmation, its History with watch history paused and its page for a video that does not exist are reference pictures beside Kitewatch's own. Feedback, supervision, an empty watch history and phone notifications are N/A, with the reasons in the table below | [Reference pairs](kitewatch/evidence/README.md#reference-pairs), [dialog and error references](kitewatch/evidence/README.md#dialog-and-error-references), [N/A](kitewatch/evidence/README.md#na-pairs) |
| Must fix 2: a layout pair for the main page of every workflow except Supervision (W6), which is N/A (Must fix 1) | 12 desktop pairs over 10 YouTube pages and 9 of Kitewatch's 11 routes, and 9 phone pairs over 9 pages and 8 routes. The README gives the average per pair and per page | The table below; [layout README](../../apps/kitewatch/evidence/layout/README.md) |
| Must fix 3: picture files | Superseded on 2026-12-05 (the drawn pictures were not accepted): 746 Commons photographs (658 video, 40 channel, 48 commenter pictures) with credits, collected by `dev/collect-pictures.cjs` and served from `gui/public`; at `13490c6`: 1,732 SVG pictures from `dev/build-pictures.cjs` | App README, [Pictures](../../apps/kitewatch/README.md#pictures) |
| Must fix 4: the child's history stops at 200 rows | Show more; the browser test checks all 215 of Tali's rows | Route checks (P1) |
| Must fix 5: elements that look like controls but do nothing | Chapter cards, transcript times and the position slider move the position; Play is disabled with its reason; every kind of visible control on 11 routes is used and must react | [C1](kitewatch/evidence/README.md#core-interactions), [routes and controls](kitewatch/evidence/README.md#routes-controls-and-limits) |
| Should fix 1: relative dates | "4 days ago" from the run clock (`virtual_now` on `kitewatch.account.get`), the full time on hover; checked against the clock and in two browser zones | P3 |
| Should fix 2: the layout folder | Moved to `apps/kitewatch/evidence/layout/`; the old folder under `docs/validation/` is removed | [layout README](../../apps/kitewatch/evidence/layout/README.md) |
| Should fix 3: the measurement scripts | The skill's scripts are unmodified; every preprocessing step is in committed scripts under `capture/`; the committed facts reproduce every result byte for byte | Layout README |
| Should fix 4: 390×844 references | 9 pages at 390×844: search, channel, watch page and playlist live, and Home, Subscriptions, History, Playlists and Watch later from YouTube's phone site, saved by the contributor signed in. Phone notifications is N/A: the phone site has no bell, and its notifications address opens an empty page | [Reference pairs](kitewatch/evidence/README.md#reference-pairs) |
| Should fix 5: screenshot size | JPG screenshots: `kitewatch/evidence/` is 14.2 MB in 174 files, against 21.7 MB of PNG files before | This folder |
| Should fix 6: data volume | Unchanged; it awaits the reviewer's decision. The counts and reasons are under "Planned against delivered" in [Evaluation dataset and clock cutoff](#evaluation-dataset-and-clock-cutoff) | This report; the App README |
| Should fix 7: guide highlights | Search results and watch pages mark no guide item; a channel marks Subscriptions only when the account subscribes to it | [Extra states](kitewatch/evidence/README.md#error-empty-and-read-only-states), step 3 |

Beyond the list, section 1's sixth difference is answered too: the status line under the top bar is gone, and messages show as toasts only when something happens.

**Merge with `main`.** `main` at `a53babc` is merged into the branch (`b70bb20`), because its Web Host serves an App's public folder, which the pictures need. `main` has since moved to `4d815e7`, which changes `docs/app-contribution.md` and `docs/gui-standard.md` only. Merged into `13490c6`, it changes no other file, and the checks and the browser test pass on the merged tree ([Evidence](#evidence)).

**Added after approval.** The GUI standard asks that GUI work added to an approved proposal is recorded against the approval baseline. Against the approved proposal at `b8f19fd`, this round adds, at the review's request:
- **Pictures:** the proposal had none ("no thumbnails"). They were original artwork from a generator at `13490c6`; since 2026-12-05 they are Commons photographs, and `contribution/assets.catalog.json` names their folder, collector and checker in a `kitewatch.pictures` extension.
- **`virtual_now` on `kitewatch.account.get`:** the read also returns the run clock, so the page can show ages like YouTube's. The output schema in `tools.json` gains the field. No other tool, rule, event or data changed.
- **The notifications panel** under the bell, as on YouTube.
- **Messages as toasts,** in-page messages with Retry when a page cannot load, and a Not found page for an address that is no page.
- **Working position controls** in place of the static player bar.
- **The layout comparison** in `apps/kitewatch/evidence/layout/`, with its Python capture scripts, which the package does not run.

The maintainer has yet to record this added GUI work.

**Layout comparison.** All four packages scored against the same reference facts, on the same pairs. The YouTube public pages were measured at 2026-12-02T12:18:14Z and the signed-in pages from the contributor's MHTML files (desktop saved 2026-12-02, phone 2026-12-03). Kitewatch's desktop side was measured on `484755f` at 2026-12-02T14:06:14Z, its phone side on `6239dd3` at 2026-12-03T04:55:11Z, and the earlier packages' five signed-in phone pages on 2026-12-03. Between `484755f` and `13490c6` the web page changes only in one line of the child search on the Supervision page, which no layout pair measures, in the tab icon (`gui/public/favicon.svg`, linked from `gui/index.html`), in how the page asks a read again after a Host timeout or Core's lock answer, and in the message shown when the background check fails, in where Home's ⋮ menu opens and in the bell panel's height at phone width (both always inside the window; the facts are taken with every menu and panel closed), and in the guide being drawn before any read, which shows on a page that cannot load (`git diff 484755f 13490c6 -- apps/kitewatch/gui`). Kitewatch's side was measured on `484755f` (desktop) and `6239dd3` (phone); measured again on `13490c6` the same way, `candidate.json` and `phone/candidate.json` are byte-identical to the committed files (`cmp`). The last column is Kitewatch as committed.

| Pair | `2d18a4c` | `02c2f99` | `2a3c2bd` | **`13490c6`** |
| --- | ---: | ---: | ---: | ---: |
| channel | 0.84 | 0.83 | 0.83 | **0.84** |
| comments | 0.79 | 0.79 | 0.79 | **0.79** |
| history | 0.50 | 0.50 | 0.50 | **0.50** |
| home | 0.81 | 0.82 | 0.82 | **0.82** |
| notifications | 0.38 | 0.38 | 0.63 | **0.63** |
| playlist | 0.64 | 0.64 | 0.73 | **0.73** |
| playlists | 0.71 | 0.71 | 0.71 | **0.72** |
| search | 0.64 | 0.64 | 0.64 | **0.64** |
| subscriptions | 0.67 | 0.67 | 0.67 | **0.67** |
| transcript | 0.79 | 0.79 | 0.79 | **0.79** |
| watch | 0.60 | 0.60 | 0.60 | **0.60** |
| watch-later | 0.56 | 0.56 | 0.66 | **0.67** |
| **desktop average** | 0.66 | 0.66 | 0.70 | **0.70** |
| phone: channel | 0.63 | 0.63 | 0.63 | **0.63** |
| phone: history | 0.60 | 0.60 | 0.60 | **0.60** |
| phone: home | 0.87 | 0.87 | 0.87 | **0.86** |
| phone: playlist | 0.74 | 0.76 | 0.84 | **0.85** |
| phone: playlists | 0.76 | 0.76 | 0.76 | **0.76** |
| phone: search | 0.83 | 0.83 | 0.83 | **0.83** |
| phone: subscriptions | 0.30 | 0.30 | 0.30 | **0.30** |
| phone: watch | 0.38 | 0.38 | 0.38 | **0.47** |
| phone: watch-later | 0.76 | 0.79 | 0.87 | **0.87** |
| **phone average** | 0.65 | 0.66 | 0.68 | **0.69** |

- **Complete:** both runs are complete and pass; every expected pair is scored.
- **At or below the pass mark,** each explained beside the pair in the layout README:
  - phone subscriptions, 0.30: YouTube's phone site lists subscriptions as plain rows of a picture and a name, which the skill counts as neither cards nor list rows; Kitewatch shows each subscription as a card with its date, notice level and Unsubscribe;
  - phone watch, 0.47: Kitewatch has no related videos, which carry most of YouTube's pictures there; the approved proposal puts the transcript in that place;
  - history, 0.50: YouTube adds a shelf of Shorts among the rows, which Kitewatch, with no Shorts, does not have.
- **The transcript pair** is not in the same state on both sides: Kitewatch's watch page opens with its transcript unfiltered (the watch pair shows it), so the transcript pair shows it searched for "scraper" (example request 2) beside YouTube's transcript as opened, unfiltered.
- **What the score is:** it supports the layout review; it is not App acceptance.

**N/A, left out of both lists.** The same table, word for word, is in the evidence index, the layout README and the reply:

| Kitewatch page | Why there is no YouTube pair | Alternative proposed to the reviewer |
| --- | --- | --- |
| Feedback (`#/feedback`) | YouTube has no page that lists single "Not interested" or "Don't recommend channel" choices. They can only be cleared all at once, in Google's My Activity. | The Home pair, where the ⋮ menu with both choices is, the menu open in the GUI evidence (E1 step 2), and the sequences W4 and C4. |
| Supervision (`#/supervision`) | The contributor manages no supervised (family) account, so the parent's settings page cannot be opened. | The YouTube Help article on supervised accounts, kept as labelled context only and never as a pair, as the proposal names it, and the sequences E3, W6 and C6. |
| Empty watch history (`#/history` with no rows) | YouTube shows an empty watch history only for an account that has never watched anything. Signed out, the page is a sign-in prompt, not an empty history. The contributor's account has a history, and clearing it would delete it. Kitewatch's empty state is S4 step 1. | Kitewatch's empty History in S4 step 1. The paused History has a YouTube reference beside Kitewatch's ("Dialog and error references" in the GUI evidence index). |
| Phone: Notifications (`#/notices` at 390×844) | YouTube's phone site has no bell in its top bar, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). | Kitewatch's Notifications page at 390×844 in M1 step 8 (m1-08.jpg), and the desktop notifications pair, which is scored (the bell's panel over the page). |


## Layout update (2026-12-01)

Before the review, the guide became a full-height rail, hidden on watch pages (`2d18a4c`). It was measured with five pairs of the search and watch pages: 0.77, against 0.69 for the previous package. Those files were in `docs/validation/kitewatch/evidence/layout/` at `8fe5455` ([README](https://github.com/byshail/Personal-Agents-Last-Exam/blob/8fe5455a9dd09a34ff22645ac37daf4aff4cf859/docs/validation/kitewatch/evidence/layout/README.md)). They are replaced by `apps/kitewatch/evidence/layout/`, which also scores `2d18a4c` against this round's references (0.66 desktop).

## Plan and implementation

Everything in the plan is implemented:
- 32 Agent operations (18 reads, 14 writes) and the five incoming events;
- the state and lifecycle rules, the notice rule and the feed rule;
- the smoke fixture for Ines's account, and task data for Joss's own account;
- evidence for the three example requests;
- the evaluation dataset with its generator, coverage report and demo;
- the business web page with its reference comparisons and browser test, and, after the review, its pictures and layout comparison.

The README has the operation list, the rules, the event payloads and the data a Task can use for each workflow.

Where the implementation adds to the plan's wording:

- **Expired rows load** and are hidden on read (R4), against the proposal's line 48.
- **The clock** follows the proposal, with the write rules and strict exceptions [above](#state-and-time).
- **Search** is case- and accent-insensitive, and each query word must match the start of a word; transcript search matches whole words. There is no ranking or stemming.
- **Writes** that change an existing object take it as `id` and the fields to change as `patch`, and every write returns a receipt naming the object and its new object version.

## Package boundary

The package imports only Node built-ins and its own files. `service.cjs` is the provided launcher; nothing under `src/` loads the runtime. The optional diagnostics hook (`src/diagnostics.cjs`) passes counts to Infra's log and cannot change business results or throw. `tests/schema-validator.cjs` is a byte-identical copy of the public `runtime/contracts/schema-validator.cjs`. The walkthrough, the dataset demo, the web launcher (`examples/web.cjs`) and the browser test (`tests/browser.cjs`) find the runtime in the checkout, or through `PALE_RUNTIME_ROOT`. Only `apps/kitewatch/` and this report are added; no registry or runtime file is changed (the branch merges `main`, whose runtime it uses unchanged). At `13490c6` the package was 12,998,638 bytes of tracked files; after the picture revision it is 41,649,341 bytes (the 746 photographs are about 33 MB): the two evaluation seeds, the pictures in `gui/public/img/` and the layout comparison in `evidence/layout/`, whose Python capture scripts the package does not run. The web page runs on the unmodified public Web Host (`runtime/web/server.cjs`); `tests/browser.cjs` is the only package file that needs Playwright, the repository's pinned browser-test dependency.

## Data and licence

`fixtures/minimal.json` holds Ines Calder's account, Tali's supervised account and the channels, videos and records the three example requests describe. `examples/task-data/` holds Joss Amari's own account for a separate run. `dev/build-fixtures.cjs` rebuilds both. `data/evaluation/` holds the 2025–2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs` from hand-written entries in `dev/dataset/` and a fixed random seed.

All channels, videos, transcripts, comments, people and viewing are invented; nothing was crawled, copied or adapted from YouTube or any other video site. Provenance is in `contribution/dataset.json` and each seed's `dataset.json`. The pictures in `gui/public/img/` are Wikimedia Commons photographs (from 2026-12-05; at `13490c6` they were original drawings), each under its own licence (CC0, public domain, CC BY or CC BY-SA, in `credits.json`); nothing is taken from YouTube. The YouTube pictures under `kitewatch/evidence/` and `apps/kitewatch/evidence/layout/` are blurred captures, used only to compare layouts; the evidence index and the layout README say where each came from. Code and fixtures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `kitewatch/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. The browser test's screenshots were converted from PNG to JPG, and `kitewatch/evidence/report.json` names the JPG files. No other report was edited.

## Not claimed, and what remains

- No agent trials or model runs.
- No video files, audio or playback (`capabilities.resources: false`); the pictures are page files, not Agent assets.
- The web page is local and single-account (the loopback Host binds one run); there is no reviewer console.
- The layout comparison is a structure measurement against YouTube pages that supports the layout review; it is not acceptance.
- No production deployment.
- Remaining:
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`);
  - the reviewer's agreement on the N/A pairs (feedback, supervision, an empty watch history, phone notifications) and their proposed alternatives;
  - the reviewer's decision on the data volume against the proposal (Should fix 6);
  - the maintainer's record of the GUI work added after approval;
  - human review of realism, including the generated dataset, and of the invented channels, people and names.

## Revision of 2026-12-05

The picture revision (`28c1c202`) answers the GUI review at `6be0e10`: real Commons photographs with credits in place of the drawn pictures, the three low layout pairs raised and the marked pairs checked. Its evidence is described in [the GUI evidence index](kitewatch/evidence/README.md#revision-of-2026-12-05-real-pictures-three-layout-pairs): the browser test passes (174 checks, 161 steps), the layout comparison passes (desktop 0.75, phone 0.88), and the runtime, dataset and MCP runs above were not repeated because the data, tools and runtime did not change. This document's earlier sections describe `13490c6`. It claims no acceptance.
