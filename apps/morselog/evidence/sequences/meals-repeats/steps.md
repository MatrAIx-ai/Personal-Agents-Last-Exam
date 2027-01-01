# Saved meals, repeating items and food suggestions

Workflow `meals-repeats`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-meals.webp](01-meals.webp) | Rail: Foods, Custom Meals | `—` |  |  |  |
| 2 | [02-saved.webp](02-saved.webp) | FROM THE DIARY: the four foods of Monday’s lunch as one meal | `morselog.meals.save` | meal meal-0011 rev 1 | committed, version 2.12, request_id ml-web-ed8fd140-1179-49d2-8dd4-0d94c879a6d9 | meals.get meal-0011: 4 foods |
| 3 | [03-logged.webp](03-logged.webp) | Log this meal to today’s Lunch: each food is its own entry | `morselog.meals.log` | entries ent-008676, ent-008677, ent-008678, ent-008679 | committed, version 2.13, request_id ml-web-4f29c22e-4cb3-4a08-8818-bb89daf282de | diary.get: 4 new entries in Lunch |
| 4 | [04-repeats.webp](04-repeats.webp) | The banner says 1 repeating item is due; Log item adds it | `morselog.repeats.log` | entries ent-008680 | committed, version 2.14, request_id ml-web-21f34784-8b17-4039-9be8-f9dd20aeba67 | diary.get repeats_due: none left |
| 5 | [05-repeat-page.webp](05-repeat-page.webp) | Rail: Foods, Repeating Items: what is due on a day, and every item with its weekdays | `—` |  |  |  |
| 6 | [06-suggest.webp](06-suggest.webp) | SUGGEST FOOD on the diary: foods that fill the day’s gaps without passing a maximum | `—` |  |  |  |
| 7 | [07-finder.webp](07-finder.webp) | Rail: Foods, Ask the Oracle: foods ranked by one nutrient | `—` |  |  |  |
