# Refund-only Returns: December 18 re-review

[Reviewer checklist](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/7#issuecomment-7814514142) · upstream runtime `02a6c570be386b9b0fb52437439313efafc66eb5`, runtime 1.6.0 / Core API 1.2.0.

| Item | Current evidence and invariant |
| --- | --- |
| Discard timestamp | [My returns](desktop/discard-history-time.jpg) and [progress](mobile/discard-progress-time.jpg) distinguish 9:10 from 9:25 UTC; the business test and separate MCP `read_order` verify `resolved_at` matches the write clock. |
| Browser history | [Confirmed status](desktop/confirm-history-replaced.jpg); the test navigates Back once to Order detail, then Forward once to Request status, with no duplicate record or write. |
| Stale order | [Order-scoped warning](desktop/order-stale.jpg); the old Prepare button cannot write after the clock advances, and the independent Core version and business records stay the same. |
| Session recovery | [Unauthenticated link](mobile/session-ended.jpg) opens the store's lookup title and tells the shopper to reopen the returns portal link. |
| Dispatched order | All six orders with dispatched refunds shows the refund date, amount and destination, not a closed-window message. See [#20002](desktop/historical-dispatched-order.png). |
| Photo credits | [Responsive credits page](mobile/credits.jpg); 21 plain product names with source and licence links, a store header and a tested portal-return link. All 21 media hashes are checked separately. |
| Delivery calendar | Expedited: next weekday; standard: two to four weekdays. All 57 receipts fall on weekdays between 09:00 and 16:59 UTC. |
| Sale exclusions | Six deterministic paid discounts (#20003, #20013, #20017, #20042, #20044, #20048); original list prices remain separately attributed, totals use the paid amount, no preview is offered and the page displays [Sale item](mobile/historical-sale-exclusion.png). |

The deterministic count remains 57 orders, 13 requests, 22 public reference facts, and all 24 activity months. See [recount data](../../evaluation/coverage.json). No product image changed. These screenshots validate the review fixes, not a new reference-layout similarity score.

Replay with Node `v24.24.0` and Chromium `158.0.8127.0` from the App directory. Use the official upstream runtime on the SHA shown above, absolute paths to Chromium and Playwright, and a sandbox-capable host:

```sh
node --test tests/business.test.cjs
node evaluation/recount.cjs
export PALE_RUNTIME_ROOT=/path/to/upstream/runtime
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD"
node tests/core.cjs
node tests/web-http.cjs
export PLAYWRIGHT_MODULE=/path/to/playwright
export CHROMIUM_PATH=/path/to/chromium
PALE_EVIDENCE_DIR=/tmp/refund-desktop node tests/browser.cjs
PALE_BROWSER_WIDTH=390 PALE_EVIDENCE_DIR=/tmp/refund-mobile node tests/browser.cjs
PALE_NAV_EVIDENCE_DIR=/tmp/refund-navigation-desktop node tests/browser-navigation.cjs
PALE_BROWSER_WIDTH=390 PALE_NAV_EVIDENCE_DIR=/tmp/refund-navigation-mobile node tests/browser-navigation.cjs
```
