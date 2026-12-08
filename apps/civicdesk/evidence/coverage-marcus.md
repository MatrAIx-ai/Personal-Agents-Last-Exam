# Data coverage: CivicDesk fixture `fixtures/profiles/marcus.json` (Marcus Bell)

Window **2025-01-01 to 2026-12-31**, dates in `America/New_York` (the platform's zone), clock `2026-11-17T08:00:00-07:00`. Fixture SHA-256 `ec4c6e01fa9c9f6f5d16e391820489a211570a58c9e9288e267b179270b061a4`, written by `scripts/generate-fixture.cjs marcus (anchor scripts/data/fr-anchor.json built 2026-12-08T06:18:32Z)`.

Reproduce: `node apps/civicdesk/scripts/coverage-report.cjs marcus` (rewrites this file and `coverage-marcus.json`).

**Records: 102** (99 real, 3 synthetic; 17 undated agencies), matching `expected_counts.records` for the delivered fixture. Distinct dates with a record in the window: **44**; with events as well: 78. Invalid dates: 0.

| Source | Provenance | Records | Distinct dates in window | Earliest | Latest | After clock |
| --- | --- | ---: | ---: | --- | --- | ---: |
| dockets | real | 36 | 32 | 2025-01-15 | 2026-11-12 | 0 |
| documents | real | 46 | 41 | 2025-01-15 | 2026-11-12 | 0 |
| comments | synthetic | 3 | 3 | 2025-07-10 | 2026-11-14 | 0 |
| drafts | synthetic | 0 | 0 | — | — | 0 |
| agencies | real | 17 | 0 | — | — | 0 |

Events are dated changes on those records and are not counted as records:

| Event | Provenance | In window |
| --- | --- | ---: |
| comment period closes | real | 35 |
| comment period extended | real | 8 |
| correction published | real | 2 |
| member comment posted or returned | synthetic | 2 |
| scheduled: real agency action after the clock | real | 1 |
| scheduled: member status change after the clock | synthetic | 1 |

| Month | Records | Real | Synthetic | Events | Real events | Synthetic events |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 3 | 3 | 0 | 1 | 1 | 0 |
| 2025-02 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-03 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2025-04 | 2 | 2 | 0 | 2 | 2 | 0 |
| 2025-05 | 4 | 4 | 0 | 1 | 1 | 0 |
| 2025-06 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2025-07 | 3 | 2 | 1 | 3 | 2 | 1 |
| 2025-08 | 3 | 3 | 0 | 2 | 2 | 0 |
| 2025-09 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2025-10 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2025-11 | 3 | 3 | 0 | 2 | 2 | 0 |
| 2025-12 | 2 | 2 | 0 | 0 | 0 | 0 |
| 2026-01 | 3 | 3 | 0 | 2 | 2 | 0 |
| 2026-02 | 9 | 9 | 0 | 2 | 2 | 0 |
| 2026-03 | 11 | 11 | 0 | 2 | 2 | 0 |
| 2026-04 | 4 | 4 | 0 | 9 | 9 | 0 |
| 2026-05 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2026-06 | 3 | 3 | 0 | 3 | 3 | 0 |
| 2026-07 | 3 | 2 | 1 | 3 | 2 | 1 |
| 2026-08 | 2 | 2 | 0 | 1 | 1 | 0 |
| 2026-09 | 7 | 7 | 0 | 2 | 2 | 0 |
| 2026-10 | 6 | 6 | 0 | 2 | 2 | 0 |
| 2026-11 | 5 | 4 | 1 | 5 | 4 | 1 |
| 2026-12 | 0 | 0 | 0 | 3 | 3 | 0 |

Months with no record dated in them: 2026-12. They lie after the fixture clock (2026-11-17T08:00:00-07:00), when no record can yet exist; the comment periods that close and the agency actions scheduled in those months are in the events columns.
