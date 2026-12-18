# SignalDesk review evidence

The December 17, 2026 captures show implementation [cd351cd](https://github.com/QYechang/Personal-Agents-Last-Exam/commit/cd351cd303b04f5c3bb493baf70913803ed29f77) in Chrome 158.0.8127.109 using the shared PALE Web Host and a synthetic owner. Full-page captures use 1366 × 900 and 390 × 844 at scale 1. The interaction suite also ran at 1280 pixels.

[Default seed audit](data/real-data-report.md) · [Year-end audit](data/year-end-report.md) · [Field-level provenance and collection notes](data.md) · [Monthly source counts](date-coverage.json) · [Google Fi layout report](layout/README.md)

## Reference comparison

| Workflow | Public source · desktop and phone | SignalDesk · desktop and phone | Layout and control differences |
| --- | --- | --- | --- |
| Household | [Fi group guide](references/roles.jpg) · [Phone](references/roles-mobile.jpg) | [Desktop](workflows/account-smoke.jpg) · [Phone](workflows/account-smoke-mobile.jpg) | N/A. Private account. Each member has a fictional assignment of an observed phone model, masked non-dialable line label and balances. Actions follow the list. |
| Usage by line | [Fi Android tutorial](references/usage.jpg) · [Phone](references/usage-mobile.jpg) | [Desktop](workflows/account-detail.jpg) · [Phone](workflows/account-detail-mobile.jpg) | N/A. The tutorial illustrates the private view. The local ledger also supports usage month selection. |
| Compare plans | [Fi plans](references/plans.jpg) · [Phone](references/plans-mobile.jpg) | [Desktop](workflows/catalog.jpg) · [Phone](workflows/catalog-mobile.jpg) | 0.52 desktop and 0.51 phone. The 1–6 selector reprices every card. Only three lines can order because household membership is fixed. Three selectors compare allowances. Phone cards stack. |
| Change plan | [Fi guide](references/changes.jpg) · [Phone](references/changes-mobile.jpg) | [Desktop](workflows/plan-02-review.jpg) · [Phone](workflows/plan-02-review-mobile.jpg) | N/A. Private checkout. A summary shows plan, effective date and monthly price before confirmation. |
| Travel passes | [T-Mobile pass guide](references/passes.jpg) · [Phone](references/passes-mobile.jpg) | [Desktop](workflows/pass-01-empty.jpg) · [Phone](workflows/pass-01-empty-mobile.jpg) | N/A. Fi sells no corresponding pass. The guide is only a workflow reference. Six supported destinations and fixed device eligibility let one selector return coverage immediately, without a typed search, device selector or submit button. |
| Billing | [Fi billing guide](references/statement.jpg) · [Phone](references/statement-mobile.jpg) | [Desktop](workflows/statement.jpg) · [Phone](workflows/statement-mobile.jpg) | N/A. Private statements. Months appear newest first with their amounts. Expand a month to inspect charges. Receipts show formatted confirmation numbers. |

The [source manifest](references/sources.json) records dates, viewports and URLs for signed-out captures. The December 6 plans, group, plan-change and pass guide captures remain unchanged. On December 8 the usage article's embedded `latest` link still returned an error. The replacement shows the working [versioned tutorial](https://fi.sds.modeaondemand.com/en-us/tutorial/app-googlefi-android-smartphone/v171/feature_data_usage-checking-an-account-member-s-data-usage/) linked by Fi's Android tutorial index, opened directly. Both billing captures scroll to the live tutorial before capture. The script checks that a full-size tutorial image has loaded. No reference screenshot was retouched. Browser reload refreshes the local view.

### Subscriber access gaps

The public tutorials cannot establish pixel fidelity for Fi account usage, plan checkout or bill history. A signed-in comparison would require authorised, redacted captures of those screens. The pass checkout has no Fi equivalent. An authorised T-Mobile order screen could inform its interaction only. No subscriber credentials or personal records were collected.

### Direct visits and reloads

These are authenticated direct visits after loading the year-end snapshot. The test reloads each URL, checks the page heading and photographs, and traverses back and forward between a chosen usage month and a different statement month.

| Route | Desktop | Phone |
| --- | --- | --- |
| `/` | [Desktop](workflows/direct-account.jpg) | [Phone](workflows/direct-account-mobile.jpg) |
| `/catalog` | [Desktop](workflows/direct-catalog.jpg) | [Phone](workflows/direct-catalog-mobile.jpg) |
| `/plan` | [Desktop](workflows/direct-plan.jpg) | [Phone](workflows/direct-plan-mobile.jpg) |
| `/passes` | [Desktop](workflows/direct-passes.jpg) | [Phone](workflows/direct-passes-mobile.jpg) |
| `/statement` | [Desktop](workflows/direct-statement.jpg) | [Phone](workflows/direct-statement-mobile.jpg) |

## Review of controls and remaining visual differences

| Surface | Implemented and checked | Remaining difference and scope |
| --- | --- | --- |
| Header and entry | Desktop exposes five service tabs. The mobile Menu links to each route and closes on navigation. The brand returns to the account. | The environment opens as a signed-in household member. The public Fi landing page offers acquisition and sign-in controls. |
| Plan cards | Cards use left-aligned plan names, a per-line average, total group price and expandable details. Changing the group size reprices the cards. The three-line order links open the selected plan. | The approved household can order three simulated subscriptions. Flexible remains a public tariff observation. Promotional badges, financing and benefits outside the environment are omitted. |
| Comparison | Compare all features moves focus to the comparison. Three columns have plan selectors. Details identify the shared allowances and simulated destination rules. | Fi also compares commercial benefits. SignalDesk groups the fields used in household decisions. |
| International and shops | The observation month selects the published destination list and available phone names and prices. The pass flow checks eligibility, dates and supported destinations. | A monthly archive replaces Fi’s destination marketing and device shopping flows. Orderable roaming uses the six proposal destinations. Device colours, financing and handset checkout fall outside the proposal. |
| Household and usage | The meter and cycle end appear with member rows above the chart. Tests cover month selection, itemized usage, role restrictions and links to plan and passes. | A household list replaces the tutorial’s horizontal member picker and fits the narrow viewport. |
| Plan, pass and billing | Tests exercise preview, discard, confirmation, plan cancellation, pass rescheduling and cancellation, rejected orders, past passes, earlier notices and receipts, and individual bills. Direct links, reload and browser history also run against the Web Host. | Exact subscriber layouts remain unverified. Both pass products and all household transactions are fictional. |

## Ordered browser evidence

Each sequence below was executed separately at both widths. The plan order starts from Unlimited Standard. The World pass uses Sam’s line, Japan and a November 20 UTC start. The November statement follows a clock advance and an Infra traffic posting.

### Account and usage

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. November 18 launch with current household usage | [View](workflows/account-smoke.jpg) | [View](workflows/account-smoke-mobile.jpg) |
| 2. Year-end household allowance, trend and per-line balances | [View](workflows/account-year-end.jpg) | [View](workflows/account-year-end-mobile.jpg) |
| 3. Expanded December usage ledger | [View](workflows/account-detail.jpg) | [View](workflows/account-detail-mobile.jpg) |

### Plan comparison

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. Three plans and the selectable allowance comparison | [View](workflows/catalog.jpg) | [View](workflows/catalog-mobile.jpg) |
| 2. November 2026 archive, expanded phone prices | [View](workflows/november-prices.jpg) | [View](workflows/november-prices-mobile.jpg) |

### Schedule a plan change

| Step | Desktop | Mobile |
| --- | --- | --- |
| 1. Select Unlimited Premium | [View](workflows/plan-01-select.jpg) | [View](workflows/plan-01-select-mobile.jpg) |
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
| 1. November charge, activation notice and service receipts | [View](workflows/statement.jpg) | [View](workflows/statement-mobile.jpg) |

## Reproduction

For an offline direct-route check, set `SIGNALDESK_BROWSER` to a Chrome executable and run `node apps/signaldesk/tests/offline-browser.cjs` with Node alone. For the full interaction suite, use the installed playwright-core dependency or install the lockfile dependencies with `npm ci`. Set `SIGNALDESK_BROWSER` to an installed Chrome executable or install Playwright Chromium. Set `SIGNALDESK_SHOTS` to a writable directory to export the sequence. Run the browser test again with `SIGNALDESK_MOBILE=1` for phone captures.

```sh
node apps/signaldesk/tests/browser.cjs
node --test apps/signaldesk/tests/business.test.cjs
node apps/signaldesk/fixtures/date-coverage.cjs
```

[Browser assertions](../tests/browser.cjs) compare the browser with MCP reads, check a projected charge before and after settlement, repeat reset and traffic replay, race two writes, restrict the member session and restore the December evaluation baseline. [Business tests](../tests/business.test.cjs) cover independent pending previews, stale terms, entitlements, ledger boundaries and seed reproduction. Integrations use only the public PALE Host and Core. [Delivered records by collection](../fixtures/inventory.json) · [UTC dates and monthly distribution](date-coverage.json)
