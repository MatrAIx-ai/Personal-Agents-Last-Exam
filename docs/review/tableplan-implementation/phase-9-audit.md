# TablePlan Phase 9 review audit

The [Phase 9.5 review](phase-9-5-review.md) supersedes these earlier findings.

29 December 2026 · [PR #290](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290) · [Jasonya’s latest review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8058196932)

**Phase 9.1 and 9.2 update.** The [default data check](../../../apps/tableplan/evidence/data/real-data-report.md) now checks public menu facts separately from the new summaries. The [delivery probes](../../../apps/tableplan/evidence/data/birley/delivery-probes.json) and [runtime rules](../../../apps/tableplan/README.md#birley-storefront) resolve postcode handling and breakfast deadlines locally. Four non-EC toastie visits now use yoghurt pots. Original checkout acceptance is unverified. Other review items remain open.

**Phase 9.3 update.** [Migration results](basket-mix.json) compare the twelve Phase 9.2 seeds with the current export. The previous four breakfast replacements had raised the Phase 8 baseline to 10 SKUs and 14 product sets. The 96 final baskets now use 92 SKUs in 93 sets, covering all nine categories. The apple appears on nine orders. All 27 amendments retain their event and guest history. [Browser readback](acceptance.json) checked all 473 lines and twelve reorders. Original orders at the merchant remain unavailable.

## Phase 9.4 · Menu, checkout and account review

The [comparison gallery](../../../apps/tableplan/evidence/layout/birley/README.md) separates merchant captures from local checks. Its [browser replay](../../../apps/tableplan/tests/birley-browser.cjs) covers 47 states after Phase 9.7 with 29 desktop pairs, 13 phone pairs and five local checks. These observations supersede the corresponding Phase 8 findings below.

- **Menu.** Four egg and bacon sandwiches and two Coronation Chicken sandwiches enter the basket together at £39.90 on both sites. The local test then tries adding one and 99 respectively. This would bring the second product to 101. The original two lines and total stay unchanged and the attempted selection remains editable.
- **Bundles.** The Classic Platter and Salad Lunch Bundle costs £145.50. A required radio group chooses one salad. Expanding product details leaves the choice unchanged. The separate £144.65 Sandwich Platter Bundle also requires a second choice. The local test exercises validation, switching options and resetting after addition.
- **Account.** The masked profile shows paired names and phones on desktop and stacked controls on mobile. Local tests discard edits and verify a saved fictional name after reload. Password changes and messages are outside this simulation.
- **Delivery and mobile.** The 2 January Saturday has no time slots within the fixture window. Lunch adds Dessert Platters & Boxes to the shared dessert category. At 390 px breakfast and lunch use single-column category lists. Narrow checks at 320 px cover menu controls, forms and dialogs. The merchant header uses a compact navigation menu. TablePlan keeps the bound account and basket visible.
- **Checkout.** Both forms support four street lines. Local tests preserve extra lines across editing and lock them during amendments. Browser checks open the delivery form automatically, dismiss and reopen it, save a fictional delivery address and close a separate billing form without adding a second saved address. See the [merchant walkthrough](birley-walkthrough.md) for the original access boundary. The test account has no populated orders. Confirmation, amendment, cancellation and invoice rendering remain local.

## Original Phase 8 findings

**Hold resubmission.** This audit covers the local Phase 8 working tree. The PR still points at `ff715d2` with base `2fab224`. The last registered implementation was `b5818df`. The GitHub discussion contained 14 comments, one earlier automated review and no inline comments. No newer human request superseded the December 25 instructions.

## Findings by review item

| Request | Local result | Remaining work |
| --- | --- | --- |
| 1. Birley identity, GBP, delivery, cutoff | Partial. The default seed displays Birley, with nine categories, 22 menus, 144 priced items and seven priced bundles. The two unpriced sauces remain unavailable. | Separate unknown destinations from observed refusals. Resolve the breakfast restrictions below. Record the move from the approved fictional USD scope explicitly in the dataset metadata. |
| 2. Summary prices | Passed for the inspected example. The quoted £39.00 and amended £45.50 each occupied a single text rectangle without horizontal overflow at 320, 390, 768 and 1280 px. | Retain the line-level assertion in the permanent browser suite, including a larger bundle amount. The current document-width check alone cannot detect a split price. |
| 3. LifePack and PR description | Fixed locally for the LifePack only. The tracked PR head changes the example. The local file matches the PR base exactly. | Include the correction in the next commit. Recheck the base-to-head diff. Update the remote description, which still cites 0.78, generated illustrations and reapproval at 5fa1bb4 and omits Birley. |
| 4. Labels and public fields | The archived six mixed labels no longer list name as changed. The Birley manifest declares public fields. | The default check still fails on the old USD data. Consolidate the current evidence and declare the shipped text and pictures. |
| 5. Locations, times and photographs | The [coverage matrix](../../../apps/tableplan/evidence/data/birley/README.md) covers all seven requested postcodes plus two others, three weekdays at two times, weekend and past-deadline probes, and two refusals. The former 170 files have been removed from the current build. | Keep the small-category advisory visible. One to four distinct menus per category reflects the source. Avoid duplicate padding. The same-day probe establishes an unavailable state, without measuring the precise cutoff instant. |
| 6. Private history | The twelve accounts contain 96 distinct occasion titles and 96 distinct final instruction strings. [History checks](history.json) cover all 96 orders, 27 amendments, 16 cancellations and 80 invoices. | The final baskets use only nine SKUs in twelve combinations. Every order has three lines including an apple. More variation would improve realism. The reviewer did not prescribe a SKU quota. |

## Reproducible blockers

1. **Default evidence entry point.** The archived USD report lacks a sample. The current [manifest](../../../apps/tableplan/evidence/data/real-data.json) covers source facts and points separately to authored summaries. Source images are excluded from the App.

```sh
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/tableplan
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/tableplan --manifest evidence/data/legacy-real-data.json
```

2. **Delivery eligibility.** The [original walkthrough](birley-walkthrough.md) reached scheduling at SW1A 1AA. The [district check](../../../apps/tableplan/gui/public/basket.js) returns an empty district for this postcode and [the storefront](../../../apps/tableplan/gui/public/market.js) reports it as outside the delivery area. Only M1 1AE and B1 1BB were observed refusals. Capture SW1A availability and distinguish missing data from explicit refusals throughout GUI and Host validation. Scheduling alone does not prove an address can check out.
3. **Breakfast rules.** [Current summaries](../../../apps/tableplan/evidence/data/birley/descriptions.json) limit Hot Breakfast and Pastries & Bagels to EC1–EC4, 08:00–10:00, with previous-day deadlines of 14:00 and 10:00 respectively. Menu visibility at E14 conflicts with those notes. The local basket validator accepts 20 Ham & Cheese Toasties on White Bread at E14 5EQ at 10:30 on 6 January for £110 before tax. Four existing E14 histories include Hot Breakfast. The generic 16:00 cutoff and 11:00 period switch cannot express the distinction. Verify basket behaviour without creating a real order, define a consistent policy for ambiguous cases and regenerate affected histories. Test boundaries in both GUI and Host.

## Visual and workflow review

The [21 paired states and seven local checks](../../../apps/tableplan/evidence/layout/birley/README.md) are useful for the accessible states. This audit reused those original captures and ran the local browser flow again. No new authenticated original-site session was used.

- **Header and entry** retain the bound account and local basket. The original anonymous page shows Login. The original footer includes platform marks. Keep the local identity distinction clear.
- **Categories and products** use the original pictures, two-column menus and per-row counters. In a temporary narrow-screen probe all nine categories fit at 320 px with the cards expanded. The App adds individual rows, while the original supports menu-level additions. Bundle choices use selects in place of radio buttons. Test multiple rows and required choices in a single menu.
- **Basket and checkout** reproduce the two observed totals of £35.02 and £41.52 and the £39 sandwich checkout. The below-minimum comparison has a local screenshot and observed text only. The checkout pair differs in address state. Compare the automatically opened address dialog and both address forms with personal fields masked. Confirm profile and mobile layouts separately. The local quote has a distinct review step, and the simulation voucher ORCHARD5 remains available.
- **Quote, change and order detail** include contacts, PO, unit prices and the customer identity. Attachments have no verified merchant counterpart. The original account contains zero orders. Only empty orders and filtering have paired account screenshots. Detail, cancellation, amendment, delivery and invoice layouts remain unverified on the original. Retain that limitation unless authorized sample records become available.
- **Evidence scope** covers the breakfast version of the shared dessert category. Lunch also offers Dessert Platters & Boxes. Include the additional lunch state and an in-range weekend control. The paired 9 January date is later than the local fixture’s last day, so it cannot isolate weekend behaviour.

## Verification performed

The local test runner passed 51 tests and the public verifier passed 51 checks. Its package digest matched [the stored report](public-verifier.json). The browser replay passed all 28 states. Additional local probes measured line wrapping and expanded cards in a temporary copy of the browser test. These results do not establish PR CI status or original-site checkout eligibility.
