# Add Food

Workflow `add-food`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-search-avocado.png](01-search-avocado.png) | FOOD, type “avocado”, SEARCH: the raw food first; the whole page is dimmed behind the dialog | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search avocado: 27 matches, first “Avocado, raw” |
| 2 | [02-show-more.png](02-show-more.png) | Show more: all 27 avocado matches; the address keeps more=1 (a reload after this step shows the same list) | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search avocado limit 50: 27 of 27 |
| 3 | [03-custom-tab.png](03-custom-tab.png) | Type “granola”, Custom tab: only her own foods | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 4 | [04-recipes-and-sources.png](04-recipes-and-sources.png) | Recipes tab with “soup”, then Common Foods, Branded and Restaurants | `morselog.foods.search` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 5 | [05-show-more-many.png](05-show-more-many.png) | Search “chicken” (1100 matches), Show more: the first 50, and the page says to type more of the name | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search chicken limit 50: 50 of 1100 |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 6 | [06-nutrient-filter.png](06-nutrient-filter.png) | Nutrient filter: Sodium less than 140 mg per serving, Apply: 171 of the 1100 chicken matches; Show more lists 50 | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search chicken, sodium lt 140 per serving: 171 matches |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 7 | [07-empty-amount.png](07-empty-amount.png) | Clear the amount and ADD TO DIARY: “Enter an amount greater than 0 and no more than 10,000.”, and nothing is sent | `—` |  |  |  |
| 8 | [08-zero-amount.png](08-zero-amount.png) | Amount 0 and ADD TO DIARY: the App refuses it (invalid_amount), with the same message | `morselog.entries.add` | food fdc-171688 | invalid_amount, request_id ml-web-99452a38-aa12-4a0f-a2e9-a69ab89474ee, nothing applied |  |
| 9 | [09-chosen.png](09-chosen.png) | Search “apples raw with skin”, choose it; 150 g, Lunch; the preview updates | `—` |  |  |  |
| 10 | [10-added.png](10-added.png) | ADD TO DIARY: 150 g logged to Lunch on Nov 16; the entry shows in Lunch and the Lunch line counts it | `morselog.entries.add` | entry ent-008676 rev 1 | committed, version 2.1, request_id ml-web-16a6d60d-82df-47b8-a5bc-92dd66225d8e | diary.get 2026-11-16: ent-008676 lunch 150 g, logged, rev 1, 78 kcal |
