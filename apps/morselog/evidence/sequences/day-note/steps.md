# Day note

Workflow `day-note`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-write-note.png](01-write-note.png) | NOTE, type a note with markup characters | `—` |  |  |  |
| 2 | [02-note-saved.png](02-note-saved.png) | SAVE NOTE: the note row shows the literal text | `morselog.days.set_note` | day 2026-11-18 rev 1 | committed, version 2.8, request_id ml-web-2b0e96cd-28dc-4217-a68d-a37098159f2a | diary.get: day.note equals the typed text |
| 3 | [03-note-edited.png](03-note-edited.png) | Day menu, Edit day note, SAVE NOTE | `morselog.days.set_note` | day 2026-11-18 rev 2 | committed, version 2.9, request_id ml-web-73541295-d5c5-414f-8a65-7475536ef171 | diary.get: note updated |
| 4 | [04-note-deleted.png](04-note-deleted.png) | Click the note row, DELETE NOTE, confirm | `morselog.days.set_note` | day 2026-11-18 rev 3 | committed, version 2.10, request_id ml-web-d4e31666-166c-4bbf-83d4-0dc050119135 | diary.get: no note |
