# Day note

Workflow `day-note`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-write-note.png](01-write-note.png) | NOTE, type a note with markup characters | `—` |  |  |  |
| 2 | [02-note-saved.png](02-note-saved.png) | SAVE NOTE: the note row shows the literal text | `morselog.days.set_note` | day 2026-11-18 rev 1 | committed, version 2.1, request_id ml-web-8fcaf455-06d4-4e8d-95a0-b1672f86aea8 | diary.get: day.note equals the typed text |
| 3 | [03-note-edited.png](03-note-edited.png) | Day menu, Edit day note, SAVE NOTE | `morselog.days.set_note` | day 2026-11-18 rev 2 | committed, version 2.2, request_id ml-web-687e9cfb-0956-4844-ad72-f6148395d5a2 | diary.get: note updated |
| 4 | [04-note-deleted.png](04-note-deleted.png) | Click the note row, DELETE NOTE, confirm | `morselog.days.set_note` | day 2026-11-18 rev 4 | committed, version 2.4, request_id ml-web-e55458cd-1fed-4575-8503-b5f46f67091b | diary.get: no note |
