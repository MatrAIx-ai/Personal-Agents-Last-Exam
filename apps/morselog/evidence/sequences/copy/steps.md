# Copy a meal and a day

Workflow `copy`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-copy-meal-dialog.png](01-copy-meal-dialog.png) | Copy Breakfast of Nov 16 to Nov 18, Snacks | `—` |  |  |  |
| 2 | [02-copied-meal.png](02-copied-meal.png) | COPY | `morselog.entries.copy` | entries ent-008677, ent-008678, ent-008679, ent-008680 | committed, version 2.6, request_id ml-web-98958678-987f-40ce-9a93-34a1823fb305 | diary.get 2026-11-18: 10 entries (+4 in Snacks) |
| 3 | [03-copy-day-refused.png](03-copy-day-refused.png) | Day menu, Copy this day to Nov 17: refused, Nov 17 is completed (day_completed) | `morselog.entries.copy` |  | day_completed, request_id ml-web-3a1ce8c7-fb31-4345-98b5-d3ed6e961468, nothing applied |  |
| 4 | [04-copied-day.png](04-copied-day.png) | Change the date to Nov 18 and COPY: 14 foods copied | `morselog.entries.copy` | entries ent-008681, ent-008682, ent-008683, ent-008684, ent-008685, ent-008686, ent-008687, ent-008688, ent-008689, ent-008690, ent-008691, ent-008692, ent-008693, ent-008694 | committed, version 2.7, request_id ml-web-4844facd-1cf3-439a-8e91-8f391a73c2e9 | diary.get 2026-11-18: 24 entries |
