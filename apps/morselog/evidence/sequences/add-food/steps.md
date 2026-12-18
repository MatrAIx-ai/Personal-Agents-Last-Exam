# Add Food

Workflow `add-food`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-search-apple.png](01-search-apple.png) | FOOD, type “apple”, SEARCH: raw apples first; the whole page is dimmed behind the dialog | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search apple: 33 matches, first “Apples, raw, without skin” |
| 2 | [02-show-more.png](02-show-more.png) | Show more: all 33 apple matches; the address keeps more=1 (a reload after this step shows the same list) | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search apple limit 50: 33 of 33 |
| 3 | [03-custom-tab.png](03-custom-tab.png) | Type “granola”, Custom tab: only her own foods | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 4 | [04-recipes-and-common.png](04-recipes-and-common.png) | Recipes tab with “soup”, then Common Foods (catalog only) | `morselog.foods.search` |  | ok (read), version 2.0 |  |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 5 | [05-show-more-many.png](05-show-more-many.png) | Search “chicken” (60 matches), Show more: the first 50, and the page says to type more of the name | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search chicken limit 50: 50 of 60 |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 6 | [06-nutrient-filter.png](06-nutrient-filter.png) | Nutrient filter: Sodium less than 140 mg per serving, Apply: 24 of the 60 chicken matches; Show more lists all 24 | `morselog.foods.search` |  | ok (read), version 2.0 | foods.search chicken, sodium lt 140 per serving: 24 matches |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.0 |  |
| 7 | [07-empty-amount.png](07-empty-amount.png) | Clear the amount and ADD TO DIARY: “Enter an amount greater than 0 and no more than 10,000.”, and nothing is sent | `—` |  |  |  |
| 8 | [08-zero-amount.png](08-zero-amount.png) | Amount 0 and ADD TO DIARY: the App refuses it (invalid_amount), with the same message | `morselog.entries.add` | food fdc-171688 | invalid_amount, request_id ml-web-1514ac29-987a-43d8-80bf-9b36963325ba, nothing applied |  |
| 9 | [09-chosen.png](09-chosen.png) | Search “apples raw with skin”, choose it; 150 g, Lunch; the preview updates | `—` |  |  |  |
| 10 | [10-added.png](10-added.png) | ADD TO DIARY: 150 g logged to Lunch on Nov 16; the entry shows in Lunch and the Lunch line counts it | `morselog.entries.add` | entry ent-008676 rev 1 | committed, version 2.1, request_id ml-web-98b5977d-7bb4-403f-82e8-81a20019225c | diary.get 2026-11-16: ent-008676 lunch 150 g, logged, rev 1, 78 kcal |
