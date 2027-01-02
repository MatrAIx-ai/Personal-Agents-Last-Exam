# Record kinds: Kinthread, mirroring WhatsApp

Collected: 2026-12-09 (LAUSD instructional calendars, OPM federal holidays, LADBS temporary special event permits). Seeds: the three later group seeds `fixtures/a-family-care/later/seed.json`, `fixtures/b-school-parents/later/seed.json` and `fixtures/c-friends/later/seed.json`, with their `messages-seed.json` histories. The check reads `fixtures/a-family-care/later/seed.json`, because every group seed carries the same 314 calendar records.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| school_calendar | yes | no | `public-calendar` (LAUSD instructional calendars 2024-25, 2025-26, 2026-27) | 36 | 36 | 36 / 0 / 0 / 0 | |
| public_holiday | yes | no | `public-calendar` (OPM federal holidays) | 22 | 22 | 22 / 0 / 0 / 0 | |
| public_event | yes | no | `public-calendar` (LADBS temporary special event permits, data.lacity.org 8spw-3fhx) | 256 | 256 | 256 / 0 / 0 / 0 | |
| groups | no | no | `a-family-care-later`, `b-school-parents-later`, `c-friends-later` | 0 | 3 | 0 / 0 / 0 / 3 | Private group records. No public source publishes them. |
| messages | no | no | same synthetic sources | 0 | 1,112 | 0 / 0 / 0 / 1,112 | Private group messages. |
| membership | no | no | same synthetic sources | 0 | 54 | 0 / 0 / 0 / 54 | Private membership history. |
| profile_history | no | no | same synthetic sources | 0 | 58 | 0 / 0 / 0 / 58 | Private profile history. |
| role_history | no | no | same synthetic sources | 0 | 51 | 0 / 0 / 0 / 51 | Private role history. |
| vault_field_history | no | no | same synthetic sources | 0 | 14 | 0 / 0 / 0 / 14 | Private vault history. |
| care_note_history | no | no | same synthetic sources | 0 | 88 | 0 / 0 / 0 / 88 | Private care note history. |
| checklist_history | no | no | same synthetic sources | 0 | 8 | 0 / 0 / 0 / 8 | Private checklist history. |
| grants | no | no | same synthetic sources | 0 | 23 | 0 / 0 / 0 / 23 | Private vault access grants. |
| reveals | no | no | same synthetic sources | 0 | 1 | 0 / 0 / 0 / 1 | Private reveal record. |
| activity | no | no | same synthetic sources | 0 | 181 | 0 / 0 / 0 / 181 | Private group activity lines. |
| label_history | no | no | same synthetic sources | 0 | 3 | 0 / 0 / 0 / 3 | Private assistant label history. |

The counts in the lower rows come from `contribution/coverage-report.json`, which counts each dated record once across the three later histories. The checker reads top-level arrays, and the group records sit inside each group or in the separate Messages seed, so `real-data.json` declares the calendar and the groups. The calendar row of the checker joins the three public calendar kinds.

Local collection, calendar: 314 records from 5 saved source files (3 LAUSD PDFs, the OPM holidays page and the LADBS permits export), 1.7 MB, collected on 2026-12-09. The SHA-256 of each saved source is recorded in `contribution/public-calendar.json`, and each real label carries the hash of its own source file.

How the seed was chosen: the calendar keeps every LAUSD instructional date, federal holiday and grouped LADBS special event that falls in the window. Permit rows for the same event with overlapping or adjacent dates are merged into one record, event names are normalized, and street addresses are dropped. The group histories are hand-authored scenarios scheduled by `scripts/build-fixtures.cjs`.

Advisory notes: the overall real share is 314 of 1,907 dated records (16.5%), because the group records are private and synthetic. Every public kind is 100% real. The reviewer accepted this on December 14 to 16, 2026.
