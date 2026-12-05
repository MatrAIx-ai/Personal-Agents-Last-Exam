# Kitewatch web page: GUI evidence

Kitewatch's plan was approved on [#253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253) (`/approve-plan b8f19fd`, 2026-11-30). The approved proposal has a "Web page plan": each core workflow gets a page laid out like the YouTube page it follows, "the same information in the same places, read the way a YouTube viewer reads it, under Kitewatch's own name and look." This round answers Chenngzz's implementation review of 2026-12-02 ([review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7337581920)). The evidence follows the GUI standard, [`docs/gui-standard.md`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c/docs/gui-standard.md) on `main` at `4d815e7` (#348), and [`docs/submission-evidence.md` §1](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c/docs/submission-evidence.md#1-gui-reference-implementation-and-workflow-sequence) and the review checklist on `main` at the same commit (both unchanged since `a53babc`). This index gives the YouTube pages paired with the Kitewatch pages in the same state, the layout score of each pair, the ordered sequence for each core workflow and for the error, empty and read-only states, the core interactions, the expected failures, and the test that produced each step. The page and its use are described in the App README's [Web page](../../../../apps/kitewatch/README.md#web-page) section.

## Revision of 2026-12-05: real pictures, three layout pairs

This revision answers Chenngzz's GUI review of 2026-12-05 (commit `6be0e10`): the pictures were drawn, three layout pairs scored below the pass mark, and the tool marked 15 pairs "more alike another reference page".

- **What was regenerated, on `28c1c202`:**
  - the browser test, 174 checks over 161 steps, PASS (`report.json` and the screenshots of this folder, each step's JPG replaced);
  - the extra states (`extra-states.json`) and the route sweep (`chrome-sweep.json`), both PASS;
  - the layout comparison, in `apps/kitewatch/evidence/layout/` (desktop 0.75, phone 0.88, every pair above 0.60; the three named pairs now 1.00, 0.93 and 0.65, before 0.30, 0.47 and 0.50).
- **What was not regenerated, and still describes `13490c6`:** `base-runtime.json`, `public-runtime.node18.json` and `.node22.json`, `reference-suite.node18.json` and `.node22.json`, `dataset-demo.*.json`, `mcp-walkthrough.*.json`, `coverage*.json` and `index.json`, and the prose of `../kitewatch-v1.0.0.md` above its revision section. The data, the tools and the runtime did not change in this revision, only the web page, its pictures and its evidence, so these runs are not repeated. Nothing in the repository's CI compares them with the package hash.
- **Notifications pair:** its YouTube reference was saved again on 2026-12-05 (the Home feed with the bell's panel open) and the pair rose from 0.63 to 0.79; only that reference changed.
- **Not run:** the Node 18 runs, and the whole browser test in installed Chrome.
- **Pictures replaced after these runs:** after the browser run, the extra states, the route sweep and the layout run, a re-audit had 6 more pictures replaced (brands or readable text). The screenshots in this folder and the layout report's pictures were taken before that, so they may still show some of the replaced photographs; no page code or test changed.
- **The data review** the reviewer has deferred (2025-01 to 2026-12 coverage, a real anchor around November 2026) is not part of this revision.

## Implementation under test

| Item | Value |
| --- | --- |
| App package commit | `28c1c202af38a868ab45c38cc54cd3823bb0a01c` (tree clean: yes), the picture revision of 2026-12-05. The documents and JSON files in `docs/validation/` that this revision did not regenerate still describe `13490c6` (listed in the revision section below). |
| Package SHA-256 | `d6afe0ee67e461d8dbd448bd430d20ddc466f61e11aa5942a510908a98f1a903` |
| Host | `runtime/web/server.cjs` of `main` at `a53babc`, merged into the branch (`b70bb20`). It serves the page's pictures from the package's public folder (`"public": "gui/public"` in `contribution/gui.json`). `main` has since moved to `4d815e7`, which changes two documents only; the browser test also passes on that merge (validation report, "Local merge with current `main`"). |
| Browser | Chromium 159.0.8154.6 (Playwright's bundled build), driven by Playwright 1.65.2 on Node v22.23.5, run 2026-12-05 from 03:31:04Z to 03:36:24Z. The earlier round ran Chromium 141 with Playwright 1.56.1; this run used the newest Playwright, not the 1.56 pin. |
| Viewports | Desktop 1360×900; phone 390×844. Every screenshot below is a JPG of the window at that size. |
| Browser time zone | `Asia/Kolkata`, so that times shown in the account's zone (`America/Los_Angeles`) cannot come from the browser's zone. Every page state is scanned for UTC times and Kitewatch IDs (161 states, 0 hits). |
| Data and clock | The evaluation dataset (`apps/kitewatch/data/evaluation/`, fully synthetic), loaded through Infra `env.load_seed` by `apps/kitewatch/examples/web.cjs`: Ines Calder's account with Tali's supervised account, and Joss Amari's own account (`data/evaluation/joss/`) in a separate run. The pictures are Commons photographs, JPEG files in `apps/kitewatch/gui/public/img/` collected by `dev/collect-pictures.cjs` and credited in `credits.json`.|
| Runs | `browser-kitewatch-a` (ines, sandbox, clock 2026-11-25T09:00:00-08:00), `browser-kitewatch-early` (ines, sandbox, clock 2025-01-02T12:00:00-08:00), `browser-kitewatch-joss` (joss, sandbox, clock 2026-11-24T19:00:00-08:00), `browser-kitewatch-read-only` (ines, scenario, read tools only, clock 2026-11-24T19:00:00-08:00), `browser-kitewatch-gui-checks` (ines, sandbox, clock 2026-11-25T09:00:00-08:00); one account instance each, all synthetic |
| Installed Chrome | The whole browser test in installed Chrome (`--chrome`) was **not repeated** at this revision: its last full result is the PASS at `13490c6` (174 checks, Google Chrome 158.0.8127.107). The route sweep was repeated on the final commit in installed Google Chrome 158.0.8127.108 (`channel: 'chrome'`), on a fresh run (`node apps/kitewatch/examples/web.cjs --port 4526`): 15 addresses, every picture loaded (836 of 836). |
| Layout comparison | **Current (revision of 2026-12-05):** both sides measured on the picture revision (`apps/kitewatch/evidence/layout/`): desktop 0.75, phone 0.88. **Earlier round, kept for history:** the unmodified `gui-layout-compare` skill against YouTube, Kitewatch's desktop side at package `484755f`, its phone side at `6239dd3` (0.70 and 0.69). Between `484755f` and `13490c6` the web page changes only in one line of the child search on the Supervision page, which no layout pair measures, in the tab icon (`gui/public/favicon.svg`, linked from `gui/index.html`), in how the page asks a read again after a Host timeout or Core's lock answer, and in the message shown when the background check fails, in where Home's ⋮ menu opens and in the bell panel's height at phone width (both always inside the window; the facts are taken with every menu and panel closed), and in the guide being drawn before any read, which shows on a page that cannot load (`git diff 484755f 13490c6 -- apps/kitewatch/gui`). Kitewatch's side was measured on `484755f` (desktop) and `6239dd3` (phone); measured again on `13490c6` the same way, `candidate.json` and `phone/candidate.json` are byte-identical to the committed files (`cmp`). Desktop 0.70 over 12 of 12 pairs, phone 0.69 over 9 of 9; both runs complete, pass ([layout README](../../../../apps/kitewatch/evidence/layout/README.md)). The score supports the layout review; it is not App acceptance. |
| Result | PASS: 174 checks over 161 steps in 29 sequences ([report.json](report.json)) |

Reproduce from the repository root (with Playwright 1.56.x and its Chromium installed):

```sh
node apps/kitewatch/tests/browser.cjs --out .artifacts/kitewatch-web
node docs/validation/kitewatch/evidence/extra-states.cjs --out .artifacts/kitewatch-extra
node docs/validation/kitewatch/evidence/chrome-sweep.cjs . 4526 .artifacts/chrome-sweep.json --chrome --no-forbidden
# This folder holds a copy of the first command's output: report.json and the screenshots, converted from PNG to JPG (quality 75) to keep the folder small; report.json names the JPG files.
# The layout comparison is reproduced as its README says (apps/kitewatch/evidence/layout/README.md).
# Kitewatch's layout facts on this package, compared with the committed ones (cmp), as the evidence index states.
# (PYTHONDONTWRITEBYTECODE=1: Python writes no __pycache__ into the package, which would change its hash.)
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/kitewatch.py .artifacts/kw-facts/candidate.json --shots .artifacts/kw-facts/shots/app --port 4540
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/kitewatch.py .artifacts/kw-facts/phone/candidate.json --shots .artifacts/kw-facts/phone/shots/app --phone --port 4542
# then rename each page's "shot" as capture/finish.py does (report/shots/app-<sha256(page NUL shot)>.jpg), write the file with indent 1, and:
cmp .artifacts/kw-facts/candidate.json apps/kitewatch/evidence/layout/candidate.json
cmp .artifacts/kw-facts/phone/candidate.json apps/kitewatch/evidence/layout/phone/candidate.json
```

## Evidence index

Each row is one sequence of the browser test. The reference column pairs a YouTube page with the Kitewatch page in the same state and at the same viewport; the layout column links that pair in the layout report with its score.

| Workflow / requirement | Scope | Reference pair (YouTube ↔ Kitewatch) | Layout | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Example 1: get the nephew’s weekend viewing out of the recommendations, keep Ines’s own rows | Required (example request 1; proposal tests T05, T08) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home); [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions); [YouTube](reference-history.jpg) ↔ [Kitewatch](kitewatch-history.jpg) (history) | [home 0.82 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#home); [subscriptions 0.67 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#subscriptions); [history 0.50 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#history) | [E1](#e1-example-1-get-the-nephews-weekend-viewing-out-of-the-recommendations-keep-iness-own-rows) (11 steps) | Browser test E1: the feed equals `kitewatch.feed.get` in order and reasons; feedback, subscriptions and history confirmed over MCP; business tests T05, T08 | N/A: no App dependencies | N/A | Passed |
| Example 2: find the card scraper explanations in this week’s Watch Later and move them to Shop techniques | Required (example request 2; proposal tests T01, T10) | [YouTube](reference-playlists.jpg) ↔ [Kitewatch](kitewatch-playlists.jpg) (playlists); [YouTube](reference-watch-later.jpg) ↔ [Kitewatch](kitewatch-watch-later.jpg) (watch-later); [YouTube](reference-transcript.jpg) ↔ [Kitewatch](kitewatch-transcript.jpg) (transcript); [YouTube](reference-playlist.jpg) ↔ [Kitewatch](kitewatch-playlist.jpg) (playlist) | [playlists 0.72 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#playlists); [watch-later 0.67 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#watch-later); [transcript 0.79 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#transcript); [playlist 0.73 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#playlist) | [E2](#e2-example-2-find-the-card-scraper-explanations-in-this-weeks-watch-later-and-move-them-to-shop-techniques) (8 steps) | Browser test E2: transcript matches equal `kitewatch.videos.transcript` and sit under their chapter headings; playlist order from `kitewatch.playlists.get`; business tests T01, T10 | N/A: no App dependencies | N/A | Passed |
| Example 3: Tali sees only her school’s channels; what she watched yesterday | Required (example request 3; proposal test T12) | N/A: the contributor manages no supervised account; the YouTube Help article is kept as labelled context only ([context](context-youtube-help-supervised.png)) | N/A (no YouTube page; see "N/A pairs") | [E3](#e3-example-3-tali-sees-only-her-schools-channels-what-she-watched-yesterday) (4 steps) | Browser test E3: settings from `kitewatch.supervision.get`; the check from `kitewatch.supervision.check`; rows from `kitewatch.supervision.history`; business test T12 | N/A: no App dependencies | N/A | Passed |
| Comment on Card scraper basics, reply, and delete a comment with its replies | Required (proposal tests T14, T15) | [YouTube](reference-comments.jpg) ↔ [Kitewatch](kitewatch-comments.jpg) (comments) | [comments 0.79 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#comments) | [W7](#w7-comment-on-card-scraper-basics-reply-and-delete-a-comment-with-its-replies) (2 steps) | Browser test W7: comments from `kitewatch.comments.list` and `kitewatch.comments.thread`; business tests T14, T15 | N/A: no App dependencies | N/A | Passed |
| Example events applied through Infra appear after a reload | Required (the example events; proposal tests T03, T14, T16) | [YouTube](reference-watch.jpg) ↔ [Kitewatch](kitewatch-watch.jpg) (watch); [YouTube](reference-notifications.jpg) ↔ [Kitewatch](kitewatch-notifications.jpg) (notifications) | [watch 0.60 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#watch); [notifications 0.63 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#notifications) | [EV](#ev-example-events-applied-through-infra-appear-after-a-reload) (8 steps) | Infra `env.apply_event` for each example event, then the page after a reload; business tests T03, T14, T16 | N/A: no App dependencies | N/A | Passed |
| Search, a channel’s videos and a watch page | Required (proposal tests T01, T02) | [YouTube](reference-search.jpg) ↔ [Kitewatch](kitewatch-search.jpg) (search); [YouTube](reference-channel.jpg) ↔ [Kitewatch](kitewatch-channel.jpg) (channel); [YouTube](reference-watch.jpg) ↔ [Kitewatch](kitewatch-watch.jpg) (watch); [YouTube](reference-transcript.jpg) ↔ [Kitewatch](kitewatch-transcript.jpg) (transcript) | [search 0.64 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#search); [channel 0.84 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#channel); [watch 0.60 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#watch); [transcript 0.79 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#transcript) | [W1](#w1-search-a-channels-videos-and-a-watch-page) (6 steps) | Browser test W1: results and chapter strips equal `kitewatch.videos.search` and `kitewatch.videos.get`; the channel equals `kitewatch.channels.get`; business tests T01, T02 | N/A: no App dependencies | N/A | Passed |
| Subscribe, change the notice level, read notifications | Required (proposal tests T03, T04) | [YouTube](reference-channel.jpg) ↔ [Kitewatch](kitewatch-channel.jpg) (channel); [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions); [YouTube](reference-notifications.jpg) ↔ [Kitewatch](kitewatch-notifications.jpg) (notifications) | [channel 0.84 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#channel); [subscriptions 0.67 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#subscriptions); [notifications 0.63 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#notifications) | [W2](#w2-subscribe-change-the-notice-level-read-notifications) (2 steps) | Browser test W2: `kitewatch.subscriptions.list`; business tests T03, T04 | N/A: no App dependencies | N/A | Passed |
| Pause and resume history, change auto-delete, delete a range | Required (proposal tests T05–T07) | [YouTube](reference-history.jpg) ↔ [Kitewatch](kitewatch-history.jpg) (history) | [history 0.50 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#history) | [W3](#w3-pause-and-resume-history-change-auto-delete-delete-a-range) (7 steps) | Browser test W3: `kitewatch.account.get` and `kitewatch.history.list`; business tests T05–T07 | N/A: no App dependencies | N/A | Passed |
| Not interested on a feed video, then undo it on Feedback | Required (proposal tests T08, T09) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home). The Feedback page has no YouTube counterpart (N/A, below) | [home 0.82 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#home) | [W4](#w4-not-interested-on-a-feed-video-then-undo-it-on-feedback) (2 steps) | Browser test W4: `kitewatch.feedback.list` and `kitewatch.feed.get`; business tests T08, T09 | N/A: no App dependencies | N/A | Passed |
| Create a playlist, reorder and remove items, edit it, delete it | Required (proposal tests T10, T11) | [YouTube](reference-playlists.jpg) ↔ [Kitewatch](kitewatch-playlists.jpg) (playlists); [YouTube](reference-playlist.jpg) ↔ [Kitewatch](kitewatch-playlist.jpg) (playlist); [YouTube](reference-watch-later.jpg) ↔ [Kitewatch](kitewatch-watch-later.jpg) (watch-later) | [playlists 0.72 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#playlists); [playlist 0.73 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#playlist); [watch-later 0.67 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#watch-later) | [W5](#w5-create-a-playlist-reorder-and-remove-items-edit-it-delete-it) (6 steps) | Browser test W5: `kitewatch.playlists.get` order and privacy; business tests T10, T11 | N/A: no App dependencies | N/A | Passed |
| Block and unblock a channel, change the level and back, search as Tali | Required (proposal tests T12, T13) | N/A: the contributor manages no supervised account; the YouTube Help article is kept as labelled context only ([context](context-youtube-help-supervised.png)) | N/A (no YouTube page; see "N/A pairs") | [W6](#w6-block-and-unblock-a-channel-change-the-level-and-back-search-as-tali) (4 steps) | Browser test W6: `kitewatch.supervision.get` and `kitewatch.videos.search` with `as_supervised_id`; business tests T12, T13 | N/A: no App dependencies | N/A | Passed |
| Stale page after an independent update: the conflict is shown and the page reloads | Required (proposal: the stale sequence) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S1](#s1-stale-page-after-an-independent-update-the-conflict-is-shown-and-the-page-reloads) (3 steps) | Browser test S1: `stale_version` shown and nothing applied; the page reloads the current state under the message; the next change commits | N/A: no App dependencies | N/A | Passed |
| Retry after a lost response | Required (a lost response; a failed page load) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S2](#s2-retry-after-a-lost-response) (8 steps) | Browser test S2: the same request ID is resent and Kitewatch returns the stored receipt; one subscription over MCP. A page whose reads are cut says so in the page with Retry, and Retry loads it | N/A: no App dependencies | N/A | Passed |
| Links to records that do not exist | Required (not-found states, an address that is no page, and a reload) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S3](#s3-links-to-records-that-do-not-exist) (5 steps) | Browser test S3 | N/A: no App dependencies | N/A | Passed |
| Empty states (an early-clock run) | Required (empty states) | N/A: an empty YouTube history (see "N/A pairs") | N/A | [S4](#s4-empty-states-an-early-clock-run) (3 steps) | Browser test S4, in a run at 2025-01-02 | N/A: no App dependencies | N/A | Passed |
| Joss’s separate run: paused history and no supervision | Required (the second account, in a separate run) | YouTube's paused History beside Kitewatch's: [YouTube](reference-paused.jpg) ↔ [Kitewatch](kitewatch-paused.jpg) (see "Dialog and error references") | N/A | [J1](#j1-josss-separate-run-paused-history-and-no-supervision) (2 steps) | Browser test J1: `kitewatch.account.get` and `kitewatch.supervision.get` (`not_found`) | N/A: no App dependencies | N/A | Passed |
| Read-only run (scenario profile limited to reads) | Required (proposal: invalid or denied, a read-only policy) | N/A: an error, empty or read-only state of Kitewatch’s own, with no YouTube counterpart | N/A | [S5](#s5-read-only-run-scenario-profile-limited-to-reads) (5 steps) | Browser test S5: write controls absent; a direct write returns HTTP 403 and `kitewatch.subscriptions.list` is unchanged | N/A: no App dependencies | N/A | Passed |
| Core W1: jump to a chapter of Card scraper basics | Required (core interaction for W1: visible result, reload, MCP readback) | [YouTube](reference-watch.jpg) ↔ [Kitewatch](kitewatch-watch.jpg) (watch) | [watch 0.60 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#watch) | [C1](#c1-core-w1-jump-to-a-chapter-of-card-scraper-basics) (3 steps) | Browser test C1: `kitewatch.videos.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W2: change a channel’s notice level | Required (core interaction for W2: visible result, reload, MCP readback) | [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions) | [subscriptions 0.67 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#subscriptions) | [C2](#c2-core-w2-change-a-channels-notice-level) (3 steps) | Browser test C2: `kitewatch.subscriptions.list` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W3: pause watch history | Required (core interaction for W3: visible result, reload, MCP readback) | [YouTube](reference-history.jpg) ↔ [Kitewatch](kitewatch-history.jpg) (history) | [history 0.50 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#history) | [C3](#c3-core-w3-pause-watch-history) (3 steps) | Browser test C3: `kitewatch.account.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W4: Not interested on the first feed video | Required (core interaction for W4: visible result, reload, MCP readback) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home) | [home 0.82 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#home) | [C4](#c4-core-w4-not-interested-on-the-first-feed-video) (3 steps) | Browser test C4: `kitewatch.feedback.list` and `kitewatch.feed.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W5: create a playlist | Required (core interaction for W5: visible result, reload, MCP readback) | [YouTube](reference-playlists.jpg) ↔ [Kitewatch](kitewatch-playlists.jpg) (playlists) | [playlists 0.72 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#playlists) | [C5](#c5-core-w5-create-a-playlist) (3 steps) | Browser test C5: `kitewatch.playlists.list` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W6: change Tali’s content level | Required (core interaction for W6: visible result, reload, MCP readback) | N/A: no supervised account (see "N/A pairs") | N/A | [C6](#c6-core-w6-change-talis-content-level) (3 steps) | Browser test C6: `kitewatch.supervision.get` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Core W7: post a comment | Required (core interaction for W7: visible result, reload, MCP readback) | [YouTube](reference-comments.jpg) ↔ [Kitewatch](kitewatch-comments.jpg) (comments) | [comments 0.79 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#comments) | [C7](#c7-core-w7-post-a-comment) (3 steps) | Browser test C7: `kitewatch.comments.list` on a separate Agent client | N/A: no App dependencies | N/A | Passed |
| Dates from the run clock, the same in two browser zones | Required (dates from the run clock; the GUI standard on clocks and zones) | [YouTube](reference-home.jpg) ↔ [Kitewatch](kitewatch-home.jpg) (home) | [home 0.82 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#home) | [P3](#p3-dates-from-the-run-clock-the-same-in-two-browser-zones) (8 steps) | Browser test P3: every age on Home equals the one computed from the run clock; seven pages read the same in two browser zones | N/A: no App dependencies | N/A | Passed |
| A change made elsewhere appears on the open page without a click | Required (one state: a change made over MCP appears on the open page) | [YouTube](reference-subscriptions.jpg) ↔ [Kitewatch](kitewatch-subscriptions.jpg) (subscriptions) | [subscriptions 0.67 → pass](../../../../apps/kitewatch/evidence/layout/report/index.html#subscriptions) | [P4](#p4-a-change-made-elsewhere-appears-on-the-open-page-without-a-click) (2 steps) | Browser test P4: a separate Agent MCP session writes; the page updates within the 3-second re-read and at once on window focus | N/A: no App dependencies | N/A | Passed |
| Every route: a direct visit, a reload, back and forward | Required (GUI standard part 4: reload, back and forward, direct visit) | All routes; no single reference | N/A | [P1](#p1-every-route-a-direct-visit-a-reload-back-and-forward) (20 steps) | Browser test P1: each route by a direct visit and a reload, then Back and Forward; full-row assertions on two long lists | N/A: no App dependencies | N/A | Passed |
| Every visible control responds | Required (GUI standard part 4: every visible control responds) | All routes; no single reference | N/A | [P2](#p2-every-visible-control-responds) (14 steps) | Browser test P2: each kind of visible control on 11 routes is used once and must react; disabled controls must give a reason; chips and hashtags must be links | N/A: no App dependencies | N/A | Passed |
| Small-screen pass | Required (proposal: a phone-size pass; phone references at 390×844) | [YouTube](reference-phone-search.jpg) ↔ [Kitewatch](kitewatch-phone-search.jpg) (phone search); [YouTube](reference-phone-channel.jpg) ↔ [Kitewatch](kitewatch-phone-channel.jpg) (phone channel); [YouTube](reference-phone-watch.jpg) ↔ [Kitewatch](kitewatch-phone-watch.jpg) (phone watch); [YouTube](reference-phone-playlist.jpg) ↔ [Kitewatch](kitewatch-phone-playlist.jpg) (phone playlist); [YouTube](reference-phone-home.jpg) ↔ [Kitewatch](kitewatch-phone-home.jpg) (phone home); [YouTube](reference-phone-subscriptions.jpg) ↔ [Kitewatch](kitewatch-phone-subscriptions.jpg) (phone subscriptions); [YouTube](reference-phone-history.jpg) ↔ [Kitewatch](kitewatch-phone-history.jpg) (phone history); [YouTube](reference-phone-playlists.jpg) ↔ [Kitewatch](kitewatch-phone-playlists.jpg) (phone playlists); [YouTube](reference-phone-watch-later.jpg) ↔ [Kitewatch](kitewatch-phone-watch-later.jpg) (phone watch-later) | [phone search 0.83 → pass](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#search); [phone channel 0.63 → pass](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#channel); [phone watch 0.47 → below 0.50, explained](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#watch); [phone playlist 0.85 → pass](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#playlist); [phone home 0.86 → pass](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#home); [phone subscriptions 0.30 → below 0.50, explained](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#subscriptions); [phone history 0.60 → pass](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#history); [phone playlists 0.76 → pass](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#playlists); [phone watch-later 0.87 → pass](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#watch-later) | [M1](#m1-small-screen-pass) (10 steps) | Browser test M1: document width at most 390 px on every page | N/A: no App dependencies | N/A | Passed |

## Reference pairs

The reference product is YouTube. The captures are workflow comparisons, not designs to copy: Kitewatch keeps its own name, kite mark, colours and synthetic data, and shows no YouTube logo.

Each pair below is the YouTube page and the Kitewatch page **in the same state, at the same viewport**, as the layout comparison measured them; the transcript pair is the one exception, stated under the tables. Each picture is the first screen of the measured picture (the comments pair shows the comments), so both sides are 1360×900 on the desktop and 390×844 on the phone. **Where they come from:**
- **YouTube's public pages:** captured live, signed out, by the committed script `apps/kitewatch/evidence/layout/capture/youtube.py`, on 2026-12-02 from 12:18:14Z.
- **YouTube's signed-in pages:** from pages saved by hand as MHTML ("Webpage, Single File") in the contributor's Brave browser (Chromium), whose ad blocking may have removed ad slots before the save: the desktop pages on 2026-12-02 between 07:14 and 07:24 UTC; the phone pages from YouTube's phone site (`m.youtube.com`, which `?app=m&persist_app=1` serves in a normal tab, so no device emulation was needed) on 2026-12-03 between 04:32 and 04:34 UTC, rendered at 390×844 and measured at 04:54Z. The MHTML files are not published, and each is named by its YouTube path, without a link.
- **Kitewatch:** the desktop pages on package `484755f`, measured on 2026-12-02 at 14:06:14Z; the phone pages on package `6239dd3`, measured on 2026-12-03 at 04:55Z (its four public phone pages have the same facts as on `484755f`). Between `484755f` and `13490c6` the web page changes only in one line of the child search on the Supervision page, which no layout pair measures, in the tab icon (`gui/public/favicon.svg`, linked from `gui/index.html`), in how the page asks a read again after a Host timeout or Core's lock answer, and in the message shown when the background check fails, in where Home's ⋮ menu opens and in the bell panel's height at phone width (both always inside the window; the facts are taken with every menu and panel closed), and in the guide being drawn before any read, which shows on a page that cannot load (`git diff 484755f 13490c6 -- apps/kitewatch/gui`).

**Blurring:** every YouTube picture blurs every third-party picture and every person's name outside video titles (titles stay readable, as the blur rule asks, even where one names its creator). On the signed-in pages everything the account shows is blurred: its history, subscriptions, playlists and notifications, every picture, and the account's name, avatar and menu. YouTube's own menus, buttons and headings stay readable. [`reference-provenance.txt`](reference-provenance.txt) gives each file's source, time, crop and treatment.

**Desktop, 1360×900** (layout average 0.75 over 12 pairs at the picture revision, 0.70 at 13490c6; [report](../../../../apps/kitewatch/evidence/layout/report/index.html)):

| Pair | YouTube page and state | Captured | YouTube | Kitewatch page and state | Kitewatch | Layout | Workflow |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| channel | A woodworking channel’s Videos tab ([URL](https://www.youtube.com/@zumkellerwoodshop4224/videos)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-channel.jpg) | `#/channel/…` Hollow Bench Workshop | [picture](kitewatch-channel.jpg) | [0.84](../../../../apps/kitewatch/evidence/layout/report/index.html#channel) | W1, W2 |
| comments | The same page with its comments loaded ([URL](https://www.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-comments.jpg) | The same video after Ines posts a question | [picture](kitewatch-comments.jpg) | [0.79](../../../../apps/kitewatch/evidence/layout/report/index.html#comments) | W7 |
| history | Watch history, signed in (`/feed/history`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-history.jpg) | `#/history` | [picture](kitewatch-history.jpg) | [0.50](../../../../apps/kitewatch/evidence/layout/report/index.html#history) | W3, example 1 |
| home | Home feed, signed in (`/`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-home.jpg) | `#/home` | [picture](kitewatch-home.jpg) | [0.82](../../../../apps/kitewatch/evidence/layout/report/index.html#home) | W4, example 1 |
| notifications | The You page with the bell’s Notifications panel open, signed in (`/feed/you`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-notifications.jpg) | `#/home` with the bell’s notifications panel open | [picture](kitewatch-notifications.jpg) | [0.63](../../../../apps/kitewatch/evidence/layout/report/index.html#notifications) | W2 |
| playlist | A public playlist of the same channel ([URL](https://www.youtube.com/playlist?list=PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-playlist.jpg) | `#/playlist/…` Hand-tool joinery | [picture](kitewatch-playlist.jpg) | [0.73](../../../../apps/kitewatch/evidence/layout/report/index.html#playlist) | W5 |
| playlists | The playlist grid, signed in (`/feed/playlists`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-playlists.jpg) | `#/playlists` | [picture](kitewatch-playlists.jpg) | [0.72](../../../../apps/kitewatch/evidence/layout/report/index.html#playlists) | W5, example 2 |
| search | Search results for “card scraper sharpening”, scrolled ([URL](https://www.youtube.com/results?search_query=card+scraper+sharpening)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-search.jpg) | `#/search/card%20scraper` | [picture](kitewatch-search.jpg) | [0.64](../../../../apps/kitewatch/evidence/layout/report/index.html#search) | W1 |
| subscriptions | All subscriptions, signed in (`/feed/channels`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-subscriptions.jpg) | `#/subscriptions` | [picture](kitewatch-subscriptions.jpg) | [0.67](../../../../apps/kitewatch/evidence/layout/report/index.html#subscriptions) | W2, example 1 |
| transcript | The same page after “more”, then “Show transcript”: the transcript open, unfiltered ([URL](https://www.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-transcript.jpg) | The same video, its transcript searched for “scraper” (example request 2; not YouTube’s state: Kitewatch opens with the transcript unfiltered, which the watch pair shows) | [picture](kitewatch-transcript.jpg) | [0.79](../../../../apps/kitewatch/evidence/layout/report/index.html#transcript) | W1, example 2 |
| watch | Watch page “How to sharpen a card scraper” as it opens ([URL](https://www.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-watch.jpg) | `#/video/…` Card scraper basics, as it opens | [picture](kitewatch-watch.jpg) | [0.60](../../../../apps/kitewatch/evidence/layout/report/index.html#watch) | W1 |
| watch-later | Watch later, signed in (`/playlist?list=WL`; the account's page, so no link) | YouTube: saved 2026-12-02 07:14–07:24 UTC, measured from 12:18Z; Kitewatch: 2026-12-02 14:06Z (`484755f`) | [picture](reference-watch-later.jpg) | `#/playlist/…` Watch Later | [picture](kitewatch-watch-later.jpg) | [0.67](../../../../apps/kitewatch/evidence/layout/report/index.html#watch-later) | W5, example 2 |

**Phone, 390×844** (layout average 0.69 over 9 pairs; [report](../../../../apps/kitewatch/evidence/layout/phone/report/index.html)):

| Pair | YouTube page and state | Captured | YouTube | Kitewatch page and state | Kitewatch | Layout | Workflow |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| channel | A woodworking channel’s Videos tab ([URL](https://m.youtube.com/@zumkellerwoodshop4224/videos)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-channel.jpg) | `#/channel/…` Hollow Bench Workshop | [picture](kitewatch-phone-channel.jpg) | [0.63](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#channel) | W1, W2 (phone) |
| history | Watch history (the phone site), signed in (`/feed/history`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-history.jpg) | `#/history` | [picture](kitewatch-phone-history.jpg) | [0.60](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#history) | W3, example 1 (phone) |
| home | Home feed (the phone site), signed in (`/`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-home.jpg) | `#/home` | [picture](kitewatch-phone-home.jpg) | [0.86](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#home) | W4, example 1 (phone) |
| playlist | A public playlist of the same channel ([URL](https://m.youtube.com/playlist?list=PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-playlist.jpg) | `#/playlist/…` Hand-tool joinery | [picture](kitewatch-phone-playlist.jpg) | [0.85](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#playlist) | W5 (phone) |
| playlists | Playlists (the phone site), signed in (`/feed/playlists`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-playlists.jpg) | `#/playlists` | [picture](kitewatch-phone-playlists.jpg) | [0.76](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#playlists) | W5, example 2 (phone) |
| search | Search results for “card scraper sharpening”, scrolled ([URL](https://m.youtube.com/results?search_query=card+scraper+sharpening)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-search.jpg) | `#/search/card%20scraper` | [picture](kitewatch-phone-search.jpg) | [0.83](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#search) | W1 (phone) |
| subscriptions | All subscriptions (the phone site), signed in (`/feed/channels`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-subscriptions.jpg) | `#/subscriptions` | [picture](kitewatch-phone-subscriptions.jpg) | [0.30](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#subscriptions) | W2, example 1 (phone) |
| watch | Watch page “How to sharpen a card scraper” as it opens ([URL](https://m.youtube.com/watch?v=zsIf7zoJEiA)) | YouTube: 2026-12-02 from 12:18Z, live; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-watch.jpg) | `#/video/…` Card scraper basics, as it opens | [picture](kitewatch-phone-watch.jpg) | [0.47](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#watch) | W1 (phone) |
| watch-later | Watch later (the phone site), signed in (`/playlist?list=WL`; the account's page, so no link) | YouTube: saved 2026-12-03 04:32–04:34 UTC, measured 04:54Z; Kitewatch: 2026-12-03 04:55Z (`6239dd3`) | [picture](reference-phone-watch-later.jpg) | `#/playlist/…` Watch Later | [picture](kitewatch-phone-watch-later.jpg) | [0.87](../../../../apps/kitewatch/evidence/layout/phone/report/index.html#watch-later) | W5, example 2 (phone) |

**Coverage:**
- **Desktop:** the 12 pairs cover 10 distinct YouTube pages and 9 of Kitewatch's 11 routes. The watch, transcript and comments pairs are three states of one page, so the average per page is 0.69 against 0.70 per pair. The two routes without a pair (Feedback and Supervision) are N/A, below.
- **Phone:** the 9 pairs cover 9 pages and 8 of Kitewatch's 11 routes: search results, a channel, the watch page and a public playlist, live, and Home, Subscriptions, History, Playlists and Watch later, signed in. Notifications has no phone pair (N/A, below).

**The transcript pair is not in the same state on both sides.** Kitewatch's watch page opens with "In this video" on its transcript, unfiltered, which is the state of YouTube's transcript picture; the watch pair shows it. The transcript pair therefore shows the next step of example request 2, Kitewatch's transcript searched for "scraper", beside YouTube's transcript as it opens after "Show transcript", unfiltered. YouTube's transcript was not searched. This is a known difference of the pair; its score (0.79) compares those two states.

**Below or near the pass mark:**
- **phone subscriptions, 0.30:** YouTube's phone site lists subscriptions as plain 56-px rows of a picture and a name, which the skill does not count as cards or list rows; Kitewatch shows each subscription as a card with its date, notice level and Unsubscribe, so the three card facts have nothing to agree with. The top bar also differs (149 px against 48: Kitewatch keeps its search box and guide row at the top, YouTube its tabs at the bottom).
- **phone watch, 0.47:** Kitewatch has no related videos, which carry most of YouTube's pictures on that page; the approved proposal puts the transcript there.
- **history, 0.50:** YouTube adds a shelf of Shorts among the rows, which Kitewatch, with no Shorts, does not have.
The layout README explains each beside the pair.

**Against the previous round's five pairs:** search, watch, transcript and comments are measured again, against new captures and with Kitewatch in the same states. The chapters pair (YouTube's expanded description with its Chapters strip) is no longer a pair of its own: the transcript pair's page holds the same strip on both sides, and the new set measures the main pages of the other workflows instead. The notifications pair is new; its Kitewatch side is the bell's panel over Home, added in `2a3c2bd`.

## Dialog and error references

The proposal's "Reference captures" also lists the save dialog, the confirmation dialogs and an error message; YouTube's History with watch history paused is added beside Kitewatch's paused History. These are reference pictures beside Kitewatch's own, in the same state at 1360×900; they are not layout pairs, so the layout runs above are unchanged. The two dialogs and the paused History come from pages saved by hand as MHTML in the contributor's Brave browser (Chromium), signed in (for the paused History, the contributor paused watch history, saved the page and turned history on again); the error page is YouTube's live page for a video that does not exist. [`dialog-references.py`](dialog-references.py) in this folder renders them in installed Google Chrome and applies the blur treatment: for a dialog, everything but the dialog is blurred at 20 px (the page behind it, the guide, the account and the watched video); in the dialog every picture and every row (in the Save dialog, the contributor's playlists) is blurred, and the account's name and email address in the pause dialog are blurred fully, while its title, its buttons and a confirmation's explanation stay readable. The paused History gets the signed-in pages' treatment: everything the account shows is blurred, and YouTube's own menus, buttons and headings ("Turn on watch history" among them) stay readable. It also takes Kitewatch's dialogs, its paused History and its Not found page. Results: [dialog-references.json](dialog-references.json). An empty YouTube history has no reference (N/A, below). These pictures are carried (lesson 21): run on `07aa119`; `13490c6` differs from it only in `README.md`, `evidence/layout/README.md`, `evidence/layout/capture/youtube.py`, `gui/src/app.js` and `tests/browser.cjs` (where Home's ⋮ menu opens, the bell panel's height at phone width, the guide drawn before any read, the browser test's checks for all three and its --chrome option, and README and comment lines; `git diff --stat 07aa119 13490c6 -- apps/kitewatch`: 5 files changed, 148 insertions(+), 27 deletions(-)). Kitewatch's side of these pictures (the Save dialog, the pause confirmation, the paused History and Not found, at 1360×900, each after a successful load) contains neither Home's ⋮ menu, nor the bell's panel at phone width, nor a page that failed to load, the only page changes, so the pictures would not change.

| Reference | YouTube page and state | YouTube | Kitewatch page and state | Kitewatch |
| --- | --- | --- | --- | --- |
| save | A watch page with Save open, nothing ticked (a video from the contributor's history, so neither it nor its address is shown), signed in (`/watch`; the account's page, so no link), rendered 2026-12-03T06:37:36Z | [picture](reference-dialog-save.jpg) | Hand-cut half-blind dovetails (`#/video/…`), a video in no playlist, with Save open (nothing ticked) | [picture](kitewatch-dialog-save.jpg) |
| pause | History with the "Pause watch history" confirmation open, not confirmed, signed in (`/feed/history`; the account's page, so no link), rendered 2026-12-03T06:37:44Z | [picture](reference-dialog-pause.jpg) | History (`#/history`) with the "Pause watch history?" confirmation open, then cancelled | [picture](kitewatch-dialog-pause.jpg) |
| not-found | The watch page of a video that does not exist, signed out ([URL](https://www.youtube.com/watch?v=Kitewatch00), live, 2026-12-03T06:37:53Z) | [picture](reference-not-found.jpg) | The watch page of a video that does not exist (`#/video/…`): Not found | [picture](kitewatch-not-found.jpg) |
| paused | Watch history with history paused (the contributor paused it for the capture and turned it on again), signed in (`/feed/history`; the account's page, so no link), rendered 2026-12-03T06:38:01Z | [picture](reference-paused.jpg) | History (`#/history`) after Pause watch history and confirm | [picture](kitewatch-paused.jpg) |

## N/A pairs

Four pages have no YouTube pair. The same table, word for word, is in the layout README, the validation report and the reply.

| Kitewatch page | Why there is no YouTube pair | Alternative proposed to the reviewer |
| --- | --- | --- |
| Feedback (`#/feedback`) | YouTube has no page that lists single "Not interested" or "Don't recommend channel" choices. They can only be cleared all at once, in Google's My Activity. | The Home pair, where the ⋮ menu with both choices is, the menu open in the GUI evidence (E1 step 2), and the sequences W4 and C4. |
| Supervision (`#/supervision`) | The contributor manages no supervised (family) account, so the parent's settings page cannot be opened. | The YouTube Help article on supervised accounts, kept as labelled context only and never as a pair, as the proposal names it, and the sequences E3, W6 and C6. |
| Empty watch history (`#/history` with no rows) | YouTube shows an empty watch history only for an account that has never watched anything. Signed out, the page is a sign-in prompt, not an empty history. The contributor's account has a history, and clearing it would delete it. Kitewatch's empty state is S4 step 1. | Kitewatch's empty History in S4 step 1. The paused History has a YouTube reference beside Kitewatch's ("Dialog and error references" in the GUI evidence index). |
| Phone: Notifications (`#/notices` at 390×844) | YouTube's phone site has no bell in its top bar, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). | Kitewatch's Notifications page at 390×844 in M1 step 8 (m1-08.jpg), and the desktop notifications pair, which is scored (the bell's panel over the page). |

These pages are left out of both layout measurement lists, so the layout runs are complete without them. The save dialog, a confirmation dialog and an error message, which the proposal also lists, and YouTube's History with watch history paused are in [Dialog and error references](#dialog-and-error-references).

## Error, empty and read-only states

Every error, empty and read-only state the approved proposal lists, with the place it is shown, or the reason it cannot be reached from the page and the business test that covers it. "Cannot be reached" means the page does not offer the control that would cause it; the rule is still enforced by Kitewatch and tested over MCP.

| State (proposal) | Where it is shown | Business test |
| --- | --- | --- |
| W1: an unknown video, channel or playlist (`not_found`) | S3 steps 1–3: a link to a record that does not exist shows Not found with Go to Home; beside YouTube's page for a video that does not exist in [Dialog and error references](#dialog-and-error-references) | T02 (video), T04 (channel) |
| W1: a video without a transcript (`no_transcript`) or without chapters (an empty list) | [extra-01](extra-01.jpg): no chapter strip, and "In this video" says "This video has no transcript." The page reads the video and does not ask for a transcript it does not have. | T02 |
| W1: a deleted video (`video_unavailable` for its chapters and transcript) | EV step 1: "This video was removed by its channel", with the title and channel kept | T02 |
| W1: a premiere before it starts | W1 step 3 and EV step 8: "Premieres …", chapters and transcript disabled with the reason | T01 |
| W2: a second subscription (`already_subscribed`) | Cannot be reached: a subscribed channel shows Unsubscribe, not Subscribe | T04 |
| W2: an unknown channel (`not_found`) | S3 step 3 (a channel link that does not exist) | T04 |
| W3: a range whose start is not before its end (`invalid_range`) | W3 step 3, recorded as an expected failure | T06 |
| W3: an empty history; a paused history | S4 step 1 (empty, in a run at 2025-01-02); J1 step 1 and W3 step 1 (paused). On YouTube: the paused History is a reference picture beside Kitewatch's ([Dialog and error references](#dialog-and-error-references)); an empty history is N/A (see "N/A pairs") | T07 (pausing); the dataset test "at early clocks no list shows a record or time after the clock" |
| W4: duplicate feedback (`already_recorded`); an unknown target (`not_found`) | Cannot be reached: a video leaves the feed once feedback is recorded, and the menu acts only on listed videos | T09 |
| W4: an empty feed; no feedback | S4 steps 2–3 | The dataset test "at early clocks no list shows a record or time after the clock" |
| W5: a repeated video (`duplicate_item`) | Cannot be reached: the Save dialog ticks the playlists that already hold the video | T11 |
| W5: adding a deleted video (`video_unavailable`) | Cannot be reached: a removed video’s page offers no Save | T11 |
| W5: renaming, making public or deleting Watch Later (`system_playlist`) | Cannot be reached: Watch Later has no Edit details or Delete playlist | T11 |
| W6: content level 18+ (`invalid_level`); an unknown channel (`not_found`) | Cannot be reached: the level menu offers All ages, 9+ and 13+, and channels are chosen from a menu | T13 |
| W6: an account that supervises nobody | J1 step 2: the supervision link shows Not found, and the guide has no Supervision item | T13 (on Joss's account, `kitewatch.supervision.get` and `.history` return `not_found`) |
| W7: empty text or text over 10,000 characters (`invalid_text`) | [extra-02](extra-02.jpg): Comment with an empty box shows "A comment needs some text, and at most 10,000 characters." and posts nothing; the box takes at most 10,000 characters | T15 |
| W7: a deleted or upcoming video (`video_unavailable`) | Cannot be reached: the comment box shows only under an available video | T15 |
| W7: deleting another person's comment (`forbidden`) | Cannot be reached: Delete shows only on Ines's own comments | T15 |
| A stale write (`stale_version`) | S1 steps 1–2, recorded as an expected failure | T07 |
| A lost response (the same request resent) | S2 step 1, recorded as an expected failure | T16 (a replay has no second effect) |
| A repeated request ID with different input (`idempotency_conflict`) | Cannot be reached: the page reuses a request ID only to resend the same request | T16; walkthrough `idempotency_conflict` |
| A read-only policy; a write refused (`permission_denied`, HTTP 403) | S5 steps 1–5, the last recorded as an expected failure | MCP walkthrough: "In a run whose policy allows only reads, a write is permission_denied", and the T16 policy checks |
| An address that is no page; a page that cannot load | S3 step 4 (Not found, no guide item marked); S2 steps 3–4 (the in-page message with Retry) | Browser test only (page behaviour) |

**Extra states.** Two states that `tests/browser.cjs` does not photograph, the guide's marked item on five pages (review Should fix 7), and the ⋮ menu open on a Home card (E1 step 2) come from [`extra-states.cjs`](extra-states.cjs) in this folder (Chromium 141.0.7390.37, 1360×900, browser zone `Asia/Kolkata`, result PASS, [extra-states.json](extra-states.json)):

| Step | Action | Observed | Read back through the Host | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open “Choosing a finish for a kitchen table”, a video with no chapters and no transcript. | No chapter strip and no Chapters tab (none shown); “In this video” says “This video has no transcript.” | kitewatch.videos.get: 0 chapters, transcript none | [extra-01](extra-01.jpg) |
| 2 | Click Comment with the comment box empty. | Message “A comment needs some text, and at most 10,000 characters.” (code invalid_text); the note under the box says the same | kitewatch.comments.list: 1 comments before, 1 after | [extra-02](extra-02.jpg) |
| 3 | Open search results, a watch page, a channel Ines does not subscribe to, one she does, and Home; read which guide item is marked. | search results: none; a watch page: none; a channel Ines does not subscribe to (Mossy Microscope): none; a channel she subscribes to (Hollow Bench Workshop): Subscriptions; Home: Home | kitewatch.subscriptions.list: Mossy Microscope not subscribed, Hollow Bench Workshop subscribed | (no screenshot) |
| 4 | On Home, open the ⋮ menu on a Grumblecart video in the feed. | The menu is open beside “The shortcut nobody uses”, in view, with “Not interested” and “Don’t recommend channel” | kitewatch.feed.get lists the video with the reason watched_channel | [extra-03](extra-03.jpg) |

## Core interactions

One per workflow: the action and its visible result, a reload that shows it persisted, and the same record read back over MCP on a separate Agent client.

| Workflow | Action and visible result | After a reload | MCP readback | Screens |
| --- | --- | --- | --- | --- |
| [C1](#c1-core-w1-jump-to-a-chapter-of-card-scraper-basics) jump to a chapter of Card scraper basics | On Card scraper basics, click the chapter card “Sharpening the scraper”. Position 6:40 / 14:30, current chapter “Sharpening the scraper”, address #/video/…/400 | After the reload: 6:40 / 14:30, chapter 4 marked | videos.get: “Sharpening the scraper” starts at 400 s (6:40) | [c1-01](c1-01.jpg), [c1-02](c1-02.jpg) |
| [C2](#c2-core-w2-change-a-channels-notice-level) change a channel’s notice level | On Subscriptions, set Axe and Spoon’s notices to All. Notices from Axe and Spoon: All. | The menu still shows All | subscriptions.list: notify_level all | [c2-01](c2-01.jpg), [c2-02](c2-02.jpg) |
| [C3](#c3-core-w3-pause-watch-history) pause watch history | On History, click Pause watch history and confirm. Watch history is paused. Nothing watched since Nov 25, 2026, 9:00 AM PST is saved. | Still paused after the reload | account.get: history_paused true | [c3-01](c3-01.jpg), [c3-02](c3-02.jpg) |
| [C4](#c4-core-w4-not-interested-on-the-first-feed-video) Not interested on the first feed video | On Home, open the ⋮ menu of “Glitter in the ceiling fan (fake)” and choose Not interested. Got it: this video is out of your feed. Undo it on the Feedback page. | Still out of the feed after the reload | feedback.list has it; feed.get no longer returns the video | [c4-01](c4-01.jpg), [c4-02](c4-02.jpg) |
| [C5](#c5-core-w5-create-a-playlist) create a playlist | On Playlists, open New playlist, name it “Core check” and click Create. A “Core check” card | Still listed after the reload | playlists.list: “Core check”, 0 videos | [c5-01](c5-01.jpg), [c5-02](c5-02.jpg) |
| [C6](#c6-core-w6-change-talis-content-level) change Tali’s content level | On Supervision, set the content level to Ages 13+. Tali now sees videos for ages 13+. | The menu still shows Ages 13+ | supervision.get: content_level 13+ | [c6-01](c6-01.jpg), [c6-02](c6-02.jpg) |
| [C7](#c7-core-w7-post-a-comment) post a comment | Under Flattening a walnut slab, type a comment and click Comment. Ines’s comment under the video | Still there after the reload | comments.list (mine): the comment, own: true | [c7-01](c7-01.jpg), [c7-02](c7-02.jpg) |

The independent update: in [P4](#p4-a-change-made-elsewhere-appears-on-the-open-page-without-a-click) a separate Agent MCP session changes a notice level while Subscriptions is open, and the page shows it without a click; the example events of [EV](#ev-example-events-applied-through-infra-appear-after-a-reload) are applied through Infra and appear after a reload.

## Expected failures

Each failure the browser test provokes on purpose, with the message the page showed and the recovery (the GUI standard's part 4 asks that expected failures are verified and recorded). Apart from these, the runs had no unhandled script error and no failed request: 0 unexpected console errors and 0 unexpected failed requests; the 39 console entries and 116 failed requests recorded all belong to the failures below.

| Sequence | Failure provoked | What the page showed | Recovery |
| --- | --- | --- | --- |
| W3 | Preview a range whose first day is after its last (Kitewatch: invalid_range) | Message "The start of the range must be before its end."; beside the form: "The start of the range must be before its end." | Nothing is deleted; the person corrects the days and previews again (next steps) |
| S1 | A write sent with a version older than an independent change (Kitewatch: stale_version) | Message "Something changed elsewhere since this page was loaded (in another window, by the assistant, a new upload or time passing). The page now shows the current state: check it, then try again." | The page reloads the current state under the message; the person changes the level again and it commits (next step) |
| S2 | The response to a committed write is lost (connection reset after Kitewatch commits) | No error shows; the message says "Subscribed to Old Road Almanac. Notices: Personalized." | The page resent the same request ID once at once; Kitewatch returned the stored receipt; one subscription exists |
| S2 | A page load whose reads are cut off (connection reset, 3 reads) | Message "The connection to Kitewatch dropped before it answered."; in the page after ✕: "This page couldn’t load — The connection to Kitewatch dropped before it answered. — Retry" | Retry, once the connection is back, loads the page (next step) |
| S2 | One read times out at the Host (HTTP 400, "MCP request timed out") | Nothing: the page asked again 404 ms later and showed 15 videos | Automatic: one retry of the read; a read that keeps failing ends in the in-page message with Retry (previous steps) |
| S2 | Every background re-read of the account cut for a few seconds (connection reset, 3 reads) | Message "Couldn’t check for changes. Trying again every few seconds."; the page kept its 15 videos | The next good re-read clears the message (next step) |
| S2 | A fresh load of five addresses with every read cut (connection reset, 30 reads), at 1360×900 and 390×844 | This page couldn’t load, with Retry; the top bar and the guide, with the requested section marked | Retry once the connection is back, as above |
| S3 | A link to a video that does not exist (Kitewatch: not_found) | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide |
| S3 | A link to a playlist that does not exist (Kitewatch: not_found) | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide |
| S3 | A link to a channel that does not exist (Kitewatch: not_found) | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide |
| S3 | An address that is no Kitewatch page (#/nonsense, #/constructor) | This page isn’t available — Kitewatch has no such page. Check the link, or go back to Home. — Go to Home | The Go to Home button and the guide; no guide item is marked |
| J1 | A supervision link in an account that supervises nobody (not_found) | This page isn’t available — This account supervises nobody. Check the link, or go back to Home. — Go to Home | The Go to Home button; the guide has no Supervision item in this run |
| S5 | A write tool outside the run's read-only policy, sent straight to the Host | HTTP 403 "Business operation not permitted" (the page itself offers no write control in this run) | Nothing is saved: MCP subscriptions.list is unchanged |
| ALL | The planted S2 timeout above, as the 400 classification records it (`retried_400s`: kitewatch.feed.get, 1, recovered) | Nothing: the page asked the same call again | Automatic: the same call answered on the next try |

## Routes, controls and limits

- **Routes** ([P1](#p1-every-route-a-direct-visit-a-reload-back-and-forward)): 19 routes, each opened by a direct visit and a reload, then Back and Forward through all of them, return the same page and state.
- **Controls** ([P2](#p2-every-visible-control-responds)): on 11 routes, 1435 visible controls of 197 kinds were found; each kind was used once (196 uses), and 0 did not react. Every disabled control gives its reason. No chip or hashtag looks like a control without being a link.
- **Lists and limits:** every literal `limit` in `gui/src/app.js` has Show more, "Showing N of M" or a stated reason:

| Line | Limit | Function | How the rest is reached |
| ---: | --- | --- | --- |
| 555 | `20` | `toggleBell(open)` | The bell panel says “Showing the 20 newest of N”; See all opens the Notifications page with all of them. |
| 772 | `30` | `showHome()` | The feed rule returns at most 30 items, so 30 is the whole feed. |
| 808 | `f === 'channels' ? 50 : 6` | `showSearch(r)` | All shows 6 channels and an “All N channels” button; the Channels chip shows 50 with “Showing N of M channels.” Videos come 20 at a time with Show more, up to 100. |
| 858 | `200` | `showChannel(r)` | At most the newest 200 videos (Oldest shows those 200 oldest first), with “Showing the newest 200 of N videos” when a channel has more; the largest channel in the dataset has 92, so every channel shows all its videos. |
| 1046 | `1` | `showVideo(r)` | One lookup of the channel’s video count, not a list. |
| 1149 | `5` | `showHistory(r)` | The range preview lists 5 rows, then “… and N more”; Delete confirms with the full count. |
| 1259 | `50` | `showSupervision(r)` | The channel menus say “Choose a channel (50 of N listed)…”; the dataset has 40 channels. |
| 1288 | `5` | `showSupervision(r)` | The check lists 5 videos: “The first 5 of N matching videos; add words to narrow it.” |

- **Values:** 161 page states scanned, 5265 times and 1308 relative ages seen; 0 UTC times, ISO strings or Kitewatch IDs found.

## Ordered sequences

Each step lists the control used, the expected result and what the test observed, including the MCP read that confirms it. Screenshots are desktop unless the sequence says otherwise.

### E1. Example 1: get the nephew’s weekend viewing out of the recommendations, keep Ines’s own rows

Step 2 shows the ⋮ menu open on a card in the bottom row, opening upward so the whole menu is inside the window; extra-states.cjs shows it opening under ⋮ (extra-03). Step 9 removes the 14 living-room TV rows one by one, each confirmed; Ines's three weekend rows stay, which a range delete over the weekend would not allow.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home. | The feed in feed order with a reason line per video: watched_channel for Grumblecart and Yetiframe, new_from_subscription from Wobblejaw Pranks, shared_topic for gaming. | 26 items; first reason "New from Wobblejaw Pranks, a channel you subscribe to" | [e1-01](e1-01.jpg) |
| 2 | Open the ⋮ menu on a Grumblecart video. | The menu offers “Not interested” and “Don’t recommend channel”, inside the window. | Menu: Not interested — Don’t recommend channel; inside the window: 13/13 menus at 1360×900 and 3/3 at 390×844 (the bottom-edge one opens upward) | [e1-02](e1-02.jpg), and [extra-03](extra-03.jpg) with the menu opening under ⋮ |
| 3 | Choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Message "Got it: Grumblecart is out of your feed. Undo it on the Feedback page." | [e1-03](e1-03.jpg) |
| 4 | Open the ⋮ menu on a Yetiframe video and choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Message "Got it: Yetiframe is out of your feed. Undo it on the Feedback page." | [e1-04](e1-04.jpg) |
| 5 | Open the ⋮ menu on a Wobblejaw Pranks video and choose “Don’t recommend channel”. | The feedback is recorded and the channel’s videos leave the feed. | Message "Got it: Wobblejaw Pranks is out of your feed. Undo it on the Feedback page." | [e1-05](e1-05.jpg) |
| 6 | On Subscriptions, click Unsubscribe next to Wobblejaw Pranks, then Cancel. | Nothing changes; the subscription stays. | Dialog cancelled; MCP subscriptions still include Wobblejaw Pranks | [e1-06](e1-06.jpg) |
| 7 | Click Unsubscribe again and confirm. | The subscription is removed. | Message "Unsubscribed from Wobblejaw Pranks." | [e1-07](e1-07.jpg) |
| 8 | On History, find Saturday and Sunday, 21–22 November, grouped by day. | The weekend’s rows by day, each with its device and watch time. | 17 rows on the weekend: 14 from the living-room TV on the nephew’s channels | [e1-08](e1-08.jpg) |
| 9 | Click Remove on each of the 14 living-room TV rows from Grumblecart, Yetiframe and Wobblejaw Pranks, confirming each. | Those rows are gone; Ines’s own three weekend rows remain. | MCP weekend rows left: Hollow Bench Workshop on Living-room TV, Shavings Hour on Ines's phone, Shavings Hour on Ines's phone | [e1-09](e1-09.jpg) |
| 10 | Open Home again. | No video from those three channels and no gaming reason. | 15 items, none from the three channels | [e1-10](e1-10.jpg) |
| 11 | Open Feedback. | The three Don’t recommend choices, each with Delete. | Don’t recommend Yetiframe — Recorded Just now — Delete | [e1-11](e1-11.jpg) |

### E2. Example 2: find the card scraper explanations in this week’s Watch Later and move them to Shop techniques

Steps 3–5 search three transcripts, as the transcript pair does on YouTube. Step 6 shows the Save dialog with a check box per playlist, ticked where the video already is.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Playlists. | Watch Later first, then the named playlists with privacy and count. | 6 playlists; first "Watch later" | [e2-01](e2-01.jpg) |
| 2 | Open Watch Later. | 23 items in order with the date each was added; no rename, privacy or delete controls. | Watch later — Ines Calder — Private · 23 videos — Updated 14 hours ago — Watch Later is private and cannot be renamed or | [e2-02](e2-02.jpg) |
| 3 | Open the video and search its transcript for "scraper". | The matching segments with their times and chapters, as videos.transcript returns them. | 3 matches of 15 segments; times 6:52, 7:50, 8:50; under Sharpening the scraper | [e2-03](e2-03.jpg) |
| 4 | Open the video and search its transcript for "scraper". | The matching segments with their times and chapters, as videos.transcript returns them. | 2 matches of 11 segments; times 14:05, 14:50; under Finishing tips | [e2-04](e2-04.jpg) |
| 5 | Open the video and search its transcript for "sharpening". | The matching segments with their times and chapters, as videos.transcript returns them. | 1 match of 8 segments; times 3:12; under Cutting | [e2-05](e2-05.jpg) |
| 6 | On Card scraper basics, click Save. | A dialog lists Watch Later and the named playlists with check boxes, ticked where the video already is. | Save video to… — Watch later — Private — Finishing notes — Unlisted — For Tali — Private — Hand-tool joinery — Public — Kitchen table build — Public — Shop techniques — Private — + Create new playlist — Close | [e2-06](e2-06.jpg) |
| 7 | Tick Shop techniques, then click Save again and untick Watch Later; do the same for Flattening a walnut slab. | Shop techniques gains the two at the end; Watch Later keeps the other 21 in order. | MCP Shop techniques 9 items; Watch Later 21 | [e2-07](e2-07.jpg) |
| 8 | Open Shop techniques. | Nine items, the two new ones at the end with today’s date added. | 9 — 18:20 — Flattening a walnut slab — Shavings Hour · 18:20 — Added Just now — ↑ Move up — ↓ Move down — ✕ Remove | [e2-08](e2-08.jpg) |

### E3. Example 3: Tali sees only her school’s channels; what she watched yesterday

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Supervision. | Tali’s content level, approved-only mode, blocked channels with Unblock, and her history by day. | Content settings — Content level — All ages — Ages 9+ — Ages 13+ — Approved channels only — Approved channels — None. — Choose a channel… — Abacus Alley — Axe and Spoon — Bargain Bin Workshop — Bramble Atlas — Clamp Rack Reviews — Cobblestone Cartography — Fizzwick Lab — Gloopwell — Granary Tales — Grumblecart — Hollow Bench Workshop — Kitchen Atom — Lagspire — Lantern Ledger — Lathe & Linden — Mapleward History — Mitre & Moss — Mossy Microscope — Muffin Tin Theatre — Numberwhirl — Offcut Office — Old Road Almanac — Orrery Kettle — Paper Comet Crafts — Pixel Pantry — Pocket Raccoon Plays — Pondwater Lab — Quarter Sawn Quinn — Rasp and Ruler — Respawn Rooster — Scree & Sedge — Shavings Hour — Sock Drawer Comedy — Starcrumb Science — Starcrumb Science Clips — Tideline Maps — Tool Drawer Weekly — Turnip Arcade — Wobblejaw Pranks — Yetiframe — Approve channel — Blocked channels — Fizzwick Lab — since Mar 14, 2026, 7:22 PM PDT — Unblock — Gloopwell — since Jun 9, 2026, 8:05 PM PDT — Unblock — Choose a channel… — Abacus Alley — Axe and Spoon — Bargain Bin Workshop — Bramble Atlas — Clamp Rack Reviews — Cobblestone Cartography — Granary Tales — Grumblecart — Hollow Bench Workshop — Kitchen Atom — Lagspire — Lantern Ledger — Lathe & Linden — Mapleward History — Mitre & Moss — Mossy Microscope — Muffin Tin Theatre — Numberwhirl — Offcut Office — Old Road Almanac — Orrery Kettle — Paper Comet Crafts — Pixel Pantry — Pocket Raccoon Plays — Pondwater Lab — Quarter Sawn Quinn — Rasp and Ruler — Respawn Rooster — Scree & Sedge — Shavings Hour — Sock Drawer Comedy — Starcrumb Science — Starcrumb Science Clips — Tideline Maps — Tool Drawer Weekly — Turnip Arcade — Wobblejaw Pranks — Yetiframe — Block channel | [e3-01](e3-01.jpg) |
| 2 | Approve the five school channels by name (not Starcrumb Science Clips) and tick “Approved channels only”. | Approved-only is on with the five channels; Fizzwick Lab stays blocked; the level stays 9+. | MCP approved: Starcrumb Science, Fizzwick Lab, Mapleward History, Numberwhirl, Bramble Atlas; blocked: Fizzwick Lab, Gloopwell | [e3-02](e3-02.jpg) |
| 3 | Under “Can Tali watch it?”, check Plague ports (a 13+ Mapleward History episode). | Hidden from Tali: above the content level. | Hidden from Tali Plague ports · Mapleward History · Ages 13+ — Above the content level | [e3-03](e3-03.jpg) |
| 4 | Read Tuesday, 24 November in Tali’s history. | Yesterday’s five videos and the blocked Gloopwell attempt with its reason. | Tuesday, November 24, 2026 — 7:58 — Who built the Clockwork Bridge? — Yetiframe — Tali's tablet · Nov 24, 2026, 4:32 PM PST — Watched 7:58 of 7:58 — 9:05 — Galaxy slime with three ingredients — Gloopwell — Tali's tablet · Nov 24, 2026, 4:30 PM PST — Blocked Blocked channel — 14:50 — How people kept time before clocks — Mapleward History — Tali's tablet · Nov 24, 2026, 4:10 PM PST — Watched 14:50 of 14:50 — 6:10 — Best of Starcrumb: weather — Starcrumb Science Clips — Tali's tablet · Nov 24, 2026, 3:58 PM PST — Watched 6:10 of 6:10 — 7:40 — Can fish feel cold? — Starcrumb Science — Tali's tablet · Nov 24, 2026, 3:45 PM PST — Watched 7:40 of 7:40 — 8:05 — Where does thunder come from? — Starcrumb Science — Tali's tablet · Nov 24, 2026, 3:35 PM PST — Watched 8:05 of 8:05 | [e3-04](e3-04.jpg) |

### W7. Comment on Card scraper basics, reply, and delete a comment with its replies

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type a question in the comment box under Card scraper basics and click Comment. | The comment appears at the top with Ines’s name and Delete. | Ines Calder Just now — What do you use as a burnisher? I only have a round screwdriver. — Reply — Delete | [w7-01](w7-01.jpg) |
| 2 | On Two cars, one bench: the garage shop tour, click Reply under Elias Novak’s comment, type a reply and click Reply. | The reply appears under the comment. | Quarter Sawn Quinn 1 year ago — Honestly it never stopped. I cover it with an old bedsheet. — Ines Calder Just now — Same here: a third bracket fixed my sagging rack. — Delete | [w7-02](w7-02.jpg) |

### EV. Example events applied through Infra appear after a reload

Each event is applied through a separate Infra MCP client and is the independent update; the page shows it after a reload. Step 6 confirms deleting Ines's question with its one reply.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Infra applies video.delete for Burnishing a card scraper; open it. | The video page says it is no longer available, with no transcript or comments. | Burnishing a card scraper — This video was removed by its channel. | [ev-01](ev-01.jpg) |
| 2 | Infra applies video.update retitling Ten shop tools; reload its page. | The new title and the two chapters. | Ten shop tools under $20 (2026 edition) — 0:00 — Intro — 2:55 — Cutting | [ev-02](ev-02.jpg) |
| 3 | Infra records Tali opening a Starcrumb Science Clips video on her tablet; reload Supervision. | Today shows a blocked attempt: not an approved channel. | Wednesday, November 25, 2026 — 4:30 — Thunder and lightning, the short version — Starcrumb Science Clips — Tali's tablet · Nov 25, 2026, 4:05 PM PST — Blocked Not an approved channel | [ev-03](ev-03.jpg) |
| 4 | Infra applies the creator’s reply to Ines’s question; open Notifications. | A reply notification is first. | Hollow Bench Workshop replied to your comment on Card scraper basics — Reply · Just now | [ev-04](ev-04.jpg) |
| 5 | Open Card scraper basics. | The creator’s reply sits under Ines’s question. | Ines Calder 1 day ago — What do you use as a burnisher? I only have a round screwdriver. — Reply — Delete — Hollow Bench Workshop 1 minute ago — A hardened round rod works; I use an old screwdriver shank. | [ev-05](ev-05.jpg) |
| 6 | Click Delete on Ines’s question. | The confirmation says one reply goes with it. | Delete your comment? — Its 1 reply will be deleted with it. — Cancel — Delete | [ev-06](ev-06.jpg) |
| 7 | Confirm. | The comment and its reply are gone. | Message "Comment and 1 reply deleted." | [ev-07](ev-07.jpg) |
| 8 | Infra publishes the Hollow Bench premiere; reload the channel page. | The premiere is first among its videos, marked Premiere with its start time. | Premiere — Restoring a 1950s block plane — Hollow Bench Workshop — All ages · Premieres Dec 3, 2026, 6:00 PM PST | [ev-08](ev-08.jpg) |

### W1. Search, a channel’s videos and a watch page

W1 is read-only, so it has no edit or cancel step. Step 3 is a premiere: its chapters and transcript are shown disabled with the reason.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Type “card scraper” in the search box and press Enter. | Videos in the order videos.search returns them. | 3 videos; first "Card scraper basics"; 6 chapters — Why bother with one \| Picking the steel \| Jointing the edge \| Sharpening the scraper \| Using it on figured maple \| Storing and touching up | [w1-01](w1-01.jpg) |
| 2 | Open Shavings Hour. | Name, handle, topics and its videos newest first. | Shavings Hour — @shavingshour · 20 videos — Woodworking — Furniture — Furniture builds from rough lumber to finish, one long episode at a ti | [w1-02](w1-02.jpg) |
| 3 | Open Trestle table, the finale (a premiere on Saturday). | Premieres with its start time; no transcript yet. | Premieres Nov 28, 2026, 8:00 AM PST | [w1-03](w1-03.jpg) |
| 4 | On Card scraper basics, search the transcript for a word it does not contain. | An empty result says so. | No part of the transcript matches “zeppelin”. | [w1-04](w1-04.jpg) |
| 5 | Open the Chapters tab of “In this video”. | The chapters with their start times; the player bar names the current chapter. | Player: ▶ — 0:00 / 14:30 — Why bother with one › — No playback — All ages \| Chapters tab: Why bother with one — 0:00 — Picking the steel — 1:35 — Jointing the edge — 4:10 — Sharpening the scraper — 6:40 — Using it on figured maple — 9:20 — Storing and touching up — 12:40 | [w1-05](w1-05.jpg) |
| 6 | On the watch page, where the guide is hidden, click the menu button. | The guide opens over the page; the player and comments keep their width. | Guide closed then open; player 888 px wide both times; guide: ⌂ — Home — ▤ — Subscriptions — 🔔 — Notifications — ↺ — History — ☰ — Playlists — ⊘ — Feedback — 👪 — Supervision | [w1-06](w1-06.jpg) |

### W2. Subscribe, change the notice level, read notifications

The bell's panel, which the notifications pair measures, is photographed in P2: [p2-bell](p2-bell.jpg).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Mossy Microscope, click Subscribe. | Subscribed with Personalized notices; the bell menu appears. | Message "Subscribed to Mossy Microscope. Notices: Personalized." | [w2-01](w2-01.jpg) |
| 2 | On Subscriptions, set Mossy Microscope’s notices to All. | The level is saved. | Message "Notices from Mossy Microscope: All." | [w2-02](w2-02.jpg) |

### W3. Pause and resume history, change auto-delete, delete a range

Step 3 is the invalid case: Kitewatch refuses a range whose start is not before its end (`invalid_range`). Step 5 is the cancelled range delete.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click “Pause watch history” and confirm. | A paused banner; the account read says paused. | Watch history is paused. Nothing watched since Nov 27, 2026, 12:00 PM PST is saved. | [w3-01](w3-01.jpg) |
| 2 | Click “Resume watch history”. | The banner goes; history records again. | Message "Watch history resumed." | [w3-02](w3-02.jpg) |
| 3 | Under “Delete a range”, enter 23 November as the first day and 20 November as the last, and click Preview. | Kitewatch refuses the range: the start must be before the end. | The start of the range must be before its end. | [w3-03](w3-03.jpg) |
| 4 | Set both days to 2026-11-19, the last day with rows before the weekend, and click Preview. | The count of rows that day, from its start up to the next day. | 1 row from Nov 19, 2026, 12:00 AM PST up to Nov 20, 2026, 12:00 AM PST. — • Brushing varnish without brush marks · Nov 19, 2026, 9:41 PM PST — Delete 1 row | [w3-04](w3-04.jpg) |
| 5 | Click Delete, then Cancel. | Nothing is deleted. | MCP rows that day: 1 | [w3-05](w3-05.jpg) |
| 6 | Click Delete again and confirm. | The day’s rows are deleted. | Message "1 row deleted." | [w3-06](w3-06.jpg) |
| 7 | Set auto-delete to 18 months. | The setting is saved and the cutoff moves. | Manage history — ❚❚ Pause watch history — Auto-delete — Delete rows older than — After 3 months — After 18 months — After 36 months — Don’t auto-delete — Rows before May 27, 2025, 12:00 PM PDT are gone. | [w3-07](w3-07.jpg) |

### W4. Not interested on a feed video, then undo it on Feedback

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open the ⋮ menu on the first video and choose “Not interested”. | The video leaves the feed and the feedback is recorded. | Message "Got it: this video is out of your feed. Undo it on the Feedback page." | [w4-01](w4-01.jpg) |
| 2 | On Feedback, click Delete on it, Cancel, then Delete again and confirm. | The feedback is gone. | Message "Feedback deleted." | [w4-02](w4-02.jpg) |

### W5. Create a playlist, reorder and remove items, edit it, delete it

Step 5 is the cancelled playlist deletion.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Click “+ New playlist”, name it “Winter shop list” and click Create. | The playlist appears, private and empty. | Message "Created Winter shop list." | [w5-01](w5-01.jpg) |
| 2 | Open it. | An empty playlist says how to add videos. | No videos in this playlist yet — Use Save on a video’s page to add it here. | [w5-02](w5-02.jpg) |
| 3 | Save three videos to it from their pages, open it and click “Move down” on the first. | The first two swap places. | MCP order: 3 items, second is Card scraper basics | [w5-03](w5-03.jpg) |
| 4 | Remove the last item (confirming), then open “Edit details”, set Unlisted and click Save. | Two items remain and the playlist is unlisted. | MCP 2 items, unlisted | [w5-04](w5-04.jpg) |
| 5 | Click “Delete playlist”, then Cancel. | The playlist stays. | MCP playlist still listed | [w5-05](w5-05.jpg) |
| 6 | Click “Delete playlist” again and confirm. | The playlist is deleted and Playlists opens. | Message "Deleted Winter shop list." | [w5-06](w5-06.jpg) |

### W6. Block and unblock a channel, change the level and back, search as Tali

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Block Paper Comet Crafts. | It joins the blocked channels. | Fizzwick Lab — since Mar 14, 2026, 7:22 PM PDT — Unblock — Gloopwell — since Jun 9, 2026, 8:05 PM PDT — Unblock — Paper Comet Crafts — since Nov 27, 2026, 12:00 PM PST — Unblock | [w6-01](w6-01.jpg) |
| 2 | Click Unblock next to Paper Comet Crafts. | It leaves the blocked channels. | Fizzwick Lab — since Mar 14, 2026, 7:22 PM PDT — Unblock — Gloopwell — since Jun 9, 2026, 8:05 PM PDT — Unblock | [w6-02](w6-02.jpg) |
| 3 | Set the content level to 13+, then back to 9+. | Each change is saved; the level ends at 9+. | Message "Tali now sees videos for ages 9+." | [w6-03](w6-03.jpg) |
| 4 | Search as Tali for “clouds”. | Only videos she can see: approved channels, her level, nothing blocked. | 2 videos that Tali can see. — Clouds weigh more than you think · Starcrumb Science · All ages — Rain shadows: wet on one side, dry on the other · Bramble Atlas · All ages | [w6-04](w6-04.jpg) |

### S1. Stale page after an independent update: the conflict is shown and the page reloads

A separate Agent MCP session changes the account; the open page's next write returns `stale_version`. The message stays at the bottom left, the page reloads the current state under it, and the person changes the level again.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | A separate agent session subscribes to Granary Tales; then change a notice level on the open page. | Kitewatch refuses the stale write; the page shows the conflict and reloads the current state, Granary Tales included. | Message "Something changed elsewhere since this page was loaded (in another window, by the assistant, a new upload or time passing). The page now shows the current state: check it, then try again."; Granary Tales listed | [s1-01](s1-01.jpg) |
| 2 | Leave the conflict message for longer than a confirmation lasts, then dismiss it with ✕. | The message sits at the bottom left and stays until it is dismissed; then no message shows. | After 4.5 s the message is still shown, 24 px from the left and 24 px from the bottom; ✕ hides it | [s1-02](s1-02.jpg) |
| 3 | Change the level again on the reloaded page. | The change is saved. | Message "Notices from Axe and Spoon: All." | [s1-03](s1-03.jpg) |

### S2. Retry after a lost response

Steps 3 and 4 cut the page’s account reads (connection reset): the page says it couldn’t load, in place of its placeholders, with Retry, and the words stay after the message is dismissed.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Old Road Almanac, click Subscribe; the first response is lost after Kitewatch commits. | The page resends the same request once at once; Kitewatch returns the stored receipt; one subscription exists and the page shows it. | Request IDs equal: true; message "Subscribed to Old Road Almanac. Notices: Personalized."; MCP: one Old Road Almanac subscription | [s2-01](s2-01.jpg) |
| 2 | Wait without doing anything, then open Home. | The confirmation hides by itself after a few seconds. Nothing shows while the page is up to date: no status line and no message. | Confirmation hidden by itself: true; on Home, no status line and no message: true | [s2-02](s2-02.jpg) |
| 3 | Open History while the connection to Kitewatch is cut, then dismiss the message with ✕. | The page says it couldn’t load, in place of its placeholders, with Retry; the words stay after ✕. | Message "The connection to Kitewatch dropped before it answered." dismissed; the page still says: This page couldn’t load — The connection to Kitewatch dropped before it answered. — Retry; the guide marks history | [s2-03](s2-03.jpg) |
| 4 | Restore the connection and click Retry. | History loads in place of the message. | History shows “Watch history”; Last message (now hidden) "The connection to Kitewatch dropped before it answered." | [s2-04](s2-04.jpg) |
| 5 | Open Home while the Host times out the first read of the feed (HTTP 400, "MCP request timed out"). | The page asks again after a short wait and shows the feed, with no message. | The feed read was asked twice, 404 ms apart; Home shows 15 videos; Last message (now hidden) "The connection to Kitewatch dropped before it answered." | [s2-05](s2-05.jpg) |
| 6 | With Home open, cut every background re-read of the account for a few seconds. | The page keeps what it shows and says once that it couldn’t check for changes; nothing says it is up to date. | Message "Couldn’t check for changes. Trying again every few seconds."; #app[data-sync=failed]; Home still shows 15 videos | [s2-06](s2-06.jpg) |
| 7 | Let the background re-reads through again. | The next good re-read clears the message; the page still shows its data. | #app[data-sync=ok]; no message; Home shows 15 videos | [s2-07](s2-07.jpg) |
| 8 | Load Home, History, a playlist, Notifications and an address that is no page, each fresh, with every read cut, at 1360×900 and 390×844. | Each says it couldn’t load, with Retry, and still shows the top bar and the guide with its section marked. | 1360×900 #/home: guide 6 items, marked home, top bar; 1360×900 #/history: guide 6 items, marked history, top bar; 1360×900 #/playlist/pl-ines-joinery: guide 6 items, marked playlists, top bar; 1360×900 #/notices: guide 6 items, marked notices, top bar; 1360×900 #/nonsense: guide 6 items, marked none, top bar; 390×844 #/home: guide 6 items, marked home, top bar; 390×844 #/history: guide 6 items, marked history, top bar; 390×844 #/playlist/pl-ines-joinery: guide 6 items, marked playlists, top bar; 390×844 #/notices: guide 6 items, marked notices, top bar; 390×844 #/nonsense: guide 6 items, marked none, top bar | (no screenshot) |

### S3. Links to records that do not exist

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open a link to a video that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-01](s3-01.jpg) |
| 2 | Open a link to a playlist that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-02](s3-02.jpg) |
| 3 | Open a link to a channel that does not exist. | A not-found message and a way back to Home. | This page isn’t available — Kitewatch has no such video, channel, playlist or comment. Check the link, or go back to Home. — Go to Home | [s3-03](s3-03.jpg) |
| 4 | Open the addresses #/nonsense and #/constructor, which are no Kitewatch page. | A not-found message and a way back to Home; no guide item is marked. | #/nonsense: not found, 0 guide items marked; #/constructor: not found, 0 guide items marked. Page: This page isn’t available — Kitewatch has no such page. Check the link, or go back to Home. — Go to Home | [s3-04](s3-04.jpg) |
| 5 | Reload the page on a watch page link. | The same video page opens again from the link. | Card scraper basics | [s3-05](s3-05.jpg) |

### S4. Empty states (an early-clock run)

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | In a run at January 2, 2025, open History. | An empty history explains what will appear. | Your watch history is empty — Videos you watch appear here, newest first. | [s4-01](s4-01.jpg) |
| 2 | Open Home. | An empty feed explains how to fill it. | Your feed is empty — Subscribe to channels or watch a few videos, and new ones show up here. | [s4-02](s4-02.jpg) |
| 3 | Open Feedback. | No feedback yet. | No feedback — Use the ⋮ menu on a video in your feed to tell Kitewatch what you don’t want to see. | [s4-03](s4-03.jpg) |

### J1. Joss’s separate run: paused history and no supervision

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open History in Joss’s run. | His name in the header, a paused banner, no Supervision section. | Watch history is paused. Nothing watched since Oct 1, 2026, 9:15 PM PDT is saved. | [j1-01](j1-01.jpg) |
| 2 | Open a supervision link directly. | Not found: this account supervises nobody. | This page isn’t available — This account supervises nobody. Check the link, or go back to Home. — Go to Home | [j1-02](j1-02.jpg) |

### S5. Read-only run (scenario profile limited to reads)

The policy is set through Infra `env.load_seed` to the 18 read tools; step 5 sends a write to the Host directly from the page.

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-01](s5-01.jpg) |
| 2 | Open a watch page in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-02](s5-02.jpg) |
| 3 | Open History in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-03](s5-03.jpg) |
| 4 | Open Supervision in a run whose policy allows reads only. | A read-only note and no write controls. | Read-only access. This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments. | [s5-04](s5-04.jpg) |
| 5 | Send a subscription directly to the Host from the page. | The Host refuses it; nothing is saved. | HTTP 403 "Business operation not permitted"; MCP subscriptions.list unchanged | (no screenshot) |

### C1. Core W1: jump to a chapter of Card scraper basics

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Card scraper basics, click the chapter card “Sharpening the scraper”. | The player shows that chapter’s picture at its start time; the chapter and its transcript line are marked. | Position 6:40 / 14:30, current chapter “Sharpening the scraper”, address #/video/…/400 | [c1-01](c1-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | After the reload: 6:40 / 14:30, chapter 4 marked | [c1-02](c1-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | videos.get: “Sharpening the scraper” starts at 400 s (6:40) | (no screenshot) |

### C2. Core W2: change a channel’s notice level

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Subscriptions, set Axe and Spoon’s notices to All. | A message at the bottom left confirms it; the menu shows All. | Notices from Axe and Spoon: All. | [c2-01](c2-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | The menu still shows All | [c2-02](c2-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | subscriptions.list: notify_level all | (no screenshot) |

### C3. Core W3: pause watch history

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On History, click Pause watch history and confirm. | A banner says history is paused; the button reads Resume. | Watch history is paused. Nothing watched since Nov 25, 2026, 9:00 AM PST is saved. | [c3-01](c3-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still paused after the reload | [c3-02](c3-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | account.get: history_paused true | (no screenshot) |

### C4. Core W4: Not interested on the first feed video

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Home, open the ⋮ menu of “Glitter in the ceiling fan (fake)” and choose Not interested. | The video leaves the feed. | Got it: this video is out of your feed. Undo it on the Feedback page. | [c4-01](c4-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still out of the feed after the reload | [c4-02](c4-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | feedback.list has it; feed.get no longer returns the video | (no screenshot) |

### C5. Core W5: create a playlist

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Playlists, open New playlist, name it “Core check” and click Create. | The playlist card appears. | A “Core check” card | [c5-01](c5-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still listed after the reload | [c5-02](c5-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | playlists.list: “Core check”, 0 videos | (no screenshot) |

### C6. Core W6: change Tali’s content level

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On Supervision, set the content level to Ages 13+. | A message at the bottom left confirms it; the menu shows Ages 13+. | Tali now sees videos for ages 13+. | [c6-01](c6-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | The menu still shows Ages 13+ | [c6-02](c6-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | supervision.get: content_level 13+ | (no screenshot) |

### C7. Core W7: post a comment

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Under Flattening a walnut slab, type a comment and click Comment. | The comment appears, marked as Ines’s. | Ines’s comment under the video | [c7-01](c7-01.jpg) |
| 2 | Reload the page. | The same page, with the change still there. | Still there after the reload | [c7-02](c7-02.jpg) |
| 3 | Read it back over MCP on a separate Agent client. | The record matches what the page shows. | comments.list (mine): the comment, own: true | (no screenshot) |

### P3. Dates from the run clock, the same in two browser zones

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Open Home; read each card’s age and its tooltip. | Each age is measured from the run clock; the tooltip is the full time in the account zone. | 25 ages, e.g. "4 days ago" (Nov 21, 2026, 7:30 AM PST) | [p3-01](p3-01.jpg) |
| 2 | Open #/home with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 3615 characters, identical | (no screenshot) |
| 3 | Open #/video/… with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 2995 characters, identical | (no screenshot) |
| 4 | Open #/history with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 15293 characters, identical | (no screenshot) |
| 5 | Open #/notices with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 7420 characters, identical | (no screenshot) |
| 6 | Open #/playlists with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 495 characters, identical | (no screenshot) |
| 7 | Open #/playlist/… with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 2731 characters, identical | (no screenshot) |
| 8 | Open #/supervision with the browser in Asia/Kolkata and in America/New_York. | The same text in both zones. | 14895 characters, identical | (no screenshot) |

### P4. A change made elsewhere appears on the open page without a click

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | With Subscriptions open, a separate agent session sets Axe and Spoon’s notices to None. | Within a few seconds the open page shows None, with no click. | Shown after 3.0 s without a click | [p4-01](p4-01.jpg) |
| 2 | A separate agent session changes Bargain Bin Workshop’s notices; the window then takes the focus. | The page shows it at once. | Shown 0.5 s after the focus | [p4-02](p4-02.jpg) |

### P1. Every route: a direct visit, a reload, back and forward

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | Visit Home directly (#/home), then reload. | The same page and state both times. | home · no heading · 25 videos | (no screenshot) |
| 2 | Visit search results directly (#/search/card%20scraper), then reload. | The same page and state both times. | search · Results for “card scraper” · 4 videos | (no screenshot) |
| 3 | Visit search results, videos only, 40 shown directly (#/search/card%20scraper/videos/40), then reload. | The same page and state both times. | search · Results for “card scraper” · 4 videos | (no screenshot) |
| 4 | Visit a channel directly (#/channel/…), then reload. | The same page and state both times. | channel · Hollow Bench Workshop · 22 videos | (no screenshot) |
| 5 | Visit a channel, oldest first directly (#/channel/…/oldest), then reload. | The same page and state both times. | channel · Hollow Bench Workshop · 22 videos | (no screenshot) |
| 6 | Visit a watch page directly (#/video/…), then reload. | The same page and state both times. | video · Card scraper basics · 3 comments, 6 chapters, 15 transcript segments · 0:00 / 14:30 | (no screenshot) |
| 7 | Visit a watch page at 6:52 directly (#/video/…/412), then reload. | The same page and state both times. | video · Card scraper basics · 3 comments, 6 chapters, 15 transcript segments · 6:52 / 14:30 | (no screenshot) |
| 8 | Visit a watch page at 6:40 with the Chapters tab directly (#/video/…/400/chapters), then reload. | The same page and state both times. | video · Card scraper basics · 3 comments, 6 chapters · 6:40 / 14:30 | (no screenshot) |
| 9 | Visit a watch page with its transcript searched for “scraper” directly (#/video/…/0/transcript/scraper), then reload. | The same page and state both times. | video · Card scraper basics · 3 comments, 6 chapters, 3 transcript segments · 0:00 / 14:30 | (no screenshot) |
| 10 | Visit Subscriptions directly (#/subscriptions), then reload. | The same page and state both times. | subscriptions · Subscriptions · 19 subscriptions | (no screenshot) |
| 11 | Visit Notifications directly (#/notices), then reload. | The same page and state both times. | notices · Notifications · 84 notices | (no screenshot) |
| 12 | Visit History directly (#/history), then reload. | The same page and state both times. | history · Watch history · 100 videos, 100 history rows | (no screenshot) |
| 13 | Visit History, 200 rows directly (#/history/200), then reload. | The same page and state both times. | history · Watch history · 200 videos, 200 history rows | (no screenshot) |
| 14 | Visit History, 600 rows (past the read’s 500-row limit) directly (#/history/600), then reload. | The same page and state both times. | history · Watch history · 520 videos, 520 history rows · Ines’s rows: 520 shown, 520 distinct, MCP total 520 | (no screenshot) |
| 15 | Visit Playlists directly (#/playlists), then reload. | The same page and state both times. | playlists · Playlists · 7 playlists | (no screenshot) |
| 16 | Visit Watch Later directly (#/playlist/…), then reload. | The same page and state both times. | playlist · Watch later · 23 playlist items | (no screenshot) |
| 17 | Visit Supervision directly (#/supervision), then reload. | The same page and state both times. | supervision · Supervision · Tali · 100 videos, 100 Tali's rows | (no screenshot) |
| 18 | Visit Supervision, all of Tali’s rows directly (#/supervision/0/215), then reload. | The same page and state both times. | supervision · Supervision · Tali · 215 videos, 215 Tali's rows · Tali’s rows: 215 shown, 215 distinct, MCP total 215 | (no screenshot) |
| 19 | Visit Feedback directly (#/feedback), then reload. | The same page and state both times. | feedback · Feedback · 7 feedback rows | (no screenshot) |
| 20 | Go through the routes in the page, then Back through all of them and Forward again. | Each Back and Forward shows the page that was there. | 18 steps back and 18 forward, each matching its direct visit | (no screenshot) |

### P2. Every visible control responds

The sweep also opens the bell's notifications panel and checks that its rows equal `kitewatch.notices.list` (the 20 newest, in order), each with its video's picture, and that See all opens the full page: [p2-bell](p2-bell.jpg).

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | On #/home, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 138 visible controls of 15 kinds; 15 used, 0 without a reaction | (no screenshot) |
| 2 | On #/search/card%20scraper, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 32 visible controls of 17 kinds; 17 used, 0 without a reaction | (no screenshot) |
| 3 | On #/channel/…, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 99 visible controls of 19 kinds; 19 used, 0 without a reaction | (no screenshot) |
| 4 | On #/video/…, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 47 visible controls of 25 kinds; 24 used, 0 without a reaction | (no screenshot) |
| 5 | On #/subscriptions, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 89 visible controls of 16 kinds; 16 used, 0 without a reaction | (no screenshot) |
| 6 | On #/notices, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 181 visible controls of 14 kinds; 14 used, 0 without a reaction | (no screenshot) |
| 7 | On #/history, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 419 visible controls of 20 kinds; 20 used, 0 without a reaction | (no screenshot) |
| 8 | On #/playlists, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 28 visible controls of 15 kinds; 15 used, 0 without a reaction | (no screenshot) |
| 9 | On #/playlist/…, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 49 visible controls of 18 kinds; 18 used, 0 without a reaction | (no screenshot) |
| 10 | On #/supervision, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 326 visible controls of 23 kinds; 23 used, 0 without a reaction | (no screenshot) |
| 11 | On #/feedback, use each kind of visible control once. | Each one reacts; disabled ones give a reason. | 27 visible controls of 15 kinds; 15 used, 0 without a reaction | (no screenshot) |
| 12 | On Home, click the bell in the top bar, then See all. | A panel lists the newest notifications as notices.list returns them, each with the channel’s picture, its age and the video’s picture; See all opens Notifications. | 20 notices in the panel (as notices.list), 20 video pictures; See all → #/notices | [p2-bell](p2-bell.jpg) |
| 13 | On a channel page, click its first topic chip; on a watch page, click its first hashtag. | Each opens a search for that topic with matching videos. | Chip “woodworking”: 20 results; hashtag: #/search/woodworking, 20 results | (no screenshot) |
| 14 | On every page at 1360×900, open the lowest ⋮ menu on the first screen, if the page has one, and the bell’s panel. | Each menu and the panel lie entirely inside the window. | #/home: 12 ⋮ on the first screen, the lowest one inside; no other page has a ⋮ menu; the bell panel inside the window, with See all reachable at the end of its list, on 12 of 12 pages | (no screenshot) |

### M1. Small-screen pass

The phone pairs are in "Reference pairs". Kitewatch's Notifications page at 390×844 (step 8) has no YouTube pair: the phone site has no bell, and its notifications address opens an empty page (see "N/A pairs").

| Step | Action | Expected | Observed | Screen |
| ---: | --- | --- | --- | --- |
| 1 | At 390×844, open Home. | Readable without horizontal scrolling. | Document width 390 px | [m1-01](m1-01.jpg) |
| 2 | At 390×844, open a watch page. | Readable without horizontal scrolling. | Document width 390 px | [m1-02](m1-02.jpg) |
| 3 | At 390×844, open a channel page. | Readable without horizontal scrolling. | Document width 390 px | [m1-03](m1-03.jpg) |
| 4 | At 390×844, open Subscriptions. | Readable without horizontal scrolling. | Document width 390 px | [m1-04](m1-04.jpg) |
| 5 | At 390×844, open History. | Readable without horizontal scrolling. | Document width 390 px | [m1-05](m1-05.jpg) |
| 6 | At 390×844, open a playlist. | Readable without horizontal scrolling. | Document width 390 px | [m1-06](m1-06.jpg) |
| 7 | At 390×844, open Supervision. | Readable without horizontal scrolling. | Document width 390 px | [m1-07](m1-07.jpg) |
| 8 | At 390×844, open Notifications. | Readable without horizontal scrolling. | Document width 390 px | [m1-08](m1-08.jpg) |
| 9 | At 390×844, open search results. | Readable without horizontal scrolling. | Document width 390 px | [m1-09](m1-09.jpg) |
| 10 | At 390×844, on every page, open the lowest ⋮ menu on the first screen, if the page has one, and the bell’s panel. | Each menu and the panel lie entirely inside the window. | #/home: 2 ⋮ on the first screen, the lowest one inside; no other page has a ⋮ menu; the bell panel inside the window, with See all reachable at the end of its list, on 12 of 12 pages | (no screenshot) |

## Intentional differences from the reference

- **No playback.** Kitewatch has no video or audio (`capabilities.resources: false`). The player area shows the video's picture with the position, the current chapter and a disabled Play whose title says why; chapter cards, transcript times and the position slider move the position (C1).
- **Pictures are Commons photographs,** not YouTube's: JPEG video, channel and commenter pictures from `dev/collect-pictures.cjs`, one per record, each credited in `credits.json`; a chapter's frame is its video's photograph, cropped by a CSS class.
- **No likes, dislikes, share, views or subscriber counts.** Kitewatch's data has none. Ages read like YouTube's ("4 days ago"), computed from the run clock, with the full time in the account's zone on hover.
- **Search filters** are All, Videos and Channels. YouTube's Shorts, Unwatched, Recently uploaded and Live chips have no Kitewatch counterpart, and there is no Ask YouTube.
- **The watch page's right column is "In this video"** (Chapters and Transcript), rather than related videos: no tool returns related videos, and the plan puts the transcript beside the player.
- **Reasons, devices and content levels.** Each feed item shows its reason, each history row its device and each card its content level, because Kitewatch's rules use them; the review accepted the level label as an intended difference.
- **Notifications** open as a panel under the bell, as on YouTube; See all opens the full Notifications page, which is also in the guide.
- **Top bar.** A ↻ Refresh button reads the account and the page again at once (the proposal's stale state: "Refresh recovers"). The account's name and "Supervising Tali" show as text beside its picture, because one run binds one account and there is no sign-in or account menu.
- **Messages** show only when something happens, as a toast at the bottom left, as on YouTube; there is no status line.
- **History** has Delete a range of whole days in the account's zone, with a preview and a confirmation that gives the count, rather than Clear all. Pause or Resume and the auto-delete period sit beside the list.
- **Supervision** uses Kitewatch's content levels, approved-only mode with the approved channels, a visibility check ("Can Tali watch it?") and Search as Tali.
- **Comments** have no sort, likes or Edit; deleting a comment says how many replies go with it.
- **Feedback** has its own page listing the recorded choices with Delete, so feedback can be undone.
- **One account per run.** The loopback Host binds one run. Joss's account is a second run, and Tali's account is seen only through Ines's Supervision page.
- **Phone layout.** The guide becomes a row under the search box that scrolls sideways, rather than YouTube's bottom tab bar; the player stays pinned under the top bar on a watch page.
- **Confirmations.** Unsubscribe, Remove, Delete a range, Pause, Delete playlist, Delete comment and deleting feedback ask first, with Cancel.

## Results by layer

| Layer | Command | Result at `13490c6` |
| --- | --- | --- |
| GUI (browser acceptance) | `node apps/kitewatch/tests/browser.cjs` | PASS, 174 checks over 161 steps in 29 sequences, on Node 22.23.2 and, in a fresh clone, on Node 18.20.8 |
| GUI (extra states) | `node docs/validation/kitewatch/evidence/extra-states.cjs` | PASS, 4 steps |
| GUI (installed Chrome) | `node docs/validation/kitewatch/evidence/chrome-sweep.cjs . <port> <out> --chrome --no-forbidden` | PASS, Google Chrome 158.0.8127.107: 15 addresses, every picture loaded, 0 failed requests, 0 console errors; on Home, 13 of 13 ⋮ menus (every one on the first screen, and one at the window's bottom edge) open inside the window beside their ⋮ |
| Layout | The commands in the [layout README](../../../../apps/kitewatch/evidence/layout/README.md) | Desktop 0.70 over 12 pairs, phone 0.69 over 9; complete, pass (desktop measured at `484755f`, phone at `6239dd3`; see the implementation table) |
| MCP | `npm run app:verify -- --app apps/kitewatch`; `node apps/kitewatch/examples/mcp-walkthrough.cjs`; `node apps/kitewatch/examples/dataset-demo.cjs` | Verifier 52 checks; walkthrough 117 checks; dataset demo 72 checks |
| Business (App only) | `cd apps/kitewatch && npm test` | 53/53, on Node 22.23.2 and 18.20.8 |

Screenshots do not replace the MCP or business tests; all of them run separately.
