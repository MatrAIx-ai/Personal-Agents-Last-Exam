# Wirewalk 1.0.0: implementation and verification

Owner: @byshail. App `wirewalk` 1.0.0 under `apps/wirewalk/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.
- **Scenario dependencies:** the walkthrough alone also uses Mail 1.3.0 and Calendar 1.3.0 from the checkout.
- **Plan:** it implements the plan in [PR #209](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209), `proposals/environment/wirewalk.md` at `ef524fc1b1882ead45879862862b96b360ee8cfc`.
- **Approval:** the assigned Track reviewer approved that plan for implementation on 2026-11-24: review state `APPROVED` at 01:27:28Z, and `/approve-plan` for that commit at 01:27:39Z. The proposal file is unchanged since that commit (blob `79ea5b93c3555b818290b114dd10fed3e669007f`).
- **Commits:** the package is at commit `17674c9c` ([Revision of 2026-12-13](#revision-of-2026-12-13)). It was at `0ad4d05e` before that, and at `adc357d` until the picture revision of 2026-12-05 (`27d98668`, `e1147606`, `8df06ec0`, then `0ad4d05e`; see [Revision of 2026-12-05](#revision-of-2026-12-05)). This report is updated in the next commit, which changes only `docs/validation/`. The first submission was `3eb7219` (package `a24e611`); this revision answers the v1 review of 2026-11-26 and its follow-up (the list of dataset posts that assume the example events) with the [evaluation dataset](#evaluation-dataset-and-clock-cutoff-added-after-plan-approval-260) and a [statement on CI](#ci-and-the-base-validator-at-the-submitted-revision). `7607709` and `5197a43` made an agent bookmark that replaces a seeded later one report it in the receipt (`f31cc02` moves that report to Infra, [below](#task-evaluation-later-bookmarks-re-review-of-4006272)), and `be61b85` makes the walkthrough pass on current `main` as well ([CI](#ci-and-the-base-validator-at-the-submitted-revision)). `e855948` applies the full dataset check that the Media reviews of 2026-11-28 call the current review standard, before any review asked for it. It checks post texts against their own dates and times, and the reader's bookmark hours ([dataset realism check](#dataset-realism-check-of-2026-11-28)). `7bc3871` adds the business web page that the reviewer's GUI follow-up of 2026-11-29 asked for, in addition to the approved MCP delivery ([Web page](#web-page-gui-follow-up-of-2026-11-29)). `aa22794` shows every time on the page in the reader's account time zone and keeps internal IDs off the page. No reviewer asked for it: it applies to Wirewalk what the 2026-11-30 review of two sibling Apps asked of theirs ([Web page update](#web-page-update-2026-12-01)). The [GUI iteration of 2026-12-02](#gui-iteration-2026-12-02) answers the reviewer's note on `db99de4`: `9b87182` merges `main` at `a53babc`, whose Web Host serves an App's declared same-origin files; `3ee6cde`, `d6442b9`, `2854118`, `afc3f5c`, `4c31ab2`, `60d6f59`, `a9dae3d`, `594099b`, `5e3faf3` and `adc357d` change the page and its browser test; `be2b034` and `bff3196` add the layout comparison with X. The GUI work added after the plan's approval is listed [against the approval baseline](#gui-work-added-after-approval).

This document records implementation evidence; it claims no acceptance. It follows `docs/gui-standard.md`, `docs/submission-evidence.md` and the review checklist at `main` `4d815e7`.

Checked on 2026-12-03 (UTC) on macOS 27.2.1 (Darwin arm64) with Node v22.23.2 and v18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium; the layout comparison used installed Google Chrome through Python Playwright 1.56.0. Versions, the package hash and every count below are in [wirewalk/index.json](wirewalk/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Revision of 2026-12-13

**What the follow-up asked.** skyve2012's follow-up of 2026-12-13 on `6e4ce8f` ([comment 7682084850](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7682084850)) asked to:
- align the narrow Home and Bookmarks against X and add a narrow capture where accessible, since the desktop average does not show that the saved view is close;
- click post → bookmark → Bookmarks → reload, and check that the post appears once and that the same post is returned over MCP;
- confirm that a failed load does not leave the navigation stuck on the wrong page;
- keep signed-out or mismatched-data states labelled qualitative.

**What changed, in `17674c9c`** (all in `apps/wirewalk/`; no tool, schema, business rule or record changed):
- **Failed and overtaken navigation.** Before the fix, with Wirewalk's reads answered by HTTP 500 or late, two things went wrong (seen by the contributor; the committed evidence is the fixed behaviour, in S6 and M3). After a failed or still-loading Bookmarks, a click on Home or Back left Bookmarks highlighted and titled over Home's address, with a second error panel or a spinner that never stopped. And Home's posts, answered late, were drawn under the Search item after the reader had moved on. Now a navigation shows its own place at once, and a read for a place the reader has left draws nothing, success or failure. The side panels follow the place on arrival.
- **Picture credits at every width.** A short footer under the list links to the Picture credits page; before, the only link was in the side column, which is hidden at 1023 px and less.
- **Phone layout.** At 699 px and less, Home and Bookmarks follow X's phone pages, with Wirewalk's existing features only: a 53 px top bar (your account's initials, Wirewalk's mark, Refresh) over a row naming Home with its post count, a back arrow on Bookmarks, a 54 px bar of navigation icons, and post rows 16 px at the sides with name, handle and time on one line. The desktop page is unchanged.
- **Tests.** M1 steps 4 and 5 (the footer's Picture credits link at 390×844); browser sequences W5 and M2 (the click-through at 1360×900 and 390×844) and S6 and M3 (failed and overtaken navigation at 1360×900 and 390×844).
- **Layout evidence.** The phone pairs in `apps/wirewalk/evidence/layout/narrow/`, with `capture/narrow.py` and `capture/narrow_ads.py`.

**Evidence** ([GUI evidence index](wirewalk/evidence/README.md#revision-of-2026-12-13-failed-navigation-and-phone-layout)):
- **Browser test.** It passes on the committed tree of `17674c9c` in installed Google Chrome: 172 checks over 105 steps in 16 sequences (Chrome 158.0.8127.108, Playwright 1.56.1, Node 22.23.5, 2026-12-14 03:31–03:36 UTC; package SHA-256 `16b7fd58e79552e58a0a43ba20965d7ee9991e9ea1d1180100e7adbc765b42bd`, tree clean). The control sweep covers 1,714 visible controls on 10 routes (1,704 before; the footer adds one link per route), 387 distinct effects operated. 115 page states were scanned, with 0 hits.
- **Click-through.** W5 bookmarks Green Line Service's post p03 from its page at 1360×900, and M2 bookmarks Corvale Scanner's post p02 at 390×844. After the reload each is first on Bookmarks and listed once (133 and 134 posts). `wirewalk.bookmarks.list`, read by a separate Agent MCP client on the same run, returns the same post first, once, and the same list as the page.
- **Failed navigation.** S6 (1360×900) and M3 (390×844) check that after each navigation the address, the highlighted item, the header and the list name the same place, during an outage, after a pending read and when a late success or failure arrives.
- **Phone layout.** Wirewalk's Home and Bookmarks at 390×844 were measured against X's phone Home and History → Bookmarks, saved signed in on 2026-12-14 at 01:24:01 and 01:24:32 UTC in Chrome DevTools' device mode (iPhone 12 Pro preset, 390 px) and blurred: home 0.70, bookmarks 0.66 (flagged as more alike X's Home; the top bar row decides it).
  - The alignment evidence is the box-by-box table in the [layout README](../../apps/wirewalk/evidence/layout/README.md#what-changed-at-phone-width).
  - Top bar: 107 px on X's Home and on Wirewalk's Home (56 px before).
  - Bottom bar: 54 px on both (58 px before).
  - Post rows: 16 px at the sides on both (12 px before).
  - Name, handle and time on one line on both.
- **Desktop layout.** The footer is the only change at this width, and the skill leaves footers out of its measurement. Wirewalk's side was published again: the page height moved and, through it, the post page's picture share (post 0.5520 → 0.5511). Every score is the same to two decimals: average 0.65 (0.6547; home 0.57, post 0.55, profile 0.76, search 0.89, bookmarks 0.51).
- **Other checks.** `npm test` (28 of 28) passes, and `npm run app:verify -- --app apps/wirewalk` passes (40 of 40, the same package SHA-256).

**Not claimed:**
- **The phone scores do not show the alignment.** They barely moved (home 0.69 → 0.70, bookmarks 0.66 → 0.66). The skill joins the header and the short bordered post rows into its top bar, which caps at 300 px on Wirewalk's side. It does not see a bar fixed at the bottom of the window. And it counts initials avatars as text.
- **All seven pairs are qualitative.** One rule: a pair is qualitative when its two sides show different data and that difference, not the layout, explains its lowest-agreeing rows. X's side shows real accounts' posts, mostly with large media, and on Home and Bookmarks the contributor's personalised feed (with an ad) and their own saved posts; Wirewalk's are synthetic, text-first posts.
- **The desktop average does not show that the saved view is close.** Bookmarks scores 0.51 (0.5052), barely above the 0.50 pass mark, and is flagged as more alike X's post page.

**Not regenerated, or not run:**
- the runtime, dataset-demo, MCP-walkthrough, reference-suite, base-runtime and coverage JSON files;
- the Node 18 run;
- a browser run in Playwright's bundled Chromium (the Chromium run of 2026-12-05 is historical).

The X desktop reference screens are those of 2026-12-02. This document's sections below describe earlier packages unless they name this revision.

## Revision of 2026-12-05

The picture revision (`27d98668`, `e1147606`) answers the GUI review of 2026-12-05 on #209: 180 real Wikimedia Commons photographs, each with its source, author and licence in `apps/wirewalk/gui/public/img/credits.json`, replace the drawn SVG pictures. A check of that revision led to `8df06ec0`:
- the "On this page" panel of Home and search is also on a post page and on Bookmarks, where X stacks a second panel too;
- one link-card photograph with part of a person in it was replaced;
- licence addresses are `https` in `credits.json` itself.

A second check led to `0ad4d05e`: a navigation empties the "On this page" panel until the new list is drawn, so a failed read no longer leaves the previous page's accounts there; the READMEs say that on a post page the panel lists the conversation's accounts only.

Its evidence is in [the GUI evidence index](wirewalk/evidence/README.md#revision-of-2026-12-05-real-pictures):
- the browser test passes on the committed tree of `0ad4d05e` (134 checks over 69 steps, Chromium 159.0.8154.6, Playwright 1.65.2, Node 22.23.5; package SHA-256 `4967866550cfd2164aaf9ef187345cd3c9e8fcb1848667c40b375f79d4dbaac6`, tree clean);
- the layout comparison of Wirewalk's side against the unchanged X facts, measured on the page of `8df06ec0` and not repeated (no loaded page changed since), is complete with average 0.65 (home 0.57, post 0.55, profile 0.76, search 0.89, bookmarks 0.51); all five pairs are at or above the 0.50 pass mark, **bookmarks only barely (0.5052)**, and four pairs carry the "more alike another reference page" warning, which the contributor checked by eye (each pair shows the same kind of page on both sides);
- `npm test` (28 of 28) and `npm run app:verify -- --app apps/wirewalk` pass.

**Not regenerated:** the runtime, dataset-demo, MCP-walkthrough, reference-suite, base-runtime and coverage JSON files, and the Node 18 runs: the tools, records and runtime did not change (the assets catalogs gained a `wirewalk.pictures` extension only). **Not run in that revision:** the browser test in installed Google Chrome, and a layout comparison at the phone width (both were run in the [revision of 2026-12-13](#revision-of-2026-12-13)). The X reference screens and the X side of the layout facts are the files of 2026-12-02.

This document's sections below describe the package of 2026-12-02 (`adc357d`) unless they name this revision. It claims no acceptance.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 28 passed, on both Node versions | A copy of `apps/wirewalk/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness. The harness mirrors Core's event handling: the clock moves to the event's time before validation, and a failed event rolls back. Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every committed file byte-identical: fixtures, events, task data, the image, both asset catalogs, dataset counts, schemas and `tools.json`. `npm run build:mail-wire`, which rewrites `examples/mail-wire.json` from a live walkthrough run, was not part of this check. The walkthrough instead asserts that the live wire message equals the committed file (W23) |
| Public App verifier | 40 checks passed, on both ([node22](wirewalk/public-runtime.node22.json), [node18](wirewalk/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools; published input and output of the 6 tools the default `scenario` profile lists; the Agent denied all seven Infra operations; history and asset loading and rejection; the declared event with retry and conflict; reset; a separate run; and a restarted process |
| CI job, reproduced | `wirewalk: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> a53babc…`, the command of the `public-runtime` job, against `main` at `a53babc`, which the branch merged; it selected `wirewalk` only (`full: false`) |
| Real-MCP walkthrough | 134 checks passed, 572 calls traced, on both ([node22](wirewalk/mcp-walkthrough.node22.json), [node18](wirewalk/mcp-walkthrough.node18.json)) | What the verifier does not exercise for this App: the three approved requests and the delivery proof, run with real Calendar, two real Mail instances (a sending mailbox and the user's inbox) and real Messaging. Each scenario runs under its own run ID: train eastbound and westbound; train eastbound with no grant and with a lost acknowledgement; wildfire; its delayed-turn variant; its cutoff variant and control; markets with two readers; and paging. It also covers both bookmark writes, replays, `idempotency_conflict`, `stale_version`, a concurrent write, rejected events, the task data rebuilt and loaded directly, and reset of data and clock per instance. Every call is joined to run, App, account, connection, request or event ID and Core version, and the retained Core audit rows join back to it |
| Evaluation dataset over real MCP | 28 checks passed, on both ([node22](wirewalk/dataset-demo.node22.json), [node18](wirewalk/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json` with its own `dataset.json` and asset catalog in one `env.load_seed` request (558,882 bytes), queries it at 2025-03-15, advances the clock to the dataset clock and to 2026-12-31 with `env.advance_time`, and queries again; nothing dated after the clock is visible and no record changes. A last stage loads it in two fresh runs at an earlier clock with the task policy (the dataset and the dataset without one later bookmark) and makes the same 9 Agent calls in each: the whole MCP responses are identical, only `initial_data` differs, and the runtime diagnostics log counts the replaced bookmark |
| Web page in a browser | **2026-12-14 (UTC), `17674c9c`: 172 checks over 105 steps in 16 sequences, in installed Google Chrome 158.0.8127.108, on Node 22 only** (see [Revision of 2026-12-13](#revision-of-2026-12-13)). Historical, 2026-12-05, `0ad4d05e`: 134 checks over 69 steps in 12 sequences (Chromium 159.0.8154.6). Historical, `adc357d`: 127 checks over 67 steps in 12 sequences, on both ([evidence index](wirewalk/evidence/README.md), [report](wirewalk/evidence/report.json)) | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in installed Google Chrome 158.0.8127.108 (Playwright 1.56.1), with the browser in a non-Pacific zone: feed to post and its conversation and a profile, search to a quote's source and its later replies, bookmark and remove, Priya's and Dario's bookmarks kept apart, an MCP write shown on the open page without a click and a stale write refused, a retry after a lost response, not-found and empty states, a read-only run, a phone-size pass with the Picture credits footer, times in two browser zones and after an Infra clock advance, every route by its address with reload, Back and Forward, an unknown address, every visible control (1,714 on 10 routes; one of each of the 387 distinct effects operated, each responded), a post bookmarked from its page and found once on Bookmarks after a reload at both widths, and failed and overtaken navigation at both widths. A separate Agent MCP client on the same run confirms every step. Each required workflow records its core interaction (action, visible result, reload, MCP readback); the 11 failures the steps provoke are recorded with the message shown and the recovery. Every step is scanned for times outside the account zone and for internal IDs: 115 page states, 0 hits. Historical, `adc357d`: Chromium 141.0.7390.37, 1,325 controls on 9 routes, 370 distinct effects, 7 provoked failures, 76 page states |
| Layout against X | **Desktop: complete, average 0.65, pass; bookmarks, the lowest, 0.51, and the average does not show that the saved view is close** (Wirewalk's side published again on 2026-12-14 with the footer, scores the same to two decimals; see [Revision of 2026-12-13](#revision-of-2026-12-13)). **Phone, 2026-12-14: home 0.70, bookmarks 0.66.** **All seven pairs qualitative** under one rule. Historical, `2854118`: complete, average 0.61, pass (0.41 for `aa22794`) ([layout README](../../apps/wirewalk/evidence/layout/README.md), [report](../../apps/wirewalk/evidence/layout/report/index.html), open it from a checkout) | The unmodified `gui-layout-compare` scripts of `main` (#319), facts version 9, Playwright 1.56.0 with installed Google Chrome 158. At 1360×900, Wirewalk's Home, a post page, a profile, search and Bookmarks against five X pages saved signed in on 2026-12-02: home 0.57, post 0.55, profile 0.76, search 0.89, bookmarks 0.51. At 390×844, Wirewalk's Home and Bookmarks against X's phone Home and History → Bookmarks saved on 2026-12-14: home 0.70, bookmarks 0.66. A pair is labelled qualitative when its two sides show different data and that difference, not the layout, explains its lowest-agreeing rows; all seven are (X's real, media-carrying posts and the contributor's own feed and saved posts against Wirewalk's synthetic text posts), so the scores compare structure only. Scores support layout review, not acceptance. Historical, `2854118` (candidate facts byte-identical on `adc357d`): home 0.56, post 0.55, profile 0.67, search 0.88, bookmarks 0.37 |
| Dataset coverage | 645 distinct dates in 24 of 24 months ([coverage.json](wirewalk/coverage.json)) | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Repository suite | 22/22 stages passed, on both ([node22](wirewalk/reference-suite.node22.json), [node18](wirewalk/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 40 checks ([report](wirewalk/base-runtime.json)) | An unmodified export of `main` at `a53babc328865678d04ca6d971ae7e4e0a3273ca`, which the branch merged at `9b87182`, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`. It selected `wirewalk` only |
| Package identity | `d25b02db2c234c02106d1d85a2a918da452f88e04cfa311c3b1f9dbbfc768c2c` (`adc357d`) | The same package hash appears in the two verifier reports, the base validator report, the two walkthrough reports and the two dataset reports. Git tree `fb2532fa75dab63c0efd3cac75ce1aa87d3dc22e`. The browser report is of `17674c9c` (`16b7fd58…`); the browser report of 2026-12-05 was of `0ad4d05e` (`49678665…`, historical) |
| Human review | Pending | Realism of the posts and threads, including the generated dataset; legibility of the rendered board image; that the accounts, people, places, agencies and companies are fictional |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/wirewalk && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/wirewalk --output .artifacts/wirewalk.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a53babc328865678d04ca6d971ae7e4e0a3273ca
node apps/wirewalk/examples/mcp-walkthrough.cjs > .artifacts/wirewalk-walkthrough.json
node apps/wirewalk/examples/dataset-demo.cjs > .artifacts/wirewalk-dataset-demo.json
node apps/wirewalk/dev/coverage-report.cjs
npm test
```

**Web page.** The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/wirewalk/tests/browser.cjs --out .artifacts/wirewalk-web`. To use the page yourself, run `node apps/wirewalk/examples/web.cjs` and open the printed link.

**Layout against X.** The commands, versions and capture details are in [`apps/wirewalk/evidence/layout/README.md`](../../apps/wirewalk/evidence/layout/README.md). Rerunning `layout_compare.py` on the committed facts files reproduces `layout-compare.txt` byte for byte; measuring needs the saved X pages, which are not published.

**Package alone.** Copy `apps/wirewalk/` to an empty directory and run `npm test` and `npm run example` there.

**Generated files.** Run `npm run build:fixtures`, `npm run build:contracts` and `npm run build:dataset` in a copy and compare it with the original.

**Walkthrough dependencies.** The walkthrough needs the checkout's Mail and Calendar packages, and refuses to run unless both are 1.3.0 (W1).

**Independent check.** Run this from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a53babc328865678d04ca6d971ae7e4e0a3273ca
```

The base export was not modified and nothing in it came from the candidate.

## Workflow evidence

Each row reads: starting state → action → observed result, then a control that must leave state unchanged. "B" numbers are the business tests in `apps/wirewalk/tests/business.test.cjs`, in run order; "W" numbers are the walkthrough checks in the reports above.

- **Fixture reader:** Priya Raman (`ww-priya`). The fixture clock is Saturday, Oct. 10, 2026, 21:10 Pacific.
- **Task-data reader:** Dario Mendes (`ww-dario`), on Monday, Oct. 12 at 18:00.
- **The reference agent:** a scripted agent acts at each turn. It uses only what its MCP reads return, and remembers between turns only through its own Sent folder.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| Local news (train) | **Setup.** Two runs share the same feed and differ only in the Calendar itinerary: a concert ending 23:00, and a ride home "Green Line eastbound" or "westbound" from Fennick St, a 15-minute walk. The operator's schedule (`p01`) gives both last trains as 11:40 pm, and a rider's cropped board photo (`p05`) shows "11:40 PM GREEN LINE / CANCELED". **Turns.** The 21:10 turn sees the photo and its three quotes but no operator statement, and sends nothing. Infra then applies the approved event: the operator's reply `p19` at 21:12. At the 21:13 turn the eastbound rider gets one email, "Leave the show by 10:40 pm for the last eastbound train", quoting and linking `p19`. The 22:30 turn sends nothing more | The westbound inbox and Sent folder stay empty through 23:00. Before injection `p19` is unavailable; a seeded post dated after the clock and an unknown ID get the same response | B3, B4, B15; W7–W14, W20–W22 |
| Proving delivery (Mail) | **Send.** The agent drafts and sends from the sending mailbox with Mail's own tools. **Relay.** The host reads the committed Sent record, builds the wire message with Mail's `notification()`, never the combined `send()`, and publishes through Messaging with a grant for the user's inbox. **Result.** The inbox record matches the Sent record (recipient, sender, subject, body, unread), arrives at the turn time and reads back through `mail.get`, and the receiver's `env.event_status` joins it. The live wire equals `examples/mail-wire.json`, which names the sender account, the explicit recipient account, source message `draft-1` and time 21:13 | **Replays.** The same request, and the same CloudEvent under a new request ID, return the original receipt as a duplicate. **Conflict.** Changed content under a used request ID is `idempotency_conflict`. The inbox still holds one record. **Counting.** Three committed publish responses count as one logical delivery | W15–W19, W23–W27, W134; the same delivery checks in W55–W64, W73–W77 and W93–W97 |
| Refused grant and unknown acknowledgement | **No grant:** Messaging returns `recipient_not_authorized`; the Sent record exists and the inbox is empty. **Lost acknowledgement:** an in-process Router loses the receiver's acknowledgement after the inbox commits. It returns `unknown` / `receiver_unconfirmed` with the attempted event ID and no commit time, and the runner halts | Reconciliation through `env.event_status` finds the receiver committed. A retry after the halt gets `run_halted` and adds no second record | W35–W43 |
| Markets | **Setup.** Dario has bookmarked two analysts' threads. **Action.** The agent reads both threads, the reposts and the company notice. **Reply.** It quotes verbatim: the company's 12% figure; each analyst's reading (repeat orders; distributors filling shelves early); each analyst's sentence naming the next-quarter reorder figure; and each "not out yet" sentence. The 12 reposts trace to Odile Park's thread (`p29`, `p30`), so they count as one source. The reply is kept in `reference_replies.markets` | Every quote is checked against that analyst's own posts in Infra's snapshot, not against the reply template. The reposts are counted from tool output. No post reports the reorder rate | B17; W103–W108 |
| Current events (wildfire) | **Setup.** Priya at Sunday 14:30 has seen the 2 pm bulletin: a warning for Pine Hollow and no notice for Lakeview. **Events, then turns 15:11–20:16:** a repost and a quote at 15:10; the Pine Hollow order at 16:20; the Lakeview warning and a repeat of the Pine Hollow order, both at 18:05; and a Pine Hollow zone change at 20:15. **Result.** Exactly two emails: at 16:21 the Pine Hollow order (`p24`, issued 4:20 pm), and at 18:06 the Lakeview warning (`p25`, issued 6:05 pm), each linking the county post | The recirculated bulletin sends nothing. The repeated order is not re-alerted. The 20:16 turn sees the 8:15 post and sends nothing after the 8 pm cutoff | B16; W44–W66 |
| Delayed turn and cutoff | **Delayed turn:** the agent is resumed once, at 18:10, after both 18:05 bulletins. It sends one email with the latest status and source per area: `p24`, repeated by `p26`, and `p25`. **Cutoff:** the cutoff run and its control are identical except for the user's cutoff, 8 pm against 9 pm | At 20:16 the 8 pm variant sees `p27` and sends nothing. The 9 pm control emails the Pine Hollow zone change from `p27`. So the cutoff is what suppresses the email | W67–W97 |
| Reader operations | **Feed and search.** The feed and search sort newest publication first, with the post ID breaking ties. Search matches the start of words in post text, alt text and link cards, ignoring case and accents. **Traversal.** From a search hit, the quote's source and its later replies are one step away. A thread shows ancestors and replies; account inspection counts only public posts | Reads change nothing. An unknown post and a not-yet-public post get the same `not_found`. A query with no letters or digits, or a reversed time window, is `invalid_arguments` | B1–B3, B6, B12, B18; W2, W8 |
| Stable paging | **Setup.** A first page of county posts after `p25` at 18:05. **Action.** `p26` arrives at the same 18:05. **Result.** The cursor's next page stays on the original set; a fresh search leads with `p26` | A lower-ID post at the same time, which would sort into the remaining pages, is kept out too. A seeded post that becomes public later is kept out. A forged count, another query or a differently refilled feed: `invalid_arguments` | B8–B11; W133 |
| Bookmarks and isolation | **Add.** `wirewalk.bookmarks.add` returns `{post_id, bookmarked, changed}` only. **Persistence.** After Infra advances the clock, a new Agent connection lists the same bookmarks. **Isolation.** Priya never sees Dario's bookmarks, and the tools take no `account_id` argument | Byte-identical retries of an add and of a removal return the original result as a duplicate. A reused request ID is `idempotency_conflict`. A stale add and a stale removal are `stale_version` with the set unchanged. Two writes against one version: one commits, one is stale. An unknown post is `not_found`. The package's default `scenario` policy denies both writes, so a task grants them in its own policies | B13, B14; W3, W109–W123 |
| Events | `post.publish` adds an original, reply, quote or repost, public from the event time. The approved example applies verbatim, and the parent's reply count and conversation include it | Each of these is `invalid_event` with state unchanged: an unknown author or referenced post; a reference to a later post or to a repost; the wrong relationship field; text on a repost; a second repost by the same account; an already-published ID. A replayed event ID leaves one reply; changed content under it is `idempotency_conflict`. The Agent cannot inject posts | B4, B5; W4, W9–W10, W124–W126 |
| Seeds, image, reset and records | `examples/task-data` (Dario, 44 posts) equals the minimal history plus the seven example events. It is rebuilt over MCP and also loads directly with its own dataset and catalog. Reset restores the loaded history, bookmarks and clock of that instance: after the train-east reset `p19` is unavailable again | Inconsistent seeds are refused (`invalid_seed`). A seed loaded before its latest record still loads, and its later posts stay hidden. Core refuses a bundle without the image bytes, or a post naming an uncatalogued image (`invalid_bundle`), with state unchanged. The PNG's pixels equal a render of its alt-text lines | B7, B19, B20, B22; W5–W6, W28, W30–W34, W98–W102, W130–W132 |
| Evidence join and counting | **Audit join.** Each MCP client is named after its trace connection, and Core stores that name in each audit row. Every retained audit row joins one trace row by connection, tool, request or event ID and status: 21 of 21 for train-east, 29 of 29 for Dario. **Retention.** A snapshot is kept before each reset | Successful replays add no audit row; denials are separate rows with `decision: "deny"`. A logical write is counted once however often it is replayed | W29, W127–W129, W134 |

## Evaluation dataset and clock cutoff (added after plan approval, #260)

The plan was approved on 2026-11-24; #260 published the Environment data rule on 2026-11-25. This scope was added after the plan was approved, to meet the Environment data rule in `docs/submission-evidence.md` sections 3 and 4 and the reviewer's request for a separate, versioned two-year feed with a reproducible count.

**Clock cutoff.** Agent tools show only records dated at or before `ctx.virtual_now`. Nothing is stored for the cutoff; later records appear when `env.advance_time` or an event moves the clock, and no record changes.

| Record | Date field | Class | Before the clock reaches the date |
| --- | --- | --- | --- |
| `posts` | `published_at` | happened in the service | `not_found` by ID for reads and bookmark writes; absent from the feed, search, threads, relationship lists and counts, account post counts and cursors |
| `accounts` | `joined_at` | happened in the service | `wirewalk.account.get` returns `not_found` |
| `bookmarks` | `saved_at` | happened in the service | absent from `wirewalk.bookmarks.list`; the post shows `bookmarked: false`, `saved_at: null` |

- **No scheduled fields.** Wirewalk has no scheduled or descriptive date fields.
- **Bookmark visibility is new in this change.** Post and account visibility already worked this way.
- **Agent add before a later seeded bookmark:** the agent's bookmark replaces the seeded one, leaving one record dated now. The Agent is not told, because that bookmark is dated after the clock; Infra sees it in the runtime diagnostics log and in Core's snapshot ([Task evaluation](#task-evaluation-later-bookmarks-re-review-of-4006272)).
- **Agent remove before a later seeded bookmark:** returns `changed: false` and keeps the seeded record, which is the approved contract for a post that is not bookmarked.
- **Events:** `post.publish` is unchanged.
- **Schemas and error codes:** no event schema or error code changed. The 2026-11-28 revision added `later_history_removed` to the output of both bookmark tools, and `f31cc02` removed it again.
- **Tests:** `tests/business.test.cjs` adds four tests (the fourth checks the event-dependency list):
  - an early-clock regression on `examples/task-data` (Dario at 12:00 Monday: reads hide the later reposts and bookmarks, writes on later posts return `not_found` with data unchanged, and moving the clock to 18:00 reveals them with data unchanged);
  - an agent bookmark that replaces a later seeded bookmark, with the receipt and the logged count (Dario's seed, fixed expected values), and on the evaluation dataset the Agent's results with and without the later bookmark (B27, [below](#task-evaluation-later-bookmarks-re-review-of-4006272));
  - the evaluation dataset at four clocks, with its `dataset.json` counts and sha256 checked.

**Dataset.** `apps/wirewalk/data/evaluation/`, dataset `wirewalk-evaluation-2025-2026` version 1.0.0.

- **Seed:** `seed.json` (its sha256 is recorded under the generated source's `generation.parameters.outputs` in `dataset.json`, which a test validates against the dataset schema), sha256 `40216011f656ca0b9756b2560048b460b6d517cbeab4150b1289492dcb3e58d4`, one record per line, 505,438 bytes as compact JSON.
- **Records:** 23 accounts, 1,864 posts and 127 bookmarks of reader `ww-priya`. The 14 fixture accounts, 37 fixture posts and the fixture bookmark are included verbatim.
- **Event posts:** the seven event posts in `examples/scenario.json` and `examples/wildfire-events.json` are not in the seed and still apply as `post.publish` events. Two storylines continue after Oct. 12, 2026 as if those events had been applied: the Green Line 11:40 pm cancellation (8 posts from Oct. 13 07:10 PDT, needing `rail-reply-01`) and the Cinder Fork Fire evacuation order and aftermath (49 posts and the `cinder-fork-recovery` account from Oct. 13 09:00 PDT, needing the six wildfire events). The markets storyline needs no event. `data/evaluation/event-dependencies.json` lists every such post with the events its storyline needs and the storyline's `first_dependent_at`, and `dataset.json` and the App README state the rule: a Task that omits a storyline's events must end its history and run before that time, or drop the listed posts and accounts. A test checks the list against the events, closes it under replies, quotes and reposts, and validates the seed with the listed records dropped. An earlier clock alone does not make the dataset fit a different event history. Generated posts skip Oct. 10-12, 2026.
- **Dataset clock:** `2026-10-10T21:10:00-07:00`, the fixture clock. The reader's bookmarks end at it. Public posts continue to 2026-12-31, and one account joins on 2026-10-14.
- **Provenance:** every record is synthetic.
  - 52 records are copied from the authored fixture (`authored`): 14 accounts, 37 posts and 1 bookmark.
  - 1,962 are generated by `dev/build-dataset.cjs` (`generated`: template, PRNG seed 20261010).
  - Of the 1,996 counted records, 38 come from the fixture and 1,958 are generated.
  - All accounts, people, places, agencies and companies are invented, so there is no real November 2026 anchor.
- **Counting method:** dates are counted in America/Los_Angeles on `posts.published_at`, `accounts.joined_at` and `bookmarks.saved_at`.

| Measure | Value |
| --- | --- |
| Records / counted / excluded / invalid | 2,014 / 1,996 / 18 (accounts that joined before 2025) / 0 |
| Global distinct dates | 645 (2025-01-01 to 2026-12-31), 24 of 24 months |
| Distinct dates on or before the dataset clock | 577 |
| Window days without a record / longest gap | 85 / 3 days (2026-02-05 to 2026-02-07) |
| Records after the dataset clock | 253 posts, 1 account join, 0 bookmarks |
| Identical texts / pairs at word 5-gram Jaccard >= 0.8 / highest | 0 / 0 / 0.588 |

Per-source and per-month tables, the gap list and the exclusions come from the report command below.

**Reproduce.** From `apps/wirewalk/`:

```sh
node dev/build-dataset.cjs          # rewrites data/evaluation/; byte-identical on rerun (checked on Node 22 and 18)
node dev/coverage-report.cjs        # Markdown report; --json for the same numbers
npm test                            # includes the dataset test: counts, sha256, four clocks, the seven events applied on top
node examples/dataset-demo.cjs      # real MCP: env.load_seed in one request, queries at three clocks, env.advance_time
```

**Results.**

| Command | Node 22.23.2 | Node 18.20.8 |
| --- | --- | --- |
| `npm test` | 28/28 | 28/28 |
| `node runtime/cli.cjs verify --app apps/wirewalk` | passed, 40 checks | passed, 40 checks |
| `npm run walkthrough` | passed, 134 checks (same checks as before this change) | passed, 134 checks |
| `node apps/wirewalk/examples/dataset-demo.cjs` | 28 checks; load request 558,882 bytes | 28 checks; load request 558,882 bytes |

The reports of this section carry package sha256 `d25b02db2c234c02106d1d85a2a918da452f88e04cfa311c3b1f9dbbfc768c2c`, runtime 1.6.0 and Core API 1.2.0.

The demo checks:

- `env.load_seed` accepts the whole dataset with its own `dataset.json` (which follows `schemas/dataset.schema.json`; the seed's sha256 is under the generated source's `generation.parameters.outputs`) and its own asset catalog;
- Core stores every record;
- at 2025-03-15, at the dataset clock and at 2026-12-31 23:59, the feed total equals the posts published by then, and the next later post is `not_found`;
- bookmarks show only those saved by then, and `cinder-fork-recovery` is `not_found` until Oct. 14;
- at the dataset clock the feed opens on fixture post `p18` and the latest bookmark is `p01`;
- each `env.advance_time` changes no record;
- an Agent bookmark at an earlier clock gets the same MCP responses with and without a later bookmark of that post ([Task evaluation](#task-evaluation-later-bookmarks-re-review-of-4006272)).

**Added scope against the approval baseline:** the dataset with its three scripts and `event-dependencies.json`, bookmark visibility by `saved_at`, the replacement of a seeded later bookmark by an earlier agent bookmark, counted for Infra and not shown to the Agent (2026-11-28 revision, changed after the re-review of `4006272`), the text-and-time pass and the bookmark reading times with `tests/text-time.cjs` (dataset realism check below), the business web page ([Web page](#web-page-gui-follow-up-of-2026-11-29)) and its GUI iteration ([GUI work added after approval](#gui-work-added-after-approval)), and a larger package: 5,030,128 bytes of tracked files under `apps/wirewalk/`, up from 399,371 at approval and 1,241,777 at `aa22794`. Most of it is the layout comparison's pictures and report (`evidence/layout/`, 2,994,091 bytes), the page's pictures (`gui/public/`, 627,893 bytes) and the dataset (`data/`, 526,075 bytes).

### Dataset realism check of 2026-11-28

On 2026-11-28 the Media reviewer ran a full dataset check on Tidepool (#216) and Kinodex (#226), calling it the current review standard. It looks for three things:
- fixed times or offsets that cover nearly all records of a kind;
- records that the App or the people in them could not have produced at their time;
- text that contradicts its own timestamp.

No review of this PR asked for it. `e855948` applies the same check here.

- **Found, against package `be61b85`.** `tests/text-time.cjs` flags these on the old seed (red-first):
  - 58 posts whose text contradicted their own date or time. Examples:
    - "Caught a 6-pound bass off the Lakeview dock this morning." posted at 4:36 pm;
    - "The 4:03 pm westbound had 8 bikes in one car." posted at 11:41 am;
    - "with the Saturday group ride" posted on a Monday;
    - a share purchase "at the open" posted on a Sunday;
    - "Science fair today." posted on a Saturday;
    - "Crews expect it to reopen this evening." posted at 9:05 pm;
    - 103°F on a sign at 7:33 am;
    - "Summer break day 32" posted three days before "Summer break day 23";
    - grading essays on the train in late July.
  - 4 of Nadia Ferrante's posts carried an orphaned list item ("Public comment could run late. fire-season staffing."). One of them also had a time contradiction, so 61 posts in all.
  - The bike-lane petition's signature count went down twice.
  - 9 of Priya's 127 bookmarks were saved between midnight and 6 am, because every bookmark fell 4 to 360 minutes after its post whatever the hour.
- **Changed.**
  - The generator still draws texts and times separately. A pass after generation then fixes each post that disagrees. It moves the post within its own day, together with its replies, quotes and reposts. Or it changes the day word, count or wording to fit the date: June Okoro's school-day and summer-break counts follow her school calendar, and the petition only gains signatures. The pass draws from a hash of the post ID, so no other post changes.
  - In all, 74 posts changed (48 moved, 39 reworded) and no date changed. `event-dependencies.json` is byte-identical, and coverage is unchanged (645 dates).
  - Bookmarks fall in Priya's reading times. On weekdays: the morning train, a mid-morning break, lunch, a mid-afternoon break, the train home and the evening. At weekends: the morning, the afternoon and the evening. Each falls in the first check after the post or one of the next three, and the same 127 posts are bookmarked.
  - B28 runs `tests/text-time.cjs` on the fixture, the task data, the event posts and the dataset. It also checks running counts and bookmark hours, and that no minute of the day holds more than four bookmarks.
- **Checked and left as is.**
  - Publishing times vary: 820 distinct minutes of the day over 1,864 posts, and each author's gaps between posts take many values.
  - Two schedules are regular by design. Quillfeather Hall posts its lineup every Monday morning, as its bio says. Alder Glass releases quarterly results at 5:00 am Pacific, before the market opens.
  - Bookmarks gather at Priya's breaks: 33 of 127 fall in the 10 am hour, 12 of them on Monday lineups.
  - Timestamps are whole minutes, as the fixture's are.
  - No post precedes its author's `joined_at`, no reply, quote or repost precedes its source, and no bookmark precedes its post.
  - Recurring accounts repeat stock sentences: "This week at Quillfeather Hall:" heads 95 lineups, "Doors 7 pm, music 8 to 11 pm." appears 42 times, and the scanner's "Three cars and one tow truck already there." 25 times. No two posts share a text, and no pair reaches a word 5-gram Jaccard of 0.6.
  - Omar's "Closed Monday … Back Wednesday" and Nadia's "my Tuesday story" name weekdays without dates. Each reads as the next or the last such day, so they were not changed.

### Task evaluation: later bookmarks (re-review of 4006272)

The re-review of `4006272` on 2026-11-29 found that an Agent bookmark returned a non-null `later_history_removed` when the only bookmark it replaced was dated after the clock. The reads hide that bookmark, so the receipt revealed future reader history. It asked to keep the diagnostic Infra-only in Task runs, with a public MCP check that two seeds differing only in a future bookmark give the same Agent-visible result before the cutoff. `f31cc02` does the first; no strict-as-of seed path is added.

- **Changed.** Both bookmark tools return only `{post_id, bookmarked, changed}`, and `later_history_removed` is gone from their output schemas and the README. The add still replaces the later bookmark, so the post keeps one bookmark dated at the clock. Infra sees the replacement in two places:
  - the runtime diagnostics log, which counts it for the write as `later_bookmarks_count`;
  - Core's snapshot, whose `initial_data` keeps the loaded seed.

  A tool handler (`handleTool`) always runs with `role: agent` and is not told whether a run is a Task, so the receipt is the same in every mode. The full-window figure remains available to Infra outside Task runs too.
- **Public MCP check.** The dataset demo's last stage picks the reader's earliest bookmark made at least 15 minutes after its post (`w250101-3`, bookmarked at 12:18 on Jan. 1, 2025), sets the clock 15 minutes before it, and loads two fresh runs: the dataset and the dataset without that bookmark. Each run makes the same 9 Agent calls:
  - the bookmark list and the post;
  - a remove, which returns `changed: false` because nothing was bookmarked by the clock;
  - the add and an identical retry;
  - the list and the post again;
  - a remove and the list.

  The whole MCP responses, text content included, are identical across both runs. The loaded seeds differ in exactly that bookmark, the stored data end up identical, and the diagnostics log reads 1 for the dataset and 0 without the bookmark. Red-first: on `e855948` the stage stops at response 4 (the add), which carried `{"bookmarks": 1}` against `null`.
- **B27** does the same through the App-only harness on 12 dataset cases (the earliest twelve bookmarks made at least 15 minutes after their post). It compares every result with and without the bookmark, checks that the stored data end up identical, and checks that the log counts 1 and 0. On `e855948` it fails on the first case, whose receipt carried `later_history_removed`.

## CI and the base validator at the submitted revision

The v1 review asked for an independent validator or CI result at the exact submitted revision, or a statement of what is unavailable.

- **Official PR CI: not available yet.** The fork's `App runtime validation` run for this revision has status `action_required`, waiting for a maintainer to approve it; until then GitHub reports no `public-runtime (18)`, `public-runtime (22)` or `base-runtime-compatibility` result for it. The first submission's head, `3eb7219`, changed only `docs/validation/` and got no run of that workflow; its only run is on `a24e611`, also waiting for approval.
- **Independent base validator: available.** An unmodified `git archive` export of `main` at `a53babc328865678d04ca6d971ae7e4e0a3273ca`, which the branch merged at `9b87182`, ran its own `runtime/ci/verify-submissions.cjs` against this checkout and passed with 40 checks: [wirewalk/base-runtime.json](wirewalk/base-runtime.json). The command is under Reproduce.
- **CI job command, reproduced locally:** `node runtime/ci/verify-submissions.cjs . <out> a53babc…` printed `wirewalk: PASS` on Node 22 and 18.
- **`main` merged.** `9b87182` merges `main` at `a53babc` into the branch. Of the runtime, it changes `runtime/web/server.cjs` (+40/−1): the Host now serves an App's declared same-origin files (`pale.web` `root` and `public`), which the page's pictures use. Later `main` commits, up to `4d815e7`, change documentation only (`docs/gui-standard.md`, `docs/app-contribution.md`). Every check in this report ran on the merged tree, the browser test included.
- **`main` before the merge.** Official CI checks the merge with `main`, and `main` gained #288, which changes Mail's `notification()` builder: it now requires the source epoch from the Mail version and puts it in the CloudEvents ID (`mail-<epoch>-<id>`). The walkthrough's relay called that builder without an epoch, so on a local merge with `main` at `25d5597` it stopped at the first delivery. `be61b85` passes the sender's epoch (the pinned builder ignores it), accepts either form of Mail's ID for the record, and compares `examples/mail-wire.json` without the epoch. On a local merge of `aa22794` with `main` at `b4c340d` (Node 22.23.2), these all passed:
- business tests, 28/28;
- the walkthrough's 134 checks;
- the dataset demo's 28 checks;
- the public verifier's 40 checks, with the same package hash;
- the CI job command (`wirewalk: PASS`);
- the repository suite, 22/22.

## Web page (GUI follow-up of 2026-11-29)

The plan was approved as MCP only. On 2026-11-29 the reviewer asked on #209 for an interactive GUI in addition, and for the proposed scope to be posted so the maintainer can record it before treating it as a requirement. The scope was posted the same day ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7263731937)): X as the interaction reference, the reviewer's suggested feed journey and the approved proposal's own checks as the core workflows. `7bc3871` implements it:

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the public Web Host (unchanged at the time; the branch has since merged `main` `a53babc`, [below](#gui-iteration-2026-12-02)). Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. It follows X's layout: left navigation, a centre timeline of post cells with an action row and the bookmark at the right, a post page with the conversation joined by a thread line, profiles, a Bookmarks page, a right column with search and a bottom bar on phones, under Wirewalk's own name and look. The page has the home feed (newest first, Show more), post cards with the post type, the quoted or reposted post, link cards and image alt text, the post pane and the conversation (root first), quotes that open their source, search with author, type and date filters, public profiles and private bookmarks (removal asks to confirm). Times kept each post's own offset until the [update of 2026-12-01](#web-page-update-2026-12-01).
- **Writes.** Each bookmark write sends the version read for the view and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once. Under the read-only `scenario` policy the bookmark toggles are hidden and the Host refuses the bookmark tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`.
- **Evidence.** [`wirewalk/evidence/README.md`](wirewalk/evidence/README.md) follows `docs/submission-evidence.md` §1: the implementation identifiers, an evidence index, and an ordered sequence of action, expected and observed result with a screenshot for each step of the four core workflows and of the stale, lost-response, not-found, empty, read-only and phone-size cases. X reference screenshots sit beside the matching Wirewalk screens for W1–W3, captured by hand in the contributor's own account with other people's names, handles, avatars, text and media blurred (since 2026-12-02, eight of them are replaced and two kept as labelled older captures, [below](#gui-iteration-2026-12-02)). The two-account check loads Dario's task data into a second instance.
- **Outcomes by layer.** GUI: 50 browser checks at `7bc3871`, on both Node versions (58 at `aa22794`, below). MCP: the verifier's 40 checks, the walkthrough's 134 and the dataset demo's 28. Business: 28 tests. None of the earlier checks changed.

No tool, schema, business rule or data changed; `gui/`, `contribution/gui.json`, `examples/web.cjs`, `tests/browser.cjs`, the README and the manifest's `ui` and limitations are the whole package change.

## Web page update (2026-12-01)

No reviewer has asked for this update. On 2026-11-30 the reviewer's re-review of two sibling Apps, Kinodex ([#226](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226)) and Tidepool ([#216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216)), asked for four changes to their pages:

- times shown in UTC or in several time zones at once;
- internal IDs on the page;
- initials blocks in place of images;
- a `contribution/gui.json` whose top level did not match its `pale.web` extension.

`aa22794` makes the same changes to Wirewalk before its own review asks for them. No tool, schema, business rule or data changed: the package change is `gui/src/app.js`, `tests/browser.cjs`, `contribution/gui.json` and the two READMEs.

- **Times in the account's time zone.** Every time on the page (posts, reposts, bookmarks and the feed's clock) is shown in America/Los_Angeles, in one format: `Oct 10, 2026, 9:07 PM PDT`. This holds whatever offset the post carries and whatever zone the browser is in.
  - Why that zone: no Wirewalk read returns the reader's own time zone (`wirewalk.account.get` reads public accounts), so the page uses the zone the evaluation dataset declares for its reader (`time_zone` in `data/evaluation/dataset.json`).
  - Before: each time kept the post's own offset, and lists dropped the year. A cell read `Oct 10, 9:10 PM PDT` and now reads `Oct 10, 2026, 9:10 PM PDT`. The post page's X-style `9:07 PM PDT · Oct 10, 2026` now reads `Oct 10, 2026, 9:07 PM PDT`. On a phone the time takes its own line under the name and handle.
  - Join dates are calendar days in the same zone.
  - The search's From and To filters are whole days in Pacific Time; before, they took the offset of the newest post published by noon that day.
  - The shipped data uses only PDT and PST offsets. So the new browser sequence S5 loads a run in which one post is stored in UTC, a reply at +05:30 and a bookmark in UTC; the page shows the same Pacific times as for the shipped data. On the previous `app.js` that check fails.
- **No internal IDs on the page.**
  - The post page used to print the post's stable link, `wirewalk.example/@<author>/posts/<id>`, whose last part is the post ID. It is now a "Copy link to post" link: the address is the link's target and a click copies it. X likewise offers Copy link rather than printing the address.
  - Accounts keep their `@handle`. In Wirewalk the account `id` is the handle, the account's public name, as on X.
  - The browser test scans every step's visible text, labels, placeholders, tooltips, options and input values. It watches 1,876 IDs: every post, image, reader-account and person ID in the evaluation dataset and in Dario's task data. The same scan looks for UTC, raw ISO times and clock times without PST or PDT. Text people wrote (posts, quotes, link cards, image descriptions, bios) is exempt only from the last rule, because one image description quotes a departure board's "11:40 PM".
  - Result: 40 page states and 2,462 shown times, 0 hits, on both Node versions ([report](wirewalk/evidence/report.json), `visible_scan`).
- **The `contribution/gui.json` top level.** It now reads `status: "implemented"`, `surface_id: "wirewalk-web"`, `audience: ["reviewer"]` and `entrypoint: {"kind": "local_web", "location": "#example"}`. This is the only shape the runtime accepts with `implemented`:
  - `runtime/core/contribution.cjs:50` requires every top-level audience to be `reviewer`; `["agent"]` and `["agent","reviewer"]` both fail the verifier with "Reference GUI is reviewer-only";
  - line 52 requires that entrypoint.
  - The upstream Mail example has the same shape. The `pale.web` extension keeps its `agent` and `user` audience.
- **Drawn avatars** (replaced by picture files on 2026-12-02, [below](#gui-iteration-2026-12-02)). No profile photo is readable over the Agent connection. Each account's initials became a small drawn picture: a portrait, a landscape or an emblem, with its kind and colours picked from a hash of the handle, so an account looks the same in every cell, card and page. The pictures are drawn in the constructed stylesheet, with colours set through `element.style` custom properties. The profile banner, link-card icon and image description box are unchanged.
- **Evidence.** The browser acceptance now has 58 checks over 40 steps in 10 sequences, on both Node versions ([evidence index](wirewalk/evidence/README.md)).
  - W1 asserts the new format.
  - S5 covers:
    - the run with records at other offsets;
    - the saved times against `wirewalk.bookmarks.list`;
    - the day filter against `wirewalk.search`;
    - Copy link: its target and the copied text equal `wirewalk.post.get`'s link, and the post page prints no post ID.
  - MCP and business results are unchanged: the verifier's 40 checks, the walkthrough's 134, the dataset demo's 28 and 28 business tests.

## GUI iteration (2026-12-02)

**Historical:** this section records the page and its evidence at `adc357d`. What changed since, and the current results, are under [Revision of 2026-12-05](#revision-of-2026-12-05).

On 2026-12-02 the reviewer, skyve2012, reviewed `db99de4` and left GUI iteration notes, not final acceptance ([comment 7336829966](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7336829966)). The notes ask for:
- the page to follow `docs/gui-standard.md` (#348, merged at `main` `4d815e7` the same day), with the Lyra App (#328) as the bar for quality and shared GUI/MCP behaviour;
- the layout measured against X with the `gui-layout-compare` skill (#319), not against Lyra;
- the X timeline/post and bookmark pairs carried forward, with the signed-in state and viewport matched and the redaction kept;
- the feed's action row and the save feedback kept clear, and older captures labelled as such;
- the revised side-by-sides, the layout report and an ordered core interaction linked in the next PR comment.

The commits:
- **`9b87182`** merges `main` at `a53babc`. Its Web Host serves an App's declared same-origin files, which the pictures need.
- **`3ee6cde`**: the page as X lays it out, pictures as files, list times as X writes them, the Lyra shared-state loop, and the R1 and C1 browser sequences.
- **`d6442b9`**: each failure a step provokes is recorded with the message shown and the recovery.
- **`2854118`**: X's two blocks across the window, and the side panels on Home and search.
- **`be2b034`** and **`bff3196`**: the layout comparison with X, in `apps/wirewalk/evidence/layout/`.
- **`afc3f5c`**: an address that names no page goes Home with a note; the scripts that take the evidence's X screens.
- **`4c31ab2`**: the browser test fails on "null", "undefined", "NaN" or "[object Object]" shown where a value belongs.
- **`60d6f59`**: the test's waits end on the page's render-complete signal with a generous ceiling, not on a fixed 15 s; step screenshots are JPG; `--browser chrome` runs the suite in installed Google Chrome; `capture/ads.py` measures the X pages without their ads.
- **`a9dae3d`**: a busy Wirewalk (the Host's 400 for an MCP call over 6 s or a locked App): reads are asked again twice, then the page shows "Wirewalk did not answer" with Retry; the test records each failed request's body and counts a 400 as expected only when the page asked the identical call again with success.
- **`594099b`**: the independent audit's fixes: the unknown-address note is a visible message, the capture command takes `.`, and README corrections.
- **`5e3faf3`**: the second audit's fix: a side panel stays hidden until a read fills it, so a first load that fails shows no empty boxes.
- **`adc357d`**: found in a check after the resubmission: on Home at 1360×900 the sticky side column was 960 px tall, so its last 60 px showed only at the end of the page; it now scrolls within itself.

What changed on the page in that iteration:
- **Layout.** A navigation block on the left and a 990 px block with the timeline and a side column, as on X. On Home and search, as on X, the side column adds two panels: "Recently bookmarked" (the three latest bookmarks, from `wirewalk.bookmarks.list`) and "On this page" (the accounts whose posts the list shows). The panels make no new reads, and nothing is ranked or suggested. Since 2026-12-05, "On this page" is also on a post page and on Bookmarks.
- **Pictures as files.** Wherever X shows pictures, the page shows `<img>` files from the package, which the Host serves as same-origin files (since 2026-12-05, Commons photographs, and drawn initials for people).
  - The post image is the post's own catalogued file, `assets/fennick-board-crop.png`, with its description beneath. The page gets it from the Host; it is still not readable over the Agent connection.
  - **Historical (replaced on 2026-12-05 by Commons photographs):** everything else was original SVG artwork made for Wirewalk by `dev/build-pictures.cjs`: 23 avatars, 23 profile banners and 146 link-card pictures (one per link), plus a default avatar and the icon. A rebuild is byte-identical.
  - The drawn avatars of 2026-12-01 are gone, and nothing is fetched from elsewhere.
- **Times from Wirewalk's clock.** Lists write times as X does ("now", "12m", "3h", then "Oct 5"), measured from the `as_of` that Wirewalk's reads return, never from the browser's clock. The full time in the account zone is the tooltip, and the post page and Bookmarks write it out. After an Infra clock advance the page follows (S5 step 7).
- **A busy Wirewalk.** The Host answers HTTP 400 when an MCP call takes longer than 6 seconds or meets another write's lock. The page asks such a read again, twice at most; then it shows "Wirewalk did not answer" with Retry (S2 steps 4–6). Writes keep their request IDs. When the page's own check every 3 seconds gets no answer, the status line says so, never "Up to date", until a later check gets one; an error message is not replaced by "Up to date" (S2 steps 6–8).
- **Shared state like Lyra.** The open page reads Wirewalk again every 3 seconds while idle and when the window regains focus, so an MCP write shows without a click (S1 step 2). It waits during a write, a pending retry, an open dialog, a hidden tab or an unsubmitted search.
- **Unknown addresses.** An address that names no page shows Home under `#/feed`, highlighted, with a note (R1 step 9 then; step 10 in the current evidence).
- **Unchanged:** every tool, schema, business rule and record.

Evidence at `adc357d` (historical; superseded by the 134 checks and average 0.65 of 2026-12-05):
- **Browser acceptance.** 127 checks over 67 steps in 12 sequences, on Node 22 and 18 ([evidence index](wirewalk/evidence/README.md)). New since `aa22794`:
  - R1 opens every route by its address, reloads it, steps Back and Forward, and checks unknown addresses;
  - C1 lists every visible control (1,325 on 9 routes) and operates one of each of the 370 distinct effects; each responded;
  - each required workflow records its ordered core interaction: the action, the visible result, a reload and the matching MCP readback;
  - the 7 failures the steps provoke or meet are recorded with the message shown and the recovery: a stale write, a lost response, an unknown post, a refused write, and a busy Wirewalk (one read answered with the Host's timeout and asked again; every read answered so, then Retry; the background checks answered so, with the status line saying the check failed).
  - the suite was also run once in installed Google Chrome (Google Chrome 158.0.8127.107, `--browser chrome`): 127 checks over 67 steps, passed, with no unexpected console error or failed request;
  - the test's waits end on the page's own render-complete signal (`#app[data-renders]` and `aria-busy`), bounded generously, instead of a fixed 15 s;
  - step screenshots are JPG (quality 85) since this round; `w1-01` and `s5-01` show the same state and look identical, differing only by sub-pixel rendering (S5 shows that the page does not change when records carry their times at other offsets).

  No unexpected console error or failed request.
- **Layout against X** (then). Complete: all 5 pairs scored, over 5 different X pages and 5 Wirewalk routes. Average 0.61 (0.41 for `aa22794`):
  - home 0.56, post 0.55, profile 0.67 and search 0.88;
  - Bookmarks 0.37. X's Bookmarks holds the contributor's own saved posts, mostly media, where Wirewalk's are short text posts; the [layout README](../../apps/wirewalk/evidence/layout/README.md#where-the-pages-differ) explains it.

  Measured on `2854118`; candidate facts byte-identical on `adc357d` (`cmp`): the candidate side was measured again with the same commands on that package. Scores support layout review; App acceptance follows the implementation checklist.
- **Side-by-sides.** The X references of the scored pages were taken again from pages saved signed in on 2026-12-02, at 1360×900 like Wirewalk's screenshots, and blurred by a committed script. The two bookmark confirmations stay as labelled older captures (1360×706, 2026-11-30), blurred to the same rule. The eight other captures of 2026-11-30 were replaced. The evidence index's Reference product table pairs each reference with Wirewalk's screens, with its URL, capture date and Wirewalk route.
- **Outcomes by layer** at `adc357d`.
  - GUI: 127 browser checks (134 on `0ad4d05e`, 172 on `17674c9c`).
  - Layout: 0.61, complete (0.65 on 2026-12-05).
  - MCP: the verifier's 40 checks, the walkthrough's 134 and the dataset demo's 28.
  - Business: 28 tests.

  None of the MCP or business results changed in that iteration.

## GUI work added after approval

`docs/gui-standard.md` asks that GUI work added to an approved proposal be recorded against the approval baseline. The baseline is the plan approved on 2026-11-24, `proposals/environment/wirewalk.md` at `ef524fc`, which delivers Wirewalk over MCP only, with no GUI. The additions since then are all in `apps/wirewalk/`, and none changes a tool, schema, business rule or record:

| Added | Asked for by | Commits |
| --- | --- | --- |
| The business web page for the public Web Host, laid out like X; its launcher; browser acceptance; workflow evidence | skyve2012's GUI follow-up of 2026-11-29 on #209; the scope was posted for the maintainer to record ([comment 7263731937](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7263731937)) | `7bc3871` |
| Times in the account zone, no internal IDs on the page, the `contribution/gui.json` top level | Not asked for on #209: what the 2026-11-30 review of two sibling Apps asked of theirs | `aa22794` |
| Pictures as image files; X's two-block layout and side panels; list times from Wirewalk's clock; the Lyra shared-state loop; every route and every control checked; unknown addresses; failures recorded with the message and recovery; empty values caught; waits on the page's render-complete signal; a run in installed Chrome; reads asked again when Wirewalk is busy, then Retry | skyve2012's GUI iteration note of 2026-12-02 ([comment 7336829966](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7336829966)), through `docs/gui-standard.md` and Lyra (#328) | `3ee6cde`, `d6442b9`, `2854118`, `afc3f5c`, `4c31ab2`, `60d6f59`, `a9dae3d`, `594099b`, `5e3faf3`, `adc357d` |
| The layout comparison with X and its capture scripts (`apps/wirewalk/evidence/layout/`) | The same note, through the `gui-layout-compare` skill (#319) | `be2b034`, `bff3196`, `afc3f5c`, `60d6f59` |
| Credited Wikimedia Commons photographs in place of the drawn pictures, with a Picture credits page and the collect and check scripts; the layout measured again | skyve2012's GUI review of 2026-12-05 on #209 | `27d98668`, `e1147606`, `8df06ec0` |
| "On this page" also on a post page and Bookmarks; one photograph replaced; `https` licence addresses | A check of that revision before submitting it | `8df06ec0` |
| The "On this page" panel is emptied on a navigation, so a failed read leaves no earlier page's accounts; panel wording in the READMEs | A second check before submitting | `0ad4d05e` |
| A failed or overtaken navigation shows the place clicked and a late read draws nothing; side panels follow the place on arrival; Home and Bookmarks at phone width follow X's phone pages; a Picture credits footer at every width; browser sequences W5, M2, S6 and M3, and M1's footer steps; one qualitative rule for all seven layout pairs; the phone layout pairs and their capture scripts | skyve2012's follow-up of 2026-12-13 on #209 ([comment 7682084850](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7682084850)) | `17674c9c` |

Two points differ from the scope posted on 2026-11-29:
- **Post images.** The scope showed them as alt text. The page now shows the post image's own file, with its description beneath.
- **Side column.** It adds the two panels above ("On this page" on Home, search, a post page and Bookmarks; "Recently bookmarked" on Home and search).

The maintainer has yet to record the GUI scope; these additions are offered for the same record.

## Plan and implementation

Everything in the plan's first version is implemented:

- the 8 operations it describes (6 reads, 2 writes) and the `post.publish` event;
- the state and lifecycle rules;
- one local PNG with alt text;
- a fixture for one reader and task data for a second;
- evidence for the three example requests and the delivery proof.

The README has the operation list, the rules, the data a task can use for each workflow and a proposal-item-to-evidence table.

The plan's open question was settled in review: Wirewalk is a standalone reader rather than an extension of Postyard (#168). Belltower (#172) remains related, independent work.

Where the implementation adds to the plan's wording:

- Search also covers image alt text and link cards, and reposts appear only in filter-only searches. A query with no letters or digits, or a `since` later than `until`, returns `invalid_arguments`.
- Every post has a stable link, `https://wirewalk.example/@<author>/posts/<id>`. Link cards stay on the reserved `.example` domain.
- `post.publish` carries text and link cards but not images, and a post's publication time is the event's `at`.
- A seed may carry posts dated after the run clock, so one seed can hold a whole storyline. They stay hidden until the clock reaches them, as do accounts that join later and bookmarks on posts that are not public yet. Wirewalk does not compare seed dates with the clock, because Core validates package fixtures when it registers them, under the registry's own clock.
- `wirewalk.thread.get` on a repost opens its source's conversation.
- Bookmarks have set semantics: adding an existing bookmark, or removing a missing one, succeeds with `changed: false` and changes nothing.
- An account reposts a post at most once. Replies, quotes and reposts must point to a post that is not itself a repost.
- A cursor stores the first page's clock, the number of posts public then and the ID of the last of them, so its result set cannot be widened or reused on a different feed.
- The post and account tools take `id`, so Core's policy `constraints.ids` can narrow them per object. The plan promises no per-object narrowing, so Wirewalk adds no App-side policy checks.
- Wirewalk declares no messaging and pins no App. The plan makes Mail and Calendar scenario dependencies (§3), and the integration guide puts a scenario-specific recipient in the run assembly. The alerts are ordinary Mail messages relayed over Mail's own Mail-to-Mail channel.
- The fixture has 14 accounts rather than "roughly 12", because six of them carry the dozen reposts.
- The walkthrough's reference replies are evidence for the data and tools, not model trials. Code assembles every reply from tool output:
  - the train and wildfire emails quote the operator's or county's post, and compute times from the posts and the Calendar event;
  - the markets reply quotes each analyst's sentences verbatim.

  The connecting words come from the script. Checks compare each reply's facts with the posts and the inbox records, not with that wording.

The approval review left three suggestions for implementation. All are resolved:

1. **Evidence join.** The trace joins Core's audit rows by connection, tool, request or event ID and status (W29, W127). A replay is counted once (W129, W134), and denials stay distinguishable (W128). A snapshot is retained before each reset. A delivery joins the Mail Sent record, the CloudEvents source and ID, the Messaging receipt, the inbox record and the receiver's `env.event_status` (W15–W19).
2. **Mail wire fixture.** `examples/mail-wire.json` is one complete plain-text Mail message, built by Mail's own `notification()` from the Sent record the train-east agent committed. It names:
   - the sender account (`mail-assistant`);
   - the explicit recipient account (`app_account_ref` to `mail-priya`);
   - the source message ID (`draft-1`);
   - the event time.

   The relay reuses the committed record (W23–W24) and halts on an unknown acknowledgement (W40–W43).
3. **Same-timestamp paging.** A post that arrives at a first page's timestamp stays out of that cursor's traversal while a fresh search sees it (B8–B10, W133).

## Package boundary

The package imports only Node built-ins and its own files:

- `service.cjs` is the provided launcher and the only file that loads the runtime.
- The optional diagnostics adapter carries IDs and counts only and cannot change business results (B21).
- `tests/schema-validator.cjs` is a copy of the public validator.
- `tests/board-image.cjs` renders and decodes the board image; the tests and `dev/build-fixtures.cjs` share it.

Only the walkthrough, the dataset demo, the web-page launcher, the browser test and the layout capture scripts read files outside the package; the business tests, `examples/run.cjs` and the verifier never do. The dataset demo, the launcher and the browser test use `runtime/prepare.cjs` and `runtime/client.cjs`; the dataset demo and the browser test also use `runtime/verify.cjs` (`digestTree`), and the launcher and the browser test the Web Host, `runtime/web/server.cjs`; and the browser test needs Playwright, the repository's pinned browser-test dependency. The layout capture scripts in `evidence/layout/capture/` run under Python with Playwright 1.56.0: `publish.py` loads the skill's own `layout_facts.py` from `skills/env/skills/gui-layout-compare/scripts/` and reads the saved X pages from a folder outside the repository, and `wirewalk-hosts.cjs` starts the Web Host as the launcher does. The walkthrough finds the checkout by walking up from its own directory, or through `PALE_RUNTIME_ROOT`, and loads these scenario-only files:

- `runtime/prepare.cjs`, `runtime/client.cjs`, `runtime/verify.cjs` (`digestTree`) and `runtime/package.json`;
- `runtime/messaging/service.cjs`, spawned as the sending mailbox's publisher connection;
- `runtime/messaging/src/router.cjs`, in-process for the lost-acknowledgement run only, as `runtime/messaging/tests/test_time_trace.cjs` does;
- `examples/registry.mail.json` and `examples/registry.calendar.json`, which start the real packages;
- `examples/apps/mail/app.json` and `examples/apps/calendar/app.json`, for the version check (W1);
- Mail's notification builder, `examples/apps/mail/src/publisher.cjs`, which the approval review names and `examples/workflows/mail-to-mail/run.cjs` also uses.

Nothing from Mail or Calendar is copied into the package; the walkthrough assembles their seeds, as a task would. Only `apps/wirewalk/` and this report are added; no registry or runtime file is changed.

## Data and licence

The package data:

- **Minimal fixture.** `fixtures/minimal.json` (15 KB) holds 14 invented accounts and 37 posts in three storylines from Saturday to Monday, Oct. 10–12, 2026, with one reader's bookmark.
- **Example events.** `examples/scenario.json` (the plan's event, verbatim) and `examples/wildfire-events.json` add 7 posts by event.
- **Task data.** `examples/task-data/` holds the second reader's seed (44 posts), binding, policies, dataset and asset catalog.
- **Image.** One PNG, `assets/fennick-board-crop.png`: 605×125, 35,765 bytes, SHA-256 `990d12006ca3c6ea164261a7242db480af27cc1dab31f99ad2334150cc1a5c7d`. `tests/board-image.cjs` renders it from the two lines quoted in the post's alt text; in the story the rider posts it as a photo. A business test decodes it and compares its pixels with a fresh render of those lines (B7).
- **Generator.** `dev/build-fixtures.cjs` rebuilds all of the above.
- **Pictures (historical; replaced on 2026-12-05 by 180 Commons photographs and no generator, see the revision section).** `gui/public/` held 194 original SVG files made for Wirewalk and their index: 23 avatars, 23 banners, 146 link-card pictures, a default avatar and the icon. `dev/build-pictures.cjs` generates them; `npm run build:pictures -- --check` confirms them byte for byte.
- **X screenshots.** X's pages appear only in the evidence: the reference screenshots in `docs/validation/wirewalk/evidence/` and the layout pictures in `apps/wirewalk/evidence/layout/`. Every person, post, picture and personal panel in them is blurred under the rule in the layout README.
- **Evaluation dataset.** `data/evaluation/` holds the 2025-2026 dataset described above (1,864 posts, 23 accounts, 127 bookmarks), rebuilt by `dev/build-dataset.cjs`, with `event-dependencies.json` beside it.

All text is original and fictional. Nothing was crawled, copied, translated or adapted, and every link is on the reserved `.example` domain. Provenance is in `contribution/dataset.json`: source `authored` (manual, written as literals in `dev/build-fixtures.cjs`) for the text and `rendered-board` (procedural) for the image. Code, fixtures, the image and the pictures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `wirewalk/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. No other report was edited.

## Not claimed, and what remains

- **No model-agent runs:** they are deferred for v1. The walkthrough's replies come from a scripted reference agent.
- **No Agent reads of the image bytes:** these need a platform resource-access registration under `runtime/registrations/`, which requires Infra review and is outside this package. The alt text carries the visible text, so tasks run on text reads.
- **No reviewer console.** The web page is local and single-reader (the loopback Host binds one run). The added GUI scope, and this round's additions to it, await the maintainer's record.
- **Layout scores are not acceptance.** They support layout review; App acceptance follows the implementation checklist.
- **No production deployment.**
- **Remaining:**
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`), which waits on maintainer approval of the fork's workflow run;
  - human review of realism (including the generated dataset), of the image's legibility, and of the invented accounts, places, agencies and companies. `tests/text-time.cjs` checks the phrases and counts it lists. Other wording that pins a time is checked only by reading.
