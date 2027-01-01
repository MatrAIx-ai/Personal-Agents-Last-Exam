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
| 3 | [03-saved.webp](03-saved.webp) | SAVE RECIPE opens it | `morselog.recipes.create` | recipe rcp-0026 v1 | committed, version 2.8, request_id ml-web-7470ef4c-56b8-485d-9394-9719ee67cde6 | recipes.get rcp-0026: version 1, 4 servings |
| 4 | [04-rescaled.webp](04-rescaled.webp) | Edit recipe, 6 servings instead of 4, SAVE CHANGES: version 2; days logged earlier keep version 1 | `morselog.recipes.update` | recipe rcp-0026 v2 | committed, version 2.9, request_id ml-web-b2612d82-a418-43f4-abf0-a5a5e8ed41a3 | recipes.get: version 2, 6 servings |
| 5 | [05-cycle.webp](05-cycle.webp) | Berry oats now holds Lentil Soup. Putting Berry oats into Lentil Soup would make a circle: recipe_cycle, no new version | `morselog.recipes.update` | recipe rcp-0015 | recipe_cycle, request_id ml-web-8e5f473d-947e-4e8a-a7ba-3e3e0ecc1bef, nothing applied | recipes.get rcp-0015: version 3 |
| 6 | [06-import-matched.webp](06-import-matched.webp) | IMPORT RECIPE: paste a recipe, FIND THE FOODS: each line with its food, amount and other matches | `morselog.recipes.import` |  | ok (read), version 2.10 |  |
| 7 | [07-imported.webp](07-imported.webp) | USE THIS RECIPE fills the editor; SAVE RECIPE | `morselog.recipes.create` | recipe rcp-0027 v1 | committed, version 2.11, request_id ml-web-6c2cd7dd-505d-48f7-90c4-9414c654ac02 | recipes.get rcp-0027: 3 ingredients, 5 servings |
