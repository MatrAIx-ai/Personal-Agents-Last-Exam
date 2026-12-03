# Date coverage

Counted by `scripts/coverage.cjs` from what the Agent tools return on a real Core instance: the seed is loaded, the schedule is replayed with `env.apply_event`, the clock is moved with `env.advance_time`, and every record is read back through the Agent connection. Dates are calendar dates in America/Chicago; a federal announcement is counted on its source open date. `node scripts/coverage.cjs --check` reproduces this file.

## Files

| File | SHA-256 |
| :--- | :--- |
| `fixtures/minimal.json` | `57512da833a50496ccf8e69f716dbd164794c062e6b5fe6a8460526593badff3` |
| `fixtures/schedules/late-2026.json` | `6160bc0559a8718ae84defb6619234b73692ab190ab4ca3fbf9e7139dce05f08` |
| `fixtures/smoke.json` | `f73262e28f77057fc646783fff75253598f2eefc5eff52c82fc5585dabbcfc9d` |
| `fixtures/clock.json` | `91175196e63e32a9fe2b1659daf1456822c237edd6c5358e2dba5eea8e20b963` |
| `data/sources/usajobs/index.json` | `699ca71796a85beb8f05c851f8a5148592208bb47ae60756f3a467f547597290` |

## What is queryable, and when

The fixture clock is 2026-11-18T09:00:00-08:00. A record is in the seed when it is strictly before that instant and in the schedule when it is at or after it; the build fails otherwise. A posting cannot be read before it is published: one second before the event of `post-sa-016` (2026-11-18T14:00:00-06:00) neither `postings.search` nor `postings.get` returns it, and after the event both do. This is asserted on every run.

| Record type | Readable at the clock | After the replay to 30 November | After the replay to 31 December |
| :--- | ---: | ---: | ---: |
| posting (synthetic) | 330 | 344 | 375 |
| posting (real, USAJOBS) | 267 | 273 | 277 |
| résumé version | 14 | 14 | 14 |
| saved search | 6 | 6 | 6 |
| application | 46 | 46 | 46 |
| interview round | 19 | 20 | 20 |
| offer | 3 | 4 | 4 |
| message | 137 | 142 | 152 |
| notification | 310 | 331 | 353 |
| **all** | 1132 | 1180 | 1247 |

Scheduled events: 81, all applied without a rejection. Real announcements: 277 from USAJOBS Historic JOA, retrieved 2026-12-03; 267 are in the seed and 10 arrive through the schedule. After the retrieval date the schedule is synthetic only. Every other record is synthetic.

## Records per month, after the full replay

Each cell is the number of records dated in that month that the Agent tools return once the schedule has been replayed. The last two columns give the same month's total as it could be read at the clock, and the number of distinct dates.

| Month | posting (synthetic) | posting (real, USAJOBS) | résumé version | saved search | application | interview round | offer | message | notification | Total | Readable at the clock | Distinct dates |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 14 | 21 | 2 | 0 | 2 | 0 | 0 | 1 | 5 | 45 | 45 | 19 |
| 2025-02 | 15 | 10 | 0 | 2 | 1 | 1 | 0 | 5 | 11 | 45 | 45 | 18 |
| 2025-03 | 14 | 4 | 1 | 0 | 2 | 2 | 0 | 7 | 13 | 43 | 43 | 21 |
| 2025-04 | 14 | 6 | 0 | 0 | 3 | 3 | 0 | 5 | 18 | 49 | 49 | 22 |
| 2025-05 | 15 | 3 | 0 | 0 | 2 | 0 | 0 | 8 | 12 | 40 | 40 | 19 |
| 2025-06 | 14 | 3 | 1 | 0 | 2 | 1 | 0 | 5 | 10 | 36 | 36 | 18 |
| 2025-07 | 14 | 4 | 0 | 0 | 2 | 0 | 0 | 8 | 8 | 36 | 36 | 21 |
| 2025-08 | 15 | 8 | 0 | 0 | 2 | 0 | 0 | 5 | 8 | 38 | 38 | 20 |
| 2025-09 | 14 | 9 | 1 | 1 | 2 | 0 | 0 | 7 | 9 | 43 | 43 | 22 |
| 2025-10 | 14 | 4 | 0 | 0 | 2 | 0 | 0 | 4 | 10 | 34 | 34 | 17 |
| 2025-11 | 14 | 4 | 0 | 0 | 1 | 1 | 0 | 1 | 8 | 29 | 29 | 18 |
| 2025-12 | 15 | 10 | 0 | 0 | 2 | 1 | 0 | 9 | 12 | 49 | 49 | 25 |
| 2026-01 | 14 | 3 | 1 | 0 | 1 | 2 | 0 | 9 | 16 | 46 | 46 | 20 |
| 2026-02 | 13 | 17 | 1 | 0 | 2 | 1 | 0 | 12 | 13 | 59 | 59 | 21 |
| 2026-03 | 13 | 15 | 1 | 0 | 2 | 1 | 0 | 5 | 9 | 46 | 46 | 20 |
| 2026-04 | 13 | 11 | 1 | 0 | 1 | 0 | 0 | 0 | 6 | 32 | 32 | 14 |
| 2026-05 | 16 | 14 | 0 | 0 | 2 | 1 | 1 | 8 | 15 | 57 | 57 | 21 |
| 2026-06 | 13 | 20 | 1 | 0 | 2 | 0 | 1 | 0 | 7 | 44 | 44 | 18 |
| 2026-07 | 14 | 13 | 0 | 2 | 1 | 0 | 0 | 16 | 13 | 59 | 59 | 24 |
| 2026-08 | 16 | 7 | 1 | 1 | 3 | 1 | 0 | 0 | 15 | 44 | 44 | 18 |
| 2026-09 | 16 | 28 | 1 | 0 | 2 | 0 | 0 | 14 | 34 | 95 | 95 | 26 |
| 2026-10 | 17 | 22 | 1 | 0 | 4 | 2 | 0 | 5 | 21 | 72 | 72 | 23 |
| 2026-11 | 27 | 35 | 1 | 0 | 3 | 3 | 2 | 8 | 58 | 137 | 91 | 28 |
| 2026-12 | 31 | 6 | 0 | 0 | 0 | 0 | 0 | 10 | 22 | 69 | 0 | 27 |

Earliest record: 2025-01-01. Latest record: 2026-12-30. Records dated in the window 2025-01-01 to 2026-12-31: 1247 of 1247 on 500 distinct dates.
Gaps longer than 14 days between consecutive dated records: none.
Months with fewer than three real announcements: none (up to the retrieval month).

Left out of the counts: employers and recruiters (they carry no date), saved postings (a flag on a posting) and log rows (one per write or event, already represented by the record it concerns).
