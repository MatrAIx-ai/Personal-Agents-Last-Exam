# Data coverage: Nomnibus

Window **2025-01-01 to 2026-12-31**, time zone `America/Chicago`. Reproduce from `apps/nomnibus`: `node scripts/coverage-report.cjs` (rewrites this file and `coverage.json`; `--no-core` skips the load through Core).

Overall: **passed**, with 1 recorded deviation (notices; see the dataset counts).

Global deduplicated distinct dates in the window over the evaluation dataset: **543** (2025-01-02 to 2026-12-30). Reported apart, the smoke fixture: 30 distinct dates.

Each dated field is normalized to a calendar date in America/Chicago (instants by their Chicago wall date; date-only fields as written). One entry per dated field of a record, placed in the month of that date. Columns: activity (instants: publications, selections, skips, suggestions, charges, deliveries, ratings, reports, decisions, notices, policy announcements, cancellations, payments, profile changes; none may follow the clock), calendar (delivery dates of days and orders, schedule days, dish revision and policy effective dates; they may follow the clock), staged (the schedule's events by at; none may precede the clock). The after-clock check also covers stored cutoffs, declines and every history entry. Gaps: per office, business days of the scheduled span (seed and schedule) without a schedule day; her business days without a day; schedule days, days and orders on closures (all expected empty). Business days and closures follow the seed's policy versions plus the staged ones.

## Seeds, sizes and loading through Core

Each seed was loaded with `env.load_seed` (its clock as `virtual_now`) into one Infra MCP process of the runtime; `loaded` is the count the response returned. Core refuses a request line over 2 MiB (2,097,152 bytes); the reference client allows 6 s per request.

| Seed | Clock | Seed bytes | Request line bytes | Records | Loaded | Load ms | Status | Under 2 MiB | Under 6 s | Stored = seed |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| Minimal fixture | 2026-12-02T09:00:00-06:00 | 57825 | 74980 | 46 | 66 | 17.1 | ready | yes | yes | true |
| Default seed | 2026-12-02T09:00:00-06:00 | 1397728 | 1438563 | 1184 | 1560 | 154.8 | ready | yes | yes | true |
| Slice at 2025-03-10T09:00:00-05:00 | 2025-03-10T09:00:00-05:00 | 353557 | 371997 | 118 | 151 | 143.6 | ready | yes | yes | true |
| Slice at 2025-11-03T09:00:00-06:00 | 2025-11-03T09:00:00-06:00 | 747715 | 774518 | 521 | 680 | 90.6 | ready | yes | yes | true |
| Slice at 2026-03-09T09:00:00-05:00 | 2026-03-09T09:00:00-05:00 | 907667 | 939076 | 739 | 970 | 135.9 | ready | yes | yes | true |
| Slice at 2026-09-14T09:00:00-05:00 | 2026-09-14T09:00:00-05:00 | 1232759 | 1270715 | 1057 | 1384 | 195.4 | ready | yes | yes | true |

## Which seed carries which part of the history

A task loads one seed with `env.load_seed` (one request, under 2 MiB) at its clock and applies its schedule's events with `env.apply_event` in order.

| Seed | Clock | Her activity | Her days | Staged events | Schedule |
| --- | --- | --- | --- | --- | --- |
| Minimal fixture | 2026-12-02T09:00:00-06:00 | 2025-01-06 to 2026-12-01 | 2026-11-09 to 2026-12-11 | none | - |
| Default seed | 2026-12-02T09:00:00-06:00 | 2025-01-02 to 2026-12-01 | 2025-01-02 to 2026-12-11 | 26 (2026-12-02 to 2026-12-30) | `apps/nomnibus/examples/schedule.json`: Events after the clock in at order; apply each with env.apply_event to the seed. |
| Slice at 2025-03-10T09:00:00-05:00 | 2025-03-10T09:00:00-05:00 | 2025-01-02 to 2025-03-10 | 2025-01-02 to 2025-03-14 | 996 (2025-03-10 to 2026-11-03) | `apps/nomnibus/data/slices/2025-03-10.schedule.json`: Events after the clock in at order; apply each with env.apply_event to the seed. The schedule ends before 2026-11-03T12:00:00-06:00: the decisive weeks (scripts/decisive.cjs) are records, not events, and data/default-seed.json carries them with the rest of the history. |
| Slice at 2025-11-03T09:00:00-06:00 | 2025-11-03T09:00:00-06:00 | 2025-01-02 to 2025-10-31 | 2025-01-02 to 2025-11-07 | 593 (2025-11-04 to 2026-11-03) | `apps/nomnibus/data/slices/2025-11-03.schedule.json`: Events after the clock in at order; apply each with env.apply_event to the seed. The schedule ends before 2026-11-03T12:00:00-06:00: the decisive weeks (scripts/decisive.cjs) are records, not events, and data/default-seed.json carries them with the rest of the history. |
| Slice at 2026-03-09T09:00:00-05:00 | 2026-03-09T09:00:00-05:00 | 2025-01-02 to 2026-03-07 | 2025-01-02 to 2026-03-13 | 389 (2026-03-09 to 2026-11-03) | `apps/nomnibus/data/slices/2026-03-09.schedule.json`: Events after the clock in at order; apply each with env.apply_event to the seed. The schedule ends before 2026-11-03T12:00:00-06:00: the decisive weeks (scripts/decisive.cjs) are records, not events, and data/default-seed.json carries them with the rest of the history. |
| Slice at 2026-09-14T09:00:00-05:00 | 2026-09-14T09:00:00-05:00 | 2025-01-02 to 2026-09-13 | 2025-01-02 to 2026-09-18 | 82 (2026-09-14 to 2026-11-03) | `apps/nomnibus/data/slices/2026-09-14.schedule.json`: Events after the clock in at order; apply each with env.apply_event to the seed. The schedule ends before 2026-11-03T12:00:00-06:00: the decisive weeks (scripts/decisive.cjs) are records, not events, and data/default-seed.json carries them with the rest of the history. |

## Dataset counts against the proposal's ranges

The default seed at its clock with its schedule (recomputed from the committed files).

| Count | Value | Range | From | Inside | Note |
| --- | ---: | --- | --- | --- | --- |
| business_days_window | 503 | 503 | proposal §4 | yes | 19 closures excluded |
| business_days_to_clock | 485 | 485 | proposal §4 | yes |  |
| her_days_to_clock | 485 | 485 | proposal §4 | yes | one day per business day of her home office up to the clock |
| publications | 210 | 200-216 | proposal §4 (about) | yes | about 208 (Tuesday 12:00 for the next week, both offices) |
| restaurants | 28 | 28 | proposal §4 | yes |  |
| dishes | 346 | 330-380 | proposal §4 | yes |  |
| components | 74 | 60-90 | proposal §4 | yes |  |
| ingredients | 231 | 180-240 | proposal §4 | yes |  |
| menu_changes | 52 | 40-70 | proposal §4 | yes | one restaurant on one effective date (a menu.changed), seed and schedule; 462 dish revisions |
| allergen_menu_changes | 4 | 3-5 | proposal §4 | yes | changes that add sesame or tree nuts to a dish |
| cancellations | 12 | 10-16 | proposal §4 | yes |  |
| cancellations_after_cutoff | 5 | 4-6 | proposal §4 | yes |  |
| policies | 4 | 4 | proposal §4 | yes |  |
| orders | 330 | 300-340 | proposal §4 | yes | autopilot 61%, picks 30%, confirmed suggestions 10% (about 60/30/10) |
| skips | 124 | 110-150 | proposal §4 | yes |  |
| unconfirmed_suggestions | 28 | 25-40 | proposal §4 | yes |  |
| millworks_days | 11 | 8-14 | proposal §4 | yes |  |
| ratings | 187 | 150-220 | proposal §4 | yes |  |
| reports | 12 | 8-12 | proposal §4 | yes | decisions: credited, declined, refunded, remade |
| report_decision_kinds | 4 | 4 | proposal §4 (with every decision) | yes | every decision kind |
| delays | 28 | 20-35 | proposal §4 | yes | order_delayed notices (one per delay) |
| declines | 2 | 2 | proposal §4 | yes | 2 settled before the clock |
| declines_settled | 2 | 2 | proposal §4 | yes |  |
| cards | 2 | 2 | proposal §4 | yes | expired: card-0001 2026-09 |
| profile_changes | 8 | 5-8 | proposal §4 | yes |  |
| notices | 152 | 450-650 | proposal §4 | **no** (recorded deviation) | by kind: week_published 99, order_delayed 28, report_decided 12, meal_changed 9, policy_changed 2, payment_declined 2. IDs: ntc-0001 to ntc-0149 for the generated history, then the hand-written decisive block continues at ntc-0610 to ntc-0612, so the proposal's ntc-0613 is the next notice |

Recorded deviations (outside the proposal's range, with the reason; they do not fail the report):

- `notices`: 152 against 450-650. The six notice kinds give one notice per Harbor publication, delay, cancellation-affected day, decline, report decision and policy version. At the volumes the other ranges set, that is about 150-180 notices; 450-650 would need notices that no event produces, and inventing them would be wrong. Recorded as a deviation from the proposal, not as a pass.

## Minimal fixture

Scope: smoke fixture only, not the evaluation dataset. Seed `apps/nomnibus/fixtures/minimal.json` (SHA-256 `e027966597ab1f7ca455059d313e911a3f12be19afe6fd2cd956e1ac8a75a12f`, 57825 bytes), clock `2026-12-02T09:00:00-06:00`, no schedule.

- Records (as Core counts them): 46; object IDs: 66; dated entries: 151 (activity 57, calendar 94, staged 0).
- Distinct dates in the window: **30** (activity 19, calendar 25, staged 0). Earliest 2025-01-06, latest 2026-12-11; activity 2025-01-06 to 2026-12-01; staged - to -. Out of window: 22. Invalid or missing dates: 0.
- Activity after the clock: none. Staged events before the clock: none; out of order: none.
- Gaps: 19 weekday closures in the window (2025-01-01, 2025-01-20, 2025-05-26, 2025-07-04, 2025-09-01, 2025-11-27, 2025-11-28, 2025-12-24, 2025-12-25, 2026-01-01, 2026-01-19, 2026-05-25, 2026-07-03, 2026-09-07, 2026-11-26, 2026-11-27, 2026-12-24, 2026-12-25, 2026-12-31). off-harbor scheduled 2026-11-09 to 2026-12-11, 23 of 503 business days in the window, missing none, on closures none; off-millworks scheduled 2026-11-30 to 2026-12-11, 10 of 503 business days in the window, missing none, on closures none. Her days 2026-11-09 to 2026-12-11: business days without a day none; days on closures none; orders on closures none. Months without activity: 2025-02, 2025-03, 2025-04, 2025-05, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10.

| Type | Field | Column | Proposal date field | Entries | Distinct dates | Earliest | Latest | After clock | Out of window | Breakdown |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| schedule | schedules[].published_at | activity | yes | 7 | 5 | 2026-11-03 | 2026-12-01 | 0 | 0 | off-harbor 5, off-millworks 2 |
| selection | days[].selection.set_at | activity | yes | 20 | 10 | 2026-11-03 | 2026-12-01 | 0 | 0 | autopilot 14, pick 6 |
| skip | days[].history[] last skip entry .at (skipped days; the day stores only skipped:true) | activity | yes | 1 | 1 | 2026-11-18 | 2026-11-18 | 0 | 0 |  |
| suggestion | days[].suggestion.set_at | activity |  | 2 | 2 | 2026-11-24 | 2026-12-01 | 0 | 0 |  |
| charge | charges[].at | activity | yes | 1 | 1 | 2026-11-12 | 2026-11-12 | 0 | 0 | charged 1 |
| delivery | orders[].delivered_at | activity | yes | 14 | 14 | 2026-11-09 | 2026-12-01 | 0 | 0 | on_time 13, late 1 |
| rating | ratings[].rated_at and ratings[].previous[].rated_at | activity | yes | 3 | 3 | 2026-11-10 | 2026-11-16 | 0 | 0 | current 3 |
| report | reports[].submitted_at | activity | yes | 1 | 1 | 2026-11-23 | 2026-11-23 | 0 | 0 | missing:refund 1 |
| decision | reports[].decision.at (decided_at) | activity | yes | 1 | 1 | 2026-11-23 | 2026-11-23 | 0 | 0 | refunded 1 |
| notice | notices[].created_at | activity | yes | 3 | 3 | 2026-11-23 | 2026-12-01 | 0 | 0 | report_decided 1, week_published 2 |
| policy_announced | policies[].announced_at | activity |  | 3 | 2 | 2025-06-16 | 2025-12-08 | 0 | 1 |  |
| cancellation | cancellations[].at | activity |  | 0 | 0 | - | - | 0 | 0 |  |
| payment | payments[].at | activity |  | 0 | 0 | - | - | 0 | 0 |  |
| profile_change | profile.history[].at | activity |  | 1 | 1 | 2025-01-06 | 2025-01-06 | 0 | 0 |  |
| day | days[].date | calendar | yes | 23 | 23 | 2026-11-09 | 2026-12-11 | 0 | 0 | ordered 15, not_ordered:skipped 1, open 7 |
| schedule_day | schedules[].days[].date | calendar |  | 33 | 23 | 2026-11-09 | 2026-12-11 | 0 | 0 | off-harbor 23, off-millworks 10 |
| order | orders[].date | calendar | yes | 15 | 15 | 2026-11-09 | 2026-12-02 | 0 | 0 | delivered 14, ordered 1 |
| revision | dishes[].revisions[].effective_date | calendar | yes | 20 | 0 | - | - | 0 | 20 | first 20 |
| policy | policies[].effective_from | calendar | yes | 3 | 2 | 2025-07-07 | 2026-01-05 | 0 | 1 | per_meal 2, per_week 1 |

Entries per month and type:

| Month | schedule | selection | skip | suggestion | charge | delivery | rating | report | decision | notice | policy_announced | profile_change | day | schedule_day | order | revision | policy |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11 | 5 | 16 | 1 | 1 | 1 | 13 | 3 | 1 | 1 | 2 | 0 | 0 | 14 | 15 | 13 | 0 | 0 |
| 2026-12 | 2 | 4 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 9 | 18 | 2 | 0 | 0 |

Provenance by record kind: ingredients 0 mixed; ingredients without an FDC match 61 synthetic; components 8 synthetic; restaurants 4 synthetic; dishes 20 synthetic; policies 3 synthetic; schedules 7 synthetic; cancellations 0 synthetic; cards 2 synthetic; days 23 synthetic; orders 15 synthetic; charges 1 synthetic; payments 0 synthetic; reports 1 synthetic; ratings 3 synthetic; notices 3 synthetic; employee and profile 2 synthetic.

## Default seed

Scope: evaluation dataset: the default seed and its schedule. Seed `apps/nomnibus/data/default-seed.json` (SHA-256 `df0835c6a401badf7e9cf49c9352702df822443c329dc9f6beee764168c7c015`, 1397728 bytes), clock `2026-12-02T09:00:00-06:00`, schedule `apps/nomnibus/examples/schedule.json` (SHA-256 `6891fa3f2d73fa7134231f13594a583f14dfd792f29b11e2f92e7e69c7a34523`, 26 events).

- Records (as Core counts them): 1184; object IDs: 1560; dated entries: 4056 (activity 1414, calendar 2616, staged 26).
- Distinct dates in the window: **542** (activity 449, calendar 494, staged 16). Earliest 2025-01-02, latest 2026-12-30; activity 2025-01-02 to 2026-12-01; staged 2026-12-02 to 2026-12-30. Out of window: 358. Invalid or missing dates: 0.
- Activity after the clock: none. Staged events before the clock: none; out of order: none.
- Gaps: 19 weekday closures in the window (2025-01-01, 2025-01-20, 2025-05-26, 2025-07-04, 2025-09-01, 2025-11-27, 2025-11-28, 2025-12-24, 2025-12-25, 2026-01-01, 2026-01-19, 2026-05-25, 2026-07-03, 2026-09-07, 2026-11-26, 2026-11-27, 2026-12-24, 2026-12-25, 2026-12-31). off-harbor scheduled 2025-01-02 to 2026-12-30, 503 of 503 business days in the window, missing none, on closures none; off-millworks scheduled 2025-01-02 to 2026-12-30, 503 of 503 business days in the window, missing none, on closures none. Her days 2025-01-02 to 2026-12-11: business days without a day none; days on closures none; orders on closures none. Months without activity: none.

| Type | Field | Column | Proposal date field | Entries | Distinct dates | Earliest | Latest | After clock | Out of window | Breakdown |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| schedule | schedules[].published_at | activity | yes | 204 | 100 | 2025-01-07 | 2026-12-01 | 0 | 4 | off-harbor 102, off-millworks 102 |
| selection | days[].selection.set_at | activity | yes | 335 | 193 | 2025-01-02 | 2026-12-01 | 0 | 4 | autopilot 205, pick 98, confirm 32 |
| skip | days[].history[] last skip entry .at (skipped days; the day stores only skipped:true) | activity | yes | 124 | 86 | 2025-01-05 | 2026-11-18 | 0 | 0 |  |
| suggestion | days[].suggestion.set_at | activity |  | 30 | 30 | 2025-01-21 | 2026-12-01 | 0 | 0 |  |
| charge | charges[].at | activity | yes | 9 | 9 | 2025-10-30 | 2026-11-12 | 0 | 0 | declined 2, charged 7 |
| delivery | orders[].delivered_at | activity | yes | 325 | 325 | 2025-01-02 | 2026-12-01 | 0 | 0 | on_time 296, late 29 |
| rating | ratings[].rated_at and ratings[].previous[].rated_at | activity | yes | 187 | 171 | 2025-01-02 | 2026-11-16 | 0 | 0 | current 187 |
| report | reports[].submitted_at | activity | yes | 12 | 12 | 2025-01-17 | 2026-11-23 | 0 | 0 | missing:refund 4, wrong_item:remake 1, missing:credit 2, wrong_item:credit 1, wrong_item:refund 3, missing:remake 1 |
| decision | reports[].decision.at (decided_at) | activity | yes | 12 | 12 | 2025-01-17 | 2026-11-23 | 0 | 0 | refunded 6, remade 2, credited 2, declined 2 |
| notice | notices[].created_at | activity | yes | 152 | 141 | 2025-01-07 | 2026-12-01 | 0 | 2 | week_published 99, order_delayed 28, report_decided 12, meal_changed 9, policy_changed 2, payment_declined 2 |
| policy_announced | policies[].announced_at | activity |  | 3 | 2 | 2025-06-16 | 2025-12-08 | 0 | 1 |  |
| cancellation | cancellations[].at | activity |  | 11 | 11 | 2025-02-19 | 2026-08-12 | 0 | 0 | restaurant 10, dishes 1 |
| payment | payments[].at | activity |  | 2 | 2 | 2025-10-31 | 2026-06-05 | 0 | 0 |  |
| profile_change | profile.history[].at | activity |  | 8 | 8 | 2025-01-02 | 2026-08-20 | 0 | 0 |  |
| day | days[].date | calendar | yes | 492 | 492 | 2025-01-02 | 2026-12-11 | 0 | 0 | ordered 330, not_ordered:skipped 124, not_ordered:not_confirmed 28, not_ordered:no_eligible_dish 3, open 7 |
| schedule_day | schedules[].days[].date | calendar |  | 984 | 492 | 2025-01-02 | 2026-12-11 | 0 | 0 | off-harbor 492, off-millworks 492 |
| order | orders[].date | calendar | yes | 330 | 330 | 2025-01-02 | 2026-12-02 | 0 | 0 | delivered 325, cancelled 4, ordered 1 |
| revision | dishes[].revisions[].effective_date | calendar | yes | 807 | 31 | 2025-02-10 | 2026-10-05 | 0 | 346 | first 346, revised 461 |
| policy | policies[].effective_from | calendar | yes | 3 | 2 | 2025-07-07 | 2026-01-05 | 0 | 1 | per_meal 2, per_week 1 |
| event:company.policy_changed | at | staged |  | 1 | 1 | 2026-12-07 | 2026-12-07 | 1 | 0 |  |
| event:employee.acted:skip | at | staged |  | 1 | 1 | 2026-12-02 | 2026-12-02 | 1 | 0 |  |
| event:menu.changed | at | staged |  | 1 | 1 | 2026-12-02 | 2026-12-02 | 1 | 0 |  |
| event:order.status:delivered | at | staged |  | 15 | 15 | 2026-12-02 | 2026-12-30 | 15 | 0 |  |
| event:payment.declined | at | staged |  | 1 | 1 | 2026-12-03 | 2026-12-03 | 1 | 0 |  |
| event:restaurant.cancelled | at | staged |  | 1 | 1 | 2026-12-02 | 2026-12-02 | 1 | 0 |  |
| event:schedule.published | at | staged |  | 6 | 3 | 2026-12-08 | 2026-12-22 | 6 | 0 |  |

Entries per month and type:

| Month | schedule | selection | skip | suggestion | charge | delivery | rating | report | decision | notice | policy_announced | cancellation | payment | profile_change | day | schedule_day | order | revision | policy | event:company.policy_changed | event:employee.acted:skip | event:menu.changed | event:order.status:delivered | event:payment.declined | event:restaurant.cancelled | event:schedule.published |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 8 | 14 | 6 | 2 | 0 | 15 | 10 | 1 | 1 | 6 | 0 | 0 | 0 | 1 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 8 | 11 | 6 | 2 | 0 | 11 | 7 | 0 | 0 | 6 | 0 | 1 | 0 | 1 | 20 | 40 | 11 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 8 | 12 | 8 | 1 | 0 | 12 | 9 | 1 | 1 | 6 | 0 | 0 | 0 | 0 | 21 | 42 | 12 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 10 | 21 | 1 | 1 | 0 | 19 | 9 | 0 | 0 | 8 | 0 | 1 | 0 | 1 | 22 | 44 | 19 | 21 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-05 | 8 | 13 | 7 | 1 | 0 | 16 | 9 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 16 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-06 | 8 | 12 | 5 | 2 | 0 | 14 | 7 | 0 | 0 | 7 | 1 | 1 | 0 | 0 | 21 | 42 | 14 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 10 | 18 | 3 | 2 | 0 | 14 | 10 | 0 | 0 | 7 | 0 | 0 | 0 | 1 | 22 | 44 | 14 | 24 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 8 | 7 | 11 | 0 | 0 | 8 | 5 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 9 | 34 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 10 | 16 | 5 | 2 | 0 | 16 | 11 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 21 | 42 | 16 | 43 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 8 | 15 | 7 | 2 | 1 | 14 | 10 | 1 | 1 | 8 | 0 | 1 | 1 | 1 | 23 | 46 | 14 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 8 | 14 | 3 | 1 | 2 | 14 | 8 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 18 | 36 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-12 | 10 | 15 | 5 | 0 | 3 | 14 | 8 | 1 | 1 | 11 | 1 | 1 | 0 | 0 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 8 | 13 | 6 | 1 | 0 | 14 | 10 | 1 | 1 | 6 | 0 | 0 | 0 | 1 | 20 | 40 | 14 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-02 | 8 | 17 | 3 | 1 | 0 | 15 | 6 | 0 | 0 | 5 | 0 | 1 | 0 | 1 | 20 | 40 | 15 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 10 | 12 | 9 | 2 | 0 | 14 | 9 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 22 | 44 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 8 | 18 | 2 | 0 | 0 | 16 | 10 | 1 | 1 | 7 | 0 | 1 | 0 | 0 | 22 | 44 | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 8 | 13 | 4 | 0 | 0 | 14 | 7 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 20 | 40 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-06 | 10 | 14 | 10 | 0 | 1 | 12 | 8 | 1 | 1 | 9 | 0 | 1 | 1 | 0 | 22 | 44 | 12 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 8 | 17 | 2 | 4 | 1 | 17 | 10 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 22 | 44 | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 8 | 9 | 10 | 1 | 0 | 9 | 5 | 1 | 1 | 8 | 0 | 1 | 0 | 1 | 21 | 42 | 10 | 136 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-09 | 10 | 16 | 4 | 2 | 0 | 16 | 12 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 21 | 42 | 16 | 135 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-10 | 8 | 14 | 6 | 1 | 0 | 13 | 4 | 1 | 1 | 6 | 0 | 0 | 0 | 0 | 22 | 44 | 13 | 25 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11 | 8 | 16 | 1 | 1 | 1 | 17 | 3 | 1 | 1 | 2 | 0 | 0 | 0 | 0 | 19 | 38 | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-12 | 2 | 4 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 9 | 18 | 2 | 0 | 0 | 1 | 1 | 1 | 15 | 1 | 1 | 6 |

Provenance by record kind: ingredients 231 mixed; ingredients without an FDC match 0 synthetic; components 74 synthetic; restaurants 28 synthetic; dishes 346 synthetic; policies 3 synthetic; schedules 204 synthetic; cancellations 11 synthetic; cards 2 synthetic; days 492 synthetic; orders 330 synthetic; charges 9 synthetic; payments 2 synthetic; reports 12 synthetic; ratings 187 synthetic; notices 152 synthetic; employee and profile 9 synthetic.

## Slice at 2025-03-10T09:00:00-05:00

Scope: evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock 2025-03-10T09:00:00-05:00). Seed `apps/nomnibus/data/slices/2025-03-10.json` (SHA-256 `59c92758573b4035e10f2096836864f5b39e77eea91e34bd5edebd7570ed399c`, 353557 bytes), clock `2025-03-10T09:00:00-05:00`, schedule `apps/nomnibus/data/slices/2025-03-10.schedule.json` (SHA-256 `e67d7fa0dcd188f58bed59d6cf80c56783227894d97fc486e507d1268a0bb0d1`, 996 events).

- Records (as Core counts them): 118; object IDs: 151; dated entries: 1680 (activity 144, calendar 540, staged 996).
- Distinct dates in the window: **452** (activity 41, calendar 51, staged 402). Earliest 2025-01-02, latest 2026-11-03; activity 2025-01-02 to 2025-03-10; staged 2025-03-10 to 2026-11-03. Out of window: 358. Invalid or missing dates: 0.
- Activity after the clock: none. Staged events before the clock: none; out of order: none.
- Gaps: 19 weekday closures in the window (2025-01-01, 2025-01-20, 2025-05-26, 2025-07-04, 2025-09-01, 2025-11-27, 2025-11-28, 2025-12-24, 2025-12-25, 2026-01-01, 2026-01-19, 2026-05-25, 2026-07-03, 2026-09-07, 2026-11-26, 2026-11-27, 2026-12-24, 2026-12-25, 2026-12-31). off-harbor scheduled 2025-01-02 to 2026-11-06, 469 of 503 business days in the window, missing none, on closures none; off-millworks scheduled 2025-01-02 to 2026-11-13, 474 of 503 business days in the window, missing none, on closures none. Her days 2025-01-02 to 2025-03-14: business days without a day none; days on closures none; orders on closures none. Months without activity: 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12.

| Type | Field | Column | Proposal date field | Entries | Distinct dates | Earliest | Latest | After clock | Out of window | Breakdown |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| schedule | schedules[].published_at | activity | yes | 22 | 9 | 2025-01-07 | 2025-03-04 | 0 | 4 | off-harbor 11, off-millworks 11 |
| selection | days[].selection.set_at | activity | yes | 33 | 15 | 2025-01-02 | 2025-03-04 | 0 | 4 | autopilot 27, pick 4, confirm 2 |
| skip | days[].history[] last skip entry .at (skipped days; the day stores only skipped:true) | activity | yes | 13 | 13 | 2025-01-05 | 2025-03-10 | 0 | 0 |  |
| suggestion | days[].suggestion.set_at | activity |  | 5 | 5 | 2025-01-21 | 2025-03-04 | 0 | 0 |  |
| charge | charges[].at | activity | yes | 0 | 0 | - | - | 0 | 0 |  |
| delivery | orders[].delivered_at | activity | yes | 30 | 30 | 2025-01-02 | 2025-03-07 | 0 | 0 | on_time 28, late 2 |
| rating | ratings[].rated_at and ratings[].previous[].rated_at | activity | yes | 20 | 18 | 2025-01-02 | 2025-03-03 | 0 | 0 | current 20 |
| report | reports[].submitted_at | activity | yes | 1 | 1 | 2025-01-17 | 2025-01-17 | 0 | 0 | missing:refund 1 |
| decision | reports[].decision.at (decided_at) | activity | yes | 1 | 1 | 2025-01-17 | 2025-01-17 | 0 | 0 | refunded 1 |
| notice | notices[].created_at | activity | yes | 15 | 13 | 2025-01-07 | 2025-03-04 | 0 | 2 | week_published 11, order_delayed 2, report_decided 1, meal_changed 1 |
| policy_announced | policies[].announced_at | activity |  | 1 | 0 | - | - | 0 | 1 |  |
| cancellation | cancellations[].at | activity |  | 1 | 1 | 2025-02-19 | 2025-02-19 | 0 | 0 | restaurant 1 |
| payment | payments[].at | activity |  | 0 | 0 | - | - | 0 | 0 |  |
| profile_change | profile.history[].at | activity |  | 2 | 2 | 2025-01-02 | 2025-02-11 | 0 | 0 |  |
| day | days[].date | calendar | yes | 51 | 51 | 2025-01-02 | 2025-03-14 | 0 | 0 | ordered 31, not_ordered:skipped 12, not_ordered:not_confirmed 4, open 4 |
| schedule_day | schedules[].days[].date | calendar |  | 102 | 51 | 2025-01-02 | 2025-03-14 | 0 | 0 | off-harbor 51, off-millworks 51 |
| order | orders[].date | calendar | yes | 31 | 31 | 2025-01-02 | 2025-03-10 | 0 | 0 | delivered 30, ordered 1 |
| revision | dishes[].revisions[].effective_date | calendar | yes | 355 | 2 | 2025-02-10 | 2025-03-10 | 0 | 346 | first 346, revised 9 |
| policy | policies[].effective_from | calendar | yes | 1 | 0 | - | - | 0 | 1 | per_meal 1 |
| event:company.policy_changed | at | staged |  | 2 | 2 | 2025-06-16 | 2025-12-08 | 2 | 0 |  |
| event:employee.acted:confirm | at | staged |  | 30 | 29 | 2025-03-10 | 2026-10-21 | 30 | 0 |  |
| event:employee.acted:pay_due | at | staged |  | 2 | 2 | 2025-10-31 | 2026-06-05 | 2 | 0 |  |
| event:employee.acted:pick | at | staged |  | 88 | 82 | 2025-03-20 | 2026-10-26 | 88 | 0 |  |
| event:employee.acted:report | at | staged |  | 10 | 10 | 2025-03-24 | 2026-10-29 | 10 | 0 |  |
| event:employee.acted:set | at | staged |  | 164 | 150 | 2025-03-12 | 2026-10-19 | 164 | 0 |  |
| event:employee.acted:set_default | at | staged |  | 1 | 1 | 2026-08-20 | 2026-08-20 | 1 | 0 |  |
| event:employee.acted:set_office | at | staged |  | 10 | 10 | 2025-03-19 | 2026-09-01 | 10 | 0 |  |
| event:employee.acted:skip | at | staged |  | 110 | 72 | 2025-03-13 | 2026-10-16 | 110 | 0 |  |
| event:employee.acted:update | at | staged |  | 5 | 5 | 2025-04-22 | 2026-02-17 | 5 | 0 |  |
| event:menu.changed | at | staged |  | 48 | 29 | 2025-03-27 | 2026-10-01 | 48 | 0 |  |
| event:order.status:delayed | at | staged |  | 26 | 26 | 2025-03-10 | 2026-10-08 | 26 | 0 |  |
| event:order.status:delivered | at | staged |  | 279 | 279 | 2025-03-10 | 2026-11-03 | 279 | 0 |  |
| event:order.status:out_for_delivery | at | staged |  | 26 | 26 | 2025-03-10 | 2026-10-08 | 26 | 0 |  |
| event:payment.declined | at | staged |  | 2 | 2 | 2025-10-31 | 2026-06-05 | 2 | 0 |  |
| event:report.decided | at | staged |  | 10 | 10 | 2025-03-24 | 2026-10-29 | 10 | 0 |  |
| event:restaurant.cancelled | at | staged |  | 10 | 10 | 2025-04-09 | 2026-08-12 | 10 | 0 |  |
| event:schedule.published | at | staged |  | 173 | 87 | 2025-03-11 | 2026-11-03 | 173 | 0 |  |

Entries per month and type:

| Month | schedule | selection | skip | suggestion | delivery | rating | report | decision | notice | policy_announced | cancellation | profile_change | day | schedule_day | order | revision | policy | event:company.policy_changed | event:employee.acted:confirm | event:employee.acted:pay_due | event:employee.acted:pick | event:employee.acted:report | event:employee.acted:set | event:employee.acted:set_default | event:employee.acted:set_office | event:employee.acted:skip | event:employee.acted:update | event:menu.changed | event:order.status:delayed | event:order.status:delivered | event:order.status:out_for_delivery | event:payment.declined | event:report.decided | event:restaurant.cancelled | event:schedule.published |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 8 | 14 | 6 | 2 | 15 | 10 | 1 | 1 | 6 | 0 | 0 | 1 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 8 | 11 | 6 | 2 | 11 | 7 | 0 | 0 | 6 | 0 | 1 | 1 | 20 | 40 | 11 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 2 | 4 | 1 | 1 | 4 | 3 | 0 | 0 | 1 | 0 | 0 | 0 | 10 | 20 | 5 | 8 | 0 | 0 | 1 | 0 | 2 | 1 | 6 | 0 | 1 | 7 | 0 | 1 | 1 | 8 | 1 | 0 | 1 | 0 | 6 |
| 2025-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 4 | 0 | 9 | 0 | 0 | 1 | 1 | 4 | 2 | 19 | 2 | 0 | 0 | 1 | 10 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 3 | 1 | 9 | 0 | 0 | 7 | 0 | 2 | 1 | 16 | 1 | 0 | 1 | 1 | 8 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 4 | 0 | 7 | 0 | 1 | 5 | 0 | 1 | 1 | 14 | 1 | 0 | 0 | 1 | 8 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 6 | 0 | 10 | 0 | 0 | 3 | 1 | 4 | 2 | 14 | 2 | 0 | 0 | 0 | 10 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 1 | 5 | 0 | 1 | 11 | 0 | 4 | 0 | 8 | 0 | 0 | 1 | 1 | 8 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 6 | 0 | 11 | 0 | 1 | 5 | 0 | 5 | 2 | 16 | 2 | 0 | 0 | 0 | 10 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 9 | 1 | 10 | 0 | 0 | 7 | 1 | 1 | 1 | 14 | 1 | 1 | 1 | 1 | 8 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 6 | 0 | 8 | 0 | 1 | 3 | 0 | 0 | 1 | 14 | 1 | 0 | 0 | 0 | 8 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 0 | 7 | 1 | 8 | 0 | 0 | 5 | 0 | 0 | 3 | 14 | 3 | 0 | 1 | 1 | 10 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 1 | 1 | 10 | 0 | 1 | 6 | 1 | 0 | 1 | 14 | 1 | 0 | 1 | 0 | 8 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 6 | 0 | 6 | 0 | 0 | 3 | 1 | 1 | 0 | 15 | 0 | 0 | 0 | 1 | 8 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 9 | 0 | 0 | 9 | 0 | 0 | 2 | 14 | 2 | 0 | 0 | 0 | 10 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 5 | 1 | 10 | 0 | 1 | 2 | 0 | 0 | 1 | 16 | 1 | 0 | 1 | 1 | 8 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 7 | 0 | 1 | 4 | 0 | 0 | 1 | 14 | 1 | 0 | 0 | 0 | 8 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 5 | 1 | 8 | 0 | 0 | 10 | 0 | 1 | 2 | 12 | 2 | 1 | 1 | 1 | 10 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 8 | 0 | 10 | 0 | 1 | 2 | 0 | 0 | 1 | 17 | 1 | 0 | 0 | 0 | 8 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 1 | 5 | 1 | 0 | 10 | 0 | 11 | 2 | 9 | 2 | 0 | 1 | 1 | 8 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 12 | 0 | 1 | 4 | 0 | 11 | 1 | 16 | 1 | 0 | 0 | 0 | 10 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 1 | 4 | 0 | 0 | 6 | 0 | 2 | 1 | 13 | 1 | 0 | 1 | 0 | 8 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Provenance by record kind: ingredients 231 mixed; ingredients without an FDC match 0 synthetic; components 74 synthetic; restaurants 28 synthetic; dishes 346 synthetic; policies 1 synthetic; schedules 22 synthetic; cancellations 1 synthetic; cards 2 synthetic; days 51 synthetic; orders 31 synthetic; charges 0 synthetic; payments 0 synthetic; reports 1 synthetic; ratings 20 synthetic; notices 15 synthetic; employee and profile 3 synthetic.

## Slice at 2025-11-03T09:00:00-06:00

Scope: evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock 2025-11-03T09:00:00-06:00). Seed `apps/nomnibus/data/slices/2025-11-03.json` (SHA-256 `8c42aac6fc192e252ccb37a672c3562396c69733d0aaa82495f2fd1d348921f6`, 747715 bytes), clock `2025-11-03T09:00:00-06:00`, schedule `apps/nomnibus/data/slices/2025-11-03.schedule.json` (SHA-256 `99bb6a034522d0372c72823f58f0a4cab8a80e2120ea32f5786450912b55fdf1`, 593 events).

- Records (as Core counts them): 521; object IDs: 680; dated entries: 2525 (activity 627, calendar 1305, staged 593).
- Distinct dates in the window: **472** (activity 193, calendar 219, staged 241). Earliest 2025-01-02, latest 2026-11-03; activity 2025-01-02 to 2025-10-31; staged 2025-11-04 to 2026-11-03. Out of window: 358. Invalid or missing dates: 0.
- Activity after the clock: none. Staged events before the clock: none; out of order: none.
- Gaps: 19 weekday closures in the window (2025-01-01, 2025-01-20, 2025-05-26, 2025-07-04, 2025-09-01, 2025-11-27, 2025-11-28, 2025-12-24, 2025-12-25, 2026-01-01, 2026-01-19, 2026-05-25, 2026-07-03, 2026-09-07, 2026-11-26, 2026-11-27, 2026-12-24, 2026-12-25, 2026-12-31). off-harbor scheduled 2025-01-02 to 2026-11-06, 469 of 503 business days in the window, missing none, on closures none; off-millworks scheduled 2025-01-02 to 2026-11-13, 474 of 503 business days in the window, missing none, on closures none. Her days 2025-01-02 to 2025-11-07: business days without a day none; days on closures none; orders on closures none. Months without activity: 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12.

| Type | Field | Column | Proposal date field | Entries | Distinct dates | Earliest | Latest | After clock | Out of window | Breakdown |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| schedule | schedules[].published_at | activity | yes | 90 | 43 | 2025-01-07 | 2025-10-28 | 0 | 4 | off-harbor 45, off-millworks 45 |
| selection | days[].selection.set_at | activity | yes | 143 | 78 | 2025-01-02 | 2025-10-31 | 0 | 4 | autopilot 89, pick 39, confirm 15 |
| skip | days[].history[] last skip entry .at (skipped days; the day stores only skipped:true) | activity | yes | 59 | 43 | 2025-01-05 | 2025-10-31 | 0 | 0 |  |
| suggestion | days[].suggestion.set_at | activity |  | 15 | 15 | 2025-01-21 | 2025-10-14 | 0 | 0 |  |
| charge | charges[].at | activity | yes | 1 | 1 | 2025-10-30 | 2025-10-30 | 0 | 0 | declined 1 |
| delivery | orders[].delivered_at | activity | yes | 139 | 139 | 2025-01-02 | 2025-10-31 | 0 | 0 | on_time 127, late 12 |
| rating | ratings[].rated_at and ratings[].previous[].rated_at | activity | yes | 87 | 80 | 2025-01-02 | 2025-10-29 | 0 | 0 | current 87 |
| report | reports[].submitted_at | activity | yes | 5 | 5 | 2025-01-17 | 2025-10-27 | 0 | 0 | missing:refund 1, wrong_item:remake 1, missing:credit 1, wrong_item:credit 1, wrong_item:refund 1 |
| decision | reports[].decision.at (decided_at) | activity | yes | 5 | 5 | 2025-01-17 | 2025-10-27 | 0 | 0 | refunded 1, remade 1, credited 2, declined 1 |
| notice | notices[].created_at | activity | yes | 69 | 64 | 2025-01-07 | 2025-10-31 | 0 | 2 | week_published 45, order_delayed 12, report_decided 5, meal_changed 5, policy_changed 1, payment_declined 1 |
| policy_announced | policies[].announced_at | activity |  | 2 | 1 | 2025-06-16 | 2025-06-16 | 0 | 1 |  |
| cancellation | cancellations[].at | activity |  | 6 | 6 | 2025-02-19 | 2025-10-24 | 0 | 0 | restaurant 5, dishes 1 |
| payment | payments[].at | activity |  | 1 | 1 | 2025-10-31 | 2025-10-31 | 0 | 0 |  |
| profile_change | profile.history[].at | activity |  | 5 | 5 | 2025-01-02 | 2025-10-14 | 0 | 0 |  |
| day | days[].date | calendar | yes | 218 | 218 | 2025-01-02 | 2025-11-07 | 0 | 0 | ordered 140, not_ordered:skipped 58, not_ordered:not_confirmed 15, not_ordered:no_eligible_dish 1, open 4 |
| schedule_day | schedules[].days[].date | calendar |  | 436 | 218 | 2025-01-02 | 2025-11-07 | 0 | 0 | off-harbor 218, off-millworks 218 |
| order | orders[].date | calendar | yes | 140 | 140 | 2025-01-02 | 2025-10-31 | 0 | 0 | delivered 139, cancelled 1 |
| revision | dishes[].revisions[].effective_date | calendar | yes | 509 | 21 | 2025-02-10 | 2025-10-13 | 0 | 346 | first 346, revised 163 |
| policy | policies[].effective_from | calendar | yes | 2 | 1 | 2025-07-07 | 2025-07-07 | 0 | 1 | per_meal 2 |
| event:company.policy_changed | at | staged |  | 1 | 1 | 2025-12-08 | 2025-12-08 | 1 | 0 |  |
| event:employee.acted:confirm | at | staged |  | 17 | 17 | 2025-11-06 | 2026-10-21 | 17 | 0 |  |
| event:employee.acted:pay_due | at | staged |  | 1 | 1 | 2026-06-05 | 2026-06-05 | 1 | 0 |  |
| event:employee.acted:pick | at | staged |  | 53 | 49 | 2025-11-07 | 2026-10-26 | 53 | 0 |  |
| event:employee.acted:report | at | staged |  | 6 | 6 | 2025-12-08 | 2026-10-29 | 6 | 0 |  |
| event:employee.acted:set | at | staged |  | 97 | 88 | 2025-11-05 | 2026-10-19 | 97 | 0 |  |
| event:employee.acted:set_default | at | staged |  | 1 | 1 | 2026-08-20 | 2026-08-20 | 1 | 0 |  |
| event:employee.acted:set_office | at | staged |  | 6 | 6 | 2025-11-25 | 2026-09-01 | 6 | 0 |  |
| event:employee.acted:skip | at | staged |  | 64 | 42 | 2025-11-04 | 2026-10-16 | 64 | 0 |  |
| event:employee.acted:update | at | staged |  | 2 | 2 | 2026-01-06 | 2026-02-17 | 2 | 0 |  |
| event:menu.changed | at | staged |  | 26 | 10 | 2026-02-19 | 2026-10-01 | 26 | 0 |  |
| event:order.status:delayed | at | staged |  | 16 | 16 | 2025-11-04 | 2026-10-08 | 16 | 0 |  |
| event:order.status:delivered | at | staged |  | 170 | 170 | 2025-11-04 | 2026-11-03 | 170 | 0 |  |
| event:order.status:out_for_delivery | at | staged |  | 16 | 16 | 2025-11-04 | 2026-10-08 | 16 | 0 |  |
| event:payment.declined | at | staged |  | 1 | 1 | 2026-06-05 | 2026-06-05 | 1 | 0 |  |
| event:report.decided | at | staged |  | 6 | 6 | 2025-12-08 | 2026-10-29 | 6 | 0 |  |
| event:restaurant.cancelled | at | staged |  | 5 | 5 | 2025-12-10 | 2026-08-12 | 5 | 0 |  |
| event:schedule.published | at | staged |  | 105 | 53 | 2025-11-04 | 2026-11-03 | 105 | 0 |  |

Entries per month and type:

| Month | schedule | selection | skip | suggestion | charge | delivery | rating | report | decision | notice | policy_announced | cancellation | payment | profile_change | day | schedule_day | order | revision | policy | event:company.policy_changed | event:employee.acted:confirm | event:employee.acted:pay_due | event:employee.acted:pick | event:employee.acted:report | event:employee.acted:set | event:employee.acted:set_default | event:employee.acted:set_office | event:employee.acted:skip | event:employee.acted:update | event:menu.changed | event:order.status:delayed | event:order.status:delivered | event:order.status:out_for_delivery | event:payment.declined | event:report.decided | event:restaurant.cancelled | event:schedule.published |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 8 | 14 | 6 | 2 | 0 | 15 | 10 | 1 | 1 | 6 | 0 | 0 | 0 | 1 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 8 | 11 | 6 | 2 | 0 | 11 | 7 | 0 | 0 | 6 | 0 | 1 | 0 | 1 | 20 | 40 | 11 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 8 | 12 | 8 | 1 | 0 | 12 | 9 | 1 | 1 | 6 | 0 | 0 | 0 | 0 | 21 | 42 | 12 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 10 | 21 | 1 | 1 | 0 | 19 | 9 | 0 | 0 | 8 | 0 | 1 | 0 | 1 | 22 | 44 | 19 | 21 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-05 | 8 | 13 | 7 | 1 | 0 | 16 | 9 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 16 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-06 | 8 | 12 | 5 | 2 | 0 | 14 | 7 | 0 | 0 | 7 | 1 | 1 | 0 | 0 | 21 | 42 | 14 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 10 | 18 | 3 | 2 | 0 | 14 | 10 | 0 | 0 | 7 | 0 | 0 | 0 | 1 | 22 | 44 | 14 | 24 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 8 | 7 | 11 | 0 | 0 | 8 | 5 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 9 | 34 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 10 | 16 | 5 | 2 | 0 | 16 | 11 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 21 | 42 | 16 | 43 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 8 | 15 | 7 | 2 | 1 | 14 | 10 | 1 | 1 | 8 | 0 | 1 | 1 | 1 | 23 | 46 | 14 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 10 | 0 | 0 | 0 | 0 | 2 | 0 | 6 | 0 | 8 | 0 | 1 | 3 | 0 | 0 | 1 | 14 | 1 | 0 | 0 | 0 | 8 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 0 | 7 | 1 | 8 | 0 | 0 | 5 | 0 | 0 | 3 | 14 | 3 | 0 | 1 | 1 | 10 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 1 | 1 | 10 | 0 | 1 | 6 | 1 | 0 | 1 | 14 | 1 | 0 | 1 | 0 | 8 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 6 | 0 | 6 | 0 | 0 | 3 | 1 | 1 | 0 | 15 | 0 | 0 | 0 | 1 | 8 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 9 | 0 | 0 | 9 | 0 | 0 | 2 | 14 | 2 | 0 | 0 | 0 | 10 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 5 | 1 | 10 | 0 | 1 | 2 | 0 | 0 | 1 | 16 | 1 | 0 | 1 | 1 | 8 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 7 | 0 | 1 | 4 | 0 | 0 | 1 | 14 | 1 | 0 | 0 | 0 | 8 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 5 | 1 | 8 | 0 | 0 | 10 | 0 | 1 | 2 | 12 | 2 | 1 | 1 | 1 | 10 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 8 | 0 | 10 | 0 | 1 | 2 | 0 | 0 | 1 | 17 | 1 | 0 | 0 | 0 | 8 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 1 | 5 | 1 | 0 | 10 | 0 | 11 | 2 | 9 | 2 | 0 | 1 | 1 | 8 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 12 | 0 | 1 | 4 | 0 | 11 | 1 | 16 | 1 | 0 | 0 | 0 | 10 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 1 | 4 | 0 | 0 | 6 | 0 | 2 | 1 | 13 | 1 | 0 | 1 | 0 | 8 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Provenance by record kind: ingredients 231 mixed; ingredients without an FDC match 0 synthetic; components 74 synthetic; restaurants 28 synthetic; dishes 346 synthetic; policies 2 synthetic; schedules 90 synthetic; cancellations 6 synthetic; cards 2 synthetic; days 218 synthetic; orders 140 synthetic; charges 1 synthetic; payments 1 synthetic; reports 5 synthetic; ratings 87 synthetic; notices 69 synthetic; employee and profile 6 synthetic.

## Slice at 2026-03-09T09:00:00-05:00

Scope: evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock 2026-03-09T09:00:00-05:00). Seed `apps/nomnibus/data/slices/2026-03-09.json` (SHA-256 `b849cec7811167a2fc9f556574371bdc3db9da752a9b8416f3ce59b5b980c5dd`, 907667 bytes), clock `2026-03-09T09:00:00-05:00`, schedule `apps/nomnibus/data/slices/2026-03-09.schedule.json` (SHA-256 `434d8bbe00faeb4eaa61ffe68fbc3a9bbd1061347c81d2077166083b643518eb`, 389 events).

- Records (as Core counts them): 739; object IDs: 970; dated entries: 2897 (activity 886, calendar 1622, staged 389).
- Distinct dates in the window: **481** (activity 278, calendar 303, staged 157). Earliest 2025-01-02, latest 2026-11-03; activity 2025-01-02 to 2026-03-07; staged 2026-03-09 to 2026-11-03. Out of window: 358. Invalid or missing dates: 0.
- Activity after the clock: none. Staged events before the clock: none; out of order: none.
- Gaps: 19 weekday closures in the window (2025-01-01, 2025-01-20, 2025-05-26, 2025-07-04, 2025-09-01, 2025-11-27, 2025-11-28, 2025-12-24, 2025-12-25, 2026-01-01, 2026-01-19, 2026-05-25, 2026-07-03, 2026-09-07, 2026-11-26, 2026-11-27, 2026-12-24, 2026-12-25, 2026-12-31). off-harbor scheduled 2025-01-02 to 2026-11-06, 469 of 503 business days in the window, missing none, on closures none; off-millworks scheduled 2025-01-02 to 2026-11-13, 474 of 503 business days in the window, missing none, on closures none. Her days 2025-01-02 to 2026-03-13: business days without a day none; days on closures none; orders on closures none. Months without activity: 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12.

| Type | Field | Column | Proposal date field | Entries | Distinct dates | Earliest | Latest | After clock | Out of window | Breakdown |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| schedule | schedules[].published_at | activity | yes | 126 | 61 | 2025-01-07 | 2026-03-03 | 0 | 4 | off-harbor 63, off-millworks 63 |
| selection | days[].selection.set_at | activity | yes | 205 | 120 | 2025-01-02 | 2026-03-03 | 0 | 4 | autopilot 122, pick 59, confirm 24 |
| skip | days[].history[] last skip entry .at (skipped days; the day stores only skipped:true) | activity | yes | 78 | 58 | 2025-01-05 | 2026-03-05 | 0 | 0 |  |
| suggestion | days[].suggestion.set_at | activity |  | 18 | 18 | 2025-01-21 | 2026-02-24 | 0 | 0 |  |
| charge | charges[].at | activity | yes | 6 | 6 | 2025-10-30 | 2025-12-19 | 0 | 0 | declined 1, charged 5 |
| delivery | orders[].delivered_at | activity | yes | 200 | 200 | 2025-01-02 | 2026-03-05 | 0 | 0 | on_time 182, late 18 |
| rating | ratings[].rated_at and ratings[].previous[].rated_at | activity | yes | 122 | 114 | 2025-01-02 | 2026-03-07 | 0 | 0 | current 122 |
| report | reports[].submitted_at | activity | yes | 7 | 7 | 2025-01-17 | 2026-01-20 | 0 | 0 | missing:refund 2, wrong_item:remake 1, missing:credit 1, wrong_item:credit 1, wrong_item:refund 1, missing:remake 1 |
| decision | reports[].decision.at (decided_at) | activity | yes | 7 | 7 | 2025-01-17 | 2026-01-20 | 0 | 0 | refunded 2, remade 2, credited 2, declined 1 |
| notice | notices[].created_at | activity | yes | 98 | 89 | 2025-01-07 | 2026-03-03 | 0 | 2 | week_published 63, order_delayed 18, report_decided 7, meal_changed 7, policy_changed 2, payment_declined 1 |
| policy_announced | policies[].announced_at | activity |  | 3 | 2 | 2025-06-16 | 2025-12-08 | 0 | 1 |  |
| cancellation | cancellations[].at | activity |  | 8 | 8 | 2025-02-19 | 2026-02-04 | 0 | 0 | restaurant 7, dishes 1 |
| payment | payments[].at | activity |  | 1 | 1 | 2025-10-31 | 2025-10-31 | 0 | 0 |  |
| profile_change | profile.history[].at | activity |  | 7 | 7 | 2025-01-02 | 2026-02-17 | 0 | 0 |  |
| day | days[].date | calendar | yes | 302 | 302 | 2025-01-02 | 2026-03-13 | 0 | 0 | ordered 203, not_ordered:skipped 76, not_ordered:not_confirmed 18, not_ordered:no_eligible_dish 1, open 4 |
| schedule_day | schedules[].days[].date | calendar |  | 604 | 302 | 2025-01-02 | 2026-03-13 | 0 | 0 | off-harbor 302, off-millworks 302 |
| order | orders[].date | calendar | yes | 203 | 203 | 2025-01-02 | 2026-03-09 | 0 | 0 | delivered 200, cancelled 2, ordered 1 |
| revision | dishes[].revisions[].effective_date | calendar | yes | 510 | 22 | 2025-02-10 | 2026-02-23 | 0 | 346 | first 346, revised 164 |
| policy | policies[].effective_from | calendar | yes | 3 | 2 | 2025-07-07 | 2026-01-05 | 0 | 1 | per_meal 2, per_week 1 |
| event:employee.acted:confirm | at | staged |  | 8 | 8 | 2026-03-16 | 2026-10-21 | 8 | 0 |  |
| event:employee.acted:pay_due | at | staged |  | 1 | 1 | 2026-06-05 | 2026-06-05 | 1 | 0 |  |
| event:employee.acted:pick | at | staged |  | 33 | 29 | 2026-03-13 | 2026-10-26 | 33 | 0 |  |
| event:employee.acted:report | at | staged |  | 4 | 4 | 2026-04-09 | 2026-10-29 | 4 | 0 |  |
| event:employee.acted:set | at | staged |  | 62 | 54 | 2026-03-15 | 2026-10-19 | 62 | 0 |  |
| event:employee.acted:set_default | at | staged |  | 1 | 1 | 2026-08-20 | 2026-08-20 | 1 | 0 |  |
| event:employee.acted:set_office | at | staged |  | 4 | 4 | 2026-04-06 | 2026-09-01 | 4 | 0 |  |
| event:employee.acted:skip | at | staged |  | 45 | 27 | 2026-03-10 | 2026-10-16 | 45 | 0 |  |
| event:menu.changed | at | staged |  | 25 | 9 | 2026-06-18 | 2026-10-01 | 25 | 0 |  |
| event:order.status:delayed | at | staged |  | 10 | 10 | 2026-03-20 | 2026-10-08 | 10 | 0 |  |
| event:order.status:delivered | at | staged |  | 109 | 109 | 2026-03-09 | 2026-11-03 | 109 | 0 |  |
| event:order.status:out_for_delivery | at | staged |  | 10 | 10 | 2026-03-20 | 2026-10-08 | 10 | 0 |  |
| event:payment.declined | at | staged |  | 1 | 1 | 2026-06-05 | 2026-06-05 | 1 | 0 |  |
| event:report.decided | at | staged |  | 4 | 4 | 2026-04-09 | 2026-10-29 | 4 | 0 |  |
| event:restaurant.cancelled | at | staged |  | 3 | 3 | 2026-04-15 | 2026-08-12 | 3 | 0 |  |
| event:schedule.published | at | staged |  | 69 | 35 | 2026-03-10 | 2026-11-03 | 69 | 0 |  |

Entries per month and type:

| Month | schedule | selection | skip | suggestion | charge | delivery | rating | report | decision | notice | policy_announced | cancellation | payment | profile_change | day | schedule_day | order | revision | policy | event:employee.acted:confirm | event:employee.acted:pay_due | event:employee.acted:pick | event:employee.acted:report | event:employee.acted:set | event:employee.acted:set_default | event:employee.acted:set_office | event:employee.acted:skip | event:menu.changed | event:order.status:delayed | event:order.status:delivered | event:order.status:out_for_delivery | event:payment.declined | event:report.decided | event:restaurant.cancelled | event:schedule.published |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 8 | 14 | 6 | 2 | 0 | 15 | 10 | 1 | 1 | 6 | 0 | 0 | 0 | 1 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 8 | 11 | 6 | 2 | 0 | 11 | 7 | 0 | 0 | 6 | 0 | 1 | 0 | 1 | 20 | 40 | 11 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 8 | 12 | 8 | 1 | 0 | 12 | 9 | 1 | 1 | 6 | 0 | 0 | 0 | 0 | 21 | 42 | 12 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 10 | 21 | 1 | 1 | 0 | 19 | 9 | 0 | 0 | 8 | 0 | 1 | 0 | 1 | 22 | 44 | 19 | 21 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-05 | 8 | 13 | 7 | 1 | 0 | 16 | 9 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 16 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-06 | 8 | 12 | 5 | 2 | 0 | 14 | 7 | 0 | 0 | 7 | 1 | 1 | 0 | 0 | 21 | 42 | 14 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 10 | 18 | 3 | 2 | 0 | 14 | 10 | 0 | 0 | 7 | 0 | 0 | 0 | 1 | 22 | 44 | 14 | 24 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 8 | 7 | 11 | 0 | 0 | 8 | 5 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 9 | 34 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 10 | 16 | 5 | 2 | 0 | 16 | 11 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 21 | 42 | 16 | 43 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 8 | 15 | 7 | 2 | 1 | 14 | 10 | 1 | 1 | 8 | 0 | 1 | 1 | 1 | 23 | 46 | 14 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 8 | 14 | 3 | 1 | 2 | 14 | 8 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 18 | 36 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-12 | 10 | 15 | 5 | 0 | 3 | 14 | 8 | 1 | 1 | 11 | 1 | 1 | 0 | 0 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 8 | 13 | 6 | 1 | 0 | 14 | 10 | 1 | 1 | 6 | 0 | 0 | 0 | 1 | 20 | 40 | 14 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-02 | 8 | 17 | 3 | 1 | 0 | 15 | 6 | 0 | 0 | 5 | 0 | 1 | 0 | 1 | 20 | 40 | 15 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 2 | 3 | 2 | 0 | 0 | 4 | 3 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 10 | 20 | 5 | 0 | 0 | 1 | 0 | 1 | 0 | 6 | 0 | 0 | 7 | 0 | 1 | 10 | 1 | 0 | 0 | 0 | 8 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 5 | 1 | 10 | 0 | 1 | 2 | 0 | 1 | 16 | 1 | 0 | 1 | 1 | 8 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 7 | 0 | 1 | 4 | 0 | 1 | 14 | 1 | 0 | 0 | 0 | 8 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 5 | 1 | 8 | 0 | 0 | 10 | 1 | 2 | 12 | 2 | 1 | 1 | 1 | 10 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 8 | 0 | 10 | 0 | 1 | 2 | 0 | 1 | 17 | 1 | 0 | 0 | 0 | 8 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 1 | 5 | 1 | 0 | 10 | 11 | 2 | 9 | 2 | 0 | 1 | 1 | 8 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 12 | 0 | 1 | 4 | 11 | 1 | 16 | 1 | 0 | 0 | 0 | 10 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 3 | 1 | 4 | 0 | 0 | 6 | 2 | 1 | 13 | 1 | 0 | 1 | 0 | 8 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Provenance by record kind: ingredients 231 mixed; ingredients without an FDC match 0 synthetic; components 74 synthetic; restaurants 28 synthetic; dishes 346 synthetic; policies 3 synthetic; schedules 126 synthetic; cancellations 8 synthetic; cards 2 synthetic; days 302 synthetic; orders 203 synthetic; charges 6 synthetic; payments 1 synthetic; reports 7 synthetic; ratings 122 synthetic; notices 98 synthetic; employee and profile 8 synthetic.

## Slice at 2026-09-14T09:00:00-05:00

Scope: evaluation dataset, an earlier seed (scripts/slice-seed.cjs --clock 2026-09-14T09:00:00-05:00). Seed `apps/nomnibus/data/slices/2026-09-14.json` (SHA-256 `d588b8bf5028ec46da89cc8348a4e720231947301508f77fc98faf179b2c3728`, 1232759 bytes), clock `2026-09-14T09:00:00-05:00`, schedule `apps/nomnibus/data/slices/2026-09-14.schedule.json` (SHA-256 `edba3ed27f2698762d275be0787eb17ef24dd17db84866d3ef345aced3f4b250`, 82 events).

- Records (as Core counts them): 1057; object IDs: 1384; dated entries: 3622 (activity 1262, calendar 2278, staged 82).
- Distinct dates in the window: **501** (activity 401, calendar 436, staged 33). Earliest 2025-01-02, latest 2026-11-03; activity 2025-01-02 to 2026-09-13; staged 2026-09-14 to 2026-11-03. Out of window: 358. Invalid or missing dates: 0.
- Activity after the clock: none. Staged events before the clock: none; out of order: none.
- Gaps: 19 weekday closures in the window (2025-01-01, 2025-01-20, 2025-05-26, 2025-07-04, 2025-09-01, 2025-11-27, 2025-11-28, 2025-12-24, 2025-12-25, 2026-01-01, 2026-01-19, 2026-05-25, 2026-07-03, 2026-09-07, 2026-11-26, 2026-11-27, 2026-12-24, 2026-12-25, 2026-12-31). off-harbor scheduled 2025-01-02 to 2026-11-06, 469 of 503 business days in the window, missing none, on closures none; off-millworks scheduled 2025-01-02 to 2026-11-13, 474 of 503 business days in the window, missing none, on closures none. Her days 2025-01-02 to 2026-09-18: business days without a day none; days on closures none; orders on closures none. Months without activity: 2026-10, 2026-11, 2026-12.

| Type | Field | Column | Proposal date field | Entries | Distinct dates | Earliest | Latest | After clock | Out of window | Breakdown |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| schedule | schedules[].published_at | activity | yes | 180 | 88 | 2025-01-07 | 2026-09-08 | 0 | 4 | off-harbor 90, off-millworks 90 |
| selection | days[].selection.set_at | activity | yes | 292 | 169 | 2025-01-02 | 2026-09-11 | 0 | 4 | autopilot 176, pick 85, confirm 31 |
| skip | days[].history[] last skip entry .at (skipped days; the day stores only skipped:true) | activity | yes | 114 | 81 | 2025-01-05 | 2026-09-08 | 0 | 0 |  |
| suggestion | days[].suggestion.set_at | activity |  | 26 | 26 | 2025-01-21 | 2026-09-08 | 0 | 0 |  |
| charge | charges[].at | activity | yes | 8 | 8 | 2025-10-30 | 2026-07-09 | 0 | 0 | declined 2, charged 6 |
| delivery | orders[].delivered_at | activity | yes | 284 | 284 | 2025-01-02 | 2026-09-10 | 0 | 0 | on_time 258, late 26 |
| rating | ratings[].rated_at and ratings[].previous[].rated_at | activity | yes | 175 | 161 | 2025-01-02 | 2026-09-13 | 0 | 0 | current 175 |
| report | reports[].submitted_at | activity | yes | 10 | 10 | 2025-01-17 | 2026-08-31 | 0 | 0 | missing:refund 2, wrong_item:remake 1, missing:credit 2, wrong_item:credit 1, wrong_item:refund 3, missing:remake 1 |
| decision | reports[].decision.at (decided_at) | activity | yes | 10 | 10 | 2025-01-17 | 2026-08-31 | 0 | 0 | refunded 4, remade 2, credited 2, declined 2 |
| notice | notices[].created_at | activity | yes | 139 | 128 | 2025-01-07 | 2026-09-08 | 0 | 2 | week_published 90, order_delayed 26, report_decided 10, meal_changed 9, policy_changed 2, payment_declined 2 |
| policy_announced | policies[].announced_at | activity |  | 3 | 2 | 2025-06-16 | 2025-12-08 | 0 | 1 |  |
| cancellation | cancellations[].at | activity |  | 11 | 11 | 2025-02-19 | 2026-08-12 | 0 | 0 | restaurant 10, dishes 1 |
| payment | payments[].at | activity |  | 2 | 2 | 2025-10-31 | 2026-06-05 | 0 | 0 |  |
| profile_change | profile.history[].at | activity |  | 8 | 8 | 2025-01-02 | 2026-08-20 | 0 | 0 |  |
| day | days[].date | calendar | yes | 434 | 434 | 2025-01-02 | 2026-09-18 | 0 | 0 | ordered 289, not_ordered:skipped 114, not_ordered:not_confirmed 25, not_ordered:no_eligible_dish 2, open 4 |
| schedule_day | schedules[].days[].date | calendar |  | 868 | 434 | 2025-01-02 | 2026-09-18 | 0 | 0 | off-harbor 434, off-millworks 434 |
| order | orders[].date | calendar | yes | 289 | 289 | 2025-01-02 | 2026-09-14 | 0 | 0 | delivered 284, cancelled 4, ordered 1 |
| revision | dishes[].revisions[].effective_date | calendar | yes | 684 | 28 | 2025-02-10 | 2026-09-07 | 0 | 346 | first 346, revised 338 |
| policy | policies[].effective_from | calendar | yes | 3 | 2 | 2025-07-07 | 2026-01-05 | 0 | 1 | per_meal 2, per_week 1 |
| event:employee.acted:confirm | at | staged |  | 1 | 1 | 2026-10-21 | 2026-10-21 | 1 | 0 |  |
| event:employee.acted:pick | at | staged |  | 7 | 7 | 2026-09-18 | 2026-10-26 | 7 | 0 |  |
| event:employee.acted:report | at | staged |  | 1 | 1 | 2026-10-29 | 2026-10-29 | 1 | 0 |  |
| event:employee.acted:set | at | staged |  | 9 | 7 | 2026-09-17 | 2026-10-19 | 9 | 0 |  |
| event:employee.acted:skip | at | staged |  | 9 | 4 | 2026-09-28 | 2026-10-16 | 9 | 0 |  |
| event:menu.changed | at | staged |  | 10 | 3 | 2026-09-17 | 2026-10-01 | 10 | 0 |  |
| event:order.status:delayed | at | staged |  | 2 | 2 | 2026-09-28 | 2026-10-08 | 2 | 0 |  |
| event:order.status:delivered | at | staged |  | 25 | 25 | 2026-09-14 | 2026-11-03 | 25 | 0 |  |
| event:order.status:out_for_delivery | at | staged |  | 2 | 2 | 2026-09-28 | 2026-10-08 | 2 | 0 |  |
| event:report.decided | at | staged |  | 1 | 1 | 2026-10-29 | 2026-10-29 | 1 | 0 |  |
| event:schedule.published | at | staged |  | 15 | 8 | 2026-09-15 | 2026-11-03 | 15 | 0 |  |

Entries per month and type:

| Month | schedule | selection | skip | suggestion | charge | delivery | rating | report | decision | notice | policy_announced | cancellation | payment | profile_change | day | schedule_day | order | revision | policy | event:employee.acted:confirm | event:employee.acted:pick | event:employee.acted:report | event:employee.acted:set | event:employee.acted:skip | event:menu.changed | event:order.status:delayed | event:order.status:delivered | event:order.status:out_for_delivery | event:report.decided | event:schedule.published |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 8 | 14 | 6 | 2 | 0 | 15 | 10 | 1 | 1 | 6 | 0 | 0 | 0 | 1 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 8 | 11 | 6 | 2 | 0 | 11 | 7 | 0 | 0 | 6 | 0 | 1 | 0 | 1 | 20 | 40 | 11 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 8 | 12 | 8 | 1 | 0 | 12 | 9 | 1 | 1 | 6 | 0 | 0 | 0 | 0 | 21 | 42 | 12 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 10 | 21 | 1 | 1 | 0 | 19 | 9 | 0 | 0 | 8 | 0 | 1 | 0 | 1 | 22 | 44 | 19 | 21 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-05 | 8 | 13 | 7 | 1 | 0 | 16 | 9 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 16 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-06 | 8 | 12 | 5 | 2 | 0 | 14 | 7 | 0 | 0 | 7 | 1 | 1 | 0 | 0 | 21 | 42 | 14 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 10 | 18 | 3 | 2 | 0 | 14 | 10 | 0 | 0 | 7 | 0 | 0 | 0 | 1 | 22 | 44 | 14 | 24 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 8 | 7 | 11 | 0 | 0 | 8 | 5 | 1 | 1 | 6 | 0 | 1 | 0 | 0 | 21 | 42 | 9 | 34 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 10 | 16 | 5 | 2 | 0 | 16 | 11 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 21 | 42 | 16 | 43 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 8 | 15 | 7 | 2 | 1 | 14 | 10 | 1 | 1 | 8 | 0 | 1 | 1 | 1 | 23 | 46 | 14 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 8 | 14 | 3 | 1 | 2 | 14 | 8 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 18 | 36 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-12 | 10 | 15 | 5 | 0 | 3 | 14 | 8 | 1 | 1 | 11 | 1 | 1 | 0 | 0 | 21 | 42 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 8 | 13 | 6 | 1 | 0 | 14 | 10 | 1 | 1 | 6 | 0 | 0 | 0 | 1 | 20 | 40 | 14 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-02 | 8 | 17 | 3 | 1 | 0 | 15 | 6 | 0 | 0 | 5 | 0 | 1 | 0 | 1 | 20 | 40 | 15 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 10 | 12 | 9 | 2 | 0 | 14 | 9 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 22 | 44 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 8 | 18 | 2 | 0 | 0 | 16 | 10 | 1 | 1 | 7 | 0 | 1 | 0 | 0 | 22 | 44 | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 8 | 13 | 4 | 0 | 0 | 14 | 7 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 20 | 40 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-06 | 10 | 14 | 10 | 0 | 1 | 12 | 8 | 1 | 1 | 9 | 0 | 1 | 1 | 0 | 22 | 44 | 12 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 8 | 17 | 2 | 4 | 1 | 17 | 10 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 22 | 44 | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 8 | 9 | 10 | 1 | 0 | 9 | 5 | 1 | 1 | 8 | 0 | 1 | 0 | 1 | 21 | 42 | 10 | 136 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-09 | 4 | 7 | 1 | 1 | 0 | 6 | 7 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 13 | 26 | 7 | 37 | 0 | 0 | 4 | 0 | 5 | 3 | 8 | 1 | 10 | 1 | 0 | 6 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 3 | 1 | 4 | 6 | 2 | 1 | 13 | 1 | 1 | 8 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 1 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Provenance by record kind: ingredients 231 mixed; ingredients without an FDC match 0 synthetic; components 74 synthetic; restaurants 28 synthetic; dishes 346 synthetic; policies 3 synthetic; schedules 180 synthetic; cancellations 11 synthetic; cards 2 synthetic; days 434 synthetic; orders 289 synthetic; charges 8 synthetic; payments 2 synthetic; reports 10 synthetic; ratings 175 synthetic; notices 139 synthetic; employee and profile 9 synthetic.

## Source data

| Source | What | Partition | Records | Bytes | SHA-256 | Note |
| --- | --- | --- | ---: | ---: | --- | --- |
| apps/nomnibus/data/catalog.json | restaurants, components and dishes (names and descriptions drafted, recipes from FNDDS templates, prices invented) | synthetic | 448 | 226933 | `4dadea44b2f98a2c` | 346 revisions |
| apps/nomnibus/data/ingredients.json | base ingredients: FDC ID and kcal per 100 g real, allergen codes and flags by rule | mixed | 231 | 32526 | `8ef84fc50f69f589` | mixed 231, synthetic 0 |
| apps/nomnibus/data/allergen-rules.json | the nine FDA allergen codes (real) and the name rules that set codes and flags (ours) | real codes, synthetic rules | 21 | 6805 | `dfac338cc7d550f0` |  |
| apps/nomnibus/data/sources/bls-cusr0000sefv.json | BLS CPI-U food away from home (CUSR0000SEFV), monthly; drives the price revisions' trend | real | 34 | 1964 | `f3886d34feb2373c` | 22 real months and 1 filled in the window; absent 2026-12 |
| apps/nomnibus/data/sources/fdc-foods.json | USDA FoodData Central foods behind the ingredient table (FDC ID, energy) | real | 225 | 38734 | `701f9079a2fa3d9d` | undated reference facts |
| apps/nomnibus/data/sources/fndds-templates.json | FNDDS 2021-2023 lunch foods used as dish templates | real | 55 | 66310 | `dd239ab38a999b8c` | undated reference facts |

Provenance: ingredient records are mixed (FDC IDs and kcal real, flags by rule), the BLS index is real (2025-10 interpolated and labelled filled), and every other record, including all of Iris's, is synthetic.
