# Coverage: lb-hh1.json

Environment coverage of lb-hh1.json as loaded by env.load_seed. Account `lb-hh1`, clock `2026-11-18T09:00:00-08:00`, counting zone America/Los_Angeles, window 2025-01-01 → 2026-12-31.
Seed SHA-256 `ff4c248a2f7cdc6fc9e9746d8950cc973c9636d9f1af025df18ae414a595c3b6`.

- History records in the window: **284** on **208** distinct dates (2025-02-11T21:37:00-08:00 → 2026-11-18T04:00:00.000Z).
- Catalog: 219 recipes, 105 weekly menus, 217 ingredients.

## By month

| Month | History records | History dates | Menus (catalog) | Recipe slots | Real menus | State | Forward-looking |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 2025-01 | 0 | 0 | 4 | 83 | 0 | history |  |
| 2025-02 | 9 | 8 | 4 | 93 | 0 | history |  |
| 2025-03 | 17 | 12 | 5 | 105 | 0 | history |  |
| 2025-04 | 12 | 9 | 4 | 91 | 0 | history |  |
| 2025-05 | 20 | 14 | 4 | 88 | 0 | history |  |
| 2025-06 | 15 | 9 | 5 | 113 | 0 | history |  |
| 2025-07 | 4 | 2 | 4 | 91 | 0 | history |  |
| 2025-08 | 20 | 12 | 4 | 82 | 0 | history |  |
| 2025-09 | 12 | 9 | 5 | 110 | 0 | history |  |
| 2025-10 | 23 | 14 | 4 | 97 | 0 | history |  |
| 2025-11 | 11 | 10 | 4 | 92 | 0 | history |  |
| 2025-12 | 14 | 11 | 5 | 116 | 0 | history |  |
| 2026-01 | 15 | 10 | 4 | 84 | 0 | history |  |
| 2026-02 | 10 | 7 | 4 | 88 | 0 | history |  |
| 2026-03 | 13 | 10 | 5 | 114 | 0 | history |  |
| 2026-04 | 10 | 8 | 4 | 90 | 0 | history |  |
| 2026-05 | 12 | 10 | 4 | 93 | 0 | history |  |
| 2026-06 | 14 | 9 | 5 | 117 | 0 | history |  |
| 2026-07 | 14 | 11 | 4 | 78 | 0 | history |  |
| 2026-08 | 10 | 9 | 5 | 97 | 0 | history |  |
| 2026-09 | 14 | 11 | 4 | 93 | 0 | history |  |
| 2026-10 | 10 | 8 | 4 | 92 | 0 | history |  |
| 2026-11 | 5 | 5 | 5 | 116 | 0 | history to clock, then forward-looking | 1 open boxes, 0 skipped/paused, 1 menus published |
| 2026-12 | 0 | 0 | 4 | 83 | 0 | forward-looking | 5 open boxes, 0 skipped/paused, 4 menus published |

## By source

| Source | Date field | Records | Distinct dates |
| --- | --- | ---: | ---: |
| subscription_start | `account.started_at` | 1 | 1 |
| plan_revision | `plan_revisions[].at` | 2 | 2 |
| preference_revision | `preference_revisions[].at` | 4 | 4 |
| subscription_event | `subscription_events[].at` | 2 | 2 |
| box_change | `boxes[].revisions[].at` | 108 | 100 |
| shipment_delay | `boxes[].shipment.delays[].at` | 4 | 4 |
| shipment_lost | `boxes[].shipment.lost.at` | 2 | 2 |
| issue | `issues[].at` | 5 | 5 |
| credit | `credits[].at` | 5 | 5 |
| notice | `notices[].at` | 25 | 25 |
| charge | `derived: box cutoff (lock) for each charged box` | 64 | 64 |
| delivery | `derived: arrival (window end or delayed ETA) for each delivered box` | 62 | 62 |

## Exclusions

- Cutoffs, ship times, ETAs and validity windows are deadlines, not occurrences, and are not counted as history dates.
- Menus and recipes are catalog records, reported in their own columns, not as account history.
- Months after the clock hold no history by design; their forward-looking state (open boxes, published menus) is reported instead of being backfilled.

Reproduce: `node apps/ladlebox/scripts/coverage.cjs --seed apps/ladlebox/fixtures/lb-hh1.json`.
