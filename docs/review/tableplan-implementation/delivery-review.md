# Archived Spoonfed implementation self-review

This historical review predates the GBP storefront. Shared report filenames now point to newer runs. Use the [current acceptance checklist](acceptance.md) for the current scope and results.

The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-7719128321) approved the plan at `67acb39`. The [first submission](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-7306287796) was on time. This follow-up changes the default seed, fees, names, menu sources and photos. [The menu row](../../../apps/tableplan/evidence/layout/spoonfed/README.md) documents the single-window constraint. Maintainer acceptance remains pending.

The package digest in both verification reports identifies the candidate. The base was separately exported from upstream `ee1be4bf7f991443a531f49180a6b27f900ba746`. It contains the same runtime code as the candidate branch. Both runs used Node 22.16.0, runtime 1.6.0 and Core 1.2.0.

| Requirement / mode | Scope | Verdict | Command or action | Evidence | Outstanding judgment |
| --- | --- | --- | --- | --- | --- |
| Package and business tests | Single caterer, 13 tools | Pass | Run the business tests and standalone example with the App isolated from siblings | [13 domain tests](app-only.tap), one confirmation for 21,440 cents and one disclosure. [24 total tests](tests.tap) include actual MCP, concurrent access, retry and rejected combinations. | No real settlement or merchant contact |
| Public runtime and independent base | Public Host contract | Pass | Run the CLI in the candidate and in a clean temporary directory with only the App, upstream runtime and package manifest | [Candidate](public-verifier.json) and [base](legacy-base-verifier.json) each pass 47 checks on the same digest. [Shared suite](runtime-catalogue.txt) passes 22 stages. [Eight smoke scenarios](scenarios.json) check 68 steps. | Same runtime version in both runs |
| Cross-App integration | No delivered dependencies | N/A | Inspected the manifest and tool calls | Local account and merchant disclosure state only | No external receipts claimed |
| GUI reference, sequence and isolation | Seven Spoonfed states, local delivery and invoice | Exercised, visual review pending | Run the browser test against the disposable full catalogue | [27 screenshots](../../../apps/tableplan/evidence/workflows/README.md), [27 checks and per-step snapshots](browser.json), [side-by-side report](../../../apps/tableplan/evidence/layout/spoonfed/compare.html) | Shorter checkout, independently licensed food photographs and distinct business rules remain visible. The reviewer judges visual equivalence. |
| History and provenance | 2025–26, America/New_York | Loads verified, limited public history | Load each reporting partition, then each complete task export via Infra. Read the data through Agent and compare snapshots. | [12 accounts, 242 dates](history.json), [36 booking and cancellation runs](booking.json), [record inventory](../../../apps/tableplan/evidence/data/legacy-record-kinds.md), [package and quantity audit](../../../apps/tableplan/evidence/data/legacy-business-coverage.json) | The December 13 and 15 snapshots cannot establish earlier prices, capacity, lead times or fees. The reviewer assesses reuse and reconstruction. |
| Model workflow | Ordinary booking and changed cutoff | Mixed | Evaluate recorded tool choices and final reads | [Original evaluator](catalogue-trials.json) passes 2/4. [Separate readback check](catalogue-trial-review.json) passes 4/4. | Decide whether the redundant service area is acceptable for the evaluation task. |
| Human workflow and provenance | Product usability, source suitability | Pending | Inspect [differences per pair](../../../apps/tableplan/evidence/layout/spoonfed/README.md) and [public data samples](../../../apps/tableplan/evidence/data/legacy-real-data-report.html) | The implementation has evidence for all seven comparable states. No delivered or invoiced demo state was constructed. | Maintainer review required |

## Model trial interpretation

The pre-fix trials used a fresh account, all 223 observations and six USD package adaptations. The model sees the executable catalogue including the choice groups. The harness omits the duplicate raw observation arrays from model prompts and transcripts. The eight deterministic regression scenarios remain separate.

Both ordinary runs confirmed ten ham sandwiches and ten mineral waters for $134.80. The street line was `100 Broadway, Manhattan` while the original check required `100 Broadway`. Both also set the required service area to Manhattan. Both changed-cutoff runs encountered stale_version, re-read the quote and amended the existing order to twelve for $157.76 using updated terms. The changed orders retained the original street line.

The original status remains failed. The offline script accepts only those two street strings on a new booking. It requires the exact original street on amendments, checks service area, guest count, allocations, monetary arithmetic, revision, disclosure, and a post-commit public order read. This is an after-the-fact interpretation of four samples. It does not establish a general model success rate.

The first batch stopped after three saved trials. A later CLI invocation interrupted the medium changed-cutoff run. The harness reproduced its seven recorded actions against fresh state, checked each response for equality and resumed at the next action. The transcript retains the diagnostic and both stale attempts. The 472,149 token figure covers recorded steps only. Unrecorded interrupted invocations may have consumed additional quota.

## Reproduction

From the repository root with Node 22 and Playwright Chromium installed, use the following commands. The offline trial review needs no credentials. The browser test uses the local Web Host. It makes no live vendor orders.

```sh
node --test apps/tableplan/tests/*.test.cjs
node apps/tableplan/examples/run.cjs
node apps/tableplan/scripts/run-scenarios.cjs /tmp/tableplan-scenarios.json
node apps/tableplan/scripts/verify-history.cjs /tmp/tableplan-history.json
node apps/tableplan/scripts/verify-booking.cjs /tmp/tableplan-booking.json
node apps/tableplan/scripts/review-trials.cjs docs/review/tableplan-implementation/catalogue-trials.json
TABLEPLAN_EVIDENCE=/tmp/tableplan-browser node apps/tableplan/tests/browser.cjs
node runtime/cli.cjs verify --app apps/tableplan --output /tmp/tableplan-verify.json
node runtime/tests/run.cjs
base=$(mktemp -d)
git archive ee1be4bf7f991443a531f49180a6b27f900ba746 runtime package.json | tar -x -C "$base"
mkdir "$base/apps"
cp -a apps/tableplan "$base/apps/"
(cd "$base" && node runtime/cli.cjs verify --app apps/tableplan --output /tmp/tableplan-base-verify.json)
```
