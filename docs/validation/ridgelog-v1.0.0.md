# Ridgelog 1.0.0: implementation and verification

Owner: @byshail. App `ridgelog` 1.0.0 under `apps/ridgelog/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.

- **Plan:** it implements the plan in [PR #217](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217), `proposals/environment/ridgelog.md` at `ebffaa8b84e34105adf99035b7ca29d8b91d37ba`.
- **Approval:** the assigned Track reviewer, Jasonya, approved that plan for implementation on 2026-11-29 (`/approve-plan` for that commit at 23:48:58Z). The [approval note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096), posted at 23:50:13Z, settles four points (A1–A4) and requires a business web page ([below](#approval-note-a1a4-and-the-web-page)). The proposal file is unchanged since that commit (blob `c32c8ee15e238f2827e5ed6bb45d657ab8d86f2d`).
- **Evidence policy:** this evidence follows [`docs/gui-standard.md`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/docs/gui-standard.md), [`docs/submission-evidence.md`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/docs/submission-evidence.md) and the [App implementation review checklist](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/docs/review/app-implementation-checklist.md) as of `main` at `4d815e7`, which this branch merges.
- **Commits:** the package of this document's earlier sections is at commit `eef0881`; the revision of 2026-12-05 ([below](#revision-of-2026-12-05)) is package commits `1f99d226` (photographs, credits page, initials) and `6caa0d32` (layout evidence and three fixes). The first submission's package, `1506685`, was built in five commits:
  - `c9347f3`: contracts, areas, trails, alerts and trip reports;
  - `5e6717d`: lists, planned hikes and permits;
  - `36df4e3`: lotteries, events, notices and the activity log;
  - `6e06ea7`: the 2025–2026 evaluation dataset;
  - `1506685`: the business web page.

  The first submission was `2da75e0` (package `1506685`). `5ae7fa8` shows every time on the page in the account's time zone and keeps internal IDs off the page. No reviewer asked for it: it applies to Ridgelog what the 2026-11-30 review of two sibling Apps asked of theirs ([Web page update](#web-page-update-2026-12-01)). The second submission was `ede3e39` (package `5ae7fa8`).

  The reviewer's note of 2026-12-02 on the web interface is answered by three package commits ([Layout update](#layout-update-2026-12-02)):
  - `eaaf5f1` lays out the trail, Conditions and Current Conditions pages like AllTrails and NPS;
  - `9319755` adds the layout comparison in `apps/ridgelog/evidence/layout/`;
  - `1f2e112` says in the limitations that the page's pictures are drawn and not to scale.

  The third submission was `8e588a4` (package `1f2e112`). The reviewer's [check of 2026-12-03](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395035835) is answered by five package commits and a merge ([Review update](#review-update-2026-12-04)):
  - `d0dc07d`: pages read only the places they name, with a loading state; a list needs a name; the `duplicate_party` refusal names the permit in the way;
  - `5336917`: the merge of `main` at `4d815e7`, whose Web Host serves an App's own files;
  - `9af9717`: original pictures drawn from the records, the page's icon, blurred reference pictures, and point 6 stated as a limitation;
  - `8aeb65e`: an open page follows changes made elsewhere, reads are retried, the test scans every step for empty values, and screenshots under the band of pictures cover the whole page;
  - `09042d0`: those screenshots are cut to the part that holds their claim instead, and the reference pages are measured again through Playwright 1.56.0;
  - `eef0881`: lottery and road lines without empty parts, the change form naming the permit that holds a night, Not found for an address with no record ID, and a scan for empty slots between separators.

  This report is updated in the next commit, which changes only `docs/validation/`.

This document records implementation evidence; it claims no acceptance.

Checked on 2026-12-04 (UTC) on macOS 27.2.1 (Darwin arm64) with Node v22.23.2 and v18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host in headless Chromium and in installed Google Chrome; the layout comparison used headless Google Chrome. Versions, the package hash and every count below are in [ridgelog/index.json](ridgelog/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

## Revision of 2026-12-05

The reviewer's GUI review of 2026-12-05 (the one two sibling Apps received) found drawn pictures, layout pairs below the 0.50 pass mark and pairs the tool marks "more alike another reference page". Ridgelog's pictures are now 92 real photographs from Wikimedia Commons under CC0, public domain, CC BY and CC BY-SA, credited in `apps/ridgelog/gui/public/img/credits.json` and on the page `#/credits` (a footer link on every page); people are shown by initials; the elevation chart and route sketch are drawn on `<canvas>`. The App README's "Pictures" section says how they were collected and screened, and that they stand in for invented places and some show another region.

- **Regenerated:** the browser test on `6caa0d32` (167 checks over 134 steps in 25 sequences, PASS, Chromium 159.0.8154.6, Node 22.23.5; [evidence index](ridgelog/evidence/README.md#revision-of-2026-12-05-photographs-credits-initials-layout-measured-again)), its `report.json` and screenshots (now JPG, quality 75), and the layout comparison in `apps/ridgelog/evidence/layout/` (0.78 over 9 pairs, lowest `reviews` 0.51 and `fees` 0.58; six flagged pairs looked at, each showing the same kind of page on both sides, by the contributor's own check). The business tests (61 of 61) and `npm run app:verify -- --app apps/ridgelog` were run again after the last package change and pass.
- **Not regenerated, and still describing `eef0881` or earlier:** `base-runtime.json`, `public-runtime.node18.json` and `.node22.json`, `reference-suite.node*.json`, `dataset-demo.node*.json`, `mcp-walkthrough.node*.json`, `coverage.json`, `ridgelog/index.json` and `ridgelog/evidence/report-chrome.json`, because the data, the tools and the runtime did not change. Nothing in the repository's CI compares them with the package hash.
- **Not run:** the Node 18 runs, and the browser test in installed Google Chrome, at this revision.
- **Earlier sections** describe the previous package: statements there about drawn SVG pictures (`dev/build-pictures.cjs`, 259 files), drawn avatars, the 0.77 average and the 166-check run are history.
- **Not claimed:** the photographs are not photographs of the invented places; the screening for people, brands and readable text was by keyword, a face detector and the contributor's look at contact sheets, and a sign, a building or a distant figure can remain.

## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 61 passed, on both Node versions | A copy of `apps/ridgelog/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's event handling (the clock moves to the event's time before validation; a failed event rolls back). Every result is checked against `tools.json`. Every refused call or event is checked to leave business data identical. The tests also cover the dataset: counts and checksums, the fixture records it contains verbatim, the consistency and realism checks, and early clocks |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs`, `dev/build-dataset.cjs` and `dev/build-pictures.cjs`, run in a copy, leave every committed file byte-identical: fixtures, task data, schemas, `tools.json`, the contribution files, both evaluation seeds and the page's 259 pictures with their index. **At `eef0881`; historical:** `dev/build-pictures.cjs` and the drawn pictures are gone since 2026-12-05; the page's photographs are collected by `dev/collect-pictures.cjs` and checked by `dev/check-pictures.cjs`, which is not part of this earlier run |
| Public App verifier | 53 checks passed, on both ([node22](ridgelog/public-runtime.node22.json), [node18](ridgelog/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools, the published input and output of the 19 read tools, the Agent denied all seven Infra operations, history loading and rejection, a declared event with retry and conflict, reset, a separate run and a restarted process |
| CI job, reproduced | `ridgelog: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> 4d815e7…`, the command of the `public-runtime` job against the PR's merge base; it selected `ridgelog` only (`full: false`) |
| Real-MCP walkthrough | 69 checks passed, 62 calls traced, on both ([node22](ridgelog/mcp-walkthrough.node22.json), [node18](ridgelog/mcp-walkthrough.node18.json)) | The three example requests over MCP from the smoke fixture, then T12's Core contracts: the Agent denied all seven Infra operations, replays, `idempotency_conflict`, `stale_version`, rejected events of each kind leaving data, version and clock unchanged, one activity row per committed write or event, and reset. T10's lottery runs over MCP, and A1's separate run bound to Arjun's account. Every call is joined to run, account, connection and request or event ID |
| Evaluation dataset over real MCP | 39 checks passed, on both ([node22](ridgelog/dataset-demo.node22.json), [node18](ridgelog/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json` in one `env.load_seed` request of 1,566,316 bytes, under the 2,097,152-byte MCP line limit (A4). It queries the seed early in 2025, at the dataset clock and at the end of 2026: counts equal the records made by each clock, the next later record is `not_found`, and advancing the clock changes no record. Its last stage is C3 over MCP ([below](#clock-rules-c1c3)) |
| Web page in a browser | **Current (`6caa0d32`, 2026-12-05):** 167 checks over 134 steps in 25 sequences, Chromium 159.0.8154.6 on Node 22.23.5; Node 18 and installed Chrome not repeated. **At `eef0881` (history):** 166 checks over 133 steps in 25 sequences, on Node 22 and 18 in Chromium 141, and in installed Google Chrome 158.0.8127.108 ([evidence index](ridgelog/evidence/README.md), [report](ridgelog/evidence/report.json)) | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls, with the browser in a non-Pacific zone. It covers W1–W4 with examples 1–3, the lottery, Arjun's separate run, every remaining write control, a stale page, a lost response, not-found states (a record and an unknown address) and empty states, a read-only policy and a phone-size pass. New in this round: the Agent calls each page sends against a bound read through MCP (C1), a list with no name (V1), loading and failed loads (L1), the pictures (I1), the dialogs at both window sizes (P1), and an open page that follows changes made elsewhere, with a read that times out sent again (R1). A separate Agent MCP client on the same run confirms every step; agency updates and time passing go through a separate Infra MCP client. Every step is scanned for times outside the account zone, for Ridgelog IDs, for "null", "undefined", "NaN" or "[object Object]" where a value belongs, for an empty slot between separators ("· ·", ": ,", "()"), and for a control, heading or picture with nothing to name it: 133 page states, 0 hits. In installed Chrome the run has no console message |
| Layout comparison with the reference pages | Pass: 0.78 over 9 page pairs, against a pass mark of 0.50, measured 2026-12-05 on the photograph package (lowest: `reviews` 0.51, `fees` 0.58); 0.77 at `eef0881` with drawn pictures, 0.73 at `1f2e112`, 0.56 at `5ae7fa8` ([folder](../../apps/ridgelog/evidence/layout/), [report page](../../apps/ridgelog/evidence/layout/report/index.html)) | `pale-env:gui-layout-compare` from `main` measured, in headless Google Chrome at 1360×900 through Playwright 1.56.0, the structure of each reference page and of the matching Ridgelog page in the same state: the AllTrails trail page, its Alerts dialog, Conditions and Reviews (from two pages saved as MHTML), NPS Current Conditions, and four Recreation.gov permit and lottery states (live). Ridgelog ran on the evaluation dataset at the dataset clock. Measured on package `9af9717`; the candidate facts, measured again on commit `eef0881`, are byte-identical (`cmp`, Host ports normalised), and step 3 reruns byte-identical. The references, first measured through Playwright 1.65.2, were measured again through 1.56.0 on 2026-12-04: only the page height of the four live Recreation.gov states changed, and no score did. Six evidence rows are N/A, with their reasons ([below](#layout-update-2026-12-02)) |
| Dataset coverage | 614 distinct dates in 24 of 24 months ([coverage.json](ridgelog/coverage.json)) | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Repository suite | 22/22 stages passed, on both ([node22](ridgelog/reference-suite.node22.json), [node18](ridgelog/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 53 checks ([report](ridgelog/base-runtime.json)) | An unmodified export of `main` at `4d815e7c733d100a6783b1d59048c7eb0e450af6`, the PR's merge base, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`; it selected `ridgelog` only |
| Merge with `main` | The branch merges `main` at `4d815e7` | The merge commit `5336917` (a merge, not a rebase) brings `main`'s Web Host, which serves an App's own files: the page's pictures and its icon. Core is unchanged. Every result in this report ran on the merged tree |
| Package identity | `9f31d5df8f3779268b02a3c1566a667e40a2d0e990d708d67bbe22d53211178e` | The same package hash in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the three browser reports (Node 22, Node 18, installed Chrome); git tree `c950eeac5667e54121e13d92263aeca8bb4ef045`. **At `eef0881`; historical:** `evidence/report.json` has since been replaced by the browser run on package `b207338e12a4a81dc8d96e949449df318bde16e2dacf0b4a569b2d3d80b91574` |
| Human review | Pending | Realism of the trails, alerts, trip reports, permits and household history, including the generated dataset; that areas, trails, members and people are fictional |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/ridgelog && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/ridgelog --output .artifacts/ridgelog.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions 4d815e7c733d100a6783b1d59048c7eb0e450af6
node apps/ridgelog/examples/mcp-walkthrough.cjs > .artifacts/ridgelog-walkthrough.json
node apps/ridgelog/examples/dataset-demo.cjs > .artifacts/ridgelog-dataset-demo.json
node apps/ridgelog/dev/coverage-report.cjs
npm test
```

The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/ridgelog/tests/browser.cjs --out .artifacts/ridgelog-web`, and in installed Google Chrome with `--channel chrome`. The layout comparison's commands, from `pale-env:gui-layout-compare` on `main`, are in [`apps/ridgelog/evidence/layout/README.md`](../../apps/ridgelog/evidence/layout/README.md); its step 3 reruns from the committed facts files: `python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/ridgelog/evidence/layout/reference.json apps/ridgelog/evidence/layout/candidate.json --report .artifacts/ridgelog-layout`. To use the page yourself, run `node apps/ridgelog/examples/web.cjs` (or `--account arjun` for Arjun's run) and open the printed link.

The package alone: copy `apps/ridgelog/` to an empty directory and run `npm test` and `npm run example` there. To check the generated files, run `npm run build:fixtures`, `npm run build:contracts`, `npm run build:dataset` in a copy and compare it with the original; `npm run check:pictures` checks the photographs, their licences and credits in place. The independent check, from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports 4d815e7c733d100a6783b1d59048c7eb0e450af6
```

The base export was not modified and nothing in it came from the candidate.

## Approval note: A1–A4 and the web page

| # | Point raised | How it is handled | Evidence |
| --- | --- | --- | --- |
| A1 | The proposal says both that a second account "can be loaded in the same run" and that a run testing Arjun's access binds his | **The second-run reading, which the note asks for and records without a proposal edit: a separate run bound to Arjun's account.** One App instance holds one Ridgelog account, and no code assumes two Ridgelog accounts in one binding. `examples/task-data/` and `data/evaluation/arjun/` are his runs. His seed holds the permit of Maya's on which he is alternate leader, so he can read it; every write to it is `forbidden` | W65–W69; business test "Arjun's separate run"; browser sequence A1 |
| A2 | `duplicate_party` was worded three ways | **One key: an account holds at most one active overnight permit per night, in any zone.** Active means an unexpired hold, or a confirmed, modified or affected permit. This refuses example 2's split across Granite Basin and Copper Lakes. Day-use permits have no duplicate key | T08 controls; W8; browser W4-BOOK step 6 |
| A3 | Payload shapes for all five events | All five are in `schemas/events.schema.json`, with one example each in `examples/scenario.json` and `examples/events.json`. `lottery.draw` carries a `results` list keyed by `account_id` | T12; W35–W59 |
| A4 | The 2 MiB request limit had no source | `runtime/core/mcp.cjs` (line 90) rejects any MCP request line over 2 MiB with `Request too large`. The dataset demo loads Maya's seed in one `env.load_seed` request of 1,566,316 bytes and reports it against that limit | Dataset demo, first check |

**The web page.** The note states that a GUI or website "is required of every Environment in this track". With it comes the `docs/submission-evidence.md` §1 comparison: the original product's page for each workflow beside the implemented view, each labelled. The target is "the same information in the same places, read the way a real user of that product would read it; pixel-matching and copied branding are explicitly not wanted". The page is in `gui/`, and its evidence is in [ridgelog/evidence/README.md](ridgelog/evidence/README.md) ([below](#web-page)).

## Workflow evidence

Each row: starting state → action → observed result, then a control that must leave state unchanged. "T" numbers are the proposal's acceptance tests, implemented as business tests of that name in `apps/ridgelog/tests/business.test.cjs`. "W" numbers are the walkthrough checks in the reports above. Browser sequences are in the [evidence index](ridgelog/evidence/README.md). The smoke fixture is Maya Raman's household at Wednesday, July 15, 2026, 09:00 Pacific; the evaluation dataset has the same clock.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| W1 areas and trails (example 1) | The Larkspur Lakes Loop → `trails.get` → six segments in order summing to 11.2 miles, the 9,780 ft high point at Larkspur Pass, trailheads, water and the permit rule | A closed area stays readable and is marked closed | T01; W19; browser W1 |
| W2 alerts (example 1) | Infra applies the approved event (Mill Creek version 2, a detour adding 1.4 miles) → `alerts.list` returns version 2; `include_earlier_versions` adds version 1 | An alert version or lift before its issue time does not exist | T02; W18, W20; browser W2-ALERTS |
| W2 trip reports (example 1) | On Thursday, the north-pass segment, hiked in the last 7 days → only the report hiked July 14 and posted that evening; without the date filter, the newest-posted report is a stale one hiked 23 days earlier. Maya posts her own report | A future `hiked_on` is `invalid_date`; editing another member's report is `forbidden`; nothing changes | T03, T04, T02–T04 controls; W21; browser W2-REPORTS, W2-WRITE |
| W3 lists and planned hikes (example 1) | `lists.save` with the version read → version 2. A south-side route over the Cutoff Trail saves with no warning; a route over the closed bridge saves with a warning naming the alert and its version | Unconnected segments are `invalid_route`; a stale list version is `stale_version`; nothing changes | T05, T06; W22; browser W3-LISTS, W3-PLANS |
| W4 permits (example 2) | Copper Lakes for five, held 15 virtual minutes, confirmed with Arjun as alternate leader → the fee charged once ($6 reservation fee and $5 for each of five) | Five in Granite Basin is `group_too_large`; a second permit that night is `duplicate_party` (A2); a confirmation after the hold is `hold_expired` | T07, T08 controls; W2–W10; browser W4-BOOK, W4-EXPIRY |
| W4 changes (example 3) | Infra publishes the Hollis Falls closure → the Friday permit is `affected`; moving it to Sunday 8 am costs nothing and releases the Friday slot | Unaffected, the same change costs the $6 change fee; the day before entry it is `outside_change_window`; Saturday is `zone_closed` | T09, T09 controls; W11–W17; browser W4-CHANGE |
| W4 lotteries | `lottery.apply`, then a `lottery.draw` naming Maya's account → awarded; accepting before the deadline creates a confirmed permit | Applying twice is `already_applied`; accepting after the deadline is `award_lapsed`; a draw naming an account with no open application records it under `skipped` | T10, T10 controls, T11; W44–W50; browser W4-LOTTERY |
| Alternate leader (A1) | Arjun's own run → he reads Maya's permit, on which he is alternate leader | His cancel and his change are `forbidden`; nothing changes | W65–W69; browser A1 |
| Events and Core contracts | One example of each of the five events applies in time order, each adding one activity row; a committed write repeated with the same `request_id` returns the stored receipt marked `duplicate` | Changed input: `idempotency_conflict`. An old version: `stale_version`. An event naming unknown records, out of order or with a skipped version: `invalid_event`, with data, version and clock unchanged. The Agent calling any Infra operation: `permission_denied` | T12; W23–W43, W46–W48, W51–W64; verifier |

## Clock rules C1–C3

The proposal says that records dated after the clock do not exist yet, and that checks such as `duplicate_party` and `already_applied` look only at records that exist at the clock. It also says: "The current state of a record that already exists is stored as of the dataset clock and is not rewound: a saved list's contents, a permit's status and remaining quota. A Task that starts earlier and needs that state supplies its own seed." Three rules keep a run at an earlier clock consistent without showing the Agent anything made later:

- **C1.** An Agent hold, confirmation, change or application supersedes the household's later permit or application with the same key: an overnight permit for the same night (A2), a slot or zone night that would exceed its quota, or the same lottery. The removed record goes with its notices, and a lottery award that created it returns to pending. The Agent's result is the same as for a seed without the later record; the diagnostics log counts it for Infra (`later_permits_count`, `later_applications_count` and others), and Core's snapshot keeps the loaded seed.
- **C2.** Remaining places are the quota, less other parties' bookings, less the household's places in permits that exist at the clock, so remaining never reveals a later permit.
- **C3.** Business tests and an MCP check show that two seeds differing only in one later household record give identical Agent results before its time, with identical stored data after the Agent's write. The dataset demo's last stage does this over MCP twice. For a later permit, the 10 Agent calls get identical `tools/call` results. For a later application, the 4 Agent calls do. In both cases the stored data end up identical, and only the diagnostics log counts the superseded record.
- **Strict exceptions.** Some records come from someone else, or from the household after the clock, so they are hidden as well as not rewound:
  - the household's permits and applications made after the clock (C1, C2);
  - `affected` from an alert not issued yet, so the permit shows as `confirmed`;
  - a lottery outcome from a draw not drawn yet, so the application shows as `submitted`;
  - an award response made after the clock, so the award shows `pending`, with no permit.

  Each appears at its own time. A record's object version counts only the account's own writes, so no version number reveals a later alert or draw.

## Evaluation dataset and clock cutoff

The proposal plans the dataset (`data/evaluation/`, covering 2025-01-01 through 2026-12-31) together with its generator, coverage report and demo. All are delivered. `seed.json` holds Maya Raman's household (1,583,867 bytes; sha256 in `dataset.json` and [coverage.json](ridgelog/coverage.json)), and `arjun/seed.json` holds Arjun Raman's own account for the separate run (A1). Each has its binding, policies, clock and `dataset.json`. The dataset clock is 2026-07-15 09:00 Pacific. Household records end there; alert versions, lifts and trip reports continue to 2026-12-31 and appear as the run clock reaches them. Every fixture record is included verbatim, and every example event still applies to both seeds at the clock.

**Coverage**, counted by `dev/coverage-report.cjs` in America/Los_Angeles on each record's own date field:

| Source | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | ---: | ---: | --- | --- |
| Alert versions | `issued_at` | 228 | 198 | 2025-01-02 | 2026-12-24 |
| Alert lifts | `lifted_at` | 32 | 30 | 2025-04-18 | 2026-10-22 |
| Trip reports | `posted_at` (`hiked_on` alongside) | 1,402 | 542 | 2025-01-01 | 2026-12-30 |
| Draw records | `drawn_at` | 21 | 5 | 2025-04-09 | 2026-07-10 |
| Saved lists | `created_at` | 6 | 6 | 2025-01-11 | 2026-05-09 |
| Planned hikes | `created_at` | 16 | 16 | 2025-01-15 | 2026-07-12 |
| Permits (own) | `created_at` | 11 | 11 | 2025-04-12 | 2026-07-09 |
| Lottery applications | `submitted_at` | 7 | 4 | 2025-03-04 | 2026-07-02 |
| Notices | `created_at` | 148 | 89 | 2025-01-12 | 2026-07-11 |
| **All sources, deduplicated** | | 1,871 | **614** | 2025-01-01 | 2026-12-30 |

- **Coverage by date:** every month of the window has records (fewest: 20 distinct dates), and the longest stretch with no record is 3 days (2025-01-28 to 2025-01-30). 480 of the 614 dates fall on or before the dataset clock.
- **Excluded:** six winter road-closure versions issued in late 2024, and still in force on 2025-01-01, are listed as exclusions.
- **Provenance:** every record is synthetic. 20 are copied from the hand-written fixture and 1,851 were generated; none are real.

**Size against the proposal.** The dataset has 1,402 trip reports, against the proposal's "about 1,500". Maya's seed is 1,583,867 bytes (1.58 MB), against its "about 1–1.5 MB". Both are stated as delivered, and the seed loads in one request under the 2 MiB limit.

**Trip reports.**
- 1,402 reports by 123 authors: 596 posted the day of the hike, 485 the next day, and 264 two weeks or more later (up to 46 days).
- 695 pairs of reports on one segment disagree, within 14 days of each other and only on different hike days.
- Of 234 winter reports, 198 come from the state park and the open space.

**Consistency and realism checks.** `tests/consistency.cjs` and `tests/realism.cjs` are written independently of the generator. The generator runs both before writing, and the business tests run them on the delivered files. Each of the 26 realism rules also fires on a deliberately bad copy with one mutation. The rules cover:
- times and hours: fixed clock times, constant delays, posting and waking hours, posts before a hike could have ended, plan start times, alert hours, and daylight;
- dates and words: day, weekday, holiday and season words;
- conditions: snow by elevation, same-day contradictions, and text against tags;
- records: counters, fees, quotas and caps, names, real places, winter areas, school days and days off;
- repetition and spread (below).

On the delivered dataset:

- **Text:**
  - no two report texts are identical;
  - no pair shares 80% or more of its word 5-grams; the highest overlap is 0.467;
  - 229 of 982,101 report pairs (0.0233%) share 20% or more, against a limit of 0.05%.
- **Repeated sentences:** the most repeated sentence (clock times read as #T, other numbers as #) is in 11 of 1,402 reports, against a limit of 28 (2%).
- **Posting hours:** every hour from 07:00 to 22:59 has reports. The busiest, 21:00, holds 156 of the 1,394 generated reports, against a limit of 15%.

The ten most repeated sentences and the hour histogram are in [coverage.json](ridgelog/coverage.json).

**Clock cutoff.** Every read and write goes through `catalog.visible(data, ctx.virtual_now)`. A record dated after the clock is absent from lists, counts and search, and is `not_found` by ID, including for writes. It appears when the clock reaches it, with nothing written. Moving the clock with `env.advance_time` or an event changes no stored record. The dataset demo checks this at three clocks. The business tests load the smoke fixtures and the dataset at earlier clocks and check that no tool shows anything dated later.

## Web page

`1506685` adds the web page that the approval note requires.

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. Each page follows the product a hiker would use for that job, under Ridgelog's own name, mark and colours:
  - the trail page with its stats, alerts dialog, Conditions and Reports, and lists, as on AllTrails;
  - current conditions grouped by alert type, as on the NPS page;
  - the permit page with its availability panel and calendar, Fees & Cancellations, the reservation, and the lottery's Important Dates, as on Recreation.gov.

  Times kept each record's own offset until the [update of 2026-12-01](#web-page-update-2026-12-01); dates such as `hiked_on` stay calendar dates.
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once. Remove, Delete, Cancel, Decline and Withdraw ask to confirm. Ridgelog's refusals are shown in plain words in the form that caused them. Under a read-only policy the write controls are hidden and the Host refuses write tools.
- **Judgement calls.**
  - No tool returns the run's clock. The page shows the records' own times (in the account's time zone since the update below), and its calendar opens on the month of the newest trail report.
  - A hold, or an award without a response, stays actionable after its time has run out, so Ridgelog's `hold_expired` or `award_lapsed` is shown. Moving the run's clock changes its version. Since `8aeb65e` an open page redraws within a few seconds, as Refresh would, and Confirm then shows the refusal; a click sent before the redraw is reported as a conflict.
  - The dataset's policies allow all 35 tools in both profiles, so the browser test sets its read-only policy through Infra.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`, for Maya's household or (`--account arjun`) Arjun's own account.
- **Evidence.** [`ridgelog/evidence/README.md`](ridgelog/evidence/README.md) follows `docs/submission-evidence.md` §1:
  - the implementation identifiers and an evidence index;
  - an ordered sequence of action, expected and observed result for each step, with a screenshot;
  - the reference screenshots, each beside the matching Ridgelog screens, with where each came from.

  The AllTrails trail pages, NPS and Recreation.gov pages are public and were captured signed out on 2026-11-30. The AllTrails Help article on lists stands in for the Saved lists screen as qualitative context only. The contributor has a free AllTrails account (signed in from 2026-12-01), so that screen can be captured. The layout comparison keeps the Saved lists pair N/A this round: the reviewer's suggestion to measure it as a tenth pair is part of the open point-1 question ([comment 7395167556](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556)), and the pair follows that answer ([Layout update](#layout-update-2026-12-02)).
- **Outcomes by layer.** GUI: 90 browser checks at `1506685`, 99 at `5ae7fa8` and `1f2e112`, and 166 at `eef0881`, on both Node versions and in installed Chrome; the layout comparison scores 0.77 over 9 page pairs at `eef0881` (0.73 at `1f2e112`). MCP: the verifier's 53 checks, the walkthrough's 69 and the dataset demo's 39. Business: 61 tests.

## Web page update (2026-12-01)

No reviewer has asked for this update. On 2026-11-30 the reviewer's re-review of two sibling Apps, Kinodex ([#226](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226)) and Tidepool ([#216](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/216)), asked for four changes to their pages:

- times shown in UTC or in several time zones at once;
- internal IDs on the page, including IDs inside notice texts;
- initials blocks in place of images;
- a `contribution/gui.json` whose top level did not match its `pale.web` extension.

`5ae7fa8` makes the same changes to Ridgelog before its own review asks for them. No tool, schema, business rule or data changed: the package change is `gui/src/app.js`, `tests/browser.cjs`, `contribution/gui.json` and the two READMEs.

- **Times in the account's time zone.** Every instant on the page is shown in America/Los_Angeles, in one format: `Jul 14, 2026, 6:55 PM PDT`. This holds whatever offset the record carries and whatever zone the browser is in.
  - Why that zone: Ridgelog's account read (`ridgelog.account.get`) carries no time zone, so the page uses the zone the evaluation dataset declares (`time_zone` in `data/evaluation/dataset.json`), which every area also declares.
  - Wall-clock times on a calendar date now carry the zone's abbreviation on that date: entry hours, entry windows (`8:00–9:00 AM PDT`), planned start and turnaround times, and released entries.
  - A permit type's entry-hour table and its cancellation deadline carry the abbreviation in force across its season. Every season runs from May to mid-October, so it is PDT; the deadline read "(by 11:59 PM local time)".
  - Before: `ran out at Jul 15, 9:15 AM PDT` (no year) became `ran out at Jul 15, 2026, 9:15 AM PDT`, and `start 8:00 AM, turn around by 10:30 AM` became `start 8:00 AM PDT, turn around by 10:30 AM PDT`.
  - The raw ISO tooltips on times are gone. The lottery's Important Dates are dates in the account zone, and the award deadline's time is shown.
- **No internal IDs on the page.**
  - Ridgelog's notice texts come from templates (`src/events.cjs`) that name the alert or the application by ID and write dates and times as stored. The page now shows the alert's version without its ID, the application without its ID, dates as dates and times in the account zone. For example, `Closure (alert al-surf-2025-01-12, version 1) …` became `Closure (version 1) …`, `your application app-60b2cac71da3 was awarded. Accept it by 2025-04-23T23:59:00-07:00` became `your application was awarded. Accept it by Apr 23, 2025, 11:59 PM PDT`, and `on 2025-07-19 at 04:00` became `on Sat, Jul 19, 2025, 4:00 AM PDT`. The stored notices are unchanged; all 194 notices in the two evaluation seeds render without an ID.
  - Plan warnings and the affected-permit banner no longer name the alert's ID.
  - The header's `Account ridgelog-arjun` became `Your account`, and the permit page's `Permit permit-…` row is gone.
  - The two messages that named the account holder's account ID now name only the person or "another account".
  - Error boxes no longer carry Ridgelog's raw detail as a tooltip: it held IDs and stored times.
  - The browser test scans every step's visible text, labels, placeholders, tooltips, options and text-input values for any Ridgelog ID (every ID begins with its record kind: `trail-`, `seg-`, `al-`, `permit-`, `app-`, `person-` and so on). The same scan looks for UTC, raw ISO times and clock times without PST or PDT.
  - Result: 79 page states and 223 shown times, 0 hits, on both Node versions ([report](ridgelog/evidence/report.json), `visible_scan`).
- **The `contribution/gui.json` top level.** It now reads `status: "implemented"`, `surface_id: "ridgelog-web"`, `audience: ["reviewer"]` and `entrypoint: {"kind": "local_web", "location": "#example"}`. This is the only shape the runtime accepts with `implemented`:
  - `runtime/core/contribution.cjs:50` requires every top-level audience to be `reviewer`; `["agent"]` and `["agent","reviewer"]` both fail the verifier with "Reference GUI is reviewer-only";
  - line 52 requires that entrypoint.
  - The upstream Mail example has the same shape. The `pale.web` extension keeps its `agent` and `user` audience.
- **Drawn avatars.** Where AllTrails shows a member's photo, the account holder in the header and each trip-report author had initials. They now have a small drawn picture: a portrait, a landscape or an emblem, picked from a hash of the person's ID and drawn in the constructed stylesheet.
- **Evidence.** The browser acceptance now has 99 checks over 79 steps in 19 sequences, on both Node versions ([evidence index](ridgelog/evidence/README.md)).
  - Two assertions that quoted old text were updated: the year-less expired-hold time, and the forbidden-cancel message that named the account ID.
  - The new N1 covers:
    - the notices after the Labor Day draw: every time against `ridgelog.notices.list`, and the award deadline and an alert notice without IDs;
    - the Hollis entry-hour table and a day's entry windows;
    - a day-use lottery's entry hour and closing time, in a run at 2026-03-15.
  - The new test fails on the previous `app.js`.
  - MCP and business results are unchanged: the verifier's 53 checks, the walkthrough's 69, the dataset demo's 39 and 61 business tests.

## Layout update (2026-12-02)

On 2026-12-02 the assigned Track reviewer, Jasonya, posted a [note on the web interface](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7330145788). The same note went to every environment under their review, and it asks for four things:
- a page that looks like the product it models;
- a measured comparison with `pale-env:gui-layout-compare`;
- the outputs in `apps/<app>/evidence/layout/`;
- each pair's score in the evidence index.

Three package commits answer it. No tool, schema, business rule or record changed.

- **`eaaf5f1`: the pages.** It changes `gui/src/app.js`, `tests/browser.cjs` and the two READMEs.
  - **Header:** one 64 px row holding the name, search, sections, account and Refresh, as on AllTrails. The status line floats at the bottom left of the window. A refusal shown in the form that caused it is not repeated there, and the idle "Up to date." fades.
  - **Trail page:** under the tabs, a drawn band where AllTrails shows photos and a map. It holds an illustration whose near ridge follows the trail's elevation profile, the elevation profile itself, and a route sketch laid out from the segments' junctions and lengths. Ridgelog's tools return no photographs or coordinates, so all three are drawn on `<canvas>` from the records and are not to scale.
  - **Overview:** the stats and description, with "Along the trail" beside them (the trailheads, water sources and high point, by mile, in place of AllTrails' Top sights), then full-width sections for the segments, Getting there and permits. The right-hand column of trailheads, water and permits is gone.
  - **Conditions tab:** the current alerts, then three cards across, as in AllTrails' Conditions section: each segment's latest reported conditions, the water sources, and the trailhead roads.
  - **Tabs:** a tab other than Overview opens scrolled to the tab bar, as AllTrails' tabs jump to their section.
  - **Current Conditions:** a band under the header with the area's name, agency and sections, as a park's band on NPS. "Alert locations" now sits beside a schematic map of the area's segments, with covered segments dashed in the alert's colour, detour routes dotted and covered trailheads ringed. The group headings read "Advisories", not "Advisorys".
  - **Content column:** the trail, Conditions and Ridgelog's own pages use AllTrails' and NPS's 1120 px content column; the permit and lottery pages keep 1280 px.
  - **Fix of a bug that predates this round:** the Overview of a trail whose high point lies inside a segment, not at a junction, failed with "Cannot read properties of null". Three trails of the evaluation dataset have no high-point junction: the Cutoff Trail, the Ashby Divide Traverse and the Granite–Copper Loop. The same code is in `5ae7fa8`. Before the commit, a sweep opened every trail's Overview, Conditions and Reports tabs and every area's Current Conditions at 1360, 1280, 1245 and 390 px wide: 282 page states, with no error status and no horizontal scroll.
  - **Browser test:**
    - one selector changed, the conditions row's;
    - steps `w1-02` and `w2-reports-03` now save a whole-page picture, because the drawn band moved their content below a 900 px window;
    - no assertion changed.
- **`9319755`: the layout comparison** in `apps/ridgelog/evidence/layout/` ([README](../../apps/ridgelog/evidence/layout/README.md), [report page](../../apps/ridgelog/evidence/layout/report/index.html)). The skill places it inside the App package, so the package hash changes again; the verifier and the CI job accept it. It holds:
  - the facts of both sides;
  - the comparison text;
  - the report page with its pictures;
  - the facts and scores of `5ae7fa8` against the same reference;
  - the two capture helpers.
- **`1f2e112`: the limitations** in `app.json` and the README now say that the page's pictures are drawn from the records and are not to scale.

**Scores.** The skill measured nine page pairs in headless Google Chrome at 1360×900. A pair is the reference page in the state a reference screenshot shows, and the Ridgelog page in the same state. The skill scores the structure each browser laid out (top bar, columns, content column, cards, list rows, picture share), from 0 to 1. The run passes when every requested pair is scored and the average reaches 0.5.

| Pair | Reference | `5ae7fa8` | `eaaf5f1` |
| --- | --- | ---: | ---: |
| trail | AllTrails trail page | 0.48 | 0.82 |
| alerts-dialog | AllTrails, the Alerts dialog open | 0.45 | 0.82 |
| conditions | AllTrails trail page (Conditions is an anchor on it) | 0.35 | 0.80 |
| reviews | AllTrails trail page (Reviews is an anchor on it) | 0.42 | 0.52 |
| nps | NPS Yosemite Current Conditions | 0.46 | 0.78 |
| lottery | Recreation.gov Mt. Whitney | 0.81 | 0.80 |
| permit | Recreation.gov Desolation Wilderness | 0.76 | 0.75 |
| permit-availability | The same, with a zone and group chosen | 0.76 | 0.75 |
| fees | The same, Fees & Cancellations | 0.53 | 0.52 |
| **Average, 9 pairs** | | 0.56 | **0.73, pass** |

- **Conditions and Reviews are scored pairs.** The skill makes a pair N/A only when the original "cannot show [the step] without a real purchase or sign-in". AllTrails shows both sections publicly, as anchors of the trail page, so their reference is the whole trail page. For context only, the other seven pairs average 0.75 (0.61 before).
- **Reviews scores 0.52** because Ridgelog keeps the layout of AllTrails' own Reviews section: the rating summary on the left and the reports on the right. Against the top of the trail page, that second column costs two structure rows. Stacking the summary above the list would score 0.65, but would move away from AllTrails' layout of that section.
- **The Recreation.gov pairs moved by 0.01** because the header went from 138 px to 64 px, against their 104 px.

**References.**
- **NPS and Recreation.gov:** live, signed out, measured 2026-12-02 at 00:56 UTC.
- **AllTrails:** AllTrails serves a bot check to scripted browsers, so the contributor saved the trail page as loaded, and with its Alerts dialog open, as MHTML on 2026-12-02 at 00:49 UTC.
  - They were saved by hand in the contributor's Brave browser (Chromium), signed in to a free AllTrails account, so the MHTML files are not published. Brave's Shields may have removed ad slots from them.
  - The report's pictures have the AllTrails account area blurred. They also blur the reviewers' names on the Recreation.gov Fees page and, since 2026-12-04, every third-party photo, map and illustration ([Review update](#review-update-2026-12-04)).
  - The four AllTrails states were also measured live in the contributor's own Brave browser on 2026-12-01. The facts agree, and every score is within 0.01.

**N/A pairs:**
- W3 save to a list: N/A this round. The contributor has a free AllTrails account, so the screen can be captured; the tenth pair waits on the open point-1 question ([comment 7395167556](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556)).
- W3 planned hikes and A1: no matching reference page.
- Recreation.gov's signed-in steps: the reservation, change and cancellation, lottery application and award.

The [layout README](../../apps/ridgelog/evidence/layout/README.md) gives the reason for each, the commands, the capture dates and the worst rows of every pair.

## Review update (2026-12-04)

On 2026-12-03 the assigned Track reviewer, Jasonya, posted a [check of `8e588a4`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395035835). Point 1 asks that the App mirror one product. It waits for the reviewer's answer to [a question](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395167556), so nothing in this round changes which product a page follows. Points 2 to 6 and the reviewer's two notes are answered by `d0dc07d`, the merge `5336917` and `9af9717`; `8aeb65e`, `09042d0` and `eef0881` then close gaps that self-checks of the page found (below). No tool, schema, business rule or record changed; `contribution/assets.catalog.json` gains an extension that names the pictures.

- **Point 2: Agent calls per page, and a loading state.** A page now reads only the places it names. A trail page reads its own trail, and, for an alert that covers a segment of another trail, one trail that carries that segment (`trails.search` by segment, then `trails.get`). Trailhead and zone names come from one `areas.get`. The same read is sent once while a page is built. Calls on the evaluation dataset at its clock:

  | Page | `1f2e112` | `eef0881` |
  | --- | ---: | ---: |
  | Trail page, Overview / Conditions / Reports / Permits | 29 / 30 / 31 / 29 | 10 / 11 / 10 / 10 |
  | Current Conditions, Larkspur Wilderness | 26 | 15 |
  | Planned hikes | 40 | 14 (one `trails.get` per trail the hikes use) |
  | Plan a hike / a plan being edited | 26 / 27 | 4 / 5 |
  | Every other page | 3 to 6 | 3 to 7 |

  Both columns come from one probe in installed Chrome, which opens each page in turn and counts its Agent calls (from `8aeb65e`, not the page's own 3-second re-read); sequence C1 counts the same pages within the test run, after its writes. A day-use permit page reads its area once more, for the names of the trails in its band of pictures (7). While a page loads, its section is highlighted at once, the status line says "Loading…" and a bar runs under the header. Moving to another page replaces the old one with a loading state; another tab or month of the same page dims it. A page that cannot be read shows the reason and Retry, under navigation drawn from the page's own list. A page re-read in place keeps what it showed, and the status line shows the failure instead of "Up to date.". Sequences C1 (calls against a bound read through MCP, no read twice, covered places named as in the catalog) and L1 (calls held back, then failed) check this. Two visible changes on Current Conditions come with it. Its map now draws the trails the alerts cover, plus a trail from each covered trailhead, instead of every trail in the area. "Alert locations" gives each trail the number of distinct alerts on its segments; it used to count covered segments against the first trail by name, so the Ashby Divide Traverse read 7 alerts where 3 alerts cover it.
- **Point 3: "Create list" with an empty name.** The name box is required. An empty or blank name sends nothing, and the page says "Give the list a name first." beside the box and on the status line. The Save dialog and Rename work the same way (V1).
- **Point 4: the README** says the App has a business web page, links this report, the GUI evidence index and the layout README, and records A4 as done with the demo's measured request.
- **Point 5: the `duplicate_party` refusal** names the household's permit that holds the night, read from the permit Ridgelog names: "Your household already has a permit for that night: Copper Lakes, Fri, Jul 17, 2026, 1 night (Larkspur Wilderness overnight permit, confirmed). Only one active permit per night is allowed, so Granite Basin can't be booked for it." A refusal shown in its form is scrolled into view, so W4-BOOK step 6's screenshot shows it. Since `eef0881` the change form says the same when a change would move a permit onto a night another permit holds: Ridgelog's preview gives only the code, so the page finds that permit (W4-BOOK step 7, checked against Ridgelog's own refusal of the change).
- **Point 6: a binding person with no history** is a stated limitation. No Agent tool lists the people in a run's binding, so the forms offer the household and the people named on the account's permits and applications. On the smoke fixture Arjun Raman can be named through MCP (`ridgelog.permits.confirm`) but not chosen in the page form. A tool that lists the binding would change the approved contracts.
- **The reviewer's note on the Recreation.gov pairs' pictures.** `main` at `4d815e7`, merged into the branch, gives the Web Host file routes (`root`, `icon`). The page's pictures are now original drawings, SVG files written by `dev/build-pictures.cjs` from the records: 259 pictures and their index, byte-identical on a rerun.
  - **Trails:** each trail has its landscape, whose near ridge is its elevation profile, a closer view and its elevation profile, in the scenery of its area.
  - **Places and people:** each area and overnight zone has a picture, and each person has a small one.
  - **Where they appear:** in AllTrails' gallery, on Explore and Lists, in a band of three on the permit and lottery pages as on Recreation.gov, and under Current Conditions' alerts as NPS shows a view of the park.
  - **Still drawn on the page:** the route sketch and the alert map, because they show today's alerts. A record without a file falls back to the page's own drawing.
  - **Check:** I1 checks every page with pictures: each is an image file that loads, with alt text from the record, and no two trails share a drawing.
- **The favicon.** The page declares `gui/favicon.svg` (`icon` in `contribution/gui.json`). The browser acceptance now also runs in installed Google Chrome, which asks for an icon: 166 checks, no console message.
- **Lessons applied in the same batch:**
  - an unknown address shows Not found;
  - dialogs fit the window at 1360×900 and 390×844 (P1);
  - the Host's timeout and busy answers are shown in plain words;
  - every published reference picture has its third-party photos, maps and illustrations blurred by `apps/ridgelog/evidence/layout/capture/blur.py`: the layout report's nine, and seven of the evidence's fifteen screenshots (the other eight show none);
  - the hand-saved AllTrails pages are recorded as saved in the contributor's Brave browser.

**Changes made elsewhere, and the test (`8aeb65e`, `09042d0`, `eef0881`).** A self-check of `9af9717` before resubmitting found four gaps. `8aeb65e` closes them, and `09042d0` refines its screenshots; no tool, schema, business rule or record changed.

- **An open page follows changes made elsewhere.** While idle, the page asks Ridgelog every 3 seconds, and when the window regains focus, whether the run changed: one `ridgelog.notices.list` with `limit: 1`, whose version it compares with the version the page was drawn from. A change by the assistant, an agency update or time passing redraws the page in place, with the scroll position, the focused control and open disclosures kept. The page waits while a dialog is open, a form field has focus or has been changed, or a write or load runs.
  - **A failed check** keeps the page, and the status line says the check failed instead of "Up to date." until a check succeeds. A refusal the user caused stays on the line.
  - **Sequence R1** renames a list through MCP and waits for the open Lists page to show it with no click, with the scroll position and focus kept. It then fails every check and lets them through again.
  - **W4-CHANGE step 3** now shows the agency alert arriving on the open permit page with no click.
  - **The steps that show a stale write being refused** (W3's rename, S1 and W4-EXPIRY) hold the re-read back, as if the write raced the other change, and say so.
- **Reads are retried.** A read that Ridgelog does not answer in time, or answers busy, or whose connection drops, is sent twice more (after 0.4 and 1.2 seconds) before the page shows the failure. A write is sent once; after a lost response the user's retry resends the same request ID. R1 fails one read once and checks that the page renders without an error.
- **Empty values.** Every step of the test is also scanned for "null", "undefined", "NaN" and "[object Object]" where a value belongs, and for a control, heading or picture with nothing to name it: 133 page states, 0 hits.
- **Screenshots.** The permit pages' band of pictures pushed seven steps' results below a 900 px window. `8aeb65e` saved whole-page pictures for them, where the floating status line covered part of a label. In `09042d0` each of these steps saves a picture cut to the part that holds its claim: the page scrolls the claim into view, and the picture runs from the top of the window to the claim's lower edge, so the status line is not in it. Each step checks that its claim lies inside the picture and that no status line is in it (7 checks).
  - `w4-book-01`, `s4-03` and `s5-02`: the Available Permits panel;
  - `n1-02` and `n1-03`: the entry hours and the day's entry windows;
  - `n1-04`: the Calder Peak lottery the step checks;
  - `w-more-11`: the step now opens "Past lotteries", where the declined award is listed.
- **Checked again (`eef0881`).** An independent check of `09042d0` found a day-use lottery application whose line left an empty slot between separators ("Submitted … · · group of 3") and an answered award still saying "Accept by". The line now names the entry hour, an answered award says when it was accepted or declined, and lines whose parts can be missing are built from the parts that exist. Every step of the test is now also scanned for empty slots ("· ·", a leading or trailing "·", ": ,", "()"): N1 step 4 and W4-LOTTERY step 7 check the lottery lines. An address with no record ID shows Not found (S3 step 4), and L1 step 6 reports the status line during the failure.

The browser acceptance now has 166 checks over 133 steps in 25 sequences, on Node 22 and 18 in Chromium and in installed Google Chrome 158.0.8127.108, with no unexpected console message.

**Layout, measured again on `9af9717` and `eef0881` (history: drawn pictures; the current measurement is in the revision below).** 0.77 over 9 pairs, a pass (0.73 at `1f2e112`).

| Pair | `5ae7fa8` | `1f2e112` | `eef0881` |
| --- | ---: | ---: | ---: |
| trail | 0.48 | 0.82 | 0.86 |
| alerts-dialog | 0.45 | 0.82 | 0.86 |
| conditions | 0.35 | 0.80 | 0.80 |
| reviews | 0.42 | 0.52 | 0.52 |
| nps | 0.46 | 0.78 | 0.78 |
| lottery | 0.81 | 0.80 | 0.91 |
| permit | 0.76 | 0.75 | 0.82 |
| permit-availability | 0.76 | 0.75 | 0.83 |
| fees | 0.53 | 0.52 | 0.58 |
| **Average** | 0.56 | 0.73 | **0.77** |

The pictures account for the change: the permit and lottery pairs gained the band of three, and the trail pairs' picture share now matches AllTrails'. The candidate facts were measured on the working tree of package `9af9717` and measured again on commit `eef0881`: byte-identical (`cmp`, Host ports normalised); step 3 reruns byte-identical. The references were measured again on 2026-12-04 through Playwright 1.56.0, the version the skill and CI pin (first through 1.65.2). AllTrails and NPS are byte-identical. The four live Recreation.gov states differ only in page height, by 1 to 7 px, which no score uses. `reference.json` holds the 1.56.0 facts, and the report keeps its blurred pictures from the first measurement.

**GUI work added after the plan's approval**, against the approval baseline (`ebffaa8`, approved 2026-11-29, whose note requires a business web page):
- `1506685`: the web page and its browser acceptance (approval note).
- `5ae7fa8`: times in the account zone and no internal IDs on the page (applied from the reviewer's review of two sibling Apps, 2026-11-30).
- `eaaf5f1`, `9319755`, `1f2e112`: the layout of the trail, Conditions and Current Conditions pages, and the layout comparison (the reviewer's [note of 2026-12-02](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7330145788)).
- `d0dc07d`, `5336917`, `9af9717`: reads, loading, list names, the refusal wording, pictures, icon and blurred references (the reviewer's [check of 2026-12-03](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7395035835)).
- `8aeb65e`: an open page follows changes made elsewhere, read retries, the empty-value scan and whole-page screenshots (a self-check before resubmitting).
- `09042d0`: screenshots cut to their claim, and the references measured again through Playwright 1.56.0 (the same self-check).
- `eef0881`: the lottery line, the change form's naming of the blocking permit, Not found for an empty ID and the empty-slot scan (an independent check before resubmitting).

## Plan and implementation

Everything in the plan is implemented:
- 35 Agent operations (19 reads, 16 writes) and the five incoming events;
- the state and lifecycle rules;
- the smoke fixture for Maya's household, and task data for Arjun's own account;
- evidence for the three example requests;
- the evaluation dataset with its generator, coverage report and demo.

The README has the operation list, the rules, the event payloads and the data a Task can use for each workflow.

Where the implementation adds to the plan's wording:

- **A second account** is a second run (A1), and `duplicate_party` has one key (A2).
- **The change fee.** The proposal says an affected permit changes "at no charge", which implies a normal change has a charge, but leaves the amount open. This build charges the $6 reservation fee again; added people pay the per-person fee and removed people are refunded it.
- **The change window** counts calendar days in the area's time zone. A permit can be changed, and cancelled with the per-person fee refunded, while the local date is on or before the entry date minus two days; `changeable_until` shows when the window closes.
- **The clock** follows the proposal, with C1–C3 and the strict exceptions [above](#clock-rules-c1c3).
- **Search** is case- and accent-insensitive, and each query word must match the start of a word. There is no ranking or stemming.
- **Writes** that change an existing object take it as `id` and the fields to change as `patch`, and every write returns a receipt naming the object and its new object version.

## Package boundary

The package imports only Node built-ins and its own files. `service.cjs` is the provided launcher; nothing under `src/` loads the runtime. The optional diagnostics adapter carries IDs and counts only and cannot change business results. `tests/schema-validator.cjs` is a byte-identical copy of the public `runtime/contracts/schema-validator.cjs`. The walkthrough, the dataset demo, the web launcher and the browser test find the runtime in the checkout, or through `PALE_RUNTIME_ROOT`. Against `main` at `4d815e7`, which the branch merges, the PR adds only `apps/ridgelog/`, this report and its folder, and the proposal; no registry or runtime file is changed. The package is 9,064,981 bytes of tracked files in 367 files: mostly the two evaluation seeds, the layout evidence in `evidence/layout/`, which the layout skill places inside the App package (facts, comparison text and the report page's pictures; nothing in it is loaded by the App), and the page's 259 pictures with their index in `gui/public/pictures/`. The web page runs on the public Web Host of `main`; `tests/browser.cjs` is the only file that needs Playwright, the repository's pinned browser-test dependency.

## Data and licence

`fixtures/minimal.json` holds Maya Raman's household and the Larkspur, Granite Basin, Copper Lakes and Hollis Falls records the three example requests describe. `examples/task-data/` holds Arjun Raman's own account for the separate run (A1). `dev/build-fixtures.cjs` rebuilds both. `data/evaluation/` holds the 2025–2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs` from hand-written outlines in `dev/dataset/` and a fixed random seed.

All areas, trails, trailheads, agencies, members, household people and texts are invented; nothing was crawled, copied or adapted from real trip reports, alerts or permit systems. Provenance is in `contribution/dataset.json` and each seed's `dataset.json`. The page's pictures and icon are original drawings: SVG files that `dev/build-pictures.cjs` draws from the synthetic records (named in `contribution/assets.catalog.json`); nothing is downloaded or copied, and there are no runtime media assets. The reference screenshots under `ridgelog/evidence/` are captures of public pages, used only to compare layouts; the evidence index says where each came from. The layout report's pictures in `apps/ridgelog/evidence/layout/report/` are captures of the same public pages and of Ridgelog's own pages, also used only to compare layouts; in them the AllTrails account area, the reviewers' names on the Recreation.gov Fees page and every third-party photo, map and illustration are blurred, and so are the photos, maps and illustrations in the reference screenshots under `ridgelog/evidence/` (`apps/ridgelog/evidence/layout/capture/blur.py`). Code and fixtures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `ridgelog/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. No other report was edited.

## Not claimed, and what remains

- No agent trials or model runs.
- The layout score measures page structure against the reference pages; it is not acceptance, and it does not compare text, pictures or behaviour.
- The web page is local and single-account (the loopback Host binds one run); there is no reviewer console.
- Point 1 of the review of 2026-12-03 (one product for every page) waits for the reviewer's answer; the pages still follow AllTrails, NPS and Recreation.gov by workflow, as the approved proposal names them.
- No production deployment, payments or external bookings.
- Remaining:
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`); the fork's workflow run awaits maintainer approval;
  - human review of realism, including the generated dataset, and of the invented areas, trails and names.
