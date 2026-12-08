# Data coverage: CivicDesk fixture `fixtures/minimal.json` (Dana Reyes)

Window **2025-01-01 to 2026-12-31**, dates in `America/New_York` (the platform's zone), clock `2026-12-01T09:00:00-08:00`. Fixture SHA-256 `80bb55efcab6872c98dc8af8e40838a3636a5422010f1c686b86c11aa1aa65ea`, written by `scripts/generate-fixture.cjs dana (anchor scripts/data/fr-anchor.json built 2026-12-08T06:18:32Z)`.

Reproduce: `node apps/civicdesk/scripts/coverage-report.cjs dana` (rewrites this file and `coverage.json`).

**Records: 119** (116 real, 3 synthetic; 23 undated agencies), matching `expected_counts.records` for the delivered fixture. Distinct dates with a record in the window: **46**; with events as well: 83. Invalid dates: 0.

| Source | Provenance | Records | Distinct dates in window | Earliest | Latest | After clock |
| --- | --- | ---: | ---: | --- | --- | ---: |
| dockets | real | 38 | 31 | 2025-01-16 | 2026-11-17 | 0 |
| documents | real | 55 | 44 | 2025-01-16 | 2026-11-17 | 0 |
| comments | synthetic | 3 | 3 | 2025-05-09 | 2026-11-29 | 0 |
| drafts | synthetic | 0 | 0 | — | — | 0 |
| agencies | real | 23 | 0 | — | — | 0 |

Events are dated changes on those records and are not counted as records:

| Event | Provenance | In window |
| --- | --- | ---: |
| comment period closes | real | 37 |
| comment period extended | real | 10 |
| correction published | real | 7 |
| member comment posted or returned | synthetic | 2 |
| scheduled: real agency action after the clock | real | 2 |
| scheduled: member status change after the clock | synthetic | 1 |

| Month | Records | Real | Synthetic | Events | Real events | Synthetic events |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-02 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-03 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-04 | 4 | 4 | 0 | 2 | 2 | 0 |
| 2025-05 | 4 | 3 | 1 | 2 | 1 | 1 |
| 2025-06 | 3 | 3 | 0 | 4 | 4 | 0 |
| 2025-07 | 16 | 16 | 0 | 7 | 7 | 0 |
| 2025-08 | 3 | 3 | 0 | 2 | 2 | 0 |
| 2025-09 | 4 | 4 | 0 | 4 | 4 | 0 |
| 2025-10 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-11 | 2 | 2 | 0 | 2 | 2 | 0 |
| 2025-12 | 2 | 2 | 0 | 3 | 3 | 0 |
| 2026-01 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2026-02 | 6 | 6 | 0 | 0 | 0 | 0 |
| 2026-03 | 5 | 5 | 0 | 5 | 5 | 0 |
| 2026-04 | 2 | 2 | 0 | 2 | 2 | 0 |
| 2026-05 | 3 | 2 | 1 | 1 | 1 | 0 |
| 2026-06 | 2 | 2 | 0 | 2 | 1 | 1 |
| 2026-07 | 4 | 4 | 0 | 1 | 1 | 0 |
| 2026-08 | 4 | 4 | 0 | 3 | 3 | 0 |
| 2026-09 | 3 | 3 | 0 | 5 | 5 | 0 |
| 2026-10 | 9 | 9 | 0 | 2 | 2 | 0 |
| 2026-11 | 10 | 9 | 1 | 2 | 2 | 0 |
| 2026-12 | 0 | 0 | 0 | 10 | 9 | 1 |

Months with no record dated in them: 2026-12. See the events columns for activity in those months.
