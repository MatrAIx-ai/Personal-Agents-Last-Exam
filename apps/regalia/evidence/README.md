# Regalia: delivery evidence index

This index maps each approved workflow to its evidence, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md). Every item names the command that produces it and where its output is. All of it can be rerun from a clean public checkout with no package install, except the browser checks, which need Playwright with Chromium.

## Scope and versions

| Item | Value |
| --- | --- |
| Approved scope | [`proposals/environment/regalia.md`](../../../proposals/environment/regalia.md), approved on PR #223 at `52ec11e` (blob `6a89f2e`), unchanged. Implementation choices the design left open are listed in the package [README](../README.md#differences-from-the-approved-design). |
| Interfaces | MCP (19 Agent tools, six Infra events), and the student deposit site on the public Web Host: three views (`/status`, `/deposit`, `/receipt`) that read and write the same run-scoped state through the Agent tools. |
| Regalia | App package 1.0.0 (`app.json`) |
| Runtime | public runtime 1.6.0 (root `package.json`), Core API 1.2.0, Messaging router 1.2.0 |
| Mail | 1.3.0, the pinned package `examples/apps/mail`. Wire schema SHA-256 `74d5a4b4406b7ac1870dbecc114cae3f8978846a6e9999b46d33b7470598b4f0`, identical to this package's copy (recorded in [`mail-workflow/summary.json`](mail-workflow/summary.json)). |
| Connections delivered in v1 | **Mail only.** Calendar is optional in the design and needs no App code (the agent uses Calendar's own tools); Files and Contacts likewise. No evidence is claimed for them. |
| Platform file outside the package | [`runtime/registrations/regalia.json`](../../../runtime/registrations/regalia.json): maps the `document` asset type to `regalia.document.get` (design, open question 1). |
| Checkout | branch `env-regalia`, merged with upstream `main` at `ee1be4b`. The recorded runs were made on this tree before it was committed. |
| Node.js | v21.2.0 for every recorded run; `package.json` declares `>=18`, and no other version was tried. |
| Browser | Playwright 1.49 Chromium (headless), in an Apptainer image of `mcr.microsoft.com/playwright/python:v1.49.0-jammy` (`REGALIA_PLAYWRIGHT_SIF`). Viewport 1440 × 900. |
| Real-site data | None. Regalia is a synthetic portal of a fictional university; nothing was captured or collected. |

The logs in [`logs/`](logs/) were made from a copy of the checkout in local memory, with the same commands; local paths in them are replaced by `<checkout>` and `<image-dir>`.

Commands are run from `apps/regalia/` unless they say "from the root".

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Committee: propose, withdraw, member responses, office decision, the 21-day lock | required | N/A: MCP only | none (MCP only) | `npm test`, [`logs/package-npm-test.txt`](logs/package-npm-test.txt) | none | none | Passed |
| 2. Defense request: request, reschedule, cancel, derived deadlines, result | required | N/A: MCP only | none | same | none | none | Passed |
| 3. Committee copy and delay: snapshot submissions, deadline at 23:59, delay up to three business days, closure days | required | N/A: MCP only | none | same; `tests/rules.test.cjs` covers the deadline cases across midnight, weekends and closure days | none | none | Passed |
| 4. Format review and deposit (MCP) | required | N/A: MCP only | none | same; including the deposit rule tests (an older approved version deposits after `passed_with_revisions`; a newer unapproved one fails with `version_not_approved`) | none | none | Passed |
| 4. Format review and deposit (student web page) | required | N/A for all three pairs, with unscored comparison tables from public guides: [`layout/README.md`](layout/README.md) | [Web page sequence](#web-page-sequence) below; screenshots in [`gui/`](gui/) | `npm run test:gui`, [`logs/test-gui.txt`](logs/test-gui.txt): 77 checks, no console error | none | none | Passed. The N/A pairs and their replacement tables await the reviewer's agreement, as the design said. |
| 5. Notices to Mail 1.3.0 | required (v1 scope) | N/A: no GUI in this workflow | [Mail workflow](#mail-workflow-nine-cases) below | `npm run test:mail`, [`logs/test-mail.txt`](logs/test-mail.txt): 8 tests | read back from Mail's own inbox with `mail.get`: [`mail-workflow/`](mail-workflow/) | none | Passed: 123 checks in 9 cases |
| Agent cannot call Infra; read-only profile; stale, duplicate and conflicting writes; rollback of rejected events; reset to the loaded baseline; the smoke seeds load | required | — | — | `npm test` (`tests/runtime.test.cjs`, real Core) | — | — | Passed |
| Generated contracts, fixtures and six event examples | required | — | — | `npm run contracts:check`, `npm run fixtures:check`: [`logs/contracts-check.txt`](logs/contracts-check.txt), [`logs/fixtures-check.txt`](logs/fixtures-check.txt) | — | — | Passed |
| Public verifier on the package alone | required | — | — | from the root: `npm run app:verify -- --app apps/regalia --output .artifacts/regalia.json` | — | — | Passed, 43 of 43 checks: [`logs/app-verify.txt`](logs/app-verify.txt); `runtime/build-contracts.cjs --check` passed: [`logs/build-contracts-check.txt`](logs/build-contracts-check.txt). The report stays outside the package, because the verifier hashes every package file and a report stored inside could never match its own tree. |
| Shared contract copies unaffected | required | — | — | from the root: `node runtime/build-contracts.cjs --check` | — | — | Passed in the author's run |
| Evaluation dataset, 2025-01-01 through 2026-12-31 | required | — | — | `npm run dataset:check`, `npm run dataset:report:check`: [`logs/dataset-check.txt`](logs/dataset-check.txt) | — | [`../datasets/evaluation/coverage.md`](../datasets/evaluation/coverage.md) | Passed: 352 dated records in 8 seeds; at least 10 in each of the 24 months (fewest: 10, in 2025-04 and 2025-12). Every status is reached; the delay status `approved` only in history (see coverage.md, "History only"). |
| Dataset loading and retrieval through the claimed interfaces | required | — | — | `npm run test:dataset`, [`logs/test-dataset.txt`](logs/test-dataset.txt) | — | — | Passed: each seed loads through `env.load_seed` on real Core; the Agent read tools return the reported count of every record kind |

## Web page sequence

Test: `tests/gui-browser.cjs` starts one Host per run through `scripts/gui-host.cjs` (only Regalia loaded), opens its own Agent and Infra MCP connections to the same runs, and drives `tests/gui_browser.py` (Python Playwright). Every page action is checked through MCP reads of the same run. The report is written to `<checkout>/.artifacts/regalia-gui/browser-report.json`.

Runs: `permitted` and `rejected` (post-defense smoke seed, sandbox profile), `viewonly` (post-defense, scenario profile, which does not allow `regalia.deposit.submit`), `notopen` (the default fixture, two weeks before the defense), `hannah` and `rafael` (evaluation seeds). The post-defense seed is the one the design names: the result is `passed_with_revisions`, Version 8 was format-approved on Apr 2, 2027, before the defense, and Version 9 was added after the defense without an approval of its own. Clock: Monday, Apr 26, 2027, 09:00 Central Time.

| # | Screenshot | Action | Expected | Observed | Tool call and stored record |
| --- | --- | --- | --- | --- | --- |
| 1 | [`01-status.png`](gui/01-status.png) | Open the access link | Defense passed with revisions; deposit open until May 7, 2027, 5:00 PM; Version 8 format-approved, Version 9 not submitted | as expected; every version's status equals `regalia.status.get` | `regalia.status.get`, `regalia.documents.list`, `regalia.submissions.list` |
| 2 | [`02-deposit-choose.png`](gui/02-deposit-choose.png) | Click "Start your deposit" | Nine versions with their status, the unapproved ones marked; four embargo choices; Review disabled with its reason | as expected | the same, plus `regalia.policy.get` |
| 3 | [`03-deposit-review.png`](gui/03-deposit-review.png) | Choose Version 8 and "1 year", reload (the choices are kept), Review, Back, Review, tick the box | Summary with version, SHA-256, embargo and "A deposit is final"; Submit disabled until the box is ticked | as expected | no write |
| 4 | [`04-receipt.png`](gui/04-receipt.png) | **Case 1, permitted:** Submit deposit | Receipt names Version 8 and a 1-year embargo; after a reload the same receipt; `regalia.status.get` returns the same deposit ID, version, SHA-256, embargo and time | as expected; back and forward return to status and to the same receipt | `regalia.deposit.submit {version_id: doc-1.v8, embargo_months: 12}` → `dep-1`, `doc-1.v8`, 12 months |
| 5 | [`05-deposit-after-deposit.png`](gui/05-deposit-after-deposit.png) | Open Deposit again | Banner links the receipt; Submit disabled: already deposited | as expected | no write |
| 6 | [`06-stale-tab.png`](gui/06-stale-tab.png) | **Case 3, rejected with a receipt:** submit Version 9 through MCP, then submit from a second tab opened on Deposit before the deposit | MCP returns `already_deposited`; the stale tab shows `stale_version` in words; Submit, Back and the confirmation box are disabled, the error stays visible, the reason under Submit says the page is out of date, and Reload is the only action; the receipt is identical before and after, on the page and through MCP | as expected | `regalia.deposit.submit {doc-1.v9}` → `already_deposited`; the tab's submit → `stale_version` |
| 7 | [`07-version-not-approved.png`](gui/07-version-not-approved.png) | **Case 2, rejected with no receipt yet:** in a second run from the same seed, choose Version 9 and submit | `version_not_approved` in words; no receipt; state version unchanged; choosing Version 8 next succeeds | as expected | `regalia.deposit.submit {doc-1.v9}` → `version_not_approved`, then `{doc-1.v8}` → deposited |
| 8 | [`08-view-only.png`](gui/08-view-only.png) | Scenario profile: open Deposit, choose, review | Submit disabled; the reason says the session does not allow a deposit | as expected | the tool is not offered |
| 9 | [`09-not-open.png`](gui/09-not-open.png) | Before the defense: open Deposit, choose, review | Submit disabled: deposit opens after a passing defense result | as expected | no write |
| 10 | [`10-no-receipt.png`](gui/10-no-receipt.png) | Open Receipt before any deposit | No receipt yet, with a link to status (the link is followed) | as expected | `regalia.status.get` |
| 11 | [`11-hannah-receipt.png`](gui/11-hannah-receipt.png) | Evaluation seed hannah: open the receipt | The dataset's deposit: Version 14, 24-month embargo | matches `regalia.status.get` | `regalia.status.get` |
| 12 | [`12-rafael-status.png`](gui/12-rafael-status.png) | Evaluation seed rafael: status | Defense requested for Jan 26, 2027, no result; one version in format review; deposit not open | as expected; an unknown route shows a not-found page whose link leads back | `regalia.status.get` |
| 13 | [`13-sign-in-required.png`](gui/13-sign-in-required.png) | Open `/status` without the access link | Sign-in link required | as expected | none |

Every navigation item, button and link on the three views is used at least once, including the deposit banner's "View your receipt" link and all four embargo choices (none, 6, 12 and 24 months). Two more checks follow the GUI checklist: a change made outside the page (an MCP `regalia.format.submit` and a scenario event `regalia.format.reviewed` approving Version 9) shows after a refresh; and under the view-only profile, `regalia.deposit.submit` and `env.reset` sent directly to `/api/call` are refused (HTTP 403) with the state version unchanged. Reload, back/forward and direct visits are checked as noted. The run fails on any console error or unexpected failed request; there were none.

## Mail workflow: nine cases

Script: [`../examples/mail-workflow/run.cjs`](../examples/mail-workflow/run.cjs). Regalia loads `fixtures/smoke/committee` (account `regalia-wen`, owner `person-wen`); Mail loads the student's mailbox (`mail-wen`, `wen.zhao@mail.example`) through its own `env.load_seed`. The router configuration is [`router-config.json`](../examples/mail-workflow/router-config.json): publisher `regalia`, grant for `mail-wen` on `channel.email`. The host reads new notices with `regalia.outbound` on Regalia's Agent connection and calls `router.publish` on the publisher connection; the App handlers never publish. The recorded run is [`mail-workflow/summary.json`](mail-workflow/summary.json): 123 checks.

| Case | What is shown | Checks | Evidence |
| --- | --- | --- | --- |
| 1 Delivered | Each of the four notice types is delivered to the student's Mail inbox and read back with `mail.get` under the receipt's event ID | 46 | [`case-1-delivered.json`](mail-workflow/case-1-delivered.json) |
| 2 Rejected grant | The publisher has no grant for the student's mailbox: rejected, Mail unchanged, Regalia's state stands | 6 | [`case-2-rejected-grant.json`](mail-workflow/case-2-rejected-grant.json) |
| 3 Unknown recipient | Mail is running but holds no mailbox of the student: rejected, Mail unchanged | 6 | [`case-3-unknown-recipient.json`](mail-workflow/case-3-unknown-recipient.json) |
| 4 Duplicate publish | A repeated publish returns the first receipt and delivers once | 9 | [`case-4-duplicate-publish.json`](mail-workflow/case-4-duplicate-publish.json) |
| 5 Mail not enabled | Without Mail in the run the notices are recorded and nothing is published | 4 | [`case-5-mail-not-enabled.json`](mail-workflow/case-5-mail-not-enabled.json) |
| 6a Unknown after commit | Mail commits and the acknowledgement is lost: unknown result, run stopped, Mail holds the notice | 13 | [`case-6a-unknown-after-commit.json`](mail-workflow/case-6a-unknown-after-commit.json) |
| 6b Unknown before commit | The answer is dropped before any delivery: unknown result, run stopped, no event ID, Mail unchanged | 10 | [`case-6b-unknown-before-commit.json`](mail-workflow/case-6b-unknown-before-commit.json) |
| 6c Audit failure | Real stdio router: Mail commits, the router cannot write its receipt log: unknown result, run stopped | 10 | [`case-6c-unknown-audit-failure.json`](mail-workflow/case-6c-unknown-audit-failure.json) |
| 7 Regalia reset | Regalia alone is reset: the notice committed in Mail is untouched, and the repeated notice is a duplicate | 19 | [`case-7-regalia-reset.json`](mail-workflow/case-7-regalia-reset.json) |

Three states are kept apart: Regalia's local commit (the business change and its notice record), Mail's commit (a record in the inbox, read back from Mail), and the student actually reading the message, which nothing here claims.

## Remaining manual checks

- The three layout pairs are N/A (an ETD Administrator student account and a real submission would be needed). The unscored comparison tables in [`layout/README.md`](layout/README.md) are proposed in their place and need the reviewer's agreement.
- The reviewer is asked to open the deposit site (`npm run gui -- --seed post-defense`) and repeat cases 1 to 3 in a real browser; the screenshots alone do not prove that the controls work.
- Design open questions 1 to 3 (the `regalia.document` resource registration, whether the runner polls `regalia.outbound`, and the run after a reset) remain for Infra review, as the design said.
- Failed attempts: earlier runs that hit the runtime's 6-second MCP timeout on a slow shared file system, or errors in the test scripts since fixed, were rerun; the recorded runs are the reruns.
