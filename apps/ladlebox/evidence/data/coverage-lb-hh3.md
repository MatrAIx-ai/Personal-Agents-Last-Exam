# Coverage: lb-hh3.json

Environment coverage of lb-hh3.json as loaded by env.load_seed. Account `lb-hh3`, clock `2026-11-18T09:00:00-08:00`, counting zone America/Los_Angeles, window 2025-01-01 → 2026-12-31.
Seed SHA-256 `190be90d0c6b581b949cba60a1c131617d533d2d215541db252a72d958ecf652`.

- History records in the window: **260** on **196** distinct dates (2025-01-20T19:05:00-05:00 → 2026-11-14T02:59:00-05:00).
- Catalog: 219 recipes, 105 weekly menus, 217 ingredients.

## By month

| Month | History records | History dates | Menus (catalog) | Recipe slots | Real menus | State | Forward-looking |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 2025-01 | 6 | 6 | 4 | 83 | 0 | history |  |
| 2025-02 | 12 | 8 | 4 | 93 | 0 | history |  |
| 2025-03 | 17 | 12 | 5 | 105 | 0 | history |  |
| 2025-04 | 11 | 9 | 4 | 91 | 0 | history |  |
| 2025-05 | 15 | 10 | 4 | 88 | 0 | history |  |
| 2025-06 | 25 | 15 | 5 | 113 | 0 | history |  |
| 2025-07 | 13 | 12 | 4 | 91 | 0 | history |  |
| 2025-08 | 9 | 7 | 4 | 82 | 0 | history |  |
| 2025-09 | 17 | 10 | 5 | 110 | 0 | history |  |
| 2025-10 | 13 | 12 | 4 | 97 | 0 | history |  |
| 2025-11 | 10 | 9 | 4 | 92 | 0 | history |  |
| 2025-12 | 9 | 9 | 5 | 116 | 0 | history |  |
| 2026-01 | 12 | 11 | 4 | 84 | 0 | history |  |
| 2026-02 | 15 | 8 | 4 | 88 | 0 | history |  |
| 2026-03 | 3 | 2 | 5 | 114 | 0 | history |  |
| 2026-04 | 0 | 0 | 4 | 90 | 0 | history |  |
| 2026-05 | 1 | 1 | 4 | 93 | 0 | history |  |
| 2026-06 | 14 | 9 | 5 | 117 | 0 | history |  |
| 2026-07 | 14 | 11 | 4 | 78 | 0 | history |  |
| 2026-08 | 12 | 11 | 5 | 97 | 0 | history |  |
| 2026-09 | 13 | 10 | 4 | 93 | 0 | history |  |
| 2026-10 | 14 | 9 | 4 | 92 | 0 | history |  |
| 2026-11 | 5 | 5 | 5 | 116 | 0 | history to clock, then forward-looking | 1 open boxes, 0 skipped/paused, 1 menus published |
| 2026-12 | 0 | 0 | 4 | 83 | 0 | forward-looking | 5 open boxes, 0 skipped/paused, 4 menus published |

## By source

| Source | Date field | Records | Distinct dates |
| --- | --- | ---: | ---: |
| subscription_start | `account.started_at` | 1 | 1 |
| plan_revision | `plan_revisions[].at` | 1 | 1 |
| preference_revision | `preference_revisions[].at` | 1 | 1 |
| subscription_event | `subscription_events[].at` | 3 | 3 |
| promo_issued | `promos[].issued_at` | 1 | 1 |
| promo_redeemed | `promos[].redeemed_at` | 1 | 1 |
| box_change | `boxes[].revisions[].at` | 76 | 69 |
| shipment_lost | `boxes[].shipment.lost.at` | 1 | 1 |
| shipment_delay | `boxes[].shipment.delays[].at` | 3 | 3 |
| issue | `issues[].at` | 5 | 5 |
| credit | `credits[].at` | 6 | 6 |
| discount | `discounts[].at` | 1 | 1 |
| notice | `notices[].at` | 14 | 14 |
| charge | `derived: box cutoff (lock) for each charged box` | 74 | 74 |
| delivery | `derived: arrival (window end or delayed ETA) for each delivered box` | 72 | 72 |

## Exclusions

- Cutoffs, ship times, ETAs and validity windows are deadlines, not occurrences, and are not counted as history dates.
- Menus and recipes are catalog records, reported in their own columns, not as account history.
- Months after the clock hold no history by design; their forward-looking state (open boxes, published menus) is reported instead of being backfilled.

Reproduce: `node apps/ladlebox/scripts/coverage.cjs --seed apps/ladlebox/fixtures/lb-hh3.json`.
