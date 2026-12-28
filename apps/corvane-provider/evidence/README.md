# Evidence index

The evidence for the Corvane provider portal: how to produce it, which file shows what, and which test and read-back stands behind each screenshot. The copies under review are committed in this folder. `runs/` holds the output of every command on Node 22 and on Node 18, and `browser/` holds the browser reports with their screenshots.

They were produced on 2026-12-15 from commit `c12055fd`. That commit merges upstream `main` (`ee1be4bf`) into the App's last code commit `b6ff967c`; the App's files are the same in both. Later commits change only this folder and two sentences of the App's `README.md` that say where the evidence is kept. `runs/commands.txt` lists every command of that run with its exit code; local paths in it are replaced by names in angle brackets.

## Produce the evidence

From the repository root, after `npm ci` and `npx playwright install chromium`:

```sh
mkdir -p .artifacts/corvane-provider
npm run app:verify -- --app apps/corvane-provider --output .artifacts/corvane-provider.json
node --test apps/corvane-provider/tests/business.test.cjs > .artifacts/corvane-provider/business.tap
node apps/corvane-provider/tools/check-dataset.cjs > .artifacts/corvane-provider/check-dataset.txt
node apps/corvane-provider/tests/mcp.cjs
node apps/corvane-provider/tests/browser.cjs
node runtime/build-contracts.cjs --check
```

These are the six commands of the full check (`README.md`), with their output kept. They run on Node 18 and on Node 22; the first three also run from a clean checkout.

The evidence run added the dataset tools, the App's example and the commands of the required CI checks, run locally because workflow runs on a fork PR wait for a maintainer's approval:

```sh
node apps/corvane-provider/tools/build-dataset.cjs --check
node apps/corvane-provider/tools/build-tools.cjs --check
node apps/corvane-provider/tools/coverage-report.cjs
(cd apps/corvane-provider && node examples/run.cjs)
# public-runtime (Node 22 and Node 18), with BASE_SHA = ee1be4bf
node runtime/ci/select-apps.cjs . "$BASE_SHA"
npm test
node runtime/ci/verify-submissions.cjs . .artifacts/submissions "$BASE_SHA"
# base-runtime-compatibility (Node 22): the base revision's validator on a clean checkout of the candidate
node <base checkout>/runtime/ci/verify-submissions.cjs <clean candidate checkout> <output folder> "$BASE_SHA"
# business-web (Node 22)
npm run test:web
npm run test:web:browser
```

## Versions

| Item | Value |
| --- | --- |
| App | `corvane-provider` 1.0.0, Core API 1.2.0, with the runtime and Web Host of the same commit |
| Commit under test | `c12055fdb54c9d877856370a004fc84e394ddf73`: upstream `main` `ee1be4bf` merged into `b6ff967c`, App files unchanged by the merge. The public verifier gives the package SHA-256 `479b2526c4267666119d261bf1d75d4a394e38819a6997f1f72b88c0d8f4515f` at this commit; this folder, added later, is part of the package, so the hash of a later commit differs |
| Base for the CI-equivalent checks | upstream `main` `ee1be4bf7f991443a531f49180a6b27f900ba746` |
| Node | 22.22.2 and 18.20.8 |
| Browser | Chromium 141.0.7390.37, headless, from Playwright 1.56.1 as pinned in `package-lock.json`; each browser report names the version it ran |
| Viewport | 1280 × 900; full-page screenshots, animations disabled |
| Browser locale and time zone | `en-US`, `Pacific/Kiritimati`: far from the practice's zone, so a page that used the browser's clock would show the wrong day |
| Practice account | Quellwood Family Dental, account `quellwood-dental`, portal user `person-rhea` (`fixtures/binding.json`); all synthetic |
| Runs | Host run `browser` for the browser tests and run `mcp` for the MCP script, each in a new temporary state folder; access profile `sandbox` unless a test names `scenario` |
| Delivered dataset | `data/corvane-2025-2026.seed.json`, SHA-256 `c772fe3ead2181ceea7fd2bc77ee522f472061cd66042d37e4d0ce710f3efa3f`, loaded with `virtual_now` `2026-12-31T18:00:00-07:00` |

## Reports

| Report | File | What it holds |
| --- | --- | --- |
`<node>` is `node-22.22.2` or `node-18.20.8`.

| Report | File | What it holds |
| --- | --- | --- |
| Public verifier | `runs/<node>/app-verify.json` | The platform's fixed checks over real MCP: permissions, schemas, loading, events and their retries, separate runs, reset, persistence; the package hash |
| Business tests | `runs/<node>/business.tap` | Every business test by name: T01-T17 and T19, the default rules, the 12 cases, each operation and event called once |
| Dataset check | `runs/<node>/check-dataset.txt`, `build-dataset-check.txt`, `coverage-report.txt` | One line per check of `tools/check-dataset.cjs`; the rebuild compared byte for byte; the coverage report |
| Real MCP | `runs/<node>/mcp/report.json`, and `mcp.txt` for what the script printed | One entry per step of `tests/mcp.cjs`, each with the IDs used, the receipts and versions returned, and the call times |
| Browser | `browser/<mode>/report.json` for `replay`, `real` and `dataset` (Node 22, beside its screenshots); `runs/node-18.20.8/browser/<mode>/report.json` | Per test: its checks, the screenshots it took, and `records`, the request ID, answer and state version of each write the page sent and the receipt of each event, with the record read back over MCP |
| Interface files | `runs/<node>/contracts-check.txt`, `build-tools-check.txt` | `tools.json`, the event schema and the CloudEvents copies match the source |
| App example | `runs/<node>/app-example.txt` | `npm run example` in the App folder |
| Required CI checks, run locally | `runs/<node>/ci-select-apps.txt`, `ci-npm-test.txt`, `ci-verify-submissions.txt` and `submissions/`; `runs/base-runtime-compatibility/`; `runs/business-web/` | The steps of `public-runtime (22)` and `public-runtime (18)`, of `base-runtime-compatibility` and of `business-web` in `.github/workflows/app-validation.yml` |

Screenshots are in the folder of their mode. The sequences below are in `browser/dataset/`. The Node 18 run produced the same screenshots byte for byte, and the replay and real modes produce the same screenshots as each other, so one copy is kept.

## Results

| Check | Node 22.22.2 | Node 18.20.8 |
| --- | --- | --- |
| Business tests | 196 of 196 pass | 196 of 196 pass |
| Dataset: checks, rebuild, coverage report | 19 of 19 checks pass; the rebuild gives the same bytes (`c772fe3e…`) | the same |
| Real MCP (`tests/mcp.cjs`) | 17 of 17 checks pass | 17 of 17 |
| Browser, replay mode (page-state seed) | 76 pass, 1 skipped: a Practice-account test that runs in real mode only | the same |
| Browser, real mode (page-state seed) | 77 of 77 pass | 77 of 77 |
| Browser, dataset mode (delivered dataset) | 24 of 24 pass, 66 screenshots | 24 of 24 |
| Public verifier | passed | passed |
| Interface files, App example | match; the example runs | the same |
| `public-runtime`: `npm test`, `verify-submissions.cjs` | 22 of 22 stages pass; `corvane-provider: PASS` | the same |
| `base-runtime-compatibility` (base `ee1be4bf`) | `corvane-provider: PASS` | not run (the CI job uses Node 22) |
| `business-web`: Web Host tests and browser tests | 5 of 5; the GUI checks pass | not run (the CI job uses Node 22) |

Browser: Chromium 141.0.7390.37 headless from Playwright 1.56.1 in both runs.

Every browser test fails if the page throws an error or logs a console error that the test does not name with `t.allowConsole`. The tests that drop a call or expect a refusal name the error they expect, such as a failed request or a 401. In replay mode a test also fails if the page makes a business call that its scene does not hold. All passed, so no unexpected page error, console error or failed request occurred.

The command outputs in `runs/` end with the path where each command wrote its report, under `.artifacts/`. That folder is not committed; the copies are in `browser/` and in `runs/<node>/`.

**Checks on this PR.** The required checks `public-runtime (22)`, `public-runtime (18)` and `base-runtime-compatibility` run only after a maintainer approves the fork's workflow runs. Their steps passed locally on the commit under test (`runs/`). The browser tests and the MCP script are not part of CI; they run locally with the commands above. The LifePack experimental-example check fails for every PR that adds an App, because that example pins a hash of the whole `apps/` tree. It is not a required check, and its lock belongs to the example, not to this App.

## The six workflow pages

| Workflow | Page | Implemented, delivered dataset | Reference product | Layout |
| --- | --- | --- | --- | --- |
| W1 Find the patient | Patient search | `w1-02-family-on-the-subscriber-id.png` | No reference: Cigna's public guide for this step ("Access Patient Benefits, Eligibility, and ID Cards Online", listed 11/16/2022) gives the steps in text, with no screenshot | N/A, see below |
| W2 Eligibility and benefits | Benefits summary | `w2-03-benefits-first-network.png` | No reference, as for W1 | N/A |
| W3 Lookup, totals, history | Procedure lookup | `w3-01-lookup-ten-lines-four-answers.png` | [`reference/ref-w3-1…3`](reference/README.md): the Benefits tile, the lookup form and a result, from Cigna's procedure code lookup guide (October 2025) | N/A |
| W4 Estimates | Estimates | `w4-04-estimate-answered-after-refresh.png` | No reference: no public material found | N/A |
| W5 Claims | Claims | `w5-04-claim-processed-after-refresh.png` | [`reference/ref-w5-1…3`](reference/README.md): claims search, the claims found and a processed claim, from Cigna's claim reconsideration guide (June 2025) | N/A |
| W6 Messages, notices, details | Provider Services messages | `w6-04-reply-after-refresh.png` | No reference: no public material found | N/A |

Nothing in this package or its tests captures, saves or measures a page of any insurer's portal, public or not. A reference screenshot is qualitative only, marked "qualitative reference, not measured", and stands beside the implemented one with the intended differences explained. The App is not affiliated with or endorsed by Cigna. Screenshots from Cigna's public help material are third-party material: they are kept only as review evidence, each with its URL and date, and are not covered by the package's MIT license; no logo or text from them goes into the App. The pictures, their sources and dates, and what was blurred in them are listed in [`reference/README.md`](reference/README.md).

Intended differences from the two references:

- **W3 Lookup.** Cigna's lookup is entered by procedure code, with a diagnosis and a place of service, and answers each code under In-Network and Out-of-Network tabs. Ours is entered by plain procedure name and tooth, because the plans in this version are dental plans and no code set is reproduced, and it answers each line for the network chosen on the page. Both take up to ten lines and show the patient's share and the deductible left.
- **W5 Claims.** Cigna's claims page starts with a search by patient, claim number or TIN and lists the claims found. Ours serves one practice, so it lists that practice's claims with tabs by status. Ours also takes new claims, which the approved scope includes. The claim page shows the status, the claim's details and the payment in both.

**Layout: N/A for all six.** Every comparable page of the reference portal opens only under a clinic's account, which is for that clinic's own patients, and in the states compared it shows a real patient's record; we know of no public page or demo that shows a member's benefits without a sign-in. So no page of the reference portal can be measured in its compared state without a clinic's account and a real patient's record, and no layout run is made. The reference screenshots above are crops in help articles, which cannot stand in for a page in the measurement. The alternative proposed for the reviewer's agreement is this index: the implemented screenshots, the ordered sequences below, each step tied to a browser test and to the state read back over MCP.

Intended differences from a real insurer's portal: our own brand and plain procedure names instead of procedure codes; no sign-in, dashboard or banners; no page names the network a provider is in; every error is shown on the page.

## Workflow sequences

Each workflow runs on the delivered dataset in `tests/browser/dataset-verification.cjs` (W1-W3) and `tests/browser/dataset-workflows.cjs` (W4-W6), one test for the main path and one for the error paths, named "Dataset W*n*, ..." in the report. At every step of a sequence, before its screenshot, each value the page shows (each element with `data-field`) is compared with the value at its path in the answer of the same read, made again by the test over a separate Agent MCP connection (`tests/browser/support/dataset.cjs`, `step`); the report lists these checks with their counts. The five steps whose page shows no value from a read (w1-01, w1-07, w2-10, w6-01 and w6-08: an empty form, refusals and an unknown thread) are checked to show none. Writes are sent from the pages, and Corvane's side arrives as events through Infra's `env.apply_event`, shown after Refresh. The "Read back" column names what the test reads over MCP after the step, and the `records` of the test keep the receipts.

### W1 Find the patient

| # | Step | Screenshot | Read back over MCP |
| --- | --- | --- | --- |
| 1 | Start: Patient search offers two ways to search and lists no member | `w1-01-patient-search.png` | |
| 2 | Member ID m-1040 (the subscriber) with 03/22/2015 (his daughter's birth date): the family on that ID is listed, the subscriber first, each with an ID of their own | `w1-02-family-on-the-subscriber-id.png` | `members.search`: match `family` |
| 3 | Reload: the address keeps the search and the same family is listed | `w1-03-family-after-a-reload.png` | the same read |
| 4 | Result: the daughter's name opens her Eligibility page | `w1-04-eligibility-of-the-child.png` | `eligibility.get` m-1042 |
| 5 | Error: the name as the practice spells it (Morrow, "Kat") finds no member | `w1-05-no-member-for-the-practices-spelling.png` | match `none` |
| 6 | The name as the plan spells it ("Cai") finds Caitlin Morrow | `w1-06-the-plans-spelling-finds-her.png` | match `exact` |
| 7 | Error: two letters of a first name are refused with the portal's sentence | `w1-07-refused-search.png` | |

### W2 Eligibility and benefits

| # | Step | Screenshot | Read back over MCP |
| --- | --- | --- | --- |
| 1 | Eligibility of a member whose coverage ended on 06/30/2026: Terminated, the last day and Covered since | `w2-01-eligibility-coverage-ended.png` | `eligibility.get` m-1121 |
| 2 | A date inside coverage chosen in the date control: Active; the date stays in the address | `w2-02-eligibility-on-a-date-inside-coverage.png` | with `date` 2026-06-15 |
| 3 | Benefits summary opens on the plan's first network and says it was not chosen; the shares are under "Corvane pays" | `w2-03-benefits-first-network.png` | `benefits.summary` m-1245 |
| 4 | The Corvane Broad tab | `w2-04-benefits-corvane-broad.png` | `network` corvane-broad |
| 5 | The Out of network tab; the three networks have different figures | `w2-05-benefits-out-of-network.png` | `network` out-of-network |
| 6 | Reload: the chosen tab is still shown | `w2-06-benefits-tab-after-a-reload.png` | the same read |
| 7 | The plan version that starts on January 1: on 12/31/2025 and 01/01/2026 the deductible differs | `w2-07-benefits-after-the-renewal.png` | both dates |
| 8 | Limitations and exclusions: five closed panels, none read; opening one reads it once | `w2-08-limitations-one-panel-open.png` | `benefits.panel` |
| 9 | Error: no benefits after coverage ended, and the page says why | `w2-09-no-benefits-after-coverage-ended.png` | `figures` null |
| 10 | Error: a network the plan does not have is refused with the portal's sentence | `w2-10-unknown-network-refused.png` | |

### W3 Lookup, totals, history

| # | Step | Screenshot | Read back over MCP |
| --- | --- | --- | --- |
| 1 | Ten lines typed in the lookup form are answered in the four ways: figures, a tooth is required, not shown online, not covered; the share is under "Patient pays (coinsurance)" | `w3-01-lookup-ten-lines-four-answers.png` | `procedures.lookup` m-1270, ten lines |
| 2 | Reload: the address keeps the ten lines and they are answered again | `w3-02-lookup-after-a-reload.png` | the same read |
| 3 | Totals: one row per network with the annual maximum and the deductible left | `w3-03-totals-by-network.png` | `totals.get` m-1334 |
| 4 | Service history, newest first, naming no provider or network | `w3-04-history-newest-first.png` | `history.list` m-1367 |
| 5 | Before: a filling on tooth 30 is payable and was never paid | `w3-05-lookup-before-a-service-is-posted.png` | `procedures.lookup` m-1215 |
| 6 | Event `service.posted` (another office's filling on tooth 30, 12/31/2026). The page does not change by itself; after Refresh tooth 30 was last paid that day and is not payable: Limit reached | `w3-06-lookup-after-the-service-and-refresh.png` | the event's receipt; the lookup again |
| 7 | Totals count the posted payment | `w3-07-totals-after-the-service.png` | `totals.get` |
| 8 | Error: an address with eleven lines is refused, and the page says the form keeps the first ten | `w3-08-eleven-lines-refused.png` | |
| 9 | Error: tooth 33 is refused with the portal's sentence; the form keeps the line | `w3-09-invalid-tooth-refused.png` | |

### W4 Estimates

| # | Step | Screenshot | Read back over MCP |
| --- | --- | --- | --- |
| 1 | Start: New estimate from the patient header of m-1245; the form with a crown on tooth 30 and a filling on tooth 19 | `w4-01-new-estimate-request.png` | |
| 2 | Send estimate request: the new estimate's page with the receipt "Estimate request sent", Pending | `w4-02-estimate-pending-with-its-receipt.png` | the write's request ID, answer and version; `estimates.get`: pending |
| 3 | Reload: the same estimate, the receipt not repeated | `w4-03-estimate-after-a-reload.png` | the same read |
| 4 | Event `estimate.decided` under Corvane Select; after Refresh: Answered, valid until a date, lines under "Corvane would pay" and "Patient would owe"; no total changes | `w4-04-estimate-answered-after-refresh.png` | the event's receipt; `estimates.get`: answered; `totals.get` unchanged |
| 5 | Error: a crown without a tooth is refused with the portal's reason; nothing is stored. Enter in an empty row sends the form: the empty row is dropped first and the focus moves to the next row, or to Add a line | `w4-05-line-without-a-tooth-refused.png` | `estimates.list`: no new estimate |
| 6 | Cancel estimate on a pending estimate (es-57): Cancelled | `w4-06-estimate-cancelled.png` | the write's receipt; `estimates.get`: cancelled |
| 7 | Event `estimate.decided` after the cancel commits and changes nothing; after Refresh still Cancelled | `w4-07-decision-after-cancel-has-no-effect.png` | the event's receipt; `estimates.get` unchanged |
| 8 | Error: a request sent after the data changed elsewhere is refused as stale; the page reads again and keeps what was typed | `w4-08-request-refused-as-stale.png` | the answer `stale_version` |
| 9 | Sent again with a new request ID, it is stored once | `w4-09-request-sent-again.png` | the write's receipt; one more estimate |

### W5 Claims

| # | Step | Screenshot | Read back over MCP |
| --- | --- | --- | --- |
| 1 | Start: New claim from the patient header of m-1245: a filling on tooth 30, and a third cleaning in a benefit year that allows two | `w5-01-new-claim.png` | |
| 2 | Submit claim: the new claim's page with the receipt "Claim submitted", Received | `w5-02-claim-received-with-its-receipt.png` | the write's request ID, answer and version; `claims.get`: received |
| 3 | Reload: the same claim, the receipt not repeated | `w5-03-claim-after-a-reload.png` | the same read |
| 4 | Event `claim.processed` under Corvane Select; after Refresh: Processed, the filling paid and the cleaning denied, Limit reached, under "Corvane paid" and "Patient owes" | `w5-04-claim-processed-after-refresh.png` | the event's receipt; `claims.get`: processed |
| 5 | The paid line joins the history and the annual maximum used; the denied one does not | `w5-05-totals-after-the-claim.png` | `totals.get`, `history.list` |
| 6 | Error: Void claim on a received claim (cl-399): Voided | `w5-06-claim-voided.png` | the write's receipt; `claims.get`: voided |
| 7 | Event `claim.processed` after the void commits and changes nothing | `w5-07-processing-after-void-has-no-effect.png` | the event's receipt; `claims.get` unchanged |
| 8 | Error: the answer to a new claim is lost; the page sends it again with the same request ID and gets the stored receipt (`duplicate`); one claim is stored | `w5-08-claim-stored-once-after-a-lost-answer.png` | both sends and the receipt; `claims.list`: one more claim |

### W6 Messages, notices and the practice's details

| # | Step | Screenshot | Read back over MCP |
| --- | --- | --- | --- |
| 1 | Start: Ask Provider Services on claim cl-398; a new message about the claim | `w6-01-new-message-about-a-claim.png` | |
| 2 | Send message: the thread opens about the claim with the message | `w6-02-thread-opened.png` | the write's receipt; `threads.get` |
| 3 | Reload: the same thread, the receipt not repeated | `w6-03-thread-after-a-reload.png` | the same read |
| 4 | Event `thread.replied`; after Refresh Corvane's reply follows the message | `w6-04-reply-after-refresh.png` | the event's receipt; `threads.get`: two messages |
| 5 | Event `notice.posted`; after Refresh the notice is listed first under Documents and notices | `w6-05-notice-listed-after-refresh.png` | the event's receipt; `documents.list` |
| 6 | The notice reads in full | `w6-06-notice.png` | `documents.get` |
| 7 | Practice account: a new phone number is saved and the change is recorded | `w6-07-practice-phone-saved.png` | the write's receipt; the App state through Infra's `env.snapshot` |
| 8 | Error: an unknown thread says so | `w6-08-unknown-thread.png` | |
| 9 | Error: a reply sent after the data changed elsewhere is refused as stale; the reply is kept | `w6-09-reply-refused-as-stale.png` | the answer `stale_version` |
| 10 | Sent again, the reply is stored once | `w6-10-reply-sent-again.png` | the write's receipt; `threads.get` |
| 11 | The providers are listed and the form changes only the phone, the address and the contact name | `w6-11-providers-read-only.png` | `practice.get` |

### More states, on the page-state seed

The scene tests in `tests/browser/*.cjs` (all files but `dataset-*.cjs`) run each page's states on `tests/fixtures/pages.seed.json`, in replay mode and in real mode: every kind of search match, members not yet covered or terminated, each panel, the lookup's answers and network choice, totals of another benefit year, history ranges, each status of a claim and an estimate, view-only access, back and forward, and, for the Practice account, a save whose answer is lost and a save after the account changed elsewhere. Their screenshots are in `browser/replay/` and `browser/real/`.

## The 12 hand-written cases

`tests/browser/dataset-cases.cjs` opens, for each case of `data/reference/cases.json`, the page that shows its check (`case-01-...png` to `case-12-...png` in `browser/dataset/`), checks that the page prints every value the case states, each as stated (all but nulls, IDs and the kind of answer, which the page shows as its text), and opens the member's six patient pages (the Benefits summary in every network, Limitations and exclusions with the five panels open), each compared with the operations as above. The same checks run through Core in `tests/mcp.cjs` and in process in `tests/business/dataset.cjs`.

## Core behaviour over real MCP

`tests/mcp.cjs` covers what the browser does not reach, on the delivered dataset, with this package's registry and no other App enabled. Its steps, named in `mcp/report.json`: the Agent refused every management operation; the dataset loaded with its `virtual_now`; the 12 cases; the clock moved across the benefit year changing a lookup and the totals; each of the 6 events with its effect read back by the Agent, among them a `coverage.changed` refused because a paid service lies after the end date; an event sent again and an event ID reused with other content; a write and an event on an old version (`stale_version`); a resent `request_id` and a reused one with other input (`idempotency_conflict`); reset to the dataset and its clock; the read-only profile; call times.

## Data

- Coverage: `data/coverage.md`, generated with the seed: records by month and type for the 24 months, distinct dates per record type and for all records together, earliest and latest dates, empty months, statuses at the clock. All record types together are dated on 402 distinct dates inside the window, 2025-01-01 to 2026-12-31 (403 counting the dates outside it). Two records lie outside the window and are listed by ID: members m-1144 and m-1145, whose coverage starts on 2027-01-01.
- The seed: `data/corvane-2025-2026.seed.json`, 571,362 bytes, SHA-256 as above, time zone `America/Phoenix`.
- Provenance: `data/dataset.json` declares one source, `synthetic`, generated by `tools/build-dataset.cjs` 1.0.0 with seed 20260101 from the hand-written material in `data/reference/`. When the dataset is loaded through `env.load_seed` without a resource bundle, Core marks the loaded records' source as `runtime-record-import`, with no provenance of its own and review required; the declaration in `data/dataset.json` is the one to review.
- Reproduce: `node apps/corvane-provider/tools/build-dataset.cjs --check` builds the dataset again and compares the bytes; `node apps/corvane-provider/tools/coverage-report.cjs` prints the report; `node apps/corvane-provider/tools/check-dataset.cjs` runs the checks.
- Loading and queries: `tools/load-dataset.cjs` loads the dataset into a run through `env.load_seed`, and `--serve` opens it in the portal; `tests/mcp.cjs` loads it and queries it as the Agent.
- Cutting for a Task: `tools/cut-seed.cjs` cuts the dataset at a chosen instant. The business test "Dataset: cut-seed gives a seed that passes seed validation at any instant" checks it (`runs/<node>/business.tap`).

## Evidence by requirement

| Workflow or requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 Find the patient | Required | No reference (public guide has text only); [layout N/A](layout/README.md) | W1 above, `browser/dataset/` | T01, T02; the cases through Core | N/A: no other App | `data/coverage.md` | Passed on Node 22 and 18: `browser/dataset/report.json` ("Dataset W1"), `runs/<node>/business.tap`, `runs/<node>/mcp/report.json` |
| W2 Eligibility and benefits | Required | No reference, as for W1; [layout N/A](layout/README.md) | W2 above | T03-T05, T19; the clock across the benefit year; `coverage.changed` | N/A | `data/coverage.md` | Passed, the same reports ("Dataset W2") |
| W3 Lookup, totals, history | Required | [Cigna guide, 3 crops](reference/README.md); [layout N/A](layout/README.md) | W3 above | T06-T11, T19; `service.posted` | N/A | `data/coverage.md` | Passed, the same reports ("Dataset W3") |
| W4 Estimates | Required | No reference: none public; [layout N/A](layout/README.md) | W4 above | T12, T13, T19; `estimate.decided` | N/A | `data/coverage.md` | Passed, the same reports ("Dataset W4") |
| W5 Claims | Required | [Cigna guide, 3 crops](reference/README.md); [layout N/A](layout/README.md) | W5 above | T13-T16, T19; `claim.processed` | N/A | `data/coverage.md` | Passed, the same reports ("Dataset W5") |
| W6 Messages, notices, details | Required | No reference: none public; [layout N/A](layout/README.md) | W6 above | T17; `thread.replied`, `notice.posted` | N/A | `data/coverage.md` | Passed, the same reports ("Dataset W6") |
| Receipts, versions, events, reset (T18) | Required | N/A | W4-W6 records | `tests/mcp.cjs`; the public verifier | N/A | | Passed: `runs/<node>/mcp/report.json`, `runs/<node>/app-verify.json` |
| App connections | N/A in this version | N/A | N/A | The App runs with no other App enabled (`tests/mcp.cjs`, the public verifier) | N/A: none delivered | | N/A |
| Dataset, 2025-01-01 to 2026-12-31 | Required | N/A | N/A | `tools/check-dataset.cjs`; `tests/business/dataset.cjs` | N/A | `data/coverage.md` | Passed: `runs/<node>/check-dataset.txt` (19 of 19), `build-dataset-check.txt` (same bytes), `coverage-report.txt` |
| Required CI checks | Required for merge | N/A | N/A | `public-runtime (22)`, `public-runtime (18)`, `base-runtime-compatibility`, run locally | N/A | | Passed locally: `runs/<node>/ci-*.txt`, `runs/base-runtime-compatibility/`; the runs on this PR wait for a maintainer's approval |

## Remaining work

No integration is left incomplete: this version connects to no other App. The layout and the place of each piece of information on every page are final.
