# Coverage: lb-hh2.json

Environment coverage of lb-hh2.json as loaded by env.load_seed. Account `lb-hh2`, clock `2026-11-18T09:00:00-08:00`, counting zone America/Los_Angeles, window 2025-01-01 → 2026-12-31.
Seed SHA-256 `0844182174bd8e9ce592371d6f65ccfeabee5a3ce2f530ca1236344a6216a2aa`.

- History records in the window: **260** on **209** distinct dates (2025-01-08T20:41:00-07:00 → 2026-11-15T19:50:00-07:00).
- Catalog: 219 recipes, 105 weekly menus, 217 ingredients.

## By month

| Month | History records | History dates | Menus (catalog) | Recipe slots | Real menus | State | Forward-looking |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 2025-01 | 8 | 8 | 4 | 83 | 0 | history |  |
| 2025-02 | 13 | 9 | 4 | 93 | 0 | history |  |
| 2025-03 | 10 | 9 | 5 | 105 | 0 | history |  |
| 2025-04 | 13 | 9 | 4 | 91 | 0 | history |  |
| 2025-05 | 13 | 11 | 4 | 88 | 0 | history |  |
| 2025-06 | 12 | 10 | 5 | 113 | 0 | history |  |
| 2025-07 | 11 | 7 | 4 | 91 | 0 | history |  |
| 2025-08 | 10 | 7 | 4 | 82 | 0 | history |  |
| 2025-09 | 13 | 9 | 5 | 110 | 0 | history |  |
| 2025-10 | 13 | 13 | 4 | 97 | 0 | history |  |
| 2025-11 | 15 | 10 | 4 | 92 | 0 | history |  |
| 2025-12 | 10 | 7 | 5 | 116 | 0 | history |  |
| 2026-01 | 10 | 9 | 4 | 84 | 0 | history |  |
| 2026-02 | 10 | 9 | 4 | 88 | 0 | history |  |
| 2026-03 | 13 | 11 | 5 | 114 | 0 | history |  |
| 2026-04 | 10 | 9 | 4 | 90 | 0 | history |  |
| 2026-05 | 11 | 10 | 4 | 93 | 0 | history |  |
| 2026-06 | 11 | 9 | 5 | 117 | 0 | history |  |
| 2026-07 | 7 | 7 | 4 | 78 | 0 | history |  |
| 2026-08 | 15 | 10 | 5 | 97 | 0 | history |  |
| 2026-09 | 12 | 10 | 4 | 93 | 0 | history |  |
| 2026-10 | 11 | 9 | 4 | 92 | 0 | history |  |
| 2026-11 | 9 | 7 | 5 | 116 | 0 | history to clock, then forward-looking | 1 open boxes, 0 skipped/paused, 1 menus published |
| 2026-12 | 0 | 0 | 4 | 83 | 0 | forward-looking | 5 open boxes, 0 skipped/paused, 4 menus published |

## By source

| Source | Date field | Records | Distinct dates |
| --- | --- | ---: | ---: |
| subscription_start | `account.started_at` | 1 | 1 |
| plan_revision | `plan_revisions[].at` | 1 | 1 |
| preference_revision | `preference_revisions[].at` | 1 | 1 |
| promo_issued | `promos[].issued_at` | 2 | 2 |
| promo_redeemed | `promos[].redeemed_at` | 1 | 1 |
| box_change | `boxes[].revisions[].at` | 51 | 46 |
| shipment_delay | `boxes[].shipment.delays[].at` | 3 | 3 |
| substitution | `boxes[].substitutions[].at` | 2 | 2 |
| issue | `issues[].at` | 6 | 6 |
| credit | `credits[].at` | 6 | 6 |
| discount | `discounts[].at` | 1 | 1 |
| notice | `notices[].at` | 14 | 14 |
| charge | `derived: box cutoff (lock) for each charged box` | 86 | 86 |
| delivery | `derived: arrival (window end or delayed ETA) for each delivered box` | 85 | 85 |

## Exclusions

- Cutoffs, ship times, ETAs and validity windows are deadlines, not occurrences, and are not counted as history dates.
- Menus and recipes are catalog records, reported in their own columns, not as account history.
- Months after the clock hold no history by design; their forward-looking state (open boxes, published menus) is reported instead of being backfilled.

Reproduce: `node apps/ladlebox/scripts/coverage.cjs --seed apps/ladlebox/fixtures/lb-hh2.json`.
