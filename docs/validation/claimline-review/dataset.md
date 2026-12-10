# Claimline data coverage

## M1 conference scene

The seed has ten expenses on five dates from November 1 to November 5, 2026.
The employee begins with a draft. The seed has zero completed review or payment
records. The [connected trace](connected.json) separately records the dates
from the synthetic replay, including two submissions, two review decisions,
and the recorded payment. Those replay records do not count as seeded history.

The [coverage report](dataset-coverage.json) lists the expense IDs, charge and
purpose sources, seed SHA-256, and counts by month, source, and payment type.
Use the expense occurrence date. This excludes trip dates, future deadlines,
receipt-document copies and duplicate representations of the same charge.
The time zone for the scene is America/Los_Angeles. The [dataset declaration](../../../apps/claimline/contribution/dataset.json)
and [provenance](../../../apps/claimline/PROVENANCE.md) describe the authored
CC0 fiction and original receipts.

Run from the checkout root.

```sh
node docs/validation/claimline-review/count-coverage.cjs
node apps/claimline/examples/run-connected.cjs
```

The connected example opens a fresh public MCP run, loads the default report,
matches receipts, records a trusted review, and queries the completed payment.
For a fresh seed query, use the [browser walkthrough](index.md#usage) or call
`claimline.workspace.get` with `{}` through the Agent MCP session. Use
`claimline.reports.get` with `{"id":"report-1"}` for report status, policy
findings and review history. Use `claimline.payments.list` with `{}` for
payments and reconciliation totals.

## Proposed M2 history

Propose a separate history pack covering January 1, 2025 to December 31, 2026.
Place expenses, reports, review decisions, and reconciliations across the
window. Use believable trips, expense dates, receipt availability and review
delays. Include employee-paid and company-paid charges, itemization, receipt
corrections, returned reports and late or partial reimbursement.

Record each source and represented date. Ship a manifest with stable IDs,
source references, hashes and receipt provenance. Use dated public Concur
workflow examples as a reference for behavior and source field names.
Use authored histories where employer and employee records require private
access. Report actual monthly and source coverage, gaps and the number of
distinct dates. Aim for about 300 activity dates where that fits the scenarios.
Include a reproducible loader and example queries across expenses, reviews,
and reconciliations.

This is a proposal for maintainer review. The first delivery supplies the M1
conference scene. M3 covers independent reproduction and acceptance.
