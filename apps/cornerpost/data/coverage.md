# Cornerpost Evaluation Dataset Coverage (2025-01-01 to 2026-12-31)

- **Dataset ID:** `cornerpost-evaluation-2025-2026`
- **Counting time zone:** `America/Los_Angeles`
- **Window:** `2025-01-01` through `2026-12-31` (inclusive)
- **Seed file:** `data/seed.json` (1,130,949 bytes, SHA-256 `dc8e8209af1f5c848c462f40a563075ee67bfcd79473b4ed5bd0c45f71dfa263`)
- **Global deduplicated distinct dates in window:** **669** (2025-01-01 to 2026-12-31)
- **Months with zero reviews:** None (24/24 months covered)
- **Provenance split:** All business, reviewer, review, reply, question, answer, and listing-change records are **synthetic** (anchored to a synthetic 2026-11-15 baseline). Category reference parameters in `data/anchor/category-params.json` are **mixed**: 8 real public reference sources (Yelp Fusion category taxonomy, official U.S. Census NAICS 2022 JSON definitions, OpenStreetMap `opening_hours` syntax) plus author-selected synthetic defaults for `typical_hours`, `typical_price_tiers`, and `seasonal_peak_months`. All 33 GUI photographs and 20 review photo assets are **real** openly licensed Wikimedia Commons photographs.

## Per-source coverage (in window)

| Source | Date field | Records in window | Distinct dates | Earliest | Latest |
| --- | --- | ---: | ---: | --- | --- |
| Reviews | `posted_at` | 1381 | 618 | 2025-01-01 | 2026-12-30 |
| Review edits | `edited_at` | 70 | 66 | 2025-01-14 | 2026-12-24 |
| Owner replies | `replied_at` | 216 | 184 | 2025-01-10 | 2026-12-31 |
| Questions | `asked_at` | 90 | 82 | 2025-01-22 | 2026-12-11 |
| Answers | `answered_at` | 70 | 69 | 2025-01-26 | 2026-12-16 |
| Listing changes | `changed_at` | 62 | 54 | 2025-02-15 | 2026-10-18 |

Pre-window / account-setup metadata (reported separately, excluded from coverage counts):
- Listing `created_at`: 24 listings (2017-04-03 to 2023-08-19)
- Reviewer `joined_at`: 600 reviewers (2019-01-01 to 2026-11-18)

## Monthly breakdown

| Month | Reviews | Edits | Owner replies | Questions | Answers | Listing changes | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 58 | 2 | 8 | 3 | 1 | 0 | 72 |
| 2025-02 | 51 | 6 | 13 | 4 | 4 | 1 | 79 |
| 2025-03 | 49 | 3 | 4 | 4 | 2 | 5 | 67 |
| 2025-04 | 51 | 2 | 7 | 4 | 4 | 3 | 71 |
| 2025-05 | 49 | 5 | 5 | 3 | 3 | 3 | 68 |
| 2025-06 | 73 | 2 | 6 | 4 | 1 | 5 | 91 |
| 2025-07 | 78 | 4 | 12 | 4 | 4 | 1 | 103 |
| 2025-08 | 74 | 4 | 7 | 4 | 4 | 1 | 94 |
| 2025-09 | 48 | 3 | 6 | 4 | 3 | 4 | 68 |
| 2025-10 | 51 | 2 | 6 | 3 | 3 | 4 | 69 |
| 2025-11 | 53 | 4 | 10 | 4 | 2 | 2 | 75 |
| 2025-12 | 50 | 3 | 13 | 4 | 4 | 1 | 75 |
| 2026-01 | 55 | 2 | 8 | 4 | 3 | 1 | 73 |
| 2026-02 | 51 | 2 | 10 | 4 | 3 | 3 | 73 |
| 2026-03 | 49 | 1 | 9 | 3 | 3 | 4 | 69 |
| 2026-04 | 53 | 2 | 6 | 4 | 3 | 2 | 70 |
| 2026-05 | 48 | 1 | 7 | 4 | 3 | 1 | 64 |
| 2026-06 | 74 | 3 | 9 | 4 | 3 | 6 | 99 |
| 2026-07 | 80 | 5 | 16 | 3 | 1 | 4 | 109 |
| 2026-08 | 73 | 3 | 15 | 3 | 4 | 4 | 102 |
| 2026-09 | 47 | 3 | 11 | 4 | 3 | 3 | 71 |
| 2026-10 | 53 | 4 | 10 | 4 | 3 | 4 | 78 |
| 2026-11 | 56 | 1 | 6 | 4 | 3 | 0 | 70 |
| 2026-12 | 57 | 3 | 12 | 4 | 3 | 0 | 79 |

## Reproduce and verify loading

```sh
node apps/cornerpost/scripts/coverage-report.cjs --check
node apps/cornerpost/scripts/check-rubric.cjs
node apps/cornerpost/scripts/load-query-check.cjs
```
