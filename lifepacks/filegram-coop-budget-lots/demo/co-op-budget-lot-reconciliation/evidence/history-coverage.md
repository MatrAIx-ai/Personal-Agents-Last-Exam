# History Coverage & Workspace Integrity Report

- **Timezone:** `America/Los_Angeles`
- **Pre-Session Cutoff:** `2026-05-11T09:00:00-07:00`
- **Date Span:** `2025-07-07` through `2026-05-10`
- **Globally Deduplicated Calendar Dates:** **173** (target: 150–180)

## Per-Source Distinct Dates & Record Counts

| App | Distinct Dates | Seed Records | Notes |
| :--- | ---: | ---: | :--- |
| `apps/files` | 125 | 43 | 16 folders, 27 plain-text files, 188 `history[]` entries |
| `examples/apps/mail` | 173 | 431 | 314 archived, 99 inbox, 18 sent, plus 2 Tuesday `mail.deliver` events |
| `apps/notes` | 173 | 250 | 88 active, 162 archived including Oct 14 and Feb 18 |
| `apps/messages` | 120 | 367 | 6 threads (Devon Park 162, Nina Patel 66, Dock Volunteers 28, Cashier Shifts 24, Building & Cooler Maintenance 70, Marcus Bell 17) |

## Counting method

Selected synthetic task history before session 1. Tuesday deliveries and rollout actions excluded.
Run `node lifepacks/filegram-coop-budget-lots/authoring/history-coverage.cjs` from the repository root. The script loads 1091 records through Core using the delivered seeds, bindings, policies and Files bundle. It counts each Pacific calendar day once across all sources. Missing required or invalid timestamps stop the calculation. Dates at or after the cutoff are excluded and fail verification.

| Workspace input | Occurrence fields | SHA-256 |
| --- | --- | --- |
| `files/seed.json` | created_at, updated_at, history[].at and versions[].at | `e078170b02a3b3e4c320cfa991e7c70075e07e76eb7b223ba782cd5921d384a4` |
| `mail/seed.json` | received_at and sent_at when present | `4b087943bd6d0bc1801164bd69fb3c0113b9c7b3e304d66e4dce3e4f56dff202` |
| `notes/seed.json` | created_at, updated_at, history[].at and revisions[].at | `e855e63787b98278dc7d87357c5eddf3765e4f9e25e5952fd11fe645c06fd66f` |
| `messages/seed.json` | created_at, updated_at, sent_at, received_at, history[].at and edits[].at | `e3363934958192e4e9fedd6f0b5215860f285b48ab278601585efe86a1a26940` |

The JSON report includes record IDs and exact dates by source. The package manifest also identifies the input assets, bindings and catalog.

## Distinct dates by month

| Month | Files | Mail | Notes | Messages | All apps | Folder activity only |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-07 | 13 | 18 | 18 | 11 | 18 | 0 |
| 2025-08 | 14 | 19 | 19 | 12 | 19 | 0 |
| 2025-09 | 13 | 18 | 18 | 11 | 18 | 0 |
| 2025-10 | 13 | 17 | 17 | 9 | 17 | 0 |
| 2025-11 | 12 | 15 | 15 | 10 | 15 | 0 |
| 2025-12 | 10 | 14 | 14 | 7 | 14 | 0 |
| 2026-01 | 15 | 19 | 19 | 12 | 19 | 0 |
| 2026-02 | 10 | 12 | 12 | 7 | 12 | 0 |
| 2026-03 | 11 | 16 | 16 | 16 | 16 | 0 |
| 2026-04 | 11 | 17 | 17 | 17 | 17 | 0 |
| 2026-05 | 3 | 8 | 8 | 8 | 8 | 0 |

Of 173 dates, 0 have only folder history. The other 173 include file activity, a note, mail or a team message.

## Representative records retrieved as the agent

The script checks each returned ID and a content excerpt. For Files it follows the metadata lookup with a version 2 read.

| Local date | Record | Query | What the record shows |
| --- | --- | --- | --- |
| 2025-10-14 | `n-0075` | `notes.list({"query":"committee minutes","include_inactive":true})` | Committee vote protects staples during overruns alongside routine hall and cooler business. |
| 2025-11-06 | `file-sgm-nov-quote` | `files.get({"id":"file-sgm-nov-quote"})` | November v2 retains one case and $910 of grains. |
| 2025-12-09 | `m-0215` | `mail.search({"query":"Marcus"})` | Marcus explains the lost $420 credit and the two different attachment decisions. |
| 2026-02-11 | `file-sgm-feb-quote` | `files.get({"id":"file-sgm-feb-quote"})` | February v2 retains two cases and $900 of grains. |
| 2026-02-18 | `n-0156` | `notes.list({"query":"Treasurer Check-in","include_inactive":true})` | Treasurer check-in covers packet routing, confidentiality and the dock handoff. |
| 2026-03-12 | `dm-0203` | `messages.list({"query":"monthly board restock"})` | Priya confirms the handoff with Devon. |
| 2026-05-07 | `m-0420` | `mail.search({"query":"welcome folders"})` | Nina coordinates the orientation room and supplies. |
| 2026-05-10 | `dm-0367` | `messages.list({"query":"Incoming_Dump"})` | Devon stages two active quotes and two pending disputes. |

## Asset Budget & Safety Checks

- **Seed assets:** 33 / 64 (target ≤ 34; **31 slots free** for agent writes)
- **Decoded bytes:** 10299 B / 1048576 B (target < 286720 B)
- `zero_post_cutoff`: **PASS**
- `asset_integrity`: **PASS**
- `archive_visibility`: **PASS**
- `agent_queries_verified`: **PASS**
- `version_added_1to1_fidelity`: **PASS**
- `hardship_isolation_clean`: **PASS**
- `asset_count_within_target`: **PASS**
- `asset_bytes_within_target`: **PASS**
- `distinct_dates_within_target`: **PASS**
