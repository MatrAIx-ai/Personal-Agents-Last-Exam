# Review evidence

This index maps each workflow of the approved plan to its tests, reports and data. The web GUI is built and is checked through the public Web Host with Node's `fetch` and in Chromium. Its reference pages come from a free Bitwarden account that holds only made-up entries, and the layout comparison passes; the [GUI](#gui) section lists both. All commands run from `apps/keyhollow/` in a public checkout unless they say otherwise.

| Evidence | File | Produced by |
| :--- | :--- | :--- |
| Notices delivered to real Mail 1.3.0 through Infra's router: the inbox record, its link to the committed receipt, a duplicate publish, a refused grant and an unknown recipient, 17 named checks | [reports/mail-integration.json](reports/mail-integration.json) | `npm run evidence` writes it; `npm run test:mail` reruns the checks |
| One notice of each of the five types, each valid against Mail's wire schema | [../examples/notices.json](../examples/notices.json) | `tests/suite-events.cjs` rebuilds them from the smoke fixture and compares; `KEYHOLLOW_WRITE=1` rewrites the file |
| The three evaluation datasets loaded on the public runtime with `env.load_seed` and read back month by month through `keyhollow.activity.list` | [dataset/readback.json](dataset/readback.json) | `npm run evidence` writes it; `npm run test:evaluation` reruns it |
| Date coverage by month and record type, distinct dates, first and last dates, generator version and seed | [../data/evaluation/coverage.md](../data/evaluation/coverage.md), [coverage.json](../data/evaluation/coverage.json), [index.json](../data/evaluation/index.json) | `npm run dataset`; `npm run dataset:check` and `tests/suite-datasets.cjs` compare byte for byte |
| Planted secrets found by the leak index in records written by the real Messages, Mail and Notes Apps | `tests/leak.integration.cjs` (assertions only) | `npm run test:leak` |
| The GUI served by the public Web Host with the family dataset: every declared route and asset, the reads behind each page, one write for each GUI write tool read back through a separate MCP connection, a retried write, a stale version, a denied vault and the refusal of Infra operations | `tests/web.integration.cjs` (assertions only) | `npm run test:web` |
| The GUI in Chromium at 1440 by 900 and at 390 by 844: one screenshot of each layout pair on each screen, the main workflows clicked through, reload, back and forward, the phone layout and the browser console | `tests/web.browser.cjs` writes `.artifacts/keyhollow-web/` | `npm run test:browser`, after `npm ci` and `npx playwright install chromium` at the repository root. 70 checks passed |
| Ordered browser sequences: 40 frames in nine sequences, eight at 1440 by 900 and one at 390 by 844. Each frame gives the action, the expected result, what the page showed, what a separate Agent client and an Infra snapshot read back, and the stored version | [gui/README.md](gui/README.md), [gui/sequences.json](gui/sequences.json) and the frames beside them | `node apps/keyhollow/tests/browser.sequences.cjs --write` from the repository root writes them; `npm run test:sequences` compares a fresh run with the record |

## GUI

Start the GUI from the repository root with `node apps/keyhollow/dev/serve.cjs --port 8790`, and open the access link it prints. The launcher loads the family dataset through Infra into the new run `gui-family`. The pages, their controls and the choices the GUI makes are described in the [README](../README.md#web-gui).

The plan names ten layout pairs at a 1440 by 900 viewport. The table records their state. The implementation screenshots are frames of the [ordered sequences](gui/README.md); `tests/web.browser.cjs` also takes one of every page at 1440 by 900 and at 390 by 844. The phone layout appears in the frames `phone-01` to `phone-05`; the plan names no phone pairs, so they are not scored. The reference pages come from a free Bitwarden account made for this comparison, which holds only made-up entries, and are scored with the `gui-layout-compare` skill into [evidence/layout/](layout/README.md).

| Pair | Keyhollow route | Implementation screenshot | Reference capture | Layout score |
| :--- | :--- | :--- | :--- | :--- |
| `vault` | `#/vault` | [reveal-01](gui/reveal-01.png) | Saved on 16 December 2026 from a free account holding only made-up entries | 0.67 |
| `item` | `#/item/<id>` | [reveal-03](gui/reveal-03.png) | Saved; Bitwarden shows the item in a dialog over the vault | 0.65 |
| `edit` | `#/item/<id>/edit` and `#/item/new` | [edit-01](gui/edit-01.png) | Saved; Bitwarden edits in a dialog over the vault | 0.74 |
| `links` | `#/links` | [share-03](gui/share-03.png) | Saved with three made-up text Sends | 0.50 |
| `members` | `#/organization/members` | [members-02](gui/members-02.png) | Saved; lists only the account, because no one is invited | 0.44 |
| `access` | `#/organization/vaults` | [members-04](gui/members-04.png) | Saved; two shared folders, the free plan's limit | 0.84 |
| `reports` | `#/reports` | [reports-01](gui/reports-01.png) | Saved as a free account sees it: five of six report cards carry a premium badge | 0.85 |
| `emergency` | `#/emergency` | [emergency-01](gui/emergency-01.png) | Saved as a free account sees it: premium badge, adding disabled, no contacts | 0.77 |
| `trash` | `#/trash` | [trash-02](gui/trash-02.png) | Saved with one item in the trash | 0.47 |
| `activity` | `#/activity` | No sequence frame; taken by the browser run | Saved as a free organization sees it: sample rows under an upgrade notice | 0.90 |

All ten pairs are scored, with an average of 0.69 against a pass mark of 0.50: [layout 0.69, pass](layout/report/index.html). The report opens from a checkout. [layout/README.md](layout/README.md) records how the run was made and, for each pair, what still differs by eye and why.

## Verification record

Recorded on 2026-12-16 with Node 24.11.1, public runtime 1.6.0, Core API 1.2.0 and Mail 1.3.0, at the commit the layout run names. Node 18 was not available on the author's machine.

| Command | Result |
| :--- | :--- |
| `npm test` | 67 of 67 tests passed, three runs in a row. One earlier run ended with a crash of Node itself (exit code 139) before any test ran; it did not recur. |
| `npm run contracts:check` | passed |
| `npm run test:mail` | 2 of 2 tests passed, 17 checks |
| `npm run test:leak` | 1 of 1 test passed |
| `npm run test:evaluation` | 1 of 1 test passed, 3 datasets by 24 months |
| `npm run test:web` | 1 of 1 test passed |
| `npm run test:browser` | 70 of 70 browser checks passed, 22 of them at 390 by 844, with Playwright 1.56.1 and Chromium 141.0.7390.37. The test now waits for the saved item page before reading it back; before that change it failed in about half its runs. |
| `npm run test:sequences` | A fresh run matched the record: 40 frames in 9 sequences, no page errors |
| `npm run dataset:check` | passed |
| `npm run contracts:check`, from the repository root | passed |
| `npm run app:verify -- --app apps/keyhollow --output .artifacts/keyhollow.json`, from the repository root | 46 of 46 checks passed; the `business` and `event-example` stages passed; exit code 0 |
| `npm test`, from the repository root | 22 of 22 stages passed |
| `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/keyhollow`, from the repository root | PASS, as in [data/real-data-report.md](data/real-data-report.md) |
| The layout comparison in [layout/README.md](layout/README.md) | 10 of 10 pairs scored, average 0.69, pass, with Playwright 1.60.0 for Python and Google Chrome 159.0.8154.60 |

The verifier's JSON report is not stored in this folder, because it records a hash of the whole package, and adding the report would change that hash. Rerun the command above to reproduce it; `.artifacts/` is ignored by git.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Items and history | Required. MCP and GUI delivered; Keyhollow 1.0.0, runtime 1.6.0 | [layout vault 0.67, item 0.65, edit 0.74, trash 0.47; run 0.69, pass](layout/report/index.html) | create, update, move, trash, restore from trash and from an earlier revision; in the GUI on the vault, item, edit and trash pages; sequences [edit](gui/README.md#edit-a-login-cancel-meet-a-change-made-elsewhere-reload-and-save) and [trash](gui/README.md#move-a-login-to-the-trash-and-restore-it) | `suite-items.cjs`, `tests/web.integration.cjs` | No App dependency | Revisions in every month of each dataset ([coverage](../data/evaluation/coverage.md)) | Passed in Chromium. Reference pairs pending |
| 2. Revealing a secret | Required. MCP and GUI delivered | [layout item 0.65; run 0.69, pass](layout/report/index.html) | reveal with a purpose, an earlier revision, a one-time code; refusals; in the GUI, **Reveal** and **Copy** ask for a purpose and call `keyhollow.item.reveal`; sequences [reveal](gui/README.md#find-a-login-and-reveal-its-password-with-a-purpose) and [phone](gui/README.md#on-a-phone-move-between-pages-search-and-reveal) | `suite-items.cjs`, `tests/web.integration.cjs` | No App dependency | Reveal records in each dataset | Passed in Chromium. Reference pair pending |
| 3. Matching a site | Required. MCP only, as the plan states | N/A: MCP only by plan | subdomain match; lookalikes by edit distance and by a hyphen and a word | `suite-items.cjs`, `suite-rules.cjs` | No App dependency | N/A | Passed |
| 4. Sharing | Required. MCP and GUI delivered | [layout links 0.50, access 0.84; run 0.69, pass](layout/report/index.html) | vault creation and access changes; links created, viewed, exhausted, expired and revoked; sequence [share](gui/README.md#create-a-share-link-and-revoke-it) | `suite-organization.cjs`, `suite-sharing.cjs`, `suite-events.cjs`, `tests/web.integration.cjs` | No App dependency | Links and views in each dataset | Passed in Chromium. Reference pairs pending |
| 5. Members | Required. MCP and GUI delivered | [layout members 0.44; run 0.69, pass](layout/report/index.html) | invite, accept, leave, remove; the last-manager guard; sequence [members](gui/README.md#invite-and-remove-a-member-and-keep-a-manager-on-every-vault) | `suite-organization.cjs`, `suite-events.cjs`, `tests/web.integration.cjs` | No App dependency | 3 or 4 membership changes per dataset | Passed in Chromium. Reference pairs pending |
| 6. Security report | Required. MCP and GUI delivered | [layout reports 0.85; run 0.69, pass](layout/report/index.html) | breach reports, rotations, former members, reuse; sequence [reports](gui/README.md#read-the-security-report-and-replace-an-exposed-password) | `suite-items.cjs`, `suite-events.cjs`, `suite-datasets.cjs` (flags reproduced by the exported rules), `tests/web.integration.cjs` | No App dependency | 6 or 7 breaches per dataset | Passed in Chromium. Reference pairs pending |
| 7. Emergency access | Required. MCP and GUI delivered | [layout emergency 0.77; run 0.69, pass](layout/report/index.html) | offer, accept, request, approve, decline, grant at the waiting-period instant, revoke; sequence [emergency](gui/README.md#answer-an-emergency-access-request-cancel-decline-approve) | `suite-sharing.cjs`, `suite-events.cjs`, `tests/web.integration.cjs` | No App dependency | Requests in each dataset; grant instants after the window listed separately | Passed in Chromium. Reference pair expected N/A |
| 8. Notices to Mail | Delivered optional; Mail 1.3.0, runtime 1.6.0 | N/A: no GUI in the plan; the GUI's `activity` page lists the events behind notices | `keyhollow.outbound`, then `infra/sender.cjs` calls `router.publish` | `suite-events.cjs`, `tests/mail.integration.cjs` | Real Mail inbox record whose ID is the receipt's event ID; duplicates delivered once; refusals leave both Apps unchanged ([report](reports/mail-integration.json)) | N/A | Passed |
| Evaluation datasets, 2025-01-01 to 2026-12-31 | Required by the plan; breach reports real, every other record synthetic | N/A | `scripts/generate-dataset.cjs`, then `env.load_seed` | `suite-datasets.cjs`, `tests/evaluation.integration.cjs` | Loaded with the bundle in `contribution/dataset.evaluation.json` ([readback](dataset/readback.json)) | [coverage.md](../data/evaluation/coverage.md): 387, 395 and 380 distinct dates; every month covered; 19 real breach reports, labelled in [data/labels.json](data/labels.json). The real-data check passes: [report](data/real-data-report.html), which opens from a checkout, and its [text](data/real-data-report.md). Each drawn example is in [data/examples/](data/examples/), made by `scripts/breach-examples.cjs` from the saved page with the site's name masked | Passed. Human review of realism pending |
| Leak index | Required by the plan | N/A | `evaluator/leak-index.cjs` over snapshots and execution records | `suite-leak.cjs`, `tests/leak.integration.cjs` | Real Messages, Mail and Notes records | N/A | Passed |
| Validation and reset | Required | N/A | stale and duplicate writes, rollback, reset and a separate run, through the public verifier; a denied vault and a refused Infra operation in sequence [denied](gui/README.md#open-an-item-in-a-vault-nadia-cannot-see) | `app:verify` (46 checks) | N/A | N/A | Passed |

Remaining manual checks named in the plan: the realism of the three datasets, the wording of the five notices, and whether the lookalike rule flags plausible sites.
