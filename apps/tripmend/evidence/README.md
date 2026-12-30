# Review evidence

This index maps each workflow of the approved plan to its tests, reports, data and GUI evidence, following [submission evidence](../../../docs/submission-evidence.md). The approved scope, at commit `0c419dc2` of the proposal, is MCP and ten web pages that follow Allianz Travel Insurance's pages; there is no reviewer console. All commands run from `apps/tripmend/` in the public checkout unless they say otherwise.

## GUI evidence

| Evidence | Where | Status |
| :--- | :--- | :--- |
| Ordered start, action and result screenshots for workflows 1 to 5 and the five error cases, each step with its expected and observed result and, for writes, the state read back over MCP | [gui/sequences.json](gui/sequences.json) and the pictures in [gui/](gui/) | Passed: 48 screenshots in ten sequences. `npm run evidence:gui` ran again on 29 and on 30 December 2026 after the re-review changes, and neither the screenshots nor `gui/sequences.json` changed visibly, so the files of 28 December are kept. |
| Browser tests in Chromium: the sequences, every route directly, after a reload and through back and forward, every link followed, each write read back through a separate MCP connection, Infra events applied before a reload, Infra operations refused from the page, the checks of the implementation review and of both re-reviews, no console errors | `tests/web.browser.cjs`, run with `npm run test:web` | 27 of 27 checks passed on 30 December 2026. |
| Reference screenshots of Allianz's pages and the layout comparison of the nine scored pairs | [layout/README.md](layout/README.md), with the side-by-side [report](layout/report/index.html) | Passed: nine of nine pairs scored, average 0.82 against a pass mark of 0.50; six not applicable |

The sequences and the browser tests run on a new run of the okonjo evaluation account at its clock, 31 December 2026 at 18:00 in `America/Chicago`, seen as Chidi Okonjo, at a 1440 by 900 viewport. Insurer and carrier actions and the passing of time come from Infra on a separate connection; the pages never get one.

| Sequence | Workflow | What it shows |
| :--- | :--- | :--- |
| `rules` | 1 | Our plans, the Plus plan, the coverage alerts and an alert, My account, a policy and the document checklist, all reached from visible navigation. |
| `purchase` | 2 | The quote form's own checks, a quote for two travelers, the add-on switched on for $403.20, traveler information, the confirmation box ticked, the purchase and the new policy in My account. |
| `change` | 3 | New trip dates with their confirmation, a $900.00 excursion typed before the dates were saved and still there after, priced at $54.00 as a standard layer, and a second policy cancelled in its free look after a confirmation that states the $48.00 refund. |
| `claim` | 4 | A trip delay claim from the policy choice to submission, with two uploaded receipts, two expense lines and a carrier notice satisfied by a verified delay, and the statement ticked before submitting; then the insurer's request for a receipt, and a note that stays while the receipt is uploaded. |
| `decision` | 5 | A decision by category, $260.00 of $305.00; an appeal whose reason stays while a copy of the receipt is uploaded; a revised decision for $305.00; and the payout, scheduled and then paid. |
| `premium` | 2, error | A changed trip cost with the old total, refused with `premium_mismatch`; then the updated price. |
| `free-look` | 3, error | A cancellation after the free look, refused with `free_look_ended`. |
| `missing-document` | 4, error | A submission without the carrier notice, refused with `documents_missing`; then the draft withdrawn. |
| `late-appeal` | 5, error | An appeal after the appeal period, refused with `appeal_window_closed`. |
| `stale` | 3, error | A form opened before a change made over MCP, refused with the stale-version conflict; then the reload that shows the change and keeps the date typed. |

## Review of 28 December 2026

The implementation review of commit `1d8a2097` asked for 19 changes. Each is listed with its change and the check that covers it. Unless it says otherwise, a check is in `tests/web.browser.cjs`.

| Point | Change | Check |
| :--- | :--- | :--- |
| 1. A double click on Premier's "Buy now" bought the policy | "Buy now" stays disabled until a confirmation box is ticked, and the box ignores the second click of a double click | The reviewer's steps at 1280 by 900, scrolled by 164 pixels, with two clicks 300 ms apart: the traveler information page opens and nothing is bought; the button alone buys nothing |
| 2. Typed text was lost | Each page keeps unsaved values with its history entry. "Continue to review", "Save and finish later" and "Send response" save changed expenses first | An unsaved expense survives an upload and reaches the review; the response note and the appeal reason survive an upload; saving dates keeps the trip cost typed; Back from a quote keeps the quote form; Back and Forward keep a new claim's description |
| 3. "Reload this page" erased a stale form | The reload keeps what was typed and says so beside the form | The stale form keeps the typed date after the reload |
| 4. A lost answer led to a second policy | A purchase without an answer says it may have gone through and links to My account. A page for a trip already bought names that policy and asks before a second purchase | The Host applies a purchase whose answer is dropped; the page says so; after the reload, the second purchase needs an answer to a question. Back after a normal purchase asks too |
| 5. Every Download failed | `runtime/registrations/tripmend.json` is added for Infra review | Policy and claim downloads return the stored bytes with their SHA-256; `test:runtime`, `test:documents` and `test:evaluation` read the bytes back |
| 6. The manage panel and the expenses table broke the layout | The manage panels sit in two columns, the trip cost form across both; the documents and the expenses take the page's full width on the claim steps | No page, panel or table frame scrolls sideways at 1440 and 1024 pixels on the policy page and the expenses step |
| 7. The footer said the site was for testing | The footer reads "Tripmend is a fictional insurer. No policy, claim or payment on these pages is real." | The footer is checked for both sentences |
| 8. Pictures were missing | Germany, the Netherlands, California, New York, Switzerland, Australia, the home page's "Why protect your trip?" band and the plans page have photographs from Wikimedia Commons under CC0 1.0. `contribution/dataset.json` lists each with its file page, author, licence and access date. Screenshots now wait for the pictures in view to load | Policies for the six destinations show both their photographs, and the home band and the plans page show theirs. Each must be an image that loads, not a placeholder |
| 9. Storms, delays, carriers and plan terms had no source or reason | The README gives a source or a reason for each kind, under "Plan terms, storms, delays and carriers" | Reviewed by reading |
| 10. Back lost the place, and saving jumped to the top | Each history entry keeps its scroll position; a save keeps the place, shows a confirmation and moves the focus to it | Back returns My account to its place; after saving dates and expenses, the saved part and the focused confirmation stay in view |
| 11. A hidden date blocked the new-claim form | The form does its own checks and checks only the fields shown | A future incident date left in the hidden field does not block a trip delay claim |
| 12. Messages showed raw values | Amounts in cents become dollars, codes become words, traveler IDs become names, a file is checked before it is sent, dates are checked with the field named, and the plan page drops field names in brackets | An out-of-range cost names $25,000.00 on the form and in the App's refusal; "change of plans" is named in words; a broken PDF is named; an empty date names its field; the plan page shows no "(pre_existing)" |
| 13. Denied claims had a green badge | Badges follow the outcome: green, amber or red; a confirmed appeal keeps its decision's colour | Denied, approved and partly approved claims show red, green and amber |
| 14. Expense dates in 2028 and 1900 were saved | The form refuses them with the expense named, and `tripmend.claim.update` refuses a line dated before the trip's first deposit or after today with `invalid_value` | Browser checks for both dates; `suite-claims.cjs` for the App |
| 15. "11:59 p.m.." had two full stops | The sentence no longer adds a full stop after "p.m." | The request reads "at 11:59 p.m." with no second full stop |
| 16. "Choose a file to upload." was cut off | Each uploader has its own message under its button, kept clear of the window's edge | The message is inside the window |
| 17. Region codes were shown raw | Codes outside the quote form's list are written as country, state or province names | An event for `BS`, `TC` and `US-LA` reads "Bahamas, Turks & Caicos Islands, Louisiana" |
| 18. "MOST POPULAR" could hardly be read | On a photograph, the tagline sits on a solid navy label in white | The plan page's tagline has the label |
| 19. A 400-character word ran off the page | Paragraphs, facts, lists and table cells wrap long words | An appeal with a 400-character word leaves the claim page without sideways scrolling |

## Re-review of 29 December 2026

The re-review of commit `83f1df2b` found two points, both in changes made for the review above: the first came with points 2 and 3, the second with point 4. The checks are in `tests/web.browser.cjs`, and the test puts CL-7 and POL-14 back as the seed has them, so the later sequences show the same records.

| Point | Change | Check |
| :--- | :--- | :--- |
| 1. A form that nobody typed in showed old values and saved them over newer data | A page keeps only the fields that the user changed from what it showed. Every other field shows what Tripmend stores when the page is drawn again. Expense rows are matched by their ID | The reviewer's three cases on CL-7 and POL-14: after a refused save and "Reload this page", after Claims and Back with an agent's change, and on an earlier page after new dates were saved on a later one. In each, the stored value shows and nothing older is saved. A typed amount stays with its own expense after a row is removed, and a trip cost typed on the earlier page is kept |
| 2. "6:00 p.m.." had two full stops | The two sentences about a policy already bought no longer add a full stop after the time | The notice on Traveler information and the question before a second purchase read "p.m. Buying again" |

## Re-review of 30 December 2026

The re-review of commit `607905b5` accepted both points above and found three more. The checks are in `tests/web.browser.cjs`. The check of Change trip dates runs before the trip and puts POL-14 back as the seed has them. The checks of the expenses and of "Send response" create expense lines and documents, so they run after the last sequence, together with the check of the claim form, and the recorded sequences keep their numbers.

| Point | Change | Check |
| :--- | :--- | :--- |
| 1. A field changed both on the page and from outside kept the typed value without a word, and an expense removed from outside made Save fail | Where Tripmend also changed a field that the user changed, the page keeps what the user typed and says beside the save button what Tripmend now holds, so the user decides before saving. This covers the expense rows and Change trip dates. An expense that the user changed and that was removed meanwhile stays on the page as a new expense, and the message says so | POL-14: a typed return date, the dates changed over MCP, a refused save and "Reload this page": the typed return date stays, the untouched departure shows the stored date, and the message names the stored return date. CL-7: an amount typed, the same expense changed over MCP, Claims and Back: the typed amount stays and the message names the stored amount. CL-7: an amount typed on an expense that is removed over MCP: the row stays with the message, and Save stores it as a new expense without a refusal |
| 2. "Send response" said that nothing was saved after it had saved the expenses | A form now expects the version that its own last write made, so the expenses and the response of one press do not refuse each other. If the response is refused after the expenses were saved, the page is drawn again with the saved expenses and says that only the response was not sent | CL-8 with a request for a receipt: a changed amount and a note without the receipt store the amount, and the message reads "Your expenses are saved, but your response was not sent. Documents are missing: Receipt. Add them, then try again." After the receipt is uploaded, one press stores another changed amount and sends the response |
| 3. The claim form's Back, and "Continue this claim", lost what the user typed | Typed values are kept in memory for each page address, not only for each history entry, so a later visit to the same page shows them again | File a claim: a date and a description typed, the form's Back, then Continue with the same policy: both are still there. CL-7: an amount typed, then Claims center, CL-7 and "Continue this claim": the amount is still there |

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

Recorded on 30 December 2026, except the Allianz reference pages of the last row, which were measured on 28 December 2026. The record is at the build commits that follow the approved commit `0c419dc2`, with Node 24.11.1, public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0, Files 1.0.0, Messages 1.0.0, Playwright 1.56.1 and Chromium. Node 18 was not available on the author's machine; the code avoids features newer than Node 18, and GitHub CI runs Node 18 and Node 22.

| Command | Result |
| :--- | :--- |
| `npm test` | 87 of 87 tests passed |
| `npm run test:runtime` | 1 of 1 test passed |
| `npm run test:mail` | 2 of 2 tests passed |
| `npm run test:documents` | 1 of 1 test passed |
| `npm run test:evaluation` | 1 of 1 test passed, 12 seeds loaded |
| `npm run test:web` | 27 of 27 checks passed |
| `npm run example` | the request for information reached `cl-2` by its trip, type and incident date; exit code 0 |
| `npm run gui` | the Host started on the okonjo account and printed its access link; stopped by hand |
| `npm run contracts` and `npm run contracts:check` | no change, exit code 0 |
| `npm run dataset` and `npm run dataset:check` | 177 files written and checked, no change, exit code 0 |
| `npm run evidence` | 4 of 4 tests passed; reports rewritten |
| `npm run evidence:gui` | 27 of 27 checks passed; the screenshots and `gui/sequences.json` show no visible change |
| `npm run contracts:check`, from the repository root | passed, exit code 0 |
| `npm run app:verify -- --app apps/tripmend --output .artifacts/tripmend-verify.json`, from the repository root | 45 of 45 checks passed; the `business` and `event-example` stages passed; exit code 0. In the verifier's copy, 86 business tests pass and one is skipped, because Mail is not beside the copy for the byte comparison of its wire schema |
| `node apps/tripmend/dev/layout.cjs candidate`, `reference` and `compare`, from the repository root | 9 of 9 Tripmend pages and 9 of 9 Allianz pages measured, 2 of them live; 9 of 9 pairs scored, average 0.82; pass |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Rules and coverage (read-only) | Required. MCP and web pages; Tripmend 1.0.0, runtime 1.6.0 | Pairs `plans` 0.97, `plan` 0.94, `alerts` 0.93, `alert` 0.87, `checklist` 0.69 ([layout](layout/README.md)); `account` and `policy` N/A, sign-in or a real policy needed | MCP: `tripmend.account.get`, `tripmend.rules.get` with every rule in words, `tripmend.policies.list`, `tripmend.policy.get`, `tripmend.known_events.list`. GUI: sequence `rules` | `suite-rules.cjs`, `suite-policies.cjs`, `suite-core.cjs` (reads change nothing), `web.browser.cjs` | No App dependency | Policies, layers and known events in every seed ([coverage](../data/evaluation/coverage.md)) | MCP, GUI and layout passed |
| 2. Quote and purchase | Required. MCP and web pages | Pairs `home` 0.64, `results` 0.93 and `travelers` 0.56, the last two measured live in the author's Chrome; `complete` N/A, a real purchase needed | MCP: the plan's trace, $403.20 quoted and bought with 40320; 40000 refused with `premium_mismatch`; the add-on outside its window refused. GUI: sequences `purchase` and `premium` | `suite-rules.cjs` (premiums, windows at day 14 and day 15), `suite-policies.cjs`, `suite-core.cjs` (replay), `web.browser.cjs` | No App dependency | Purchases in every month ([coverage](../data/evaluation/coverage.md)) | MCP, GUI and layout passed |
| 3. Change or cancel before departure | Required. MCP and web pages | N/A: Allianz opens a policy only for a real policy number or a signed-in account | MCP: a $900.00 layer for $54.00, `trip_started` after departure; a free-look refund of $403.20 on day 10 and `free_look_ended` on day 11. GUI: sequences `change`, `free-look` and `stale` | `suite-policies.cjs`, `suite-rules.cjs` (windows across daylight-saving changes), `web.browser.cjs` | No App dependency | 15 added costs, 6 date changes and 6 free-look cancellations in the dataset | Passed; no layout pair by plan |
| 4. Claims | Required. MCP and web pages | Pairs `claims` 0.84, `checklist` 0.69; `claim_start` N/A, too little text on Allianz's page for the measure, as the author decided; `claim_steps` and `claim` N/A, a real policy or claim needed | MCP: create, edit lines, attach and remove documents, submit, answer a request, withdraw and appeal; the plan's delay-claim trace and the longer path. GUI: sequences `claim` and `missing-document` | `suite-claims.cjs`, `suite-documents.cjs`, `suite-rules.cjs` (`payable` and deadlines at day 90 and day 91, day 60 and day 61), `web.browser.cjs` (uploads with their SHA-256) | No App dependency for the claim itself | 50 claims in every status ([coverage](../data/evaluation/coverage.md)) | MCP and GUI passed; layout scored. Downloads read the stored bytes through the document tools, with the registration added |
| 4. Documents from Mail, Files and Messages | Delivered optional; Mail 1.3.0, Files 1.0.0, Messages 1.0.0 | N/A: separate Agent calls, no page | A delay letter delivered to Mail, a receipt stored in Files and a receipt sent in Messages, each read with the source App's tool and passed to `tripmend.claim.document.add` | `tests/documents.integration.cjs`, `suite-documents.cjs` | Tripmend stores the source's bytes and SHA-256; the sources are unchanged; a wrong hash changes nothing ([report](reports/document-sources.json)) | N/A | Passed. With the resource-access registration added, the stored bytes read back through the real Core match the source's SHA-256 |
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

- The Commons licence review of two photographs from Unsplash, the plans page's wing and the home band's road, was still pending on 28 December 2026. Commons accepts an Unsplash photograph only if Unsplash published it under CC0, before June 2017.
- Infra's review of the resource-access registration that this change adds at `runtime/registrations/tripmend.json`, as the plan proposes and the reviewer asked. It lets `tripmend.claim.document.get` and `tripmend.policy.document.get` read stored document bytes on the real runtime.
- Whether the runner will poll `tripmend.outbound` and publish with `infra/sender.cjs`, as the plan assumes. Without it, a Task can deliver the same notice with Mail's own events.
- After a reset, the plan assumes that the runner starts a new run for Tripmend, Mail and the router, because notices already delivered to Mail stay there.
