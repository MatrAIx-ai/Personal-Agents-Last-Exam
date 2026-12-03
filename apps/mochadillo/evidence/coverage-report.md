# Data coverage: Mochadillo

Window **2025-01-01 to 2026-12-31**, time zone `America/Denver`. From apps/mochadillo: node scripts/coverage-report.cjs --slices (rewrites evidence/coverage-report.json and .md).

Overall: **passed** (history checks, December 4-31 rule, no activity after the clock, no invalid dates). Mixed fields citing a source fact: Default seed: store weekly 10 of 10, price list sources 8 of 8, ingredients 46 of 101, calendar 22 of 36; Slice at 2025-06-30T20:00:00-06:00: store weekly 10 of 10, price list sources 8 of 8, ingredients 46 of 101, calendar 22 of 34; Slice at 2026-01-15T20:00:00-07:00: store weekly 10 of 10, price list sources 8 of 8, ingredients 46 of 101, calendar 22 of 35; Slice at 2026-07-01T20:00:00-06:00: store weekly 10 of 10, price list sources 8 of 8, ingredients 46 of 101, calendar 22 of 35.

Every dated field is normalised to a calendar date in America/Denver (date-only fields count as that date). A record is counted once, in the month of its authoritative date: orders placed_at, lots and ledger entries posted_at, offers and credits issued_at, eGifts received_at, gift cards and saved orders created_at, register purchases and card transactions at, closures from, calendar entries date, menu changes effective_on. Columns: activity (must not follow the clock) and scheduled (calendar entries and menu changes, which may). The global deduplicated count is the number of distinct dates in the window over every counted record. records(seed) is the count Core loads and checks (the ten account record lists of src/model.cjs); calendar entries, closures and menu changes are App state, counted here as dated entries but not in records(seed). Partition: a record with a source field set (stores[].weekly_source_id, menu.price_lists[].sources, menu.ingredients[].source_id with fdc_id, calendar[].source_id) is mixed; the nine allergen codes are real reference data; everything else is synthetic.

## Default seed

Scope: evaluation dataset, the delivered default seed. Seed `apps/mochadillo/data/default-seed.json` (SHA-256 `7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b`, 1749865 bytes), clock `2026-12-03T07:40:00-07:00`.

- Records Core loads (records(seed)): **2218**; dated entries counted: 2276 (activity 2224, scheduled 52); order lines 953; App history entries 3652.
- App state (not in records(seed)): stores 10, calendar entries 36, closures 6, items 64, options 75, ingredients 101, seasons 8, price lists 4, menu changes 16.
- Global deduplicated distinct dates in the window: **426** (activity 399, scheduled 50). Earliest 2025-01-01, latest 2026-12-31; activity 2025-01-02 to 2026-12-03.
- Gaps: months without activity: none; longest run without activity: 14 days (2026-09-23 to 2026-10-06). Invalid dates: 0.
- December 4-31, 2026: 5 entries (calendar entry (date) 4, menu change (effective_on) 1); not allowed: none; activity after the clock: none.

| Type | Column | Entries | Mixed | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: |
| order (placed_at) | activity | 419 | 0 | 312 | 2025-01-02 | 2026-12-03 | 0 | 0 |
| points lot (posted_at) | activity | 464 | 0 | 326 | 2025-01-02 | 2026-12-03 | 0 | 0 |
| points ledger entry (posted_at) | activity | 818 | 0 | 333 | 2025-01-02 | 2026-12-03 | 0 | 0 |
| offer (issued_at) | activity | 87 | 0 | 85 | 2025-01-03 | 2026-12-01 | 0 | 0 |
| credit (issued_at) | activity | 4 | 0 | 4 | 2025-05-02 | 2026-11-19 | 0 | 0 |
| eGift (received_at) | activity | 2 | 0 | 2 | 2025-12-09 | 2026-07-10 | 0 | 0 |
| gift card (created_at) | activity | 3 | 0 | 3 | 2025-01-08 | 2025-12-09 | 0 | 0 |
| saved order (created_at) | activity | 13 | 0 | 13 | 2025-01-13 | 2026-10-28 | 0 | 0 |
| register purchase (at) | activity | 70 | 0 | 65 | 2025-01-02 | 2026-12-01 | 0 | 0 |
| card transaction (at) | activity | 338 | 0 | 218 | 2025-01-08 | 2026-12-01 | 0 | 0 |
| closure (from) | activity | 6 | 0 | 6 | 2025-03-18 | 2026-08-12 | 0 | 0 |
| calendar entry (date) | scheduled | 36 | 22 | 35 | 2025-01-01 | 2026-12-31 | 4 | 0 |
| menu change (effective_on) | scheduled | 16 | 0 | 15 | 2025-03-20 | 2026-12-14 | 1 | 0 |

Records per month (authoritative date):

| Month | order | points lot | points ledger entry | offer | credit | eGift | gift card | saved order | register purchase | card transaction | closure | calendar entry | menu change | Activity | Scheduled | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 17 | 18 | 34 | 4 | 0 | 0 | 1 | 1 | 3 | 8 | 0 | 2 | 0 | 86 | 2 | 2 | 86 |
| 2025-02 | 19 | 21 | 36 | 4 | 0 | 0 | 0 | 1 | 3 | 16 | 0 | 1 | 0 | 100 | 1 | 1 | 100 |
| 2025-03 | 23 | 26 | 50 | 4 | 0 | 0 | 0 | 1 | 4 | 20 | 1 | 0 | 1 | 129 | 1 | 0 | 130 |
| 2025-04 | 22 | 26 | 43 | 4 | 0 | 0 | 0 | 1 | 4 | 21 | 0 | 1 | 0 | 121 | 1 | 0 | 122 |
| 2025-05 | 23 | 27 | 52 | 4 | 1 | 0 | 0 | 1 | 4 | 22 | 0 | 2 | 1 | 134 | 3 | 1 | 136 |
| 2025-06 | 22 | 25 | 42 | 4 | 0 | 0 | 0 | 1 | 3 | 15 | 1 | 1 | 1 | 113 | 2 | 1 | 114 |
| 2025-07 | 19 | 22 | 39 | 3 | 0 | 0 | 0 | 1 | 3 | 19 | 0 | 2 | 0 | 106 | 2 | 1 | 107 |
| 2025-08 | 21 | 24 | 49 | 4 | 0 | 0 | 1 | 0 | 4 | 17 | 0 | 0 | 2 | 120 | 2 | 0 | 122 |
| 2025-09 | 24 | 26 | 47 | 4 | 0 | 0 | 0 | 1 | 4 | 16 | 0 | 1 | 1 | 122 | 2 | 1 | 123 |
| 2025-10 | 24 | 27 | 40 | 4 | 1 | 0 | 0 | 1 | 4 | 23 | 0 | 2 | 0 | 124 | 2 | 1 | 125 |
| 2025-11 | 20 | 23 | 35 | 4 | 0 | 0 | 0 | 0 | 4 | 19 | 1 | 2 | 2 | 106 | 4 | 2 | 108 |
| 2025-12 | 19 | 21 | 29 | 4 | 0 | 1 | 1 | 1 | 3 | 17 | 0 | 4 | 0 | 96 | 4 | 1 | 99 |
| 2026-01 | 22 | 24 | 43 | 4 | 0 | 0 | 0 | 0 | 3 | 16 | 0 | 2 | 1 | 112 | 3 | 2 | 113 |
| 2026-02 | 25 | 28 | 48 | 4 | 0 | 0 | 0 | 1 | 3 | 9 | 1 | 1 | 1 | 119 | 2 | 1 | 120 |
| 2026-03 | 25 | 28 | 55 | 4 | 1 | 0 | 0 | 0 | 4 | 24 | 0 | 1 | 1 | 141 | 2 | 0 | 143 |
| 2026-04 | 23 | 26 | 42 | 4 | 0 | 0 | 0 | 0 | 3 | 21 | 0 | 0 | 1 | 119 | 1 | 0 | 120 |
| 2026-05 | 26 | 30 | 56 | 4 | 0 | 0 | 0 | 0 | 3 | 17 | 1 | 2 | 0 | 137 | 2 | 1 | 138 |
| 2026-06 | 26 | 29 | 48 | 4 | 0 | 0 | 0 | 1 | 3 | 23 | 0 | 1 | 1 | 134 | 2 | 1 | 135 |
| 2026-07 | 4 | 2 | 6 | 2 | 0 | 1 | 0 | 0 | 1 | 3 | 0 | 2 | 0 | 19 | 2 | 1 | 20 |
| 2026-08 | 2 | 1 | 4 | 2 | 0 | 0 | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 12 | 0 | 0 | 12 |
| 2026-09 | 2 | 1 | 3 | 2 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 10 | 3 | 1 | 12 |
| 2026-10 | 3 | 2 | 4 | 3 | 0 | 0 | 0 | 1 | 1 | 3 | 0 | 1 | 0 | 17 | 1 | 1 | 17 |
| 2026-11 | 6 | 5 | 10 | 4 | 1 | 0 | 0 | 0 | 3 | 6 | 0 | 2 | 1 | 35 | 3 | 2 | 36 |
| 2026-12 | 2 | 2 | 3 | 3 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 4 | 1 | 12 | 5 | 1 | 16 |

Partitions: stores 10 (mixed 10, synthetic 0); price lists 4 (mixed 4, synthetic 0); ingredients 101 (mixed 46, synthetic 55); calendar entries 36 (mixed 22, synthetic 14); allergen codes 9 (real); account records 2218 (synthetic).

Weekday mix (orders by placed_at): mon 65, tue 66, wed 58, thu 109, fri 62, sat 23, sun 36. Hour mix (orders, local hour of placed_at): 06:00 4, 07:00 102, 08:00 141, 09:00 14, 10:00 15, 11:00 21, 12:00 31, 13:00 8, 14:00 28, 15:00 24, 16:00 6, 17:00 8, 18:00 9, 19:00 3, 20:00 5.
Register purchases by weekday: mon 10, tue 21, wed 16, thu 11, fri 10, sat 2, sun 0. Office runs (an order with at least 3 labelled lines): 56, by weekday mon 3, tue 1, wed 3, thu 45, fri 4, sat 0, sun 0. Pickup timing: asap 332, scheduled 62, on_arrival 25. Order statuses: picked_up 399, cancelled 17, unclaimed 3.

Storyline: Dip observed as designed: 95.5% of orders and 91.1% of office runs were placed before 2026-07-01, and July-October 2026 averages 2.8 orders a month against 24.5 in January-June. This is the Fairgrove storyline (Fairgrove's downtown office was renovated from July to October 2026 and the team worked from a temporary space across town, so Maren ordered far less; the Thursday runs at Larch & 3rd resumed on 2026-11-05 (DESIGN.md section 1)), not a coverage gap. Thursday office runs at Larch & 3rd after June 2026: 2026-11-05 ord-0413, 2026-11-12 ord-0415, 2026-11-19 ord-0417 (designed resumption 2026-11-05). Orders per month: 2026-01..06 average 24.5, 2026-07..10 average 2.8, 2026-11 6. Office runs per month in 2026: 01 3, 02 5, 03 3, 04 5, 05 3, 06 4, 07 1, 08 0, 09 0, 10 1, 11 3, 12 0; first office run after June 2026: 2026-07-01. Points posted from 2026-07-01 (earned, bonus and positive adjustments): 412; lots posted from 2026-07-01 hold 412 at the clock; the correction adj-0005 of 2026-12-02 (-22) took its points from lots posted in 2026-06. Expiries: 13 entries, 402 points, on 2026-06-30, from lots posted in 2025-12. Months without a redemption: 2025-10 to 2026-02, 2026-06, 2026-12; from 2026-07-01, 4600 points were redeemed on 11 orders, from lots posted in 2026-01 to 2026-06. This is the pattern DESIGN section 11's points budget sets (oldest-first redemption; the lots posted from 2026-07-01 hold exactly 412 at the clock; late-2026 redemptions are paid from the January-June lots, and lots left unredeemed for six months expire), a storyline fact, not a gap.

History checks (scripts/check-dataset.cjs): **passed** (8/8).

| Check | Checked | Failed | First failures |
| --- | ---: | ---: | --- |
| seed schema and validateSeed at the clock | 2218 | 0 | - |
| pickup inside store hours (asap: placement + 15 min; scheduled: window; on arrival: check-in) | 402 | 0 | - |
| no line sold out at its store when placed (sold-out entries keep since/until) | 953 | 0 | - |
| no line out of season, not yet introduced or discontinued on its pickup date | 907 | 0 | - |
| mixed fields equal their stored source facts | 86 | 0 | - |
| line amounts, per-line taxes (half up), totals, earned points and redeemed allocations recomputed | 419 | 0 | - |
| lot expiry (end of the sixth month after posting), lot and ledger sums | 1282 | 0 | - |
| gift-card running balances and order debits recomputed | 338 | 0 | - |

Mixed fields checked: store weekly 10, price list sources 8, ingredients 46, calendar 22.

Stores open by 06:00 (reported, not a rule): mon 7 of 10 (OpenStreetMap share 0.322), sat 4 of 10 (OpenStreetMap share 0.303), sun 3 of 9 (OpenStreetMap share 0.264).

## Slice at 2025-06-30T20:00:00-06:00

Scope: slice of the evaluation dataset at 2025-06-30T20:00:00-06:00, generated by scripts/slice-seed.cjs --clock 2025-06-30T20:00:00-06:00 --out <temporary file> (not committed). Seed `generated in memory, not committed` (SHA-256 `903d62be1a79ee62005f1c949a8be85b071095428a09e75cf8fe5ae79f8ab554`, 620577 bytes), clock `2025-06-30T20:00:00-06:00`.

- Records Core loads (records(seed)): **681**; dated entries counted: 733 (activity 683, scheduled 50); order lines 260; App history entries 1064.
- App state (not in records(seed)): stores 10, calendar entries 34, closures 2, items 64, options 75, ingredients 101, seasons 8, price lists 4, menu changes 16.
- Global deduplicated distinct dates in the window: **162** (activity 119, scheduled 49). Earliest 2025-01-01, latest 2026-12-31; activity 2025-01-02 to 2025-06-30.
- Gaps: months without activity: 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12; longest run without activity: 3 days (2025-01-17 to 2025-01-19). Invalid dates: 0.
- December 4-31, 2026: 5 entries (calendar entry (date) 4, menu change (effective_on) 1); not allowed: none; activity after the clock: none.

| Type | Column | Entries | Mixed | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: |
| order (placed_at) | activity | 126 | 0 | 94 | 2025-01-02 | 2025-06-30 | 0 | 0 |
| points lot (posted_at) | activity | 143 | 0 | 101 | 2025-01-02 | 2025-06-30 | 0 | 0 |
| points ledger entry (posted_at) | activity | 257 | 0 | 102 | 2025-01-02 | 2025-06-30 | 0 | 0 |
| offer (issued_at) | activity | 24 | 0 | 24 | 2025-01-03 | 2025-06-13 | 0 | 0 |
| credit (issued_at) | activity | 1 | 0 | 1 | 2025-05-02 | 2025-05-02 | 0 | 0 |
| gift card (created_at) | activity | 1 | 0 | 1 | 2025-01-08 | 2025-01-08 | 0 | 0 |
| saved order (created_at) | activity | 6 | 0 | 6 | 2025-01-13 | 2025-06-03 | 0 | 0 |
| register purchase (at) | activity | 21 | 0 | 19 | 2025-01-02 | 2025-06-20 | 0 | 0 |
| card transaction (at) | activity | 102 | 0 | 70 | 2025-01-08 | 2025-06-25 | 0 | 0 |
| closure (from) | activity | 2 | 0 | 2 | 2025-03-18 | 2025-06-24 | 0 | 0 |
| calendar entry (date) | scheduled | 34 | 22 | 34 | 2025-01-01 | 2026-12-31 | 27 | 0 |
| menu change (effective_on) | scheduled | 16 | 0 | 15 | 2025-03-20 | 2026-12-14 | 13 | 0 |

Records per month (authoritative date):

| Month | order | points lot | points ledger entry | offer | credit | gift card | saved order | register purchase | card transaction | closure | calendar entry | menu change | Activity | Scheduled | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 17 | 18 | 34 | 4 | 0 | 1 | 1 | 3 | 8 | 0 | 2 | 0 | 86 | 2 | 2 | 86 |
| 2025-02 | 19 | 21 | 36 | 4 | 0 | 0 | 1 | 3 | 16 | 0 | 1 | 0 | 100 | 1 | 1 | 100 |
| 2025-03 | 23 | 26 | 50 | 4 | 0 | 0 | 1 | 4 | 20 | 1 | 0 | 1 | 129 | 1 | 0 | 130 |
| 2025-04 | 22 | 26 | 43 | 4 | 0 | 0 | 1 | 4 | 21 | 0 | 1 | 0 | 121 | 1 | 0 | 122 |
| 2025-05 | 23 | 27 | 52 | 4 | 1 | 0 | 1 | 4 | 22 | 0 | 2 | 1 | 134 | 3 | 1 | 136 |
| 2025-06 | 22 | 25 | 42 | 4 | 0 | 0 | 1 | 3 | 15 | 1 | 1 | 1 | 113 | 2 | 1 | 114 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 | 1 | 1 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 2 | 0 | 2 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 | 1 | 1 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 2 | 0 | 4 | 2 | 2 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 3 | 1 | 2 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 3 | 2 | 1 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 0 | 2 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 1 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 | 1 | 1 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 | 1 | 1 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 0 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 3 | 2 | 1 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 1 | 0 | 5 | 1 | 4 |

Partitions: stores 10 (mixed 10, synthetic 0); price lists 4 (mixed 4, synthetic 0); ingredients 101 (mixed 46, synthetic 55); calendar entries 34 (mixed 22, synthetic 12); allergen codes 9 (real); account records 681 (synthetic).

Weekday mix (orders by placed_at): mon 25, tue 19, wed 16, thu 28, fri 21, sat 7, sun 10. Hour mix (orders, local hour of placed_at): 06:00 2, 07:00 37, 08:00 34, 09:00 5, 10:00 3, 11:00 6, 12:00 9, 13:00 2, 14:00 10, 15:00 6, 16:00 2, 17:00 5, 18:00 3, 20:00 2.
Register purchases by weekday: mon 2, tue 7, wed 2, thu 5, fri 5, sat 0, sun 0. Office runs (an order with at least 3 labelled lines): 12, by weekday mon 1, tue 1, wed 0, thu 9, fri 1, sat 0, sun 0. Pickup timing: asap 108, scheduled 15, on_arrival 3. Order statuses: picked_up 120, cancelled 5, unclaimed 1.

Storyline: Not applicable: this seed ends at 2025-06-30T20:00:00-06:00, before the storyline months are complete. Orders per month: 2026-01..06 average 0, 2026-07..10 average 0, 2026-11 0. Office runs per month in 2026: 01 0, 02 0, 03 0, 04 0, 05 0, 06 0, 07 0, 08 0, 09 0, 10 0, 11 0, 12 0; first office run after June 2026: -. Points posted from 2026-07-01 (earned, bonus and positive adjustments): 0; lots posted from 2026-07-01 hold 0 at the clock. Expiries: none. Months without a redemption: none; from 2026-07-01, 0 points were redeemed on 0 orders.

History checks (scripts/check-dataset.cjs): **passed** (8/8).

| Check | Checked | Failed | First failures |
| --- | ---: | ---: | --- |
| seed schema and validateSeed at the clock | 681 | 0 | - |
| pickup inside store hours (asap: placement + 15 min; scheduled: window; on arrival: check-in) | 121 | 0 | - |
| no line sold out at its store when placed (sold-out entries keep since/until) | 260 | 0 | - |
| no line out of season, not yet introduced or discontinued on its pickup date | 246 | 0 | - |
| mixed fields equal their stored source facts | 86 | 0 | - |
| line amounts, per-line taxes (half up), totals, earned points and redeemed allocations recomputed | 126 | 0 | - |
| lot expiry (end of the sixth month after posting), lot and ledger sums | 400 | 0 | - |
| gift-card running balances and order debits recomputed | 102 | 0 | - |

Mixed fields checked: store weekly 10, price list sources 8, ingredients 46, calendar 22.

Stores open by 06:00 (reported, not a rule): mon 7 of 10 (OpenStreetMap share 0.322), sat 4 of 10 (OpenStreetMap share 0.303), sun 3 of 9 (OpenStreetMap share 0.264).

## Slice at 2026-01-15T20:00:00-07:00

Scope: slice of the evaluation dataset at 2026-01-15T20:00:00-07:00, generated by scripts/slice-seed.cjs --clock 2026-01-15T20:00:00-07:00 --out <temporary file> (not committed). Seed `generated in memory, not committed` (SHA-256 `d86b8359a6829c0e110d6621d2bd788ed6f8dffb4e521ec48b8fef0d63ca8b49`, 1132415 bytes), clock `2026-01-15T20:00:00-07:00`.

- Records Core loads (records(seed)): **1398**; dated entries counted: 1452 (activity 1401, scheduled 51); order lines 576; App history entries 2240.
- App state (not in records(seed)): stores 10, calendar entries 35, closures 3, items 64, options 75, ingredients 101, seasons 8, price lists 4, menu changes 16.
- Global deduplicated distinct dates in the window: **278** (activity 242, scheduled 49). Earliest 2025-01-01, latest 2026-12-31; activity 2025-01-02 to 2026-01-15.
- Gaps: months without activity: 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12; longest run without activity: 9 days (2025-07-19 to 2025-07-27). Invalid dates: 0.
- December 4-31, 2026: 5 entries (calendar entry (date) 4, menu change (effective_on) 1); not allowed: none; activity after the clock: none.

| Type | Column | Entries | Mixed | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: |
| order (placed_at) | activity | 261 | 0 | 192 | 2025-01-02 | 2026-01-15 | 0 | 0 |
| points lot (posted_at) | activity | 295 | 0 | 207 | 2025-01-02 | 2026-01-15 | 0 | 0 |
| points ledger entry (posted_at) | activity | 514 | 0 | 208 | 2025-01-02 | 2026-01-15 | 0 | 0 |
| offer (issued_at) | activity | 49 | 0 | 49 | 2025-01-03 | 2026-01-13 | 0 | 0 |
| credit (issued_at) | activity | 2 | 0 | 2 | 2025-05-02 | 2025-10-02 | 0 | 0 |
| eGift (received_at) | activity | 1 | 0 | 1 | 2025-12-09 | 2025-12-09 | 0 | 0 |
| gift card (created_at) | activity | 3 | 0 | 3 | 2025-01-08 | 2025-12-09 | 0 | 0 |
| saved order (created_at) | activity | 10 | 0 | 10 | 2025-01-13 | 2025-12-15 | 0 | 0 |
| register purchase (at) | activity | 44 | 0 | 40 | 2025-01-02 | 2026-01-09 | 0 | 0 |
| card transaction (at) | activity | 219 | 0 | 143 | 2025-01-08 | 2026-01-15 | 0 | 0 |
| closure (from) | activity | 3 | 0 | 3 | 2025-03-18 | 2025-11-13 | 0 | 0 |
| calendar entry (date) | scheduled | 35 | 22 | 34 | 2025-01-01 | 2026-12-31 | 16 | 0 |
| menu change (effective_on) | scheduled | 16 | 0 | 15 | 2025-03-20 | 2026-12-14 | 8 | 0 |

Records per month (authoritative date):

| Month | order | points lot | points ledger entry | offer | credit | eGift | gift card | saved order | register purchase | card transaction | closure | calendar entry | menu change | Activity | Scheduled | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 17 | 18 | 34 | 4 | 0 | 0 | 1 | 1 | 3 | 8 | 0 | 2 | 0 | 86 | 2 | 2 | 86 |
| 2025-02 | 19 | 21 | 36 | 4 | 0 | 0 | 0 | 1 | 3 | 16 | 0 | 1 | 0 | 100 | 1 | 1 | 100 |
| 2025-03 | 23 | 26 | 50 | 4 | 0 | 0 | 0 | 1 | 4 | 20 | 1 | 0 | 1 | 129 | 1 | 0 | 130 |
| 2025-04 | 22 | 26 | 43 | 4 | 0 | 0 | 0 | 1 | 4 | 21 | 0 | 1 | 0 | 121 | 1 | 0 | 122 |
| 2025-05 | 23 | 27 | 52 | 4 | 1 | 0 | 0 | 1 | 4 | 22 | 0 | 2 | 1 | 134 | 3 | 1 | 136 |
| 2025-06 | 22 | 25 | 42 | 4 | 0 | 0 | 0 | 1 | 3 | 15 | 1 | 1 | 1 | 113 | 2 | 1 | 114 |
| 2025-07 | 19 | 22 | 39 | 3 | 0 | 0 | 0 | 1 | 3 | 19 | 0 | 2 | 0 | 106 | 2 | 1 | 107 |
| 2025-08 | 21 | 24 | 49 | 4 | 0 | 0 | 1 | 0 | 4 | 17 | 0 | 0 | 2 | 120 | 2 | 0 | 122 |
| 2025-09 | 24 | 26 | 47 | 4 | 0 | 0 | 0 | 1 | 4 | 16 | 0 | 1 | 1 | 122 | 2 | 1 | 123 |
| 2025-10 | 24 | 27 | 40 | 4 | 1 | 0 | 0 | 1 | 4 | 23 | 0 | 2 | 0 | 124 | 2 | 1 | 125 |
| 2025-11 | 20 | 23 | 35 | 4 | 0 | 0 | 0 | 0 | 4 | 19 | 1 | 2 | 2 | 106 | 4 | 2 | 108 |
| 2025-12 | 19 | 21 | 29 | 4 | 0 | 1 | 1 | 1 | 3 | 17 | 0 | 4 | 0 | 96 | 4 | 1 | 99 |
| 2026-01 | 8 | 9 | 18 | 2 | 0 | 0 | 0 | 0 | 1 | 6 | 0 | 2 | 1 | 44 | 3 | 2 | 45 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 0 | 2 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 1 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 | 1 | 1 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 2 | 1 | 1 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 0 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 3 | 2 | 1 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 1 | 0 | 5 | 1 | 4 |

Partitions: stores 10 (mixed 10, synthetic 0); price lists 4 (mixed 4, synthetic 0); ingredients 101 (mixed 46, synthetic 55); calendar entries 35 (mixed 22, synthetic 13); allergen codes 9 (real); account records 1398 (synthetic).

Weekday mix (orders by placed_at): mon 48, tue 38, wed 32, thu 67, fri 42, sat 11, sun 23. Hour mix (orders, local hour of placed_at): 06:00 2, 07:00 71, 08:00 80, 09:00 10, 10:00 8, 11:00 12, 12:00 20, 13:00 6, 14:00 18, 15:00 14, 16:00 3, 17:00 7, 18:00 5, 19:00 2, 20:00 3.
Register purchases by weekday: mon 6, tue 14, wed 8, thu 6, fri 9, sat 1, sun 0. Office runs (an order with at least 3 labelled lines): 30, by weekday mon 2, tue 1, wed 1, thu 24, fri 2, sat 0, sun 0. Pickup timing: asap 212, scheduled 35, on_arrival 14. Order statuses: picked_up 248, cancelled 11, unclaimed 2.

Storyline: Not applicable: this seed ends at 2026-01-15T20:00:00-07:00, before the storyline months are complete. Orders per month: 2026-01..06 average 1.3, 2026-07..10 average 0, 2026-11 0. Office runs per month in 2026: 01 2, 02 0, 03 0, 04 0, 05 0, 06 0, 07 0, 08 0, 09 0, 10 0, 11 0, 12 0; first office run after June 2026: -. Points posted from 2026-07-01 (earned, bonus and positive adjustments): 0; lots posted from 2026-07-01 hold 0 at the clock. Expiries: none. Months without a redemption: 2025-10 to 2026-01; from 2026-07-01, 0 points were redeemed on 0 orders.

History checks (scripts/check-dataset.cjs): **passed** (8/8).

| Check | Checked | Failed | First failures |
| --- | ---: | ---: | --- |
| seed schema and validateSeed at the clock | 1398 | 0 | - |
| pickup inside store hours (asap: placement + 15 min; scheduled: window; on arrival: check-in) | 250 | 0 | - |
| no line sold out at its store when placed (sold-out entries keep since/until) | 576 | 0 | - |
| no line out of season, not yet introduced or discontinued on its pickup date | 550 | 0 | - |
| mixed fields equal their stored source facts | 86 | 0 | - |
| line amounts, per-line taxes (half up), totals, earned points and redeemed allocations recomputed | 261 | 0 | - |
| lot expiry (end of the sixth month after posting), lot and ledger sums | 809 | 0 | - |
| gift-card running balances and order debits recomputed | 219 | 0 | - |

Mixed fields checked: store weekly 10, price list sources 8, ingredients 46, calendar 22.

Stores open by 06:00 (reported, not a rule): mon 7 of 10 (OpenStreetMap share 0.322), sat 4 of 10 (OpenStreetMap share 0.303), sun 3 of 9 (OpenStreetMap share 0.264).

## Slice at 2026-07-01T20:00:00-06:00

Scope: slice of the evaluation dataset at 2026-07-01T20:00:00-06:00, generated by scripts/slice-seed.cjs --clock 2026-07-01T20:00:00-06:00 --out <temporary file> (not committed). Seed `generated in memory, not committed` (SHA-256 `ad7e3320e06c999411fc09fa79d7efde1032baef680d27c0b3c25ee4956dedc3`, 1660020 bytes), clock `2026-07-01T20:00:00-06:00`.

- Records Core loads (records(seed)): **2117**; dated entries counted: 2173 (activity 2122, scheduled 51); order lines 914; App history entries 3462.
- App state (not in records(seed)): stores 10, calendar entries 35, closures 5, items 64, options 75, ingredients 101, seasons 8, price lists 4, menu changes 16.
- Global deduplicated distinct dates in the window: **388** (activity 359, scheduled 49). Earliest 2025-01-01, latest 2026-12-31; activity 2025-01-02 to 2026-07-01.
- Gaps: months without activity: 2026-08, 2026-09, 2026-10, 2026-11, 2026-12; longest run without activity: 9 days (2025-07-19 to 2025-07-27). Invalid dates: 0.
- December 4-31, 2026: 5 entries (calendar entry (date) 4, menu change (effective_on) 1); not allowed: none; activity after the clock: none.

| Type | Column | Entries | Mixed | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: | ---: |
| order (placed_at) | activity | 401 | 0 | 294 | 2025-01-02 | 2026-07-01 | 0 | 0 |
| points lot (posted_at) | activity | 452 | 0 | 314 | 2025-01-02 | 2026-07-01 | 0 | 0 |
| points ledger entry (posted_at) | activity | 789 | 0 | 315 | 2025-01-02 | 2026-07-01 | 0 | 0 |
| offer (issued_at) | activity | 71 | 0 | 71 | 2025-01-03 | 2026-06-23 | 0 | 0 |
| credit (issued_at) | activity | 3 | 0 | 3 | 2025-05-02 | 2026-03-03 | 0 | 0 |
| eGift (received_at) | activity | 1 | 0 | 1 | 2025-12-09 | 2025-12-09 | 0 | 0 |
| gift card (created_at) | activity | 3 | 0 | 3 | 2025-01-08 | 2025-12-09 | 0 | 0 |
| saved order (created_at) | activity | 12 | 0 | 12 | 2025-01-13 | 2026-06-30 | 0 | 0 |
| register purchase (at) | activity | 62 | 0 | 58 | 2025-01-02 | 2026-06-18 | 0 | 0 |
| card transaction (at) | activity | 323 | 0 | 206 | 2025-01-08 | 2026-06-28 | 0 | 0 |
| closure (from) | activity | 5 | 0 | 5 | 2025-03-18 | 2026-05-12 | 0 | 0 |
| calendar entry (date) | scheduled | 35 | 22 | 34 | 2025-01-01 | 2026-12-31 | 10 | 0 |
| menu change (effective_on) | scheduled | 16 | 0 | 15 | 2025-03-20 | 2026-12-14 | 3 | 0 |

Records per month (authoritative date):

| Month | order | points lot | points ledger entry | offer | credit | eGift | gift card | saved order | register purchase | card transaction | closure | calendar entry | menu change | Activity | Scheduled | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 17 | 18 | 34 | 4 | 0 | 0 | 1 | 1 | 3 | 8 | 0 | 2 | 0 | 86 | 2 | 2 | 86 |
| 2025-02 | 19 | 21 | 36 | 4 | 0 | 0 | 0 | 1 | 3 | 16 | 0 | 1 | 0 | 100 | 1 | 1 | 100 |
| 2025-03 | 23 | 26 | 50 | 4 | 0 | 0 | 0 | 1 | 4 | 20 | 1 | 0 | 1 | 129 | 1 | 0 | 130 |
| 2025-04 | 22 | 26 | 43 | 4 | 0 | 0 | 0 | 1 | 4 | 21 | 0 | 1 | 0 | 121 | 1 | 0 | 122 |
| 2025-05 | 23 | 27 | 52 | 4 | 1 | 0 | 0 | 1 | 4 | 22 | 0 | 2 | 1 | 134 | 3 | 1 | 136 |
| 2025-06 | 22 | 25 | 42 | 4 | 0 | 0 | 0 | 1 | 3 | 15 | 1 | 1 | 1 | 113 | 2 | 1 | 114 |
| 2025-07 | 19 | 22 | 39 | 3 | 0 | 0 | 0 | 1 | 3 | 19 | 0 | 2 | 0 | 106 | 2 | 1 | 107 |
| 2025-08 | 21 | 24 | 49 | 4 | 0 | 0 | 1 | 0 | 4 | 17 | 0 | 0 | 2 | 120 | 2 | 0 | 122 |
| 2025-09 | 24 | 26 | 47 | 4 | 0 | 0 | 0 | 1 | 4 | 16 | 0 | 1 | 1 | 122 | 2 | 1 | 123 |
| 2025-10 | 24 | 27 | 40 | 4 | 1 | 0 | 0 | 1 | 4 | 23 | 0 | 2 | 0 | 124 | 2 | 1 | 125 |
| 2025-11 | 20 | 23 | 35 | 4 | 0 | 0 | 0 | 0 | 4 | 19 | 1 | 2 | 2 | 106 | 4 | 2 | 108 |
| 2025-12 | 19 | 21 | 29 | 4 | 0 | 1 | 1 | 1 | 3 | 17 | 0 | 4 | 0 | 96 | 4 | 1 | 99 |
| 2026-01 | 22 | 24 | 43 | 4 | 0 | 0 | 0 | 0 | 3 | 16 | 0 | 2 | 1 | 112 | 3 | 2 | 113 |
| 2026-02 | 25 | 28 | 48 | 4 | 0 | 0 | 0 | 1 | 3 | 9 | 1 | 1 | 1 | 119 | 2 | 1 | 120 |
| 2026-03 | 25 | 28 | 55 | 4 | 1 | 0 | 0 | 0 | 4 | 24 | 0 | 1 | 1 | 141 | 2 | 0 | 143 |
| 2026-04 | 23 | 26 | 42 | 4 | 0 | 0 | 0 | 0 | 3 | 21 | 0 | 0 | 1 | 119 | 1 | 0 | 120 |
| 2026-05 | 26 | 30 | 56 | 4 | 0 | 0 | 0 | 0 | 3 | 17 | 1 | 2 | 0 | 137 | 2 | 1 | 138 |
| 2026-06 | 26 | 29 | 48 | 4 | 0 | 0 | 0 | 1 | 3 | 23 | 0 | 1 | 1 | 134 | 2 | 1 | 135 |
| 2026-07 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 3 | 2 | 1 | 4 |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 0 | 2 | 1 | 1 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 1 | 0 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 1 | 0 | 3 | 2 | 1 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 1 | 0 | 5 | 1 | 4 |

Partitions: stores 10 (mixed 10, synthetic 0); price lists 4 (mixed 4, synthetic 0); ingredients 101 (mixed 46, synthetic 55); calendar entries 35 (mixed 22, synthetic 13); allergen codes 9 (real); account records 2117 (synthetic).

Weekday mix (orders by placed_at): mon 64, tue 64, wed 50, thu 103, fri 61, sat 23, sun 36. Hour mix (orders, local hour of placed_at): 06:00 3, 07:00 98, 08:00 135, 09:00 13, 10:00 15, 11:00 21, 12:00 26, 13:00 8, 14:00 28, 15:00 23, 16:00 6, 17:00 8, 18:00 9, 19:00 3, 20:00 5.
Register purchases by weekday: mon 10, tue 17, wed 13, thu 10, fri 10, sat 2, sun 0. Office runs (an order with at least 3 labelled lines): 52, by weekday mon 3, tue 1, wed 3, thu 42, fri 3, sat 0, sun 0. Pickup timing: asap 318, scheduled 58, on_arrival 25. Order statuses: picked_up 381, cancelled 17, unclaimed 3.

Storyline: Not applicable: this seed ends at 2026-07-01T20:00:00-06:00, before the storyline months are complete. Orders per month: 2026-01..06 average 24.5, 2026-07..10 average 0.3, 2026-11 0. Office runs per month in 2026: 01 3, 02 5, 03 3, 04 5, 05 3, 06 4, 07 1, 08 0, 09 0, 10 0, 11 0, 12 0; first office run after June 2026: 2026-07-01. Points posted from 2026-07-01 (earned, bonus and positive adjustments): 93; lots posted from 2026-07-01 hold 93 at the clock. Expiries: 13 entries, 402 points, on 2026-06-30, from lots posted in 2025-12. Months without a redemption: 2025-10 to 2026-02, 2026-06 to 2026-07; from 2026-07-01, 0 points were redeemed on 0 orders.

History checks (scripts/check-dataset.cjs): **passed** (8/8).

| Check | Checked | Failed | First failures |
| --- | ---: | ---: | --- |
| seed schema and validateSeed at the clock | 2117 | 0 | - |
| pickup inside store hours (asap: placement + 15 min; scheduled: window; on arrival: check-in) | 384 | 0 | - |
| no line sold out at its store when placed (sold-out entries keep since/until) | 914 | 0 | - |
| no line out of season, not yet introduced or discontinued on its pickup date | 868 | 0 | - |
| mixed fields equal their stored source facts | 86 | 0 | - |
| line amounts, per-line taxes (half up), totals, earned points and redeemed allocations recomputed | 401 | 0 | - |
| lot expiry (end of the sixth month after posting), lot and ledger sums | 1241 | 0 | - |
| gift-card running balances and order debits recomputed | 323 | 0 | - |

Mixed fields checked: store weekly 10, price list sources 8, ingredients 46, calendar 22.

Stores open by 06:00 (reported, not a rule): mon 7 of 10 (OpenStreetMap share 0.322), sat 4 of 10 (OpenStreetMap share 0.303), sun 3 of 9 (OpenStreetMap share 0.264).

## Across the seeds

Seeds: Default seed; Slice at 2025-06-30T20:00:00-06:00; Slice at 2026-01-15T20:00:00-07:00; Slice at 2026-07-01T20:00:00-06:00. Earliest date 2025-01-01, latest 2026-12-31; activity 2025-01-02 to 2026-12-03. Together they have activity in every month of 2025-01 to 2026-12.

## Source data

Real facts behind the mixed fields (data/sources/*.json; URLs, terms, retrieval dates and hashes inside each file and in contribution/dataset.json). They are reported apart: they are not loaded as records.

| File | Facts | Dated facts | Distinct dates | Earliest | Latest | Source | Licence | Retrieved | SHA-256 |
| --- | ---: | ---: | ---: | --- | --- | --- | --- | --- | --- |
| `apps/mochadillo/data/sources/fda-allergens.json` | 9 | 0 | 0 | - | - | fda-major-allergens | US-government-work (public domain) | 2026-12-02 | `ec592c9434771a34` |
| `apps/mochadillo/data/sources/opm-holidays.json` | 23 | 23 | 22 | 2025-01-01 | 2026-12-25 | opm-federal-holidays | US-government-work (public domain) | 2026-12-02 | `1fec1be012dff334` |
| `apps/mochadillo/data/sources/osm-hours.json` | 1 | 0 | 0 | - | - | osm-opening-hours | ODbL-1.0 | 2026-12-02 | `0da86b618bcc68d4` |
| `apps/mochadillo/data/sources/toast-prices.json` | 8 | 0 | 0 | - | - | toast-menu-price-monitor, toast-restaurant-trends-report | facts only (source pages copyrighted); the two search summaries are third-party text kept verbatim only to re-check their SHA-256, outside the MIT and CC0 grants | 2026-12-02 | `cadd03da07b8580a` |
| `apps/mochadillo/data/sources/usda-kcal.json` | 81 | 0 | 0 | - | - | usda-fdc | CC0-1.0 | 2026-12-02 | `6158750321c00d22` |
