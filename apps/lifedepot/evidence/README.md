# Evidence index

Evidence for the [Life Depot App](../README.md) against its [approved plan](../../../proposals/environment/home-improvement-store.md) (commit `4521ba62`).

Run on macOS with Node.js 26.15.1, Playwright 1.56.1 and Chrome 159, against the runtime, Mail 1.3.0 and Messages 1.0.0 at that same commit. All accounts and runs are synthetic. The App commit is the one that contains this file.

## Commands

From the repository root:

| Check | Command | Result |
| --- | --- | --- |
| Business rules and data generation | `npm --prefix apps/lifedepot test` | 39 tests passed |
| Generated files and data | `npm --prefix apps/lifedepot run check` | No problems: 229 products, 136 distinct photos, 24 of 24 months for each household |
| Workflows in Chrome | `node apps/lifedepot/tests/web/workflows.cjs` | 29 steps in 8 sequences passed, no page problems |
| Order notices in Mail and Messages | `node apps/lifedepot/examples/messages.cjs` | 13 checks passed |
| Public package check | `npm run app:verify -- --app apps/lifedepot` | Passed; the tool lists human review as still open |
| Layout comparison | [layout/README.md](layout/README.md) | Not run: the reference pages are missing |

## Delivery index

Reference screenshots are missing in every row. The reference site refuses automated browsers, so they have to be captured by hand ([how](layout/README.md)). Order detail, returns and rental checkout stay N/A because they need a real purchase or account.

| Workflow | Implemented sequence | Business tests | Verdict and gap |
| --- | --- | --- | --- |
| Search and compare products | [Find a product and check stock](workflows/README.md#find-a-product-and-check-stock) | Search by specs, words and filters; product details | Passed. Reference screenshots missing. |
| Store availability | [Same sequence](workflows/README.md#find-a-product-and-check-stock) | Every stock status; stock and price events | Passed. Reference screenshots missing. |
| Cart and checkout | [Check out for store pickup](workflows/README.md#check-out-for-store-pickup) | Totals, fees, promotions, changed quote, last units | Passed. Reference screenshots missing. |
| Order changes, pickup and delivery | [Change and collect an order](workflows/README.md#change-and-collect-an-order) | Modify, cancel, pickup person, hold expiry, backorder, `latest_open`, delivery windows | Passed. Reference N/A: behind a purchase. |
| Returns | [Return an item](workflows/README.md#return-an-item) | Eligibility, receipt and inspection, store credit, lapse | Passed. Reference N/A: behind a purchase. |
| Tool and truck rental | [Rent a tool](workflows/README.md#rent-a-tool) | Quotes, conflicts, handover, late fee, no-show | Passed. Reference screenshots missing for search; reservation N/A. |
| Project lists | [Keep a project list](workflows/README.md#keep-a-project-list) | Create, add, remove | Passed. Reference N/A: needs an account. |
| Mail and Messages notices (optional connection) | [messaging/report.json](messaging/report.json) | Stable message IDs | Passed with the real Apps, including refusals, retries and duplicates. |
| Calendar, Contacts and Notes | N/A | N/A | N/A: the Agent uses those Apps directly; nothing here connects to them. |
| Evaluation data | [data/README.md](data/README.md) | Determinism and strict cut-off | Passed. Price levels are synthetic. |

## Failure and state checks shown in the browser

- The store changes a price during checkout: the order is refused and nothing is placed.
- The connection drops while ordering, and the customer presses again: one order is placed.
- An order becomes ready while the customer is changing it: the change is refused and the page shows the new status.
- Another client changes the account first: the stale edit is refused, and a second try works.
- A closed return window and a pickup outside opening hours are explained instead of failing silently.
- Reload, back and direct visits return the same page. An unknown address shows a clear page.
- Every route and its links were opened at 1440 and 390 px wide, checking for missing pictures, script errors and sideways scrolling.

## Not yet covered

- Reference screenshots and the layout score.
- A human review of realism and usability.
