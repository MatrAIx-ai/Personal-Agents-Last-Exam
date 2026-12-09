# Review evidence

This index maps each workflow of the approved plan to its tests, reports and data, following [submission evidence](../../../docs/submission-evidence.md). The approved scope is MCP only: Tripmend version 1 has no GUI and no reviewer console, so no reference screenshots, implementation screenshots or ordered GUI sequences are required. Every workflow below is shown through MCP calls, business tests and the real runtime. All commands run from `apps/tripmend/` in the public checkout unless they say otherwise.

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

Recorded on 2026-12-09 with Node 24.11.1, public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0, Files 1.0.0 and Messages 1.0.0. Node 18 was not available on the author's machine; the code avoids features newer than Node 18, and GitHub CI runs Node 18 and Node 22.

| Command | Result |
| :--- | :--- |
| `npm test` | 84 of 84 tests passed |
| `npm run test:runtime` | 1 of 1 test passed |
| `npm run test:mail` | 2 of 2 tests passed, 17 checks |
| `npm run test:documents` | 1 of 1 test passed, 14 checks |
| `npm run test:evaluation` | 1 of 1 test passed, 12 seeds and 170 records loaded, 115 files ready |
| `npm run dataset:check` | 176 files checked, exit code 0 |
| `npm run contracts:check` | passed, exit code 0 |
| `npm run contracts:check`, from the repository root | passed, exit code 0 |
| `npm run app:verify -- --app apps/tripmend --output .artifacts/tripmend-verify.json`, from the repository root | 45 of 45 checks passed; the `business` and `event-example` stages passed; exit code 0. In the verifier's copy, 83 business tests pass and one is skipped, because Mail is not beside the copy for the byte comparison of its wire schema |
| `npm test`, from the repository root | 22 of 22 stages passed, exit code 0 |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Rules and coverage (read-only) | Required. MCP; Tripmend 1.0.0, runtime 1.6.0 | N/A: MCP only by plan | `tripmend.account.get`, `tripmend.rules.get` with every rule in words, `tripmend.policies.list`, `tripmend.policy.get`, `tripmend.known_events.list` | `suite-rules.cjs`, `suite-policies.cjs`, `suite-core.cjs` (reads change nothing) | No App dependency | Policies, layers and known events in every seed ([coverage](../data/evaluation/coverage.md)) | Passed |
| 2. Quote and purchase | Required. MCP | N/A: MCP only by plan | The plan's trace: $403.20 quoted and bought with 40320; 40000 refused with `premium_mismatch`; the add-on outside its window refused | `suite-rules.cjs` (premiums, windows at day 14 and day 15), `suite-policies.cjs`, `suite-core.cjs` (replay) | No App dependency | Purchases in every month ([coverage](../data/evaluation/coverage.md)) | Passed |
| 3. Change or cancel before departure | Required. MCP | N/A: MCP only by plan | The plan's traces: a $900.00 layer for $54.00, `trip_started` after departure; a free-look refund of $403.20 on day 10 and `free_look_ended` on day 11 | `suite-policies.cjs`, `suite-rules.cjs` (windows across daylight-saving changes) | No App dependency | 15 added costs, 6 date changes and 6 free-look cancellations in the dataset | Passed |
| 4. Claims | Required. MCP | N/A: MCP only by plan | Create, edit lines, attach and remove documents, submit, answer a request, withdraw and appeal; the plan's delay-claim trace and appeal trace | `suite-claims.cjs`, `suite-documents.cjs`, `suite-rules.cjs` (`payable` and deadlines at day 90 and day 91, day 60 and day 61) | No App dependency for the claim itself | 50 claims in every status ([coverage](../data/evaluation/coverage.md)) | Passed |
| 4. Documents from Mail, Files and Messages | Delivered optional; Mail 1.3.0, Files 1.0.0, Messages 1.0.0 | N/A: MCP only by plan | A delay letter delivered to Mail, a receipt stored in Files and a receipt sent in Messages, each read with the source App's tool and passed to `tripmend.claim.document.add` | `tests/documents.integration.cjs`, `suite-documents.cjs` | Tripmend stores the source's bytes and SHA-256; the sources are unchanged; a wrong hash changes nothing ([report](reports/document-sources.json)) | N/A | Passed. Reading the stored bytes back through the real Core answers `not_available` until Infra adds the resource-access registration |
| 5. Decisions and payouts | Required. Infra events | N/A: MCP only by plan | The six events with the plan's example lines: a 14-hour delay, a request for a receipt, $200.00 of $305.00 paid, $250.00 refused with `over_limit`, a revised appeal, a declared storm, an issued certificate | `suite-events.cjs`, `tests/runtime.integration.cjs` (rollback and replay on the real Core) | No App dependency | Decisions, appeals and payouts in the dataset | Passed |
| 6. Notices to Mail | Delivered optional; Mail 1.3.0, runtime 1.6.0 | N/A: MCP only by plan | The eight notice types recorded with their changes; `tripmend.outbound`, then `infra/sender.cjs` calls `router.publish` | `suite-notices.cjs`, `tests/mail.integration.cjs` | Real Mail inbox record whose ID is the receipt's event ID; duplicates delivered once; refusals leave both Apps unchanged ([report](reports/mail-integration.json)) | 326 notices in the dataset | Passed. A runner must call the sender; this is the plan's platform dependency |
| Calendar | Optional, Agent calls only | N/A | An Agent may read trip dates with `calendar.list` and add reminders with `calendar.create`; Tripmend has no Calendar code and sends Calendar nothing | N/A | N/A | N/A | N/A: no App integration to demonstrate |
| Evaluation dataset, 2025-01-01 to 2026-12-31 | Required by the plan; all synthetic | N/A | `scripts/generate-dataset.cjs`, then `env.load_seed` for each seed with its document bundle | `suite-datasets.cjs`, `tests/evaluation.integration.cjs` | Loaded with `contribution/dataset.evaluation.json` and each seed's catalog ([readback](dataset/readback.json)) | [coverage.md](../data/evaluation/coverage.md): 452 distinct dates, every month covered, no real or mixed records | Passed. Human review of realism pending |
| Validation and reset | Required | N/A | Stale and duplicate writes, rollback of data, files and clock, refused history, a separate run, reset to the loaded baseline with its files, and the Agent's lack of Infra operations | `suite-core.cjs`, `tests/runtime.integration.cjs`, `app:verify` (45 checks) | N/A | N/A | Passed |

## Remaining manual checks

- The realism and variety of the twelve evaluation accounts, their claims and their generated documents.
- The wording of the eight notice types and of the rules in words.
- The readings of the proposal listed in the [README](../README.md#readings-of-the-proposal), in particular the four added in the second stage.

## Open questions

- Whether Infra adds the resource-access registration that the plan proposes at `runtime/registrations/tripmend.json`, so that document bytes can be read through `tripmend.claim.document.get` and `tripmend.policy.document.get` on the real runtime. Until then those reads answer `not_available`.
- Whether the runner will poll `tripmend.outbound` and publish with `infra/sender.cjs`, as the plan assumes. Without it, a Task can deliver the same notice with Mail's own events.
- After a reset, the plan assumes that the runner starts a new run for Tripmend, Mail and the router, because notices already delivered to Mail stay there.
