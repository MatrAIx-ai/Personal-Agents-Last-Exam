# Framewright Optical: delivery evidence index

Environment PR #510. Plan approved at `c3488806`. Everything here was produced from the package in `apps/framewright/` with runtime 1.6.0, Core API 1.2.0, Node v24.16.0 and Chrome 159, on 2027-01-01, after the review of that day. Each row names the command that reproduces it. The last section says what changed for each point of the review.

## Results

| Check | Command | Result |
|---|---|---|
| Generated contracts | `node apps/framewright/scripts/build.cjs --check` | match |
| Seed and generated files | `node apps/framewright/scripts/generate-fixture.cjs --check` and `generate-profiles.cjs --check` | match |
| Business tests, App-only | `npm test --prefix apps/framewright` | 57 of 57 pass |
| Public package verifier | `npm run app:verify -- --app apps/framewright` | passed, 65 checks and 2 stages: [`app-verify.json`](app-verify.json) |
| Event example | `node apps/framewright/examples/run.cjs` | 15 events applied, all 12 kinds, none skipped |
| Dependencies over real MCP | `node apps/framewright/examples/dependencies.cjs` | 27 of 27 checks: [`dependency-trace.json`](dependency-trace.json) |
| GUI walk in a real browser | `node apps/framewright/evidence/capture.cjs` | 60 steps, 130 of 130 checks, 18 routes, no console error: [`gui-sequences.json`](gui-sequences.json) |
| Date coverage | `node apps/framewright/scripts/coverage-report.cjs all` | [`coverage.md`](coverage.md), [`coverage-idris.md`](coverage-idris.md), [`coverage-meilin.md`](coverage-meilin.md) |
| Real-data check | `check_real_data.py --app apps/framewright` | PASS: [`data/real-data-report.md`](data/real-data-report.md), with three drawn side-by-side examples in [`data/examples/`](data/examples/), the reference's photographs covered |

## Evidence by workflow

Screenshots are in [`screenshots/`](screenshots/), one per step, in order. `gui-sequences.json` gives for each step its address, the control used, and the checks made against the App's own state over the Infra connection.

| Workflow | Scope | Reference page, read 2026-12-30 | Implemented sequence | Business and MCP tests | Dependency result | Verdict and gap |
|---|---|---|---|---|---|---|
| 1 Frames and favorites | Required | Eyeglasses list page and a frame page of the reference | Steps 101 to 110: list, filter, frame page, save, favorites, a removal over MCP seen after reload, the searches of the review, the photo credits | `tests/business.test.cjs` | none | Passed |
| 2 Insurance | Required | `/lc-us/insurance-plans` and its eligibility panel | Steps 201 to 207: three groups, panel step 1, out of network, the form, not found, in network, reload. `promo_not_combinable`: step 410 | `tests/orders.test.cjs`: plans, every result, prices, session | none | Passed |
| 3 Prescriptions | Required | The lens steps, "Enter your prescription" | Steps 301 to 306: list with the document on file, two refused saves, a saved prescription with prism, Edit with the saved values, a corrected value. `in_store_only`: step 402 | `tests/lenses.test.cjs`, `tests/orders.test.cjs` (documents) | (b) Mail attachment to `prescriptions.add`, same SHA-256 | Passed. The document upload control is covered by tests and by (b), not by a browser step |
| 4 Lenses, bag and price | Required | The lens steps of a frame page; the bag was read empty | Steps 401 to 410: a double press that starts one draft, steps, review with the bag still empty, "Add to bag", bag with the plan's amounts, a second pair over MCP, `out_of_stock`, remove (cancel), an unfinished pair beside the bag, closing the steps, a refused removal, edit | `tests/lenses.test.cjs`, `tests/orders.test.cjs` (prices) | none | Passed |
| 5 Checkout, orders and returns | Required | **N/A**: these pages sit behind a real purchase on the reference. Public help pages (`/lc-us/faq`) gave the rules, not a layout. An alternative is to be agreed with the reviewer | Steps 501 to 519: preview brought into view, `preview_stale` with the old review gone, a declined card, order, reload, the benefit used, hold and answer, change (edit), receipt download, cancel, delivery, return preview and request, refund, the benefit given back, orders, account | `tests/orders.test.cjs`: checkout, staleness, approval, advance, receipt, change, cancel, holds, deadlines, claims, returns, notices | (a) notice to Mail; (c) receipt to Files | Passed |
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

The reference pages were read by eye in the contributor's own browser on 2026-12-30 and 2027-01-01. Nothing was added to the store's bag and no personal value was entered. Raw captures stay local, as the evidence contract asks; this table says what each page showed and how the implemented page answers it.

| Reference page | What it shows | Implemented page | Intended differences |
|---|---|---|---|
| Eyeglasses list | A filter bar, a count, tiles three across with photograph, colors, name and price | `/eyeglasses` (step 102) | Own name and wordmark. The tiles are 3 to 2 and filled by an openly licensed photograph with its own background, where the reference has a cut-out product on a grey square. Layout score against the reference 0.83, measured on the first version, before that change and before the pages of workflows 2 and 5 were added; not measured again |
| Frame page | Photograph on a grey stage, a buying panel, colors, size, a price bar | `/frame/<id>` (step 104) | The photograph carries a line with its author and licence. Layout score 0.87, same note |
| Lens steps | Frame on the left, one step at a time on the right, a progress bar, the price at the foot, "Add insurance benefits" at the foot, "Add to bag" at the end | `/lenses/<id>` (steps 401 to 404) | "Scan" and "Have us call your doctor" are left out |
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
| The prescription limit of 10 days | `/lc-us/provide-your-prescription`, the prescription step after checkout, read 2027-01-01: its markup states that an order is cancelled automatically when the prescription is not uploaded within 10 days. Without an order in progress the page shows an error, so the sentence was read from the page's markup; no order was started |

## Open points for the reviewer

1. **Collection route.** The listings were read with an assistant in the contributor's browser. The source is marked `review_required`.
2. **Checkout, order and return pages.** There is no reference to compare with; an alternative is to be agreed.
3. **Prescription documents.** They are kept in account state, as the plan says. Core's asset store needs a maintainer-reviewed registration, which this package does not add.
4. **Catalogue size.** 16 frames in 26 colors against about 180 in the plan: the colors for which an openly licensed photograph was found. The review of 2027-01-01 allowed a smaller catalogue.
5. **Pictures and models.** No photograph is stated to show the listed model, and the colors of one listing are photographs of different frames. The credit of each picture and the README say so.
6. **Layout scores** were measured on the first version and not again after the tiles changed to photographs with their own background.
7. **Independent reproduction** by someone who did not write the flows has not been done.

## The review of 2027-01-01, point by point

| Point | Expected | What changed | Tests | Walk steps |
|---|---|---|---|---|
| 1 The frame photographs need a licence | Photographs under a licence that allows them, listings that agree with them, no drawn outline, and the same care in the evidence | The store's 93 photographs are gone. 29 openly licensed photographs of real frames from Wikimedia Commons, each credited (`data/pictures.open.json`, `/credits`, a line under each picture). A color is kept only with such a photograph, so every listing keeps the store's own shape and color. The drawn outline is removed from the pages. All screenshots were taken again; the side-by-side examples cover the store's photographs | `business.test.cjs`: the seed check and `frames.get` | 102, 104, 110 |
| 2 The benefit is never used up | An order uses the benefit for the plan year; a cancellation or a refund gives it back | `src/benefit.cjs`: the order records what it took, the plan's record of the member moves to the next plan year, the result held in the session follows, and a cancellation or refund restores it. The check names the order that used it | `orders.test.cjs`: "the benefit of a plan year is used once" (the three orders of the review), and the claim test | 505, 505a, 517a |
| 3 "Select lenses" puts an unfinished pair in the bag | Nothing in the bag before the last "Add to bag" | A pair is a draft until `add_to_bag`. A draft is left out of the count, the totals, checkout and the benefit. A second press finds the same draft. Closing the steps discards it; one left by going back is listed apart | `lenses.test.cjs`: "nothing is in the bag before Add to bag" | 401, 404, 405, 408a, 408b |
| 4 Results and refusals outside the view | The review and the messages in view; no review that is no longer right | What a press produced is scrolled into view and focused. "Place order" is also beside the amounts. The bag's read shows a preview only while it can still be confirmed, and only for the payment method chosen | `orders.test.cjs`: "the bag shows a checkout review only while it can still be confirmed" | 502, 503, 503a, 306, 408c |
| 5 Search covers only brand, model and barcode | Color, shape and material too; spaces and hyphens ignored | `src/catalog.cjs`: the search reads brand, model, shape, material and each color's name, family and barcode, letters and digits only | `business.test.cjs`: the six searches of the review | 108, 109 |
| 6 A saved prescription cannot be corrected on the page | Edit on the prescriptions page | Edit opens the form with the saved values; a document can be added or taken off there. A draft gives up a removed prescription; a pair in the bag holds it, and the refusal says to edit | `lenses.test.cjs`: update and remove | 305, 306, 408c |

Also from the review:

- **The 10-day limit.** The page the review named was read in a browser. It states the limit, so the README and `app.json` now give it as the reference's rule, with the page and the date.
- **The five models not found in search results.** Three of them are still in the catalogue. Their pages were opened on 2027-01-01 and show the facts on record: `/lc-us/versace/8056597726450` (VE1285), `/lc-us/gucci/889652441313` (GG1424O) and `/lc-us/burberry/8056597607667` (BE2352F). Two of these are the drawn examples in `data/examples/`. VE3328 and GG1044O are no longer in the catalogue: no photograph of their shape and color was found.
