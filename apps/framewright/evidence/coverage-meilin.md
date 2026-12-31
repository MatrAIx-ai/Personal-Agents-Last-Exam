# Data coverage: Framewright fixture `fixtures/profiles/meilin.json` (Mei-Lin Castellanos)

Window **2025-01-01 to 2026-12-31**, dates in `America/New_York` (the store's time zone), clock `2027-01-12T09:00:00-05:00`. Fixture SHA-256 `698feaca8bd168bce2af043ac2c2a0cfe1a380fda76e14b12ae946a28a7a9f3e`.

Reproduce: `node apps/framewright/scripts/coverage-report.cjs meilin` (rewrites this file and `coverage-meilin.json`).

**What is real and what is not.** The 19 frames are the reference store's listings as read on 2026-12-30. A store's page shows today's catalogue and no history, so every real record carries that one date. Everything dated earlier is invented and labelled so in `evidence/data/labels.json`: the customer, the prescriptions, the orders and returns, the promotion periods and the plans' benefit schedules. No invented record is presented as an observed fact.

**Records the App counts: 30** (frames, favorites, prescriptions, orders, returns), matching `expected_counts.records` of a dataset built from this fixture. Distinct dates with a record in the window: **36**; with events as well: **71**.

| Source | Provenance | Records | In window | Distinct dates in window | Earliest | Latest | After window |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: |
| frames | real | 19 | 19 | 1 | 2026-12-30 | 2026-12-30 | 0 |
| promotion periods | synthetic | 25 | 25 | 25 | 2025-01-01 | 2026-12-15 | 0 |
| benefit schedules | synthetic | 18 | 12 | 2 | 2025-01-01 | 2027-01-01 | 6 |
| prescriptions | synthetic | 4 | 4 | 4 | 2025-07-28 | 2026-11-14 | 0 |
| orders | synthetic | 3 | 3 | 3 | 2025-08-05 | 2026-06-30 | 0 |
| returns | synthetic | 1 | 1 | 1 | 2026-06-22 | 2026-06-22 | 0 |
| favorites | synthetic | 3 | 2 | 2 | 2026-11-20 | 2027-01-06 | 1 |
| plans, plan members, lens prices | mixed | 47 | 0 | 0 | — | — | 0 |

- **frames**: The reference store's listings, read on the day of collection: the anchor of real data. Each is dated by that day, the only day the listing is known for.
- **promotion periods**: The store's promotions, one period a month, invented (the offer of December 2026 is the one the store showed); dated by the first day.
- **benefit schedules**: What each invented plan pays in a plan year; dated by the first day of the year.
- **prescriptions**: Mei-Lin Castellanos's saved prescriptions; dated by the exam.
- **orders**: Past orders, made by running the App at the dates of the story; dated by placement.
- **returns**: Returns of those orders; dated by the request.
- **favorites**: Saved colors; dated by saving.
- **plans, plan members, lens prices**: Undated: 6 invented plans, 1 invented member records, 40 real lens prices.

Events are dated changes on those records and are not counted as records:

| Event | Provenance | Total | In window |
| --- | --- | ---: | ---: |
| order status change | synthetic | 12 | 12 |
| notice sent to the customer | synthetic | 10 | 10 |
| payment or refund | synthetic | 2 | 2 |
| return step | synthetic | 3 | 3 |
| prescription verified | synthetic | 3 | 3 |
| account change | synthetic | 3 | 3 |
| promotion period ends | synthetic | 25 | 23 |

| Month | Records | Real | Synthetic | Events |
| --- | ---: | ---: | ---: | ---: |
| 2025-01 | 7 | 0 | 7 | 1 |
| 2025-02 | 1 | 0 | 1 | 1 |
| 2025-03 | 1 | 0 | 1 | 1 |
| 2025-04 | 1 | 0 | 1 | 1 |
| 2025-05 | 1 | 0 | 1 | 1 |
| 2025-06 | 1 | 0 | 1 | 1 |
| 2025-07 | 2 | 0 | 2 | 1 |
| 2025-08 | 2 | 0 | 2 | 12 |
| 2025-09 | 1 | 0 | 1 | 1 |
| 2025-10 | 1 | 0 | 1 | 1 |
| 2025-11 | 1 | 0 | 1 | 1 |
| 2025-12 | 1 | 0 | 1 | 1 |
| 2026-01 | 7 | 0 | 7 | 1 |
| 2026-02 | 1 | 0 | 1 | 1 |
| 2026-03 | 1 | 0 | 1 | 1 |
| 2026-04 | 1 | 0 | 1 | 1 |
| 2026-05 | 2 | 0 | 2 | 2 |
| 2026-06 | 5 | 0 | 5 | 18 |
| 2026-07 | 1 | 0 | 1 | 5 |
| 2026-08 | 1 | 0 | 1 | 1 |
| 2026-09 | 1 | 0 | 1 | 1 |
| 2026-10 | 1 | 0 | 1 | 1 |
| 2026-11 | 3 | 0 | 3 | 1 |
| 2026-12 | 22 | 19 | 3 | 0 |

**Gaps.** Months without a record: none. Months with neither a record nor an event: none.
The real data sits on one day (2026-12-30); earlier months hold invented records only. The catalogue is 19 frames, smaller than the plan's target, as the plan review allowed.
