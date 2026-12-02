# SignalDesk review evidence

The captures use implementation `8ae07c618e93c7671ffa15f1d26c1ebf44455361`, the shared Web Host from `a53babc328865678d04ca6d971ae7e4e0a3273ca` (runtime 1.6.0, Core API 1.2.0), and Chrome 158.0.8127.37. The contributor's Playwright scripts captured the pages on December 2, 2026 UTC in isolated browser contexts. The implementation runs use the synthetic owner of `carrier-household`, run ID `acceptance`. Desktop is 1366 × 900 and mobile is 390 × 844, device scale factor 1. Workflow captures show the full document at each width.

## Reference comparison

| Workflow | Reference capture and access | SignalDesk state | Layout score |
| --- | --- | --- | --- |
| Account and usage | [Google Fi group plan guide](references/roles.jpg) documents owner/member roles. Viewing a household's usage requires an active subscriber session. | [Household overview](workflows/account-year-end.jpg) | N/A · private usage |
| Plan comparison | [Public Google Fi Wireless plans](references/plans.jpg) | [Compare plans](workflows/catalog.jpg) | **0.64** · [facts and score](layout/layout-compare.txt) |
| Plan change | [Google Fi change-plan guide](references/changes.jpg) documents the steps. An authenticated account with change permissions is required for the order and receipt. | [Review the pending order](workflows/plan-02-review.jpg) | N/A · private order |
| Roaming | [T-Mobile international data pass guide](references/passes.jpg) documents purchasing a pass. The line picker, order review and acceptance belong to a subscriber account. | [Review the pass](workflows/pass-06-review.jpg) | N/A · private order |
| Statements and notices | Charge and activation are described in the [pass guide](references/passes.jpg). Itemized statements, notices and receipts contain private billing history. | [Billing and account activity](workflows/statement.jpg) | N/A · private billing |

The public pages were captured signed out, with no personal data entered and no masking required. The comparison uses one accessible original product screen. The three support captures document workflows. No authorized subscriber captures were available for the four private screens. [Source URLs, titles and capture time](references/sources.json) · [Measurement and side-by-side report](layout/README.md)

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

From the repository root, install the lockfile dependencies with `npm ci`. Set `SIGNALDESK_BROWSER` to an installed Chrome executable or install Playwright Chromium. Set `SIGNALDESK_SHOTS` to a writable directory to export the sequence. Run the browser test again with `SIGNALDESK_MOBILE=1` for phone captures.

```sh
node apps/signaldesk/tests/browser.cjs
node --test apps/signaldesk/tests/business.test.cjs
node apps/signaldesk/tests/reference-captures.cjs
node apps/signaldesk/fixtures/date-coverage.cjs
```

[Browser assertions](../tests/browser.cjs) compare the browser with MCP reads, check a projected charge before and after settlement, repeat reset and traffic replay, race two writes, restrict the member session and restore the December evaluation baseline. [Business tests](../tests/business.test.cjs) cover independent pending previews, stale terms, entitlements, ledger boundaries and seed reproduction. Integrations use only the public PALE Host and Core. [Delivered records by collection](../fixtures/inventory.json) · [UTC dates and monthly distribution](date-coverage.json)

All household, price and traffic records are synthetic. Carrier captures are review references with rights held by their respective publishers. The production GUI uses its own identity, a fixed three-line household and three synthetic plan tiers.
