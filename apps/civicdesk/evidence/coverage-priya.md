# Data coverage: CivicDesk fixture `fixtures/profiles/priya.json` (Priya Natarajan)

Window **2025-01-01 to 2026-12-31**, dates in `America/New_York` (the platform's zone), clock `2026-12-08T08:00:00-07:00`. Fixture SHA-256 `52672a4d390c91f06fb0de0e0a9f007e80b326c88ec667245396dad35809a287`, written by `scripts/generate-fixture.cjs priya (anchor scripts/data/fr-anchor.json built 2026-12-08T06:18:32Z)`.

Reproduce: `node apps/civicdesk/scripts/coverage-report.cjs priya` (rewrites this file and `coverage-priya.json`).

**Records: 105** (102 real, 3 synthetic; 14 undated agencies), matching `expected_counts.records` for the delivered fixture. Distinct dates with a record in the window: **50**; with events as well: 81. Invalid dates: 0.

| Source | Provenance | Records | Distinct dates in window | Earliest | Latest | After clock |
| --- | --- | ---: | ---: | --- | --- | ---: |
| dockets | real | 36 | 33 | 2025-01-31 | 2026-12-01 | 0 |
| documents | real | 52 | 47 | 2025-01-31 | 2026-12-01 | 0 |
| comments | synthetic | 3 | 3 | 2025-10-02 | 2026-12-04 | 0 |
| drafts | synthetic | 0 | 0 | — | — | 0 |
| agencies | real | 14 | 0 | — | — | 0 |

Events are dated changes on those records and are not counted as records:

| Event | Provenance | In window |
| --- | --- | ---: |
| comment period closes | real | 34 |
| comment period extended | real | 10 |
| correction published | real | 6 |
| member comment posted or returned | synthetic | 2 |
| scheduled: real agency action after the clock | real | 0 |
| scheduled: member status change after the clock | synthetic | 1 |

| Month | Records | Real | Synthetic | Events | Real events | Synthetic events |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-02 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-03 | 2 | 2 | 0 | 2 | 2 | 0 |
| 2025-04 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2025-05 | 4 | 4 | 0 | 1 | 1 | 0 |
| 2025-06 | 3 | 3 | 0 | 1 | 1 | 0 |
| 2025-07 | 5 | 5 | 0 | 3 | 3 | 0 |
| 2025-08 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2025-09 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2025-10 | 3 | 2 | 1 | 2 | 1 | 1 |
| 2025-11 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2025-12 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2026-01 | 5 | 5 | 0 | 1 | 1 | 0 |
| 2026-02 | 4 | 4 | 0 | 4 | 4 | 0 |
| 2026-03 | 2 | 2 | 0 | 2 | 2 | 0 |
| 2026-04 | 4 | 4 | 0 | 2 | 2 | 0 |
| 2026-05 | 7 | 6 | 1 | 5 | 4 | 1 |
| 2026-06 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2026-07 | 5 | 5 | 0 | 3 | 3 | 0 |
| 2026-08 | 6 | 6 | 0 | 4 | 4 | 0 |
| 2026-09 | 8 | 8 | 0 | 3 | 3 | 0 |
| 2026-10 | 7 | 7 | 0 | 2 | 2 | 0 |
| 2026-11 | 7 | 7 | 0 | 6 | 6 | 0 |
| 2026-12 | 3 | 2 | 1 | 6 | 5 | 1 |

Every month in the window holds at least one record.
