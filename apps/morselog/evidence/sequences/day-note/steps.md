# Day note

Workflow `day-note`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-write-note.webp](01-write-note.webp) | NOTE, type a note with markup characters | `—` |  |  |  |
| 2 | [02-note-saved.webp](02-note-saved.webp) | SAVE NOTE: the note row shows the literal text | `morselog.days.set_note` | day 2026-11-18 rev 1 | committed, version 2.8, request_id ml-web-fcea717e-bc70-4522-b240-05d31e9b00c0 | diary.get: day.note equals the typed text |
| 3 | [03-note-edited.webp](03-note-edited.webp) | Day menu, Edit day note, SAVE NOTE | `morselog.days.set_note` | day 2026-11-18 rev 2 | committed, version 2.9, request_id ml-web-344e14c4-5f8d-46ca-9edb-6879cfe81e6f | diary.get: note updated |
| 4 | [04-note-deleted.webp](04-note-deleted.webp) | Click the note row, DELETE NOTE, confirm | `morselog.days.set_note` | day 2026-11-18 rev 4 | committed, version 2.11, request_id ml-web-c96d3f3a-6bf7-4b4c-aecc-401fd4a2568b | diary.get: no note |
