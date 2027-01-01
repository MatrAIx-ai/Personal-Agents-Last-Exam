# Copy a meal and a day

Workflow `copy`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-copy-meal-dialog.webp](01-copy-meal-dialog.webp) | Copy Breakfast of Nov 16 to Nov 18, Snacks | `—` |  |  |  |
| 2 | [02-copied-meal.webp](02-copied-meal.webp) | COPY | `morselog.entries.copy` | entries ent-008677, ent-008678, ent-008679, ent-008680 | committed, version 2.6, request_id ml-web-9a55f54b-21f9-4c04-b715-541d85dd5520 | diary.get 2026-11-18: 10 entries (+4 in Snacks) |
| 3 | [03-copy-day-refused.webp](03-copy-day-refused.webp) | Day menu, Copy this day to Nov 17: refused, Nov 17 is completed (day_completed) | `morselog.entries.copy` |  | day_completed, request_id ml-web-67c18211-5dd5-4baa-9d5b-08132dd0ba43, nothing applied |  |
| 4 | [04-copied-day.webp](04-copied-day.webp) | Change the date to Nov 18 and COPY: 14 foods copied | `morselog.entries.copy` | entries ent-008681, ent-008682, ent-008683, ent-008684, ent-008685, ent-008686, ent-008687, ent-008688, ent-008689, ent-008690, ent-008691, ent-008692, ent-008693, ent-008694 | committed, version 2.7, request_id ml-web-b25fc47a-1c97-49de-8b61-e38599906a80 | diary.get 2026-11-18: 24 entries |
