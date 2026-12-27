# History coverage

Run `node lifepacks/filegram-kb-archive-shift/authoring/history-coverage.cjs` from the repository root. Core loaded and reset all four Apps. The report covers 2025-02-03 through 2026-04-12 in Asia/Tokyo (+09:00). Zero seed timestamps reach or exceed 2026-04-13T09:15:00+09:00. Tuesday events are outside the seeds.

Counts use Files history[].at and versions[].at, Mail sent_at and received_at, Notes updated_at and Messages created_at. Each column counts distinct dates. The final column takes the union across Apps. This focused consulting workspace covers research, workshops, routine briefings, and formal review-track correspondence on 228 dates across 14 months, including two partial endpoint months. Zero decisive or background records are hidden in archive folders.

| Month | Files | Mail | Notes | Messages | All Apps |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-02 | 9 | 7 | 3 | 7 | 13 |
| 2025-03 | 13 | 9 | 2 | 8 | 17 |
| 2025-04 | 9 | 7 | 3 | 9 | 13 |
| 2025-05 | 11 | 7 | 2 | 8 | 13 |
| 2025-06 | 12 | 10 | 3 | 10 | 17 |
| 2025-07 | 12 | 7 | 2 | 9 | 14 |
| 2025-08 | 11 | 8 | 3 | 10 | 14 |
| 2025-09 | 12 | 7 | 3 | 9 | 14 |
| 2025-10 | 10 | 9 | 3 | 8 | 15 |
| 2025-11 | 12 | 9 | 2 | 8 | 17 |
| 2025-12 | 11 | 8 | 4 | 9 | 14 |
| 2026-01 | 14 | 8 | 4 | 11 | 17 |
| 2026-02 | 13 | 11 | 4 | 9 | 17 |
| 2026-03 | 14 | 23 | 19 | 19 | 23 |
| 2026-04 | 7 | 9 | 7 | 8 | 10 |
| Total | 170 | 139 | 64 | 142 | 228 |

Notes contains 64 active entries (0 archived). Mail contains 147 inbox and 25 sent records (0 archived). Messages contains 203 active messages across 7 conversations.

On March 31 Yuki points Kenji to Seminar_Notes in message msg-0183. The roundtable file identifies the November arrangement and applies both rules to every April assignment under it. The message omits the client, spread and custodian. Haruka's November signature is the only Otemachi reference in Mail.

Files holds 284 history actions, 46 version additions matched one-to-one with immutable versions, 6 early trashed drafts, 4 verified formal review-track earlier-edition pairs (Nov 2025–Feb 2026), and 2 Q1 2026 routine in-place KB edits without archive copies. Its 46 assets use 12733 decoded bytes, leaving 18 slots and 1035843 bytes. Historical Mail attachments use a separate 9 slots. Both past formal Kuroda deliveries (`kuroda_2025-12/`, `kuroda_2026-02/`) and all four recent Q1 routine latest-version-only deliveries (`kuroda_2026-03_note/`, `aoba_2026-03/`, `senda_2026-03/`, `midori_2026-04/`) match their staged bytes.

[JSON evidence](history-coverage.json) includes the date sets, paired hashes, delivery times and source SHA-256 values relative to [environment/workspace](../../../tasks/kb-update-after-archive-shift/environment/workspace/). [Persona](../../../tasks/kb-update-after-archive-shift/context/user/persona.json) links the historical records to Yuki.
