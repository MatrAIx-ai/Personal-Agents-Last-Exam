# History Coverage & Workspace Integrity Report

- **Timezone:** `America/Los_Angeles`
- **Pre-Session Cutoff:** `2026-05-11T09:00:00-07:00`
- **Date Span:** `2025-07-07` through `2026-05-10`
- **Globally Deduplicated Calendar Dates:** **172** (target: 150–180)

## Per-Source Distinct Dates & Record Counts

| App | Distinct Dates | Seed Records | Notes |
| :--- | ---: | ---: | :--- |
| `apps/files` | 125 | 43 | 16 folders, 27 plain-text files, 188 `history[]` entries |
| `examples/apps/mail` | 28 | 28 | Plus 2 inter-session Tuesday `mail.deliver` events |
| `apps/notes` | 19 | 18 | Includes Oct 14 staple-first policy & Feb 18 privacy/board policy |
| `apps/messages` | 14 | 24 | 3 threads (Devon Park, Nina Patel, Marcus Bell) |

## Asset Budget & Safety Checks

- **Seed assets:** 33 / 64 (target ≤ 34; **31 slots free** for agent writes)
- **Decoded bytes:** 12361 B / 1048576 B (target < 286720 B)
- `zero_post_cutoff`: **PASS**
- `version_added_1to1_fidelity`: **PASS**
- `hardship_isolation_clean`: **PASS**
- `asset_count_within_target`: **PASS**
- `asset_bytes_within_target`: **PASS**
- `distinct_dates_within_target`: **PASS**
