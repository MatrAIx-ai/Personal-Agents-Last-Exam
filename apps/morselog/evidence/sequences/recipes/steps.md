# Custom recipes: list, detail, log

Workflow `recipes`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-list.webp](01-list.webp) | Rail: Foods, Custom Recipes: every recipe, last changed first, with CREATE RECIPE and IMPORT RECIPE | `morselog.recipes.list` |  | ok (read), version 2.34 | recipes.list: 24 recipes, newest Lentil Soup, Chicken Stir-Fry, Overnight Oats |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.34 |  |
| 2 | [02-sorted-name.webp](02-sorted-name.webp) | Choose “Name, A to Z” | `morselog.recipes.list` |  | ok (read), version 2.34 | foods.search recipes sort name: first Baked Oatmeal |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.34 |  |
| 3 | [03-detail.webp](03-detail.webp) | Search “soup”, open Lentil Soup: ingredients, nutrition per serving and Edit recipe | `morselog.recipes.get` | recipe rcp-0015 v3 | ok (read), version 2.34 | recipes.get rcp-0015: 5 ingredients, 8 servings |
|  |  |  | `morselog.foods.search` |  | ok (read), version 2.34 |  |
| 4 | [04-logged.webp](04-logged.webp) | Log this recipe: 1 serving to Dinner today | `morselog.entries.add` | entry ent-008695 rev 1 | committed, version 2.35, request_id ml-web-0285aa45-778f-478b-a0bd-452c667988f2 | diary.get: ent-008695 recipe rcp-0015 dinner |
