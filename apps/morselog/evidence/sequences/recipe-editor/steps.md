# Recipe editor and import

Workflow `recipe-editor`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-ingredients.webp](01-ingredients.webp) | CREATE RECIPE, a name, ADD INGREDIENTS: 200 g blueberries and 400 g whole milk | `—` |  |  |  |
| 2 | [02-live-nutrition.webp](02-live-nutrition.webp) | DONE, 4 servings: the nutrition of one serving is worked out as you type | `—` |  |  |  |
| 3 | [03-saved.webp](03-saved.webp) | SAVE RECIPE opens it | `morselog.recipes.create` | recipe rcp-0026 v1 | committed, version 2.8, request_id ml-web-fa25de40-01a4-4fe7-a736-45d2807e8d7e | recipes.get rcp-0026: version 1, 4 servings |
| 4 | [04-rescaled.webp](04-rescaled.webp) | Edit recipe, 6 servings instead of 4, SAVE CHANGES: version 2; days logged earlier keep version 1 | `morselog.recipes.update` | recipe rcp-0026 v2 | committed, version 2.9, request_id ml-web-d8a264c5-77ce-45cf-b71c-8c0c7daa9435 | recipes.get: version 2, 6 servings |
| 5 | [05-cycle.webp](05-cycle.webp) | Berry oats now holds Lentil Soup. Putting Berry oats into Lentil Soup would make a circle: recipe_cycle, no new version | `morselog.recipes.update` | recipe rcp-0015 | recipe_cycle, request_id ml-web-d062fa8d-1df5-463f-aca9-dde08753e589, nothing applied | recipes.get rcp-0015: version 3 |
| 6 | [06-import-matched.webp](06-import-matched.webp) | IMPORT RECIPE: paste a recipe, FIND THE FOODS: each line with its food, amount and other matches | `morselog.recipes.import` |  | ok (read), version 2.10 |  |
| 7 | [07-imported.webp](07-imported.webp) | USE THIS RECIPE fills the editor; SAVE RECIPE | `morselog.recipes.create` | recipe rcp-0027 v1 | committed, version 2.11, request_id ml-web-b2ea2606-35f2-4b31-98a2-01c8673840c5 | recipes.get rcp-0027: 3 ingredients, 5 servings |
