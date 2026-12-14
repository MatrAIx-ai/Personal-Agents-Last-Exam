# Tidepool Audio 1.0.0: implementation and verification

Owner: @byshail. App `tidepool` 1.0.0 under `apps/tidepool/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.

- **Plan.** It implements the plan in [PR #216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216), `proposals/environment/tidepool-audio.md` at `575bb90fec3e44be6a7f46ce66fe6a7577a1029f`. The assigned Track reviewer approved it for implementation on 2026-11-24 with `/approve-plan` for that commit at 07:05:26Z; the bot recorded the approval after a repeated command at 21:56:00Z.
- **Proposal file.** Unchanged since that commit (blob `307acdf79525bccc546e772a7481c11c9301cfaa`).
- **Package.** At commit `aa7f9d2` (package SHA-256 `6f85586b…`, [below](#revision-of-2026-12-14-the-216-re-review-of-2026-12-09-and-the-answer-of-2026-12-12)); the section for 2026-12-14 says what that revision ran on the committed package and what it did not. The package of 2026-12-08 was `03d94b9` (`0490c55d…`), and that of 2026-12-06 `42c178f` (`58cc8713…`). This report is updated in the next commit, which changes only `docs/validation/`. The first submission was `e4096de` (package `4149b6c`). The second, `da7f538` (package `feec7df`), added the clock cutoff and the [evaluation dataset](#evaluation-dataset-and-clock-cutoff-added-after-plan-approval-260) required since #260. The third, `c793863` (packages `cf8982b` and `7fc8f06`), answered the implementation review of 2026-11-28 ([below](#review-of-2026-11-28)). The fourth, `a9da6ce` (packages `c45b614` and `e06565d`), answered its follow-up review ([below](#follow-up-review-of-2026-11-28)). The fifth, `a1ccd7c` (package `2aee638`), answered the second follow-up review ([below](#second-follow-up-review-of-2026-11-28)). The sixth, `cdf5955` (package `c453861`), added a business web page ([below](#web-page-added-2026-11-30)); no review of this App asked for one, and a Track reviewer recorded on #217 that "A GUI or website is required of every Environment in this track". The seventh (package `f01de08`) answered the re-review of 2026-11-30 ([below](#re-review-of-2026-11-30)): catalog text written per track and episode, varied release and charge times, the family's time zone and no record IDs on the page, and screens matched to signed-in references. This one (package `42c178f`) answers the #216 review that asked the GUI to follow the GUI standard: real Commons photographs instead of drawn covers, and the layout comparison of its part 3 ([below](#gui-revision-of-2026-12-06-the-gui-standard-348)). Its earlier steps were `f2891d0`, `c75cdd3` and `44311c4`.

> **History note (2026-12-06):** the unpushed commits of this revision were rebuilt as one package commit on top of a real merge of `main` at `4d815e7` (the Web Host's image routes), so `runtime/` equals `main`. The app tree, its SHA-256 and the evidence are identical to the earlier squashed commit `a8a6a67`; the business tests (43), `app:verify` and `tests/browser.cjs` (189 checks, 90 steps, 18 sequences) were run again on the rebuilt tree and give the same results.

This document records implementation evidence; it claims no acceptance.

This revision was checked on 2026-12-14 (UTC) on macOS 27.2.1 (Darwin arm64) with Node v22.23.5; its browser acceptance used installed Google Chrome 158, headless. The music catalogue and four of the eight shows are real (MusicBrainz, Wikidata, NASA's podcasts, Hacker Public Radio); the other shows and the family are synthetic. Historical: the first checks were on 2026-12-01 with Node v22.23.2 and v18.20.8, when all data was synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and installed Google Chrome (`--channel chrome`, headless); revisions before 2026-12-14 used headless Chromium. Versions, the package hash and every count below are in [tidepool/index.json](tidepool/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 50 passed at `aa7f9d2` (Node 22). Historical: 43 passed, on both Node versions, at `f01de08` and later packages | A copy of `apps/tidepool/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's handling of events and of `env.advance_time`: the clock moves to the event's time before validation, and a failed event rolls back. Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical. |
| Event example and generated files | Passed at `aa7f9d2`: every generator, the importer from its cache included, leaves every committed file byte-identical. Historical: passed on both Node versions at `f01de08` | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every committed file byte-identical: fixtures, example events, policies, task data, dataset counts, schemas and `tools.json`. |
| Public App verifier | 50 checks passed at `aa7f9d2` ([node22](tidepool/public-runtime.node22.json)). Historical: 50 on both at `f01de08` ([node18](tidepool/public-runtime.node18.json)), 50 at `42c178f` and `03d94b9` | An isolated package copy, then real MCP. Agent discovery shows no Infra tools. It covers published input and output of the 16 tools the default `scenario` profile lists, the Agent denied all seven Infra operations, history loading and rejection, the declared event with retry and conflict, reset, a separate run and a restarted process. |
| CI job, reproduced | Not rerun at `aa7f9d2`. Historical: `tidepool: PASS`, on both, at `f01de08`; at `d2204ff` on Node 22 it selected the whole suite (`full: true`, eight Apps), and all eight passed | `node runtime/ci/verify-submissions.cjs . <out> a4bce02…`, the command of the `public-runtime` job. It selected `tidepool` only (`full: false`). |
| Real-MCP walkthrough | 158 checks passed, 310 calls traced, at `aa7f9d2` ([node22](tidepool/mcp-walkthrough.node22.json)). Historical: 158 on both at `f01de08` ([node18](tidepool/mcp-walkthrough.node18.json)) and later | What the verifier does not exercise for this App, across six loaded instances plus a default-policy one. Every call is joined to run, account, connection and request or event ID. See the list below this table. |
| Evaluation dataset over real MCP | 302 checks passed at `aa7f9d2`, load request 1,914,141 bytes; albums are sampled at each clock, the full counts asserted ([node22](tidepool/dataset-demo.node22.json)). Historical: 97 checks on both at `f01de08` ([node18](tidepool/dataset-demo.node18.json)), 97 at `42c178f` and `03d94b9` on the synthetic catalogue | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json` with its own `dataset.json` as the bundle dataset in one `env.load_seed` request (1,914,141 bytes at `aa7f9d2`), queries it at early, dataset and end-of-2026 clocks with `env.advance_time`, and checks that nothing dated after the clock is visible and no record changes. Two last stages reload it at 2026-04-01 with the task policy. One runs the #216 review's album downloads through Core until one no longer fits (the sixth), checking that receipt's counts, its activity row in `env.snapshot` and an identical retry. The other runs the follow-up review's removal of Sam, then advances to the dataset clock and checks that Sam has no downloads and no collaborator place |
| Web page in a browser | 249 checks over 93 steps in 18 sequences at `aa7f9d2`, Node 22, installed Google Chrome 158 ([evidence index](tidepool/evidence/README.md), [report](tidepool/evidence/report.json)). Historical: 189 over 90 in 18 at `42c178f` and `03d94b9`; 139 over 88 in 17, on both Node versions, at `f01de08` | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in installed Google Chrome 158, headless (`--channel chrome`; Playwright 1.56.1, the repository's pinned version, installed outside the repository), with the browser in a non-Pacific zone: the three example requests, Your Library and a collaborative playlist, search and a removed episode, show settings, Kai's filtered search and skipped track and Sam's refused changes in their own runs, invitations, filters, member removal, the plan cards, a downgrade, its revoke and an upgrade, the podcasts library, every other write control once, a stale page after an independent update, a retry after a lost response, not-found and empty states, a read-only run and a phone-size pass. A separate Agent MCP client on the same run confirms every step, and every step is scanned for record IDs, UTC or raw times and times without the family's zone (none found); listening on other devices, collaborators' edits, invitation answers and time passing go through a separate Infra MCP client. |
| Dataset coverage | 687 distinct dates in 24 of 24 months (3,031 dated records counted; longest gap 8 days, Dec. 24-31, 2026, after the dataset clock); real share by record kind and month ([coverage.json](tidepool/coverage.json)). Historical: 474 dates at `03d94b9` | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Data realism | 0 problems (`tests/realism.cjs`) at `aa7f9d2`; the dataset at `cdf5955` had 53 | Track and episode text, release and charge times, playlist additions, overlapping sessions and the history's spread, measured as in the re-review of 2026-11-30 ([below](#re-review-of-2026-11-30)); the business tests run it on the dataset and on a copy that breaks each rule. |
| Repository suite | Not rerun at `aa7f9d2`. Historical: 22/22 stages passed, on both at `f01de08`; 22/22 on Node 22 at `42c178f` ([node22](tidepool/reference-suite.node22.json), [node18](tidepool/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present. |
| Independent base validator | Not rerun at `aa7f9d2`. Historical: passed, 50 checks, at `f01de08` ([report](tidepool/base-runtime.json)) | An unmodified export of `main` at `a4bce023953061483c41de5a287ba5e43f4a5648`, the PR's base, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`. It selected `tidepool` only. |
| Merge with current `main` | Not merged. Clean with `main` at `ee1be4b` (`git merge-tree`); on a scratch merged copy, the 50 business tests, the verifier (50 checks, same package hash) and the walkthrough (158 checks) pass. Historical: merged and passed at `f01de08` | Package `f01de08` merged with `main` at `b4c340d` in a temporary worktree (merge commit `b535145`): 43 tests, the verifier (50 checks), the walkthrough (158 checks), the dataset demo (97 checks), the CI job reproduction and the repository suite (22/22) all pass, with the same package hash. |
| Package identity | `6f85586b8674255ca4f656d3457d2b59cf19b6bac3d1c0f512634ad9e24fd937` (`aa7f9d2`, git tree `53abddba10ad7712cdb3806e81c0e1b8a776aff6`) | This hash appears in the Node 22 verifier, walkthrough and dataset reports and in the browser report. Historical: `03d94b9` was `0490c55d26def62f02e817c666928fed7abf924334172fc408b3b262c05154e0`; `42c178f` was `58cc87131a917173b723232f34a1a3507b7138c1a674fa5bca5f3f565ed1e571`. The Node 18 reports and the base validator report were not rerun and still carry `f01de08`'s `daf1467c53abb3065ce0b607da0e6be951fe84fd90d4830ea57ab2cd34d123e9` (git tree `2730176a63ade41806ced70939b0037a900b104d`). |
| Human review | Pending | The real catalogue's sources and labels, the family's synthetic listening history and billing, the pictures and their credits. |

The walkthrough's instances:

| Instance | What it covers |
| --- | --- |
| Priya | The main family's manager |
| Sam, Kai | The same family seed bound to their own accounts |
| Narrow | A task policy that narrows by member |
| Trip | A fresh instance for example request 3 |
| Leila | The second family's task data, loaded directly with its own dataset |

Across them the walkthrough exercises:
- all 33 tools and the seven event types;
- the three approved event examples;
- the three example requests, answered from what each account saw;
- replays, `idempotency_conflict` and `stale_version`;
- event lookup failures, each with `applied: false`, a `deny` audit row and no receipt;
- six clock steps with no event;
- one activity row per committed write or event, joined to Core receipts;
- reset of data and clock per instance.

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/tidepool && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/tidepool --output .artifacts/tidepool.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a4bce023953061483c41de5a287ba5e43f4a5648
node apps/tidepool/examples/mcp-walkthrough.cjs > .artifacts/tidepool-walkthrough.json
node apps/tidepool/examples/dataset-demo.cjs > .artifacts/tidepool-dataset-demo.json
node apps/tidepool/dev/coverage-report.cjs
node apps/tidepool/dev/check-pictures.cjs
node apps/tidepool/tests/realism.cjs
npm test
```

- **Browser acceptance:** it needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/tidepool/tests/browser.cjs --out .artifacts/tidepool-web` (add `--channel chrome` to run installed Google Chrome, as the run of 2026-12-14 did). To use the page yourself, run `node apps/tidepool/examples/web.cjs` (add `--account sam`, `noor` or `kai` for another member's account) and open the printed link.
- **Package alone:** copy `apps/tidepool/` to an empty directory and run `npm test` and `npm run example` there.
- **Generated files:** run `npm run build:fixtures`, `npm run build:contracts` and `npm run build:dataset` in a copy and compare it with the original.
- **Independent check:** run this from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a4bce023953061483c41de5a287ba5e43f4a5648
```

The base export was not modified and nothing in it came from the candidate.

## Workflow evidence

Each row reads: starting state → action → observed result, then a control that must leave state unchanged.
- "B" numbers are the business tests in `apps/tidepool/tests/business.test.cjs`, in run order.
- "W" numbers are the walkthrough checks in the reports above.
- The fixture is the Raman-Ellis family at Tuesday, Nov. 24, 2026, 19:00 Pacific: Priya (plan manager), Sam, Noor (teen) and Kai (child, explicit filter on).
- The task data is Leila Haddad's one-member account with a declined November payment.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| Commute on earbuds (request 1) | Priya stopped *Houston We Have a Podcast* episode 444, "The Gunslingers of White Sands", at 31:10 on her earbuds. Infra applies the approved kitchen-speaker `listening.record` for episode 445, "Apply to be a Moonwalker", and a second one for episode 446, "Capturing Artemis Return", both under her account → her history shows both kitchen sessions. The agent puts episode 444 at 31:10 and then the new 34:29 *NASA's Curious Universe* episode, "What Voyager Teaches Us From One Light-Day Away", at the front of Up Next (list version 2), and downloads both to her phone, which has about 300 MB free and that show's auto-download off → both are queued with bytes reserved and read downloaded at their completion time. The reply says the queue runs 46:07 at 1×, past 40 minutes. | The kitchen sessions' played state is left as it was. Sam's stored progress on episode 445 is untouched, his own account still reads 600 s, and his history has no kitchen session. | B5, B7, B8; W6–W12, W17–W38 |
| A clean road-trip playlist (request 2) | Sam's shared "Road trip ideas" holds two explicit tracks with clean versions and one without. The agent creates the collaborative "Road trip", owned by Priya with Sam, Noor and Kai as collaborators, using the clean versions and leaving the third track out. The approved `playlist.edit` (`playlist_ref` `{mem-priya, "Road trip"}`, author Noor) then adds "Take me back" (`tr-saltline-07`, explicit) at position 4 with Noor as author, one new version and a notice for Priya. The agent swaps in its clean version in place; Kai's filter is unchanged. | Before the playlist exists, the same event fails `target_not_found` with `applied: false`, a `deny` audit row, no receipt, and data and clock unchanged; it commits later under the same `event_id`. Two "road trip" playlists give `ambiguous_target`. Noor on Priya's private playlist gives `not_collaborator`. An agent-created playlist named by `playlist_id` gives `target_not_found`. | B16; W41–W59 |
| Before a flight (request 3) | Priya's phone holds 15 played downloads of two shows she unfollowed, *Overtime Almanac* and *Hacker Public Radio* (484 MB). Her Up Next fits, but the second saved album returns `storage_full`. The agent removes the played downloads and downloads her 7 Up Next episodes and both albums. The reply gives the phone's offline check, Monday, Nov. 30, 7:00 PM Pacific, which falls during the trip. It also says the plan stays Family: the two unused slots carry no charge, and Duo allows 2 of 4 members. | `storage_full` leaves data unchanged. After 30 days without a check-in, with no event, every phone download reads `needs_check` and `family.get` counts them. | B8, B9; W113–W123 |
| W1 Catalog | Kai's search marks explicit tracks `filtered` and places each one's clean version right after it. `catalog.get_item` returns an episode's chapters, end marker and the caller's position. | An unknown ID: `not_found`. A removed episode cannot be queued (`unavailable`). An episode of a removed show cannot be queued or played. | B3, B4; W21–W22, W97–W98, W112 |
| W2 Listening and progress | A session to the end of episode 444 marks it played for Priya → `progress.set` back to 31:10 records `set_by: agent` and the replaced value, and adds no session. | A position beyond the duration: `invalid_position`. An unknown episode: `not_found`. A session on a device signed in to another member, past the item's length or longer than its time allows: `invalid_event`. All leave state unchanged. | B5, B6; W106–W111 |
| W3 Follows, Up Next and downloads | Up Next is replaced as a whole list (version 2). A download completes one simulated minute after acceptance. A download played on the train is auto-deleted two days later by time alone. Follow, settings and unfollow writes commit. On publish, auto-download keeps the newest *n* and records `storage_full` in the follower's notice. An ended follow reads as a follow between its start and end, and unfollowing stores one. | A stale list version: `list_version_mismatch`. Exceeding the cap: `storage_full`. Cancelling a queued download releases its bytes. Unfollowing keeps downloads. Overlapping follows of a show: `invalid_seed`. | B7–B13, B40; W24–W36, W39–W40, W69–W73, W88–W92 |
| W4 Playlists | Noor's `playlist.edit` on the seeded collaborative "Family car songs" records her as author → Kai's account keeps the explicit track and marks it skipped for him. The owner renames a shared playlist. | A collaborator changing visibility: `forbidden`. A removed collaborator's earlier additions stay. | B14, B15; W15–W16, W93, W99–W100 |
| W5 Family plan and controls | Priya invites Ana; a declined response frees the slot; Ana is invited again and the approved acceptance event makes her active. Family → Duo is refused for five members. `members.remove` for Noor returns the six-field impact `family.get` showed beforehand: two collaborations ended and her shared playlist hidden from the family. | `already_invited`, `already_member`, and `target_not_found` for a response with no open invitation. `no_pending_change` with nothing scheduled. Sam's account changing Kai's filter: `forbidden`. A plan call naming another member: `forbidden`. A task policy narrowing by member: `permission_denied`, audited with the `id`. | B19, B20; W60–W68, W74–W82, W86–W87, W101–W105 |
| W5 Billing (task data) | Leila's payment is due within its grace period → an upgrade is refused → the grace period ends by time and downloads read `needs_check` → the `paid` event restores them. An upgrade to Duo adds 221 cents of proration to the next invoice, equal to the quote. A downgrade back to Individual is scheduled, revoked, and kept-then-revoked by choosing the plan in effect. After period end, by time, she is on Individual and the invoice is 1320 cents, pending. | New downloads wait for payment. Revoking twice: `no_pending_change`. Choosing the plan in effect with nothing scheduled is refused. | B17, B18; W132–W151 |
| Time alone (the review's close check) | Six `env.advance_time` steps with no event: download completion, auto-delete, the 30-day check, billing period end, grace end, and period end with a downgrade. Each commits, business data and activity rows stay byte-identical, Core audits only the clock change, and `family.get` agrees with `downloads.list`. | The billing period end moves to Dec. 3 with the invoice pending and the account active; no record is created. | B8, B10, B17, B18; W32–W36, W69–W73, W119–W128, W134–W137, W147–W151 |
| Core contracts and records | A byte-identical `env.apply_event` resend and an identical `upnext.set` retry are duplicates with no new version. Each of four instances has one activity row per committed write and per applied event, each joined to a Core receipt. | Changed event or request content: `idempotency_conflict`. An old version: `stale_version`. The default policy exposes the 16 reads only and denies writes. The Agent cannot inject events or advance the clock. | B21; W1–W5, W13–W14, W25–W27, W83–W85, W94–W96, W129–W131, W152–W154; verifier |
| Seeds, reset and instances | The fixture recomputes progress from its sessions. Clean versions match their title and artist, and files are under 1 MiB. In all three seeds nothing plays or downloads on a device before its registration or after its last check-in, and automatic downloads and notices follow from follows and publishes; every member sees all of their records at every month end; times, buffering and gaps vary. The task data loads directly with its own `dataset.json`. Reset restores the loaded family, history, catalog and clock of that instance only. | Inconsistent seeds are refused (`invalid_seed`), including a session or download before its device's registration; `listening.record` refuses such a session. The fixture also validates under a January clock, because seed dates are never compared with the run clock. Resetting Priya's instance leaves Sam's as it was. | B1, B2, B37–B39, B41; W132, W155–W158 |

## Evaluation dataset and clock cutoff (added after plan approval, #260)

> **Historical figures (2026-11-25 to 2026-12-08):** the **Dataset** and **Coverage** figures and the command table in this section describe the synthetic dataset of that time. The current dataset is described in the [Revision of 2026-12-14](#revision-of-2026-12-14-the-216-re-review-of-2026-12-09-and-the-answer-of-2026-12-12) and under [Data and licence](#data-and-licence): a real catalogue and a synthetic family, 7,290 records, and 687 distinct dates in 24 of 24 months. The clock cutoff rules are unchanged.

The plan was approved on 2026-11-24; #260 published the Environment data rule on 2026-11-25. This scope was added after the plan was approved, for that rule (`docs/submission-evidence.md`, sections 3 and 4) and the reviewer's clock-gap finding on a sibling App. Error codes and events are unchanged; the 2026-11-28 revision added `later_history_removed` to every write tool's output and as an optional activity-row field ([below](#review-of-2026-11-28)).

**Clock cutoff** (`src/visible.cjs`):
- Reads, writes and events see the data as of `ctx.virtual_now`. A record exists from the time it happened: an episode from `published_at`, an album and its tracks from the start of the release day (in the billing anchor's offset), a session from `ended_at`, a download from `requested_at`, a payment from `at`, a member from `joined_at`, and so on.
- State a record gained later reads as it was before:
  - a later removal or response is undone;
  - progress and play counts come from the visible sessions;
  - a device's later check-in reads as the end of its latest visible session or completed download, or its registration (since the second follow-up review; before, its latest session).
- Scheduled fields stay visible: `completes_at`, `auto_delete_at`, timeline `from`.
- A write or event on a later record fails (`not_found`; `invalid_event` or `target_not_found` for events) and changes nothing.
- Changed records replace their stored form, including a later stored record with the same key.
- If later family records cannot coexist with a change (validation fails), the family is stored as it reads at the clock plus the change; later albums, tracks and episodes are kept.
- Every later record that a change drops or replaces, in either case above, is reported: the change's activity row holds it as stored (`later_history_removed`, by family), and the write's receipt counts it per family; both are `null` otherwise (B31–B33, [below](#review-of-2026-11-28)).
- Before the bound member's `joined_at`, every tool returns `not_found`.
- The README carries the field table.

**Dataset** (`data/evaluation/`, version 1.0.0):
- `seed.json`: sha256 `e1c7b6897b54b69e6ce5c3b1c6467dde156214499de484a860c5b8a0bd45f423`, 669,033 bytes (658,989 compact), 1,198 records as counted by `plugin.records`.
- `dataset.json` validates against `schemas/dataset.schema.json` (tested) and records the seed's bytes and sha256 under the generated source's `generation.parameters.outputs['seed.json']`. The demo loads the seed with this file as the bundle's `dataset`.
- Window 2025-01-01 to 2026-12-31, America/Los_Angeles; dataset clock 2026-11-24T19:00:00-08:00 (the fixture clock).
- Contents: Priya's 2025 on the Individual plan (154 sessions on her old phone; follows of Harbor Hours and Kettle Theory, and of Field Notes from April 12 to Oct. 4; 17 Field Notes downloads, each auto-deleted two days after she played it; 6 saved tracks and a private playlist; 74 notices; 12 invoices, one declined and paid); the fixture's 2026, verbatim except two follows; and each show's episodes on their release schedules (`dev/release-schedule.cjs`) from January 2025 to December 30, 2026, with titles and notes written per episode (`dev/catalog-text.cjs`).
- Five fixture records change for the 2025 story, and the test lists them: `family.created_at`, Priya's `joined_at`, `billing` anchor and timeline, and the start of Priya's Harbor Hours and Kettle Theory follows.
- All records are synthetic: 1,084 counted records from the fixture, 4 changed and 461 generated by `dev/build-dataset.cjs`: episodes with their written text on the release schedules, and Priya's 2025 from seeded streams (20250103 for episode lengths and choices, 20250104 for times, 20250105 for charge times). No real source exists for the invented catalogue.

**Coverage** (`node apps/tidepool/dev/coverage-report.cjs`):
- 1,556 dated records: 1,549 counted, 7 excluded (albums released 2022-2024, before the window).
- 474 distinct dates in 24 of 24 months, 465 on or before the dataset clock; the sources include 8 in-window album releases.
- Longest gap 9 days (2026-11-25 to 2026-12-03).
- Family records fall on 393 dates; their longest gap before the clock is 11 days (2025-02-07 to 2025-02-17).
- Only the catalogue is dated after the dataset clock (see Not claimed).
- 0 identical episode texts; 0 pairs at word 5-gram Jaccard ≥ 0.8.

| Command | Node 22.23.2 | Node 18.20.8 |
| --- | --- | --- |
| `npm test` (apps/tidepool) | 43 tests, 43 pass | 43 tests, 43 pass |
| `node runtime/cli.cjs verify --app apps/tidepool` | passed, 50 checks | passed, 50 checks |
| `npm run walkthrough` (apps/tidepool) | passed, 158 checks (same checks and reference replies as the v1.0.0 evidence) | passed, 158 checks (same) |
| `node apps/tidepool/examples/dataset-demo.cjs` | 97 checks; one `env.load_seed` of 666,020 bytes, with `data/evaluation/dataset.json` as the bundle's `dataset` | 97 checks |
| `dev/build-fixtures.cjs`, `dev/build-contracts.cjs`, `dev/build-dataset.cjs` in a copy | byte-identical output | byte-identical output |

The reports of that revision carry package sha256 `daf1467c53abb3065ce0b607da0e6be951fe84fd90d4830ea57ab2cd34d123e9` (`f01de08`); the Node 22 reports regenerated on 2026-12-06 carry `3a12b6e4…` ([below](#gui-revision-of-2026-12-06-the-gui-standard-348)).

New tests in `tests/business.test.cjs`:
- *a seed loaded before its latest record shows only what existed at the clock* (Leila's task data on Oct. 1, 2026, then advanced to Nov. 24 with no data change; and on Feb. 1, 2026, before an album's release);
- *at a mid-2026 clock a device that played recently reads as checked in then and keeps its downloads*;
- *a write before a seeded later record with the same key replaces it; other later records stay*;
- *a write that the later family records cannot coexist with drops them and keeps later episodes*;
- *before the account exists every tool returns not_found and family events are refused; catalog events apply*;
- *events count only visible records: playlist positions, newest-n auto-downloads and seeded later IDs*;
- *the evaluation dataset matches its dataset.json and keeps every fixture record except the five its 2025 story extends* (three before the second follow-up review);
- *at the dataset clock the fixture facts read the same for Priya and Sam*;
- *the evaluation dataset loads at any clock in its window and shows nothing dated later* (2025-03-15, 2025-12-31, the dataset clock, 2026-12-31);
- B31 *a write at an early clock that drops later family records reports each one in its receipt and activity row*;
- B32 *every kind of early-clock collision reports the later record it replaced, and a plain write reports nothing*;
- B33 *an event at an early clock that replaces a later record keeps it in the event's activity row*;
- B34 *a member removed at an early clock stays removed: their later records are dropped with the later family history and reported*;
- B35 *a seed's removed member has nothing dated after the removal, no download left and no collaborator place*;
- B36 *after a removal at the clock, writes and every event type naming the member apply or are refused, and the data stays valid*;
- B37 *every seed's history agrees with itself: devices, follows, automatic downloads and notices*;
- B38 *nothing dated at or before a clock appears only at a later one: month by month, every member sees all their records by then*;
- B39 *the family's history varies: start times, buffering, gaps between days, and when things were saved, followed and downloaded*;
- B40 *an ended follow reads as a follow between its start and end; changes to it at an earlier clock report the end they replace*;
- B41 *nothing plays or downloads on a device before it was registered (seed rule and listening.record)*;
- B42 *the evaluation dataset passes the realism checks: written titles and notes, release and charge times, playlists, one session at a time* (re-review of 2026-11-30);
- B43 *each realism rule fires on a copy that breaks it*.

B37 also checks, since the re-review of 2026-11-30, that nothing plays, downloads, notifies or waits in Up Next before its episode is out, and that no account plays two things at once.

**Added scope against the approval baseline:** the dataset and its three scripts; `later_history_removed` in every write receipt (counts) and as an optional activity-row field (the stored records), from the 2026-11-28 revision; the clock cutoff in `src/visible.cjs`, including the rule that stores the family as it reads at the clock when a write conflicts with later family records; the rule that a removed member has no records after the removal, from the follow-up review; from the second follow-up review, the history drawn from seeded routines (seven devices and 550 sessions, against the plan's six devices and about 200 sessions), `past_follows`, the registration and follow-window seed rules, check-ins read from downloads too, and Priya's Field Notes auto-download turned off; the business web page ([Web page](#web-page-added-2026-11-30)); from the re-review of 2026-11-30, the written catalog text, the release schedules and `tests/realism.cjs` ([Re-review](#re-review-of-2026-11-30)); and a larger package: 2,688,733 bytes of tracked files under `apps/tidepool/` (2,570,259 at `c453861`), up from 1,118,899 at approval. The approval review asked to cover seed history from 2026-01-01 where possible; the dataset now covers 2025 as well.

### Review of 2026-11-28

The implementation review of `da7f538` asked for two must-fixes. Packages `cf8982b` and `7fc8f06` and commit `c793863` answered them; the approved proposal file is unchanged.

- **Must fix 1: the cutoff fallback removed later records without reporting them.** `commit()` in `src/visible.cjs` now compares the stored data with the data it stores, after the merge-or-fallback decision. Every stored record that the clock view hid or showed in an earlier state, and that is no longer stored as it was, is reported. That covers the fallback and the two same-key paths: a later record replaced by the change, and a later active download or open invitation with the same key. The change's activity row holds those records as stored, by family, in `later_history_removed`; the write's receipt counts them per family; both are `null` otherwise. The receipt holds counts rather than IDs because it goes to the Agent, and the dropped records include other members' sessions and payments dated after the clock.
  - B31 is the review's repro: the full dataset at 2026-04-01 and albums added to Priya's phone. The ninth (`alb-copperleaf-1`) returns `later_history_removed: {devices: 6, sessions: 143, progress: 87, plays: 28, follows: 3, upnext: 2, downloads: 33, library: 8, playlists: 4, notifications: 14, billing.payments: 8}`, and its activity row holds those 336 records. Sessions go from 321 to 178, and Priya's history at the dataset clock is 157, which is 242 less the 85 reported sessions dated by then. The eight earlier downloads report `null`.
  - B32 covers the same-key paths (progress, a follow and Up Next replaced at the clock) and a plain write that reports `null`.
  - B33 covers an event: a `listening.record` at 2026-04-01 that finishes an episode whose progress the seed records on Apr. 2 keeps that progress row in the event's activity row.
  - All three check the report against an independent before/after diff, in which a record counts as later when it records a time after the clock.
  - The dataset demo's stage "Early write" runs the repro through Core with the task policy: a `committed` receipt with the counts above, the activity row in `env.snapshot` holding exactly those records as the seed stored them, and an identical retry returning the stored receipt marked duplicate.
  - The README describes the report and tells Task authors to start at or after the dataset clock, or stage later records as scenario events, when the Agent writes.
- **Must fix 2: PR description.** Updated to the validation stage, with the progress boxes checked and a link to this report at the submitted commit.
- **Should fix 3.** The README's dataset section states that there is no family history before 2026 and that a Task needing 2025 family records must supply them. (Superseded by the second follow-up review: the dataset now has Priya's 2025 follows, downloads, saves, a playlist and notices.)
- **Should fix 4 and 5.** The reports stay under `docs/validation/` unless maintainers prefer PR attachments. The templated episode notes are left for the human realism review.

### Follow-up review of 2026-11-28

The follow-up review of `c793863` found both items above fixed and asked for one must-fix and one should-fix. Packages `c45b614` and `e06565d` answer them; the approved proposal file, the evaluation seed (sha256 `88a0c16c…22e8`) and every fixture are unchanged.

- **Must fix 1: a member removed at an early clock came back through their later seeded records.** With the dataset loaded at 2026-04-01, `members.remove` for Sam committed with `later_history_removed: null`, and at the dataset clock `family.get` showed Sam's three later downloads and `playlists.list` showed `pl-family-car` (created 2026-04-04) with Sam as a collaborator. The review offered two fixes; this takes the first, dropping and reporting the records.
  - `validateSeed` (`src/model.cjs`) now rejects, with `invalid_seed`, a removed member who has a record dated after `removed_at`, a download still on a device at the removal, or a collaborator place on another member's playlist. The dated records are devices, sessions, progress, play counts, follows, Up Next, downloads, library saves, notices, the member's own playlists and tracks they added.
  - Writes and events cannot produce such a member: tools act only as the active caller, and events refuse an inactive member, notify and auto-download only for active followers, and let only an active owner or collaborator edit a playlist. A device check-in is not the member's record and is not checked. B36 removes Sam at the fixture clock and then applies each event type naming Sam or Sam's device; each applies or is refused, and the data stays valid.
  - A `members.remove` at a clock earlier than the member's seeded later records therefore takes the existing fallback: the family is stored as it reads at the clock, plus the change, and the later family records are dropped and reported. As for the other conflicts the fallback covers, this drops the whole later family history, not only the removed member's records.
  - B34 is the review's repro, at 2026-04-01 and at 2026-09-01. Each is checked against an independent before/after diff and against what Sam still has after the removal (nothing). At 2026-04-01 the receipt reports the same 336 records as B31 (`sessions: 143, downloads: 33, playlists: 4, ...`), and `pl-family-car` is among them. At 2026-09-01 the playlist exists: the removal ends that collaboration (`collaborations_ended: 1`), the playlist keeps Noor and Kai, and the receipt reports `{devices: 6, sessions: 44, progress: 27, plays: 15, upnext: 2, downloads: 20, library: 1, playlists: 2, notifications: 14, billing.payments: 3}`. After advancing to the dataset clock, `family.get` shows Sam removed with no downloads and `playlists.list` gives Sam no collaborator place. At the dataset clock the same removal reports `null`.
  - B35 checks the seed rule for each record family one second after the removal (`invalid_seed`); a record dated exactly at the removal is valid. A download whose auto-delete time had passed at the removal counts as gone.
  - The dataset demo's new last stage runs the repro through Core with the task policy: a `committed` receipt whose counts match the activity row in `env.snapshot`, then `env.advance_time` to the dataset clock, `family.get` and `playlists.list`.
  - Without the fix, B34 and B35 fail.
- **Should fix 2: tool descriptions.** The 17 write tools' descriptions no longer mention the loaded data or the clock; the README explains `later_history_removed`. Four descriptions that said "current virtual time" or "one simulated minute" (`family.get`, `downloads.list`, `plan.preview_change`, `downloads.add`) now say "now" and "one minute". Against `c793863`, `tools.json` changes only those 20 descriptions; no schema, error code or event changed.
- The README's file table now calls the diagnostics adapter "IDs and counts only", as the previous revision made it.

### Second follow-up review of 2026-11-28

The second follow-up review of `a9da6ce` found the previous must-fix and should-fix resolved, then checked the dataset in full and asked for two must-fixes and six smaller items. Package `2aee638` answers them; the approved proposal file is unchanged. The fixture, the second family's seed and the evaluation dataset are regenerated, so figures quoted in the two sections above were measured on the earlier data: on this data B31's ninth album (still `alb-copperleaf-1`) counts 429 sessions, 84 downloads, 4 playlists and 8 payments among 893 records, B34 at 2026-04-01 reports the same 893, and removing Kai at 2026-01-10 drops 1,109 (the review measured 336 and 450).

- **Must fix 1: the 2026 family history was formula-generated.** `dev/build-fixtures.cjs` now draws it from seeded random streams around each member's routines, and places by hand only the facts the requests use (112 stopped at 31:10 on Nov. 22, Sam 600 s into 113, the 15 played downloads, 297.6 MB free, the Oct. 31 check-in).
  - Priya: a train ride on most weekdays (Harbor Hours a day or more after release, usually over two rides), Kettle Theory by voice while cooking, Overtime Almanac at lunch, Static & Signal and the Lantern Ledger at home, Field Notes on weekend walks, kitchen music on some weekends. Sam: Overtime Almanac on early runs, Harbor Hours on weekend walks from March, Field Notes late at night from August, music in the car. Noor: music after school and at night, Loud Library within a few days. Kai: his own tablet from June 6, Bedtime Bramble most nights (sometimes an old favourite, sometimes asleep before the end), clean music at weekends.
  - 545 sessions (Priya 237, Sam 159, Noor 84, Kai 65; 198 before) on 391 distinct start minutes; no member starts more than 4 sessions at the same minute of the day, and 3 start on a whole minute. Wall time less audio time takes 39 values, the most common in 34 sessions (it was 40 s in 308 of 321). Saves, follows and manual downloads each have their own time of day; 15 of the 34 saves come within five minutes of the member playing the track.
  - Downloads, auto-deletes, released downloads and notices are derived from the history, follows and publishes as `episode.publish` writes them (`dev/download-history.cjs`); a device's last check-in follows its last session or download. The second family's seed is drawn the same way.
  - B39 checks the spread for every member in the fixture and the dataset: start times, buffering, gaps between listening days (at least six values each), and save, follow and download times.
- **Must fix 2: the dataset contradicted itself away from its clock.**
  - Sessions before their device's registration: `validateSeed` refuses a session or download before `registered_at`, and `listening.record` refuses a session that starts before it (B41). B38 checks every member at every month end from January 2025 to the clock: history, downloads, saves and notices list exactly the records dated by then.
  - Auto-downloads from shows Priya never followed: an ended follow is now a record, `past_follows` (optional). She followed Overtime Almanac and Static & Signal with auto-download on March 19 and unfollowed them on June 30 and July 18, after the last episodes she played. Tools and events read an ended follow as a follow between its start and end, and `follows.remove` stores one. `validateSeed` refuses overlapping follows of a show, and an automatic download or new-episode notice outside the member's follows of that show (B40).
  - Her phone streamed after its last check-in: nothing plays or downloads on it after Oct. 31, 20:00; from November she listens on her earbuds and the kitchen speaker. The same check over every device also found Sam's Harbor Hours 88 download (`dl-122`) completing after his phone's last check-in.
  - Notices only for November: a notice now exists for every episode published while its member followed the show (171 in the fixture, 248 in the dataset, which has notices in every month from January 2025), saying "Downloading to …" exactly when an automatic download was made. Collaborator additions to "Family car songs" notify Priya.
  - Priya's Field Notes follow had auto-download on, yet her phone got none of 96–114. Her phone has been offline since Oct. 31, so that follow's auto-download is now off; `fieldnotes-115-publish` notifies her without downloading, and still downloads for Sam (B13).
  - `tests/history-checks.cjs` (B37) checks all three seeds. On the seeds of `a9da6ce` it reports `ls-1003`, `ls-1005`, `ls-1006`, `ls-1120`, `ls-1121` and Leila's `ls-5001` before registration, `ls-1031` and the two late downloads after a check-in, `dl-101`–`dl-115` and Leila's Harbor Hours downloads outside a follow, and the missing notices and downloads; on this package, nothing.
- **Should fix:**
  - **2025.** The dataset adds Priya's 2025 follows, Field Notes downloads, saves, a playlist and notices (see Dataset above). Two fixture follows change their start date for this, so five fixture records change instead of three.
  - **After Nov. 24.** Not done; see Not claimed.
  - **`dataset.json`.** The fixture source says `method: scripted`, `tool: dev/build-fixtures.cjs`, with its stream seeds. `review.status` stays `pending`: it records a maintainer's review of the data.
  - **`later_history_removed`.** Each write's output schema describes it in product terms; only `tools.json` descriptions changed.
  - **Whole-family drop.** The README says in bold, under the clock cutoff, that the fallback drops the whole family's later history, with the Kai example above.
  - **`members.invite`.** Its description no longer mentions the run binding.
- **Closed.** The earlier open item about notices left after an early `follows.remove` is closed: such an unfollow now takes the fallback, because the later automatic downloads and notices of the show fall outside a follow, and the drop is reported (B40). A new follow at an early clock replaces the member's later ended follows of that show alone (B40).

## Web page (added 2026-11-30)

The plan was approved as MCP only, and no review of this App had asked for a GUI when the page was added (the #216 review that followed asks that it follow the GUI standard; see the section for 2026-12-06). The page was added because a Track reviewer recorded on #217 that "A GUI or website is required of every Environment in this track" ([approval note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)). This GUI scope is offered for the maintainer to record: Spotify, Apple Podcasts and Pocket Casts as the reference products, the ones the approved proposal names, and the approved workflows and example requests as the core workflows. `c453861` implements it:

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. It follows each reference where a listener would look:
  - the library, collaborative playlists, search and the family plan as on Spotify: a left sidebar with Your Library, playlist pages with a header block and a track table (#, title with the explicit badge, album, added by, date added, duration), the explicit filter as each member sees it, and Premium Family's members, filters, invitations and plan changes (preview, confirm, revoke);
  - podcasts as on Apple Podcasts and Pocket Casts: show pages with Follow and per-show download settings, episodes with a length or progress pill, the episode page, Up Next, downloads with storage, the 30-day check and a clean-up of played episodes, and history with Continue listening.

  Tidepool keeps its own name, mark and colours. Since the re-review of 2026-11-30 every time reads in the family's time zone (before, each record's own offset), covers were drawn on canvases (replaced by photographs on 2026-12-06, [below](#gui-revision-of-2026-12-06-the-gui-standard-348)), invitations go by name, and Up Next, search, the show page, the podcasts library, notifications and the plan pages follow signed-in captures ([Re-review](#re-review-of-2026-11-30)).
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once, also in the middle of a multi-write control (clean-up, download all). Removals, unfollow, clear and clean-up ask to confirm. Every Tidepool and Core error code has plain wording. Under the read-only `scenario` policy the write controls are hidden and the Host refuses write tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`, for any family member's account (`--account priya|sam|noor|kai`; each member's account is a separate run).
- **Evidence.** [`tidepool/evidence/README.md`](tidepool/evidence/README.md) follows `docs/submission-evidence.md` §1: the implementation identifiers, an evidence index, and an ordered sequence of action, expected and observed result with a screenshot for each step of the example requests, the five workflows and the stale, lost-response, not-found, empty, read-only and phone-size cases. Seventeen reference screenshots sit beside the matching Tidepool screens: twelve product screens captured signed in on 2026-12-01 (Spotify search, account overview, plans and What's New; Pocket Casts search, a followed show, Up Next, New Releases and the library, with empty states), three public product pages captured signed out by script on 2026-11-30 (a Spotify playlist, an Apple Podcasts show and episode), and two help pages kept only as the source of a rule (Spotify's explicit filter, Pocket Casts' automatic downloads), with each file's URL, capture time and conditions in [`reference-provenance.txt`](tidepool/evidence/reference-provenance.txt).
- **Outcomes by layer** (at `f01de08`). GUI: 139 browser checks over 88 steps, on both Node versions. MCP: the verifier's 50 checks, the walkthrough's 158 and the dataset demo's 97. Business: 43 tests. Data realism: 0 problems.

In package `c453861` no tool, schema, business rule or data changed; `gui/`, `contribution/gui.json`, `examples/web.cjs`, `tests/browser.cjs`, the README, the manifest's `ui` and limitations, and the package scripts are the whole package change.

## Re-review of 2026-11-30

The assigned Track reviewer re-reviewed `cdf5955` (package `c453861`) on 2026-11-30: changes requested, with three must-fix items, four should-fix items, six differences from the reference products and seven data patterns. Package `f01de08` answers them; tool schemas and business rules are unchanged. The figures come from `node apps/tidepool/tests/realism.cjs` on each head's `data/evaluation/seed.json` (53 problems at `cdf5955`, 0 at `f01de08`), the browser report and the coverage report.

| Review point | What changed | Before (`cdf5955`) | After (`f01de08`) |
| --- | --- | --- | --- |
| Must fix 1: reference screenshots of the original product screens, side by side | Signed-in captures of the screens the reviewer named, paired with Tidepool's screens in the [evidence index](tidepool/evidence/README.md#reference-product). The help pages for Premium Family and Up Next were dropped; those for Spotify's explicit filter and Pocket Casts' automatic downloads are kept only as the source of a rule, because no product screen for them can be captured (below). | 7 references, 4 of them help pages | 17: 12 signed-in product screens (2026-12-01), 3 public product pages, 2 help pages kept as rule sources |
| Must fix 2: generator patterns in the catalog | Track titles and episode titles and notes written one by one (`dev/catalog-text.cjs`) | Titles: 108 of two words from 12 × 10 word lists. Notes: 347 of 347 with "This episode:" and the show summary, 8 openings | Titles: 1 to 8 words, no word in more than 3 titles but articles and prepositions. Notes: 0 and 0, 324 openings (at most 2 notes each) |
| Must fix 3: `contribution/gui.json` status and audience | `status: implemented`, `surface_id: tidepool-web`, `entrypoint {kind: local_web, location: "#example"}`, as the repository's own example GUI declares. The audience stays `["reviewer"]`: `runtime/core/contribution.cjs:50` rejects any other value ("Reference GUI is reviewer-only", reproduced with `app:verify` and `["agent", "reviewer"]`), so the top level cannot repeat the `pale.web` extension's agent and user. The maintainer is asked to record the GUI as added scope. | `declared`, `tidepool-reviewer`, `["reviewer"]` | `implemented`, `tidepool-web`, `["reviewer"]` |
| Should fix 1: invitation by name, not "Person ID" | The invite form lists people by name from `members.list`: everyone invited before (it keeps every invitation with the invitee's name) and former members. The fixture now records Priya's declined invitation to her sister Ana in January 2026. | A "Person ID" field, placeholder `person-…` | A list of names; the browser test finds no record ID on any page |
| Should fix 2: release and charge times; the 60-second download | Per-show release schedules (`dev/release-schedule.cjs`) and charge times drawn per month. The one-minute download is the approved proposal's W3 rule ("a virtual completion time one simulated minute after acceptance", line 32), so it stays. | 347 of 347 releases at 05:00:00; 23 of 24 charges at 02:10:00 | 0 releases on the hour; 24 distinct charge times on the billing day |
| Should fix 3: Priya on two devices at once | The kitchen speaker plays under Priya's account, so neither session could move to another member; overlapping sessions are no longer drawn, and B37 and the realism check refuse them. | 2 (`ls-1204`/`ls-1205`, `ls-1323`/`ls-1324`) | 0 |
| Should fix 4: no family records in 2026-12; only one member in 2025 | Unchanged, for the reasons in Not claimed. The maintainer is asked to confirm both. The longest stretch before the clock without a family record is now 11 days (2025-02-07 to 2025-02-17). | 0 family records in 2026-12; 9-day longest gap | 0; 11-day longest gap |
| GUI point 1: product screens, not help pages | As Must fix 1 | 3 product screens | 15 product screens |
| GUI point 2: page types without a reference | Up Next, search, notifications, the family plan and the podcasts library now have signed-in references, and Tidepool's screens follow them (below). History has no capture; downloads cannot have one. | 6 page types without a reference | Up Next, search, notifications (Spotify What's New, Pocket Casts New Releases), plan and family (Spotify account overview and plans), library: referenced |
| GUI point 3: first screen only, no phone width, no empty, rejection or confirmation states | Empty states are now captured (Up Next, the podcasts library, What's New). The captures are still viewport-sized, and there is no phone-width reference or captured rejection or confirmation state. | No state captures | 3 empty-state captures |
| GUI point 4: inviting requires an internal ID | As Should fix 1 | "Person ID" | By name |
| GUI point 5: no player bar, no cover art | Covers were drawn on a canvas from each record's ID (album, show, playlist, artist and saved-tracks art with the title in a system font; no image files, SVG or data URLs). Replaced on 2026-12-06 by Commons photographs ([below](#gui-revision-of-2026-12-06-the-gui-standard-348)). There is still no player bar, because Tidepool plays no audio; the reviewer accepted this as an intended difference. | CSS colour blocks with initials | Drawn covers (now photographs; the browser test checks them) |
| GUI point 6: episode summaries show the template | As Must fix 2 | "show summary + This episode: title" | Each episode's own notes |
| Data point 1: track titles | As Must fix 2 | 12 first words, 10 last words | 101 distinct first words |
| Data point 2: episode descriptions and guests | Written per episode; the guest pool grows and recurring guests appear in different roles | 44 guests; one guest-and-role pair 13 times; one sentence frame in every note of each show | 105 guests; no pair more than twice; no frame in more than 15% of a show's notes |
| Data point 3: release times | Each show's day and usual hour with varying minutes and seconds, skipped weeks, early and late releases and odd-hour uploads; the anchored episodes keep their days | Gaps strictly 7, 14, 28 or 30 days (Field Notes {7: 98}) | Field Notes {6: 5, 7: 82, 8: 5, 14: 3}; Harbor Hours {13: 5, 14: 39, 15: 3, 28: 1, 29: 1} |
| Data point 4: charge times | On the billing day at a time drawn per month; amounts are the plan fees | 2 distinct times in 24 | 24 in 24 |
| Data point 5: download duration | Kept: the approved W3 rule (proposal line 32); the README says so | 60 s | 60 s |
| Data point 6: file size linear in duration | Kept: constant-bitrate files, 16,000 bytes a second for episodes (128 kbps) and 20,000 for tracks (160 kbps). The proposal does not set them, and the storage facts of example request 3 rest on them (297.6 MB free on Priya's phone, 635.1 MB of played episodes, a 254.2 MB queue); the README says so. | Fixed bitrates | Fixed bitrates |
| Data point 7: playlists added in one sitting | Additions spread over days and weeks, each at an hour its author listens | 4 of 6 playlists filled on one day | 0 of 6; 2 to 4 days each |

**The page in the family's time zone, with no record IDs.** Every time is shown in the family's home time zone with PST or PDT, whatever the record's offset or the browser's zone (the browser test runs in `Asia/Kolkata` and sends one kitchen-speaker session with its times in UTC; History shows it as "7:43 PM – 8:25 PM PST"). No read names a zone, so the page takes it from the offset of `family.get`'s billing period. Raw times in notice and refusal texts are rewritten. On all 88 steps the browser test scans the page text, inputs, list options, placeholders, labels and tooltips: 0 record IDs, 0 UTC or raw ISO times, 0 times without the zone.

**Screens matched to the references** (pairs in the [evidence index](tidepool/evidence/README.md#reference-product)):
- Up Next follows Pocket Casts: "N episodes · total time remaining · Clear all" above rows with the show's art, title over show, date and length, a ⋯ menu, Download in Play's place and a drag handle (drag, or arrow keys), and its empty card.
- Search follows Spotify: filter chips in Spotify's order, a top result, results grouped by type, and shows then episodes under Podcasts & Shows.
- The show page carries Pocket Casts' queued marker on each queued episode.
- The podcasts library is a cover grid with an empty state, as in Pocket Casts.
- Notifications put Spotify's What's New filter chips over a Pocket Casts-style New releases list.
- The family plan opens with Spotify's "Your plan" panel beside Change plan, and Change plan shows plan cards like Spotify's.

**Not capturable.** Spotify's Family management page (members, invitations and each member's explicit filter) needs a Family plan, and the capturing account is on Spotify Free. No downloads page exists in Spotify's or Pocket Casts' web player. Those workflows keep the two help pages as the source of their rules.

**Asked of the maintainer.** Record the business web page as added scope (the plan said "MCP only" and GUI out of scope), and confirm the two Family-history gaps the reviewer noted: no family records in 2026-12, and only Priya's in 2025.

## GUI revision of 2026-12-06 (the GUI standard, #348)

The #216 review that followed asked for the GUI to follow `docs/gui-standard.md`: look and read like the original platform, with pictures wherever the original has them, and every control working. Package `42c178f` (git tree `49d4788526abd29cb6b1c5bee84b828bb999b3b1`, package SHA-256 `58cc87131a917173b723232f34a1a3507b7138c1a674fa5bca5f3f565ed1e571`) changes the following and nothing else (the picture revision was first packaged at `c75cdd3`, with SHA-256 `3a12b6e4…`; `44311c4` is the delta revision below); no tool, schema, business rule or record changed. An earlier package commit of this revision, `f2891d0`, held the first version of the same change; a second look at the pictures replaced five of them and added the thumbnails in track tables and History.

- **Pictures.** The drawn covers are replaced by 33 real photographs from Wikimedia Commons (`apps/tidepool/gui/public/img/`): one for each of the 15 albums, 10 artists and 8 shows (25 CC BY-SA, 2 CC BY, 3 CC0, 3 public domain). Tidepool's catalog is invented, so each picture shows a kind of subject that a title or name suggests (a harbour at dusk, a piano's strings, a kettle), never the item; an artist's picture is an instrument, an animal or a place, never a person. A song shows its album's picture, an episode its show's, and a playlist a mosaic of its tracks' album pictures; members stay as initials. `credits.json` and the new Picture credits page (`#/credits`, in the sidebar) give each file's Commons page, author and licence; each picture has a reviewed description that is its alt text (`dev/pictures/descriptions.json`); `LICENSE` and `contribution/assets.catalog.json` carry the carve-out and the entry; `capabilities.resources` stays `false`. The raw downloads stay outside the repository.
- **Screening.** An OpenCV face detector and a look at every picture on contact sheets with 400 px tiles rejected 40 Commons files (`dev/pictures/rejected.json`, each with its reason): people, readable maker, pub, bus and route names, scans and maps, a satellite image and off-topic subjects. The detector still flags one kept picture (a stopwatch dial), which is not a face on inspection. The five pictures with legible lettering, a person or a dated Commons title that the first pass kept were replaced after a second look at each at 480 px. Screening by eye can still miss small figures and lettering: a few specks on the sandy shore of the Harbor Hours picture are people too far off to identify. No Commons picture or file is used twice (`dev/check-pictures.cjs`).
- **Pages.** The pages keep their layout, which already follows Spotify (library, playlists, search, family plan) and Apple Podcasts and Pocket Casts (follows, progress, Up Next, downloads, cleanup). Added: Continue listening cards on Home carry their show's picture, track tables show each song's album thumbnail as Spotify's playlist page does, History rows show the show's or album's picture as Pocket Casts' history does, artist pictures are round as on Spotify, and Picture credits is in the sidebar. The `gui-layout-compare` evidence is described in [Layout comparison](#layout-comparison-2026-12-06-gui-standard-part-3) below.
- **Host.** The page needs the Host to serve an App's own files (`gui/public/`). The four Host commits that do this, `97fd653`, `a7d11f2`, `8016202` and `3254bd8` (`runtime/web/server.cjs` and `host.test.cjs`), are cherry-picked from the sibling Apps' branches, where they are already used; `runtime/web/` is identical to theirs, and `contribution/gui.json` gains `root` and `public`.
- **Part 4, every control works.** `tests/browser.cjs` now visits 23 pages by direct link, reloads each, and goes Back and Forward between them, with the same page text each time and every picture loaded, and opens Picture credits from the sidebar; it still scans the console. Its hosts use ports 8870 and up.

**Rerun at `c75cdd3`, Node 22.23.5:** the 43 business tests and the example (`cd apps/tidepool && npm test && npm run example`), `dev/check-pictures.cjs`, the public App verifier (50 checks), the walkthrough (158), the dataset demo (97), the repository suite (22/22 stages), the CI job reproduction and the browser test (189 checks over 90 steps in 18 sequences, Chromium 159.0.8154.6, Playwright 1.65.2). Their reports replace the Node 22 files in `tidepool/`. The CI job reproduction (`node runtime/ci/verify-submissions.cjs . .artifacts/submissions a4bce023…`) selected the whole suite (`full: true`, eight Apps) instead of `tidepool` only, because `runtime/` changed with the Host commits; all eight passed, and its output is not stored.

**Not rerun:** Node 18 (not installed here; its reports stay at `f01de08`), the independent base validator, the merge with current `main`, and the generator byte-identity runs of `build-fixtures` and `build-dataset` (their inputs did not change; `build-contracts` was run in a copy and left `app.json`, `gui.json`, `assets.catalog.json` and `tools.json` as committed). `index.json` lists the same. The dataset demo's load request grew from 666,020 to 667,453 bytes because the asset catalog now declares the pictures; every check is unchanged. Human review stays pending.

**Delta revision of 2026-12-06 (after a delta audit).** The audit found a readable vertical caption ("U.S. Department of the Interior, National Park Service, Edison National Historic Site") down the edge of the Halcyon artist picture. `r/art-halcyon.jpg` is replaced by a clean photograph of overhead railway wires (Commons "Overhead wires, East Coast Main Line", CC BY-SA 2.0; the old CC0 file and the first replacement, a street scene with workers and lettering, are in `dev/pictures/rejected.json` with six more rejected candidates). The licence counts above are the new ones. All 33 pictures were looked at again at 480 px; no other readable lettering was found beyond unreadable marks (a latch on the grey cabinet, a stove plate, book spines) and a stopwatch dial. The face detector flags only that dial. On the Picture credits page, a picture whose Commons licence has no licence page (three public-domain files: `a/alb-kestrel-1.jpg`, `r/art-gutterglow.jpg`, `r/art-juno.jpg`) now states its licence and says that the Commons file page linked on the row gives it; every row ends "Source: Wikimedia Commons". A playlist cover with 2 or 3 distinct albums now shows a mosaic of those distinct pictures (two halves, or a pair above a wide tile) instead of a single album picture; a playlist with one album still shows that one picture, and no picture is repeated within a cover. Only `dev/check-pictures.cjs` was rerun for this delta, plus a look at the pages that show the changed picture and text. The browser suite, the package hash and the reports were refreshed after the layout evidence was added: see the final rerun below.

### Layout comparison (2026-12-06, GUI standard part 3)

`apps/tidepool/evidence/layout/` ([README](../../apps/tidepool/evidence/layout/README.md), [report](../../apps/tidepool/evidence/layout/report/index.html)) holds the `gui-layout-compare` run, whose method is the GUI standard's part 3 (`docs/gui-standard.md` of PR #348; that file is not on this branch, so it is cited by its PR): 13 pairs of a Tidepool page and the original page that the contributor saved as MHTML from live Spotify, Apple Podcasts and Pocket Casts sessions on 2026-12-06 (the saved pages stay outside the repository), measured at 1360 x 900 on the evaluation dataset at its default clock, in Priya's account. A 14th pair, `plans`, is N/A (below).
- **Result: below the pass mark, incomplete.** 12 pairs are scored, average **0.47** against 0.50; `podcasts` is unscored (the skill reads a card grid only for blocks 150 to 520 px wide, and the saved Pocket Casts page shows its four followed shows as 116 px tiles; no list or column is on the page). Five pairs reach 0.50 or more (album 0.64, artist 0.63, track 0.58, new-releases 0.53, playlist 0.53); the others are 0.49 (upnext), 0.47 (home, search-all), 0.39 (show), 0.37 (search-shows), 0.29 (episode) and 0.28 (plan). The README gives each pair's reason, chiefly that the skill reads Tidepool's sidebar and main area as two columns where it reads none on the original, which costs every pair about a fifth of its similarity.
- **New captures.** `playlist` was re-paired with `playlist-new.mhtml` (Spotify's "Today's Top Hits", a populated public playlist; the old capture was the account's own empty playlist, so the pair now compares two populated pages: 0.25 to 0.53) and `podcasts` with `podcasts-new.mhtml` (Pocket Casts, four followed shows). Only those two pairs were measured again; the other pairs keep their measured facts.
- **plans: N/A, not scorable.** The saved Spotify Premium page (`plans-a.mhtml` and `plans-b.mhtml`, two saves of one page) is about 15,300 px tall; its plan cards sit about 13,000 px down, outside the first 2,400 px the skill measures, and the top of the page is a marketing hero. The earlier 0.14 is withdrawn, and so is the earlier note that the page was a different Spotify page (the hero's headline cycles through "music", "artists", "fans" and other words). Average and count were recomputed without it.
- **App changes made for it:** a Popular list of up to five songs on the artist page (0.28 to 0.63). The search pair for Podcasts & Shows uses the query "a", which matches four of Tidepool's shows; the capture list allows any search that gives the state, and "harbor" matches one (0.10 to 0.37). No page was changed for the new captures or for the pairs still below 0.50: their causes are the shared two-column frame or the original's own structure, and none shows a missing element that a real improvement would add.
- **Privacy:** the stored reference pictures blur third-party artwork and cover with opaque boxes the account's personal areas (the Your Library sidebar and its entries, the account buttons, the Home shelves made for the account, follow and save state, the plan and billing groups of the account overview, Pocket Casts' followed shows, queue, new episodes and player bar). All 13 stored reference pictures were viewed at full size after the final regeneration, one by one, and the whole branch diff (JSON facts included) was searched for the account holder's name, e-mail addresses and local home paths; none remain. The earlier README claim that every picture had been looked at at full size referred to the earlier regeneration; the README now says which pass the check followed.
- **Not done:** no phone references were saved, so no phone pairs; the Tidepool pages on the N/A list in the layout README have no original page and are not measured.

### Final rerun at `42c178f` (2026-12-06, Node 22.23.5)

**History was rewritten.** After the layout reference pictures of the earlier pass were found to leave the account's own areas in view (the pictures blurred artwork and the account holder's name, but showed the Your Library sidebar, the Pocket Casts queue and player bar and the account overview's plan card), the references were redone (below) and the commits above `origin/environment/tidepool-audio` were squashed into two, with the same file tree as before the squash, so that the earlier reference pictures are no longer in what would be pushed. They are reachable only from a local backup tag (`backup/tidepool-before-privacy-squash`, never pushed). The squash changed every commit hash after `9a79181`; `d2204ff` and the other hashes in the earlier paragraphs of this report name the earlier commits and are no longer in the history (their package contents are in `42c178f`'s tree). The four Host commits named in this report (`97fd653`, `a7d11f2`, `8016202`, `3254bd8`) are likewise folded into `42c178f`; their hashes name the sibling Apps' originals, from which they were cherry-picked.

On the clean commit `42c178f` (the package commit; git tree of `apps/tidepool` `49d4788526abd29cb6b1c5bee84b828bb999b3b1`, package SHA-256 `58cc87131a917173b723232f34a1a3507b7138c1a674fa5bca5f3f565ed1e571`), once each, on the final tree: the 43 business tests and the example (`cd apps/tidepool && npm test && npm run example`), `dev/check-pictures.cjs` (33 photographs), `tests/realism.cjs` (0 problems), the public App verifier (`npm run app:verify`, 50 checks), the walkthrough (158), the dataset demo (97), the repository suite (`npm test`, 22/22 stages) and the browser test (`tests/browser.cjs`: 189 checks over 90 steps in 18 sequences, Chromium 159.0.8154.6, Playwright 1.65.2). An earlier run of the browser test, on the same code without the favicon record below, also passed 189 checks; it was a trial, and its reports were not kept. The reports in `tidepool/` and the screenshots in `tidepool/evidence/` are those of this run. The only package changes since `d2204ff` are the layout evidence (`apps/tidepool/evidence/layout/`: the references redone, the pair `plans` removed, `playlist` and `podcasts` re-measured) and the browser test (it records the favicon 404 as an expected request); no page code changed, so the layout measurement of the pairs that kept their captures is that of the same page code.

- **Favicon.** The App ships no favicon, so a browser's request for `/favicon.ico` is answered 404. Playwright's page events do not see that request, so `tests/browser.cjs` probes it once and records it under `expected_requests` in `tidepool/evidence/report.json` (path only). The three expected console errors (two `ERR_CONNECTION_RESET`, one 403 of a refused write) stay as before.
- **Local paths.** `runtime/tests/run.cjs` now records each stage's command with paths relative to the repository root, so `reference-suite.node22.json` holds no absolute path (it held the local checkout's, for four stages, in the earlier pass). The Node 22 reports of this run were searched for the local home directory and for the account holder's name; there are none.

**Not rerun:** Node 18 (not installed here; its reports stay at `f01de08`), the CI job reproduction (`runtime/ci/verify-submissions.cjs`; last run at `d2204ff`), the independent base validator and the merge with current `main` (both at `f01de08`), the dataset coverage report (`dev/coverage-report.cjs`; `coverage.json` is the earlier one, the dataset did not change), the generator byte-identity runs of `build-fixtures` and `build-dataset`, the browser test in installed Google Chrome (it runs in the Playwright Chromium; only the layout measurement used installed Chrome 158), and any phone-size layout comparison. Human review stays pending.

## Revision of 2026-12-08 (the #216 re-review)

The re-review of 2026-12-08 (commit `ed807fa`) found seven points fixed and three partly fixed. Two were must-fix: the layout run was below the pass mark and incomplete, and two pages showed environment wording. This revision changes the package to `03d94b9` (git tree of `apps/tidepool` `01aa56674a5369cc6f6a1de3924e0db2f5ba4a70`, package SHA-256 `0490c55d26def62f02e817c666928fed7abf924334172fc408b3b262c05154e0`). No tool, schema or business rule changed.

| Point | What changed |
| --- | --- |
| Must 2: environment wording | The Saltline Arcade bio reads "a harbour town" (it said "a fictional port town") in `data/evaluation/seed.json`, `fixtures/minimal.json`, `examples/task-data/seed.json` and `dev/build-fixtures.cjs`; the seed's recorded size and sha256 in `data/evaluation/dataset.json` follow. The Picture credits page no longer says the catalog is "invented". |
| Must 1: plans | The N/A is withdrawn. The `plan` reference is Spotify's public Premium Family page (signed out), measured from `plan-family.mhtml`: 0.48 (was 0.28 against the account overview). |
| Must 1: show page | Episode rows carry the show's picture on the right with the menu under it; the settings form moved below the episode list; a "More shows you follow" shelf was added; the header is washed with the show's picture, as Apple's is. 0.41. |
| Must 1: episode page | The notes follow the header, in a 653 px column; the Chapters list is a collapsible section, closed by default. 0.45 (was 0.29); most of the move is the chapter rows leaving the measured window, as the README says. |
| Must 1: search, Up Next | Search's Songs list uses Spotify-style result rows (64 px picture, title over artist and album, a Song badge with the length, 80 px); Up Next's rows are two lines (73 px). 0.56 and 0.51. |
| Must 1: podcasts | Pocket Casts' followed-podcasts grid has no view the skill can read (116 px tiles; a list view scores 0.04). The pair is measured against Apple Podcasts' Library, Shows (signed in; the shows and the account covered): 0.52. The skill flags it as more alike Spotify Home. |
| Should 1 | The page title is "Tidepool Audio". |
| Should 2 | The README states that the one-minute download is a business rule, so every download in the data (117 of 117) takes 60 seconds. |

**Layout result: passes.** Average **0.51** (0.5146 unrounded) over 13 scored pairs against 0.50, status `pass`, complete. Pairs at 0.50 or more: album 0.64, artist 0.63, track 0.58, search-all 0.56, new-releases 0.53, playlist 0.53, podcasts 0.52, upnext 0.51. Below: plan 0.48, home 0.47, episode 0.45, show 0.41, search-shows 0.37. The shared two-column frame, which the skill reads as two columns where the Spotify pairs show none and the Apple and Pocket Casts pairs show a left rail, was not flattened to raise a score; see [`evidence/layout/README.md`](../../apps/tidepool/evidence/layout/README.md), which listed the 11 pairs then flagged "more alike another page" (historical; it now explains the 13 flags of the run of 2026-12-14).

**Run, on the delta (Node 22.23.5):** `node --test apps/tidepool/tests/business.test.cjs` 43 of 43; `app:verify` 50 checks passed ([node22](tidepool/public-runtime.node22.json)); `examples/mcp-walkthrough.cjs` 158 checks ([node22](tidepool/mcp-walkthrough.node22.json)); `examples/dataset-demo.cjs` 97 checks ([node22](tidepool/dataset-demo.node22.json)); `dev/coverage-report.cjs --json` ([coverage](tidepool/coverage.json)); `tests/browser.cjs` once on the committed package, 189 checks, 90 steps in 18 sequences, tree clean ([report and pictures](tidepool/evidence/)); a full layout re-measure on the final code (its host restarted after a first re-measure had read a stale copy of the app).

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite (22 stages), the CI job reproduction, the independent base validator, `tests/realism.cjs` (no generated record changed) and the merge with current `main`. Upstream `main` has since moved three commits, all proposal-automation changes (`.github/`, `scripts/`, `docs/review/proposal-lifecycle.md`); the package was not merged with them.

## Revision of 2026-12-14 (the #216 re-review of 2026-12-09 and the answer of 2026-12-12)

The re-review of 2026-12-09 (commit `b01f37d`) found five points fixed and one partly fixed. It left two must-fix items: Tidepool's plans page was in neither the scored pairs nor the N/A table, and the dataset was entirely synthetic. On 2026-12-09 the contributor asked how to source real data; the reviewer answered on 2026-12-12. This revision changes the package to `aa7f9d2` (git tree of `apps/tidepool` `53abddba10ad7712cdb3806e81c0e1b8a776aff6`, package SHA-256 `6f85586b8674255ca4f656d3457d2b59cf19b6bac3d1c0f512634ad9e24fd937`). Its contract changes are all additive: an optional `album_type` on albums; an episode `number` that may be null; an optional `artist_credit` on albums and tracks, which the catalogue, library and playlist views carry; `offset` with `total` on `catalog.search`, `shows.get_episodes`, `history.list` and `notifications.list`; and `context_id` on each `history.list` session. No tool, business rule or error code changed. Before it was pushed, the revision went through an independent audit; its findings (MusicBrainz's joint artist credits, the artist bios, pictures that broke the screen, lists that stopped early, stale figures, the layout labels) are fixed in this package.

### The 2026-12-09 points

| Point | What changed |
| --- | --- |
| **Must 1: `#/plan` not measured** | The `plans` pair is measured: Tidepool's `#/plan` against Spotify's Premium page, `https://www.spotify.com/us/premium/#plans`, from the contributor's own capture (`plans-a.mhtml`, saved from the browser on 2026-12-06). No headless capture of Spotify was made: Spotify's User Guidelines forbid crawling or scraping its services by automated means (its `robots.txt` does not disallow the page). `capture/measure.py` removes the page's sections above the plan chooser (`#plans`) before measuring, so the plan cards sit in the window the skill measures; the edit is recorded in `reference.cleaning.json`. The saved page is signed in, so its profile button is covered in the picture. Tidepool's plan cards now fill the row, three across, as Spotify's do. Score: 0.37. |
| Should 1: `measure.py` addresses | `podcasts` is `https://podcasts.apple.com/us/library/shows` and `plan` is `https://www.spotify.com/us/family/`, the pages used. The stale N/A comment about `plans` is gone. |
| Should 2: merge `main` | Not merged, by the contributor's choice. `git merge-tree` shows the branch merges cleanly with `main` at `ee1be4b`; on a scratch merged copy the tests pass (below). |
| **Must 2: entirely synthetic** | The music catalogue is now real: 937 artists, 1,057 releases and 3,696 tracks from MusicBrainz (CC0), with artist facts from Wikidata (CC0). Each release keeps MusicBrainz's artist credit as it reads ("Marlon Williams feat. Lorde"), and its artist is the first one credited. Each artist's bio is Wikidata's English description, with any origin the English Wikipedia lead does not confirm left out; a description that is not about music, which can mean a wrong Wikidata match, is not used. Four of the eight shows are real: 652 episodes of NASA's *Houston We Have a Podcast*, *NASA's Curious Universe* and *Small Steps, Giant Leaps* (public domain), and *Hacker Public Radio* (CC BY-SA 4.0). The README names the 23 feed episodes of the window that are not in the seed, and why. Real records play the proposal's parts under its IDs, so `examples/scenario.json` is unchanged; the README has a "Parts played by real records" table. The family's records, Tidepool's own three plans and the other four shows (no public-domain or CC BY / CC BY-SA feed plays their parts) stay synthetic, each kind with its reason. |

### The 2026-12-12 answer, point by point

| Point | What was done |
| --- | --- |
| 1. Sources; dated records by month from 2025-01 to 2026-12 | MusicBrainz for artists, releases and tracks, and publishers' feeds for shows and episode facts. Only public-domain or CC BY / CC BY-SA feeds were used, since the other feeds checked carry no reuse licence. Releases and episodes cover every month from 2025-01 to 2026-12. Episode notes, chapters and the family's records stay synthetic, labelled by kind. Real episodes carry a facts-only notes line and no chapters, a stated departure from the proposal's "chapters and short notes" (README, Departures). |
| 2. Names | Real artist and host names are kept, as public credits. The family's names stay synthetic and private. |
| 3. Raw data | Raw answers stay on the contributor's machine. `data/real/` holds the parsed records, each with its source ID, link and licence. `contribution/dataset.json` lists each source once, with its licence, terms URL and collection time. |
| 4. Plans and prices | Tidepool's own plans stay (the reviewer allowed either): no source gives the 2025–26 price history behind the invoices. |
| Real share by kind and month; reasons | `dev/coverage-report.cjs` gives the real share for all records by kind, and for dated records by kind and month. All records: 8,040, of which 78.9% are real or mixed and 35.0% real only. Dated records: 3,031, of which 50.7% are real and 55.5% real or mixed. Real records alone lead in each of the 24 months by at least 1.10× (the closest is 2025-01, 33 against 30). Each synthetic kind has its reason, and each mixed kind names its field: a track's explicit flag where MusicBrainz gives none, and a NASA episode's size (the feeds list each file with a length of 0, so Tidepool computes 16,000 bytes a second of the duration). An episode item with no explicit flag takes its channel's `itunes:explicit`, as the podcast feed rules apply it, and stays real. Real records outnumber synthetic ones by adding more of them, not by cutting synthetic ones: a monthly top-up of 893 MusicBrainz releases. `evidence/data/record-kinds.md` is the env-real-data skill's table. |

### The 2026-12-08 points still standing

- Downloads take one minute as a stated business rule (111 of 111 in the evaluation data; tested).
- A track's size is Tidepool's 160 kbps file, and so is a derived field. An episode's size is its feed's enclosure where one is given (Hacker Public Radio), otherwise 16,000 B/s, and those episodes are labelled mixed, field `size`.

### GUI rules applied across the PRs

| Rule | What changed |
| --- | --- |
| A Picture credits link visible at every width | Every page ends with a footer naming the picture and catalogue sources, with a "Picture credits" link (`.tp-foot` in `gui/src/app.js`). The sidebar link stays. The browser test scrolls to the foot of Home, an album and Up Next at 1360, 800 and 390 px, finds the link in view and opens the credits page with it. |
| No "invented" or "stand-in" wording | The credits page says what the pictures are: portraits of the artists, an album showing its artist's portrait, a photograph for each show, never a logo or cover art. The browser test checks the page for "stands in for" and "invented". |
| A page title per tab | The tab names the page: an item page by its title ("Women in Music, Pt. III – Tidepool Audio", "HPR4615: Clicking through an audit – Tidepool Audio"), any other page by its section. The browser test checks each of the 27 routes it visits. |
| Lists page to the end | Search results, a show's episodes (Hacker Public Radio lists 495), the listening history and the notifications end with "Show more", which reads the next page with the tool's `offset` until `total` is reached. A business test pages each tool to its last item with no gap or repeat; the browser test clicks each list to its end and checks its last row against MCP (search 105 of 105, show 495 of 495, history 393 of 393, notifications 165 of 165). |
| A lock refusal does not break the page | Core's file lock gives up after 2.5 s while another client holds it (`runtime/core/mcp.cjs`). The Host then answers 400 "App is locked", or 403 "Business operation not permitted" when its own `tools/list` timed out (`runtime/web/server.cjs`). The page retries both, for tools it discovered, after a short backoff (0.2 to 1.6 s, four times); a 403 "Invalid request token" is not retried. The browser test injects one such 403 and checks that the page recovers with no error, and its console classifier accepts a refusal only when the page's retry follows it. `runtime/` is unchanged. |
| Scores from the screen they are presented for | Both sides of every pair are measured at 1360 x 900. No phone score is claimed. |
| Qualitative pairs by one stated rule | The layout README states the rule and applies it to all 14 pairs. `plan`, `plans` and `home` show different data on their two sides, but in each the lowest rows come at least partly from the frame or a layout choice, so no pair is labelled qualitative; all 14 stay in the average. |

### Pictures

- **Artists:** an artist shows a free portrait of the artist from Wikimedia Commons, its Wikidata image: 348 of the 937 artists have one. An album shows its artist's portrait (417 of the 1,057), since album covers are not free to reuse. An artist without a portrait, and its albums, show initials.
- **NASA's three shows:** NASA photographs (public domain) with no NASA insignia or logo.
- **Hacker Public Radio:** a CC0 photograph of a microphone. Its own artwork is its logo, and HPR names no licence for it.
- **Screening** (`dev/pictures/screen.cjs`):
  - **Refused by its Commons record:** a portrait whose description, credit, author or any category says PR, press, management, agency, label, promo or publicity, unidentified, or unknown author. Also refused: one the subject uploaded or a self-portrait, one where someone else is the main figure, a brand or mascot, a title or description naming a private person, a band shown by one member, video frames and screenshots, montages and drawings, and files with a Commons personality-rights restriction.
  - **VRT permissions:** a permission naming a PR firm, agency, management or label is refused; one naming the photographer is kept.
  - **Self-published studio portraits:** a posed studio or plain-backdrop portrait whose only source is an "own work" upload by the account that is also its author, with no separate photographer named, is refused; it cannot be told from a publicity shot.
  - **Doubtful matches:** an artist whose Wikidata description is not about music gets no portrait (the band T. Rex is linked there to an actor).
  - **Text and logos:** a third party's banner, sign, sponsor, venue or festival text, or an instrument maker's logo, is cropped out where the subject stays framed, else the file is refused; the act's own name or logo on stage is kept.
  - **Subject confirmed:** each subject is confirmed by its Commons title, a category or the description.
- **Enforced:** `dev/pictures/screened.json` keeps each shipped portrait's Commons record. `node dev/check-pictures.cjs` re-runs every screen from it and fails on a violation, a missing confirmation, an unnamed author or a mismatch with `credits.json` (a copy with one author set to "Unknown author" exits non-zero).
- **Review:** every shipped file was looked at on contact sheets. `dev/pictures/rejected.json` gives each refused file its reason.
- **Totals:** 356 pictures, 6.0 MB, each credited in `gui/public/img/credits.json`.

### Numbering and labels

- **Numbering:** real episodes keep the number, title, date, duration and explicit flag their feed publishes (HPR4545 shows as HPR4545). Role IDs (`ep-staticsignal-071`) stay opaque and are never shown as a number.
- **Nine NASA items have no number:** for those, `number` is null in the seed and in the tools' output, and the page shows none.
- **Inherited explicit flag:** an item without an explicit flag takes its channel's `itunes:explicit`, as the podcast feed rules apply it. It stays real.
- **NASA file sizes:** NASA's three feeds list every file with a length of 0. Tidepool computes the size at 16,000 bytes a second of the duration, so those episodes are mixed, with field `size` named. The top-up grew so that real records alone still lead every month by 1.10×.

### Layout result

**Passes: average 0.50 (0.5005) over 14 scored pairs, status `pass`, complete.** Tidepool's side of every pair was measured on 2026-12-14, on the package of this revision, with a freshly started Web Host. The `plans` reference was measured the same day; the other 13 references keep the facts measured on 2026-12-06 and 2026-12-07.
- **At or above 0.50:** album 0.62, search-all 0.60, track 0.58, artist 0.53, new-releases 0.53, playlist 0.53, podcasts 0.52, upnext 0.51.
- **Below 0.50:** plan 0.48, home 0.47, episode 0.43, search-shows 0.41, show 0.41, plans 0.37.
- **Labels:** no pair is qualitative by the stated rule (above).
- **The skill's "more alike" flags:** 13 of the 14 pairs carry one. A side-by-side check of all 14 pairs shows the same kind of page on both sides of each. The layout README's table names, for each flag, the rows that agree better with the other original and why.
- **Two changes were made after a score was seen**, each where the reference picture shows a layout Tidepool lacked:
  - The plan cards fill the row, as Spotify's do, three to a row. Before, they left an empty fourth column. `plans` went from 0.35 to 0.37.
  - The artist header carries the artist's portrait, enlarged and blurred behind the name, as Spotify's carries the artist's photograph. A full run before it averaged 0.4968, with artist 0.47; with it, artist is 0.53.
- No other change was made to raise a score. The other changes made after scores were seen were not about layout: the credits, the bios, "Show more", history pictures from `context_id`, the pictures the screen refused, the Single and EP labels and the removed-episode banner. The fresh run measured them all.

### Merge with current `main`

Not merged, by the contributor's choice. `main` at `ee1be4b`, fetched on 2026-12-14, changes nothing under `apps/tidepool/` or `docs/validation/tidepool*`. `git merge-tree --write-tree` of the package commit and `main` reports no conflict. On a scratch merged copy (a temporary worktree, removed afterwards), the 50 business tests, the verifier (50 checks, the same package SHA-256) and the walkthrough (158 checks) pass.

### Runs on the committed package

- `node --test apps/tidepool/tests/business.test.cjs`: 50 of 50. They include the size test (every compact seed under 1,950,000 bytes), paging each list to its last item, the artist credits and bios, and the README's early-write figures.
- `node apps/tidepool/dev/check-pictures.cjs`: ok. 348 of 937 artists have a portrait, 417 of 1,057 albums show their artist's, and all 8 shows have a photograph. Every portrait was screened again from its Commons record, with its subject confirmed.
- `app:verify`: 50 checks passed ([node22](tidepool/public-runtime.node22.json)).
- `examples/mcp-walkthrough.cjs`: 158 checks, 310 calls traced ([node22](tidepool/mcp-walkthrough.node22.json)).
- `examples/dataset-demo.cjs`: 302 checks, load request 1,914,141 bytes ([node22](tidepool/dataset-demo.node22.json)).
- `dev/coverage-report.cjs --json`: 687 distinct dates in 24 of 24 months ([coverage](tidepool/coverage.json)).
- `tests/realism.cjs`: 0 problems.
- **Builders:** `build-contracts`, `build-fixtures`, `build-dataset`, `coverage-report --record-kinds` and the importer from its cache leave every committed file byte-identical, and the tree stays clean.
- `tests/browser.cjs --channel chrome`: PASS, 249 checks over 93 steps in 18 sequences, tree clean, 0 unexpected console entries ([report and pictures](tidepool/evidence/)).
- Every report carries the package SHA-256 `6f85586b…`.

**Not rerun:** Node 18 (not installed; its reports keep `f01de08`), the repository suite, the CI job reproduction and the independent base validator. Their reports, and every figure above this section for earlier packages, are historical.

## Plan and implementation

Everything in the plan's first version is implemented:
- the 33 operations it lists, all named `tidepool.<name>` (16 reads, 17 writes);
- the seven events, with the lookup rules of the approved revision;
- the state and lifecycle rules, with time-based states stored as due times and derived from the clock;
- the main family's fixture and a second family's task data;
- evidence for the three example requests.

The README has the operation list, the rules, the data a task can use for each request, and a proposal-row-to-evidence table.

The plan's three open questions were answered in review and are implemented that way:
- an explicit track stays in a playlist and is skipped for a filtered member;
- `speaker_hint` is stored but never used for authorization;
- fixtures are MIT.

The suggestion to cover history from 2026-01-01 is followed.

**Approval-review items resolved:**

- **Item 1, events that point at records the Agent creates.** Resolved in the approved revision and implemented as written:
  - `playlist.edit` finds a playlist by `playlist_ref: {owner_member_id, name}`, ignoring case and surrounding spaces, or a seeded one by `playlist_id`.
  - `family.invite_response` finds the invitee's one open invitation by `invitee_person_id`.
  - Lookup failures return `target_not_found`, `ambiguous_target` or `not_collaborator`, with nothing changed and no receipt, so the same `event_id` can be retried.
- **Item 2, caller identity and per-member narrowing.**
  - The caller comes from the seed's `account_id` and `owner_person_id`, which only Infra loads. `validateSeed` checks the pair against `binding.json` and maps it to exactly one active member. "Sam's account" is a separate instance.
  - Every member-scoped tool takes the member as `id`, and changes go in `patch`, so Core's policy `ids` and `fields` constraints apply directly.
  - On top of that, the App returns `forbidden` for another member's records and for non-managers on manager tools.
  - The plan tools take the manager's own `id`. `members.invite` takes a person ID, so `ids` lists for it hold person IDs.
- **Item 3, billing between period end and the payment event.**
  - Periods are calendar months from the billing anchor, derived from the clock; nothing is stored when a period starts.
  - In between, the plan is the one in effect at that instant, the status stays `active`, and the new invoice reads `pending`.
  - An upgrade applies at once and adds its prorated difference to the next invoice.
  - `plan.preview_change` and `plan.confirm_change` share one classification, and the quote is read from a trial copy.
  - The README gives worked examples.
- **Item 4, prefixes.** All 33 tools are `tidepool.<name>`.

**Where the implementation adds to the plan's wording:**

- **List versions.** `upnext.set` requires `expected_list_version`, and `playlists.update_tracks` takes an optional `expected_track_version`. A mismatch returns the App code `list_version_mismatch`; `stale_version` stays Core's.
- **App use of `invalid_arguments`.** The App returns it for:
  - a blank playlist name;
  - a track already in the playlist;
  - the owner listed as collaborator;
  - follow settings that differ from an existing follow;
  - choosing the plan in effect, or a downgrade already scheduled, with nothing to revoke.
- **Playlist operations.** They name tracks by ID. An `add` past the end appends, because an event author cannot know the length of a playlist the agent created.
- **Auto-download "newest *n*".** It releases older auto-downloads of the show on that device.
- **Auto-delete window.** It counts from the later of when the episode was played and when it was downloaded. A new follow's auto-delete applies to downloads already played.
- **Who `payment_due` blocks.** Upgrades at any time while a payment is due; new downloads only after the grace period.
- **Accepted invitations.** They create a predictable member ID, such as `mem-ana`.
- **Member removal.** It also hides the member's own shared playlists from the family and counts them in the impact. `family.get` shows other members' download counts to the manager only.
- **Choosing the plan in effect** with `plan.confirm_change` revokes a scheduled change.
- **Offline check display.** The offline-check due time is shown in the current clock's offset.
- **Reference replies.** The walkthrough's replies are evidence for the data and tools, not model trials. Hand-written wording is filled in from tool results, and checks compare each reply's facts with what the account read.

## Package boundary

- **Imports.** The App's own code imports only Node built-ins and its own files. `service.cjs` is the provided launcher and the only App file that loads the runtime; the walkthrough, the dataset demo, the web launcher and the browser test find the runtime in the checkout, and the browser test also needs Playwright (below).
- **Diagnostics.** The optional diagnostics adapter carries IDs and counts only and swallows its own errors, so it cannot change business results. It has no dedicated test.
- **Copies and discovery.** `tests/schema-validator.cjs` is a copy of the public validator. The walkthrough finds the runtime by walking up to the checkout, or through `PALE_RUNTIME_ROOT`.
- **Web page.** The page runs on the public Web Host, `runtime/web/server.cjs`, with the four Host commits that serve an App's own files (`gui/public/`, the pictures) cherry-picked from the sibling Apps' branches (2026-12-06). Like the walkthrough, `examples/web.cjs` (the launcher) and `tests/browser.cjs` (the browser acceptance) find the runtime in the checkout. `tests/browser.cjs` is the only file that needs Playwright, the repository's pinned browser-test dependency, and is not part of `npm test`.
- **Scope.** Only `apps/tidepool/` and this report are added, and the four Host commits (`runtime/web/server.cjs`, `runtime/web/host.test.cjs`); no registry file is changed.

## Data and licence

- **`data/evaluation/`**: the 2025-2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs`: 7,209 records (1,898,456 bytes as compact JSON), a real catalogue and a synthetic family (since 2026-12-14; [Revision of 2026-12-14](#revision-of-2026-12-14-the-216-re-review-of-2026-12-09-and-the-answer-of-2026-12-12)).
- **`fixtures/minimal.json`** (740 KB): the ten real artists who play the proposal's artist parts, their 16 albums and 260 tracks (62 explicit tracks with clean versions), 8 shows (four real) and 373 episodes, and a four-member family with seven devices. History runs from January 2026: 564 sessions, progress, 9 follows and 2 ended follows, 97 downloads, 175 notices, 5 playlists, eleven monthly payments and one declined invitation. It counts 1,236 records in `contribution/dataset.json`.
- **`examples/task-data/`**: the second family's seed (343 KB, 685 records), binding, policies, dataset and a payment event.
- **Events and policies:** `examples/events/` holds an example of each event type, and `examples/policies/` holds a narrowing policy.
- **Generation:** `dev/import-real-catalog.cjs` reads the real sources into `data/real/` (raw answers stay outside the repository); `dev/build-fixtures.cjs` and `dev/build-dataset.cjs` build the seeds from that snapshot and the families' history. The four synthetic shows' episode titles and notes are written one by one in `dev/catalog-text.cjs`, with release times in `dev/release-schedule.cjs`. The families' history is drawn from seeded random streams (20260103, 20260104, 20260115; 20260121 for playlist additions and the invitation, 20260203 for charge times) around each member's routines, and downloads, deletions and notices are derived from it by `dev/download-history.cjs`.
- **Provenance:** the music catalogue and four of the eight shows are real: MusicBrainz and Wikidata (CC0), NASA's three podcasts (public domain in the United States) and Hacker Public Radio (CC BY-SA 4.0), facts only, each record with its source in `data/real/` and each source in `contribution/dataset.json` with its licence, terms URL and collection time. The family, Tidepool's plans and four shows are written for the package. There are no media assets for the App's tools (`capabilities.resources` is `false`); the web page has 356 Wikimedia Commons photographs in `gui/public/img/`, each under its own licence and credited, screened by `dev/pictures/screen.cjs` and checked by `dev/check-pictures.cjs` (Revision of 2026-12-14, Pictures).
- **Licence:** code and the package's own records are under the repository's MIT License; the real catalogue facts keep their sources' terms (CC0, public domain, and CC BY-SA 4.0 for Hacker Public Radio's episodes, credited to their hosts); the photographs stay under their own Commons licences (`apps/tidepool/LICENSE`, `gui/public/img/credits.json`).
- **AI assistance:** the code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `tidepool/reference-suite.node18.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`; `reference-suite.node22.json` is as the suite wrote it (the suite now records repository-relative paths). No other report was edited.

## Not claimed, and what remains

- No agent trials: model-agent runs are deferred for v1.
- The web page is local and for one signed-in member: the loopback Host binds one run, and each member's account is a separate run. There is no reviewer console. The maintainer has yet to record the added GUI scope.
- No reference capture of Spotify's Family management page, which needs a Family plan (the capturing account is on Spotify Free), or of a downloads page, which neither Spotify's nor Pocket Casts' web player offers.
- The page infers the family's time zone from the billing calendar's offset; no read names a zone. An exact zone needs a `time_zone` field on `family.get`, a tool schema change that is not made.
- The `gui-layout-compare` evidence (`apps/tidepool/evidence/layout/`, the GUI standard's part 3) is produced. Historical: the run of 2026-12-06 was below the pass mark (0.47, one pair unscored), and the run of 2026-12-08 passed at 0.51 over 13 pairs. The run of 2026-12-14, on the real-data seed with the `plans` pair added, is 0.50 (0.5005), status `pass`, complete over 14 pairs, with no pair labelled qualitative by the stated rule and the 13 "more alike" flags explained ([Revision of 2026-12-14](#revision-of-2026-12-14-the-216-re-review-of-2026-12-09-and-the-answer-of-2026-12-12)).
- No production deployment.
- Family state does not sync across App instances. Each member's account is a separate instance with its own copy of the family, and a write is visible only in the instance that made it.
- Open items:
  - The reviewer asked that example request 2 give the playlist name the event uses. The package uses "Road trip" (README Fixtures table and the `playlist.edit` example). This will be confirmed in the PR rather than by amending the approved proposal, which would need another design review.
  - The App name Tidepool Audio matches a real pro-audio shop; the name is fixed by the approved proposal, and the package uses no content from it. The proposal's invented show and artist names are now only role names for the real records that play their parts (README, Parts played by real records).
  - One change at an earlier clock leaves later seeded records that assume the earlier state, without undoing the change: after an early `catalog.update` removal, the item stays removed, but later sessions of it remain. Availability changes are not dated, so there is nothing to check them against. (The similar item for `follows.remove` is closed; see the second follow-up review.)
  - Only the catalogue is seeded after the dataset clock (Nov. 24, 19:00 Pacific). The family's records after it would decide the three example requests (the trip, the queue, the playlist) before the Agent acts, and the first conflicting write at the default clock would replace or drop them. December episodes carry no notices or downloads, because `episode.publish` writes those; B37 checks notices and downloads up to the clock. Follows and availability carry no end time, so the data cannot date these records against the change, and they stay as history. The re-review of 2026-11-30 asks the maintainer to confirm this gap (no family records in December 2026) and that 2025 has only Priya's records, as the story has her on the Individual plan.
- Remaining:
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`), which awaits maintainer approval of the fork's workflow run;
  - human review of realism (the real catalogue, the generated family history and the four synthetic shows) and of the invented people and names.
