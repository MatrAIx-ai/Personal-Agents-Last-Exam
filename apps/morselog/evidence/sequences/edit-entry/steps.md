# Edit, move and delete a diary entry

Workflow `edit-entry`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-edit-amount.webp](01-edit-amount.webp) | Click the entry; change the amount to 200 g | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.1 |  |
| 2 | [02-saved-amount.webp](02-saved-amount.webp) | SAVE | `morselog.entries.update` | entry ent-008676 rev 2 | committed, version 2.2, request_id ml-web-ca0b271c-6035-4331-9f81-72c13cadbeb9 | diary.get: amount 200 g, rev 2 |
| 3 | [03-moved-meal.webp](03-moved-meal.webp) | Change the meal to Snacks and SAVE | `morselog.entries.update` | entry ent-008676 rev 3 | committed, version 2.3, request_id ml-web-ed6c916b-1f66-4af9-a58b-d4ae9350fa65 | diary.get: meal snacks, rev 3 |
| 4 | [04-moved-day.webp](04-moved-day.webp) | Change the date to Nov 18 (today) and SAVE; the entry is now on Nov 18 | `morselog.entries.update` | entry ent-008676 rev 4 | committed, version 2.4, request_id ml-web-35f918e1-350f-482b-b4e7-ca6586563e3d | diary.get 2026-11-18 has ent-008676 |
| 5 | [05-confirm-delete.webp](05-confirm-delete.webp) | SAVE with the amount empty, then with no change: each is refused in the form and nothing is sent; then DELETE asks first | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.4 |  |
| 6 | [06-deleted.webp](06-deleted.webp) | Delete | `morselog.entries.delete` | entry ent-008676 rev 5 | committed, version 2.5, request_id ml-web-7dbd6227-7d47-4a96-8d64-b645b7879c51 | diary.get 2026-11-18 no longer lists ent-008676 (deleted) |
