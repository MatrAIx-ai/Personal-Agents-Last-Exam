# Cornerpost Evaluation Dataset Coverage (2025-01-01 to 2026-12-31)

- **Dataset ID:** `cornerpost-evaluation-2025-2026`
- **Counting time zone:** `America/Los_Angeles`
- **Window:** `2025-01-01` through `2026-12-31` (inclusive)
- **Seed file:** `data/seed.json` (1,089,048 bytes, SHA-256 `8ecdf15a68e8fc9a5a9aa02540e6284a8843ba24d310ee1bdf7d28dcce5e1faf`)
- **Global deduplicated distinct dates in window:** **683** (2025-01-01 to 2026-12-31)
- **Months with zero reviews:** None (24/24 months covered)
- **Provenance split:** All business, reviewer, review, reply, question, answer, and listing-change records are **synthetic** (anchored to a synthetic 2026-11-15 baseline grounded by 8 **real** public category-parameter sources collected 2026-12-19). All 33 GUI photographs and 20 review photo assets are **real** openly licensed Wikimedia Commons photographs.

## Per-source coverage (in window)

| Source | Date field | Records in window | Distinct dates | Earliest | Latest |
| --- | --- | ---: | ---: | --- | --- |
| Reviews | `posted_at` | 1381 | 639 | 2025-01-01 | 2026-12-31 |
| Review edits | `edited_at` | 78 | 76 | 2025-01-31 | 2026-12-31 |
| Owner replies | `replied_at` | 192 | 162 | 2025-01-13 | 2026-12-31 |
| Questions | `asked_at` | 90 | 86 | 2025-01-03 | 2026-12-25 |
| Answers | `answered_at` | 70 | 66 | 2025-01-13 | 2026-12-31 |
| Listing changes | `changed_at` | 62 | 54 | 2025-02-15 | 2026-10-18 |

Pre-window / account-setup metadata (reported separately, excluded from coverage counts):
- Listing `created_at`: 24 listings (2017-04-03 to 2023-08-19)
- Reviewer `joined_at`: 600 reviewers (2019-01-01 to 2026-12-26)

## Monthly breakdown

| Month | Reviews | Edits | Owner replies | Questions | Answers | Listing changes | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 58 | 1 | 3 | 3 | 1 | 0 | 66 |
| 2025-02 | 51 | 2 | 8 | 4 | 3 | 1 | 69 |
| 2025-03 | 49 | 6 | 6 | 4 | 3 | 5 | 73 |
| 2025-04 | 51 | 2 | 10 | 4 | 4 | 3 | 74 |
| 2025-05 | 49 | 2 | 10 | 3 | 3 | 3 | 70 |
| 2025-06 | 73 | 3 | 7 | 4 | 1 | 5 | 93 |
| 2025-07 | 78 | 1 | 11 | 4 | 4 | 1 | 99 |
| 2025-08 | 74 | 8 | 18 | 4 | 3 | 1 | 108 |
| 2025-09 | 48 | 4 | 6 | 4 | 3 | 4 | 69 |
| 2025-10 | 51 | 2 | 7 | 3 | 2 | 4 | 69 |
| 2025-11 | 53 | 5 | 4 | 4 | 5 | 2 | 73 |
| 2025-12 | 50 | 2 | 6 | 4 | 3 | 1 | 66 |
| 2026-01 | 55 | 2 | 5 | 4 | 2 | 1 | 69 |
| 2026-02 | 51 | 4 | 6 | 4 | 4 | 3 | 72 |
| 2026-03 | 49 | 3 | 8 | 3 | 3 | 4 | 70 |
| 2026-04 | 53 | 3 | 6 | 4 | 3 | 2 | 71 |
| 2026-05 | 48 | 3 | 9 | 4 | 3 | 1 | 68 |
| 2026-06 | 74 | 3 | 10 | 4 | 1 | 6 | 98 |
| 2026-07 | 80 | 5 | 12 | 3 | 5 | 4 | 109 |
| 2026-08 | 73 | 5 | 12 | 3 | 2 | 4 | 99 |
| 2026-09 | 47 | 2 | 6 | 4 | 3 | 3 | 65 |
| 2026-10 | 53 | 3 | 7 | 4 | 2 | 4 | 73 |
| 2026-11 | 56 | 3 | 6 | 4 | 3 | 0 | 72 |
| 2026-12 | 57 | 4 | 9 | 4 | 4 | 0 | 78 |

## Reproduce and verify loading

```sh
node apps/cornerpost/scripts/coverage-report.cjs --check
node apps/cornerpost/scripts/check-rubric.cjs
node apps/cornerpost/scripts/load-query-check.cjs
```
