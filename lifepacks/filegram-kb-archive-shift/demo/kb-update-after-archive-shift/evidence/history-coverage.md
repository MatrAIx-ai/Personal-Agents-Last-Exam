# History coverage

Run `node lifepacks/filegram-kb-archive-shift/authoring/history-coverage.cjs` from the repository root. Core loaded and reset all four Apps. The report covers 2025-02-03 through 2026-04-12 in Asia/Tokyo (+09:00). Zero seed timestamps reach or exceed 2026-04-13T09:15:00+09:00. Tuesday events are outside the seeds.

Counts use Files history[].at and versions[].at, Mail sent_at and received_at, Notes updated_at and Messages created_at. Each column counts distinct dates. The final column takes the union across Apps. This focused consulting workspace covers research, workshops and correspondence on 223 dates across 14 months, including two partial endpoint months. It excludes unrelated daily activity such as commuting and routine personal reminders.

| Month | Files | Mail | Notes | Messages | All Apps |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-02 | 9 | 3 | 2 | 3 | 13 |
| 2025-03 | 13 | 5 | 2 | 3 | 17 |
| 2025-04 | 9 | 3 | 2 | 3 | 13 |
| 2025-05 | 11 | 4 | 2 | 3 | 13 |
| 2025-06 | 12 | 4 | 2 | 3 | 16 |
| 2025-07 | 12 | 4 | 2 | 2 | 14 |
| 2025-08 | 11 | 3 | 2 | 2 | 13 |
| 2025-09 | 12 | 5 | 3 | 4 | 14 |
| 2025-10 | 10 | 3 | 2 | 3 | 14 |
| 2025-11 | 11 | 6 | 2 | 3 | 17 |
| 2025-12 | 11 | 3 | 3 | 1 | 14 |
| 2026-01 | 13 | 3 | 3 | 2 | 16 |
| 2026-02 | 13 | 3 | 3 | 1 | 17 |
| 2026-03 | 13 | 21 | 18 | 15 | 22 |
| 2026-04 | 7 | 8 | 7 | 5 | 10 |
| Total | 167 | 78 | 55 | 53 | 223 |

Notes contains 30 archived and 25 active entries. Mail contains 50 archived, 23 inbox and 12 sent records. Messages contains 70 messages across 6 conversations.

Files holds 269 history actions, 41 version additions matched one-to-one with immutable versions, 6 early trashed drafts and six verified earlier-edition pairs. Its 41 assets use 11195 decoded bytes, leaving 23 slots and 1037381 bytes. Historical Mail attachments use a separate 5 slots. Both past Kuroda deliveries match earlier staged bytes.

[JSON evidence](history-coverage.json) includes the date sets, paired hashes, delivery times and source SHA-256 values relative to [environment/workspace](../../../tasks/kb-update-after-archive-shift/environment/workspace/). [Persona](../../../tasks/kb-update-after-archive-shift/context/user/persona.json) links the historical records to Yuki. Workshop folders track client portal work as it moves through intake, fieldwork, review, invoicing and closure. The underlying client worksheets remain outside this workspace.
