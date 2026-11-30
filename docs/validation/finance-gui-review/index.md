# Finance GUI and transfer verification

Tested Finance implementation `dbaa5677ca853a5c23f747a61a99c928548a3768` on the shared Web Host 1.6.0 with Chromium 141.0.7390.37. The desktop viewport was 1280 × 900. Run `finance-browser` used the fictional `finance-demo` account and the bundled default seed.

| Public product reference | Finance on the tested commit |
| --- | --- |
| Account balances · Chase, 00:10 ![Chase account balances](reference-accounts.png) | Accounts · select checking to see available cash and upcoming obligations ![Finance checking](accounts.png) |
| Open position · Robinhood ![Robinhood position](reference-holding.png) | Holdings · seven shares after buying two, valued at the observed price of $50. Finance shows the total acquisition cost. ![Finance holdings](holdings.png) |
| Transfer entry · Chase, 00:48 ![Chase transfer form](reference-entry.png) | Transfer cash · enter the source, destination, amount and purpose ![Finance transfer entry](transfer-entry.png) |
| Review transfer · Chase, 00:51 ![Chase review](reference-review.png) | Approved action · examine the exact terms before execution ![Finance approved transfer](transfer-approved.png) |
| Transfer result · Chase, 00:55 ![Chase confirmation](reference-result.png) | Receipts · reload and read the two posted ledger effects ![Finance persisted receipt](transfer-receipt.png) |

Chase frames are cropped from the official 1280 × 720 public tutorial. Gray masks cover example identifiers. Robinhood provides the public position excerpt at its original image size. These product excerpts are attributed review material outside the Finance app and its synthetic dataset. Original application viewports for these publisher-provided examples are unspecified. Sources: [Chase desktop transfer tutorial](https://www.chase.com/digital/customer-service/helpful-tips/online-banking/desktop/transfer-money) and [Robinhood average cost](https://robinhood.com/us/en/support/articles/360001226966/).

## Reproduce the $100 transfer

1. Start a fresh run using the [Finance launch and trusted review commands](../finance-first-runnable/index.md#run). Open Everyday checking. Choose **Transfer cash**, enter $100, select Brokerage cash, enter a purpose and create the preview.
2. Open [the pending preview](transfer-pending.png). Checking still holds $4,200. The trusted reviewer uses the separate review command to approve the exact proposal. Refresh the browser and choose **Execute transfer**. Finance posts simulated transfers immediately. Chase's tutorial demonstrates a scheduled transfer.
3. The browser test drops the first execution response after commit and retries the original request. Refresh and open Receipts. One receipt links to the approved proposal hash. Checking shows $4,100 and Brokerage cash shows $3,100. [Balances after reload](transfer-balance.png) · [Approval, receipt and runtime checks](browser.json).
4. On a fresh run, Receipts explains when a receipt will appear. When a trusted event changes an approved trade's quote, execution disappears and the user can cancel. At 320, 390 and 760 pixels wide the test hit-checks both edges of every navigation control before clicking all six. [Empty receipts](empty-receipts.png) · [Changed quote](changed-quote.png) · [390 × 844 navigation](mobile-receipts.png).

## Verification

| Check | Observed |
| --- | --- |
| [Browser](browser.json) | 25 passed |
| [Finance business and runtime tests](business.tap) | 32 passed |
| [Public App verifier](public.json) | 44 passed |
| [Fresh MCP client](mcp.json) | Unapproved execution rejected, approved retry deduplicated, fresh client reads receipt |
| [Finance, Mail and Calendar](connected.json) | 17 checks passed, including actual receiver reads and Calendar conflict handling. Trace excerpt omits snapshot and seed payloads. |
| Optional live provider browser run | Previous attempt timed out at startup. No new live run in this revision. [Original log](../finance-first-runnable/live-browser-timeout.log) |

Run from the repository root with Node 22, Python 3.11+ and Playwright with Chromium available to Node.

~~~sh
node apps/finance/tests/browser.cjs
node --test apps/finance/tests/business.test.cjs apps/finance/tests/runtime.test.cjs
node runtime/cli.cjs verify --app apps/finance
node apps/finance/examples/run-mcp.cjs
node apps/finance/examples/run-connected.cjs
node docs/validation/finance-gui-review/history.cjs
~~~

## Delivered history and proposed follow-up

The [coverage report](history.json) loads the default and three alternative Finance seeds via Infra and reads their records back through Agent tools. It checks each record against its seed, including stable IDs and contents. The fixtures share the same authored histories. Count a shared record once per source type across scenes. The report includes source-file hashes, representative records, local dates and counts for all 24 months in America/Los_Angeles. The [generator](../../../apps/finance/scripts/build-fixtures.py) defines the synthetic sources.

| Source | Oct 2026 | Nov 2026 | Dec 2026 | Distinct dates |
| --- | ---: | ---: | ---: | ---: |
| Customer transactions | 0 | 12 | 0 | 12 |
| Instrument bars | 180 | 180 | 0 | 60 |
| Market announcements | 0 | 12 | 0 | 2 |
| Opening quotes | 0 | 0 | 6 | 1 |

The four sources cover 61 distinct dates from October 2 through December 1, 2026. Opening quotes are visible at the session start. The other 21 months have zero records. This count excludes undated balances and holdings, planned debits, future scenario events, separate Mail/Calendar fixtures, runtime actions and optional provider captures.

Proposed separate milestone for maintainer agreement: deliver a loadable two-year Finance baseline with plausible customer cash flows and a separately sourced market history. Define the monthly activity, opening-balance reconciliation, provenance and as-of visibility before generation. Rerun the same public load/query checks against the expanded dataset. The present M1 package delivers the short scenes measured above.
