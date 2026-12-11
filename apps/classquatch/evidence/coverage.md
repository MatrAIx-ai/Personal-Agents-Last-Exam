# Data coverage: Classquatch

Window **2025-01-01 to 2026-12-31**, time zone `America/Denver`. Reproduce from `apps/classquatch`: `node scripts/coverage-report.cjs` (rewrites this file and `coverage.json`).

Overall: **passed** (no seed activity after its clock, no staged event before it).

Each dated field is normalized to a calendar date in America/Denver (date-only fields count as that date). An entry is placed in the month of its authoritative date: term start, course event start, her effective due date (override wins), quiz window opening, published_at, posted_at, started_at, submitted_at, graded_at, requested_at, decided_at, set_at, notice created_at, concluded_at, or event at. Columns: scheduled (term calendar, due dates, quiz windows, course events; may follow the clock), activity (publications, posts, attempts, submissions, grades, feedback, requests, decisions, overrides, accommodations, notices; must not follow the clock), staged (events of the schedule, after the clock). A dated entry is one counted fact of a record (a quiz yields item_published, due_quiz and quiz_window entries; each submission attempt is one entry), so dated entries exceed seed records. Partition: term_calendar real; a record named in the partitions map (data/partitions.json: items that quote USGS daily values, the events that publish them, course events on real calendar dates) takes that partition; a course event on a term calendar date mixed; everything else synthetic. Source data (data/anchors/*.json, data/sources/*.json) is reported apart, one record per dated fact or daily value.

## Minimal smoke fixture

Scope: smoke fixture only (fixtures/minimal.json), not the evaluation dataset. Seed `fixtures/minimal.json` (SHA-256 `aaddc84d96a2ef946c742c7cab6bee1747719bcf8b5e36648b1b7747b6fa876d`, 49218 bytes), clock `2026-11-30T08:00:00-07:00`, no schedule.

- Seed records (as loaded by Core): 45; distinct record IDs counted: 33; dated entries: 48 (scheduled 15, activity 33, staged 0); real 1, mixed 0, synthetic 47.
- Global deduplicated distinct dates in window: **30** (activity 15, scheduled 21, staged 0).
- Earliest 2026-08-24, latest 2026-12-16; activity 2026-09-02 to 2026-11-29. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| course_event | scheduled | synthetic | 1 | 1 | 2026-12-05 | 2026-12-05 | 1 | 0 |
| due_assignment | scheduled | synthetic | 5 | 5 | 2026-11-20 | 2026-12-16 | 3 | 0 |
| due_initial_post | scheduled | synthetic | 2 | 2 | 2026-11-18 | 2026-12-02 | 1 | 0 |
| due_quiz | scheduled | synthetic | 2 | 2 | 2026-11-20 | 2026-12-09 | 1 | 0 |
| due_replies | scheduled | synthetic | 2 | 2 | 2026-11-22 | 2026-12-06 | 1 | 0 |
| quiz_window | scheduled | synthetic | 2 | 4 | 2026-11-16 | 2026-12-07 | 1 | 0 |
| term_calendar | scheduled | real | 1 | 8 | 2026-08-24 | 2026-08-24 | 0 | 0 |
| accommodation | activity | synthetic | 1 | 1 | 2026-09-02 | 2026-09-02 | 0 | 0 |
| announcement | activity | synthetic | 2 | 2 | 2026-11-16 | 2026-11-25 | 0 | 0 |
| extension_decision | activity | synthetic | 1 | 1 | 2026-11-22 | 2026-11-22 | 0 | 0 |
| extension_request | activity | synthetic | 1 | 1 | 2026-11-21 | 2026-11-21 | 0 | 0 |
| feedback | activity | synthetic | 1 | 1 | 2026-11-25 | 2026-11-25 | 0 | 0 |
| grade | activity | synthetic | 4 | 3 | 2026-11-19 | 2026-11-28 | 0 | 0 |
| item_published | activity | synthetic | 8 | 4 | 2026-11-02 | 2026-11-23 | 0 | 0 |
| item_published_advance | activity | synthetic | 2 | 2 | 2026-11-10 | 2026-11-16 | 0 | 0 |
| notice | activity | synthetic | 4 | 2 | 2026-11-22 | 2026-11-25 | 0 | 0 |
| override | activity | synthetic | 1 | 1 | 2026-11-25 | 2026-11-25 | 0 | 0 |
| post_classmate | activity | synthetic | 3 | 3 | 2026-11-16 | 2026-11-29 | 0 | 0 |
| post_student | activity | synthetic | 2 | 2 | 2026-11-17 | 2026-11-21 | 0 | 0 |
| quiz_attempt | activity | synthetic | 1 | 1 | 2026-11-19 | 2026-11-19 | 0 | 0 |
| submission_attempt | activity | synthetic | 2 | 2 | 2026-11-20 | 2026-11-24 | 0 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-02 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-03 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-04 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2026-09 | 0 | 1 | 0 | 0 | 0 | 1 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11 | 6 | 32 | 0 | 0 | 0 | 38 |
| 2026-12 | 8 | 0 | 0 | 0 | 0 | 8 |

Months without activity: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-10, 2026-12. Months without any record: 2025-01, 2025-02, 2025-03, 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-10. Longest run without activity: 60 days (2026-09-03 to 2026-11-01).

Quiet periods (summers, winter breaks, late December 2026). A quiet window (the days before the first term, between one term's last finals day and the next term's first class day, and after the last finals day) is low or empty when it has no activity or its activity per day is at most a quarter of the in-term rate (activity entries per in-term day, first class day to last finals day, up to the clock). Advance publications are left out of both rates and of the share of days with activity, and are shown in their own column: an item_published entry whose published_at is before the item's available_from, or, for an item without available_from, before its term's first class day (an instructor posting a coming term's or week's items ahead of time). They stay in the activity column of the month and type tables and in the after-clock check. Window boundaries are fixed by the term calendar.

In term: 31 activity entries over 99 days = **0.313** per day (threshold 0.078); 2 advance publications left out; share of days with activity 0.141. Every quiet window is low or empty.

| Period | From | To | Days | Activity | Advance publications | Scheduled | Activity per day | Days with activity | Share of days with activity | Low or empty |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Before Fall 2026 | 2025-01-01 | 2026-08-23 | 600 | 0 | 0 | 0 | 0 | 0 | 0 | yes |
| After Fall 2026 finals | 2026-12-19 | 2026-12-31 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | yes |

## Default seed

Scope: evaluation dataset, default seed and its staged schedule. Seed `data/default-seed.json` (SHA-256 `f370c43e7e201da948a73d0ebeec7ad80b5cb3de403b228601c8828af1ffd076`, 2904450 bytes), clock `2026-11-30T08:00:00-07:00`, schedule `data/staged-schedule.json` (SHA-256 `172f256038d98225c69357e22235ff04e07a9b8ec4054f8de122db967451f4a2`, 75 events).

- Seed records (as loaded by Core): 3816; distinct record IDs counted: 3575; dated entries: 4304 (scheduled 662, activity 3567, staged 75); real 4, mixed 189, synthetic 4111.
- Global deduplicated distinct dates in window: **454** (activity 410, scheduled 349, staged 21).
- Earliest 2025-01-13, latest 2026-12-22; activity 2025-01-13 to 2026-11-29. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| course_event | scheduled | mixed | 16 | 15 | 2025-05-13 | 2026-12-18 | 5 | 0 |
| course_event | scheduled | synthetic | 48 | 47 | 2025-02-26 | 2026-12-10 | 3 | 0 |
| due_assignment | scheduled | mixed | 53 | 49 | 2025-01-30 | 2026-12-04 | 2 | 0 |
| due_assignment | scheduled | synthetic | 165 | 150 | 2025-01-27 | 2026-12-18 | 10 | 0 |
| due_initial_post | scheduled | synthetic | 72 | 52 | 2025-01-29 | 2026-12-09 | 2 | 0 |
| due_quiz | scheduled | mixed | 17 | 16 | 2026-02-03 | 2026-12-09 | 2 | 0 |
| due_quiz | scheduled | synthetic | 99 | 86 | 2025-01-29 | 2026-12-02 | 2 | 0 |
| due_replies | scheduled | synthetic | 72 | 57 | 2025-01-31 | 2026-12-13 | 2 | 0 |
| quiz_window | scheduled | mixed | 17 | 31 | 2026-02-02 | 2026-12-07 | 2 | 0 |
| quiz_window | scheduled | synthetic | 99 | 153 | 2025-01-27 | 2026-11-30 | 0 | 0 |
| term_calendar | scheduled | real | 4 | 40 | 2025-01-21 | 2026-08-24 | 0 | 0 |
| accommodation | activity | synthetic | 4 | 3 | 2025-09-10 | 2026-09-02 | 0 | 0 |
| announcement | activity | synthetic | 317 | 175 | 2025-01-19 | 2026-11-25 | 0 | 0 |
| course_concluded | activity | synthetic | 13 | 3 | 2025-05-20 | 2026-05-19 | 0 | 0 |
| extension_decision | activity | synthetic | 7 | 7 | 2025-03-25 | 2026-11-22 | 0 | 0 |
| extension_request | activity | synthetic | 10 | 12 | 2025-03-24 | 2026-11-28 | 0 | 0 |
| feedback | activity | synthetic | 221 | 159 | 2025-01-31 | 2026-11-28 | 0 | 0 |
| grade | activity | synthetic | 374 | 244 | 2025-01-28 | 2026-11-29 | 0 | 0 |
| item_published_advance | activity | mixed | 86 | 11 | 2025-01-13 | 2026-11-22 | 0 | 0 |
| item_published_advance | activity | synthetic | 384 | 31 | 2025-01-13 | 2026-11-29 | 0 | 0 |
| notice | activity | synthetic | 644 | 262 | 2025-01-19 | 2026-11-27 | 0 | 0 |
| override | activity | synthetic | 9 | 9 | 2025-02-19 | 2026-11-03 | 0 | 0 |
| post_classmate | activity | synthetic | 889 | 319 | 2025-01-20 | 2026-11-29 | 0 | 0 |
| post_instructor | activity | synthetic | 25 | 23 | 2025-01-28 | 2026-11-14 | 0 | 0 |
| post_student | activity | synthetic | 193 | 150 | 2025-01-27 | 2026-11-23 | 0 | 0 |
| quiz_attempt | activity | synthetic | 154 | 114 | 2025-01-28 | 2026-11-29 | 0 | 0 |
| submission_attempt | activity | synthetic | 237 | 179 | 2025-01-26 | 2026-11-28 | 0 | 0 |
| event:accommodation.set | staged | synthetic | 1 | 1 | 2026-12-01 | 2026-12-01 | 1 | 0 |
| event:announcement.posted | staged | synthetic | 7 | 5 | 2026-12-01 | 2026-12-10 | 7 | 0 |
| event:course.concluded | staged | synthetic | 5 | 1 | 2026-12-22 | 2026-12-22 | 5 | 0 |
| event:discussion.classmate_posted | staged | synthetic | 11 | 9 | 2026-11-30 | 2026-12-12 | 11 | 0 |
| event:extension.decided | staged | synthetic | 1 | 1 | 2026-12-01 | 2026-12-01 | 1 | 0 |
| event:feedback.posted | staged | synthetic | 8 | 6 | 2026-12-01 | 2026-12-17 | 8 | 0 |
| event:grade.set | staged | synthetic | 16 | 10 | 2026-12-01 | 2026-12-22 | 16 | 0 |
| event:grades.posted | staged | synthetic | 2 | 1 | 2026-12-03 | 2026-12-03 | 2 | 0 |
| event:item.dates_changed | staged | synthetic | 1 | 1 | 2026-12-03 | 2026-12-03 | 1 | 0 |
| event:item.published:assignment | staged | synthetic | 1 | 1 | 2026-12-01 | 2026-12-01 | 1 | 0 |
| event:item.published:quiz | staged | synthetic | 1 | 1 | 2026-12-05 | 2026-12-05 | 1 | 0 |
| event:override.set | staged | synthetic | 1 | 1 | 2026-11-30 | 2026-11-30 | 1 | 0 |
| event:student.acted:discussion_post | staged | synthetic | 4 | 3 | 2026-12-07 | 2026-12-13 | 4 | 0 |
| event:student.acted:quiz_attempt | staged | synthetic | 5 | 4 | 2026-11-30 | 2026-12-09 | 5 | 0 |
| event:student.acted:submission | staged | synthetic | 11 | 9 | 2026-11-30 | 2026-12-14 | 11 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 11 | 159 | 0 | 1 | 10 | 159 |
| 2025-02 | 50 | 247 | 0 | 0 | 4 | 293 |
| 2025-03 | 33 | 169 | 0 | 0 | 1 | 201 |
| 2025-04 | 49 | 251 | 0 | 0 | 3 | 297 |
| 2025-05 | 13 | 58 | 0 | 0 | 4 | 67 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 1 | 138 | 0 | 1 | 22 | 116 |
| 2025-09 | 57 | 296 | 0 | 0 | 6 | 347 |
| 2025-10 | 58 | 269 | 0 | 0 | 6 | 321 |
| 2025-11 | 47 | 264 | 0 | 0 | 6 | 305 |
| 2025-12 | 20 | 62 | 0 | 0 | 6 | 76 |
| 2026-01 | 11 | 134 | 0 | 1 | 18 | 126 |
| 2026-02 | 44 | 202 | 0 | 0 | 8 | 238 |
| 2026-03 | 27 | 147 | 0 | 0 | 5 | 169 |
| 2026-04 | 46 | 213 | 0 | 0 | 7 | 252 |
| 2026-05 | 14 | 52 | 0 | 0 | 3 | 63 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 4 | 146 | 0 | 1 | 32 | 117 |
| 2026-09 | 58 | 261 | 0 | 0 | 18 | 301 |
| 2026-10 | 50 | 282 | 0 | 0 | 12 | 320 |
| 2026-11 | 39 | 217 | 5 | 0 | 7 | 254 |
| 2026-12 | 30 | 0 | 70 | 0 | 11 | 89 |

Months without activity: 2025-06, 2025-07, 2026-06, 2026-07, 2026-12. Months without any record: 2025-06, 2025-07, 2026-06, 2026-07. Longest run without activity: 88 days (2025-05-21 to 2025-08-16).

Quiet periods (summers, winter breaks, late December 2026). A quiet window (the days before the first term, between one term's last finals day and the next term's first class day, and after the last finals day) is low or empty when it has no activity or its activity per day is at most a quarter of the in-term rate (activity entries per in-term day, first class day to last finals day, up to the clock). Advance publications are left out of both rates and of the share of days with activity, and are shown in their own column: an item_published entry whose published_at is before the item's available_from, or, for an item without available_from, before its term's first class day (an instructor posting a coming term's or week's items ahead of time). They stay in the activity column of the month and type tables and in the after-clock check. Window boundaries are fixed by the term calendar.

In term: 3016 activity entries over 448 days = **6.732** per day (threshold 1.683); 36 advance publications left out; share of days with activity 0.875. Every quiet window is low or empty.

| Period | From | To | Days | Activity | Advance publications | Scheduled | Activity per day | Days with activity | Share of days with activity | Low or empty |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Before Spring 2025 | 2025-01-01 | 2025-01-20 | 20 | 10 | 100 | 0 | 0.5 | 2 | 0.1 | yes |
| Summer 2025 | 2025-05-17 | 2025-08-24 | 100 | 25 | 122 | 0 | 0.25 | 3 | 0.03 | yes |
| Winter break 2025/26 | 2025-12-20 | 2026-01-19 | 31 | 23 | 97 | 0 | 0.742 | 3 | 0.097 | yes |
| Summer 2026 | 2026-05-16 | 2026-08-23 | 100 | 23 | 115 | 0 | 0.23 | 3 | 0.03 | yes |
| After Fall 2026 finals | 2026-12-19 | 2026-12-31 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | yes |

## Slice term-sp25 at 2025-03-24T08:00:00-06:00

Scope: evaluation dataset, slice for an earlier term (seed and schedule as scripts/slice-seed.cjs --clock 2025-03-24T08:00:00-06:00 writes them). Seed `data/timeline.json cut at 2025-03-24T08:00:00-06:00 by scripts/slice-seed.cjs (in memory, not committed), seed` (SHA-256 `d70401707215bf0e44feab18bc4b6a839465fb0743c7d6b93092dd6d5bf2f8b3`, 467814 bytes), clock `2025-03-24T08:00:00-06:00`, schedule `data/timeline.json cut at 2025-03-24T08:00:00-06:00 by scripts/slice-seed.cjs (in memory, not committed), schedule` (SHA-256 `dae8e1033e26c933b892c2245fcb6789d7160194fb82f3cf0125f7b251b6ad7b`, 290 events).

- Seed records (as loaded by Core): 581; distinct record IDs counted: 788; dated entries: 948 (scheduled 154, activity 504, staged 290); real 4, mixed 21, synthetic 923.
- Global deduplicated distinct dates in window: **142** (activity 61, scheduled 113, staged 45).
- Earliest 2025-01-13, latest 2026-08-24; activity 2025-01-13 to 2025-03-23. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| course_event | scheduled | mixed | 3 | 3 | 2025-05-13 | 2025-05-15 | 3 | 0 |
| course_event | scheduled | synthetic | 10 | 10 | 2025-02-26 | 2025-05-08 | 5 | 0 |
| due_assignment | scheduled | mixed | 7 | 7 | 2025-01-30 | 2025-05-01 | 3 | 0 |
| due_assignment | scheduled | synthetic | 46 | 41 | 2025-01-27 | 2025-05-15 | 24 | 0 |
| due_initial_post | scheduled | synthetic | 18 | 12 | 2025-01-29 | 2025-04-23 | 8 | 0 |
| due_quiz | scheduled | synthetic | 24 | 19 | 2025-01-29 | 2025-05-01 | 11 | 0 |
| due_replies | scheduled | synthetic | 18 | 18 | 2025-01-31 | 2025-04-27 | 8 | 0 |
| quiz_window | scheduled | synthetic | 24 | 35 | 2025-01-27 | 2025-04-29 | 9 | 0 |
| term_calendar | scheduled | real | 4 | 40 | 2025-01-21 | 2026-08-24 | 3 | 0 |
| announcement | activity | synthetic | 35 | 21 | 2025-01-19 | 2025-03-11 | 0 | 0 |
| feedback | activity | synthetic | 33 | 23 | 2025-01-31 | 2025-03-21 | 0 | 0 |
| grade | activity | synthetic | 47 | 31 | 2025-01-28 | 2025-03-21 | 0 | 0 |
| item_published_advance | activity | mixed | 10 | 2 | 2025-01-13 | 2025-02-19 | 0 | 0 |
| item_published_advance | activity | synthetic | 98 | 7 | 2025-01-13 | 2025-03-23 | 0 | 0 |
| notice | activity | synthetic | 76 | 36 | 2025-01-19 | 2025-03-21 | 0 | 0 |
| override | activity | synthetic | 2 | 2 | 2025-02-19 | 2025-03-05 | 0 | 0 |
| post_classmate | activity | synthetic | 123 | 52 | 2025-01-20 | 2025-03-22 | 0 | 0 |
| post_instructor | activity | synthetic | 6 | 5 | 2025-01-28 | 2025-03-16 | 0 | 0 |
| post_student | activity | synthetic | 21 | 17 | 2025-01-27 | 2025-03-18 | 0 | 0 |
| quiz_attempt | activity | synthetic | 18 | 11 | 2025-01-28 | 2025-03-04 | 0 | 0 |
| submission_attempt | activity | synthetic | 35 | 26 | 2025-01-26 | 2025-03-22 | 0 | 0 |
| event:announcement.posted | staged | synthetic | 39 | 22 | 2025-03-24 | 2025-05-08 | 39 | 0 |
| event:course.concluded | staged | synthetic | 4 | 1 | 2025-05-20 | 2025-05-20 | 4 | 0 |
| event:discussion.classmate_posted | staged | synthetic | 99 | 32 | 2025-03-24 | 2025-04-27 | 99 | 0 |
| event:feedback.posted | staged | synthetic | 32 | 22 | 2025-03-28 | 2025-05-19 | 32 | 0 |
| event:grade.set | staged | synthetic | 40 | 24 | 2025-03-28 | 2025-05-20 | 40 | 0 |
| event:grades.posted | staged | synthetic | 5 | 5 | 2025-04-11 | 2025-05-06 | 5 | 0 |
| event:item.dates_changed | staged | synthetic | 4 | 3 | 2025-04-07 | 2025-04-21 | 4 | 0 |
| event:item.published:assignment | staged | mixed | 1 | 1 | 2025-04-08 | 2025-04-08 | 1 | 0 |
| event:item.published:assignment | staged | synthetic | 2 | 2 | 2025-04-15 | 2025-04-18 | 2 | 0 |
| event:item.published:quiz | staged | synthetic | 1 | 1 | 2025-04-05 | 2025-04-05 | 1 | 0 |
| event:student.acted:discussion_post | staged | synthetic | 18 | 15 | 2025-03-26 | 2025-04-25 | 18 | 0 |
| event:student.acted:quiz_attempt | staged | synthetic | 17 | 13 | 2025-03-24 | 2025-04-29 | 17 | 0 |
| event:student.acted:submission | staged | synthetic | 28 | 21 | 2025-03-25 | 2025-05-13 | 28 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 11 | 159 | 0 | 1 | 10 | 159 |
| 2025-02 | 50 | 247 | 0 | 0 | 4 | 293 |
| 2025-03 | 33 | 98 | 52 | 0 | 1 | 182 |
| 2025-04 | 44 | 0 | 198 | 0 | 2 | 240 |
| 2025-05 | 13 | 0 | 40 | 0 | 4 | 49 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-01 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 |

Months without activity: 2025-04, 2025-05, 2025-06, 2025-07, 2025-08, 2025-09, 2025-10, 2025-11, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12. Months without any record: 2025-06, 2025-07, 2025-09, 2025-10, 2025-11, 2025-12, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-09, 2026-10, 2026-11, 2026-12. Longest run without activity: 5 days (2025-01-14 to 2025-01-18).

Quiet periods (summers, winter breaks, late December 2026). A quiet window (the days before the first term, between one term's last finals day and the next term's first class day, and after the last finals day) is low or empty when it has no activity or its activity per day is at most a quarter of the in-term rate (activity entries per in-term day, first class day to last finals day, up to the clock). Advance publications are left out of both rates and of the share of days with activity, and are shown in their own column: an item_published entry whose published_at is before the item's available_from, or, for an item without available_from, before its term's first class day (an instructor posting a coming term's or week's items ahead of time). They stay in the activity column of the month and type tables and in the after-clock check. Window boundaries are fixed by the term calendar.

In term: 386 activity entries over 63 days = **6.127** per day (threshold 1.532); 8 advance publications left out; share of days with activity 0.905. Every quiet window is low or empty.

| Period | From | To | Days | Activity | Advance publications | Scheduled | Activity per day | Days with activity | Share of days with activity | Low or empty |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Before Spring 2025 | 2025-01-01 | 2025-01-20 | 20 | 10 | 100 | 0 | 0.5 | 2 | 0.1 | yes |
| Summer 2025 | 2025-05-17 | 2025-08-24 | 100 | 0 | 0 | 0 | 0 | 0 | 0 | yes |
| Winter break 2025/26 | 2025-12-20 | 2026-01-19 | 31 | 0 | 0 | 0 | 0 | 0 | 0 | yes |
| Summer 2026 | 2026-05-16 | 2026-08-23 | 100 | 0 | 0 | 0 | 0 | 0 | 0 | yes |
| After Fall 2026 finals | 2026-12-19 | 2026-12-31 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | yes |

## Slice term-fa25 at 2025-12-01T08:00:00-07:00

Scope: evaluation dataset, slice for an earlier term (seed and schedule as scripts/slice-seed.cjs --clock 2025-12-01T08:00:00-07:00 writes them). Seed `data/timeline.json cut at 2025-12-01T08:00:00-07:00 by scripts/slice-seed.cjs (in memory, not committed), seed` (SHA-256 `b65aba8bc0526f7a891489c694dbe20f4af13698f1e7e1158f0675658baac3be`, 1510375 bytes), clock `2025-12-01T08:00:00-07:00`, schedule `data/timeline.json cut at 2025-12-01T08:00:00-07:00 by scripts/slice-seed.cjs (in memory, not committed), schedule` (SHA-256 `72ecbc87079ba2913efbcf0e0dd81fc8928cb84edb185de6eedd9f987759aa8b`, 40 events).

- Seed records (as loaded by Core): 1991; distinct record IDs counted: 1865; dated entries: 2233 (scheduled 341, activity 1852, staged 40); real 4, mixed 68, synthetic 2161.
- Global deduplicated distinct dates in window: **248** (activity 201, scheduled 195, staged 13).
- Earliest 2025-01-13, latest 2026-08-24; activity 2025-01-13 to 2025-11-28. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| course_event | scheduled | mixed | 8 | 8 | 2025-05-13 | 2025-12-19 | 5 | 0 |
| course_event | scheduled | synthetic | 23 | 23 | 2025-02-26 | 2025-12-10 | 1 | 0 |
| due_assignment | scheduled | mixed | 26 | 22 | 2025-01-30 | 2025-12-05 | 1 | 0 |
| due_assignment | scheduled | synthetic | 86 | 77 | 2025-01-27 | 2025-12-19 | 9 | 0 |
| due_initial_post | scheduled | synthetic | 40 | 27 | 2025-01-29 | 2025-11-19 | 0 | 0 |
| due_quiz | scheduled | synthetic | 57 | 50 | 2025-01-29 | 2025-12-11 | 2 | 0 |
| due_replies | scheduled | synthetic | 40 | 32 | 2025-01-31 | 2025-11-23 | 0 | 0 |
| quiz_window | scheduled | synthetic | 57 | 85 | 2025-01-27 | 2025-12-09 | 1 | 0 |
| term_calendar | scheduled | real | 4 | 40 | 2025-01-21 | 2026-08-24 | 2 | 0 |
| accommodation | activity | synthetic | 1 | 1 | 2025-09-10 | 2025-09-10 | 0 | 0 |
| announcement | activity | synthetic | 156 | 83 | 2025-01-19 | 2025-11-20 | 0 | 0 |
| course_concluded | activity | synthetic | 4 | 1 | 2025-05-20 | 2025-05-20 | 0 | 0 |
| extension_decision | activity | synthetic | 3 | 3 | 2025-03-25 | 2025-11-15 | 0 | 0 |
| extension_request | activity | synthetic | 4 | 5 | 2025-03-24 | 2025-11-14 | 0 | 0 |
| feedback | activity | synthetic | 117 | 80 | 2025-01-31 | 2025-11-28 | 0 | 0 |
| grade | activity | synthetic | 188 | 119 | 2025-01-28 | 2025-11-28 | 0 | 0 |
| item_published_advance | activity | mixed | 34 | 5 | 2025-01-13 | 2025-11-24 | 0 | 0 |
| item_published_advance | activity | synthetic | 206 | 16 | 2025-01-13 | 2025-11-18 | 0 | 0 |
| notice | activity | synthetic | 327 | 127 | 2025-01-19 | 2025-11-28 | 0 | 0 |
| override | activity | synthetic | 6 | 6 | 2025-02-19 | 2025-11-05 | 0 | 0 |
| post_classmate | activity | synthetic | 496 | 168 | 2025-01-20 | 2025-11-22 | 0 | 0 |
| post_instructor | activity | synthetic | 13 | 12 | 2025-01-28 | 2025-11-18 | 0 | 0 |
| post_student | activity | synthetic | 105 | 78 | 2025-01-27 | 2025-11-23 | 0 | 0 |
| quiz_attempt | activity | synthetic | 76 | 52 | 2025-01-28 | 2025-11-20 | 0 | 0 |
| submission_attempt | activity | synthetic | 116 | 84 | 2025-01-26 | 2025-11-22 | 0 | 0 |
| event:announcement.posted | staged | synthetic | 10 | 6 | 2025-12-01 | 2025-12-10 | 10 | 0 |
| event:course.concluded | staged | synthetic | 5 | 1 | 2025-12-23 | 2025-12-23 | 5 | 0 |
| event:feedback.posted | staged | synthetic | 4 | 4 | 2025-12-05 | 2025-12-12 | 4 | 0 |
| event:grade.set | staged | synthetic | 11 | 8 | 2025-12-01 | 2025-12-23 | 11 | 0 |
| event:grades.posted | staged | synthetic | 1 | 1 | 2025-12-15 | 2025-12-15 | 1 | 0 |
| event:item.dates_changed | staged | synthetic | 1 | 1 | 2025-12-03 | 2025-12-03 | 1 | 0 |
| event:student.acted:quiz_attempt | staged | synthetic | 3 | 3 | 2025-12-02 | 2025-12-10 | 3 | 0 |
| event:student.acted:submission | staged | synthetic | 5 | 3 | 2025-12-02 | 2025-12-04 | 5 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 11 | 159 | 0 | 1 | 10 | 159 |
| 2025-02 | 50 | 247 | 0 | 0 | 4 | 293 |
| 2025-03 | 33 | 169 | 0 | 0 | 1 | 201 |
| 2025-04 | 49 | 251 | 0 | 0 | 3 | 297 |
| 2025-05 | 13 | 58 | 0 | 0 | 4 | 67 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 1 | 138 | 0 | 1 | 22 | 116 |
| 2025-09 | 57 | 296 | 0 | 0 | 6 | 347 |
| 2025-10 | 58 | 269 | 0 | 0 | 6 | 321 |
| 2025-11 | 47 | 265 | 0 | 0 | 6 | 306 |
| 2025-12 | 20 | 0 | 40 | 0 | 6 | 54 |
| 2026-01 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 |

Months without activity: 2025-06, 2025-07, 2025-12, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12. Months without any record: 2025-06, 2025-07, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-09, 2026-10, 2026-11, 2026-12. Longest run without activity: 88 days (2025-05-21 to 2025-08-16).

Quiet periods (summers, winter breaks, late December 2026). A quiet window (the days before the first term, between one term's last finals day and the next term's first class day, and after the last finals day) is low or empty when it has no activity or its activity per day is at most a quarter of the in-term rate (activity entries per in-term day, first class day to last finals day, up to the clock). Advance publications are left out of both rates and of the share of days with activity, and are shown in their own column: an item_published entry whose published_at is before the item's available_from, or, for an item without available_from, before its term's first class day (an instructor posting a coming term's or week's items ahead of time). They stay in the activity column of the month and type tables and in the after-clock check. Window boundaries are fixed by the term calendar.

In term: 1577 activity entries over 215 days = **7.335** per day (threshold 1.834); 18 advance publications left out; share of days with activity 0.893. Every quiet window is low or empty.

| Period | From | To | Days | Activity | Advance publications | Scheduled | Activity per day | Days with activity | Share of days with activity | Low or empty |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Before Spring 2025 | 2025-01-01 | 2025-01-20 | 20 | 10 | 100 | 0 | 0.5 | 2 | 0.1 | yes |
| Summer 2025 | 2025-05-17 | 2025-08-24 | 100 | 25 | 122 | 0 | 0.25 | 3 | 0.03 | yes |
| Winter break 2025/26 | 2025-12-20 | 2026-01-19 | 31 | 0 | 0 | 0 | 0 | 0 | 0 | yes |
| Summer 2026 | 2026-05-16 | 2026-08-23 | 100 | 0 | 0 | 0 | 0 | 0 | 0 | yes |
| After Fall 2026 finals | 2026-12-19 | 2026-12-31 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | yes |

## Slice term-sp26 at 2026-03-23T08:00:00-06:00

Scope: evaluation dataset, slice for an earlier term (seed and schedule as scripts/slice-seed.cjs --clock 2026-03-23T08:00:00-06:00 writes them). Seed `data/timeline.json cut at 2026-03-23T08:00:00-06:00 by scripts/slice-seed.cjs (in memory, not committed), seed` (SHA-256 `8756d326b6ea3f7b210d8baccfcafca8dea505d39e4899a7c6685b858cd4f45e`, 1924903 bytes), clock `2026-03-23T08:00:00-06:00`, schedule `data/timeline.json cut at 2026-03-23T08:00:00-06:00 by scripts/slice-seed.cjs (in memory, not committed), schedule` (SHA-256 `2f3d162c9bf30e6c633d0b71c43ee00aa97a013e8146b3e56dc9de306af38657`, 243 events).

- Seed records (as loaded by Core): 2521; distinct record IDs counted: 2532; dated entries: 3043 (scheduled 472, activity 2328, staged 243); real 4, mixed 107, synthetic 2932.
- Global deduplicated distinct dates in window: **350** (activity 267, scheduled 269, staged 50).
- Earliest 2025-01-13, latest 2026-08-24; activity 2025-01-13 to 2026-03-20. Out of window: 0. Invalid dates: 0.
- Activity after the clock: none.
- Staged events before the clock: none.

| Type | Column | Partition | Entries | Distinct dates | Earliest | Latest | After clock | Out of window |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| course_event | scheduled | mixed | 11 | 11 | 2025-05-13 | 2026-05-14 | 3 | 0 |
| course_event | scheduled | synthetic | 36 | 35 | 2025-02-26 | 2026-05-07 | 7 | 0 |
| due_assignment | scheduled | mixed | 36 | 32 | 2025-01-30 | 2026-04-23 | 5 | 0 |
| due_assignment | scheduled | synthetic | 127 | 113 | 2025-01-27 | 2026-05-14 | 22 | 0 |
| due_initial_post | scheduled | synthetic | 49 | 36 | 2025-01-29 | 2026-04-29 | 4 | 0 |
| due_quiz | scheduled | mixed | 4 | 4 | 2026-02-03 | 2026-03-31 | 1 | 0 |
| due_quiz | scheduled | synthetic | 76 | 66 | 2025-01-29 | 2026-04-22 | 8 | 0 |
| due_replies | scheduled | synthetic | 49 | 41 | 2025-01-31 | 2026-05-03 | 4 | 0 |
| quiz_window | scheduled | mixed | 4 | 8 | 2026-02-02 | 2026-03-30 | 1 | 0 |
| quiz_window | scheduled | synthetic | 76 | 117 | 2025-01-27 | 2026-04-20 | 7 | 0 |
| term_calendar | scheduled | real | 4 | 40 | 2025-01-21 | 2026-08-24 | 1 | 0 |
| accommodation | activity | synthetic | 2 | 2 | 2025-09-10 | 2026-01-28 | 0 | 0 |
| announcement | activity | synthetic | 204 | 112 | 2025-01-19 | 2026-03-12 | 0 | 0 |
| course_concluded | activity | synthetic | 9 | 2 | 2025-05-20 | 2025-12-23 | 0 | 0 |
| extension_decision | activity | synthetic | 3 | 3 | 2025-03-25 | 2025-11-15 | 0 | 0 |
| extension_request | activity | synthetic | 5 | 7 | 2025-03-24 | 2026-02-21 | 0 | 0 |
| feedback | activity | synthetic | 148 | 105 | 2025-01-31 | 2026-03-20 | 0 | 0 |
| grade | activity | synthetic | 243 | 158 | 2025-01-28 | 2026-03-20 | 0 | 0 |
| item_published_advance | activity | mixed | 51 | 6 | 2025-01-13 | 2026-01-12 | 0 | 0 |
| item_published_advance | activity | synthetic | 288 | 19 | 2025-01-13 | 2026-02-26 | 0 | 0 |
| notice | activity | synthetic | 418 | 168 | 2025-01-19 | 2026-03-20 | 0 | 0 |
| override | activity | synthetic | 6 | 6 | 2025-02-19 | 2025-11-05 | 0 | 0 |
| post_classmate | activity | synthetic | 561 | 202 | 2025-01-20 | 2026-03-14 | 0 | 0 |
| post_instructor | activity | synthetic | 15 | 14 | 2025-01-28 | 2026-03-06 | 0 | 0 |
| post_student | activity | synthetic | 120 | 91 | 2025-01-27 | 2026-03-13 | 0 | 0 |
| quiz_attempt | activity | synthetic | 101 | 72 | 2025-01-28 | 2026-03-06 | 0 | 0 |
| submission_attempt | activity | synthetic | 154 | 115 | 2025-01-26 | 2026-03-12 | 0 | 0 |
| event:announcement.posted | staged | synthetic | 36 | 20 | 2026-03-23 | 2026-05-08 | 36 | 0 |
| event:course.concluded | staged | synthetic | 4 | 1 | 2026-05-19 | 2026-05-19 | 4 | 0 |
| event:discussion.classmate_posted | staged | synthetic | 65 | 31 | 2026-03-23 | 2026-05-05 | 65 | 0 |
| event:feedback.posted | staged | synthetic | 26 | 22 | 2026-03-31 | 2026-05-18 | 26 | 0 |
| event:grade.set | staged | synthetic | 37 | 28 | 2026-03-31 | 2026-05-19 | 37 | 0 |
| event:grades.posted | staged | synthetic | 3 | 3 | 2026-03-24 | 2026-05-08 | 3 | 0 |
| event:item.dates_changed | staged | synthetic | 3 | 3 | 2026-04-10 | 2026-04-27 | 3 | 0 |
| event:item.published:assignment | staged | synthetic | 2 | 2 | 2026-03-31 | 2026-04-16 | 2 | 0 |
| event:item.published:discussion | staged | synthetic | 1 | 1 | 2026-04-17 | 2026-04-17 | 1 | 0 |
| event:item.published:quiz | staged | mixed | 1 | 1 | 2026-04-12 | 2026-04-12 | 1 | 0 |
| event:item.published:quiz | staged | synthetic | 2 | 2 | 2026-04-03 | 2026-04-20 | 2 | 0 |
| event:override.set | staged | synthetic | 1 | 1 | 2026-04-15 | 2026-04-15 | 1 | 0 |
| event:student.acted:discussion_post | staged | synthetic | 15 | 13 | 2026-03-31 | 2026-05-08 | 15 | 0 |
| event:student.acted:quiz_attempt | staged | synthetic | 16 | 15 | 2026-03-24 | 2026-04-23 | 16 | 0 |
| event:student.acted:submission | staged | synthetic | 31 | 23 | 2026-03-23 | 2026-05-12 | 31 | 0 |

| Month | Scheduled | Activity | Staged | Real | Mixed | Synthetic |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 11 | 159 | 0 | 1 | 10 | 159 |
| 2025-02 | 50 | 247 | 0 | 0 | 4 | 293 |
| 2025-03 | 33 | 169 | 0 | 0 | 1 | 201 |
| 2025-04 | 49 | 251 | 0 | 0 | 3 | 297 |
| 2025-05 | 13 | 58 | 0 | 0 | 4 | 67 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2025-08 | 1 | 138 | 0 | 1 | 22 | 116 |
| 2025-09 | 57 | 296 | 0 | 0 | 6 | 347 |
| 2025-10 | 58 | 269 | 0 | 0 | 6 | 321 |
| 2025-11 | 47 | 264 | 0 | 0 | 6 | 305 |
| 2025-12 | 20 | 62 | 0 | 0 | 6 | 76 |
| 2026-01 | 11 | 134 | 0 | 1 | 18 | 126 |
| 2026-02 | 44 | 202 | 0 | 0 | 8 | 238 |
| 2026-03 | 27 | 79 | 45 | 0 | 5 | 146 |
| 2026-04 | 38 | 0 | 160 | 0 | 5 | 193 |
| 2026-05 | 12 | 0 | 38 | 0 | 3 | 47 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-08 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-11 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 |

Months without activity: 2025-06, 2025-07, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11, 2026-12. Months without any record: 2025-06, 2025-07, 2026-06, 2026-07, 2026-09, 2026-10, 2026-11, 2026-12. Longest run without activity: 88 days (2025-05-21 to 2025-08-16).

Quiet periods (summers, winter breaks, late December 2026). A quiet window (the days before the first term, between one term's last finals day and the next term's first class day, and after the last finals day) is low or empty when it has no activity or its activity per day is at most a quarter of the in-term rate (activity entries per in-term day, first class day to last finals day, up to the clock). Advance publications are left out of both rates and of the share of days with activity, and are shown in their own column: an item_published entry whose published_at is before the item's available_from, or, for an item without available_from, before its term's first class day (an instructor posting a coming term's or week's items ahead of time). They stay in the activity column of the month and type tables and in the after-clock check. Window boundaries are fixed by the term calendar.

In term: 1931 activity entries over 296 days = **6.524** per day (threshold 1.631); 20 advance publications left out; share of days with activity 0.858. Every quiet window is low or empty.

| Period | From | To | Days | Activity | Advance publications | Scheduled | Activity per day | Days with activity | Share of days with activity | Low or empty |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Before Spring 2025 | 2025-01-01 | 2025-01-20 | 20 | 10 | 100 | 0 | 0.5 | 2 | 0.1 | yes |
| Summer 2025 | 2025-05-17 | 2025-08-24 | 100 | 25 | 122 | 0 | 0.25 | 3 | 0.03 | yes |
| Winter break 2025/26 | 2025-12-20 | 2026-01-19 | 31 | 23 | 97 | 0 | 0.742 | 3 | 0.097 | yes |
| Summer 2026 | 2026-05-16 | 2026-08-23 | 100 | 0 | 0 | 0 | 0 | 0 | 0 | yes |
| After Fall 2026 finals | 2026-12-19 | 2026-12-31 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | yes |

## Source data

Real facts the generator reads (term dates and USGS daily values); retrieval, URLs and terms are in `contribution/dataset.json`.

| Source | What | Partition | Records | Distinct dates | Earliest | Latest | Undated | Out of window | SHA-256 |
| --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | --- |
| data/anchors/csu-academic-calendar.json#facts | CSU academic calendar facts (class, holiday, recess, census, withdrawal, finals, grades-due dates; dated by start day) | real | 38 | 38 | 2025-01-20 | 2026-12-22 | 0 | 0 | `090c513e5abb14b6` |
| data/anchors/usgs-daily-discharge.json#gauges/06752260 | USGS 06752260 Cache la Poudre River at Fort Collins, CO, daily mean discharge (one record per day) | real | 694 | 694 | 2025-01-01 | 2026-11-25 | 0 | 0 | `bc2c9a8082758f21` |
| data/anchors/usgs-daily-discharge.json#gauges/06730200 | USGS 06730200 Boulder Creek at North 75th St. near Boulder, CO, daily mean discharge (one record per day) | real | 690 | 690 | 2025-01-01 | 2026-11-28 | 0 | 0 | `bc2c9a8082758f21` |

Records by month:

| Month | csu-academic-calendar.json#facts | usgs-daily-discharge.json#gauges/06752260 | usgs-daily-discharge.json#gauges/06730200 |
| --- | ---: | ---: | ---: |
| 2025-01 | 2 | 31 | 31 |
| 2025-02 | 1 | 28 | 28 |
| 2025-03 | 2 | 31 | 31 |
| 2025-04 | 1 | 30 | 30 |
| 2025-05 | 3 | 31 | 31 |
| 2025-06 | 0 | 30 | 30 |
| 2025-07 | 0 | 31 | 31 |
| 2025-08 | 1 | 31 | 31 |
| 2025-09 | 2 | 30 | 30 |
| 2025-10 | 0 | 31 | 31 |
| 2025-11 | 3 | 30 | 30 |
| 2025-12 | 4 | 31 | 31 |
| 2026-01 | 2 | 31 | 31 |
| 2026-02 | 1 | 28 | 28 |
| 2026-03 | 2 | 31 | 31 |
| 2026-04 | 1 | 30 | 30 |
| 2026-05 | 3 | 31 | 31 |
| 2026-06 | 0 | 30 | 30 |
| 2026-07 | 0 | 31 | 31 |
| 2026-08 | 1 | 31 | 31 |
| 2026-09 | 2 | 30 | 30 |
| 2026-10 | 0 | 31 | 31 |
| 2026-11 | 4 | 25 | 21 |
| 2026-12 | 3 | 0 | 0 |
