# TablePlan implementation evidence

Status: functional follow-up implemented; Spoonfed GUI adaptation and seven-pair measurement completed; independent review remains pending. The proposal now names Spoonfed as the primary reference; the business scope is unchanged. Reports are stored [outside the App package](../../../docs/review/tableplan-implementation/README.md), avoiding a self-referential package hash.

| Requirement | Evidence |
| --- | --- |
| Private alternatives and confirmation | Domain/MCP tests and browser comparison of two confirmable quotes |
| Atomicity and retry | Two real Agent processes race for capacity; transport proxy drops a committed confirmation response; identical retry preserves one order/disclosure |
| Lifecycle and isolation | Eight reusable scenario fixtures, 68 checked steps: confirmation, amendment, shortened cutoff, stale capacity, privacy/dietary, cancel/rebook, delivery/invoice, multiple accounts |
| History | Twelve seeds, 96 histories; real MCP readback; timestamp/type/provenance counts; six selection boundaries and staged-event replay |
| Real-source partition | Three public menu facts from the Spoonfed demo Lunch menu, with observation time, hash and field mappings; TablePlan menus and customer histories remain explicitly synthetic |
| GUI workflows | Seventeen browser checks, ordered screenshots, reload and Back/Forward on page addresses, delivery/pending invoice/final invoice and mobile layout |
| Model usability | Four gpt-6-astra trials across low/medium reasoning and ordinary/changed-cutoff tasks; all passed; failed tool attempts retained |
| Original-product layout | Spoonfed: 7/7 measured pairs, average 0.78 (PASS at 0.50; lowest pair draft 0.61); live test-order creation, same-order amendment and cancellation verified. Prior ezCater 3/7 results are historical only |

## GUI reference pairs

One row per web workflow, measured against the live Spoonfed demo page in the same state at 1280 × 900. Scores are the `gui-layout-compare` structural score (0 to 1); the run passes at an average of 0.50.

| Workflow | Reference picture | TablePlan picture | Score |
| --- | --- | --- | --- |
| Browse the menu | [reference-menu.png](layout/spoonfed/reference-menu.png) | [menu.jpg](layout/spoonfed/menu.jpg) | 0.90 |
| Configure a draft | [reference-draft.png](layout/spoonfed/reference-draft.png) | [draft.jpg](layout/spoonfed/draft.jpg) | 0.61 |
| Review a quote before confirming | [reference-quote.png](layout/spoonfed/reference-quote.png) | [quote.jpg](layout/spoonfed/quote.jpg) | 0.64 |
| List orders | [reference-orders.png](layout/spoonfed/reference-orders.png) | [orders.jpg](layout/spoonfed/orders.jpg) | 1.00 (capped) |
| Order detail | [reference-detail.png](layout/spoonfed/reference-detail.png) | [detail.jpg](layout/spoonfed/detail.jpg) | 0.64 |
| Amend the same order | [reference-amendment.png](layout/spoonfed/reference-amendment.png) | [amendment.jpg](layout/spoonfed/amendment.jpg) | 0.64 |
| Cancel an order | [reference-cancellation.png](layout/spoonfed/reference-cancellation.png) | [cancellation.jpg](layout/spoonfed/cancellation.jpg) | 1.00 (capped) |
| Follow delivery and reconcile the invoice | N/A | [12-delivered-pending.png](workflows/12-delivered-pending.png), [13-invoice.png](workflows/13-invoice.png) | N/A |
| **Average of the seven measured pairs** | | | **0.78, pass** |

N/A reason: the demo site takes test orders only and the one test order was cancelled before delivery, so the demo customer account has no delivered or invoiced order to capture. The pair is left out of both measurement lists. No help page or constructed state stands in for it; an alternative is still to be agreed with the reviewer.

See [source evidence](sources/README.md), [workflow screenshots](workflows/README.md) and [active layout report](layout/spoonfed/README.md). The real-source facts come from the reference product's public menu page; no help page is used as a substitute for an original-product workflow capture.

The model runner uses ChatGPT-authenticated Codex CLI as a JSON action policy with native tools disabled. Only the thirteen declared customer tools are dispatched to real Agent MCP; event injection belongs to the test harness. Four trials used 497,786 input/output tokens in total (including repeated prompt context). No metered API credential or dollar conversion was used. The report includes actual actions, responses, usage, failures and final state assertions. This is a small smoke test, not a statistical performance benchmark. Repeating `scripts/model-smoke.cjs` consumes subscription quota.

See the App README for reproduction commands. Source-fact suitability and visual fidelity still require human review. The actual byte counts and package digest are recorded in the manifest and public verifier; no minimum-size padding is used.
