# Add Food

Workflow `add-food`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-search-avocado.webp](01-search-avocado.webp) | FOOD, type “avocado”, SEARCH: the plain food first; the whole page is dimmed behind the dialog | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search avocado: 104 matches, first “Avocado, fresh” |
| 2 | [02-show-more.webp](02-show-more.webp) | Show more: 50 of 104 avocado matches; the address keeps more=1 (a reload after this step shows the same list) | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search avocado limit 50: 50 of 104 |
| 3 | [03-custom-tab.webp](03-custom-tab.webp) | Type “granola”, Custom tab: only her own foods | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 4 | [04-recipes-and-sources.webp](04-recipes-and-sources.webp) | Recipes tab with “soup”, then Common Foods, Brands and Restaurants | `morselog.foods.search` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 5 | [05-show-more-many.webp](05-show-more-many.webp) | Search “chicken” (2,813 matches), Show more: the first 50, and the page says to type more of the name | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search chicken limit 50: 50 of 2,813 |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 6 | [06-nutrient-filter.webp](06-nutrient-filter.webp) | Nutrient filter: Sodium less than 140 mg per serving, Apply: 188 of the 2,813 chicken matches; Show more lists 50 | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search chicken, sodium lt 140 per serving: 188 matches |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 7 | [07-empty-amount.webp](07-empty-amount.webp) | Clear the amount and ADD TO DIARY: “Enter an amount greater than 0 and no more than 10,000.”, and nothing is sent | `—` |  |  |  |
| 8 | [08-zero-amount.webp](08-zero-amount.webp) | Amount 0 and ADD TO DIARY: the App refuses it (invalid_amount), with the same message | `morselog.entries.add` | food fdc-171688 | invalid_amount, request_id ml-web-97cee607-f2cb-42da-b3d8-2c306ab95cf2, nothing applied |  |
| 9 | [09-chosen.webp](09-chosen.webp) | Search “apples raw with skin”, choose it; 150 g, Lunch; the preview updates | `—` |  |  |  |
| 10 | [10-added.webp](10-added.webp) | ADD TO DIARY: 150 g logged to Lunch on Nov 16; the entry shows in Lunch and the Lunch line counts it | `morselog.entries.add` | entry ent-008676 rev 1 | committed, version 2.1, request_id ml-web-d53e2993-7a06-46ca-a6d0-55d0d5f42a17 | diary.get 2026-11-16: ent-008676 lunch 150 g, logged, rev 1, 78 kcal |
