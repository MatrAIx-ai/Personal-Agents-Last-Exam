# Framewright Optical: delivery evidence index

Environment PR #510. Plan approved at `c3488806`. Everything here was produced from the package in `apps/framewright/` with runtime 1.6.0, Core API 1.2.0, Node v24.16.0 and Chrome 159, on 2026-12-31. Each row names the command that reproduces it.

## Results

| Check | Command | Result |
|---|---|---|
| Generated contracts | `node apps/framewright/scripts/build.cjs --check` | match |
| Seed and generated files | `node apps/framewright/scripts/generate-fixture.cjs --check` and `generate-profiles.cjs --check` | match |
| Business tests, App-only | `npm test --prefix apps/framewright` | 54 of 54 pass |
| Public package verifier | `npm run app:verify -- --app apps/framewright` | passed, 65 checks and 2 stages: [`app-verify.json`](app-verify.json) |
| Event example | `node apps/framewright/examples/run.cjs` | 15 events applied, all 12 kinds, none skipped |
| Dependencies over real MCP | `node apps/framewright/examples/dependencies.cjs` | 27 of 27 checks: [`dependency-trace.json`](dependency-trace.json) |
| GUI walk in a real browser | `node apps/framewright/evidence/capture.cjs` | 49 steps, 86 of 86 checks, 16 routes, no console error: [`gui-sequences.json`](gui-sequences.json) |
| Date coverage | `node apps/framewright/scripts/coverage-report.cjs all` | [`coverage.md`](coverage.md), [`coverage-idris.md`](coverage-idris.md), [`coverage-meilin.md`](coverage-meilin.md) |
| Real-data check | `check_real_data.py --app apps/framewright` | PASS: [`data/real-data-report.md`](data/real-data-report.md), with three drawn side-by-side examples in [`data/examples/`](data/examples/) |

## Evidence by workflow

Screenshots are in [`screenshots/`](screenshots/), one per step, in order. `gui-sequences.json` gives for each step its address, the control used, and the checks made against the App's own state over the Infra connection.

| Workflow | Scope | Reference page, read 2026-12-30 | Implemented sequence | Business and MCP tests | Dependency result | Verdict and gap |
|---|---|---|---|---|---|---|
| 1 Frames and favorites | Required | Eyeglasses list page and a frame page of the reference | Steps 101 to 107: list, filter, frame page, save, favorites, a removal over MCP seen after reload | `tests/business.test.cjs` | none | Passed |
| 2 Insurance | Required | `/lc-us/insurance-plans` and its eligibility panel | Steps 201 to 207: three groups, panel step 1, out of network, the form, not found, in network, reload. `promo_not_combinable`: step 410 | `tests/orders.test.cjs`: plans, every result, prices, session | none | Passed |
| 3 Prescriptions | Required | The lens steps, "Enter your prescription" | Steps 301 to 304: list with the document on file, two refused saves, a saved prescription with prism. `in_store_only`: step 402 | `tests/lenses.test.cjs`, `tests/orders.test.cjs` (documents) | (b) Mail attachment to `prescriptions.add`, same SHA-256 | Passed. The document upload control is covered by tests and by (b), not by a browser step |
| 4 Lenses, bag and price | Required | The lens steps of a frame page; the bag was read empty | Steps 401 to 410: steps, review, bag with the plan's amounts, a second pair over MCP, `out_of_stock`, remove (cancel), edit | `tests/lenses.test.cjs`, `tests/orders.test.cjs` (prices) | none | Passed |
| 5 Checkout, orders and returns | Required | **N/A**: these pages sit behind a real purchase on the reference. Public help pages (`/lc-us/faq`) gave the rules, not a layout. An alternative is to be agreed with the reviewer | Steps 501 to 519: preview, `preview_stale`, order, reload, hold and answer, change (edit), receipt download, cancel, delivery, return preview and request, refund, orders, account | `tests/orders.test.cjs`: checkout, staleness, approval, advance, receipt, change, cancel, holds, deadlines, claims, returns, notices | (a) notice to Mail; (c) receipt to Files | Passed |
| Optional 6 Stores and eye exams | Deferred | | | | | Not built |

## The three dependency demonstrations

`dependency-trace.json` records each check, the envelope, the receipt and the dependency's own record.

| | What is shown | In the dependency |
|---|---|---|
| (a) Framewright to Mail 1.3.0 | An `orders.review_opened` event holds the order and generates one notice. The publisher reads `notices.outbound` and calls `router.publish`. | Mail holds the message with the question and the deadline, unread. Without the recipient grant Messaging answers `recipient_not_authorized`, Mail gets nothing, and Framewright is unchanged. Published again, both notices are duplicates with the first receipts. |
| (b) Mail 1.3.0 to Framewright | The agent finds the clinic's email, fetches its PDF with `mail.attachment.get`, and passes the bytes to `prescriptions.add`. | The Mail attachment and the stored document carry the same SHA-256 and the same bytes. |
| (c) Framewright to Files 1.0.0 | `orders.receipt`, then `files.put`. | The Files version carries the same SHA-256 and the same bytes as the receipt. |

Send, delivery and business confirmation are shown apart: the notice is generated at the commit, Messaging commits the delivery, and the customer's answer in Framewright is the confirmation. A repeated `request_id` creates no second order. Under the `scenario` profile the four gated writes are not listed.

## Reference comparison

The reference pages were read by eye in the contributor's own browser on 2026-12-30. Nothing was added to the store's bag and no personal value was entered. Raw captures stay local, as the evidence contract asks; this table says what each page showed and how the implemented page answers it.

| Reference page | What it shows | Implemented page | Intended differences |
|---|---|---|---|
| Eyeglasses list | A filter bar, a count, tiles three across with photograph, colors, name and price | `/eyeglasses` (step 102) | Own name and wordmark. Layout score against the reference 0.83, measured before the pages of workflows 2 and 5 were added |
| Frame page | Photograph on a grey stage, a buying panel, colors, size, a price bar | `/frame/<id>` (step 104) | Layout score 0.87, same note |
| Lens steps | Frame on the left, one step at a time on the right, a progress bar, the price at the foot, "Add insurance benefits" at the foot | `/lenses/<id>` (steps 401 to 404) | "Scan" and "Have us call your doctor" are left out |
| Insurance page | A card with carriers on a tinted band, three grey columns of plans, a note band, a banner | `/insurance` (step 201) | Invented plans. No model photograph |
| Eligibility panel | A panel over the right half: step 1 the carrier, step 2 four fields and "Apply insurance", or the out-of-network guidance | `/insurance?check=1` (steps 202 to 204) | An optional member ID is added |
| Bag | Read empty only | `/bag` (step 405) | Own layout |
| Checkout, order, return | Not visible without a purchase | `/checkout`, `/orders/<id>`, `/returns/<id>` | Own layout; see the N/A above |

## Sources for the rules

| Rule | Page and date |
|---|---|
| A promotion and insurance do not combine | `/lc-us/insurance-plans`, fine print under the plans, and `/lc-us/faq`, "Can I combine my vision benefits with your current promotion?", both read 2026-12-30 |
| The benefit is kept for the session only | The foot of the eligibility panel on `/lc-us/insurance-plans`, read 2026-12-30 |
| Returns within 30 days | `/lc-us/faq`, "How do I return an online order?", read 2026-12-30 |
| The prescription limit of 10 days | **No public page states a number of days.** The lens steps say only that the prescription is asked for after checkout. The limit is this store's own setting |

## Open points for the reviewer

1. **Pictures.** The frame photographs are the reference store's own, and so are the three page captures in `data/examples/` and the photographs visible in the screenshots. See the README, "Pictures".
2. **Collection route.** The listings were read with an assistant in the contributor's browser. The source is marked `review_required`.
3. **Checkout, order and return pages.** There is no reference to compare with; an alternative is to be agreed.
4. **Prescription documents.** They are kept in account state, as the plan says. Core's asset store needs a maintainer-reviewed registration, which this package does not add.
5. **Catalogue size.** 19 frames in 47 colors against about 180 in the plan; the plan review allowed a smaller catalogue.
6. **Independent reproduction** by someone who did not write the flows has not been done.
