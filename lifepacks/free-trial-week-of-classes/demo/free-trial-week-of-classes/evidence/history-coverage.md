# History coverage: free-trial-week-of-classes

Written by `authoring/build-workspace.cjs`. A date counts once when at least one record of any source falls on it in America/New_York and before the first session. Events delivered during the task and records dated after the first session (the classes of the task week, later school days) are not history and are excluded.

| Source | Records before the first session | Distinct dates | Earliest | Latest |
| :--- | ---: | ---: | :--- | :--- |
| Cadence reservations (booked_at) | 48 | 45 | 2025-01-11T20:17:00-05:00 | 2026-12-06T09:24:00-05:00 |
| Cadence classes she held (start) | 46 | 46 | 2025-01-15T17:40:00-05:00 | 2026-06-10T12:10:00-04:00 |
| Cadence receipts (at) | 19 | 19 | 2025-01-10T00:05:00-05:00 | 2026-12-06T09:00:00-05:00 |
| Mail (received_at) | 110 | 98 | 2025-01-06T07:45:00-05:00 | 2026-12-06T09:24:00-05:00 |
| Calendar (start) | 276 | 257 | 2025-01-15T17:40:00-05:00 | 2026-12-04T08:00:00-05:00 |
| Notes (created_at) | 8 | 7 | 2026-06-03T19:05:00-04:00 | 2026-11-21T16:30:00-05:00 |
| **All sources together** | | **314** | | |

Dates by month: 2025-01: 4, 2025-02: 5, 2025-03: 8, 2025-04: 4, 2025-05: 5, 2025-06: 5, 2025-07: 6, 2025-08: 3, 2025-09: 23, 2025-10: 24, 2025-11: 18, 2025-12: 19, 2026-01: 22, 2026-02: 17, 2026-03: 22, 2026-04: 22, 2026-05: 20, 2026-06: 15, 2026-07: 3, 2026-08: 3, 2026-09: 18, 2026-10: 22, 2026-11: 21, 2026-12: 5.

The Cadence records are Cadence's own task seed at commit `2ea8cbedb03145b511081d94cc73f7c015dc4ab7` (`apps/cadence/examples/task-data/seed.json`, SHA-256 `e97558f3908bed9d9de8c4dc5039089d176a7baccadef5a3c37b712bceaf9642`) with the four changes listed in `tests/rules.json` under `patches`. Mail and Calendar are derived from those records (one booking confirmation per reservation, one receipt email per receipt, one calendar entry per class she kept) plus invented school and personal records; Notes are the assistant's saved memory. To reproduce the count, run the builder again: it rewrites this file from the seeds.
