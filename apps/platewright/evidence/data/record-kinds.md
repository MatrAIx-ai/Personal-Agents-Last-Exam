# Record kinds: Platewright, mirroring Mealie

Collected: 2026-12-30 (NHLBI pages live; USDA MyPlate Kitchen from the Internet Archive's captures of November 2024 to October 2025, because myplate.gov did not resolve; USDA FoodData Central bulk downloads; eight Wikimedia Commons photographs). Seed: `fixtures/reference.json` (`fixtures/minimal.json` is the test household, written for the tests). Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| recipes | yes | no | `nhlbi-healthy-eating-recipes`, `myplate-kitchen-wayback` | 117 | 123 | 86 / 31 / 0 / 6 | 6: the household's own variants of real recipes |
| ingredients (nutrition per 100 g) | yes | no | `usda-fdc` | 417 FDC foods | 447 | 216 / 192 / 0 / 39 | 39: no honest FDC match, no values |
| categories | yes | no | the recipe sources | 11 | 11 | 11 / 0 / 0 / 0 |  |
| tags | yes | no | the recipe sources | 21 | 21 | 21 / 0 / 0 / 0 |  |
| kitchen tools | yes | no | the recipe sources | 9 | 9 | 0 / 9 / 0 / 0 |  |
| members and their needs | no | no |  |  | 4 | 0 / 0 / 0 / 4 | a family's own record |
| meal plan (slots with history) | no | no |  |  | 864 | 0 / 0 / 0 / 864 | the household's own plan |
| pantry items with history | no | no |  |  | 40 | 0 / 0 / 0 / 40 | the household's own stock (rows keyed by ingredient; not in the manifest, counted in the coverage report) |
| shopping list lines | no | no |  |  | 45 | 0 / 0 / 0 / 45 | the household's own list |
| substitution rules | no | no |  |  | 55 | 0 / 0 / 0 / 55 | the household's own swaps |
| cookbooks | no | no |  |  | 2 | 0 / 0 / 0 / 2 | the household's own saved searches |
| ratings, favourites, comments, made-it entries | no | no |  |  | on 5 recipes | synthetic (fields of the recipe records) | members' own opinions |
| notifications | no | no |  |  | 71 | 0 / 0 / 0 / 71 | events inside one account |
| activity rows | no | no |  |  | 71 | 0 / 0 / 0 / 71 | the account's own log |

Local collection, per record kind (records by source and by month, pages, raw files and total size, collection dates, the SHA-256 of the sorted raw file list) is in `real-data.json`, written by `collect_stats.py` from the local folder (`raw/` for the 117 recipe pages, `fdc/` for the two FoodData Central downloads). The raw pages stay local.

**Public facts kept as published.** Recipes: title, servings (the number the yield states), yield, description, ingredient lines (each published line is the line's note; its amount read into an App unit), steps, prep and cook time where given, the source address (`original_url`; for MyPlate the original address, with the archived capture in `labels.json`), and the source's labels as categories, tags and kitchen tools. Text policy `licensed`: NHLBI's pages are in the public domain; MyPlate Kitchen allows direct use of its recipes with attribution (`contribution/dataset.json`). Ingredients: FoodData Central values per 100 g (CC0). Derived by a stated rule and not published: method tags, NHLBI's kitchen tools (read from the steps), allergens (rule R1), densities and piece weights (FDC household measures, else the fixture table or an estimate with its reason).

**Labels.** A recipe is `real` when its published fields are as published; `mixed` when a published field changed: a line published without an amount (cooking spray, salt to taste) carries a nominal 1/8 tsp and is optional, the household added its own keyword tags, archived the recipe, or first typed it differently (earlier revisions). An ingredient is `real` when the FDC food is the same food and every conversion comes from FDC; `mixed` when its values are the nearest FDC food's (the match note says which) or a density or piece weight is the fixture's or an estimate; `synthetic` when FDC has no honest match (it then has no values and a recipe that uses it shows nutrition as unknown). Kitchen tools are `mixed`: whether the household owns one is its own record.

**How the seed was chosen.** All 117 collected recipes are in the seed (NHLBI's complete list of 54; 63 MyPlate recipes chosen to give a same-dish match for the dishes the household's plans named, where NHLBI had none, and to spread the courses). 60 replace the shipped recipes (46 the same dish, 14 the same slot); 57 are further recipes.

**The product's own count.** Mealie ships no recipes of its own (its demo holds sample recipes); the sources' own counts: NHLBI lists 54 recipes (all collected); about 1,130 MyPlate Kitchen recipe pages are archived (63 collected).

**Advisory notes and exceptions.** Recipes and their organizers are static reference data (not time-sensitive), so the seed clock (2026-11-08) need not be near the collection date. The share below 80 % in any public kind would come only from the household's own variants (recipes) and foods with no FDC match (ingredients); see the report. The full-window coverage and loading evidence is `evidence/dataset-coverage.md` and `evidence/dataset-query.json`.
