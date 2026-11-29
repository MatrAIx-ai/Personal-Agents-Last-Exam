# Delivery evidence index

Evidence for the Auto Repair Shop Portal at the commit that contains this file. It follows `docs/submission-evidence.md` and the four sections of `docs/review/app-implementation-checklist.md`. Every artifact named here is in this package and is rewritten or checked by a command given below; nothing depends on a hosted service.

| | |
| :--- | :--- |
| App | `auto-repair-shop` 1.0.0, public runtime 1.6.0, Core API 1.2.0 |
| Approved scope | `proposals/environment/auto-repair-shop.md` as approved at `4603a08` on 2026-11-27 (PR #245). This version is the first runnable version: milestones M1 to M3, and three of the six Web views. |
| Evidence rules | `docs/submission-evidence.md`, merged to `main` after that approval. What this version delivers because of them, beyond the approved plan, is listed under "Added to the approved plan". |
| Package hash | Printed by the public verifier for the exact commit; it is stated with the commit in the PR's evidence comment, because a file inside the package cannot carry its own hash. |

## Index

Verdicts are for this version. "Deferred" means the approved plan places it in a later milestone; it is not claimed here.

| Workflow or requirement | Scope | Reference | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| W1 vehicles, history and shop rules | Required. MCP delivered. Web view (garage) deferred to M4. | Not applicable in this version: no Web view | None | `tests/suite-reads.cjs` (7); `tests/runtime.integration.cjs` "Authority…", "One read and one write…" | None declared | Not applicable | MCP: passed. GUI: not delivered (M4). |
| W2 appointments | Required. MCP and the Appointments view delivered. | [reference-comparison.md](reference-comparison.md) | [appointments-01 to 09](gui/README.md#appointments-move-cancel-and-book-a-drop-off-the-shop-checks-the-vehicle-in): reschedule (with a cancelled form), cancel, list slots, book (empty required field, markup as text), the check-in event, a started slot | `tests/suite-appointments.cjs` (13, four "Acceptance"); runtime "Acceptance (public runtime): the check-in event…" | None declared | Not applicable | Passed. |
| W3 estimates, coverage and authorization | Required. MCP delivered. Repair order view delivered with one decision per click. A set of decisions with its preview, warranty requests and the return of replaced parts from the page: deferred to M4 (available through MCP). | [reference-comparison.md](reference-comparison.md) | [decide-01 to 10](gui/README.md#repair-order-answer-an-estimate-line-by-line): authorize, alternative, hold, decline, revoke, reload, an outside shop event, a stale click, an expired estimate | `tests/suite-authorization.cjs` (16) | None declared | Not applicable | MCP: passed. GUI: passed for single decisions; the decision-review view is not delivered (M4). |
| W4 completion, invoice, payment and pickup | Required. MCP and the Invoice & ledger view delivered. | [reference-comparison.md](reference-comparison.md) | [ledger-01 to 09](gui/README.md#invoice--ledger-preview-a-payment-pay-set-the-pickup-the-shop-releases-the-vehicle): ledger, payment preview, refused over-payment, a lost answer and the repeated form, refused and stored pickup, release against the pickup, read-only profile | `tests/suite-ledger.cjs` (13, two "Acceptance"); `tests/suite-fees.cjs` (11); runtime "Acceptance (public runtime): a release against the pickup…" | None declared | Not applicable | Passed. |
| The three computed fees | Required | Stated as this shop's policy; no reference | Diagnostic fee projection and waiver in decide-03 to 05; storage posted with a payment in ledger-04 and 05 | `tests/suite-fees.cjs` (11) | None declared | Not applicable | Passed. |
| Seeds, history loading, reset, authority, versions and retries | Required | Not applicable | The stale click (decide-08), the repeated form (ledger-05), denied management from the page (ledger-09) | `tests/suite-seed.cjs` (7); runtime "History…", "Lifecycle…", "Authority…" (2), "Web Host…" | None declared | Not applicable | Passed. |
| Environment evaluation data, 2025-01-01 to 2026-12-31 | Added to the approved plan (below) | Not applicable: fictional shop, no real source | [dataset/readback.json](dataset/readback.json): three seeds loaded and read back on the public runtime | `tests/suite-evaluation.cjs` (6); runtime "Evaluation history…" | None declared | [../data/evaluation/coverage.md](../data/evaluation/coverage.md), [coverage.json](../data/evaluation/coverage.json), [coverage-facts.csv](../data/evaluation/coverage-facts.csv) | Passed: 24 of 24 months, all synthetic. Open for a reviewer: no real-data anchor (see below). |
| Connections to other Apps | None in the approved scope: the App declares no dependency, publishes and receives no message, and calls no service | Not applicable | Not applicable | `contribution/contribution.json` declares none; the package runs with the shared runtime alone | Not applicable: there is no dependency to demonstrate | Not applicable | Not applicable. Mail, Calendar and Messaging connections are outside the approved scope and not claimed. |
| Independent base validator | Required by CI | Not applicable | Not applicable | CI job `base-runtime-compatibility` on the PR | Not applicable | Not applicable | Runs in CI only; its result is on the PR, not in this package. |
| Garage, decision-review and activity views; six scenario seeds with walkthroughs; item catalog | Deferred to M4 by the approved plan | — | — | — | — | — | Not delivered. |
| Independent reproduction in a fresh environment | Deferred to M5 by the approved plan | — | — | — | — | — | Not run. The independent reviewer is to be arranged with the maintainers. |

## What each artifact is

| Artifact | What it holds | Written by | Checked by |
| :--- | :--- | :--- | :--- |
| [gui/README.md](gui/README.md), [gui/sequences.json](gui/sequences.json), 28 PNG frames | Three ordered sequences in a real browser on the public Web Host. Each step: the action, the expected result, what the page showed, what a separate Agent MCP client and a separate Infra MCP client read back, and the stored version and clock. A frame is written only after its assertions pass. | `npm run evidence:browser` | `npm run test:browser` (a fresh run must match `sequences.json`) |
| [reference-comparison.md](reference-comparison.md) | The public reference pages by link and date, the view each informs, and the intentional differences | by hand | read it |
| [dataset/readback.json](dataset/readback.json) | The three evaluation seeds loaded through `env.load_seed` and read back through the Agent tools, one live write and a reset per account, and one account loaded at an earlier cut-off | `npm run evidence:dataset` | `npm run test:runtime` (a fresh run must match) |
| [../data/evaluation/](../data/evaluation/README.md) | The evaluation history, its index with hashes, and the date-coverage report | `npm run evaluation` | `npm run evaluation:check`, `npm test` |

## Reproduce

Node.js 18 or later; no package installation. From `apps/auto-repair-shop/` inside the public checkout:

```sh
npm test                    # 73 App-only tests, this package alone
npm run example             # walkthrough of the four workflows
npm run test:runtime        # 9 tests on the public runtime: real MCP, Web Host over HTTP, evaluation seeds
npm run example:evaluation  # load and read back the evaluation history
npm run contracts:check && npm run fixtures:check && npm run evaluation:check
npm run test:browser        # 3 sequences, 28 frames, in an installed Chrome, Chromium or Edge
```

From the repository root:

```sh
npm run app:verify -- --app apps/auto-repair-shop --output .artifacts/auto-repair-shop.json
npm test
```

`npm run test:browser` needs a Chromium-family browser on the machine and installs or downloads nothing; `ARS_BROWSER` names another executable. It drives the browser through its own debugging pipe with Node's built-in modules. The approved plan named the repository's Playwright dependency for browser checks; this driver was used instead so that the check runs without `npm ci`, and it uses the Chromium that Playwright installs when that is present.

## Review report

The table `docs/review/app-implementation-checklist.md` asks for.

| Requirement / mode | Required? Scope source | Verdict | Command or browser action | Observed state / receipt / artifact | Gap and owner |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Package and business tests | Yes; proposal §4 | Passed | `npm test`; `npm run example`; also from a copy holding only this package | 73 of 73; the walkthrough ends with the vehicle released and three refused steps that changed nothing | None |
| Public runtime and independent base | Yes; lifecycle merge gate | Passed locally on the candidate runtime; base validator in CI | `npm run test:runtime`; `npm run app:verify …`; `npm test` at the root | 9 of 9; verifier passed; reference suite 22 of 22 | The base-runtime job runs only in CI (maintainers' CI) |
| Cross-App integration | No; proposal §3 declares none | Not applicable | — | `contribution/contribution.json`: no dependency, no messaging direction | None |
| GUI reference comparison, sequence and isolation | Yes for the three v1 views; proposal §4 milestones | Passed for three views, with references by link | `npm run test:browser` | [gui/README.md](gui/README.md): 28 frames; stale click and repeated form store nothing twice; management refused with HTTP 403 from the page | Reference screenshots are links, not captures: a reviewer's agreement is asked. Three more views are M4 (author). Run on one browser and one operating system (see below). |
| History loading and distinct-date evidence | Added by the evidence rules | Passed | `npm run example:evaluation`; `npm run evaluation:check` | 1,194 records loaded and read back; 105 distinct dates, 24 of 24 months, 0 unreadable dates | No real-data anchor: a reviewer's agreement is asked |
| Human workflow / provenance | Yes | Not run by a reviewer yet | — | Everything is synthetic and newly authored; sources and licences are in the package README | Human review (reviewer); independent reproduction is M5 |

## Added to the approved plan

The plan was approved before `docs/submission-evidence.md` existed. That document asks that added delivery work be agreed and recorded and not change an approved scope silently. This version contains the following beyond the approved plan; it is offered for the reviewer's agreement and changes none of the plan's workflows, operations or rules.

1. **An evaluation history through 2026-12-31.** The plan's data row is three accounts with six vehicles and about ten past repair orders from 2025-01-01, plus six scenario seeds from 2026-01-01. Delivered here: the three accounts and six vehicles with 42 repair orders across all 24 months, as three seeds separate from the packaged seed, with a coverage report and a load-and-read-back check. The six scenario seeds and their walkthroughs remain M4.
2. **Real-browser sequences for the three v1 views, now.** The plan places real-browser checks in M4. The three delivered views have them in this version; the checks for the other three views remain M4.

Two points need a reviewer's answer, and are stated here so they are not read as settled:

- **References by link.** [reference-comparison.md](reference-comparison.md) cites the public reference pages by link and date and includes no capture of them.
- **No real-data anchor.** The evidence rules ask for real source data from around November 2026 where a website's earlier data cannot be retrieved. This App models one fictional shop; the approved plan excludes scraping, copied price lists and real records. The history is synthetic throughout and says so in every manifest and report.

## Measured

On the machine the evidence was produced on: macOS on arm64, Node.js 22.23.5, Chrome 158 (headless), 15 CPU cores. Peak memory is the largest resident size of the command's own process.

| Command | Time | Peak memory |
| :--- | ---: | ---: |
| `npm test` (73 tests) | 2.0 s | 124 MB |
| `npm run test:runtime` (9 tests) | 6.7 s | 118 MB |
| `npm run example` | 0.1 s | 72 MB |
| `npm run example:evaluation` | 1.8 s | 99 MB |
| `npm run evaluation:check` | 0.4 s | 95 MB |
| `npm run test:browser` (28 frames; the browser's own memory not included) | 19 s | 241 MB |

Synthetic JSON data: 0.74 MB (`fixtures/` and `data/evaluation/` seeds), against the plan's target of under 5 MB. The frames in `gui/` are 5.9 MB of PNG; they are review evidence, not runtime assets, and nothing loads them.

## Not run, and limits of this evidence

- The plan's resource target is a machine or container with 2 CPU cores and 4 GB of memory. The numbers above come from a larger machine; no run was made under those limits.
- The browser sequences ran in one browser (Chrome 158, headless) on one operating system (macOS). No other browser, no window that is not headless, and no small screen was tried.
- Node.js 18 was not available on that machine. The repository's CI runs the package's business tests and the public verifier on Node.js 18 and 22 on Linux; its result is on the PR.
- The base-runtime compatibility check and the repository's own browser job run only in CI.
- No reviewer has yet reproduced a sequence or a workflow by hand. No model agent or user simulator was run against the page or the tools; the browser check is a script and says nothing about either.
- Deployment checks (remote authentication, HTTPS, multi-user sessions, rate limits) are outside the approved scope and were not made.
