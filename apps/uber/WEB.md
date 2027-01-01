# Passenger interface and shared state

The static passenger interface lives in `gui/` and uses the existing `runtime/web/server.cjs` without host modifications. `contribution/gui.json` declares the optional `pale.web` extension. There is no build step, external font, external map tile request or new client dependency.

- **Plan a ride:** searchable selected pickup/destination locations. Typed text must be resolved to a selected location. Same-place requests and unavailable routes are rejected.
- **Confirm a ride:** directed route geometry, drive distance/duration, separate pickup ETA, four ride options, backend fare components and total. Confirmation uses the observed version and an expiring quote.
- **Current ride:** authorized trip history and driver/status presentation. Polling reads `uber.view.get`; it does not drive dispatch or write state. The driver identity/vehicle presentation is a fixed synthetic demo persona.
- **Cancel:** read-only preview, explicit fee confirmation and reason. A stale dialog cannot approve a changed fee. Close and reopen it to review current terms.
- **Activity/receipt:** actual backend trips and receipts. URL query parameters select an existing quote/trip after reload; no business state is stored in localStorage or sessionStorage.

`uber.view.get` provides one coherent read of rider locations, quotes, trips, receipts, pricing rules and virtual time. Browser writes use the same `uber.quotes.create`, `uber.rides.request` and `uber.rides.cancel` tools as an Agent. The bridge retains a request ID after an uncertain transport failure and retries the identical arguments. Confirmed stale-version failures are surfaced instead of silently overwriting observed state. Read-only profiles disable write controls.

The launcher initializes the chosen fixture through Infra only for a new run, starts the shared Web Host and starts `scripts/demo-driver.cjs` separately. The driver's pure `nextAction` maps state to fixed virtual events. Real timers merely pace the demonstration; fare/history timestamps come from the virtual clock. No Infra command or scenario selection is exposed in browser APIs.

The map displays a georeferenced USGS Topo JPEG with the precomputed OSRM route polyline and endpoint markers overlaid. [Image credits](gui/credits.txt) cover these maps and four locally stored vehicle photographs. Public route graphics are split by origin; the page requests only the selected origin's geometry. The business state retains directed route metrics for authoritative quotes. The 68-location fixture loads through `env.load_seed`; the minimal manifest fixture stays small for independent conformance tests. All source endpoints remain provisional.

## Browser evidence

`tests/browser.cjs` drives the same four scenario definitions as the MCP runner. It replaces passenger tools with real page actions while injecting driver events through a distinct Infra connection. Passenger clicks use the current virtual instant; their timestamps need not equal the CLI replay's scripted action offsets. Final statuses, fees, receipt counts and backend data are asserted.

The report contains screenshot filenames for selection, quote, matching, travel or cancellation preview, receipt, activity and mobile layout. Browser refreshes must recover actual persisted trips. The completed scenario drops an already committed request's response and verifies that the retry creates one trip. The paid-cancellation scenario crosses the free window while its confirmation dialog is open; the old confirmation must fail without a receipt. A second preview then shows the payable amount.

Run with `--pilot` to load all 68 locations and 4,556 routes, repeat the workflows and exercise search/quote for another destination. Unmatched search text is held across a polling interval and must not create a quote. All price displays are compared to backend results.

These screenshots verify the implementation, not fidelity to current official Uber pages. Original-product reference screenshots and maintainer product review are still required before claiming final GUI delivery acceptance.

## Historical activity (0.3.0)

`--history builtin` loads the versioned synthetic account through trusted Infra. Activity adds Chicago-month/status/search filters, newest-first ordering, pagination, dated trip/receipt details, and a total across all filtered receipt charges. `gui/history-query.js` is shared by the GUI and `uber.rides.list`, so filtering and totals agree. Filters survive reload through URL parameters. Runtime state remains authoritative; the public map directory does not expose the seed or history artifacts. Import/reset remain Infra-only. See [history operations](data/history/README.md).
