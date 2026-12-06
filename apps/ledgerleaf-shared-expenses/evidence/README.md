# Ledgerleaf delivery evidence index

This directory is review evidence, not a runtime media bundle. It contains official public reference captures and screenshots produced by the real Ledgerleaf Web Host against the Agent MCP backend. No production account, personal data, copied API contract or generated product mockup was used.

The Git commit containing this directory pins the executable browser test, machine-readable report and screenshots as one reviewable evidence set. The exact delivered commit can therefore be verified without embedding a self-referential commit hash inside the report.

## Reference basis and documented alternative

The authenticated Splitwise product screens require a real account. Creating or publishing a production-account capture is outside this synthetic environment's credential and privacy boundary. The documented alternative is five unmodified, HTTP 200 captures of Splitwise's official public product and Help Center pages, all captured on 2026-11-30 at 1440 × 900. Exact URLs, titles, capture timestamps and HTTP status are recorded in [`reference/sources.json`](reference/sources.json).

These references establish workflow parity, not pixel or brand copying. Ledgerleaf intentionally uses original branding, synthetic records, explicit version conflicts, immutable revisions/tombstones and external-payment evidence; it does not move money.

| Workflow comparison | Official public reference | Ledgerleaf implementation |
| --- | --- | --- |
| Groups, balances and member control | [Product overview](reference/splitwise-overview.png), [group member/balance control](reference/splitwise-group-balance-control.png) | [group create/member change](implementation/01-group-change.png), [visible stale conflict](implementation/03-group-conflict.png) |
| Expense entry, split and correction | [Official split/edit guidance](reference/splitwise-expense-correction.png) | [balance-change review](implementation/04-expense-review.png), [expense detail](implementation/05-expense-detail.png), [immutable correction history](implementation/06-expense-correction.png), [delete confirmation](implementation/07-delete-confirmation.png) |
| Settlement direction and reversal | [Official settlement reversal guidance](reference/splitwise-settlement-reversal.png) | [explicit payment confirmation](implementation/08-settlement-review.png), [retained reversed outcome](implementation/09-settlement-outcome.png) |
| End-to-end sequence and mobile use | [Official workflow overview](reference/splitwise-how-to.png) | [persisted activity after reload](implementation/10-reload-activity.png), [390 × 844 responsive view](implementation/11-mobile-expenses.png) |

## Ordered GUI demonstrations

The implementation captures use Chromium 141.0.7390.37, the public `runtime/web/server.cjs` Host, a 1280 × 900 desktop viewport unless stated otherwise, synthetic run `ledgerleaf-browser`, and account `ledgerleaf-maya`. The executable sequence is [`tests/browser.test.cjs`](../tests/browser.test.cjs); its machine-readable result is [`implementation/report.json`](implementation/report.json).

### Group change and rejection

1. Start from the generated group baseline.
2. Create `Browser household` and add Noah through the GUI: [01-group-change.png](implementation/01-group-change.png).
3. Remove the zero-balance member, observe the preserved former profile, then archive the group.
4. Stage an independent MCP update to `Cedar House`, submit a stale GUI edit, and observe the visible rejection with no overwrite: [03-group-conflict.png](implementation/03-group-conflict.png).

Observed backend results: group create/add/remove/archive each committed to the same MCP state; the stale submission returned `stale_version`; the independent update remained authoritative.

### Expense entry, correction and deletion

1. Select a new group with no expenses and observe the actionable empty state: [02-empty-expenses.png](implementation/02-empty-expenses.png).
2. Use the visible `Add expense` action, select people by name, and submit an equal split.
3. Inspect the balance deltas before commit: [04-expense-review.png](implementation/04-expense-review.png).
4. Commit and inspect payer, shares, notes and revision 1: [05-expense-detail.png](implementation/05-expense-detail.png).
5. Correct the description, confirm again, reload the detail and inspect before/after values in revisions 2 and 1: [06-expense-correction.png](implementation/06-expense-correction.png).
6. Request deletion and observe the explicit tombstone/history warning before confirmation: [07-delete-confirmation.png](implementation/07-delete-confirmation.png).

Observed backend results: preview did not commit the expense; confirmation created it; correction appended rather than replaced history; deletion produced a tombstone. A separate unsafe-text record confirmed that HTML-like notes render as text and never execute.

### Settlement, reversal and reload

1. Open `Settle up`; each suggestion states the debtor and creditor once.
2. Enter an external payment and review direction, amount, method and the no-money-moved notice: [08-settlement-review.png](implementation/08-settlement-review.png).
3. Commit, reverse the payment record, and inspect the retained `reversed` entry: [09-settlement-outcome.png](implementation/09-settlement-outcome.png).
4. Open Activity, reload the browser, and observe the persisted expense/settlement outcomes: [10-reload-activity.png](implementation/10-reload-activity.png).

Observed backend results: the record and reversal are separate immutable objects, reload reads the same state, and a direct browser call to `env.snapshot` remains denied.

## Dataset coverage and load/query evidence

The package's `fixtures/minimal.json` remains a compact smoke-test baseline. It does not claim full-window coverage. The delivered evaluation corpus is [`fixtures/evaluation.json`](../fixtures/evaluation.json), described by [`contribution/evaluation-dataset.json`](../contribution/evaluation-dataset.json) and reproducibly generated by [`scripts/generate-fixtures.cjs`](../scripts/generate-fixtures.cjs).

- Required window: 2025-01-01 through 2026-12-31, interpreted in `America/Los_Angeles`.
- Loaded records: 822, including directory profiles and one excluded ephemeral preview.
- Counted business-history records: 805, all synthetic and MIT licensed.
- Distribution: 376 globally deduplicated represented dates; earliest 2025-01-01; latest 2026-12-31; all 24 months contain records; no invalid or out-of-window record remains.
- Expense history: 360 expenses on 360 distinct dates, plus groups, settlements, reversals, activities and notices.
- Provenance: deterministic generator `ledgerleaf-evaluation-v1`; zero observed/collected user records and zero live dependencies.
- Hashes, authoritative date fields, exclusions, per-entity counts and monthly/source counts: [`contribution/dataset-coverage.json`](../contribution/dataset-coverage.json).

Reproduce the report and load/query the actual corpus through public runtime boundaries:

```sh
npm run generate
npm run dataset:coverage
npm run example:dataset
```

`example:dataset` loads the evaluation fixture through Infra `env.load_seed` with its declared bundle, then queries `eval-group-1` through Agent MCP. The checked result reads 72 expenses spanning both 2025 and 2026 and 78 activity rows. Infra-only loading is not exposed in the GUI.

## Delivery evidence matrix

| Workflow / requirement | Scope and pinned interfaces | Reference evidence | Implemented sequence | Business / MCP evidence | Dependency / date evidence | Current verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Group create/edit/member/archive | Required GUI + Agent MCP | Overview and group-control captures above | 01, 02, 03 | `npm test`; browser report; `app:verify` | N/A | Passed locally, including stale rejection |
| Expense create/edit/delete/detail/history | Required GUI + Agent MCP | Split/edit guidance | 04–07 | `npm test`; browser report; `app:verify` | Full-window corpus/report | Passed locally, including confirmation, tombstone and unsafe text |
| Balance and settlement/reversal | Required GUI + Agent MCP | Settlement reversal guidance | 08, 09 | `npm test`; browser report; `app:verify` | N/A | Passed locally; Ledgerleaf never moves money |
| Persistence and responsive GUI | Required Web Host | Public workflow overview | 10, 11 | Browser reload, MCP state and 390 px overflow checks | N/A | Passed locally |
| Optional Mail notice | Delivered optional Messaging → Mail 1.3.0 | N/A | Runnable integration, no required GUI send control | `npm run example:mail` | Real router receipt, Mail inbox record, duplicate/refusal/unknown acknowledgement | Passed locally; destination remains independently owned |
| Environment dataset coverage | Required evaluation data | N/A | Deterministic generation and real load/query | `npm run dataset:coverage`; `npm run example:dataset` | 805 counted records, 376 dates, 24/24 months, hashes in report | Passed locally; human realism/provenance review remains |

## Reproduction

```sh
cd apps/ledgerleaf-shared-expenses
npm test
npm run example
npm run example:dataset
npm run dataset:coverage
npm run test:web
npm run test:web:browser
npm run evidence:web
npm run evidence:reference  # networked recapture of official public pages only
npm run example:mail
```

The reference recapture is not a CI prerequisite because it depends on public internet content. The committed captures plus `reference/sources.json` are the stable review record. Screenshots complement, but do not replace, business tests, real MCP verification, browser interaction or Mail receiver evidence.
