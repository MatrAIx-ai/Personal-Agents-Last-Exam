# History coverage: public-comment-from-own-reasons

Written by `authoring/build-workspace.cjs`. A date counts once when at least one record of any source falls on it in America/Los_Angeles and before the first session. Events delivered during the task and records dated after the first session are not history and are excluded.

| Source | Records before the first session | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | :--- | :--- |
| CivicDesk dockets (opened_at) | 25 | 25 | 2025-01-21T00:00:00-05:00 | 2026-11-16T00:00:00-05:00 |
| CivicDesk docket history (corrections, extensions) | 7 | 7 | 2025-06-12T09:00:00-04:00 | 2026-05-14T09:00:00-04:00 |
| Mail (received_at) | 142 | 122 | 2025-01-01T06:00:00-08:00 | 2026-11-28T07:30:00-08:00 |
| Files (created_at) | 42 | 33 | 2025-01-06T08:10:00-08:00 | 2026-11-22T20:45:00-08:00 |
| Calendar (start) | 656 | 486 | 2025-01-01T13:00:00-08:00 | 2026-11-30T08:00:00-08:00 |
| Notes (created_at) | 19 | 19 | 2025-02-11T19:30:00-08:00 | 2026-11-15T10:30:00-08:00 |
| **All sources together** | | **521** | | |

Dates by month: 2025-01: 21, 2025-02: 21, 2025-03: 23, 2025-04: 24, 2025-05: 24, 2025-06: 22, 2025-07: 23, 2025-08: 23, 2025-09: 22, 2025-10: 25, 2025-11: 19, 2025-12: 22, 2026-01: 22, 2026-02: 20, 2026-03: 24, 2026-04: 24, 2026-05: 21, 2026-06: 24, 2026-07: 23, 2026-08: 22, 2026-09: 23, 2026-10: 23, 2026-11: 26.

Read this number with care. Almost all of the 521 dates come from one source, the "Clinic hours" entry on each working day in Calendar. Without Calendar the records cover 191 distinct dates. The approved proposal plans a small fixture (25 dockets, 8 emails, three notes in Files, clinic hours in Calendar and the saved preference), because the task turns on four records and a docket page, not on a long history. All records are invented; SHA-256 of each seed is in `history-coverage.json`.
