# Review evidence

This index maps each workflow of the approved plan to its tests, reports, data and GUI evidence, following [submission evidence](../../../docs/submission-evidence.md). The approved scope, at commit `0c419dc2` of the proposal, is MCP and ten web pages that follow Allianz Travel Insurance's pages; there is no reviewer console. All commands run from `apps/tripmend/` in the public checkout unless they say otherwise.

## GUI evidence

| Evidence | Where | Status |
| :--- | :--- | :--- |
| Ordered start, action and result screenshots for workflows 1 to 5 and the five error cases, each step with its expected and observed result and, for writes, the state read back over MCP | [gui/sequences.json](gui/sequences.json) and the pictures in [gui/](gui/) | Passed: 48 screenshots in ten sequences, written by `npm run evidence:gui` on 28 December 2026 with the final pictures. |
| Browser tests in Chromium: the sequences, every route directly, after a reload and through back and forward, every link followed, each write read back through a separate MCP connection, Infra events applied before a reload, Infra operations refused from the page, no console errors | `tests/web.browser.cjs`, run with `npm run test:web` | 16 of 16 checks passed on 28 December 2026. |
| Reference screenshots of Allianz's pages and the layout comparison of the ten scored pairs | [layout/README.md](layout/README.md), with the side-by-side [report](layout/report/index.html) | Incomplete: seven pairs scored, average 0.82 against a pass mark of 0.50; the quote results and traveler information captures are pending; the claim tool's first step cannot be scored |

The sequences and the browser tests run on a new run of the okonjo evaluation account at its clock, 31 December 2026 at 18:00 in `America/Chicago`, seen as Chidi Okonjo, at a 1440 by 900 viewport. Insurer and carrier actions and the passing of time come from Infra on a separate connection; the pages never get one.

| Sequence | Workflow | What it shows |
| :--- | :--- | :--- |
| `rules` | 1 | Our plans, the Plus plan, the coverage alerts and an alert, My account, a policy and the document checklist, all reached from visible navigation. |
| `purchase` | 2 | The quote form's own check, a quote for two travelers, the add-on switched on for $403.20, traveler information, the purchase and the new policy in My account. |
| `change` | 3 | New trip dates, a $900.00 excursion priced at $54.00 as a standard layer, and a second policy cancelled in its free look after a confirmation that states the $48.00 refund. |
| `claim` | 4 | A trip delay claim from the policy choice to submission, with two uploaded receipts, two expense lines and a carrier notice satisfied by a verified delay; then the insurer's request for a receipt and the response. |
| `decision` | 5 | A decision by category, $260.00 of $305.00; an appeal; a revised decision for $305.00; and the payout, scheduled and then paid. |
| `premium` | 2, error | A changed trip cost with the old total, refused with `premium_mismatch`; then the updated price. |
| `free-look` | 3, error | A cancellation after the free look, refused with `free_look_ended`. |
| `missing-document` | 4, error | A submission without the carrier notice, refused with `documents_missing`; then the draft withdrawn. |
| `late-appeal` | 5, error | An appeal after the appeal period, refused with `appeal_window_closed`. |
| `stale` | 3, error | A form opened before a change made over MCP, refused with the stale-version conflict; then the reload that shows the change. |

## Evidence files

| Evidence | File | Produced by |
| :--- | :--- | :--- |
| Notices delivered to the real Mail 1.3.0 through Infra's router: seven notices in the inbox, each Mail record joined to its committed receipt, a duplicate publish delivered once, a refused grant and an unknown recipient leaving both Apps unchanged; 17 named checks | [reports/mail-integration.json](reports/mail-integration.json) | `npm run evidence` writes it; `npm run test:mail` reruns the checks |
| Files read from the real Mail 1.3.0, Files 1.0.0 and Messages 1.0.0 with their own tools and attached to a Tripmend claim: the same bytes and hash in Tripmend, the source Apps unchanged, a wrong hash refused without change, the read-back answer, and the claim submitted with these documents; 14 named checks | [reports/document-sources.json](reports/document-sources.json) | `npm run evidence` writes it; `npm run test:documents` reruns the checks |
| The twelve evaluation seeds loaded on the public runtime with `env.load_seed` and their document bundles, and read back through the Agent tools; purchases and incidents per month compared with the coverage report | [dataset/readback.json](dataset/readback.json) | `npm run evidence` writes it; `npm run test:evaluation` reruns it |
| One notice of each of the eight types, each valid against Mail's wire schema | [../examples/notices.json](../examples/notices.json) | `tests/suite-notices.cjs` rebuilds them from the smoke fixture and compares; `TRIPMEND_WRITE=1 npm test` rewrites the file |
| Date coverage per month and field, distinct local dates per account and overall, statuses at each clock, months without records and the hash of every output file | [../data/evaluation/coverage.md](../data/evaluation/coverage.md), [coverage.json](../data/evaluation/coverage.json), [index.json](../data/evaluation/index.json) | `npm run dataset`; `npm run dataset:check` and `tests/suite-datasets.cjs` compare byte for byte |
| The package under the public verifier: manifest, schemas, business tests, the example event, Agent and Infra separation, seed loading with files, event replay and conflict, a separate run and reset | `.artifacts/tripmend-verify.json` (not stored here) | `npm run app:verify -- --app apps/tripmend --output .artifacts/tripmend-verify.json` from the repository root |

The verifier's report is not stored in this folder, because it records a hash of the whole package, and adding the report would change that hash. `.artifacts/` is ignored by git.

## Verification record

Recorded on 28 December 2026, at the build commits that follow the approved commit `0c419dc2`, with Node 24.11.1, public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0, Files 1.0.0, Messages 1.0.0, Playwright 1.56.1 and Chromium. Node 18 was not available on the author's machine; the code avoids features newer than Node 18, and GitHub CI runs Node 18 and Node 22.

| Command | Result |
| :--- | :--- |
| `npm test` | 87 of 87 tests passed |
| `npm run test:runtime` | 1 of 1 test passed |
| `npm run test:mail` | 2 of 2 tests passed |
| `npm run test:documents` | 1 of 1 test passed |
| `npm run test:evaluation` | 1 of 1 test passed, 12 seeds loaded |
| `npm run test:web` | 16 of 16 checks passed |
| `npm run example` | the request for information reached `cl-2` by its trip, type and incident date; exit code 0 |
| `npm run gui` | the Host started on the okonjo account and printed its access link; stopped by hand |
| `npm run contracts` and `npm run contracts:check` | no change, exit code 0 |
| `npm run dataset` and `npm run dataset:check` | 177 files written and checked, no change, exit code 0 |
| `npm run evidence` | 4 of 4 tests passed; reports rewritten |
| `npm run evidence:gui` | 16 of 16 checks passed |
| `npm run contracts:check`, from the repository root | passed, exit code 0 |
| `npm run app:verify -- --app apps/tripmend --output .artifacts/tripmend-verify.json`, from the repository root | 45 of 45 checks passed; the `business` and `event-example` stages passed; exit code 0. In the verifier's copy, 86 business tests pass and one is skipped, because Mail is not beside the copy for the byte comparison of its wire schema |
| `node apps/tripmend/dev/layout.cjs candidate`, `reference` and `compare`, from the repository root | 10 of 10 Tripmend pages and 8 of 10 Allianz pages measured; 7 pairs scored, average 0.82; incomplete until the two quote captures exist |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Rules and coverage (read-only) | Required. MCP and web pages; Tripmend 1.0.0, runtime 1.6.0 | Pairs `plans` 0.86, `plan` 0.94, `alerts` 0.93, `alert` 0.87, `checklist` 0.69 ([layout](layout/README.md)); `account` and `policy` N/A, sign-in or a real policy needed | MCP: `tripmend.account.get`, `tripmend.rules.get` with every rule in words, `tripmend.policies.list`, `tripmend.policy.get`, `tripmend.known_events.list`. GUI: sequence `rules` | `suite-rules.cjs`, `suite-policies.cjs`, `suite-core.cjs` (reads change nothing), `web.browser.cjs` | No App dependency | Policies, layers and known events in every seed ([coverage](../data/evaluation/coverage.md)) | MCP, GUI and layout passed |
| 2. Quote and purchase | Required. MCP and web pages | Pairs `home` 0.64; `results` and `travelers` pending capture, refused to an automated browser; `complete` N/A, a real purchase needed | MCP: the plan's trace, $403.20 quoted and bought with 40320; 40000 refused with `premium_mismatch`; the add-on outside its window refused. GUI: sequences `purchase` and `premium` | `suite-rules.cjs` (premiums, windows at day 14 and day 15), `suite-policies.cjs`, `suite-core.cjs` (replay), `web.browser.cjs` | No App dependency | Purchases in every month ([coverage](../data/evaluation/coverage.md)) | MCP and GUI passed; layout pending the captures |
| 3. Change or cancel before departure | Required. MCP and web pages | N/A: Allianz opens a policy only for a real policy number or a signed-in account | MCP: a $900.00 layer for $54.00, `trip_started` after departure; a free-look refund of $403.20 on day 10 and `free_look_ended` on day 11. GUI: sequences `change`, `free-look` and `stale` | `suite-policies.cjs`, `suite-rules.cjs` (windows across daylight-saving changes), `web.browser.cjs` | No App dependency | 15 added costs, 6 date changes and 6 free-look cancellations in the dataset | Passed; no layout pair by plan |
| 4. Claims | Required. MCP and web pages | Pairs `claims` 0.84, `checklist` 0.69; `claim_start` unscored, too little text on Allianz's page; `claim_steps` and `claim` N/A, a real policy or claim needed | MCP: create, edit lines, attach and remove documents, submit, answer a request, withdraw and appeal; the plan's delay-claim trace and the longer path. GUI: sequences `claim` and `missing-document` | `suite-claims.cjs`, `suite-documents.cjs`, `suite-rules.cjs` (`payable` and deadlines at day 90 and day 91, day 60 and day 61), `web.browser.cjs` (uploads with their SHA-256) | No App dependency for the claim itself | 50 claims in every status ([coverage](../data/evaluation/coverage.md)) | MCP and GUI passed; layout scored except `claim_start`. A download answers `not_available` until the registration is added |
| 4. Documents from Mail, Files and Messages | Delivered optional; Mail 1.3.0, Files 1.0.0, Messages 1.0.0 | N/A: separate Agent calls, no page | A delay letter delivered to Mail, a receipt stored in Files and a receipt sent in Messages, each read with the source App's tool and passed to `tripmend.claim.document.add` | `tests/documents.integration.cjs`, `suite-documents.cjs` | Tripmend stores the source's bytes and SHA-256; the sources are unchanged; a wrong hash changes nothing ([report](reports/document-sources.json)) | N/A | Passed. Reading the stored bytes back through the real Core answers `not_available` until Infra adds the resource-access registration |
| 5. Decisions and payouts | Required. Infra events, shown on the claim page | N/A: Allianz shows a claim only for a real claim | MCP: the six events with the plan's example lines, verbatim, matched by trip, type and incident date: a 14-hour delay, a request for a receipt, $200.00 of $305.00 paid by `pay_up_to_limit`, $250.00 refused with `over_limit`, a revised appeal, a declared storm, an issued certificate; the longer path; no match; multiple matches. GUI: sequences `decision` and `late-appeal` | `suite-events.cjs`, `suite-rules.cjs` (selectors and decisions), `tests/runtime.integration.cjs` (rollback, replay and `no_match` on the real Core), `web.browser.cjs` | No App dependency | Decisions, appeals and payouts in the dataset | Passed; no layout pair by plan |
| 6. Notices to Mail | Delivered optional; Mail 1.3.0, runtime 1.6.0 | N/A: notices have no page | The eight notice types recorded with their changes; `tripmend.outbound`, then `infra/sender.cjs` calls `router.publish` | `suite-notices.cjs`, `tests/mail.integration.cjs` | Real Mail inbox record whose ID is the receipt's event ID; duplicates delivered once; refusals leave both Apps unchanged ([report](reports/mail-integration.json)) | 326 notices in the dataset | Passed. A runner must call the sender; this is the plan's platform dependency |
| Calendar | Optional, Agent calls only | N/A | An Agent may read trip dates with `calendar.list` and add reminders with `calendar.create`; Tripmend has no Calendar code and sends Calendar nothing | N/A | N/A | N/A | N/A: no App integration to demonstrate |
| Evaluation dataset, 2025-01-01 to 2026-12-31 | Required by the plan; all synthetic | N/A | `scripts/generate-dataset.cjs`, then `env.load_seed` for each seed with its document bundle | `suite-datasets.cjs`, `tests/evaluation.integration.cjs` | Loaded with `contribution/dataset.evaluation.json` and each seed's catalog ([readback](dataset/readback.json)) | [coverage.md](../data/evaluation/coverage.md): 452 distinct dates, every month covered, no real or mixed records | Passed. Human review of realism pending |
| Validation and reset | Required | N/A | Stale and duplicate writes, rollback of data, files and clock, refused history, a separate run, reset to the loaded baseline with its files, and the Agent's lack of Infra operations; from the page, Infra operations refused by the Host | `suite-core.cjs`, `tests/runtime.integration.cjs`, `web.browser.cjs`, `app:verify` (45 checks) | N/A | N/A | Passed |

## Remaining manual checks

- The realism and variety of the twelve evaluation accounts, their claims and their generated documents.
- The wording of the eight notice types and of the rules in words.
- The readings of the proposal listed in the [README](../README.md#readings-of-the-proposal), in particular those added for the approved revision.
- That each page reads as Allianz's page by eye, set beside its reference capture, and the "what still differs" column of [layout/README.md](layout/README.md).
- The ordered screenshots in [gui/](gui/), against the expected and observed results in `gui/sequences.json`.

## Open questions

- Whether Infra adds the resource-access registration that the plan proposes at `runtime/registrations/tripmend.json`, so that document bytes can be read through `tripmend.claim.document.get` and `tripmend.policy.document.get` on the real runtime. Until then those reads answer `not_available`.
- Whether the runner will poll `tripmend.outbound` and publish with `infra/sender.cjs`, as the plan assumes. Without it, a Task can deliver the same notice with Mail's own events.
- After a reset, the plan assumes that the runner starts a new run for Tripmend, Mail and the router, because notices already delivered to Mail stay there.
