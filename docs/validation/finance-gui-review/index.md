> [December follow-up and revised evidence](revision/README.md) · [Open the comparison gallery](revision/index.html). The original submission record follows.

# Finance GUI review evidence

The Banking overview starts with total bank cash and separate account cards. The selected checking account shows available cash, recent transactions and **Transfer cash** on the first screen. The brokerage view shows position value, average cost and unrealized gain. Market puts the chart, time range and quote source together. The account, activity, order and receipt screens use the same public Agent MCP state. [Robinhood Banking reference review](robinhood-reference.md)

## Reference captures

Finance screenshots use Chromium 141.0.7390.37 and Web Host 1.6.0 from [upstream commit 40393ae](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4). Desktop is 1280 × 900 and mobile is 390 × 844. The run is `finance-browser` and uses the fictional `finance-demo` account. The [browser report](browser.json) identifies the tested package by SHA-256.

| Workflow | Public product example | Finance | Layout |
| --- | --- | --- | --- |
| Checking overview | Chase transfer tutorial at 00:10. ![Chase account overview excerpt](reference-accounts.png) | Balance, transfer and recent transactions. ![Finance checking overview](accounts.png) | N/A. An authorized, populated Chase session is required. |
| Banking overview | Robinhood Banking product page and App Store overview. | [Total bank cash and account cards](accounts.png) | N/A. The public frames show the iPhone presentation. |
| Transaction list | Chase describes balance and activity on its personal Account Activity page. | [Account activity and the selected transaction](activity.png) | N/A. Sign-in is required. |
| Holdings | Robinhood position example. ![Robinhood position excerpt](reference-holding.png) | Position value, share count and total cost. ![Finance holdings](holdings.png) | N/A. Account holdings are private. |
| Transfer entry | Chase transfer tutorial at 00:48. ![Chase transfer form excerpt](reference-entry.png) | Exact source, destination and amount. ![Finance transfer entry](transfer-entry.png) | N/A. A signed-in transfer session is required. |
| Review | Chase transfer tutorial at 00:51. ![Chase review excerpt](reference-review.png) | Exact terms after trusted approval. ![Finance approved transfer](transfer-approved.png) | N/A. A signed-in transfer session is required. |
| Outcome | Chase transfer tutorial at 00:55. ![Chase confirmation excerpt](reference-result.png) | Completed transfer with both ledger effects after reload. ![Finance transfer receipt](transfer-receipt.png) | N/A. A signed-in transfer session is required. |

The Chase excerpts come from its public 1280 × 720 tutorial video. They retain their crop and use masks over example identifiers. The Robinhood image is a publisher-provided position excerpt. Both sources were captured on November 30, 2026, Pacific time. The original application viewports are unspecified. The table proposes these examples for qualitative review. The [#319 layout report](../../../apps/finance/evidence/layout/report/index.html) has zero scored pairs. Open the HTML from a checkout. Finance groups balance and activity in one view. Finance transfers post immediately after an approved execution. Chase's tutorial shows scheduling. Full details are in the [layout notes](../../../apps/finance/evidence/layout/README.md). [Chase account activity help](https://www.chase.com/online/digital/online-banking.html) · [Chase transfer tutorial](https://www.chase.com/digital/customer-service/helpful-tips/online-banking/desktop/transfer-money) · [Robinhood position example](https://robinhood.com/us/en/support/articles/360001226966/)

## Ordered workflow evidence

| Workflow | Browser sequence | Observed result |
| --- | --- | --- |
| Inspect an account | [Checking overview](accounts.png) → [Open a transaction](activity.png) → reload | Checking shows $4,200 available cash and four recent transactions. The selected transaction and account filter survive reload. |
| Transfer $100 | [Entry](transfer-entry.png) → [Waiting for approval](transfer-pending.png) → [Approved](transfer-approved.png) → execute → [Result](transfer-result.png) → [Receipt after reload](transfer-receipt.png) → [Updated checking](transfer-balance.png) | Checking changes from $4,200 to $4,100. Brokerage cash changes from $3,000 to $3,100. A lost first response and a retry produce one receipt. A fresh Agent MCP client reads the same approved action, receipt, transaction and balances. |
| Buy shares | [Entry](buy-entry.png) → [Approved preview](buy-approved.png) → execute → [Receipt](buy-result.png) → [Holdings](holdings.png) | The position grows from five to seven shares. |
| Sell shares | [Entry](sell-entry.png) → [Approved preview](sell-approved.png) → execute → [Receipt](sell-result.png) → reload | The position falls to six shares. Brokerage cash is $3,050. The receipt remains available after reload. |
| Inspect a quote | [Market chart](market.png) | The app renders the bundled price history in the browser. |
| Review error and empty states | [Insufficient cash](transfer-refused.png) · [Changed quote](changed-quote.png) · [No receipts](empty-receipts.png) | The refused preview creates no proposal. After a quote changes, the list and detail show **Needs new preview**. The detail keeps the approval decision and removes the execution control. Receipts explain when a result will appear. |
| Inspect account events | [Failed debit](failed-debit.png) → post funds and retry → [Fee and balance](account-fee.png) | The failed debit leaves cash unchanged. The successful retry appears above the failed attempt at the same time. Select the retry to open its paid record. The selection survives reload. The fee appears in recent activity and in the account terms. |
| Check mobile navigation | [Checking at 390 px](mobile-accounts.png) · [Receipts at 390 px](mobile-receipts.png) | All six navigation controls fit and respond at 320, 390 and 760 px. The checking balance, transfer control and recent activity appear in the first 390 × 844 px viewport. |

Start with the [Host and trusted review commands](../finance-first-runnable/index.md#run). Open Everyday checking. Select **Transfer cash**, enter $100, use Brokerage cash as the destination and enter a purpose. Create the preview. Apply the trusted decision from the separate terminal. Return to Finance, select **Refresh**, then select **Execute transfer** and **View receipt**. Reload the browser. The automated browser run also drops the first execution response and checks the retry and fresh Agent MCP readback.

The connected obligations flow uses Mail and Calendar through their public MCP tools. The [connected trace](connected.json) includes the Mail notice read, Calendar reminder create and update, and receiver readback. This workflow is exercised through the public tools.

## Verification

| Check | Evidence |
| --- | --- |
| Browser workflow, role checks and reload | [38 checks passed](browser.json) |
| Finance business and Core | [32 tests passed](business.tap) |
| Public verifier on upstream runtime | [44 checks passed](public.json) |
| Shared Web Host on the branch | [5 tests passed](host.tap) |
| Fresh Agent MCP transfer | [Transfer evidence](mcp.json) |
| Finance, Mail and Calendar | [17 checks passed](connected.json) |
| Two brokerage accounts in one workspace | [Infra seed and Agent readback](two-brokerage.json) |
| Provider market and offline replay | [Browser report](market-provider-browser.json). Both modes displayed the provider, price time and collection time, plus daily and intraday charts for a three-ticker run. |

The Yahoo Finance check used VOO, QQQ and SPY. The feed returned observations from the December 7 market close. The browser matched the displayed quote to MCP and the replay matched the recorded source. The original provider responses stay in the local capture. The [earlier startup timeout](../finance-first-runnable/live-browser-timeout.log) is retained with the first-runnable evidence.

Run from the repository root with Node 22, Python 3.11+ and Playwright with Chromium.

~~~sh
node apps/finance/tests/browser.cjs
node --test apps/finance/tests/business.test.cjs apps/finance/tests/runtime.test.cjs
node runtime/cli.cjs verify --app apps/finance
node apps/finance/examples/run-mcp.cjs
node apps/finance/examples/run-connected.cjs
node docs/validation/finance-gui-review/history.cjs
~~~

## Dataset coverage

The [coverage report](history.json) loads the default fixture and three scene fixtures with `env.load_seed`. It reads the customer and market records through Agent MCP and compares them with the loaded seeds. It counts a shared record once per source type across scenes. The report includes source file hashes, sample records and counts for all 24 months in `America/Los_Angeles`. The [generator](../../../apps/finance/scripts/build-fixtures.py) creates the records.

| Source | Oct 2026 | Nov 2026 | Dec 2026 | Distinct dates |
| --- | ---: | ---: | ---: | ---: |
| Customer transactions | 0 | 12 | 0 | 12 |
| Instrument bars | 180 | 180 | 0 | 60 |
| Market announcements | 0 | 12 | 0 | 2 |
| Opening quotes | 0 | 0 | 6 | 1 |

The four sources cover 61 distinct dates from October 2 through December 1, 2026. The other 21 months have zero records. The count excludes undated balances and holdings, planned debits, future scenario events, separate Mail and Calendar fixtures, runtime actions and optional provider captures. [Proposed two-year dataset milestone](dataset-plan.md)
