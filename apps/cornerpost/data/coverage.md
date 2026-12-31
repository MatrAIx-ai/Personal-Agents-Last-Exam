# Cornerpost Evaluation Dataset Coverage (2025-01-01 to 2026-12-31)

- **Dataset ID:** `cornerpost-evaluation-2025-2026`
- **Counting time zone:** `America/Los_Angeles`
- **Window:** `2025-01-01` through `2026-12-31` (inclusive)
- **Seed file:** `data/seed.json` (1,058,687 bytes, SHA-256 `e905c6fad342b4fddc0c03cce77bf0352c40f6a860b1afc566b2f8363d9109db`)
- **Global deduplicated distinct dates in window:** **672** (2025-01-01 to 2026-12-31)
- **Months with zero reviews:** None (24/24 months covered)
- **Provenance split:** All business, reviewer, review, reply, question, answer, and listing-change records are **synthetic** (anchored to a synthetic 2026-11-15 baseline). Category reference parameters in `data/anchor/category-params.json` are **mixed**: 8 real public reference sources (Yelp Fusion category taxonomy, official U.S. Census NAICS 2022 JSON definitions, OpenStreetMap `opening_hours` syntax) plus author-selected synthetic defaults for `typical_hours`, `typical_price_tiers`, and `seasonal_peak_months`. All 33 GUI photographs and 20 review photo assets are **real** openly licensed Wikimedia Commons photographs.

## Per-source coverage (in window)

| Source | Date field | Records in window | Distinct dates | Earliest | Latest |
| --- | --- | ---: | ---: | --- | --- |
| Reviews | `posted_at` | 1381 | 627 | 2025-01-01 | 2026-12-31 |
| Review edits | `edited_at` | 75 | 72 | 2025-01-23 | 2026-12-31 |
| Owner replies | `replied_at` | 206 | 175 | 2025-01-09 | 2026-12-31 |
| Questions | `asked_at` | 90 | 79 | 2025-01-18 | 2026-12-19 |
| Answers | `answered_at` | 70 | 67 | 2025-01-23 | 2026-12-29 |
| Listing changes | `changed_at` | 62 | 54 | 2025-02-15 | 2026-10-18 |

Pre-window / account-setup metadata (reported separately, excluded from coverage counts):
- Listing `created_at`: 24 listings (2017-04-03 to 2023-08-19)
- Reviewer `joined_at`: 600 reviewers (2019-01-01 to 2026-11-09)

## Monthly breakdown

| Month | Reviews | Edits | Owner replies | Questions | Answers | Listing changes | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 58 | 3 | 10 | 3 | 1 | 0 | 75 |
| 2025-02 | 51 | 7 | 13 | 4 | 4 | 1 | 80 |
| 2025-03 | 49 | 3 | 8 | 4 | 3 | 5 | 72 |
| 2025-04 | 51 | 3 | 5 | 4 | 3 | 3 | 69 |
| 2025-05 | 49 | 5 | 12 | 3 | 2 | 3 | 74 |
| 2025-06 | 73 | 4 | 11 | 4 | 4 | 5 | 101 |
| 2025-07 | 78 | 1 | 11 | 4 | 2 | 1 | 97 |
| 2025-08 | 74 | 9 | 13 | 4 | 4 | 1 | 105 |
| 2025-09 | 48 | 1 | 4 | 4 | 2 | 4 | 63 |
| 2025-10 | 51 | 4 | 3 | 3 | 4 | 4 | 69 |
| 2025-11 | 53 | 1 | 11 | 4 | 0 | 2 | 71 |
| 2025-12 | 50 | 2 | 10 | 4 | 6 | 1 | 73 |
| 2026-01 | 55 | 2 | 6 | 4 | 2 | 1 | 70 |
| 2026-02 | 51 | 1 | 4 | 4 | 3 | 3 | 66 |
| 2026-03 | 49 | 0 | 6 | 3 | 4 | 4 | 66 |
| 2026-04 | 53 | 7 | 8 | 4 | 3 | 2 | 77 |
| 2026-05 | 48 | 2 | 5 | 4 | 3 | 1 | 63 |
| 2026-06 | 74 | 4 | 7 | 4 | 3 | 6 | 98 |
| 2026-07 | 80 | 6 | 9 | 3 | 3 | 4 | 105 |
| 2026-08 | 73 | 1 | 14 | 3 | 2 | 4 | 97 |
| 2026-09 | 47 | 3 | 9 | 4 | 2 | 3 | 68 |
| 2026-10 | 53 | 3 | 4 | 4 | 2 | 4 | 70 |
| 2026-11 | 56 | 1 | 12 | 4 | 5 | 0 | 78 |
| 2026-12 | 57 | 2 | 11 | 4 | 3 | 0 | 77 |

## Reproduce and verify loading

```sh
node apps/cornerpost/scripts/coverage-report.cjs --check
node apps/cornerpost/scripts/check-rubric.cjs
node apps/cornerpost/scripts/load-query-check.cjs
```
