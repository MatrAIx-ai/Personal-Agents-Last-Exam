# Custom foods

Workflow `custom-food`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-list.png](01-list.png) | Rail: Foods, Custom Foods: every food, last changed first, in a scrolling list | `morselog.foods.search` |  | ok (read), version 2.17 | foods.search custom sort recent: 37 custom foods active and listed, newest Protein Smoothie, Veggie Wrap, Homemade Granola |
| 2 | [02-sorted-name.png](02-sorted-name.png) | Choose “Name, A to Z” | `morselog.foods.search` |  | ok (read), version 2.17 | foods.search custom sort name: first Avocado Toast (cafe) |
| 3 | [03-searched.png](03-searched.png) | Back to “Last changed first”, then search “granola” | `morselog.foods.search` |  | ok (read), version 2.17 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.17 |  |
| 4 | [04-required-marked.png](04-required-marked.png) | CREATE FOOD with Protein empty: the field is marked “Required” and nothing is sent | `—` |  |  |  |
| 5 | [05-create-form.png](05-create-form.png) | Type the protein (the mark goes) and sodium: name, category, serving 1/4 cup = 30 g, label values per serving | `—` |  |  |  |
| 6 | [06-created.png](06-created.png) | CREATE FOOD opens the new food | `morselog.foods.create_custom` | food cf-0041 v1 | committed, version 2.18, request_id ml-web-f7d5d306-e4fb-4f8c-8f34-2497b39f3de7 | foods.get cf-0041 v1, 500 kcal per 100 g |
| 7 | [07-duplicate-name.png](07-duplicate-name.png) | Create another food with the same name: duplicate_name | `morselog.foods.create_custom` |  | duplicate_name, request_id ml-web-a8172a6c-bd99-440b-a331-dbfd74dc8f99, nothing applied |  |
| 8 | [08-new-version.png](08-new-version.png) | Edit: rename and change protein, SAVE NEW VERSION | `morselog.foods.update_custom` | food cf-0041 v2 | committed, version 2.19, request_id ml-web-ceb25d20-a55f-44ef-8604-6f20ade1162f | foods.get: version 2, 2 versions |
| 9 | [09-archived.png](09-archived.png) | Archive and confirm: Edit and Log are disabled | `morselog.foods.archive_custom` | food cf-0041 v2 | committed, version 2.20, request_id ml-web-34c24892-3725-4000-9bd8-2b8a72872d92 | foods.get: status archived |
| 10 | [10-log-from-detail.png](10-log-from-detail.png) | Open Homemade Granola, Log this food: the Add Food dialog opens on Custom with it found | `morselog.diary.get` | day 2026-11-18 rev 5 | ok (read), version 2.20 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.20 |  |
