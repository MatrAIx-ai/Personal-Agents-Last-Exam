# TablePlan implementation evidence

Status: functional follow-up implemented; Spoonfed GUI adaptation and seven-pair measurement completed; independent review remains pending. The proposal now names Spoonfed as the primary reference; the business scope is unchanged. Reports are stored [outside the App package](../../../docs/review/tableplan-implementation/README.md), avoiding a self-referential package hash.

| Requirement | Evidence |
| --- | --- |
| Private alternatives and confirmation | Domain/MCP tests and browser comparison of two confirmable quotes |
| Atomicity and retry | Two real Agent processes race for capacity; transport proxy drops a committed confirmation response; identical retry preserves one order/disclosure |
| Lifecycle and isolation | Eight reusable scenario fixtures, 68 checked steps: confirmation, amendment, shortened cutoff, stale capacity, privacy/dietary, cancel/rebook, delivery/invoice, multiple accounts |
| Task booking | [All 36 exports](../../../docs/review/tableplan-implementation/booking.json) support booking, cancellation and capacity restoration |
| History | Twelve seeds, 96 histories; real MCP readback; timestamp/type/provenance counts; six selection boundaries and staged-event replay |
| Real-source partition | [Coverage and limits](data/record-kinds.md), [HTML report](data/real-data-report.html), [monthly ledger](data/monthly.csv) and [checker output](data/real-data-report.md) for 378 merchant records and 223 demo observations |
| GUI workflows | [Twenty-seven browser checks](../../../docs/review/tableplan-implementation/browser.json), ordered screenshots, reload and Back/Forward on page addresses, delivery/pending invoice/final invoice and mobile layout |
| Model usability | [Catalogue trials](../../../docs/review/tableplan-implementation/catalogue-trials.json) scored 2/4 under exact street matching. [Separate review](../../../docs/review/tableplan-implementation/catalogue-trial-review.json) verified 4/4 with one permitted service-area suffix. |
| Original-product layout | [Seven matching states](layout/spoonfed/compare.html) cover a demo booking, amendment and cancellation. Human review remains open. |

## GUI reference pairs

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

See [source evidence](sources/README.md), [workflow screenshots](workflows/README.md) and [active layout report](layout/spoonfed/README.md). The real-source facts come from the public Spoonfed menus, scheduling controls and provisional basket; no help page is used as a substitute for an original-product workflow capture.

The model runner uses ChatGPT-authenticated Codex CLI as a JSON action policy with native tools disabled. Only the thirteen declared customer tools are dispatched to real Agent MCP; event injection belongs to the test harness. The four catalogue trials recorded 472,149 input/output tokens including repeated context. Interrupted invocations may have consumed more. See the [self-review and recovery notes](../../../docs/review/tableplan-implementation/delivery-review.md). No metered API credential or dollar conversion was used. The report includes actual actions, responses, usage, failures and final state assertions. This is a small smoke test, not a statistical performance benchmark. Repeating `scripts/model-smoke.cjs` consumes subscription quota.

See the App README for reproduction commands. Source-fact suitability and visual fidelity still require human review. The actual byte counts and package digest are recorded in the manifest and public verifier; no minimum-size padding is used.
