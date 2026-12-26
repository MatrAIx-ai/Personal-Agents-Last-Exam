# LittleNest dataset coverage

Window 2025-01-01 through 2026-12-31; counting timezone `America/Los_Angeles`; seed built for and loaded with `virtual_now` `2026-11-15T09:00:00-08:00`. Attendance stops at the clock (last centre day 2026-11-13); December 2026 is represented by invoices issued ahead, community posts, closures and pending enrolments.

## Generated history against the seed

The full simulated history is generated locally by `scripts/generate-dataset.py` (deterministic, seed 346). One `env.load_seed` request is capped at 2 MiB, so the seed carries a documented selection of attendance and activities and every other kind whole. Seed size: **1,975,762 bytes** of the 2,097,152-byte cap.

| Record kind | Generated | In seed | Seed share | Label |
| --- | ---: | ---: | ---: | --- |
| classrooms | 8 | 8 | 100.0% | mixed (Title 22 ratios) |
| children | 164 | 164 | 100.0% | synthetic |
| enrolments | 164 | 164 | 100.0% | synthetic |
| classroom_assignments | 164 | 164 | 100.0% | synthetic |
| pickup_people | 295 | 295 | 100.0% | synthetic |
| pickup_authorisations | 280 | 280 | 100.0% | synthetic |
| attendance | 25,887 | 1,945 | 7.5% | synthetic |
| activities | 47,200 | 2,478 | 5.2% | synthetic |
| health_notes | 598 | 598 | 100.0% | synthetic |
| invoices | 2,450 | 2,450 | 100.0% | synthetic |
| closures | 25 | 25 | 100.0% | synthetic |
| community_posts | 96 | 96 | 100.0% | synthetic |
| menu_items | 37 | 37 | 100.0% | mixed (USDA/CACFP) |
| pickup_attempts | 0 | 0 | — | synthetic |
| notifications | 0 | 0 | — | synthetic |
| centre (singleton) | 1 | 1 | 100% | mixed (directory provider facts, anonymised) |

Generated total **77,369** records; seed total **8,705** records (8,705 labels, one per seed record). Proposal estimates were attendance ~29,300, activities ~58,600, health notes ~600, invoices ~2,880, closures ~24 and community posts ~96. Actual generated attendance (25,887) and activities (47,200) are below those estimates because enrolment ramps up from January 2025 rather than starting at 120 children, and the feed averages about 1.8 records per present child-day in the generated history; invoices (2,450) follow actual enrolment spells rather than 120 children × 24 months. Health notes (598), closures (25) and posts (96) match the proposal scale. These are reported as actuals, not rounded up to the estimates.

Seed selection: first centre day of each month before 2026-11 (attendance plus lunch records), then recent centre days backwards from 2026-11-13 with attendance and the full feed, then additional earlier days while the 1,980,000-byte generator budget remains; null fields stripped. Selected earlier/recent days: 2025-01-08, 2025-01-10, 2025-01-13, 2025-01-14, 2025-01-15, 2025-01-16, 2025-02-03, 2025-03-03, 2025-04-01, 2025-05-01, 2025-06-02, 2025-07-01, 2025-08-01, 2025-09-02, 2025-10-01, 2025-11-03, 2025-12-01, 2026-01-02, 2026-02-02, 2026-03-02, 2026-04-01, 2026-05-01, 2026-06-01, 2026-07-01, 2026-08-03, 2026-09-01, 2026-10-01, 2026-10-30, 2026-11-02, 2026-11-03, 2026-11-04, 2026-11-05, 2026-11-06, 2026-11-09, 2026-11-10, 2026-11-11, 2026-11-12, 2026-11-13.

## By month

| Month | Attendance generated | Attendance in seed | Activities generated | Activities in seed | Invoices in seed | Health notes in seed | Posts in seed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 75 | 13 | 140 | 11 | 16 | 7 | 4 |
| 2025-02 | 288 | 11 | 534 | 9 | 39 | 6 | 4 |
| 2025-03 | 552 | 22 | 1,004 | 20 | 57 | 13 | 4 |
| 2025-04 | 783 | 32 | 1,418 | 27 | 73 | 23 | 4 |
| 2025-05 | 990 | 40 | 1,818 | 37 | 93 | 24 | 4 |
| 2025-06 | 1,177 | 55 | 2,176 | 49 | 101 | 40 | 4 |
| 2025-07 | 1,357 | 53 | 2,464 | 44 | 113 | 33 | 4 |
| 2025-08 | 1,358 | 66 | 2,474 | 60 | 117 | 36 | 4 |
| 2025-09 | 1,383 | 63 | 2,482 | 56 | 118 | 30 | 4 |
| 2025-10 | 1,518 | 68 | 2,782 | 63 | 117 | 34 | 4 |
| 2025-11 | 1,183 | 68 | 2,162 | 61 | 118 | 28 | 4 |
| 2025-12 | 1,267 | 66 | 2,332 | 61 | 113 | 28 | 4 |
| 2026-01 | 1,238 | 63 | 2,246 | 50 | 113 | 29 | 4 |
| 2026-02 | 1,156 | 62 | 2,102 | 59 | 108 | 19 | 4 |
| 2026-03 | 1,308 | 61 | 2,408 | 58 | 109 | 30 | 4 |
| 2026-04 | 1,310 | 59 | 2,406 | 58 | 107 | 25 | 4 |
| 2026-05 | 1,223 | 61 | 2,216 | 58 | 113 | 20 | 4 |
| 2026-06 | 1,368 | 64 | 2,490 | 58 | 112 | 26 | 4 |
| 2026-07 | 1,371 | 65 | 2,454 | 56 | 114 | 38 | 4 |
| 2026-08 | 1,359 | 64 | 2,494 | 59 | 117 | 25 | 4 |
| 2026-09 | 1,428 | 64 | 2,578 | 55 | 119 | 27 | 4 |
| 2026-10 | 1,507 | 137 | 2,746 | 195 | 123 | 38 | 4 |
| 2026-11 | 688 | 688 | 1,274 | 1,274 | 120 | 19 | 4 |
| 2026-12 | 0 | 0 | 0 | 0 | 120 | 0 | 4 |

Every month 2025-01 through 2026-11 is represented in seed attendance and activities; 2026-12 has invoices and posts but no attendance, because attendance stops at the clock.

## Sources and labels

Labels: 46 mixed, 0 filled, 8,659 synthetic, 0 real. No record is labelled `real` outright: the public surroundings are `mixed` because each carries named invented fields (centre name/address/days/capacity/part-time places; room names/tuition; menu photo stand-ins). Earlier months of the centre surroundings are filled in from the facts collected 2026-12-26 — the same hours, ages, ratios and menu apply across the window — and that filling is stated here and in `record-kinds.md` rather than relabelling private records.

| Source ID | Kind | Seed records labelled | Collected |
| --- | --- | ---: | --- |
| brightwheel-directory-provider | collected | 1 | 2026-12-26T09:40:00-08:00 |
| california-title22-ratios | collected | 8 | 2026-12-26T09:40:00-08:00 |
| usda-cacfp-menu | collected | 37 | 2026-12-26T09:40:00-08:00 |
| wikimedia-commons-pictures | reused | 0 | 2026-12-26T10:00:00-08:00 |
| synthetic-generator | synthetic | 8,659 | — |

Raw pages stay on the contributor's machine. Page SHA-256 values are in the mixed labels: provider page `1bde4b02…a1c9` (171,090 bytes), licensing page `fcff16c7…a36b5` (196,495 bytes), menu page `dab2f54b…2483` (284,481 bytes), communication page `24da8c5d…64f4` (305,422 bytes), all collected 2026-12-26. The 48 feed photographs are a separate reused source credited per picture in `assets/pictures-manifest.json`; they label no seed record directly because the photograph is a stand-in field on synthetic activity records and mixed menu items.

## Temporal consistency (seed)

- attendance before enrolment start: **0**
- attendance on a closure day: **0**
- recent activity for a child not present that day: **0**
- activity on a closure day: **0**
- health note on a closure day: **5**
- overlapping invoice periods for one child: **0**
- invoices without a due date: **0**
- seed room-days scheduled above capacity 12: **0**
- seeded meals conflicting with a child allergy note: **0**

The same checks run in `tests/business.test.cjs` (history-loading test). Full-history room capacity is enforced by the generator's schedule balancing; the seed check above is the independently reproducible part.

## Repetition

- Activity records: 2,478 seed records, 25 titles, 42 distinct detail strings. Detail text is templated by meal/activity kind (for example "Ate <food> at lunch"); variation comes from the child, room, date, food and photograph combination, not from unique prose per record. This is stated plainly rather than claimed as hand-written variation.
- Community posts: 96 records, 25 distinct bodies, 37 distinct titles across 24 months and 4 kinds.
- Health notes: 598 records, 15 distinct note strings across allergy, illness, medical and observation kinds.
- No two seed records share an identical body once IDs are excluded; the asset-bundle duplicate-record check (`duplicate_records: reject`) passes in `app:verify`.
