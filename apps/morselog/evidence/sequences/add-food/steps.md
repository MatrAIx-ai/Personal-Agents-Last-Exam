# Add Food

Workflow `add-food`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-search-apple.png](01-search-apple.png) | FOOD, type “apple”, SEARCH: raw apples first; the whole page is dimmed behind the dialog | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search apple: 33 matches, first “Apples, raw, without skin” |
| 2 | [02-custom-tab.png](02-custom-tab.png) | Type “granola”, Custom tab: only her own foods | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 3 | [03-recipes-and-common.png](03-recipes-and-common.png) | Recipes tab with “soup”, then Common Foods (catalog only) | `morselog.foods.search` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 4 | [04-nutrient-filter.png](04-nutrient-filter.png) | Nutrient filter: Total Sugars at most 5 g per 100 g, Apply | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search with the filter: 0 matches |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 5 | [05-empty-amount.png](05-empty-amount.png) | Clear the amount and ADD TO DIARY: “Enter an amount greater than 0 and no more than 10,000.”, and nothing is sent | `—` |  |  |  |
| 6 | [06-zero-amount.png](06-zero-amount.png) | Amount 0 and ADD TO DIARY: the App refuses it (invalid_amount), with the same message | `morselog.entries.add` | food fdc-171688 | invalid_amount, request_id ml-web-9cabd473-f81e-41a7-a2c9-c407885c5bbe, nothing applied |  |
| 7 | [07-chosen.png](07-chosen.png) | Search “apples raw with skin”, choose it; 150 g, Lunch; the preview updates | `—` |  |  |  |
| 8 | [08-added.png](08-added.png) | ADD TO DIARY: 150 g logged to Lunch on Nov 16; the entry shows in Lunch and the Lunch line counts it | `morselog.entries.add` | entry ent-008676 rev 1 | committed, version 2.1, request_id ml-web-bc26dccf-e7e7-4edf-a456-f10b347f2de4 | diary.get 2026-11-16: ent-008676 lunch 150 g, logged, rev 1, 78 kcal |
