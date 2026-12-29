# Dec 27 Catalog draft regression

Reviewed head: d6caa4b609963e383048e267ed982b25684b209c.
The Catalog now applies a changed draft before navigation and Refresh. A
changed query resets page and category; a page button does not apply a stale
page offset to the newly submitted query. Unchanged-query pagination and view
mode retain the selected page. Refresh outside Catalog is unchanged.

Reproduce from this app directory with the official Runtime 1.6.0 pin
ee1be4bf7f991443a531f49180a6b27f900ba746:

```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/runtime
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chrome-headless-shell
PALE_LENDING_DRAFT_ONLY=1 node tests/browser.cjs
node tests/browser.cjs
npm test
node tests/core.cjs
node tests/history-core.cjs
node tests/host.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/lending-verify.json
```

Fresh tests before a cloud executor reconnect used Node 24.24.0, Playwright
1.62.1 and actual Chrome for Testing 151.0.7922.34 with chromiumSandbox:true.
The reviewed GUI passed the prior 12 controls and failed all 12 new cases
(empty typed search) for List/Grid, Previous/Next and Refresh on pages 1/2,
at 1280 and 390px. The fixed GUI passed 24/24 draft controls and 2/2
unchanged-query pagination checks (26/26 final focused run, exit 0), checking
exact independent Agent MCP results, URL state, input value and unchanged
Infra snapshots. All six new controls yielded exactly five puzzle matches.

Fresh official verifier on Node 18.20.8, 22.22.0 and 24.24.0 passed 40/40
checks and 2/2 stages. Node 24 also passed 9/9 business tests, 44 photo checks,
Core, historical Core and Host scripts. The full Node 24 browser suite passed
all 44 catalog summaries with independent Core and decoded photo evidence,
cold-view checks, and repeated hold/cancel, but its initial final process status could
not be recovered after executor disconnection. The durable rerun of the full
browser exited 0 with 61 ordered Chromium states, all independent Core/Agent
readbacks, all 44 photo checks, and no JS errors. The full run includes the
26 focused regression cases and existing business/browser flows. The initial screenshots and console files
in the executor temporary storage were lost; the exact tested code and
regression were recreated, and the focused and official verifier/business
runs were repeated, again passing 26/26, 40/40 checks and 2/2 stages,
9/9 business tests and 44 photo checks on Node 24. The
[durable verification log](verification.txt) and twelve new-case screenshots
from these real reruns are included. Examples: [desktop List view](draft-1280-list-view.png),
[desktop Next page](draft-1280-next-page.png),
[desktop Refresh page 2](draft-1280-refresh-page-2.png),
[mobile Grid view](draft-390-grid-view.png),
[mobile Previous page](draft-390-previous-page.png), and
[mobile Refresh](draft-390-refresh-page-2.png). The full browser run is confirmed on Node24 only; the Node18/22 browser
suites were not rerun for this round.
No app data, assets, fixture or backend behavior changed.
