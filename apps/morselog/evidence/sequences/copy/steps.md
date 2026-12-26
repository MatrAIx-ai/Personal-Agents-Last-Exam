# Copy a meal and a day

Workflow `copy`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-copy-meal-dialog.png](01-copy-meal-dialog.png) | Copy Breakfast of Nov 16 to Nov 18, Snacks | `—` |  |  |  |
| 2 | [02-copied-meal.png](02-copied-meal.png) | COPY | `morselog.entries.copy` | entries ent-008676, ent-008677, ent-008678, ent-008679 | committed, version 2.1, request_id ml-web-d751bf9d-1e5a-45af-9d05-5aa2af4e6e2c | diary.get 2026-11-18: 10 entries (+4 in Snacks) |
| 3 | [03-copy-day-refused.png](03-copy-day-refused.png) | Day menu, Copy this day to Nov 17: refused, Nov 17 is completed (day_completed) | `morselog.entries.copy` |  | day_completed, request_id ml-web-dea25968-9161-4169-96ef-e167ee88732d, nothing applied |  |
| 4 | [04-copied-day.png](04-copied-day.png) | Change the date to Nov 18 and COPY: 14 foods copied | `morselog.entries.copy` | entries ent-008680, ent-008681, ent-008682, ent-008683, ent-008684, ent-008685, ent-008686, ent-008687, ent-008688, ent-008689, ent-008690, ent-008691, ent-008692, ent-008693 | committed, version 2.2, request_id ml-web-c5f07f76-0c1f-4ba2-a92a-f5c012112f77 | diary.get 2026-11-18: 24 entries |
