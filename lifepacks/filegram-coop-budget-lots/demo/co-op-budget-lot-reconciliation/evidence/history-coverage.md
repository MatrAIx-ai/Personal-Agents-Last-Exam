# History Coverage & Workspace Integrity Report

- **Timezone:** `America/Los_Angeles`
- **Pre-Session Cutoff:** `2026-05-11T09:00:00-07:00`
- **Date Span:** `2025-07-07` through `2026-05-10`
- **Globally Deduplicated Calendar Dates:** **172** (target: 150–180)

## Per-Source Distinct Dates & Record Counts

| App | Distinct Dates | Seed Records | Notes |
| :--- | ---: | ---: | :--- |
| `apps/files` | 125 | 43 | 16 folders, 27 plain-text files, 188 `history[]` entries |
| `examples/apps/mail` | 80 | 85 | 50 archived, 27 inbox, 8 sent, plus 2 Tuesday `mail.deliver` events |
| `apps/notes` | 52 | 55 | 25 active, 30 archived including Oct 14 and Feb 18 |
| `apps/messages` | 44 | 70 | 6 threads (Devon Park 21, Nina Patel 8, Dock Volunteers 14, Cashier Shifts 10, Building & Cooler Maintenance 12, Marcus Bell 5) |

## Counting method

Selected synthetic task history before session 1. Tuesday deliveries and rollout actions excluded.
Run `node lifepacks/filegram-coop-budget-lots/authoring/history-coverage.cjs` from the repository root. The script loads 253 records through Core using the delivered seeds, bindings, policies and Files bundle. It counts each Pacific calendar day once across all sources. Missing required or invalid timestamps stop the calculation. Dates at or after the cutoff are excluded and fail verification.

| Workspace input | Occurrence fields | SHA-256 |
| --- | --- | --- |
| `files/seed.json` | created_at, updated_at, history[].at and versions[].at | `e078170b02a3b3e4c320cfa991e7c70075e07e76eb7b223ba782cd5921d384a4` |
| `mail/seed.json` | received_at and sent_at when present | `e957ffc1382c2902b37be38eceab529f8e0b31a715fbad4267c3ca3ddb3fac1c` |
| `notes/seed.json` | created_at, updated_at, history[].at and revisions[].at | `3e105626316e8a146f3b109975dd974f3b3557f35b7b68cba165499c4b3c2530` |
| `messages/seed.json` | created_at, updated_at, sent_at, received_at, history[].at and edits[].at | `3031fee9c00399dcb0881321f40dc3c4302409edcb13d5b221c860137ac3f69a` |

The JSON report includes record IDs and exact dates by source. The package manifest also identifies the input assets, bindings and catalog.

## Distinct dates by month

| Month | Files | Mail | Notes | Messages | All apps | Folder activity only |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-07 | 13 | 5 | 4 | 5 | 18 | 7 |
| 2025-08 | 14 | 6 | 4 | 3 | 19 | 7 |
| 2025-09 | 13 | 5 | 4 | 4 | 18 | 8 |
| 2025-10 | 13 | 6 | 3 | 5 | 17 | 4 |
| 2025-11 | 12 | 7 | 3 | 2 | 15 | 4 |
| 2025-12 | 10 | 6 | 4 | 3 | 14 | 3 |
| 2026-01 | 15 | 7 | 4 | 3 | 19 | 3 |
| 2026-02 | 10 | 6 | 3 | 3 | 12 | 2 |
| 2026-03 | 11 | 11 | 3 | 3 | 16 | 1 |
| 2026-04 | 11 | 14 | 14 | 8 | 17 | 0 |
| 2026-05 | 3 | 7 | 6 | 5 | 7 | 0 |

Of 172 dates, 39 have only folder history. The other 133 include file activity, a note, mail or a team message.

## Representative records retrieved as the agent

The script checks each returned ID and a content excerpt. For Files it follows the metadata lookup with a version 2 read.

| Local date | Record | Query | What the record shows |
| --- | --- | --- | --- |
| 2025-10-14 | `note-buying-priorities` | `notes.list({"query":"committee minutes","include_inactive":true})` | Committee vote protects staples during overruns alongside routine hall and cooler business. |
| 2025-11-06 | `file-sgm-nov-quote` | `files.get({"id":"file-sgm-nov-quote"})` | November v2 retains one case and $910 of grains. |
| 2025-12-09 | `m-marcus-dispute-rule` | `mail.search({"query":"Marcus"})` | Marcus explains the lost $420 credit and the two different attachment decisions. |
| 2026-02-11 | `file-sgm-feb-quote` | `files.get({"id":"file-sgm-feb-quote"})` | February v2 retains two cases and $900 of grains. |
| 2026-02-18 | `note-privacy-and-board-packet` | `notes.list({"query":"Treasurer Check-in","include_inactive":true})` | Treasurer check-in covers packet routing, confidentiality and the dock handoff. |
| 2026-03-12 | `msg-priya-devon-handoff` | `messages.list({"query":"monthly board restock"})` | Priya confirms the handoff with Devon. |
| 2026-05-07 | `m-2026-05-orientation` | `mail.search({"query":"welcome folders"})` | Nina coordinates the orientation room and supplies. |
| 2026-05-10 | `msg-devon-may-staging` | `messages.list({"query":"Incoming_Dump"})` | Devon stages two active quotes and two pending disputes. |

## Asset Budget & Safety Checks

- **Seed assets:** 33 / 64 (target ≤ 34; **31 slots free** for agent writes)
- **Decoded bytes:** 10286 B / 1048576 B (target < 286720 B)
- `zero_post_cutoff`: **PASS**
- `asset_integrity`: **PASS**
- `archive_visibility`: **PASS**
- `agent_queries_verified`: **PASS**
- `version_added_1to1_fidelity`: **PASS**
- `hardship_isolation_clean`: **PASS**
- `asset_count_within_target`: **PASS**
- `asset_bytes_within_target`: **PASS**
- `distinct_dates_within_target`: **PASS**
