# Recipe editor and import

Workflow `recipe-editor`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-ingredients.png](01-ingredients.png) | CREATE RECIPE, a name, ADD INGREDIENTS: 200 g blueberries and 400 g whole milk | `—` |  |  |  |
| 2 | [02-live-nutrition.png](02-live-nutrition.png) | DONE, 4 servings: the nutrition of one serving is worked out as you type | `—` |  |  |  |
| 3 | [03-saved.png](03-saved.png) | SAVE RECIPE opens it | `morselog.recipes.create` | recipe rcp-0026 v1 | committed, version 2.3, request_id ml-web-93cbbbb0-73b9-420e-b4ad-fc9e3a2203a0 | recipes.get rcp-0026: version 1, 4 servings |
| 4 | [04-rescaled.png](04-rescaled.png) | Edit recipe, 6 servings instead of 4, SAVE CHANGES: version 2; days logged earlier keep version 1 | `morselog.recipes.update` | recipe rcp-0026 v2 | committed, version 2.4, request_id ml-web-ea113a88-0715-4a56-8ca4-65ed2456876c | recipes.get: version 2, 6 servings |
| 5 | [05-cycle.png](05-cycle.png) | Berry oats now holds Lentil Soup. Putting Berry oats into Lentil Soup would make a circle: recipe_cycle, no new version | `morselog.recipes.update` | recipe rcp-0015 | recipe_cycle, request_id ml-web-03495d80-99de-480d-9e29-6f26ed9d2b11, nothing applied | recipes.get rcp-0015: version 3 |
| 6 | [06-import-matched.png](06-import-matched.png) | IMPORT RECIPE: paste a recipe, FIND THE FOODS: each line with its food, amount and other matches | `morselog.recipes.import` |  | ok (read), version 2.5 |  |
| 7 | [07-imported.png](07-imported.png) | USE THIS RECIPE fills the editor; SAVE RECIPE | `morselog.recipes.create` | recipe rcp-0027 v1 | committed, version 2.6, request_id ml-web-af31b25b-3921-4216-a48f-527604e1ee83 | recipes.get rcp-0027: 3 ingredients, 5 servings |
