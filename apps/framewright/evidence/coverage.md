# Data coverage: Framewright fixture `fixtures/minimal.json` (Tamsin Okoye)

Window **2025-01-01 to 2026-12-31**, dates in `America/New_York` (the store's time zone), clock `2027-01-12T09:00:00-05:00`. Fixture SHA-256 `b68082763040a57dd69e01d1f1233ede3d21c2b303410f2b29e1c7ee7e49e45b`.

Reproduce: `node apps/framewright/scripts/coverage-report.cjs tamsin` (rewrites this file and `coverage.json`).

**What is real and what is not.** The 19 frames are the reference store's listings as read on 2026-12-30. A store's page shows today's catalogue and no history, so every real record carries that one date. Everything dated earlier is invented and labelled so in `evidence/data/labels.json`: the customer, the prescriptions, the orders and returns, the promotion periods and the plans' benefit schedules. No invented record is presented as an observed fact.

**Records the App counts: 30** (frames, favorites, prescriptions, orders, returns), matching `expected_counts.records`. Distinct dates with a record in the window: **35**; with events as well: **74**.

| Source | Provenance | Records | In window | Distinct dates in window | Earliest | Latest | After window |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: |
| frames | real | 19 | 19 | 1 | 2026-12-30 | 2026-12-30 | 0 |
| promotion periods | synthetic | 25 | 25 | 25 | 2025-01-01 | 2026-12-15 | 0 |
| benefit schedules | synthetic | 18 | 12 | 2 | 2025-01-01 | 2027-01-01 | 6 |
| prescriptions | synthetic | 4 | 3 | 3 | 2024-01-22 | 2026-09-20 | 0 |
| orders | synthetic | 4 | 4 | 4 | 2025-02-12 | 2026-12-18 | 0 |
| returns | synthetic | 1 | 1 | 1 | 2026-11-18 | 2026-11-18 | 0 |
| favorites | synthetic | 2 | 1 | 1 | 2026-12-28 | 2027-01-09 | 1 |
| plans, plan members, lens prices | mixed | 51 | 0 | 0 | — | — | 0 |

- **frames**: The reference store's listings, read on the day of collection: the anchor of real data. Each is dated by that day, the only day the listing is known for.
- **promotion periods**: The store's promotions, one period a month, invented (the offer of December 2026 is the one the store showed); dated by the first day.
- **benefit schedules**: What each invented plan pays in a plan year; dated by the first day of the year.
- **prescriptions**: Tamsin Okoye's saved prescriptions; dated by the exam.
- **orders**: Past orders, made by running the App at the dates of the story; dated by placement.
- **returns**: Returns of those orders; dated by the request.
- **favorites**: Saved colors; dated by saving.
- **plans, plan members, lens prices**: Undated: 6 invented plans, 5 invented member records, 40 real lens prices.

Events are dated changes on those records and are not counted as records:

| Event | Provenance | Total | In window |
| --- | --- | ---: | ---: |
| order status change | synthetic | 18 | 17 |
| notice sent to the customer | synthetic | 16 | 15 |
| payment or refund | synthetic | 5 | 5 |
| return step | synthetic | 3 | 3 |
| prescription verified | synthetic | 3 | 3 |
| account change | synthetic | 2 | 2 |
| promotion period ends | synthetic | 25 | 23 |

| Month | Records | Real | Synthetic | Events |
| --- | ---: | ---: | ---: | ---: |
| 2025-01 | 7 | 0 | 7 | 1 |
| 2025-02 | 2 | 0 | 2 | 14 |
| 2025-03 | 1 | 0 | 1 | 1 |
| 2025-04 | 1 | 0 | 1 | 1 |
| 2025-05 | 1 | 0 | 1 | 1 |
| 2025-06 | 1 | 0 | 1 | 1 |
| 2025-07 | 1 | 0 | 1 | 1 |
| 2025-08 | 1 | 0 | 1 | 1 |
| 2025-09 | 1 | 0 | 1 | 1 |
| 2025-10 | 1 | 0 | 1 | 1 |
| 2025-11 | 1 | 0 | 1 | 1 |
| 2025-12 | 1 | 0 | 1 | 1 |
| 2026-01 | 7 | 0 | 7 | 1 |
| 2026-02 | 1 | 0 | 1 | 1 |
| 2026-03 | 3 | 0 | 3 | 10 |
| 2026-04 | 1 | 0 | 1 | 2 |
| 2026-05 | 1 | 0 | 1 | 1 |
| 2026-06 | 2 | 0 | 2 | 2 |
| 2026-07 | 1 | 0 | 1 | 1 |
| 2026-08 | 1 | 0 | 1 | 1 |
| 2026-09 | 2 | 0 | 2 | 1 |
| 2026-10 | 1 | 0 | 1 | 1 |
| 2026-11 | 3 | 0 | 3 | 16 |
| 2026-12 | 23 | 19 | 4 | 6 |

**Gaps.** Months without a record: none. Months with neither a record nor an event: none.
The real data sits on one day (2026-12-30); earlier months hold invented records only. The catalogue is 19 frames, smaller than the plan's target, as the plan review allowed.
