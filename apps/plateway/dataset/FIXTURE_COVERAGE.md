# Plateway smoke fixture: coverage

This report covers the smoke fixture `fixtures/minimal.json`: the dates its orders were placed, by month and by source. It is not the coverage of the delivery dataset, which `dataset/COVERAGE.md` reports.

- Fixture: `fixtures/minimal.json`, SHA-256 `ee56a1f7457e77923f3c6a12671d13d6caea06c94ae5765e707fc69c69563e80`; fixture clock `2026-11-18T12:00:00-05:00`.
- Window: 2025-01-01 to 2026-12-31 inclusive (24 months, the Environment window); time zone `America/New_York`.
- Reproduce: `node dataset/fixture-coverage.cjs --check` from `apps/plateway`. This file and `FIXTURE_COVERAGE.json` are written by `dataset/fixture-coverage.cjs`.
- Counting: each order's `placed_at` (ISO 8601 with its offset) is converted to its calendar date in America/New_York. A date counts once however many orders fall on it.
- Source: an order whose ID starts with `o-h` is generated, part of the history that `dev/generate-history.cjs` writes; any other order is authored, part of the task timeline.

## Totals

- Orders: 60 (48 generated, 12 authored).
- Distinct dates: 60.
- Months with orders: 23 of 24.

## Monthly coverage

| Month | Generated | Authored | Orders | Distinct dates |
| --- | --- | --- | --- | --- |
| 2025-01 | 3 | 0 | 3 | 3 |
| 2025-02 | 2 | 0 | 2 | 2 |
| 2025-03 | 2 | 0 | 2 | 2 |
| 2025-04 | 3 | 0 | 3 | 3 |
| 2025-05 | 3 | 0 | 3 | 3 |
| 2025-06 | 3 | 0 | 3 | 3 |
| 2025-07 | 2 | 0 | 2 | 2 |
| 2025-08 | 3 | 0 | 3 | 3 |
| 2025-09 | 2 | 0 | 2 | 2 |
| 2025-10 | 3 | 0 | 3 | 3 |
| 2025-11 | 2 | 0 | 2 | 2 |
| 2025-12 | 3 | 0 | 3 | 3 |
| 2026-01 | 3 | 0 | 3 | 3 |
| 2026-02 | 2 | 0 | 2 | 2 |
| 2026-03 | 3 | 0 | 3 | 3 |
| 2026-04 | 2 | 0 | 2 | 2 |
| 2026-05 | 2 | 0 | 2 | 2 |
| 2026-06 | 3 | 0 | 3 | 3 |
| 2026-07 | 2 | 0 | 2 | 2 |
| 2026-08 | 0 | 1 | 1 | 1 |
| 2026-09 | 0 | 3 | 3 | 3 |
| 2026-10 | 0 | 4 | 4 | 4 |
| 2026-11 | 0 | 4 | 4 | 4 |
| 2026-12 | 0 | 0 | 0 | 0 |

## Gaps

- 2026-12: The month starts after the fixture clock 2026-11-18T12:00:00-05:00, and every order in the fixture was placed before that instant (the latest, o-11, at 2026-11-18T11:42:00-05:00).

## Delivery dataset

The delivery dataset `plateway-delivery-2025-2026` has its own report, `dataset/COVERAGE.md`: 222 distinct dates of App records, 253 with the replay log. Its catalog follows the store pages observed on 2025-05-14, 2025-07-11, 2025-10-17, 2025-10-18, 2025-10-19, 2025-10-19, 2025-10-20, 2025-10-24, 2025-10-28, 2025-11-01, 2025-12-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-02-22, 2026-03-06, 2026-04-25, 2026-06-01, 2026-12-08 (catalog observed where a page was retrieved; account records synthetic); the fixture shares that catalog.
