# Parcel Delivery Manager: validation report

This report is the author's evidence for the Parcel Delivery Manager App. It follows the [implementation review guide](../../../docs/review/app-implementation.md), the [acceptance checklist](../../../docs/review/app-implementation-checklist.md) and the [submission evidence contract](../../../docs/submission-evidence.md). The first runnable version (v1) was submitted on 2026-11-25 and reviewed on 2026-11-28 with changes requested. This revision answers that review; section 4 lists each item and what was done. It does not claim acceptance: that is a maintainer's decision.

All checks below used synthetic data, temporary state directories and local stdio MCP. No credential or model API was used. The only network access was a probe of the public reference pages described in section 4; their screenshots were taken by the author by hand.

## 1. Scope and revisions

| Item | Value |
| --- | --- |
| Approved scope | The whole proposal [`proposals/environment/parcel-delivery-management.md`](../../../proposals/environment/parcel-delivery-management.md) at commit `4e27c750d8658e06863d9724b236b2b2314c0363`, approved by @Chenngzz with `/approve-plan` on 2026-11-23T23:09:02Z (PR MatrAIx-ai/Personal-Agents-Last-Exam#101). The proposal file is unchanged since approval. |
| v1 deadline | 2026-12-07T23:09:02Z |
| Evidence policy | [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) as on upstream `main` at `25d5597`. It was added after the plan approval; the work it adds is recorded in section 4. |
| Package | `apps/parcel-delivery-manager/`, App version 0.2.0 |
| v1 submission | Commit `cb7204f20e668c4342cf3293277c522157dd7951`, package sha256 `0143bf927466802ca0eda37a00b125d78d076a65816d3302b3bcefb128e66d77`, App version 0.1.0, submitted 2026-11-25T05:57:38Z. The reviewer reproduced this hash. |
| This revision | Commit `6898cab9b6ae14d8d0deb8d5da6e1a3f4bb571f0`, package sha256 `0dea819325a4aa08ded44f59ed4dc47631f7a8e4754e8d79a71e45afa2dbcda5`. The results in section 2 were produced at this commit, except the deeper random search, the mutation analysis and the coverage figures, which were measured at `9a3dd78`; `src/` and the workflow tests are unchanged since. |
| Submitted head | The commit after it, which changes only this report and the JSON reports in [`validation/`](validation/): `git diff --stat 6898cab..HEAD -- apps/parcel-delivery-manager`. A file cannot hold the hash of the package it is part of, so the hash of the submitted head is stated in the PR evidence comment, where `npm run app:verify` reproduces it. |
| Runtime | Public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0. The branch includes upstream `main` at `25d5597`; everything outside this package is identical to it. |
| Environment | Linux x86_64 container. Node.js v22.23.5 and v18.20.8. Browser: Chromium 158.0.8127.36 with Playwright 1.63.0 on Node 22. |
| Date of the runs | 2026-11-29 (UTC) |

**Delivered.** Sixteen Agent MCP tools and ten trusted `carrier.*` events for the four workflows W1–W4; a business Web App with the six planned views on the shared Web Host; an evaluation dataset of 230 parcels covering 2025-01-01 through 2026-12-31; eight small seed scenarios (24 parcels) and a three-parcel default seed over the same six identities, nine verified addresses, six pickup points and six policy profiles; reset and replay; a GUI evidence index with ordered screenshots of every workflow; tests and the reports here. The tools and events are listed in the package [README](../README.md).

## 2. Results

| Evidence | Result | What was exercised |
| --- | --- | --- |
| App-only business tests | **Passed**, 106 of 106, on Node 22 and Node 18 | The real plugin hooks with schema checks on every call: W1–W4 success and refusal paths, time and window boundaries, role boundaries, time wording, the seed scenarios, the evaluation dataset, the evidence index, diagnostics, corner cases, 63 incoherent-seed rules and a short random walk |
| Evaluation dataset coverage | **492 distinct dates** in the 730-day window, all 24 months, 0 records outside it | `npm run check:history` (the file is what the generator produces) and `npm run check:coverage` (the report is what the count produces). Counted in `America/Toronto` from the file on disk. Report: [`data-coverage.md`](data-coverage.md). |
| Deeper random search | **Passed**, 72,000 steps | `FUZZ_RUNS=30 FUZZ_STEPS=300`: from each of the eight seeds, 30 walks of 300 random operations and events with invariants checked after every step. 11,179 events and 3,502 Agent writes were committed and 39,124 steps were refused. No unexpected failure and no invariant broken. Run at `9a3dd78`; `src/` is unchanged since. |
| Mutation analysis | 590 of 600 changes noticed (98.3%) by the workflow tests alone; the same 590 with the dataset replay | `npm run test:mutation` changes the business code in 605 single places and runs the App-only tests against each. The first figure leaves out the test that replays two years of history (`MUTATION_SKIP=history`); the second includes it. The changes no test notices are listed in section 5. |
| Coverage of the business code | Lines 100%; branches 95.6% to 100% per module | Measured with `node --test --experimental-test-coverage` on Node 22 |
| Public verifier (`app:verify`) | **Passed**, 46 checks, on Node 22 and Node 18, same package hash | An isolated copy of the package with real Core and separate Agent and Infra MCP processes: discovery, argument and role restrictions, read, history load, event apply and retry, reset, separate run, restart |
| Unmodified upstream validator | **Passed**, 46 checks, same package hash | `runtime/ci/verify-submissions.cjs` from a separate checkout of upstream `main` (`25d5597`), run against this branch. It selected only this App. This is what the `base-runtime-compatibility` job does. |
| Real-MCP workflow check | **Passed**, 113 checks, on Node 22 and Node 18 | W1–W4 through real Core: permissions, retries, stale versions, clock-only advance, separate runs per person, reset from history, concurrent collectors, every seed scenario, host diagnostics, and the evaluation dataset loaded with `env.load_seed` and queried with the Agent tools, whole and as of an earlier instant |
| Browser acceptance | **Passed**, 82 checks, Node 22 | The real page in Chromium on the shared Web Host, with independent Agent and Infra MCP inspection: recipient, pickup, failure-and-return, read-only profile, collector, seed-scenario and dataset runs. Each workflow's requests are made through the page. The browser runs in another time zone than the carrier's. |
| GUI evidence | **37 ordered steps captured**, each with its checks passing | `tests/web/evidence.cjs`: for W1–W4 and the dataset, one annotated screenshot per step with the expected result, what the page showed and what an independent MCP connection read. Index: [`../evidence/README.md`](../evidence/README.md). Each workflow is compared with screenshots of the UPS and FedEx pages the proposal cites. |
| Repository reference suite (`npm test`) | **Passed**, 22 of 22 stages | Confirms the existing reference Apps and runtime are unaffected by this package |
| Shared contract copies (`contracts:check`) | **Passed** | Schema copies and derived declarations match the runtime sources |
| Upstream CI | See the PR checks for the submitted commit | At the v1 commit `cb7204f` the "App runtime validation" workflow concluded Success (run 45554543311), with `public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility` and `business-web` all successful. Its `business-web` job tests only the reference Apps, so the browser acceptance above is author-run; the reviewer also ran it (76 of 76 at v1). |
| Reviewer reproduction of v1 | **Done by the reviewer**, 2026-11-28 | At `cb7204f` on a clean worktree with Node 24: App tests 94 of 94, verifier 46 of 46 with the same package hash, repository suite 22 of 22, real-MCP 105 of 105, browser 76 of 76 on Chromium 151, plus a short manual browser run. The reviewer notes that this is not the M4 independent reproduction. |
| Agent trials | **Not run** | Configuration agreed in the review; see section 10 |
| Independent reproduction (M4) | **Not run** | See section 8 |
| Human review | **In progress** | The review of 2026-11-28 covered realism and usability; its items are in section 4 |

Machine-readable reports: [`verify-node22.json`](validation/verify-node22.json), [`verify-node18.json`](validation/verify-node18.json), [`base-validator.json`](validation/base-validator.json), [`mcp-workflows-node22.json`](validation/mcp-workflows-node22.json), [`mcp-workflows-node18.json`](validation/mcp-workflows-node18.json), [`web-acceptance.json`](validation/web-acceptance.json). Each lists every check by name; the real-MCP report also records what was loaded and returned for the dataset. The screenshots of the acceptance run are not committed; the command in section 3 regenerates them. The ordered evidence screenshots are committed under [`../evidence/`](../evidence/README.md).

## 3. Reproduce

From a clean checkout of the submitted commit. Node.js 18 or newer; no install is needed except for the browser run.

```sh
# App-only (no runtime needed); from apps/parcel-delivery-manager
npm test                 # 106 tests
npm run example
npm run check:schemas    # generated tool and event contracts match their source
npm run check:fixtures   # seed scenario files match their generator
npm run check:history    # the evaluation dataset matches its generator
npm run check:coverage   # the coverage report matches the dataset on disk
node scripts/coverage.cjs --print                             # the date count, from the file on disk
FUZZ_RUNS=30 FUZZ_STEPS=300 node --test tests/fuzz.test.cjs   # optional: the deeper random search, several minutes
npm run test:mutation    # optional: the mutation analysis, several minutes

# From the repository root: real host
npm run contracts:check
npm run app:verify -- --app apps/parcel-delivery-manager --output .artifacts/parcel-delivery-manager.json   # 46 checks
node apps/parcel-delivery-manager/tests/mcp/workflows.cjs .artifacts/parcel-mcp-workflows.json              # 113 checks

# Independent base validator: from a separate checkout of upstream main
node runtime/ci/verify-submissions.cjs /path/to/this/checkout /path/to/reports <base-commit-sha>

# Browser acceptance (Node 20+, which Playwright requires)
npm ci && npx playwright install chromium
node apps/parcel-delivery-manager/tests/web/acceptance.cjs .artifacts/parcel-web                            # 82 checks, report.json and screenshots
node apps/parcel-delivery-manager/tests/web/evidence.cjs                                                    # regenerates evidence/ (37 steps)

# Look at it: a seed scenario, the whole dataset, or the dataset as of an instant
node apps/parcel-delivery-manager/scripts/load-seed.cjs 08-expiry-return --run demo
node apps/parcel-delivery-manager/scripts/load-seed.cjs history --run history
node apps/parcel-delivery-manager/scripts/load-seed.cjs history --as-of 2025-11-26T16:00:00Z --run then
node runtime/web/server.cjs --app parcel-delivery-manager --registry apps/parcel-delivery-manager/web.registry.json --run history --profile sandbox
```

On the machine used here the App-only tests take about four seconds on Node 22 and six on Node 18, the verifier about five seconds, the real-MCP check about seven seconds, the browser acceptance about twenty seconds and the evidence capture about twenty-five seconds.

## 4. Review items

### Review of the v1 submission, 2026-11-28 (changes requested)

The reviewer reproduced v1 and found no failure against the approved plan. The items below are what the review asked for. Items marked "added" come from the evidence policy that was introduced after the plan approval; they are recorded here as agreed added delivery work, and the proposal file is unchanged.

| Item | What was done | Evidence | Still open |
| --- | --- | --- | --- |
| 1. Dataset coverage 2025-01-01 to 2026-12-31 (added, must fix). The catalog covered 2026-01-05 to 2026-03-08. Wanted: realistic variation, a reproducible count, a synthetic-data statement with hashes, and a load and query demonstration. | `fixtures/history/ledger.json`: 230 parcels over the whole window with regular senders, subscriptions, trips away, seasonal volume, holidays, storms and pickup-point incidents, replayed through the App's own operations and events. The eight seeds stay as smoke fixtures. (a) `scripts/coverage.cjs` counts from the file on disk: time zone, per-month and per-source distinct dates, gaps, exclusions. (b) The report states that every record is synthetic and gives the file hashes. (c) The ledger is loaded with `env.load_seed` and queried with the Agent tools, whole and as of an earlier instant. | [`data-coverage.md`](data-coverage.md); App tests "the dataset covers 2025-01-01 through 2026-12-31 in the carrier time zone, with nothing outside it", "the history has the variety and the habits it describes", "the ledger as of any earlier instant is a coherent ledger with nothing from the future"; real-MCP checks beginning "History:"; Web "The two-year dataset loads in the Web App with the same parcels the Agent tools return"; evidence steps D1.1 to D1.3 | Reviewers' judgement of realism |
| 2. GUI reference and ordered sequences (added, must fix). Wanted: an evidence index with reference screenshots, matching implementation screenshots, and ordered W1–W4 sequences including cancel and edit, a refused request and a stale-version conflict. | [`../evidence/README.md`](../evidence/README.md), generated by `tests/web/evidence.cjs`: 37 steps, each one annotated screenshot with action, expected result, what the page showed and what an independent MCP connection read; Host and browser version, viewport, run and account are recorded. It includes edit, cancel, `date_out_of_range`, `deadline_passed`, `stale_version`, `permission_denied` and `return_started`. Each workflow is set beside reference screenshots of the cited UPS and FedEx pages, with what is the same and what is intentionally different. | The index itself; App tests "the GUI evidence index covers every workflow with ordered steps, their screenshots and their checks" and "reference screenshots are recorded with their source, date and how they were taken; nothing is invented" | — |
| 3. Section 1 pinned the baseline to `2dc8aed` while the submitted hash was `0143bf92…` (should fix) | Section 1 now states the v1 submission's commit and hash, this revision's commit and hash, and why the submitted head's own hash is given in the PR comment | Section 1 | — |
| 4. The browser run depends on the author's machine; register the App so CI runs `tests/web/acceptance.cjs`, if maintainers agree (should fix) | Not done in this package. The root `apps.registry.json` and the CI workflow are shared files outside it. The acceptance script needs nothing but the public checkout and Playwright, and the reviewer has run it. | — | **Maintainers' decision.** Asked in the PR. |
| 5. Usability (should fix): times in UTC beside Toronto opening hours; raw timestamps in a timeline entry, a notice and a plan line; 10px text on the pass card; the section strip cut off at 390px with no scroll cue | Times are shown in the carrier's zone, and in the pickup point's own zone for collection, with the zone named; the browser's zone is never used. Sentences the App writes no longer carry raw timestamps or bare ISO dates. The pass card uses the page's normal text size. On a narrow screen the sections get one-word names, the current one is kept in view and the heading keeps the full name. | App tests "days and instants are worded in the zone they belong to", "sentences written by the App carry local times with the zone name, never a raw timestamp", "no sentence in any delivered ledger carries a raw timestamp or a bare ISO date"; Web "Times are shown in the carrier's and the point's own zone whatever the browser's zone is, with no raw timestamp", "Every line of the pass card is at least 12px", "On a 390px screen the section strip uses one-word names, shows at least three whole sections and keeps the current one in view" | The strip, its thin scrollbar and the lack of a stronger scroll cue are the shared Host's stylesheet, which a package cannot change. |
| 6. Reference comparison: UPS and FedEx pages could not be captured automatically; capture manually or name a reviewed alternative (should fix) | Captured manually. The same refusal was observed here on 2026-11-29 and is recorded: the UPS page starts a download, both FedEx pages answer that the visitor has no permission. The author then captured the pages by hand on 2026-11-29, in an ordinary browser window and not signed in: five screenshots of the UPS change-delivery page and six of the FedEx Delivery Manager page, each recorded with its source URL, the date and what it shows. Every workflow has a reference, including W3 ("Allow someone else to pick up a package for you"). | [`../evidence/README.md`](../evidence/README.md), "Reference comparison"; `evidence/reference/references.json` | The third cited page, the FedEx pickup FAQ, was not captured; its subject is shown on the Delivery Manager page. |
| Agent trials | The review accepts one unhinted run per workflow on one current flagship model from each of two providers, 8 runs, started from a seed and its event schedule and judged by final business state. Before the first paid run the spending cap and the exact model IDs are to be posted, and each run gets a failure analysis. | Section 10 | Not run yet |

### Review of the plan, 2026-11-23

| Item from the review of 2026-11-23 | Resolution | Evidence |
| --- | --- | --- |
| 1. Use the shared Web Host; provide only `gui/index.html` and `gui/src/app.js`, declared with `pale.web`; drop the self-built bridge | Done as requested. There is no App-owned server or bridge. | `contribution/gui.json`; App test "Web App declaration, registry and controller are consistent with the package"; browser check "Shared Web Host serves the App-owned page from the package registry" |
| 2. Describe the state after the clock passes a deadline and before its event arrives; baseline runtime 1.6.0 | The parcel keeps its status and records. Reads report the deadline as passed. Passes and authorizations stop working. Redirects, holds, redelivery and new or replacement authorizations are refused with `deadline_passed`. Return processing starts only when the trusted `carrier.deadline_reached` event is applied, and that event is rejected before its deadline. Built and verified on runtime 1.6.0 with `env.advance_time`. | Real-MCP: "Advancing time changes no business record", "Pass is invalid at its exact expiry although no event ran", "Changes are refused after the deadline passes by the clock", "Authorizing a collector is refused after the deadline passes by the clock", "Deadline event before the deadline is rejected", "Pickup expiry starts the return". Browser: "After the deadline passes by the clock the page shows it and offers no change". Catalog seed `08-expiry-return` holds a parcel in this state. |
| 3. Start date and weekly time | Answered in the PR on 2026-11-24: start 2026-11-24, about 30 hours per week | PR comment |
| Suggestion: seed history from 2026-01-01, covering parcels, redirect records, authorizations and notices; let tasks use their own dates | Every seed-scenario record is dated on or after 2026-01-01 and none after its seed's clock. The evaluation dataset added in this revision covers 2025-01-01 through 2026-12-31, and can be loaded as it stood at any instant in between. | App tests "every seed loads for each of its actors with coherent, non-future timestamps" and "each seed presents the situation it is named for"; real-MCP checks named for each seed |
| Case: both orders of a cancellation and a carrier decision give one effective plan (proposal line 54) | Cancel first: a later approval is rejected. Apply first: cancellation returns `too_late`. | App tests "W1 cancel first: a later approval cannot apply", "W1 apply first: cancellation is too late and cannot reverse the plan"; real-MCP "Cancel first: a later carrier approval cannot apply", "Cancelling after the decision is too_late" |
| Case: two collectors at once, only one succeeds; a repeated arrival does not extend the deadline (line 56) | One of two concurrent handoffs commits; the other is refused even with a fresh version. A repeated arrival is rejected and the deadline is unchanged. | Real-MCP "Exactly one of two concurrent collectors commits", "The other collector is rejected even with a fresh version", "A repeated arrival, with either epoch, is rejected", "The pickup deadline was not extended" |
| Case: collection exactly at the deadline fails (line 64) | Fails at the deadline instant, succeeds one second earlier | App test "W2 collection exactly at the deadline fails; one second earlier succeeds"; real-MCP "Collection exactly at the deadline fails", "Collection one second before the deadline succeeds" |
| Case: the web page and MCP change the same data (line 78) | A browser write is read through MCP at once and after reload; an MCP write and an Infra event appear in the page after Refresh | Browser "Independent Agent MCP reads the browser's pending request", "Reload shows the committed pending request", "Refresh shows the applied plan and the carrier's timeline entry", "Refresh shows the request made through MCP" |

The proposal file is not being changed. It stays as approved, and the places where the delivered App differs from its text are listed in section 7.

## 5. Workflow evidence

Names in quotation marks are test titles in `tests/*.test.cjs` (App), check names in `tests/mcp/workflows.cjs` (MCP) and `tests/web/acceptance.cjs` (Web). The default seed starts at 2026-03-02T14:00Z with S001 on its way to a home address for 2026-03-04, S002 ready at a pickup counter until 2026-03-04T15:00Z, and S003 under a signature policy.

### W1 Change home delivery

| Start, then action | Observed | Control | Evidence |
| --- | --- | --- | --- |
| S001 in transit. Preview and submit a later date; the carrier then applies it; later a `delivered` event. | The request is `pending` and the plan is unchanged at revision 1. After the decision the plan is revision 2 with the new date. `delivered` closes the parcel. | A second request while one is pending gets `change_pending`. Events naming revision 1 are rejected after the change. A closed parcel rejects every event. | App "W1 reschedule: pending until the carrier applies it, then delivered by a trusted event"; MCP "Submission commits a pending request", "Agent reads the applied plan"; Web "Sent request appears as pending; the plan is unchanged" |
| Address change, hold, ending a hold early | A verified address of the recipient is accepted. A hold that ends lets delivery resume and never delivers the parcel. | Restricted, unverified and other people's addresses, out-of-range dates and changes the policy forbids each return a specific code and write nothing. | App "W1 destination, date and argument rules", "W1 hold: ending it resumes delivery but never delivers the parcel", "W1 a hold can be ended early, and a request still pending at hold end is closed"; Web "A request the App refuses stays in the form with its reason and no confirm step" |
| Withdraw a request before or after the decision | Cancel first: the request is `cancelled` and a later approval cannot apply. Apply first: cancellation is `too_late`. | Exactly one effective plan in both orders | App "W1 cancel first…", "W1 apply first…"; MCP "Cancel first: a later carrier approval cannot apply"; Web "Withdrawing in the browser cancels the request in the App" |
| The carrier declines a request | The prior plan stays and the reason is stored and notified | A decline without a reason is rejected | App "W1 a rejected request keeps the prior plan and gives a reason" |
| The parcel changes after a preview, or the cutoff passes | Submission fails with `stale_confirmation` or `cutoff_passed` | The last second before the cutoff is allowed; the cutoff instant is not. No partial change. | App "W1 a stale or mismatched confirmation is rejected without partial changes", "W1 change cutoff: the last second is allowed, the cutoff instant is not"; Web "A stale form shows the conflict and sends nothing" |

### W2 Redirect to a pickup point

| Start, then action | Observed | Control | Evidence |
| --- | --- | --- | --- |
| Redirect S001 to a counter; carrier applies; arrival event | An applied redirect leaves the parcel in transit with no pass. Arrival starts pickup epoch 1, sets the deadline to arrival plus the policy window and issues the recipient's pass. | Arrival at another point, for an old plan or repeated is rejected; the deadline is not extended. | App "W2 redirect: an applied redirect is not readiness; arrival starts the deadline once"; MCP "Deadline is the arrival time plus the policy window", "A repeated arrival, with either epoch, is rejected"; Web "Redirect sent from the browser is pending in the App", "An applied redirect shows the new plan and no pass before the parcel arrives", "Arrival shows the pass and the deadline, the same as MCP", "The handoff is shown with who collected and where" |
| Handoff at the point | The first valid handoff closes the parcel and consumes the pass | Wrong code, person, point or epoch, a closed hour and the deadline instant are each refused and consume nothing | App "W2 collection needs the right pass, person, point, arrival and opening hours", "W2 collection exactly at the deadline fails; one second earlier succeeds"; MCP "Collection exactly at the deadline fails" |
| The point closes, then reopens | Collection is refused while closed; the deadline does not move; the recipient is notified | The carrier cannot apply a redirect to a point that closed after the request | App "W2 a closed point cannot hand over parcels and does not extend the deadline", "W2 the carrier cannot apply a redirect to a point that closed after the request" |
| The carrier moves a ready parcel to another point | The old pass is invalid at once. Nothing can be collected until arrival at the new point, which starts epoch 2 with a new pass and deadline. | The old code and the old epoch fail at the new point | App "W2 relocation: the old pass dies at once and the new one needs arrival at the new point" |
| Change a ready parcel back to home delivery | The pass stays valid while the request is pending and ends when the carrier applies it | An arrival for the old plan is rejected | App "W2 changing back to home delivery: the pass stays valid until the carrier applies it" |

### W3 Authorize another collector

| Start, then action | Observed | Control | Evidence |
| --- | --- | --- | --- |
| S002 ready. Preview and authorize a saved collector until a time. | The collector gets their own pass. In a separate run for the collector, they see only that parcel's pickup point, hours, deadline and pass. | Only saved collectors; never beyond the pickup deadline or the policy maximum; not for policies without delegation. The collector cannot change the parcel, see other parcels or authorize anyone. | App "W3 preview shows who may be authorized and until when, without changing state", "W3 a grant gives the collector one parcel's pickup details and their own pass, nothing more"; MCP "Collector sees only the authorized parcel, without tracking number or sender", "Collector cannot authorize anyone else"; Web "Collector sees no tracking number, sender, address, plan, options or timeline" |
| The collector collects | The parcel is collected; the recipient sees who collected; every other pass is invalidated | A pass presented by someone else fails. Two collectors at once: exactly one succeeds. | App "W3 only the named collector with the current pass can collect; the recipient sees the result"; MCP "Exactly one of two concurrent collectors commits", "Parcel was handed over once: one pass consumed, the other invalidated" |
| Revoke, replace, let expire, or the parcel leaves the point | The authorization and its pass stop working at once, or at the expiry instant with no event | The recipient's own pass is unaffected. After the pickup deadline no new or replacement authorization is possible. | App "W3 revocation ends the collector's pass and access at once", "W3 replacement swaps the authorization atomically", "W3 a grant that expires before the pickup deadline stops working by the clock alone", "W3 leaving the pickup point invalidates the authorization; a new arrival needs a new one"; Web "Replacing in the browser swaps the authorization in one step" |
| Someone with a tracking number, or a saved collector without an authorization | Nothing is visible; unknown and unauthorized parcels are both `not_found` | Notices are readable only while their parcel is | App "W3 knowing a tracking number or being a saved collector grants no access", "role boundaries hold in every seed"; MCP "Unauthorized person sees no parcel, pass or notice" |

### W4 Recover from failure or expiry

| Start, then action | Observed | Control | Evidence |
| --- | --- | --- | --- |
| A delivery fails | The reason, the action deadline and the available options are shown | A `delivered` event is rejected while the failure is open | App "W4 a failed delivery shows its reason, deadline and next actions"; Web "Failed delivery shows its reason, the action deadline and the recovery options" |
| Recover by redelivery, by redirect and a collector, or by a hold | Each path completes through W1, W2 and W3 to `delivered` or `collected`; the failure stays in the timeline | The old failure deadline cannot return a recovered parcel | App "W4 recovery by redelivery completes through W1", "W4 recovery by pickup redirect completes through W2 and W3", "W4 recovery by hold completes after the hold ends"; Web "Redelivery requested in the browser after a failed attempt is pending in the App", "Once the carrier applies it the parcel is on its way again and the failure stays in the timeline" |
| No action; the clock passes the deadline; then the deadline event; then return completion | In the gap nothing changes and nothing can be requested. The deadline event starts the return with its reason. Only `return_completed` finishes it. The failure reason stays visible on the returned parcel. | A deadline event is rejected before its deadline or for the wrong state | App "W4 an unanswered failed delivery: the deadline event starts the return, a later event completes it", "W4 deadline events are rejected before their deadline and for the wrong parcel state"; MCP "Pickup expiry starts the return", "Only the trusted completion event finishes the return"; Web "Terminal outcome keeps the failure reason and timeline visible" |
| A parcel being returned | Changes, authorizations and every event except return completion are refused; a pending request is closed with `return_started`; passes and authorizations end | Refused through MCP and when sent directly from the page | App "W4 a request still pending at the deadline is closed with return_started", "W4 pickup expiry: passes and authorizations end, the parcel returns"; MCP "Submitting a change on a returning parcel fails with return_started"; Web "A change sent directly for a returning parcel is refused" |
| The pickup point closes | The closure note and the unchanged deadline are visible; another eligible point completes pickup with a new epoch | A closed point cannot receive a parcel that is on its way | App "W4 point closure: reason and unchanged deadline are visible; another point completes pickup", "W4 a point that closes while the parcel is on its way cannot receive it" |

The other focus cases named in the proposal are covered as follows. Delayed old decisions: App "W1 decisions must name the right request and plan revision", MCP "Event for a superseded plan is rejected". Changed-payload retries: MCP "Same request ID with a changed payload is rejected", "Identical retry returns the original receipt", and Web "Retrying after a lost response has exactly one effect". Reset and replay from a seed with a pending request and a live authorization: MCP "Infra loads history containing a pending request and a live grant", "Reset restores the loaded history exactly", "Grant and pending request are live again after reset", and for each catalog seed "example schedule replays to the same outcome after reset to the loaded baseline".

### Corner cases

After the workflow tests passed, the code was probed for cases the workflow tests did not reach. Five defects were found and fixed before this baseline; each now has a test in `tests/corner-cases.test.cjs`.

| Found | Fix | Test |
| --- | --- | --- |
| A point open all day (`00:00` to `23:59`) was closed in the last minute of the day, so a handoff then was refused | An opening-hours entry may close at `24:00`. This also allows hours past midnight, written as two entries. | "a point open until 24:00 is open in the last minute of the day, and hours can run past midnight" |
| `options.get` offered a kind of change when nothing could be chosen for it: a zero-day date window, no eligible pickup point, no other address | Such a kind is refused with `no_available_date` or `no_eligible_destination` | "an option is offered only when something can be chosen for it" |
| An empty or very long person name in the Task's binding made `collectors.list` and `grants.list` fail their output contract | A name is optional; none is shown for an empty one and the first 120 characters of a long one | "names from the binding may be missing, empty or very long" |
| Seed validation accepted a repeated tracking number and a pending request that could never be applied (superseded plan, missing destination) | Both are rejected when a seed is loaded | "every rule that makes a ledger incoherent is enforced when a seed is loaded" (63 rules, each checked for its own message) |
| With a run clock earlier than the loaded history, a preview said yes and the submission then failed | Preview, options and submission all give `invalid_time`; reads still work | "a run whose clock precedes the loaded history can read but not request anything" |

The same file also covers cases that already behaved correctly: day boundaries on daylight-saving days and in distant time zones, service days counted in the carrier's zone, times written with a UTC offset, the longest texts a seed and a carrier may supply, new IDs that do not collide with seeded ones, an empty ledger, a request still pending when the parcel is delivered, fails or goes out, a parcel moved before it reaches its point, a note-only point update, one person who is both a recipient and a collector, and one collector authorized for two parcels.

`tests/fuzz.test.cjs` is a random walk with fixed random seeds. From each catalog seed it applies random Agent operations and carrier events, valid, stale, out of order and unauthorized, adds new parcels as it goes, and after every step checks that: a refused step changed nothing; nothing failed in an unexpected way; closed parcels and decided requests never change; plan revisions and pickup epochs only grow; a pickup deadline never moves within one arrival; only events move a parcel or decide a request; a handoff consumes exactly one pass; no pass is active for a parcel that is not ready; and each person sees exactly their own parcels and those they are currently authorized for. The App's own seed rules and output contracts are also checked at every step. A short walk runs with `npm test`; the deeper search is in section 2.

A mutation analysis then measured how much the tests actually pin down. `scripts/mutation-analysis.cjs` changes the business code in one place at a time, an operator flipped or a statement removed, and runs the App-only tests against each change. At v1 the first run left 53 of 599 changes unnoticed. None of them exposed a defect, but about thirty were behaviour that no test fixed in place: the inclusive ends of date windows, the first instant after a hold ends, the opening and closing minute of a point, estimated delivery after a change, a repeated or misplaced failed-delivery report, events at the same instant, who receives a closure notice, the history of a request the system closes, what a collector sees while the recipient has a pending request, positive search matches and the open-only filter. `tests/boundaries.test.cjs` and eleven more incoherent-seed rules cover them.

At this revision the business code has 605 such places. Five of them do not parse. Of the other 600 the tests notice 590 (98.3%), whether or not the test that replays two years of history is included: the workflow tests already notice everything the replay does. The changes that remain unnoticed are checks that another rule already guarantees: for example, the handoff re-checks that a pass matches the current pickup epoch and point, which the seed rules already ensure for every active pass. They are kept as a second line of defence.

### Evaluation dataset

`tests/history.test.cjs` reads the delivered files. It checks that the ledger is exactly what the generator produces and that the coverage report is exactly what the count produces; that every month of the window has parcels for each recipient and nothing is dated outside it; that the ledger loads for each of the six identities and each sees only what they may; that every kind of request and decision, every authorization outcome, every delivery profile and every open state occurs; that the habits it describes are in the data (a monthly subscription in all 24 months, busier months before the holidays, one recipient's move from missed deliveries to lockers, no delivery on a Sunday or a public holiday, people acting in waking hours); that the ledger as of seven earlier instants is coherent, holds nothing later, and stores finished parcels exactly as the full ledger does; and that work continues after the window ends. The real-MCP check then loads the ledger through Core and queries it with the Agent tools.

The generator replays about 2,000 operations and events through the same hooks the Agent and Infra use, so it is also a long regression test of the business code: a change in behaviour changes the file and fails the drift check.

One measurement is not part of the test suite: a ledger at the schema's limit of 500 parcels, with about 1,500 requests and 4,000 notices, loaded and answered every tool; the rule check that runs after each commit took about 20 ms.

## 6. Evidence gates

| Gate | Verdict | Evidence and controls |
| --- | --- | --- |
| Package and contract | Passed | The verifier runs an isolated copy holding only this package. No dependency on another App. Business code imports only Node built-ins and package files. `tools.json` and the seed and event schemas are generated from one source and checked for drift. |
| Existing App dependencies | Not applicable | None declared or used |
| App-only business | Passed | 106 tests against the real hooks, including refusals, missing objects, invalid input, read-only behaviour, boundaries, corner cases and a random walk; every refused call or event is checked to leave data unchanged. A mutation analysis finds the workflow tests notice 98.3% of single-place changes to the business code. |
| Real MCP | Passed | Verifier (46) and real-MCP check (113): discovery, calls, results matching committed state, forged person or account arguments rejected, reads that do not change the version |
| Authority | Passed | The Agent cannot call any `env.*` operation. Physical progress, decisions, handoffs and returns happen only through Infra events. Core object constraints limit a write to one parcel ("Write outside the permitted parcel is denied by Core"). |
| History and lifecycle | Passed | Infra loads history, every seed scenario and the two-year dataset; a failed load or event commits nothing; reset restores records, credentials and clock; runs are separate; another account needs an explicit trusted binding |
| Environment evaluation dataset | Passed | Covers 2025-01-01 through 2026-12-31; loads and answers through the public interfaces; coverage by month and source, gaps, exclusions, provenance (all synthetic) and hashes are reported and reproducible. Realism is for reviewers. |
| Versions and concurrency | Passed | Retry deduplicated, changed payload rejected, stale version rejected, two concurrent handoffs give one success |
| Events and time | Passed | Ten event types with success and rejection paths; clock-only advance; exact-deadline boundaries; rejected events move neither clock nor data; replay is deterministic |
| Messaging | Not applicable | No channel is declared; cross-App messaging is outside the approved scope |
| Generic routing | Not applicable | The Messaging runtime is not changed |
| Resources | Not applicable | The App has no media or attachments; `capabilities.resources` is false. The screenshots under `evidence/` are review evidence, not runtime assets. |
| Optional diagnostics | Passed | An absent or failing log hook leaves results unchanged (App test). The host's diagnostics file records this App's steps and holds no pass code, address, name, tracking number or parcel description (real-MCP). Logging was not part of the approved scope. |
| GUI | Passed, author-run and run by the reviewer at v1 | Shared Web Host; real browser controls for every workflow's requests; the same state through MCP and after reload; stale edit and lost response; denied and forged requests sent directly; no downloadable state or source; untrusted text rendered as text; no script error or content-security violation |
| GUI reference comparison and sequence | Passed | Ordered start, action, review and outcome steps for every workflow with edit, cancel, refused and conflicting cases. Eleven reference screenshots of two of the three pages the proposal cites, taken by hand with source and date; every workflow has at least one, with the intended differences written down. |
| Human review | In progress | Review of 2026-11-28; see section 4 |

## 7. Changes since the approved proposal

The proposal file is as approved. These are the places where v1 differs from its text or settles something it left open.

| Proposal | Delivered | Basis |
| --- | --- | --- |
| An App-owned local browser host and bridge, with packaging to agree at M0 (lines 44, 78, 81, 86) | The shared Web Host of runtime 1.6.0. The package supplies only the page and controller. | Review item 1, accepted in the PR on 2026-11-24 |
| Design baseline runtime 1.5.0 at `main` `718a4cb` (line 70) | Runtime 1.6.0; the branch includes `main` at `25d5597` | Review item 2 of 2026-11-23 |
| Behaviour between a deadline passing and its event is not described (line 62) | Defined as in section 4 | Review item 2 |
| The illustrative `carrier.pickup_ready` payload carries `ready_at` and `pickup_deadline` (line 66) | The event carries the parcel, plan revision, point and pickup epoch. The ready time is the event time and the deadline is derived from the policy's pickup window. | The proposal marks these payloads as examples and leaves the mapping to M1. Deriving the deadline keeps it from being set twice. |
| Tool names and schemas to be finalized in M1 | Sixteen tools. `addresses.list` and `grants.list` are reads the proposal does not name; they are needed to choose an address (W1) and to inspect authorizations (W3). Parcel views and `options.get` name the carrier's `time_zone`, so delivery dates can be read correctly (version 0.2.0). | Within W1 and W3; the time zone follows review item 5 of 2026-11-28 |
| Request rules left to M1 | A delivery date can be moved later, not earlier. An authorization longer than allowed is refused with the latest allowed time, not silently shortened. A request closed by the system carries a reason that starts with a code such as `return_started`. A kind of change is offered only when something can be chosen for it. Opening hours may close at `24:00`. | Design decisions; each is tested |
| One acting account per run | As proposed. Records carry no account field, so one ledger loads for a recipient, a collector or an unauthorized person by changing the acting account. | Simplifies the separate seeded runs the proposal specifies |
| Six planned views, 24 parcels, six identities, nine verified addresses, six points, six profiles, eight seeds | Delivered as planned. In addition there is a three-parcel default seed for the verifier and one unverified address used to test a refusal. | — |
| Seed histories from fictional data; the proposal does not ask for a date window | An evaluation dataset of 230 parcels covering 2025-01-01 through 2026-12-31, with a coverage report | Added delivery work under the evidence policy; review item 1 of 2026-11-28 |
| Fixture payload below 1 MiB and no binary assets (line 94); screenshots not committed | Fixtures are 845 KB, still below 1 MiB. The App still has no binary asset. Evidence screenshots (3.4 MB, WebP), including eleven third-party reference screenshots that are not MIT licensed, are now committed under `evidence/`, as the evidence policy asks; they are not runtime assets. | Review item 2 of 2026-11-28 |
| The Web App is started by the shared Host | It starts with a package-local registry (`web.registry.json`). The root `apps.registry.json` is not changed. | Whether to list this App in the root registry is left to maintainers |
| Effort of 4–5 and 1.5–2 person-days for the rows that include the browser bridge (lines 78, 81) | The bridge part of that work was not needed. No revised figure is given here; the author confirmed about 30 hours per week in the PR on 2026-11-24. | Review items 1 and 3 |

## 8. Not run, limits and remaining work

- **Agent trials: not run.** The configuration is agreed (section 10). The spending cap and the exact model IDs are to be posted in the PR before the first paid run.
- **Independent reproduction (M4): not run.** The reviewer reproduced v1 on 2026-11-28 and states that this is not the M4 reproduction. A volunteer is still to be found.
- **One cited page has no screenshot.** The FedEx pickup FAQ was not captured; the UPS change-delivery page and the FedEx Delivery Manager page were, by hand, because all three refuse an automated browser (section 4, item 6).
- **Browser CI for this App: not set up.** The `business-web` job tests the reference Apps. Registering this App is a change to shared files and a maintainers' decision (section 4, item 4). The browser acceptance is author-run, was run by the reviewer at v1, and is reproducible with the command in section 3.
- **Narrow-screen section strip.** Its scrolling and scrollbar are the shared Host's; the App can only shorten the names and keep the current section in view.
- **Browser acceptance was not run on Node 18.** Playwright requires Node 20 or newer. Everything else ran on both Node 18 and 22.
- **Local reference profile only.** Remote authentication, HTTPS, multi-user sessions and production deployment are outside this profile and outside the approved scope. Simultaneous sessions of several people in one run are out of scope; separate seeded runs are used, as proposed.
- **Not in the root registry.** See section 7.
- **Acceptance screenshots and traces are not committed.** They are regenerated by the browser acceptance command. The ordered evidence screenshots are committed.
- **The proposal file stays as approved.** The differences are recorded in section 7 of this report instead.
- **What the tests do not cover.** Browsers other than Chromium; an accessibility audit; Node versions other than 18 and 22 (the reviewer ran v1 on Node 24); operating systems other than Linux; the random walk runs against the App's hooks, not through Core, whose own checks are covered by the verifier and the real-MCP check; a single parcel with more than 1,000 timeline entries, which is the schema's limit.
- **The dataset is one town and three recipients.** It is meant to be realistic in shape, not large. A Task that needs other people, places or habits supplies its own history, as the proposal intends.
- **Remaining work.** The Agent trials, the M4 independent reproduction, and the maintainers' decision on browser CI.

## 9. Acceptance checklist summary

| Requirement or mode | Required? Scope source | Verdict | Command or browser action | Observed | Gap and owner |
| --- | --- | --- | --- | --- | --- |
| Package and business tests | Yes, proposal validation acceptance | Passed | `npm test`, `npm run example` in the package | 106 of 106 on Node 18 and 22 | — |
| Public runtime and independent base | Yes, lifecycle merge protection | Passed locally | `npm run app:verify`, upstream `verify-submissions.cjs`, `tests/mcp/workflows.cjs` | 46, 46 and 113 checks; one package hash across all three verifier runs | CI on the submitted commit: see the PR |
| Environment evaluation dataset | Yes, evidence policy (added) | Passed | `npm run check:history`, `npm run check:coverage`, `load-seed.cjs history` | 230 parcels, 492 distinct dates, 24 of 24 months, 0 outside the window | Realism: reviewers |
| Cross-App integration | No, out of approved scope | Not applicable | — | No dependency, channel or receiver declared | — |
| GUI workflows and isolation | Yes, proposal and review item 1 | Passed, author-run | `tests/web/acceptance.cjs` | 82 checks across seven kinds of run | Not covered by upstream browser CI: maintainers |
| GUI reference comparison and sequence | Yes, evidence policy (added) | Passed | `tests/web/evidence.cjs`; `evidence/README.md` | 37 ordered steps; 11 reference screenshots of the cited UPS and FedEx pages, one or more per workflow | Reviewers' judgement of the comparison |
| Human workflow and provenance | Yes | Pending | — | [`PROVENANCE.md`](../PROVENANCE.md) lists every file group, the data sources and the references | Reviewers |
| Agent trials | Yes, proposal M4 | Not run | — | Configuration agreed in review | Author: post the cap and model IDs, then run (section 10) |
| Independent reproduction | Yes, proposal M4 | Not run | — | The reviewer reproduced v1; not counted as M4 | Reviewer volunteer to be found |

**Recommendation.** Ready for another look at the items of the 2026-11-28 review, with the differences in section 7 and the open items in section 8 visible. Acceptance and merge remain maintainer decisions.

## 10. Agent trials: agreed configuration

The approved proposal (line 92) left the models, the run count and the spending cap to be agreed before any paid run. The review of 2026-11-28 accepts the configuration below as a reasonable first one. No trial has been run.

- One unhinted run per workflow on one current flagship model from each of two providers, GPT and Claude: 8 runs.
- Each run starts from a seed scenario and its event schedule: W1 `01-normal-delivery`, W2 `04-redirect-readiness`, W3 `05-delegation`, W4 `06-failed-delivery`.
- The Agent has only this App's Agent MCP tools. Infra loads the seed and applies the scheduled events.
- A run passes when the final business state is the expected one. Every run gets a failure analysis, as the acceptance criteria ask.
- **Before the first paid run** the author posts the spending cap and the exact model identifiers in the PR. Each model's identifier, the run date and the configuration are recorded with the results.
