# TablePlan implementation evidence

[Current Birley comparison](layout/birley/compare.html) covers 44 Birley comparisons and seven states without Birley references. The [state notes](layout/birley/README.md) identify form crops and unavailable references.

[Birley observation audit](data/birley/README.md) covers the public delivery matrix, category documents, price index and image references for the [Birley storefront comparisons](layout/birley/README.md).

The current default, smoke example and all twelve customer exports replay Birley prices in USD with simulated customers. The historical Spoonfed reports below refer to archived USD fixtures under `fixtures/legacy/`. The December 25 review changed the target to Birley Sandwiches. Four demo captures also appear beside current TablePlan screens as [Spoonfed template examples](layout/birley/compare.html#templates), separate from Birley observations. The [archived data check](data/legacy-real-data-report.md) lacks one sampled comparison. The default [Birley check](data/real-data-report.md) covers the [current data and source restrictions](data/record-kinds.md). Verification logs live [outside the App package](../../../docs/review/tableplan-implementation/README.md).

[Synthetic import coverage](import/coverage.md) and [structured counts](import/coverage.json) exercise the planned sampling and replay logic offline.

| Requirement | Evidence |
| --- | --- |
| Private alternatives and confirmation | Domain/MCP tests and browser comparison of two confirmable quotes |
| Atomicity and retry | Two real Agent processes race for capacity; transport proxy drops a committed confirmation response; identical retry preserves one order/disclosure |
| Lifecycle and isolation | Eight reusable scenario fixtures, 68 checked steps: confirmation, amendment, shortened cutoff, stale capacity, privacy/dietary, cancel/rebook, delivery/invoice, multiple accounts |
| Task booking | [All 36 exports](../../../docs/review/tableplan-implementation/booking.json) support booking, cancellation and capacity restoration |
| USD acceptance | [Screen checklist and evidence](../../../docs/review/tableplan-implementation/acceptance.md) and [twelve-account browser results](../../../docs/review/tableplan-implementation/acceptance.json) |
| History | Twelve USD seeds, 482 occasions and orders; real MCP readback; timestamp/type/provenance counts; six selection boundaries and staged-event replay |
| Archived real-source partition | [Coverage and limits](data/legacy-record-kinds.md), [HTML report](data/legacy-real-data-report.html), [monthly ledger](data/legacy-monthly.csv) and [checker output](data/legacy-real-data-report.md) for 378 merchant records and 223 demo observations |
| Birley browser | [51 states and 16 price checks](layout/birley/flow.json) cover the standard order, validation failures, amendment, cancellation and a separate bundle replay |
| Model usability | [Birley trials and replay](../../../docs/review/tableplan-implementation/birley-trials/README.md) cover ordinary bookings and changes after a shortened cutoff at two reasoning settings |
| Package verification | [Candidate](../../../docs/review/tableplan-implementation/public-verifier.json) and [independent base](../../../docs/review/tableplan-implementation/base-verifier.json) cover the same package |
| Legacy GUI and USD compatibility | [Thirty browser checks](../../../docs/review/tableplan-implementation/browser.json), ordered screenshots, reload and Back/Forward on page addresses, delivery/pending invoice/final invoice and mobile layout |
| Archived USD usability | [Catalogue trials](../../../docs/review/tableplan-implementation/catalogue-trials.json) scored 2/4 under exact street matching. [Separate review](../../../docs/review/tableplan-implementation/catalogue-trial-review.json) verified 4/4 with one permitted service-area suffix. |
| Archived Spoonfed layout | [Seven matching states](layout/spoonfed/compare.html) cover a demo booking, amendment and cancellation. Human review remains open. |

## Archived GUI reference pairs

The catalogue run reuses the 2 December live Spoonfed DOM facts at 1280 × 900. See [state mapping and differences](layout/spoonfed/README.md) and the [side-by-side review](layout/spoonfed/compare.html). Compare each action and resulting state. The [automated measurements](layout/spoonfed/report/index.html) are diagnostic only.

| Workflow | Reference picture | TablePlan picture |
| --- | --- | --- |
| Browse the menu | [reference-menu.png](layout/spoonfed/reference-menu.png) | [menu.jpg](layout/spoonfed/menu.jpg) |
| Configure a draft | [reference-draft.png](layout/spoonfed/reference-draft.png) | [draft.jpg](layout/spoonfed/draft.jpg) |
| Review a quote before confirming | [reference-quote.png](layout/spoonfed/reference-quote.png) | [quote.jpg](layout/spoonfed/quote.jpg) |
| List orders | [reference-orders.png](layout/spoonfed/reference-orders.png) | [orders.jpg](layout/spoonfed/orders.jpg) |
| Order detail | [reference-detail.png](layout/spoonfed/reference-detail.png) | [detail.jpg](layout/spoonfed/detail.jpg) |
| Amend the same order | [reference-amendment.png](layout/spoonfed/reference-amendment.png) | [amendment.jpg](layout/spoonfed/amendment.jpg) |
| Cancel an order | [reference-cancellation.png](layout/spoonfed/reference-cancellation.png) | [cancellation.jpg](layout/spoonfed/cancellation.jpg) |
| Follow delivery and reconcile the invoice | N/A | [12-delivered-pending.png](workflows/12-delivered-pending.png), [13-invoice.png](workflows/13-invoice.png) |

N/A reason: the demo site takes test orders only and the one test order was cancelled before delivery, so the demo customer account has no delivered or invoiced order to capture. The pair is left out of both measurement lists. No help page or constructed state stands in for it; the proposal records this workflow as N/A.

See [source evidence](sources/README.md), [workflow screenshots](workflows/README.md) and [archived demo layout report](layout/spoonfed/README.md). The real-source facts come from the public Spoonfed menus, scheduling controls and provisional basket; no help page is used as a substitute for an original-product workflow capture.

The archived USD run used ChatGPT-authenticated Codex CLI as a JSON action policy with native tools disabled. Only the declared customer tools are dispatched to real Agent MCP; event injection belongs to the test harness. The four catalogue trials recorded 472,149 input/output tokens including repeated context. Interrupted invocations may have consumed more. See the [self-review and recovery notes](../../../docs/review/tableplan-implementation/delivery-review.md). No metered API credential or dollar conversion was used. The report includes actual actions, responses, usage, failures and final state assertions. This is a small smoke test, not a statistical performance benchmark. The current runner targets Birley. Live model runs consume subscription quota.

See the App README for reproduction commands. Source-fact suitability and visual fidelity still require human review. The actual byte counts and package digest are recorded in the manifest and public verifier; no minimum-size padding is used.

## Synthetic USD regression

The separate [browser run](../tests/sterling-browser.cjs) exercises the [synthetic London scenario](../scripts/sterling-seed.cjs) through the public Host at desktop and mobile widths. The storefront regression checks desktop cards, mobile category selection, regional repricing, bundle choices, the basket drawer, order changes and reordering. The account and checkout regression covers profile edits and cancellation, a retained shopping basket, voucher application and removal, explicit terms acceptance, independent marketing preferences, editing a quote, PO search, address edits and removal, separate billing, invalid contact input, PO changes, reload, amendment locks and cancellation via No, Escape and Yes. [Domain tests](../tests/sterling.test.cjs) cover minimum spend, mixed VAT, postcode and item availability, London cutoff and daylight saving boundaries, quote invalidation, capacity, amendments and invoice replay. These checks make no claim of visual parity with a merchant.
