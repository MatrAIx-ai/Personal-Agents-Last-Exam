# Custom foods

Workflow `custom-food`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Each step is a real
click or keystroke in Chromium; the MCP column is the Agent MCP tool the GUI called through `/api/call`, and the readback
column is what a separate MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-list.png](01-list.png) | Rail: Foods, Custom Foods: every food, Sorted by Most Recent, in a scrolling list | `morselog.foods.search` |  | ok (read), version 2.17 | foods.search custom sort recent: 37 active foods, newest Protein Smoothie, Veggie Wrap, Homemade Granola |
| 2 | [02-sorted-name.png](02-sorted-name.png) | Choose Sorted by Name | `morselog.foods.search` |  | ok (read), version 2.17 | foods.search custom sort name: first Avocado Toast (cafe) |
| 3 | [03-searched.png](03-searched.png) | Back to Sorted by Most Recent, then search “granola” | `morselog.foods.search` |  | ok (read), version 2.17 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.17 |  |
| 4 | [04-create-form.png](04-create-form.png) | CREATE FOOD: name, category, serving 1/4 cup = 30 g, label values per serving | `—` |  |  |  |
| 5 | [05-created.png](05-created.png) | CREATE FOOD opens the new food | `morselog.foods.create_custom` | food cf-0041 v1 | committed, version 2.18, request_id ml-web-509b3245-9c90-4238-bc8d-dad4a6173768 | foods.get cf-0041 v1, 500 kcal per 100 g |
| 6 | [06-duplicate-name.png](06-duplicate-name.png) | Create another food with the same name: duplicate_name | `morselog.foods.create_custom` |  | duplicate_name, request_id ml-web-35070a15-29b8-4a40-9b16-932c742e6970, nothing applied |  |
| 7 | [07-new-version.png](07-new-version.png) | Edit: rename and change protein, SAVE NEW VERSION | `morselog.foods.update_custom` | food cf-0041 v2 | committed, version 2.19, request_id ml-web-8f2abaae-5598-4131-95e8-c48c77d696d6 | foods.get: version 2, 2 versions |
| 8 | [08-archived.png](08-archived.png) | Archive and confirm: Edit and Log are disabled | `morselog.foods.archive_custom` | food cf-0041 v2 | committed, version 2.20, request_id ml-web-bf6fe249-8a46-417f-aadc-fcdd3de68b19 | foods.get: status archived |
| 9 | [09-log-from-detail.png](09-log-from-detail.png) | Open Homemade Granola, Log this food: the Add Food dialog opens on Custom with it found | `morselog.diary.get` | day 2026-11-18 rev 5 | ok (read), version 2.20 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.20 |  |
