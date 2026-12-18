# Edit, move and delete a diary entry

Workflow `edit-entry`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-edit-amount.png](01-edit-amount.png) | Click the entry; change the amount to 200 g | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.1 |  |
| 2 | [02-saved-amount.png](02-saved-amount.png) | SAVE | `morselog.entries.update` | entry ent-008676 rev 2 | committed, version 2.2, request_id ml-web-b576f655-6244-4c97-99bf-65504066142d | diary.get: amount 200 g, rev 2 |
| 3 | [03-moved-meal.png](03-moved-meal.png) | Change the meal to Snacks and SAVE | `morselog.entries.update` | entry ent-008676 rev 3 | committed, version 2.3, request_id ml-web-758188d2-4037-4410-a80f-8824043752e7 | diary.get: meal snacks, rev 3 |
| 4 | [04-moved-day.png](04-moved-day.png) | Change the date to Nov 18 (today) and SAVE; the entry is now on Nov 18 | `morselog.entries.update` | entry ent-008676 rev 4 | committed, version 2.4, request_id ml-web-7a5251ca-4a50-49e7-a07c-a573759a4782 | diary.get 2026-11-18 has ent-008676 |
| 5 | [05-confirm-delete.png](05-confirm-delete.png) | SAVE with the amount empty, then with no change: each is refused in the form and nothing is sent; then DELETE asks first | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.4 |  |
| 6 | [06-deleted.png](06-deleted.png) | Delete | `morselog.entries.delete` | entry ent-008676 rev 5 | committed, version 2.5, request_id ml-web-b3a70b5e-df78-4274-ba97-95c58dae5aac | diary.get 2026-11-18 no longer lists ent-008676 (deleted) |
