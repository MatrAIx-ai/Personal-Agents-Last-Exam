# Review evidence

This index maps each workflow of the approved plan to its tests, reports and data. Keyhollow is MCP only at this stage; the GUI and its screenshot evidence come in a later stage. All commands run from `apps/keyhollow/` in a public checkout unless they say otherwise.

| Evidence | File | Produced by |
| :--- | :--- | :--- |
| Notices delivered to real Mail 1.3.0 through Infra's router: the inbox record, its link to the committed receipt, a duplicate publish, a refused grant and an unknown recipient, 17 named checks | [reports/mail-integration.json](reports/mail-integration.json) | `npm run evidence` writes it; `npm run test:mail` reruns the checks |
| One notice of each of the five types, each valid against Mail's wire schema | [../examples/notices.json](../examples/notices.json) | `tests/suite-events.cjs` rebuilds them from the smoke fixture and compares; `KEYHOLLOW_WRITE=1` rewrites the file |
| The three evaluation datasets loaded on the public runtime with `env.load_seed` and read back month by month through `keyhollow.activity.list` | [dataset/readback.json](dataset/readback.json) | `npm run evidence` writes it; `npm run test:evaluation` reruns it |
| Date coverage by month and record type, distinct dates, first and last dates, generator version and seed | [../data/evaluation/coverage.md](../data/evaluation/coverage.md), [coverage.json](../data/evaluation/coverage.json), [index.json](../data/evaluation/index.json) | `npm run dataset`; `npm run dataset:check` and `tests/suite-datasets.cjs` compare byte for byte |
| Planted secrets found by the leak index in records written by the real Messages, Mail and Notes Apps | `tests/leak.integration.cjs` (assertions only) | `npm run test:leak` |

## Verification record

Recorded on 2026-12-09 with Node 24.11.1, public runtime 1.6.0, Core API 1.2.0 and Mail 1.3.0. Node 18 was not available on the author's machine.

| Command | Result |
| :--- | :--- |
| `npm test` | 65 of 65 tests passed |
| `npm run contracts:check` | passed |
| `npm run test:mail` | 2 of 2 tests passed, 17 checks |
| `npm run test:leak` | 1 of 1 test passed |
| `npm run test:evaluation` | 1 of 1 test passed, 3 datasets by 24 months |
| `npm run dataset:check` | passed |
| `npm run contracts:check`, from the repository root | passed |
| `npm run app:verify -- --app apps/keyhollow --output .artifacts/keyhollow.json`, from the repository root | 46 of 46 checks passed; the `business` and `event-example` stages passed; exit code 0 |
| `npm test`, from the repository root | 22 of 22 stages passed |

The verifier's JSON report is not stored in this folder, because it records a hash of the whole package, and adding the report would change that hash. Rerun the command above to reproduce it; `.artifacts/` is ignored by git.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Items and history | Required. MCP delivered; Keyhollow 1.0.0, runtime 1.6.0 | N/A at this stage: the GUI is a later stage | create, update, move, trash, restore from trash and from an earlier revision | `suite-items.cjs` | No App dependency | Revisions in every month of each dataset ([coverage](../data/evaluation/coverage.md)) | Passed. GUI pending |
| 2. Revealing a secret | Required. MCP delivered | N/A at this stage | reveal with a purpose, an earlier revision, a one-time code; refusals | `suite-items.cjs` | No App dependency | Reveal records in each dataset | Passed |
| 3. Matching a site | Required. MCP only, as the plan states | N/A: MCP only by plan | subdomain match; lookalikes by edit distance and by a hyphen and a word | `suite-items.cjs`, `suite-rules.cjs` | No App dependency | N/A | Passed |
| 4. Sharing | Required. MCP delivered | N/A at this stage | vault creation and access changes; links created, viewed, exhausted, expired and revoked | `suite-organization.cjs`, `suite-sharing.cjs`, `suite-events.cjs` | No App dependency | Links and views in each dataset | Passed. GUI pending |
| 5. Members | Required. MCP delivered | N/A at this stage | invite, accept, leave, remove; the last-manager guard | `suite-organization.cjs`, `suite-events.cjs` | No App dependency | 3 or 4 membership changes per dataset | Passed. GUI pending |
| 6. Security report | Required. MCP delivered | N/A at this stage | breach reports, rotations, former members, reuse | `suite-items.cjs`, `suite-events.cjs`, `suite-datasets.cjs` (flags reproduced by the exported rules) | No App dependency | 6 or 7 breaches per dataset | Passed. GUI pending |
| 7. Emergency access | Required. MCP delivered | N/A at this stage | offer, accept, request, approve, decline, grant at the waiting-period instant, revoke | `suite-sharing.cjs`, `suite-events.cjs` | No App dependency | Requests in each dataset; grant instants after the window listed separately | Passed. GUI pending |
| 8. Notices to Mail | Delivered optional; Mail 1.3.0, runtime 1.6.0 | N/A | `keyhollow.outbound`, then `infra/sender.cjs` calls `router.publish` | `suite-events.cjs`, `tests/mail.integration.cjs` | Real Mail inbox record whose ID is the receipt's event ID; duplicates delivered once; refusals leave both Apps unchanged ([report](reports/mail-integration.json)) | N/A | Passed |
| Evaluation datasets, 2025-01-01 to 2026-12-31 | Required by the plan; all synthetic | N/A | `scripts/generate-dataset.cjs`, then `env.load_seed` | `suite-datasets.cjs`, `tests/evaluation.integration.cjs` | Loaded with the bundle in `contribution/dataset.evaluation.json` ([readback](dataset/readback.json)) | [coverage.md](../data/evaluation/coverage.md): 391, 397 and 380 distinct dates; every month covered; no real or mixed records | Passed. Human review of realism pending |
| Leak index | Required by the plan | N/A | `evaluator/leak-index.cjs` over snapshots and execution records | `suite-leak.cjs`, `tests/leak.integration.cjs` | Real Messages, Mail and Notes records | N/A | Passed |
| Validation and reset | Required | N/A | stale and duplicate writes, rollback, reset and a separate run, through the public verifier | `app:verify` (46 checks) | N/A | N/A | Passed |

Remaining manual checks named in the plan: the realism of the three datasets, the wording of the five notices, and whether the lookalike rule flags plausible sites.
