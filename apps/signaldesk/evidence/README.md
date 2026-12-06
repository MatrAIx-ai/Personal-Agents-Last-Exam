# SignalDesk review evidence

The captures use implementation `e5827c65855dc95f47812f77da722f82c5c5821b`, the shared Web Host from `a53babc328865678d04ca6d971ae7e4e0a3273ca` (runtime 1.6.0, Core API 1.2.0), and Chrome 158.0.8127.37. The contributor's Playwright scripts captured the pages on December 6, 2026 UTC in isolated browser contexts. The implementation runs use the synthetic owner of `carrier-household`, run ID `acceptance`. Desktop is 1366 × 900 and mobile is 390 × 844, device scale factor 1. Workflow captures show the full document at each width.

## Reference comparison

| Workflow | Public source · desktop and phone | SignalDesk · desktop and phone | Layout · desktop / phone |
| --- | --- | --- | --- |
| Household roles | [Google Fi group plan guide](references/roles.jpg) · [Phone](references/roles-mobile.jpg) | [Desktop](workflows/account-smoke.jpg) · [Phone](workflows/account-smoke-mobile.jpg) | N/A · subscriber access |
| Usage by line | [Google Fi usage guide](references/usage.jpg) · [Phone](references/usage-mobile.jpg) | [Desktop](workflows/account-detail.jpg) · [Phone](workflows/account-detail-mobile.jpg) | N/A · subscriber access |
| Compare plans | [Google Fi plans](references/plans.jpg) · [Phone](references/plans-mobile.jpg) | [Desktop](workflows/catalog.jpg) · [Phone](workflows/catalog-mobile.jpg) | 0.66 / 0.84 |
| Manage a plan | [Google Fi change-plan guide](references/changes.jpg) · [Phone](references/changes-mobile.jpg) | [Desktop](workflows/plan-02-review.jpg) · [Phone](workflows/plan-02-review-mobile.jpg) | N/A · subscriber access |
| International coverage | [T-Mobile international plans](references/roaming.jpg) · [Phone](references/roaming-mobile.jpg) | [Desktop](workflows/pass-01-empty.jpg) · [Phone](workflows/pass-01-empty-mobile.jpg) | 0.68 / 0.66 |
| Buy an add-on | [T-Mobile data pass guide](references/passes.jpg) · [Phone](references/passes-mobile.jpg) | [Desktop](workflows/pass-06-review.jpg) · [Phone](workflows/pass-06-review-mobile.jpg) | N/A · subscriber access |
| Statement | [Google Fi billing guide](references/statement.jpg) · [Phone](references/statement-mobile.jpg) | [Desktop](workflows/statement.jpg) · [Phone](workflows/statement-mobile.jpg) | N/A · subscriber access |

QYechang's automated capture scripts used signed-out, isolated sessions on December 6, 2026 UTC. Optional cookies were rejected when prompted. No private data appeared and no masking was needed. The [source manifest](references/sources.json) identifies each URL, page title and viewport. [Layout report and measurement scope](layout/README.md) · [Four scores](layout/layout-compare.txt)

### Four subscriber-only gaps

The public support captures document each workflow. The private product states below remain unscored. An authorized contributor with the corresponding service could supply redacted screenshots, the URL or app screen, date, viewport, capture author and masking details.

- A Google Fi group owner can capture group and line usage, including a new cycle with no activity. A member can capture their own line.
- A Google Fi owner with permission to change plans can capture the selection, review, refusal and scheduled-change confirmation.
- A Google Fi billing account holder can capture current and earlier itemized statements, account notices and receipts.
- An authorized T-Mobile subscriber with an eligible line can capture the private add-on selector, empty and refused states, review, and an existing order confirmation. The public international options page covers the pre-order comparison only.

### Direct visits and reloads

These are authenticated direct visits after loading the year-end snapshot. The test reloads each URL, checks the page heading and illustrations, and traverses back and forward between a chosen usage month and a different statement month.

| Route | Desktop | Phone |
| --- | --- | --- |
| `/` | [Desktop](workflows/direct-account.jpg) | [Phone](workflows/direct-account-mobile.jpg) |
| `/catalog` | [Desktop](workflows/direct-catalog.jpg) | [Phone](workflows/direct-catalog-mobile.jpg) |
| `/plan` | [Desktop](workflows/direct-plan.jpg) | [Phone](workflows/direct-plan-mobile.jpg) |
| `/passes` | [Desktop](workflows/direct-passes.jpg) | [Phone](workflows/direct-passes-mobile.jpg) |
| `/statement` | [Desktop](workflows/direct-statement.jpg) | [Phone](workflows/direct-statement-mobile.jpg) |

## Ordered browser evidence

Each sequence below was executed separately at both widths. The plan order starts from Family. The pass order uses Sam's line, a January 3 start, and the World pass covering Japan. The January statement follows a clock advance and an Infra traffic posting.

### Account and usage

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. Start of January with a fresh allowance | [View](workflows/account-smoke.jpg) | [View](workflows/account-smoke-mobile.jpg) |
| 2. Year-end household allowance, trend and per-line balances | [View](workflows/account-year-end.jpg) | [View](workflows/account-year-end-mobile.jpg) |
| 3. Expanded December usage ledger | [View](workflows/account-detail.jpg) | [View](workflows/account-detail-mobile.jpg) |

### Plan comparison

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. Three plans and the side-by-side allowance comparison | [View](workflows/catalog.jpg) | [View](workflows/catalog-mobile.jpg) |

### Schedule a plan change

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. Select Global | [View](workflows/plan-01-select.jpg) | [View](workflows/plan-01-select-mobile.jpg) |
| 2. Review price and next-cycle effective date | [View](workflows/plan-02-review.jpg) | [View](workflows/plan-02-review-mobile.jpg) |
| 3. Confirm the change and read the acknowledgement | [View](workflows/plan-03-confirmed.jpg) | [View](workflows/plan-03-confirmed-mobile.jpg) |
| 4. Reload and verify the pending plan | [View](workflows/plan-04-reloaded.jpg) | [View](workflows/plan-04-reloaded-mobile.jpg) |

### Schedule a roaming pass

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. No current or upcoming passes | [View](workflows/pass-01-empty.jpg) | [View](workflows/pass-01-empty-mobile.jpg) |
| 1a. Check Japan and choose World, then switch to Regional to test refusal | [View](workflows/pass-coverage-lookup.jpg) | [View](workflows/pass-coverage-lookup-mobile.jpg) |
| 2. Missing start time | [View](workflows/pass-02-missing.jpg) | [View](workflows/pass-02-missing-mobile.jpg) |
| 3. Select Sam, Japan and a start time | [View](workflows/pass-03-select.jpg) | [View](workflows/pass-03-select-mobile.jpg) |
| 4. Regional pass refuses Japan | [View](workflows/pass-04-coverage.jpg) | [View](workflows/pass-04-coverage-mobile.jpg) |
| 5. Past start time refused | [View](workflows/pass-05-past.jpg) | [View](workflows/pass-05-past-mobile.jpg) |
| 6. Review World pass, coverage, UTC dates and activation price | [View](workflows/pass-06-review.jpg) | [View](workflows/pass-06-review-mobile.jpg) |
| 7. Scheduled pass and acknowledgement | [View](workflows/pass-07-confirmed.jpg) | [View](workflows/pass-07-confirmed-mobile.jpg) |
| 8. Overlapping second order refused | [View](workflows/pass-08-overlap.jpg) | [View](workflows/pass-08-overlap-mobile.jpg) |
| 9. Infra advances time and the pass becomes active | [View](workflows/pass-09-active.jpg) | [View](workflows/pass-09-active-mobile.jpg) |

### Statement and notices

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. January charge, activation notice and service receipts | [View](workflows/statement.jpg) | [View](workflows/statement-mobile.jpg) |

## Reproduction

For an offline direct-route check, set `SIGNALDESK_BROWSER` to a Chrome executable and run `node apps/signaldesk/tests/offline-browser.cjs` with Node alone. For the full interaction suite, use the installed playwright-core dependency or install the lockfile dependencies with `npm ci`. Set `SIGNALDESK_BROWSER` to an installed Chrome executable or install Playwright Chromium. Set `SIGNALDESK_SHOTS` to a writable directory to export the sequence. Run the browser test again with `SIGNALDESK_MOBILE=1` for phone captures.

```sh
node apps/signaldesk/tests/browser.cjs
node --test apps/signaldesk/tests/business.test.cjs
node apps/signaldesk/fixtures/date-coverage.cjs
```

[Browser assertions](../tests/browser.cjs) compare the browser with MCP reads, check a projected charge before and after settlement, repeat reset and traffic replay, race two writes, restrict the member session and restore the December evaluation baseline. [Business tests](../tests/business.test.cjs) cover independent pending previews, stale terms, entitlements, ledger boundaries and seed reproduction. Integrations use only the public PALE Host and Core. [Delivered records by collection](../fixtures/inventory.json) · [UTC dates and monthly distribution](date-coverage.json)

All household, price and traffic records are synthetic. The evaluation snapshot covers 425 distinct UTC dates and 725 records in 24 months. The twelve passes reflect separately authored bookings, including two travelers on one July trip. Carrier captures are review references with rights held by their respective publishers. The production GUI uses its own identity, a fixed three-line household and three synthetic plan tiers.
