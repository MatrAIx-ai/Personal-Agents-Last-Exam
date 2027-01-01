# Custom foods

Workflow `custom-food`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-list.webp](01-list.webp) | Rail: Foods, Custom Foods: every food, last changed first, in a scrolling list | `morselog.foods.search` |  | ok (read), version 2.31 | foods.search custom sort recent: 37 custom foods active and listed, newest Protein Smoothie, Veggie Wrap, Homemade Granola |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.31 |  |
| 2 | [02-sorted-name.webp](02-sorted-name.webp) | Choose “Name, A to Z” | `morselog.foods.search` |  | ok (read), version 2.31 | foods.search custom sort name: first Avocado Toast (cafe) |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.31 |  |
| 3 | [03-searched.webp](03-searched.webp) | Back to “Last changed first”, then search “granola” | `morselog.foods.search` |  | ok (read), version 2.31 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.31 |  |
| 4 | [04-required-marked.webp](04-required-marked.webp) | CREATE FOOD with Protein empty: the field is marked “Required” and nothing is sent | `—` |  |  |  |
| 5 | [05-create-form.webp](05-create-form.webp) | Type the protein (the mark goes) and sodium: name, category, serving 1/4 cup = 30 g, label values per serving | `—` |  |  |  |
| 6 | [06-created.webp](06-created.webp) | CREATE FOOD opens the new food | `morselog.foods.create_custom` | food cf-0041 v1 | committed, version 2.32, request_id ml-web-0a6ed70b-b066-4fe9-b11e-ffae78fa5869 | foods.get cf-0041 v1, 500 kcal per 100 g |
| 7 | [07-duplicate-name.webp](07-duplicate-name.webp) | Create another food with the same name: duplicate_name | `morselog.foods.create_custom` |  | duplicate_name, request_id ml-web-7b06acb1-e77d-4a3c-b19b-2877ddbcff5f, nothing applied |  |
| 8 | [08-new-version.webp](08-new-version.webp) | Edit: rename and change protein, SAVE NEW VERSION | `morselog.foods.update_custom` | food cf-0041 v2 | committed, version 2.33, request_id ml-web-9298412f-8f7b-4254-b765-bc120e1cdafc | foods.get: version 2, 2 versions |
| 9 | [09-archived.webp](09-archived.webp) | Archive and confirm: the food can no longer be edited or logged | `morselog.foods.archive_custom` | food cf-0041 v2 | committed, version 2.34, request_id ml-web-472248c4-635e-4b91-8df7-ef3f1fd24c41 | foods.get: status archived |
| 10 | [10-log-from-detail.webp](10-log-from-detail.webp) | Open Homemade Granola, Log this food: the Add Food dialog opens on Custom with it found | `morselog.diary.get` | exercise  | ok (read), version 2.34 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.34 |  |
