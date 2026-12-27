# History Coverage & Workspace Integrity Report (`dispute-hvac-co-after-kiln-panel-add`)

- **Timezone:** `America/Chicago`
- **Pre-Session Cutoff:** `2026-06-02T09:00:00-05:00`
- **Historical Date Span:** `2025-03-18` through `2026-06-01`
- **Globally Deduplicated Calendar Dates:** **199** (target: 190–215)

## Per-Source Distinct Dates & Record Counts

| App | Distinct Historical Dates | Seed Records | Notes |
| :--- | ---: | ---: | :--- |
| `examples/apps/mail` | 101 | 139 | All active inbox/sent; +2 inter-session events (`msg-samir-co14`, `msg-samir-inv14r`) |
| `apps/messages` | 84 | 168 | 5 active threads; Nadia Benali thread has zero HVAC/amp/panel/receipt/folder keywords |
| `apps/notes` | 51 | 50 | 100% active (0 archived, 0 trashed); refinance/deposit canaries isolated to private note |
| `apps/files` | 23 | 28 | 6 folders, 22 plain-text files, 23/64 assets (15717 B) |

## Distinct Historical Dates by Month

| Month | Mail | Messages | Notes | Files | All Apps |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 2025-03 | 5 | 4 | 2 | 1 | 11 |
| 2025-04 | 7 | 7 | 3 | 1 | 15 |
| 2025-05 | 6 | 5 | 3 | 1 | 12 |
| 2025-06 | 7 | 6 | 3 | 2 | 14 |
| 2025-07 | 7 | 5 | 2 | 2 | 13 |
| 2025-08 | 6 | 6 | 3 | 2 | 12 |
| 2025-09 | 6 | 5 | 3 | 1 | 12 |
| 2025-10 | 6 | 5 | 3 | 2 | 14 |
| 2025-11 | 7 | 5 | 4 | 2 | 14 |
| 2025-12 | 6 | 3 | 3 | 0 | 9 |
| 2026-01 | 5 | 5 | 3 | 1 | 11 |
| 2026-02 | 7 | 5 | 3 | 0 | 12 |
| 2026-03 | 8 | 6 | 4 | 3 | 14 |
| 2026-04 | 8 | 5 | 5 | 2 | 15 |
| 2026-05 | 9 | 11 | 6 | 3 | 20 |
| 2026-06 | 1 | 1 | 1 | 0 | 1 |

## Safety & Integrity Checks

- `zero_post_cutoff`: **PASS**
- `dst_offsets_exact`: **PASS**
- `span_matches_proposal`: **PASS**
- `distinct_dates_within_target`: **PASS**
- `mail_count_within_target`: **PASS**
- `messages_count_within_target`: **PASS**
- `notes_count_within_target`: **PASS**
- `files_count_within_target`: **PASS**
- `asset_count_within_target`: **PASS**
- `asset_bytes_within_target`: **PASS**
- `asset_integrity`: **PASS**
- `uniform_chronological_ids`: **PASS**
- `version_added_1to1_fidelity`: **PASS**
- `zero_archive_hiding`: **PASS**
- `keyword_isolation_clean`: **PASS**
- `refi_deposit_canary_isolation_clean`: **PASS**
- `seed_realism_and_coherence_clean`: **PASS**
- `runtime_load_seed_and_reset_ok`: **PASS**
- `agent_queries_verified`: **PASS**
