# Wirewalk 1.0.0: implementation and verification

Owner: @byshail. App `wirewalk` 1.0.0 under `apps/wirewalk/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.
- **Scenario dependencies:** the walkthrough alone also uses Mail 1.3.0 and Calendar 1.3.0 from the checkout.
- **Plan:** it implements the plan in [PR #209](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209), `proposals/environment/wirewalk.md` at `ef524fc1b1882ead45879862862b96b360ee8cfc`.
- **Approval:** the assigned Track reviewer approved that plan for implementation on 2026-11-24: review state `APPROVED` at 01:27:28Z, and `/approve-plan` for that commit at 01:27:39Z. The proposal file is unchanged since that commit (blob `79ea5b93c3555b818290b114dd10fed3e669007f`).
- **Commits:** the package is at commit `aa22794`. This report is updated in the next commit, which changes only `docs/validation/`. The first submission was `3eb7219` (package `a24e611`); this revision answers the v1 review of 2026-11-26 and its follow-up (the list of dataset posts that assume the example events) with the [evaluation dataset](#evaluation-dataset-and-clock-cutoff-added-after-plan-approval-260) and a [statement on CI](#ci-and-the-base-validator-at-the-submitted-revision). `7607709` and `5197a43` made an agent bookmark that replaces a seeded later one report it in the receipt (`f31cc02` moves that report to Infra, [below](#task-evaluation-later-bookmarks-re-review-of-4006272)), and `be61b85` makes the walkthrough pass on current `main` as well ([CI](#ci-and-the-base-validator-at-the-submitted-revision)). `e855948` applies the full dataset check that the Media reviews of 2026-11-28 call the current review standard, before any review asked for it. It checks post texts against their own dates and times, and the reader's bookmark hours ([dataset realism check](#dataset-realism-check-of-2026-11-28)). `7bc3871` adds the business web page that the reviewer's GUI follow-up of 2026-11-29 asked for, in addition to the approved MCP delivery ([Web page](#web-page-gui-follow-up-of-2026-11-29)). `aa22794` shows every time on the page in the reader's account time zone and keeps internal IDs off the page. No reviewer asked for it: it applies to Wirewalk what the 2026-11-30 review of two sibling Apps asked of theirs ([Web page update](#web-page-update-2026-12-01)).

This document records implementation evidence; it claims no acceptance.

Checked on 2026-12-01 (UTC) on macOS 27.2.1 (Darwin arm64) with Node v22.23.2 and v18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium. Versions, the package hash and every count below are in [wirewalk/index.json](wirewalk/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 28 passed, on both Node versions | A copy of `apps/wirewalk/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness. The harness mirrors Core's event handling: the clock moves to the event's time before validation, and a failed event rolls back. Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every committed file byte-identical: fixtures, events, task data, the image, both asset catalogs, dataset counts, schemas and `tools.json`. `npm run build:mail-wire`, which rewrites `examples/mail-wire.json` from a live walkthrough run, was not part of this check. The walkthrough instead asserts that the live wire message equals the committed file (W23) |
| Public App verifier | 40 checks passed, on both ([node22](wirewalk/public-runtime.node22.json), [node18](wirewalk/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools; published input and output of the 6 tools the default `scenario` profile lists; the Agent denied all seven Infra operations; history and asset loading and rejection; the declared event with retry and conflict; reset; a separate run; and a restarted process |
| CI job, reproduced | `wirewalk: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> a4bce02…`, the command of the `public-runtime` job; it selected `wirewalk` only (`full: false`) |
| Real-MCP walkthrough | 134 checks passed, 572 calls traced, on both ([node22](wirewalk/mcp-walkthrough.node22.json), [node18](wirewalk/mcp-walkthrough.node18.json)) | What the verifier does not exercise for this App: the three approved requests and the delivery proof, run with real Calendar, two real Mail instances (a sending mailbox and the user's inbox) and real Messaging. Each scenario runs under its own run ID: train eastbound and westbound; train eastbound with no grant and with a lost acknowledgement; wildfire; its delayed-turn variant; its cutoff variant and control; markets with two readers; and paging. It also covers both bookmark writes, replays, `idempotency_conflict`, `stale_version`, a concurrent write, rejected events, the task data rebuilt and loaded directly, and reset of data and clock per instance. Every call is joined to run, App, account, connection, request or event ID and Core version, and the retained Core audit rows join back to it |
| Evaluation dataset over real MCP | 28 checks passed, on both ([node22](wirewalk/dataset-demo.node22.json), [node18](wirewalk/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json` with its own `dataset.json` and asset catalog in one `env.load_seed` request (558,882 bytes), queries it at 2025-03-15, advances the clock to the dataset clock and to 2026-12-31 with `env.advance_time`, and queries again; nothing dated after the clock is visible and no record changes. A last stage loads it in two fresh runs at an earlier clock with the task policy (the dataset and the dataset without one later bookmark) and makes the same 9 Agent calls in each: the whole MCP responses are identical, only `initial_data` differs, and the runtime diagnostics log counts the replaced bookmark |
| Web page in a browser | 58 checks over 40 steps in 10 sequences, on both ([evidence index](wirewalk/evidence/README.md), [report](wirewalk/evidence/report.json)) | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in Chromium 141 (Playwright 1.56.1), with the browser in a non-Pacific zone: feed to post and its conversation and a profile, search to a quote's source and its later replies, bookmark and remove, Priya's and Dario's bookmarks kept apart, a stale page after an independent update, a retry after a lost response, not-found and empty states, a read-only run, a phone-size pass, and a run whose records carry their instants at other offsets. A separate Agent MCP client on the same run confirms every step. Every step is scanned for times outside the account zone and for internal IDs: 40 page states, 0 hits |
| Dataset coverage | 645 distinct dates in 24 of 24 months ([coverage.json](wirewalk/coverage.json)) | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Repository suite | 22/22 stages passed, on both ([node22](wirewalk/reference-suite.node22.json), [node18](wirewalk/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 40 checks ([report](wirewalk/base-runtime.json)) | An unmodified export of `main` at `a4bce023953061483c41de5a287ba5e43f4a5648`, the PR's base, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`. It selected `wirewalk` only |
| Package identity | `3a1f106d99c6bec0481767d4d4f890ea09751aae8dc7c225d6b2273d1cabb317` | The same package hash appears in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the browser report. Git tree `119cfad137fb253126083e042ee1e661e886050f` |
| Human review | Pending | Realism of the posts and threads, including the generated dataset; legibility of the rendered board image; that the accounts, people, places, agencies and companies are fictional |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/wirewalk && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/wirewalk --output .artifacts/wirewalk.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a4bce023953061483c41de5a287ba5e43f4a5648
node apps/wirewalk/examples/mcp-walkthrough.cjs > .artifacts/wirewalk-walkthrough.json
node apps/wirewalk/examples/dataset-demo.cjs > .artifacts/wirewalk-dataset-demo.json
node apps/wirewalk/dev/coverage-report.cjs
npm test
```

**Web page.** The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/wirewalk/tests/browser.cjs --out .artifacts/wirewalk-web`. To use the page yourself, run `node apps/wirewalk/examples/web.cjs` and open the printed link.

**Package alone.** Copy `apps/wirewalk/` to an empty directory and run `npm test` and `npm run example` there.

**Generated files.** Run `npm run build:fixtures`, `npm run build:contracts` and `npm run build:dataset` in a copy and compare it with the original.

**Walkthrough dependencies.** The walkthrough needs the checkout's Mail and Calendar packages, and refuses to run unless both are 1.3.0 (W1).

**Independent check.** Run this from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a4bce023953061483c41de5a287ba5e43f4a5648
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

All reports carry package sha256 `3a1f106d99c6bec0481767d4d4f890ea09751aae8dc7c225d6b2273d1cabb317`, runtime 1.6.0 and Core API 1.2.0.

The demo checks:

- `env.load_seed` accepts the whole dataset with its own `dataset.json` (which follows `schemas/dataset.schema.json`; the seed's sha256 is under the generated source's `generation.parameters.outputs`) and its own asset catalog;
- Core stores every record;
- at 2025-03-15, at the dataset clock and at 2026-12-31 23:59, the feed total equals the posts published by then, and the next later post is `not_found`;
- bookmarks show only those saved by then, and `cinder-fork-recovery` is `not_found` until Oct. 14;
- at the dataset clock the feed opens on fixture post `p18` and the latest bookmark is `p01`;
- each `env.advance_time` changes no record;
- an Agent bookmark at an earlier clock gets the same MCP responses with and without a later bookmark of that post ([Task evaluation](#task-evaluation-later-bookmarks-re-review-of-4006272)).

**Added scope against the approval baseline:** the dataset with its three scripts and `event-dependencies.json`, bookmark visibility by `saved_at`, the replacement of a seeded later bookmark by an earlier agent bookmark, counted for Infra and not shown to the Agent (2026-11-28 revision, changed after the re-review of `4006272`), the text-and-time pass and the bookmark reading times with `tests/text-time.cjs` (dataset realism check below), the business web page ([Web page](#web-page-gui-follow-up-of-2026-11-29)), and a larger package: 1,241,777 bytes of tracked files under `apps/wirewalk/`, up from 399,371, mostly `data/evaluation/seed.json`.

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
- **Independent base validator: available.** An unmodified `git archive` export of `main` at `a4bce023953061483c41de5a287ba5e43f4a5648`, the PR's base, ran its own `runtime/ci/verify-submissions.cjs` against this checkout and passed with 40 checks: [wirewalk/base-runtime.json](wirewalk/base-runtime.json). The command is under Reproduce.
- **CI job command, reproduced locally:** `node runtime/ci/verify-submissions.cjs . <out> a4bce02…` printed `wirewalk: PASS` on Node 22 and 18.
- **Current `main`.** Official CI checks the merge with `main`, and `main` gained #288, which changes Mail's `notification()` builder: it now requires the source epoch from the Mail version and puts it in the CloudEvents ID (`mail-<epoch>-<id>`). The walkthrough's relay called that builder without an epoch, so on a local merge with `main` at `25d5597` it stopped at the first delivery. `be61b85` passes the sender's epoch (the pinned builder ignores it), accepts either form of Mail's ID for the record, and compares `examples/mail-wire.json` without the epoch. On a local merge of `aa22794` with `main` at `b4c340d` (Node 22.23.2), these all passed:
- business tests, 28/28;
- the walkthrough's 134 checks;
- the dataset demo's 28 checks;
- the public verifier's 40 checks, with the same package hash;
- the CI job command (`wirewalk: PASS`);
- the repository suite, 22/22.

## Web page (GUI follow-up of 2026-11-29)

The plan was approved as MCP only. On 2026-11-29 the reviewer asked on #209 for an interactive GUI in addition, and for the proposed scope to be posted so the maintainer can record it before treating it as a requirement. The scope was posted the same day ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/209#issuecomment-7263731937)): X as the interaction reference, the reviewer's suggested feed journey and the approved proposal's own checks as the core workflows. `7bc3871` implements it:

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. It follows X's layout: left navigation, a centre timeline of post cells with an action row and the bookmark at the right, a post page with the conversation joined by a thread line, profiles, a Bookmarks page, a right column with search and a bottom bar on phones, under Wirewalk's own name and look. The page has the home feed (newest first, Show more), post cards with the post type, the quoted or reposted post, link cards and image alt text, the post pane and the conversation (root first), quotes that open their source, search with author, type and date filters, public profiles and private bookmarks (removal asks to confirm). Times kept each post's own offset until the [update of 2026-12-01](#web-page-update-2026-12-01).
- **Writes.** Each bookmark write sends the version read for the view and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once. Under the read-only `scenario` policy the bookmark toggles are hidden and the Host refuses the bookmark tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`.
- **Evidence.** [`wirewalk/evidence/README.md`](wirewalk/evidence/README.md) follows `docs/submission-evidence.md` §1: the implementation identifiers, an evidence index, and an ordered sequence of action, expected and observed result with a screenshot for each step of the four core workflows and of the stale, lost-response, not-found, empty, read-only and phone-size cases. X reference screenshots sit beside the matching Wirewalk screens for W1–W3, captured by hand in the contributor's own account with other people's names, handles, avatars, text and media blurred. The two-account check loads Dario's task data into a second instance.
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
- **Drawn avatars.** No profile photo is readable over the Agent connection. Each account's initials became a small drawn picture: a portrait, a landscape or an emblem, with its kind and colours picked from a hash of the handle, so an account looks the same in every cell, card and page. The pictures are drawn in the constructed stylesheet, with colours set through `element.style` custom properties. The profile banner, link-card icon and image description box are unchanged.
- **Evidence.** The browser acceptance now has 58 checks over 40 steps in 10 sequences, on both Node versions ([evidence index](wirewalk/evidence/README.md)).
  - W1 asserts the new format.
  - S5 covers:
    - the run with records at other offsets;
    - the saved times against `wirewalk.bookmarks.list`;
    - the day filter against `wirewalk.search`;
    - Copy link: its target and the copied text equal `wirewalk.post.get`'s link, and the post page prints no post ID.
  - MCP and business results are unchanged: the verifier's 40 checks, the walkthrough's 134, the dataset demo's 28 and 28 business tests.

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

Only the walkthrough, the dataset demo, the web-page launcher and the browser test read files outside the package; the business tests, `examples/run.cjs` and the verifier never do. The dataset demo, the launcher and the browser test use `runtime/prepare.cjs` and `runtime/client.cjs`; the dataset demo and the browser test also use `runtime/verify.cjs` (`digestTree`), and the launcher and the browser test the Web Host, `runtime/web/server.cjs`; and the browser test needs Playwright, the repository's pinned browser-test dependency. The walkthrough finds the checkout by walking up from its own directory, or through `PALE_RUNTIME_ROOT`, and loads these scenario-only files:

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
- **Evaluation dataset.** `data/evaluation/` holds the 2025-2026 dataset described above (1,864 posts, 23 accounts, 127 bookmarks), rebuilt by `dev/build-dataset.cjs`, with `event-dependencies.json` beside it.

All text is original and fictional. Nothing was crawled, copied, translated or adapted, and every link is on the reserved `.example` domain. Provenance is in `contribution/dataset.json`: source `authored` (manual, written as literals in `dev/build-fixtures.cjs`) for the text and `rendered-board` (procedural) for the image. Code, fixtures and the image are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `wirewalk/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. No other report was edited.

## Not claimed, and what remains

- **No model-agent runs:** they are deferred for v1. The walkthrough's replies come from a scripted reference agent.
- **No Agent reads of the image bytes:** these need a platform resource-access registration under `runtime/registrations/`, which requires Infra review and is outside this package. The alt text carries the visible text, so tasks run on text reads.
- **No reviewer console.** The web page is local and single-reader (the loopback Host binds one run). The added GUI scope awaits the maintainer's record.
- **No production deployment.**
- **Remaining:**
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`), which waits on maintainer approval of the fork's workflow run;
  - human review of realism (including the generated dataset), of the image's legibility, and of the invented accounts, places, agencies and companies. `tests/text-time.cjs` checks the phrases and counts it lists. Other wording that pins a time is checked only by reading.
