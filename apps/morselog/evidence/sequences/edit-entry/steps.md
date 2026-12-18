# Edit, move and delete a diary entry

Workflow `edit-entry`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-edit-amount.png](01-edit-amount.png) | Click the entry; change the amount to 2 | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.1 |  |
| 2 | [02-saved-amount.png](02-saved-amount.png) | SAVE | `morselog.entries.update` | entry ent-008676 rev 2 | committed, version 2.2, request_id ml-web-bcf501cd-8694-4f52-9e23-52e8199a144e | diary.get: amount 2, rev 2 |
| 3 | [03-moved-meal.png](03-moved-meal.png) | Change the meal to Lunch and SAVE | `morselog.entries.update` | entry ent-008676 rev 3 | committed, version 2.3, request_id ml-web-875b9d86-ad41-4ca3-be6e-f10bd8bc6c9c | diary.get: meal lunch, rev 3 |
| 4 | [04-moved-day.png](04-moved-day.png) | Change the date to Nov 16 and SAVE; the entry is now on Nov 16 | `morselog.entries.update` | entry ent-008676 rev 4 | committed, version 2.4, request_id ml-web-1b39e440-5fef-4c6c-a949-68063d9a4e0a | diary.get 2026-11-16 has ent-008676 |
| 5 | [05-confirm-delete.png](05-confirm-delete.png) | SAVE with no change (nothing sent), then DELETE asks first | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.4 |  |
| 6 | [06-deleted.png](06-deleted.png) | Delete | `morselog.entries.delete` | entry ent-008676 rev 5 | committed, version 2.5, request_id ml-web-ef747d63-b1f0-4f49-922a-ef27b4bdcbd3 | diary.get 2026-11-16 no longer lists ent-008676 (deleted) |
