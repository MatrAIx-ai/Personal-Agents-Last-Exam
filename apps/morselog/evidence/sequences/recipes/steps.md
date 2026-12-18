# Custom recipes (read-only in v1)

Workflow `recipes`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-list.png](01-list.png) | Rail: Foods, Custom Recipes: every recipe, last changed first; CREATE RECIPE is disabled “Coming in a later version”, IMPORT RECIPE “Not offered in Morselog” | `morselog.foods.search` |  | ok (read), version 2.20 | recipes.list: 24 recipes, newest Lentil Soup, Chicken Stir-Fry, Overnight Oats |
| 2 | [02-sorted-name.png](02-sorted-name.png) | Choose “Name, A to Z” | `morselog.foods.search` |  | ok (read), version 2.20 | foods.search recipes sort name: first Baked Oatmeal |
| 3 | [03-detail.png](03-detail.png) | Search “soup”, open Lentil Soup: ingredients and nutrition per serving; Edit recipe is disabled “Coming in a later version” | `morselog.foods.search` |  | ok (read), version 2.20 | recipes.get rcp-0015: 5 ingredients, 8 servings |
|  |  |  | `morselog.recipes.get` | recipe rcp-0015 v3 | ok (read), version 2.20 |  |
| 4 | [04-logged.png](04-logged.png) | Log this recipe: 1 serving to Dinner today | `morselog.entries.add` | entry ent-008695 rev 1 | committed, version 2.21, request_id ml-web-c9867556-fd9b-40eb-a4fe-6511db5f5f7c | diary.get: ent-008695 recipe rcp-0015 dinner |
