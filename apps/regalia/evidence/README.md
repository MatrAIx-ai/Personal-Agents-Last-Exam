# Regalia: delivery evidence index

This index maps each approved workflow to its evidence, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md). Every item names the command that produces it and where its output is. All of it can be rerun from a clean public checkout with no package install, except the browser checks, which need Playwright with Chromium.

## Scope and versions

| Item | Value |
| --- | --- |
| Approved scope | [`proposals/environment/regalia.md`](../../../proposals/environment/regalia.md), approved on PR #223 at `52ec11e` (blob `6a89f2e`), unchanged. Implementation choices the design left open are listed in the package [README](../README.md#differences-from-the-approved-design). |
| Interfaces | MCP (25 Agent tools, six Infra events), and the student submission site on the public Web Host, whose pages follow the student side of Vireo 4.3.3. Both read and write the same run-scoped state through the Agent tools. |
| Regalia | App package 1.0.0 (`app.json`) |
| Runtime | public runtime 1.6.0 (root `package.json`), Core API 1.2.0, Messaging router 1.2.0 |
| Mail | 1.3.0, the pinned package `examples/apps/mail`. Wire schema SHA-256 `74d5a4b4406b7ac1870dbecc114cae3f8978846a6e9999b46d33b7470598b4f0`, identical to this package's copy (recorded in [`mail-workflow/summary.json`](mail-workflow/summary.json)). |
| Connections delivered in v1 | **Mail only.** Calendar is optional in the design and needs no App code (the agent uses Calendar's own tools); Files and Contacts likewise. No evidence is claimed for them. |
| Platform file outside the package | [`runtime/registrations/regalia.json`](../../../runtime/registrations/regalia.json): maps the `document` asset type to `regalia.document.get` (design, open question 1). |
| Checkout | branch `env-regalia`, merged with upstream `main` at `43bb3f3`. The recorded runs were made on this tree before it was committed. |
| Node.js | v22.24.0 for every log, `mail-workflow/` and the screenshots, all of 2026-12-30. `package.json` declares `>=18`; no other version was tried. |
| Browser | Python Playwright with Chrome for Testing 159 (headless, `REGALIA_BROWSER_CHANNEL=chrome`), viewport 1440 × 900, for the browser test and its screenshots in `gui/`. `layout/` was measured with the same Chrome and viewport on both sides. |
| Reference product | [Vireo](https://github.com/TexasDigitalLibrary/Vireo) 4.3.3 at `d6d8cae89`, built from source and run locally with invented data; see [`layout/README.md`](layout/README.md). |
| Real-site data | None in the seeds. Why each record kind is synthetic: [`data/record-kinds.md`](data/record-kinds.md). |

The logs in [`logs/`](logs/) were made from a copy of the checkout in local memory, with the same commands; local paths in them are replaced by `<checkout>` and `<image-dir>`.

Commands are run from `apps/regalia/` unless they say "from the root".

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Committee: propose, withdraw, member responses, office decision, the 21-day lock | required | N/A: MCP only | none (MCP only) | `npm test`, [`logs/package-npm-test.txt`](logs/package-npm-test.txt) | none | none | Passed |
| 2. Defense request: request, reschedule, cancel, derived deadlines, result | required | N/A: MCP only | none | same | none | none | Passed |
| 3. Committee copy and delay: snapshot submissions, deadline at 23:59, delay up to three business days, closure days | required | N/A: MCP only | none | same; `tests/rules.test.cjs` covers the deadline cases across midnight, weekends and closure days | none | none | Passed |
| 4. Format review and deposit (MCP) | required | N/A: MCP only | none | same; including the deposit rule tests (an older approved version deposits after `passed_with_revisions`; a newer unapproved one fails with `version_not_approved`) | none | none | Passed |
| 4. Submission, format review and deposit (student web pages) | required; pages extended after Vireo (see the package README, differences) | [layout 0.86 -> pass](layout/report/index.html), 17 scored pairs, 3 N/A: [`layout/README.md`](layout/README.md) | [Web page sequence](#web-page-sequence) below; screenshots in [`gui/`](gui/) | `npm run test:gui`, [`logs/test-gui.txt`](logs/test-gui.txt): 135 checks, no console error; `tests/application.test.cjs`: 7 tests | none | none | Passed |
| 5. Notices to Mail 1.3.0 | required (v1 scope) | N/A: no GUI in this workflow | [Mail workflow](#mail-workflow-nine-cases) below | `npm run test:mail`, [`logs/test-mail.txt`](logs/test-mail.txt): 8 tests | read back from Mail's own inbox with `mail.get`: [`mail-workflow/`](mail-workflow/) | none | Passed: 123 checks in 9 cases; `npm run evidence:mail:check` reruns the workflow and compares it with the committed files: [`logs/evidence-mail-check.txt`](logs/evidence-mail-check.txt) |
| Agent cannot call Infra; read-only profile; stale, duplicate and conflicting writes; rollback of rejected events; reset to the loaded baseline; the smoke seeds load | required | — | — | `npm test` (`tests/runtime.test.cjs`, real Core) | — | — | Passed |
| Generated contracts, fixtures and six event examples | required | — | — | `npm run contracts:check`, `npm run fixtures:check`: [`logs/contracts-check.txt`](logs/contracts-check.txt), [`logs/fixtures-check.txt`](logs/fixtures-check.txt) | — | — | Passed |
| Public verifier on the package alone | required | — | — | from the root: `npm run app:verify -- --app apps/regalia --output .artifacts/regalia.json` | — | — | Passed, 44 of 44 checks: [`logs/app-verify.txt`](logs/app-verify.txt); `runtime/build-contracts.cjs --check` passed: [`logs/build-contracts-check.txt`](logs/build-contracts-check.txt). The report stays outside the package, because the verifier hashes every package file and a report stored inside could never match its own tree. |
| Shared contract copies unaffected | required | — | — | from the root: `node runtime/build-contracts.cjs --check` | — | — | Passed in the author's run |
| Evaluation dataset, 2025-01-01 through 2026-12-31 | required | — | — | `npm run dataset:check`, `npm run dataset:report:check`: [`logs/dataset-check.txt`](logs/dataset-check.txt) | — | [`../datasets/evaluation/coverage.md`](../datasets/evaluation/coverage.md) | Passed: 379 dated records in 8 seeds; at least 10 in each of the 24 months (fewest: 10, in 2026-05 and 2026-09). Every status is reached; the delay status `approved` only in history (see coverage.md, "History only"). |
| Data report in the `env-real-data` format: every record kind is private and synthetic, with its reason; manifest; one label per record ID; leak scan | required | — | — | `npm run real-data:check`, [`logs/real-data-check.txt`](logs/real-data-check.txt); from the root: `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/regalia` | — | [`data/record-kinds.md`](data/record-kinds.md), [`data/real-data.json`](data/real-data.json), [`data/labels.json`](data/labels.json), [`data/real-data-report.md`](data/real-data-report.md), [`data/real-data-report.html`](data/real-data-report.html) | Passed: 213 records of 8 kinds, all synthetic; no leak found |
| Dataset loading and retrieval through the claimed interfaces | required | — | — | `npm run test:dataset`, [`logs/test-dataset.txt`](logs/test-dataset.txt) | — | — | Passed: each seed loads through `env.load_seed` on real Core; the Agent read tools return the reported count of every record kind |

## Web page sequence

Test: `tests/gui-browser.cjs` starts one Host per run through `scripts/gui-host.cjs` (only Regalia loaded), opens its own Agent and Infra MCP connections to the same runs, and drives `tests/gui_browser.py` (Python Playwright). Page actions are checked through MCP reads of the same run. The report is written to `<checkout>/.artifacts/regalia-gui/browser-report.json`.

Runs: `newstudent` (smoke seed `before-application`), `corrections` and `hannah` (the default evaluation seed), `permitted` and `rejected` (smoke seed `post-defense`: passed with revisions, Version 8 approved before the defense, Version 9 added after it without an approval), `viewonly` (`post-defense`, scenario profile), `notopen` (smoke seed `minimal`), `priyanka` and `rafael` (evaluation seeds). Tool names below leave out the prefix `regalia.`. Every row was observed as expected.

| # | Screenshot | Action | Expected and observed | Tool call and stored record |
| --- | --- | --- | --- | --- |
| 1 | [`01-personal-information.png`](gui/01-personal-information.png) | New student (`before-application`): New Submission, Start, fill in step 1. A wrong phone number and a save after an outside change are refused | Prefilled fields; each field saved when left; the refusals are shown beside the field and store nothing | `application.update`; `stale_version` for the stale save |
| 2 | [`02-license-agreement.png`](gui/02-license-agreement.png) | Step 2: accept both agreements | Both stored | `application.update` |
| 3 | [`03-document-information.png`](gui/03-document-information.png) | Step 3, reached from a fix link: abstract, keywords (add, remove), subjects, semester, earlier publication, embargo | Stored values equal `application.get` | `application.update` |
| 4 | [`04-file-upload.png`](gui/04-file-upload.png) | Step 4: a .docx and a 17 KB PDF are refused; replace the manuscript; add two files, delete one | Version 5 of the manuscript; one supplemental file | `document.add`, `application.add_file`, `application.remove_file` |
| 5 | [`05-confirm-submit.png`](gui/05-confirm-submit.png) | Continue to Review | Everything read back; Confirm & Submit enabled (it was disabled with a fix link per gap before) | none |
| 6 | [`06-submission-complete.png`](gui/06-submission-complete.png) | Confirm & Submit | Submission Complete; the form is closed; history shows Submitted | `application.submit` → version 5 in format review |
| 7 | [`07-history.png`](gui/07-history.png) | Default seed hannah: Submission History | Needs Correction, with Edit | `application.get` |
| 8 | [`08-view-needs-correction.png`](gui/08-view-needs-correction.png) | Open the submission; download the feedback file; leave a message; page through the activity list | The two corrections; Corrections Completed is disabled until a new version is uploaded | `application.message`, `document.get` |
| 9 | [`09-corrections-confirm.png`](gui/09-corrections-confirm.png) | Replace the manuscript, click Corrections Completed | "Are you sure?"; nothing is sent yet | `document.add` → version 16 |
| 10 | [`10-submission-corrected.png`](gui/10-submission-corrected.png) | Confirm | Submission Corrected; history shows Corrections Received; a scenario approval then shows as Approved | `application.submit` → version 16 in format review |
| 11 | [`11-deposit-choose.png`](gui/11-deposit-choose.png) | Post-defense seed: Final Deposit | Versions with their status, the unapproved ones marked; the planned embargo preselected; Review disabled with its reason | `status.get`, `policy.get` |
| 12 | [`12-deposit-review.png`](gui/12-deposit-review.png) | Choose Version 8 and "1 year", reload (choices kept), Review, Back, Review, tick the box | Summary with version, SHA-256, embargo and "A deposit is final"; Submit disabled until the box is ticked | none |
| 13 | [`13-receipt.png`](gui/13-receipt.png) | **Case 1, permitted:** Submit deposit | Receipt names Version 8 and a 1-year embargo; the same after a reload and in `status.get` | `deposit.submit {doc-1.v8, 12}` → `dep-1` |
| 14 | [`14-stale-tab.png`](gui/14-stale-tab.png) | **Case 3, rejected with a receipt:** submit Version 9 through MCP, then from a tab opened before the deposit | MCP returns `already_deposited`; the tab shows `stale_version` in words and offers only Reload; the receipt is unchanged | `already_deposited`; `stale_version` |
| 15 | [`15-version-not-approved.png`](gui/15-version-not-approved.png) | **Case 2, rejected with no receipt yet:** second run from the same seed, submit Version 9 | `version_not_approved` in words; no receipt; state version unchanged; Version 8 next succeeds | `version_not_approved`, then deposited |
| 16 | [`16-view-only.png`](gui/16-view-only.png) | Scenario profile: choose, review | Submit, message and manuscript controls disabled with the reason; direct calls get HTTP 403 | no write tool is offered |
| 17 | [`17-not-open.png`](gui/17-not-open.png) | Before the defense (`minimal`): choose, review | Submit disabled: deposit opens after a passing defense result; the old addresses lead to the new pages | none |
| 18 | [`18-priyanka-receipt.png`](gui/18-priyanka-receipt.png) | Evaluation seed priyanka | The deposit recorded in the dataset: Version 14, 12-month embargo | `status.get` |
| 19 | [`19-sign-in-required.png`](gui/19-sign-in-required.png) | Open the site without the access link | Sign-in link required | none |

Further checks: in all nine runs, at 1280 and 1440 px, no size, status or button on the home, history and view pages breaks over two lines, and at 390 px no page scrolls sideways. An unknown route shows a not-found page whose link leads back. The run fails on any console error or unexpected failed request; there were none.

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

- The reviewer is asked to look through the layout report and agree the three N/A pairs in [`layout/README.md`](layout/README.md).
- The reviewer is asked to open the site (`npm run gui -- --seed hannah`, then `--seed before-application` and `--seed post-defense`) and repeat the sequence in a real browser; the screenshots alone do not prove that the controls work.
- Design open questions 1 to 3 (the `regalia.document` resource registration, whether the runner polls `regalia.outbound`, and the run after a reset) remain for Infra review, as the design said.
- Failed attempts: earlier runs that hit the runtime's 6-second MCP timeout on a slow shared file system, or errors in the test scripts since fixed, were rerun; the recorded runs are the reruns.
