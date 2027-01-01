# Day note

Workflow `day-note`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-write-note.webp](01-write-note.webp) | NOTE, type a note with markup characters | `—` |  |  |  |
| 2 | [02-note-saved.webp](02-note-saved.webp) | SAVE NOTE: the note row shows the literal text | `morselog.days.set_note` | day 2026-11-18 rev 1 | committed, version 2.8, request_id ml-web-2d8c5f65-cb4a-4537-8916-2a59a989c885 | diary.get: day.note equals the typed text |
| 3 | [03-note-edited.webp](03-note-edited.webp) | Day menu, Edit day note, SAVE NOTE | `morselog.days.set_note` | day 2026-11-18 rev 2 | committed, version 2.9, request_id ml-web-f93660c4-6b4f-40be-9ed8-cf2944f1469c | diary.get: note updated |
| 4 | [04-note-deleted.webp](04-note-deleted.webp) | Click the note row, DELETE NOTE, confirm | `morselog.days.set_note` | day 2026-11-18 rev 4 | committed, version 2.11, request_id ml-web-8c1b7bc2-bfdf-474f-b0e8-295eec2778e2 | diary.get: no note |
