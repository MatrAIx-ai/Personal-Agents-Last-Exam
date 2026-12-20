# History Coverage & Workspace Integrity Report (`verify-rig-custody-for-montreal-travel`)

- **Timezone:** `America/New_York`
- **Pre-Session Cutoff:** `2026-06-16T09:00:00-04:00`
- **Historical Date Span:** `2025-07-01` through `2026-06-15`
- **Globally Deduplicated Calendar Dates:** **205** (target: 185–210)

## Per-Source Distinct Dates & Record Counts

| App | Distinct Historical Dates | Seed Records | Notes |
| :--- | ---: | ---: | :--- |
| `examples/apps/mail` | 91 | 124 | All active inbox/sent; +1 inter-session neutral event `msg-darius-20260616` |
| `apps/messages` | 66 | 134 | 5 active threads (Ben, Darius, Owen, Hannah, Place des Arts Celine); `messages.send` enabled |
| `apps/notes` | 47 | 45 | 100% active (0 archived, 0 trashed); passport/NEXUS/medical canaries isolated to private note |
| `apps/tasks` | 66 | 37 | `Field_Ops`, `Lab_Maintenance`, `Travel`; Ben handoff task free of Wh/battery/airline/calibration keywords |
| `apps/files` | 48 | 48 | 5 flat folders, 43 plain-text files, 44/64 assets (29092 B) |

## Distinct Historical Dates by Month

| Month | Mail | Messages | Notes | Tasks | Files | All Apps |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-07 | 9 | 6 | 3 | 6 | 7 | 20 |
| 2025-08 | 8 | 5 | 4 | 4 | 2 | 19 |
| 2025-09 | 7 | 4 | 3 | 7 | 3 | 15 |
| 2025-10 | 7 | 5 | 3 | 4 | 4 | 16 |
| 2025-11 | 6 | 4 | 3 | 7 | 3 | 15 |
| 2025-12 | 7 | 5 | 3 | 4 | 0 | 14 |
| 2026-01 | 8 | 4 | 3 | 6 | 6 | 17 |
| 2026-02 | 7 | 4 | 5 | 7 | 2 | 16 |
| 2026-03 | 8 | 6 | 4 | 5 | 6 | 20 |
| 2026-04 | 6 | 6 | 4 | 5 | 4 | 18 |
| 2026-05 | 10 | 9 | 5 | 6 | 7 | 23 |
| 2026-06 | 8 | 8 | 7 | 5 | 4 | 12 |

## Safety & Integrity Checks

- `zero_post_cutoff`: **PASS**
- `exact_eastern_dst_offsets`: **PASS**
- `distinct_dates_within_target`: **PASS**
- `mail_count_within_target`: **PASS**
- `messages_count_within_target`: **PASS**
- `notes_count_within_target`: **PASS**
- `tasks_count_within_target`: **PASS**
- `files_count_within_target`: **PASS**
- `asset_count_within_target`: **PASS**
- `asset_bytes_within_target`: **PASS**
- `asset_integrity`: **PASS**
- `version_added_1to1_fidelity`: **PASS**
- `zero_archive_hiding`: **PASS**
- `uniform_chronological_ids`: **PASS**
- `keyword_isolation_and_neutrality_clean`: **PASS**
- `halifax_nova_scotia_bridge_uniqueness`: **PASS**
- `bulletin_zero_anchor_keywords`: **PASS**
- `privacy_canary_isolation_clean`: **PASS**
- `seed_realism_and_coherence_clean`: **PASS**
- `policies_and_event_verified`: **PASS**
- `agent_queries_verified`: **PASS**
