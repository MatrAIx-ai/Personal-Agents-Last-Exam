# Edit, move and delete a diary entry

Workflow `edit-entry`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-edit-amount.webp](01-edit-amount.webp) | Click the entry; change the amount to 200 g | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.1 |  |
| 2 | [02-saved-amount.webp](02-saved-amount.webp) | SAVE | `morselog.entries.update` | entry ent-008676 rev 2 | committed, version 2.2, request_id ml-web-c704203a-6795-4d74-a6f4-7a9ea2432471 | diary.get: amount 200 g, rev 2 |
| 3 | [03-moved-meal.webp](03-moved-meal.webp) | Change the meal to Snacks and SAVE | `morselog.entries.update` | entry ent-008676 rev 3 | committed, version 2.3, request_id ml-web-60b00238-5df9-4148-8778-ebecf72c87b3 | diary.get: meal snacks, rev 3 |
| 4 | [04-moved-day.webp](04-moved-day.webp) | Change the date to Nov 18 (today) and SAVE; the entry is now on Nov 18 | `morselog.entries.update` | entry ent-008676 rev 4 | committed, version 2.4, request_id ml-web-8b60af0e-62db-404f-aff1-7a3b31f853f6 | diary.get 2026-11-18 has ent-008676 |
| 5 | [05-confirm-delete.webp](05-confirm-delete.webp) | SAVE with the amount empty, then with no change: each is refused in the form and nothing is sent; then DELETE asks first | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.4 |  |
| 6 | [06-deleted.webp](06-deleted.webp) | Delete | `morselog.entries.delete` | entry ent-008676 rev 5 | committed, version 2.5, request_id ml-web-58466de9-55de-48a9-b9ef-792f058f3ab3 | diary.get 2026-11-18 no longer lists ent-008676 (deleted) |
