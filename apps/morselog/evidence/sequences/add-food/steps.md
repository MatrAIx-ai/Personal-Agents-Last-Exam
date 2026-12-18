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
| 5 | [05-chosen.png](05-chosen.png) | Search “apples raw with skin”, choose it; 1.5 × cup, quartered or chopped, Snacks; the preview updates | `morselog.foods.search` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.foods.get` | food fdc-171688 v1 | ok (read), version 2.0 |  |
| 6 | [06-added.png](06-added.png) | ADD TO DIARY: the entry shows in Snacks | `morselog.entries.add` | entry ent-008676 rev 1 | committed, version 2.1, request_id ml-web-f2fcfdfd-a6ad-46f7-afee-de0be4e9e868 | diary.get: ent-008676 snacks 1.5 cup, quartered or chopped rev 1 |
