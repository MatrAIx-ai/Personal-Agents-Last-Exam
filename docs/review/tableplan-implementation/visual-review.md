# Birley visual review

[Paired images and per-page notes](../../../apps/tableplan/evidence/layout/birley/README.md) · [Capture dimensions](../../../apps/tableplan/evidence/layout/birley/frames.json) · [Original visits](birley-walkthrough.md) · [Browser results](../../../apps/tableplan/evidence/layout/birley/flow.json)

The current App screenshots were refreshed after removing merchant imagery and replacing the descriptions. The original reference images remain separate evidence. The following notes also record the previous review.

The earlier review covered 29 desktop and 13 phone pairs plus nine local states. Phase 10.5 adds two desktop comparisons, leaving seven states without Birley originals. This pass used saved merchant images and a fresh local Chromium run. It did not place a merchant order. The counts describe coverage. They do not establish visual equivalence.

| Surface | What matched | What still differs |
| --- | --- | --- |
| Delivery and navigation | Orange header, centred postcode panel with a pin and joined Search button, plain-text phone and email, date/time selection, blocked postcode and unavailable Saturday | TablePlan opens a bound customer account, explains unavailable dates and omits live support links and platform footer marks. Use 2 January for the in-range weekend check. The 9 January example also falls outside the local fixture. |
| Categories and menu | Five breakfast and seven lunchtime category cards, four desktop columns, a single phone column, text cards, counters and dietary information | Only available categories are listed. Inter, bold headings, coloured dietary icons and two-paragraph bundle previews are local. Independently written descriptions wrap differently. |
| Mobile menu order | The final replay places fresh fruit before individual cakes, and Salad Sharer before Sandwich Platter. Desktop columns are unchanged. | Earlier mobile captures stacked entire desktop columns. The browser test now checks the visible order against both merchant captures. |
| Sandwiches and bundles | Batch quantities, item disclosures, required salad selection, fixed contents and converted USD amounts | Bundle quantities start empty. Details opens independently of selection. The sticky action can overlap a row in a full-page image. |
| Basket | The drawer opens directly, separates repeated additions and keeps totals near the bottom. The App shows $43.32 and $51.36 for source totals of £35.02 and £41.52. | Pencils edit delivery and individual lines. Bins remove one line. The App also shows a shortfall and offers a private draft. The merchant two-line capture includes a transient toast. |
| Checkout and address forms | Six sandwiches at £39 on the source and $48.24 locally, no saved address, form and summary columns on desktop, stacked on phones. Four inner forms have matched widths. | The original banner is blank in these captures. The phone source extends to 405 px at a 390 px viewport. Local address lines are labelled individually, country is fixed, the delivery postcode is locked, and Cancel is explicit. |
| Profile and orders | Profile fields, empty orders and filter controls have authenticated references. | The original account is empty and personal fields are masked. TablePlan shows ten recent orders for the simulated library account and 37 under All. The filter covers three destinations. |

## Phase 10.4 interaction checks

The [storefront test](../../../apps/tableplan/tests/birley-browser.cjs) loads the packaged [Inter font](../../../apps/tableplan/gui/public/fonts/Inter-OFL.txt), checks computed bold type, measures the postcode input against Search and checks the plain-text contacts and refusal wording. The local SVG controls have accessible names. Ingredient disclosures open independently of the counters. Closed bundle previews end in an ellipsis and expansion reveals the final paragraph.

The test changes delivery at phone width, rejects an empty bundle quantity, changes a salad, cancels a mobile edit with Escape and validates the combined limit across two lines of the same sandwich. Editing only the second line changes its subtotal from $8.04 to $16.08 while the first stays at $40.20. Removing the drink preserves both sandwich lines. The browser repeats quote, amendment and cancellation with a single product and a bundle.

## Phase 10.5 references and gaps

The [missing salad](../../../apps/tableplan/evidence/layout/birley/compare.html#bundle-error) blocks the bundle on both sides. Birley marks the group heading in red. TablePlan places the instruction beside Add to Order.

The [quantity attempt](../../../apps/tableplan/evidence/layout/birley/compare.html#quantity-error) has different results. Birley accepted a second batch that brought the chicken sandwich count to 101. Only TablePlan rejected the addition. The two supplementary images show the inputs and the Birley basket.

The [four Spoonfed template examples](../../../apps/tableplan/evidence/layout/birley/compare.html#templates) show demo order 55. The gallery keeps the actual Birley empty list alongside the current TablePlan order list and identifies the demo comparisons separately.

The seven states without Birley captures cover saved-address checkout, quote, order detail, change review, confirmed amendment, cancellation confirmation and cancellation result. The original account had no orders and no merchant address was saved. Local screenshots and receipts document the $48.24 → $56.28 → $0 due sequence. The agent, browser and historical invoice checks exercise separate simulated flows.

Delivery, invoices and populated order screens have no Birley transaction captures. Attachments have no verified Birley counterpart. The [GUI guide](../../gui-standard.md#3-evaluate-the-gui-against-the-original-platform) also requests structural measurements. The current gallery supports visual inspection only. The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8216416823) accepted N/A for order-dependent states and requested these separate demo references.
