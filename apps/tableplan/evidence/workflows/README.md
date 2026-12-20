# Catalogue workflow run

Run `node apps/tableplan/tests/browser.cjs` from the repository root with Node 22 and Playwright Chromium. For manual review use `node apps/tableplan/scripts/gui-seed.cjs`. The disposable account begins with no orders. [Browser assertions and state at each capture](../../../../docs/review/tableplan-implementation/browser.json) include the catalogue digest, clock, route, Core version, commitments and invoice IDs. [Reference pairs](../layout/spoonfed/README.md) explain the original capture dates and differences.

| Action | Expected and observed |
| --- | --- |
| Start the Host without a seed override | [Six photographed categories](00-categories.png) open first. [Catering menu](00-catering.png) has seven live-source categories. Choose sandwich opens the group editor. |
| [Open Lunch](01-menu.png), browse Drinks and return | Six categories. Three bowls per guest require 45 units for 15 guests. Choosing 11:00 carries through to the editor. The observed £2.05 drink is visible. Missing choices disable Add to Order. |
| Expand [a sandwich declaration](01-item-label.png) and inspect [selected items on the quote](03-selected-labels.png) | The ham sandwich lists gluten, milk and mustard. Mineral water has no declaration. The current catalogue supplies these labels. The package declaration and cross-contact remain unknown. |
| [Set ten meals](02-draft.png), ten ham sandwiches and ten mineral waters | Both groups reach 10/10. Add to Order then Back creates no occasion. |
| Repeat with twelve and [enter delivery details](02-delivery.png) | Item IDs and quantities persist separately from the notes. Switching menus retains the address and notes. Save creates a private candidate with no order. Back from editing preserves the revision. |
| Quote Lunch, add and quote an alternative, then select [the lunch quote](03-quote.png) | Two valid quotes coexist. [Review](03-confirm-dialog.png) still shows no order in the state log. Confirm creates [order 1](04-confirmed.png) for $127.56. |
| Reload, open [Single Orders](09-orders.png), view the order and use browser Back and Forward | Order number and route persist. No second booking occurs. |
| Change the headcount to 13, verify [Save is blocked](05-mismatch.png), update both selection counts to 13, save, quote and [review the change](05-amend-quote.png) | The [confirmation dialog](05-change-dialog.png) precedes the write. [Order 1](06-amended.png) retains the original 12-guest revision and reaches revision 2 with two disclosures and a $138.19 total. |
| Filter the list, preview Reorder and back out. Open the overflow menu and choose Cancel order | No retains the commitment. [Yes](07-cancel-dialog.png) produces [Cancelled](07-cancelled.png) and restores all 60 meals. The [list](07-cancelled-list.png) and detail show $0.00 due. The original total remains visible in the detail and no invoice is required. |
| Apply a cutoff event, reload and mark the notice read. Advance the clock with an open draft and try to save | The new notice is readable. The [stale form](08-stale.png) returns stale_version without creating another occasion. |
| Rebook the cancelled gathering using a new quote. Apply preparation, dispatch and ETA events | [Order 2 prepares](10-preparing.png). A [late ETA](11-delayed.png) leaves delivery unset. |
| Record delivery, then issue the matching invoice | [Delivered, pending invoice](12-delivered-pending.png) precedes [issued invoice](13-invoice.png). All amounts and the delivery and order references match. Both are simulation-only states. |
| Resize to 390 × 844 | Detail, quotes, list, editor and [menu](08-mobile-menu.png) pass horizontal overflow checks. |

## Full history export

After the preview run, the browser loads customer 1 through the task exporter at 2026-12-15 02:00 UTC. The [six-month filter](14-history-filter.png) shows two recent orders with expandable contents. All dates restores earlier orders. The [new order](14-history-order.png) uses a simulated future window alongside prior bookings. [Cancellation](15-history-cancelled.png) leaves the receipt in history with zero due. These local screenshots are additional workflow evidence outside the seven reference pairs.
