# Saved meals, repeating items and food suggestions

Workflow `meals-repeats`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-meals.png](01-meals.png) | Rail: Foods, Custom Meals | `—` |  |  |  |
| 2 | [02-saved.png](02-saved.png) | FROM THE DIARY: the four foods of Monday’s lunch as one meal | `morselog.meals.save` | meal meal-0011 rev 1 | committed, version 2.1, request_id ml-web-21190b6e-6b45-4c2c-a930-96083620ba9a | meals.get meal-0011: 4 foods |
| 3 | [03-logged.png](03-logged.png) | Log this meal to today’s Lunch: each food is its own entry | `morselog.meals.log` | entries ent-008676, ent-008677, ent-008678, ent-008679 | committed, version 2.2, request_id ml-web-41db1958-3372-4dda-b2ac-ed5f83144a6f | diary.get: 4 new entries in Lunch |
| 4 | [04-repeats.png](04-repeats.png) | The banner says 1 repeating item is due; Log item adds it | `morselog.repeats.log` | entries ent-008680 | committed, version 2.3, request_id ml-web-bff3cb01-91ce-4cad-ac60-1dc4e012762b | diary.get repeats_due: none left |
| 5 | [05-repeat-page.png](05-repeat-page.png) | Rail: Foods, Repeating Items: what is due on a day, and every item with its weekdays | `—` |  |  |  |
| 6 | [06-suggest.png](06-suggest.png) | SUGGEST FOOD on the diary: foods that fill the day’s gaps without passing a maximum | `—` |  |  |  |
| 7 | [07-finder.png](07-finder.png) | Rail: Foods, Nutrient Finder: foods ranked by one nutrient | `—` |  |  |  |
