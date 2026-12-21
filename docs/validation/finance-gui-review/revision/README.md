# Finance · review follow-up

[Visual walkthrough](index.html) · [Browser results](browser.json) · [Frame manifest](index.json) · [Layout and exclusions](../../../../apps/finance/evidence/layout/README.md) · [Layout HTML](../../../../apps/finance/evidence/layout/report/index.html)

Local changes over `0d812f6b430f9598d821fe595791cce40accbd7f`. Evidence collected December 17 UTC (December 16 Pacific) using Node 22.22.0, Chromium 141.0.7390.37 and Playwright 1.56.1. The [verifier](public.json) identifies the tested package as `c322b9320dae0cdba7015af152183cbd8f4897eec34afc855c432da1ee1e6b78`. The base identifies the reviewed code before these changes.

## Reviewer requests and results

Following [#348](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/348) and the [#328 interaction example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/328), compare the [ordered frames](index.html) with the [recorded observations](browser.json). Steps 3–5 should return to Summit with $6,002.36 and five FUND1 units after showing $4,780 and eight FUND2 units for Horizon. Steps 9–14 show one transfer at two widths. Only one $100 debit and credit should post.

1. **Overview and payment path.** Each row groups the account, cash balance, last entry and a transfer action scoped to its source. The selection opens recent activity and brokerage positions. Compare the same account state at 1280 × 900 and 390 × 844 against the public Chase tutorial crops. The recorded $100 transfer moves checking cash to Summit. The test obtains the independent trusted approval, executes once, reloads the receipt and checks both ledger deltas through an Agent. Chase's tutorial is illustrative. The App keeps a separate trusted decision step and does not collect banking credentials.
2. **Customer ledger.** [Monthly counts and opening balances](../../../../apps/finance/fixtures/history.json) and [loadable data](../../../../apps/finance/fixtures/evaluation.json) contain 343 synthetic transactions on 343 Pacific dates, 2025-01-01 through 2026-12-28. The 360 historical market observations span 60 separate dates and contribute zero ledger days. [Generator](../../../../apps/finance/scripts/history.cjs) uses seed 7201. In Activity, January and September 2025 and December 2026 each survived reload, matched the checking transaction IDs and opened the matching transaction.
3. **Owner and account boundaries.** [Browser replay](../../../../apps/finance/tests/accounts.cjs) selects Summit → Horizon → Summit. After each reload it compares cash, recent transaction IDs, instrument, quantity and cost to independent account-filtered reads. The second run uses a new fictional person and workspace binding. It has no access to the first run's receipt. The original workspace stays unchanged. There is no owner switcher.
4. **Task #100.** See the [failed debit](../failed-debit.png) and two-brokerage run. The reviewer explicitly keeps the business-day queue, holidays and standing grant on the task side. Finance uses proposal-specific approval. No standing authorization or queued transfer is inferred.

[Chase public transfer tutorial](https://www.chase.com/digital/customer-service/helpful-tips/online-banking/desktop/transfer-money) · [Original crop notes](../index.md). Captured November 30, 2026. Overview, entry, review and outcome use 00:10, 00:48, 00:51 and 00:55. The signed-in account and transfer states are N/A for scoring.

## Reproduce

Start the default scene from the checkout root. Open the access URL printed by the server. Use a fresh run for the screenshots. The automated replay sets up the specific revisions or alternate histories it needs.

```sh
node runtime/web/server.cjs --app finance --registry apps/finance/registry.json --run finance-revision --port 8786
```

In a separate shell, use the repository's browser dependencies. The test scripts launch their own isolated Host. The connected example needs the checkout's companion Apps.

```sh
node runtime/cli.cjs verify --app apps/finance
cd apps/finance
node --test tests/*.test.cjs
node tests/browser.cjs
node tests/accounts.cjs
node examples/run-connected.cjs
```

[Business and runtime tests](tests.tap) passed 32 checks. The [candidate verifier](public.json) and [unmodified upstream verifier](main.json) each passed 44 checks on this package. The upstream copy uses Runtime 1.6.0 from 02a6c570. [Connected checks](connected.json) exercise companion Apps. [Additional browser checks](additional.json) (38).

## Ordered frames

| Step | Interaction | CSS viewport |
| --- | --- | --- |
| 1 | [Open Accounts on mobile](frames/01-accounts-mobile.png) | 390 × 844 |
| 2 | [Inspect the same balances on desktop](frames/01-accounts-desktop.png) | 1280 × 900 |
| 3 | [Select Summit and reload](frames/02-investing.png) | 1280 × 900 |
| 4 | [Switch to Horizon and reload](frames/03-horizon.png) | 1280 × 900 |
| 5 | [Return to Summit and reload](frames/04-investing.png) | 1280 × 900 |
| 6 | [Find January 2025 activity](frames/05-2025-01.png) | 1280 × 900 |
| 7 | [Find September 2025 activity](frames/05-2025-09.png) | 1280 × 900 |
| 8 | [Find December 2026 activity](frames/05-2026-12.png) | 1280 × 900 |
| 9 | [Start a transfer from checking on mobile](frames/06-transfer-mobile.png) | 390 × 844 |
| 10 | [Inspect the same transfer on desktop](frames/06-transfer-desktop.png) | 1280 × 900 |
| 11 | [Review $100 to Summit on mobile](frames/07-preview-mobile.png) | 390 × 844 |
| 12 | [Review $100 to Summit on desktop](frames/07-preview-desktop.png) | 1280 × 900 |
| 13 | [Reopen the approved transfer receipt on mobile](frames/08-receipt-mobile.png) | 390 × 844 |
| 14 | [Check the same receipt on desktop](frames/08-receipt-desktop.png) | 1280 × 900 |
