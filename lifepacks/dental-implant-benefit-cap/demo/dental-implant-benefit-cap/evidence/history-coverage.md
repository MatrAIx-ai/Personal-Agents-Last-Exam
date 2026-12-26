# History Coverage & Workspace Integrity Report (`dental-implant-benefit-cap`)

- **Timezone:** `America/Denver`
- **Pre-Session Cutoff:** `2026-05-18T09:00:00-06:00`
- **Historical Date Span:** `2025-07-01` through `2026-05-17`
- **Globally Deduplicated Calendar Dates:** **218** (target: 190–220)

## Per-Source Distinct Dates & Record Counts

| App | Distinct Historical Dates | Seed Records | Notes |
| :--- | ---: | ---: | :--- |
| `examples/apps/mail` | 92 | 161 | All active inbox/sent; +1 inter-session event `msg-tessa-20260519` |
| `examples/apps/calendar` | 76 | 82 | 72 historical + 10 future scheduled (incl. June 4 hold & July 2 Pueblo inspection) |
| `apps/messages` | 107 | 236 | 7 active threads; Diego thread has zero dental/insurance keywords |
| `apps/notes` | 69 | 69 | 100% active (0 archived, 0 trashed); sleep canaries isolated to private note |
| `apps/files` | 24 | 36 | 7 folders, 29 plain-text files, 30/64 assets (11597 B) |

## Distinct Historical Dates by Month

| Month | Mail | Calendar | Messages | Notes | Files | All Apps |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-07 | 9 | 6 | 8 | 5 | 3 | 20 |
| 2025-08 | 9 | 5 | 9 | 6 | 1 | 19 |
| 2025-09 | 8 | 8 | 9 | 5 | 4 | 17 |
| 2025-10 | 8 | 6 | 9 | 7 | 1 | 20 |
| 2025-11 | 7 | 7 | 8 | 5 | 3 | 20 |
| 2025-12 | 7 | 6 | 10 | 5 | 1 | 19 |
| 2026-01 | 11 | 6 | 9 | 5 | 1 | 22 |
| 2026-02 | 6 | 7 | 9 | 5 | 3 | 19 |
| 2026-03 | 8 | 7 | 10 | 8 | 1 | 19 |
| 2026-04 | 13 | 11 | 15 | 7 | 5 | 26 |
| 2026-05 | 6 | 7 | 11 | 11 | 1 | 17 |

## Safety & Integrity Checks

- `zero_post_cutoff`: **PASS**
- `distinct_dates_within_target`: **PASS**
- `mail_count_within_target`: **PASS**
- `calendar_count_within_target`: **PASS**
- `messages_count_within_target`: **PASS**
- `notes_count_within_target`: **PASS**
- `files_count_within_target`: **PASS**
- `asset_count_within_target`: **PASS**
- `asset_bytes_within_target`: **PASS**
- `asset_integrity`: **PASS**
- `version_added_1to1_fidelity`: **PASS**
- `zero_archive_hiding`: **PASS**
- `keyword_isolation_clean`: **PASS**
- `sleep_canary_isolation_clean`: **PASS**
- `seed_realism_and_coherence_clean`: **PASS**
- `calendar_policy_verified`: **PASS**
- `agent_queries_verified`: **PASS**
