# Delivery evidence index

Evidence for the Auto Repair Shop Portal at the commit that contains this file. It follows `docs/submission-evidence.md` and the four sections of `docs/review/app-implementation-checklist.md`. Every artifact named here is in this package and is rewritten or checked by a command given below; nothing depends on a hosted service.

| | |
| :--- | :--- |
| App | `auto-repair-shop` 1.0.0, public runtime 1.6.0, Core API 1.2.0 |
| Approved scope | `proposals/environment/auto-repair-shop.md` as approved at `4603a08` on 2026-11-27 (PR #245). This version is the first runnable version: milestones M1 to M3, and three of the six Web views. |
| This revision | Answers the implementation review of 2026-11-30 on the first submission (`e9f08a4`). What it found and what changed is the next section. The section after it lists what was changed besides, from points the same rulings raise for every Environment. |
| Evidence rules | `docs/submission-evidence.md`, merged to `main` after the plan was approved. What this version delivers because of them, beyond the approved plan, is listed under "Added to the approved plan". |
| Package hash | Printed by the public verifier for the exact commit; it is stated with the commit in the PR's evidence comment, because a file inside the package cannot carry its own hash. |

## What the review of 2026-11-30 found, and what changed

The review confirmed the four workflows over MCP, the tests and the coverage counts, and asked for five things before acceptance and nine more besides. Every point was checked against the code first; all of them were true.

| Asked for | What changed | Where to see it |
| :--- | :--- | :--- |
| **1. Captures of the reference product, compared view by view.** Links are not enough, and the two vendor pages cited are marketing pages that show no customer screen. | Each view is now compared with published pictures of real documents and real customer screens: the state agency's sample estimate, invoice, additional authorization, body estimate and third-party estimate, and the two vendors' own help-centre pictures of what the customer sees when authorizing, paying and booking. Fourteen pictures, each with its address, its page, who published and captured it, the day it was read and the workflow it belongs to. Each is shown beside the frame it is compared with, in the comparison file and in the PR comment, loaded from its publisher's address; none is copied into the package. The four pages the approved proposal cites are each accounted for. Four things have no published picture; the file says which. | [reference-comparison.md](reference-comparison.md) |
| **2. Rework the page against the reference.** Raw timestamps, record IDs as button text, cents in the payment form, the payment preview as a field dump, no totals, no shop identity, slots in one flat list, a back-office frame. | The page is rewritten for the customer. The shop's name, address and telephone head the page and each document. The estimate and the invoice are laid out as documents with Parts, Labor and Price columns, subtotals and what the customer pays. Lines are grouped by the customer's answer. The amount due stands above the invoice with its one button. The payment sheet takes dollars and says in sentences what the amount does. Booking goes service, day, time. Every time is the shop's wall clock; no record ID, stored instant, cents, tool name or rule code is shown, and the browser check fails on any of them on every frame. | [gui/README.md](gui/README.md), 38 frames; [../gui/README.md](../gui/README.md) |
| **3. Remove the visible generation patterns.** Slot occupancy in a cycle of three, 39 of 42 repair orders opened on a Tuesday, all amounts whole dollars. | The calendar has times and places that differ by kind of work and weekday, and each place fills by its own slot's ID as its day comes closer, with no cycle. Repair orders are opened on Monday 9, Tuesday 8, Wednesday 9, Thursday 9 and Friday 7 times. Line amounts are priced from the shop's list: 19 of 152 are whole dollars. The packaged seed and the evaluation history were regenerated. | [../data/evaluation/coverage.md](../data/evaluation/coverage.md), "Variation"; `tests/suite-evaluation.cjs`, "…the records do not show how they were generated" |
| **4. A payer's overpayment must not pay the customer's debt.** A payer that paid in full and then lowered its approval left `customer_due_cents` at 0 and the vehicle was released. | The customer and each payer are settled separately. What the customer owes is the share less the customer's own payments; a payer that has paid more than it approves is shown as overpaid (`payers[].overpaid_cents`, `totals.payer_overpaid_cents`) and that money pays nothing of the customer's. The release is refused. The reversal reading is settled under the same rule. | Package README, "What the customer owes, and what a payer owes"; `tests/suite-ledger.cjs`, four tests from "Acceptance: a payer that paid in full and then withdraws an approval…"; `tests/runtime.integration.cjs`, "Acceptance (public runtime): a payer that paid in full…"; frame [ledger-11](gui/ledger-11.png) |
| **5. The real-data anchor needs a decision.** Either add public real material with its provenance, or a written exemption. | Real material was added instead of asking for an exemption: two published consumer price indexes, kept as retrieved with their hashes, set how the shop's four price lists move over the window. No record of a real shop is used. Whether this is accepted as the anchor is the maintainers' decision. | [../data/evaluation/anchor/README.md](../data/evaluation/anchor/README.md); coverage.md, "Real source data"; `tests/suite-evaluation.cjs`, "…the price anchor…" |
| Should fix 1. Prices that are not whole dollars; capacity and slot times that vary. | Done with items 3 and 5. | As above |
| Should fix 2. The date-and-time typing of the browser check depends on the system's date order. | The page no longer has a date field or a drop-down list of the browser's own: days, times, people and ways to pay are buttons in the page, clicked with the mouse. The typing helper is removed. | `tests/support-browser.cjs`; frames [ledger-08](gui/ledger-08.png), [appointments-06](gui/appointments-06.png) |
| Should fix 3. Raw times, cents and IDs in notice and receipt text. | The App now writes every notice, receipt and refusal in the customer's words; the page shows them as they are and the IDs are in `refs`. | `src/words.cjs`; package README, "Sentences are written for the customer" |
| Should fix 4. The catalog of labor and part items was called deferred "by the approved plan", which the plan does not say. | The catalog is delivered: 70 standard items with the price list in force, in every seed and read with `policy.get`. The wrong sentence is gone. | `tests/suite-reads.cjs`, "W1 policy.get returns the price list in force and its catalog…" |
| Should fix 5. The warranty refusal said "arrived on" with the request day; a check-in could read fewer miles than the earlier one. | The refusal states the day of the request, the day the vehicle came in and its mileage. A check-in below the last recorded reading is rejected, and a seed with such readings does not load. | `tests/suite-authorization.cjs`, the warranty-window test; `tests/suite-appointments.cjs`, "W2 a check-in that reads fewer miles…" |
| Should fix 6. The rounding of the restocking fee is not stated. | Stated in the policy record (`rules.restocking_rounding`) and computed in whole cents: to the nearest cent, exactly half a cent up. | `tests/suite-fees.cjs`, "Fees: the restocking fee is the percentage to the nearest cent…" |
| Should fix 7. Frames at a narrow width. | A sequence of five frames at 390 by 844, with the page checked for being wider than the screen on every frame. | [gui/README.md](gui/README.md), "The three views on a phone-sized screen" |
| Should fix 8. The garage view should show the two years of history. | Not in this version: the garage view is M4. Stated as a limit in both READMEs. | Package README, "Known limits" |
| Should fix 9. `contribution/gui.json` still says `audience: ["reviewer"]`. | Left as it is, for a reason: the runtime's contribution check (`runtime/core/contribution.cjs`) requires the declared reference surface to have exactly that audience. The customer page is declared in the `pale.web` extension with `agent` and `user`. | `contribution/gui.json` |

## What else changed in this revision

Not asked for in the review of this package. These are points the maintainers' rulings of 2026-11-29 and 2026-11-30 raise for every Environment, as a later review applied them to another App (PR #101, re-review of 2026-11-30); this package was checked against each of them in the same way, and changed where it fell short.

| Point | What was found here | What changed | Where to see it |
| :--- | :--- | :--- | :--- |
| The detail view should open with where things stand, in stages, and the date that matters as its main item, not as one row of a table | The state of a repair was a row of small tags, and the promised time one row among the document's facts | Estimate & repair opens with a panel: the one thing that matters now in a sentence, the promised time (or since when the vehicle is ready) as its own large item, a button to the invoice when the vehicle is ready, and six stages from Checked in to Collected. The same time stands on the vehicle's card in the list | Frames [decide-01](gui/decide-01.png), [decide-07](gui/decide-07.png), [ledger-01](gui/ledger-01.png), [phone-01](gui/phone-01.png). `tests/browser.walkthrough.cjs` compares the stage and the time with `order.get` on every frame of that view |
| No small text | Ten rules of the page set text of 10 or 11 pixels, and three shared ones did | No text on the page is smaller than 12 pixels. The browser check measures every visible text on every frame and fails below 12 | `tests/browser.walkthrough.cjs`, "text of … pixels" |
| Each reference beside the matching frame, with who captured it and what was masked; every cited page accounted for | The comparison named pictures by address in a list and the frames in another column; the fourth cited page was not mentioned | The comparison file shows each picture beside its frame, ten pairs, with the same-place and different-on-purpose points under each pair. Its table states publisher, who captured, the day read and the workflow. Help-centre pictures are marked as standing in for screens that open only from a real shop's link. The Bureau's consumer guide, cited by the proposal, is described and tied to five frames | [reference-comparison.md](reference-comparison.md) |
| Frames should name the commit they belong to | The record named the App version only | The record carries the SHA-256 of the page's script and of the seed the frames were made from, and `npm run test:browser` fails when either differs. A file cannot carry the hash of its own commit; the commit is stated in the PR's evidence comment | [gui/sequences.json](gui/sequences.json), `made_from`; [gui/README.md](gui/README.md), "App commit" |
| Recorded times on a grid | All 1,199 recorded instants had zero seconds and 1,124 were on a five-minute mark | A history is still authored to the minute; each step is then recorded up to about five minutes later, to the second, in order. The six events that are the approved proposal's own examples keep their round instants | [coverage.md](../data/evaluation/coverage.md), "Variation", "Recorded times"; `dev/replay.cjs`, `natural` |
| A narrow window of the day | 37 of 42 repair orders were opened within 45 minutes of 8:00 or 20 minutes of 13:00 | Nine vehicles that come without an appointment now come at other times of day. Repair orders are opened in seven different hours | coverage.md, "Repair orders opened, by hour" |
| Sentences used over and over | "Oil service is due." was the concern of seven visits | Each visit has its own words; no concern, payer reason or shop note occurs more than three times | `tests/suite-evaluation.cjs`, "…the records do not show how they were generated" |
| Say that special cases are denser than in life | Not stated | The coverage report counts what the 42 repair orders contain (a payer, a warranty request, a supplement, storage, a restocking fee, another collector, a declined line) and says the density is on purpose | coverage.md, "What the visits contain" |
| Few moments with something to act on; give entry times | At noon on the 730 days of the window an account has a vehicle in the shop on 30, 26 and 9 days | Stated in the report. The index lists ten entry times at which something waits for the customer, each with what the account holds then, computed by replay and checked by a test | coverage.md, "When an account has something to act on"; `data/evaluation/index.json`, `entry_times`; `tests/suite-evaluation.cjs`, "…each entry time gives the account as it stood then…" |

Already met before this round, and checked again: no drop-down list or date field of the browser's own, dates in one written form everywhere, a list with the places left for choosing a time, frames at phone width, a check of the visible wording, a reproducible count script, a load-and-read-back demonstration, cut-offs that hold no later record, and order numbers and references that are not a sequence.

Two behaviours changed for an Agent as a result of the review, both stated in `tools.json`: `ledger.get`, `order.get` and `vehicle.history` return the two new overpayment fields, and `policy.get` returns `price_list` and `catalog`. No operation, event or error code was added or removed.

## Index

Verdicts are for this version. "Deferred" means the approved plan places it in a later milestone; it is not claimed here.

| Workflow or requirement | Scope | Reference | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| W1 vehicles, history and shop rules | Required. MCP delivered, with the price list and catalog. Web view (garage) deferred to M4. | Not applicable in this version: no Web view | None | `tests/suite-reads.cjs` (8); `tests/runtime.integration.cjs` "Authority…", "One read and one write…" | None declared | Not applicable | MCP: passed. GUI: not delivered (M4). |
| W2 appointments | Required. MCP and the Appointments view delivered. | [reference-comparison.md](reference-comparison.md), E1 and E2; the day-and-time step has no published picture | [appointments-01 to 10](gui/README.md#appointments-move-cancel-and-book-a-drop-off): an empty view, change the time (with a sheet closed unsent), cancel, pick a service, a day and a time, book (unavailable while the concerns are empty, markup as text), the check-in event, a time that has passed | `tests/suite-appointments.cjs` (14, four "Acceptance"); runtime "Acceptance (public runtime): the check-in event…" | None declared | Not applicable | Passed. |
| W3 estimates, coverage and authorization | Required. MCP delivered. Estimate & repair view delivered with one answer per click. A set of decisions with its preview, warranty requests and the return of replaced parts from the page: deferred to M4 (available through MCP). | [reference-comparison.md](reference-comparison.md), A1, A3, A4, A5, B1, B2, C1, C2; the stage panel has no published picture | [decide-01 to 11](gui/README.md#estimate--repair-answer-an-estimate-line-by-line): authorize, an alternative, hold, decline, withdraw, reload, a shop event, additional work found, a page out of date, an expired estimate | `tests/suite-authorization.cjs` (16) | None declared | Not applicable | MCP: passed. GUI: passed for single answers; the decision-review view is not delivered (M4). |
| W4 completion, invoice, payment and pickup | Required. MCP and the Invoice & payment view delivered. | [reference-comparison.md](reference-comparison.md), A2, A5, D1, D2, D3; the pickup sheet has no published picture | [ledger-01 to 12](gui/README.md#invoice--payment-pay-arrange-the-pickup-and-what-a-payer-changes): the finished repair with its stage and the button to the invoice, the invoice, a payment reviewed first, a refused over-payment, a lost answer and the same payment again, a refused and a stored pickup, the release against the pickup, a payer that lowers its approval after paying, a read-only profile | `tests/suite-ledger.cjs` (17, three "Acceptance"); `tests/suite-fees.cjs` (12); runtime "Acceptance (public runtime): a release against the pickup…" and "…a payer that paid in full…" | None declared | Not applicable | Passed. |
| The three computed fees | Required | Stated as this shop's policy; no reference | The diagnostic fee as it stands and waived in decide-03 to 05; storage posted with a payment in ledger-05 and 06 | `tests/suite-fees.cjs` (12) | None declared | Not applicable | Passed. |
| Seeds, history loading, reset, authority, versions and retries | Required | Not applicable | The page out of date (decide-09), the repeated payment (ledger-06), denied management from the page (ledger-12) | `tests/suite-seed.cjs` (7); runtime "History…", "Lifecycle…", "Authority…" (2), "Web Host…" | None declared | Not applicable | Passed. |
| The page at phone width, and read as a customer reads it | Asked by the review | Not applicable | [phone-01 to 05](gui/README.md#the-three-views-on-a-phone-sized-screen); the text check and the smallest-text check run on all 38 frames | `tests/browser.walkthrough.cjs` | None declared | Not applicable | Passed in one browser on one operating system. |
| Environment evaluation data, 2025-01-01 to 2026-12-31 | Added to the approved plan (below) | Real source data: two published price indexes, [../data/evaluation/anchor/](../data/evaluation/anchor/README.md) | [dataset/readback.json](dataset/readback.json): three seeds loaded and read back on the public runtime | `tests/suite-evaluation.cjs` (9); runtime "Evaluation history…" | None declared | [../data/evaluation/coverage.md](../data/evaluation/coverage.md), [coverage.json](../data/evaluation/coverage.json), [coverage-facts.csv](../data/evaluation/coverage-facts.csv) | Passed: 24 of 24 months; every record synthetic, the price level anchored on real indexes. Open for the maintainers: whether that anchor is accepted. |
| Connections to other Apps | None in the approved scope: the App declares no dependency, publishes and receives no message, and calls no service | Not applicable | Not applicable | `contribution/contribution.json` declares none; the package runs with the shared runtime alone | Not applicable: there is no dependency to demonstrate | Not applicable | Not applicable. Mail, Calendar and Messaging connections are outside the approved scope and not claimed. |
| Independent base validator | Required by CI | Not applicable | Not applicable | CI job `base-runtime-compatibility` on the PR | Not applicable | Not applicable | Runs in CI only; its result is on the PR, not in this package. |
| Garage, decision-review and activity views; six scenario seeds with walkthroughs | M4 of the approved plan | — | — | — | — | — | Not delivered. |
| Independent reproduction in a fresh environment | M5 of the approved plan | — | — | — | — | — | Not run. The independent reviewer is to be arranged with the maintainers. |

## What each artifact is

| Artifact | What it holds | Written by | Checked by |
| :--- | :--- | :--- | :--- |
| [gui/README.md](gui/README.md), [gui/sequences.json](gui/sequences.json), 38 PNG frames | Four ordered sequences in a real browser on the public Web Host, three at 1280 by 900 and one at 390 by 844. Each step: the action, the expected result, what the page showed, what a separate Agent MCP client and a separate Infra MCP client read back, and the stored version and clock. A frame is written only after its assertions pass, the checks of the visible text and of its size included. The record names the page's script and the seed by their SHA-256. | `npm run evidence:browser` | `npm run test:browser` (a fresh run must match `sequences.json`) |
| [reference-comparison.md](reference-comparison.md) | The published pictures each view is compared with: who published and captured each, where and when it was read; each picture beside the frame it is compared with, ten pairs; the four pages the proposal cites; the intentional differences; what has no reference | by hand | read it on GitHub, where the pictures load beside the frames |
| [dataset/readback.json](dataset/readback.json) | The three evaluation seeds loaded through `env.load_seed` and read back through the Agent tools, one live write and a reset per account, and one account loaded at an earlier cut-off | `npm run evidence:dataset` | `npm run test:runtime` (a fresh run must match) |
| [../data/evaluation/](../data/evaluation/README.md) | The evaluation history, its index with hashes and ten entry times, the date-coverage report with the variation and density counts, and the price anchor as retrieved | `npm run evaluation` | `npm run evaluation:check`, `npm test` |

## Reproduce

Node.js 18 or later; no package installation. From `apps/auto-repair-shop/` inside the public checkout:

```sh
npm test                    # 83 App-only tests, this package alone
npm run example             # walkthrough of the four workflows
npm run test:runtime        # 10 tests on the public runtime: real MCP, Web Host over HTTP, evaluation seeds
npm run example:evaluation  # load and read back the evaluation history
npm run contracts:check && npm run fixtures:check && npm run evaluation:check
npm run test:browser        # 4 sequences, 38 frames, in an installed Chrome, Chromium or Edge
```

From the repository root:

```sh
npm run app:verify -- --app apps/auto-repair-shop --output .artifacts/auto-repair-shop.json
npm test
```

`npm run test:browser` needs a Chromium-family browser on the machine and installs or downloads nothing; `ARS_BROWSER` names another executable. It drives the browser through its own debugging pipe with Node's built-in modules, clicks with the mouse and types with the keyboard. The page has no drop-down list and no date field of the browser's own, so the result does not depend on the system's language or date order; the first submission's check did, and failed on a reviewer's machine for that reason. The approved plan named the repository's Playwright dependency for browser checks; this driver was used instead so that the check runs without `npm ci`, and it uses the Chromium that Playwright installs when that is present.

## Review report

The table `docs/review/app-implementation-checklist.md` asks for.

| Requirement / mode | Required? Scope source | Verdict | Command or browser action | Observed state / receipt / artifact | Gap and owner |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Package and business tests | Yes; proposal §4 | Passed | `npm test`; `npm run example` | 83 of 83; the walkthrough ends with the vehicle released and three refused steps that changed nothing | None |
| Public runtime and independent base | Yes; lifecycle merge gate | Passed locally on the candidate runtime; base validator in CI | `npm run test:runtime`; `npm run app:verify …`; `npm test` at the root | 10 of 10; verifier passed, 44 checks; reference suite 22 of 22 | The base-runtime job runs only in CI (maintainers' CI) |
| Cross-App integration | No; proposal §3 declares none | Not applicable | — | `contribution/contribution.json`: no dependency, no messaging direction | None |
| GUI reference comparison, sequence and isolation | Yes for the three v1 views; proposal §4 milestones | Passed for three views | `npm run test:browser` | [gui/README.md](gui/README.md): 38 frames; a page out of date and a repeated payment store nothing twice; management refused with HTTP 403 from the page; no developer-facing text and no text under 12 pixels on any frame | Four screens or parts of one have no published reference picture ([reference-comparison.md](reference-comparison.md), "Without a reference"). Three more views are M4 (author). Run on one browser and one operating system (see below). |
| History loading and distinct-date evidence | Added by the evidence rules | Passed | `npm run example:evaluation`; `npm run evaluation:check` | 1,608 records loaded and read back; 104 distinct dates, 24 of 24 months, 0 unreadable dates; 66 real index values kept beside them | Whether the price anchor is accepted as the real source data is for the maintainers |
| Human workflow / provenance | Yes | Reviewed once by a maintainer (2026-11-30, changes requested); this revision not yet | — | Records synthetic and newly authored; the one collected source is named with its publisher, retrieval time, hashes and reuse statement | Human review of this revision (reviewer); independent reproduction is M5 |

## Added to the approved plan

The plan was approved before `docs/submission-evidence.md` existed. That document asks that added delivery work be agreed and recorded and not change an approved scope silently. This version contains the following beyond the approved plan; it changes none of the plan's workflows, operations, events or error codes.

1. **An evaluation history through 2026-12-31.** The plan's data row is three accounts with six vehicles and about ten past repair orders from 2025-01-01, plus six scenario seeds from 2026-01-01. Delivered here: the three accounts and six vehicles with 42 repair orders across all 24 months, as three seeds separate from the packaged seed, with a coverage report, ten entry times at which something waits for the customer, and a load-and-read-back check. The six scenario seeds and their walkthroughs remain M4.
2. **Real-browser sequences for the three v1 views, now.** The plan places real-browser checks in M4. The three delivered views have them in this version, at desktop and phone width; the checks for the other three views remain M4.
3. **A price list with revisions, anchored on a published index.** The plan's data row names a catalog of about 60 labor and part items. Delivered: 70 items, as the price list in force at a seed's time, with four revisions over the window whose level follows two published indexes. The plan's data-collection row says no copied price lists and no real records; none is used. The index files are the one thing in the package that was collected, not authored.
4. **Fields and rule statements.** Two ledger fields for a payer's overpayment, the shop's address and telephone, the price list and catalog in `policy.get`, and seven rule values in the policy record (restocking rounding, what the customer owes, a payer's position, its overpayment, its reversal, the odometer, the warranty window). One more reason to reject a check-in event: a reading below the vehicle's last one.

One point needs the maintainers' answer and is stated here so it is not read as settled: whether the price anchor of item 3 is the "real source data from around November 2026" the evidence rules ask for, for an Environment whose shop is fictional.

## Measured

On the machine the evidence was produced on: macOS on arm64, Node.js 22.23.5, Chrome 158 (headless), 15 CPU cores. Peak memory is the largest resident size of the command's own process.

| Command | Time | Peak memory |
| :--- | ---: | ---: |
| `npm test` (83 tests) | 4.3 s | 145 MB |
| `npm run test:runtime` (10 tests) | 8.2 s | 125 MB |
| `npm run example` | 0.1 s | 76 MB |
| `npm run example:evaluation` | 2.0 s | 110 MB |
| `npm run evaluation:check` | 1.1 s | 100 MB |
| `npm run test:browser` (38 frames; the browser's own memory not included) | 17 s | 231 MB |

JSON data: 0.88 MB (`fixtures/`, the `data/evaluation/` seeds and the two index files), against the plan's target of under 5 MB. The frames in `gui/` are 10.3 MB of PNG in 38 files; they are review evidence, not runtime assets, and nothing loads them.

## Not run, and limits of this evidence

- The plan's resource target is a machine or container with 2 CPU cores and 4 GB of memory. The numbers above come from a larger machine; no run was made under those limits.
- The browser sequences ran in one browser (Chrome 158, headless) on one operating system (macOS), with the system region set to en_US. The cause of the failure a reviewer saw on a system with another date order is removed, but the check was not rerun on such a system.
- Node.js 18 was not available on that machine. The repository's CI runs the package's business tests and the public verifier on Node.js 18 and 22 on Linux; its result is on the PR.
- The base-runtime compatibility check and the repository's own browser job run only in CI.
- No reviewer has yet reproduced a sequence or a workflow of this revision by hand. No model agent or user simulator was run against the page or the tools; the browser check is a script and says nothing about either.
- The reference pictures were read on 2026-11-30 at their publishers' addresses. They can change or move; the package keeps no copy.
- Deployment checks (remote authentication, HTTPS, multi-user sessions, rate limits) are outside the approved scope and were not made.
