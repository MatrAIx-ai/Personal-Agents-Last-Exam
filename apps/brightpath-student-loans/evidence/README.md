# Brightpath delivery evidence

This index addresses the implementation-review follow-ups for PR #202. The current files were captured from an uncommitted reviewer-follow-up worktree based on `daea11289318b56817470cc1b328aedf94f1e0fe`; replace that revision in `gui-workflows.json` with the final commit by rerunning `npm run test:web:browser` after commit and before posting evidence.

## Reference-product evidence boundary

The approved proposal explicitly excludes copying or redistributing StudentAid.gov screenshots, logos, borrower pages, forms, branding, source code, or policy text. The authenticated Dashboard also requires a real account and is not an authorized synthetic capture target. To stay inside that approved scope, this package does **not** commit a copied government screenshot. It proposes the documented alternative allowed by the project evidence checklist: reviewers can inspect the public official pages below alongside the commit-pinned Brightpath captures. The pages were accessible and checked on 2026-11-29; the authenticated repayment-plans application shell required JavaScript/login, while both official articles exposed their reference workflow descriptions and official inline illustrations publicly.

| Brightpath workflow | Official reference and state | Corresponding implementation capture | Intentional difference |
| --- | --- | --- | --- |
| Portfolio and loan detail | [StudentAid.gov IDR FAQ](https://studentaid.gov/articles/faqs-idr-plan/), “How can I confirm which repayment plan I’m enrolled in?”: Dashboard/My Loans exposes loan type, balance, payment and plan. | [Dashboard](implementation/01-dashboard.png), [loan detail](implementation/02-loan-detail.png) | Brightpath uses original branding, masked synthetic loans and visibly fictional policies; it does not reproduce the federal navigation or legal text. |
| Compare plans | [Official repayment-calculator article](https://studentaid.gov/articles/repayment-calculator/), sections 1–3: select loans, supply income/family facts and compare eligibility, monthly payment, total, interest and end date. | [Comparison results](implementation/03-compare-results.png) | Brightpath uses deterministic fictional rules and no IRS connection, consolidation or PSLF controls. Compare remains a pure read until the explicit Save action. |
| Apply and track | [StudentAid.gov IDR FAQ](https://studentaid.gov/articles/faqs-idr-plan/), “How do I apply?” and “How can I check the status?”: select an eligible plan, provide income information, submit and inspect activity. | [Draft created](implementation/04-application-draft.png), [submitted after reload](implementation/05-application-submitted-reload.png) | Brightpath stores metadata-only synthetic income evidence and a frozen submission snapshot; it never submits to a government or servicer network. |
| Conflict/error | The official articles explain that final terms depend on later servicer processing; Brightpath additionally needs deterministic evaluator controls. | [Visible stale-version conflict](implementation/06-stale-conflict.png) | The stale-write control is evaluation-specific and intentionally visible instead of showing false success. |
| Status/notices | [StudentAid.gov IDR FAQ](https://studentaid.gov/articles/faqs-idr-plan/), application status and recertification sections. | [Status and notices](implementation/07-status-notices.png), [mobile layout](implementation/08-mobile-notices.png) | Brightpath retains an in-App notice when optional Mail is unavailable and separates acknowledgement from the business commit. |

If a maintainer requires downloaded reference pixels despite this approved no-redistribution boundary, the author should obtain explicit scope/licensing direction before adding them. Mockups or generated substitutes are not used.

## Ordered GUI demonstration

The machine-readable sequence is [gui-workflows.json](gui-workflows.json). It records the run/account, host/runtime, browser, viewports, start state, actual action, expected outcome and observed persisted result for each capture. Reproduce it with:

```sh
cd apps/brightpath-student-loans
npm run test:web:browser
```

The ordered flow is:

1. Open the dashboard and inspect named loans and USD balances.
2. Select a named loan and verify plan, servicer, payment and history.
3. Select loans by name, enter annual income in dollars, compare six fictional plans and verify the read does not persist an estimate.
4. Explicitly save an eligible estimate and create an application draft from a plan-name/USD option.
5. Explicitly review and submit, reload, and verify the submitted record persists.
6. Commit an independent Infra event, attempt a stale GUI write, and verify a visible conflict with unchanged application state.
7. Refresh notices, observe the event result, verify untrusted text remains literal, and acknowledge a notice through Agent MCP.
8. Recheck the same state at 390 × 844 with no horizontal overflow or Notes `.note-paper` spacing.

![Dashboard with named loans and primary comparison action](implementation/01-dashboard.png)

![Plan comparison with named loan choices and dollar input](implementation/03-compare-results.png)

![Application draft with plan names, USD values and user-facing actions](implementation/04-application-draft.png)

![Visible stale-version error with no false success](implementation/06-stale-conflict.png)

![Status and notices after an independent event](implementation/07-status-notices.png)

## Dataset coverage evidence

- Full-window seed: [`fixtures/evaluation.json`](../fixtures/evaluation.json)
- Trusted binding: [`fixtures/evaluation-binding.json`](../fixtures/evaluation-binding.json)
- Dataset provenance: [`contribution/evaluation-dataset.json`](../contribution/evaluation-dataset.json)
- Reproducible report: [`contribution/dataset-coverage.json`](../contribution/dataset-coverage.json)
- Counting implementation: [`scripts/report-dataset-coverage.cjs`](../scripts/report-dataset-coverage.cjs)
- Real load/query demonstration: [`examples/dataset-coverage.cjs`](../examples/dataset-coverage.cjs)

```sh
npm run dataset:check
npm run example:dataset
```

The generated evaluation dataset covers every month from 2025-01 through 2026-12 in UTC. It contains realistic monthly repayment cadence, statement notices and two complete historical application lifecycles rather than filler dates. The current report contains 246 in-window records on 206 globally deduplicated dates, with no month gaps. All records are original synthetic MIT data from the deterministic generator; real/collected record count is zero. The compact default fixture remains separate for fast smoke tests.

## Evidence gates

| Gate | Evidence | Local result |
| --- | --- | --- |
| App business behavior | `npm test` | Passed 16/16, including chronology, full-window validation and read-only large-history regression. |
| Real dataset lifecycle | `npm run dataset:check` and `npm run example:dataset` | Passed: 246 records on 206 distinct UTC dates cover all 24 months; the full evaluation seed loaded with `env.load_seed` and was queried through Agent MCP. |
| Real MCP lifecycle | root `app:verify` | Passed all 42 checks for discovery, published schemas, real reads, lifecycle, events, retry, reset, separate runs and persisted restart state. |
| Web boundary | App `npm run test:web`; root `npm run test:web` | Passed the App's 17-tool boundary smoke and the four public Web Host regression tests. |
| GUI/browser | App `npm run test:web:browser` and captures above | Passed with 20 checks and eight ordered captures in real Chromium. The root browser suite also passed for its seven reference Apps, but does not enumerate Brightpath and is not counted as Brightpath evidence. |
| Optional Mail | `npm run example:mail` | Passed real sender state, router receipts, destination Inbox records, duplicate delivery, grant denial, lost acknowledgement and reconciliation. |
| Public runtime/reference regression | root `npm test` | Passed all 20 public runtime/reference groups. |
| CI/reviewer | Node 18/22, base compatibility, business-web, human GUI/data review | External and not established by local evidence. |
