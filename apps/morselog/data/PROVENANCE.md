# Morselog package data: provenance

Every file in `data/` comes from public sources of the U.S. government and of New York City, or from the approved proposal.
No food data comes from Cronometer. The Cronometer captures were used only to choose which foods must be in the catalog:
the 14 diary foods, the recipe ingredients and an "apple" search. Those diary foods and amounts were made up by
the author for the capture account, and the seed's 2026-11-16 repeats them with FoodData Central values. Raw downloads are kept outside the repository in
a local `<raw>/` folder: `fdc/`, `menustat/`, `ods/`, `dga/` and `compendium/`. All dates are 2026-12-18
UTC unless stated; the Survey and Branded releases were downloaded on 2026-12-22, MenuStat on 2026-12-31.

| File | What it is | Built by |
| :--- | :--- | :--- |
| `catalog.json` | 31,797 foods: 12,775 generic and 6,098 branded ones from USDA, 12,924 items of 96 restaurant chains. Nutrients per 100 g (or 100 ml, or per serving where no weight is published), household portions, a short display name and the source's own name | `tools/build-catalog.cjs`, `tools/short-names.cjs`, `tools/restaurant-foods.cjs` |
| `nutrients.json` | The 94-nutrient registry (IDs, units, groups, FDC nutrient IDs) | `tools/build-catalog.cjs` |
| `catalog-manifest.json` | Counts, exclusions, branded categories, restaurant chains, name lengths, foods per nutrient and must-include foods behind the catalog | `tools/build-catalog.cjs` |
| `dri.json` | Default targets (minimums, maximums, percent ranges, energy, protein per kg) | `tools/build-dri.cjs` |
| `dri-sources.json` | Transcription of the DGA and ODS tables, with page and table references | edited directly, checked by `tools/build-dri.cjs --raw` |
| `met.json` | The 1,111 activities of the 2024 Adult Compendium of Physical Activities: code, description and MET value, unchanged | `tools/build-met.cjs` |
| `measures.json` | The kinds of body measure: units, exact conversions and plausible bounds, each with its basis | edited directly |
| `macro-presets.json` | Common ways to split energy among the macros, as starting points | edited directly |
| `fasting.json` | Common fasting patterns (hours of fasting and eating) | edited directly |
| `plausibility.json` | Bounds for weight, blood pressure, glucose and exercise, copied from the proposal | edited directly |
| `NOTICE-fdc.md`, `NOTICE-menustat.md`, `NOTICE-dga.md`, `NOTICE-compendium.md` | Attribution that the sources ask for | edited directly |

Rebuild and check, from `apps/morselog/` (Node 18+, no npm packages; `--raw` for DRI also needs Poppler's
`pdftotext`):

```sh
node tools/build-catalog.cjs --raw <raw>/fdc          # build + check (also reads <raw>/menustat)
node tools/build-catalog.cjs --check --raw <raw>/fdc  # rebuild in memory, require identical bytes
node tools/build-catalog.cjs --check                                                    # check the committed files only
node tools/build-dri.cjs --raw <raw>                  # verify the transcription, build + check
node tools/build-dri.cjs --check [--raw <raw>]       # rebuild in memory, require identical bytes
```

## 1. Food catalog: USDA FoodData Central (FDC) and MenuStat

**How much was collected and how much is shipped.** The whole of each source was downloaded; the App ships a part, chosen by
the rules below. The table is at the start of the generated block further down: 2,089,080 records and rows collected, 31,797
foods shipped. Nearly all of the generic USDA foods are in; of label products and restaurant items, a selection.

### Sources

| Release ID | Dataset | Release | URL | Retrieved (UTC) | Bytes | SHA-256 |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `fdc-foundation-2026-10` | Foundation Foods | "October 2026 v2 (CSV)", files dated 2026-10-29; "An issue with the CSV download was corrected on 11/19/2026" (server Last-Modified Thu, 19 Nov 2026 14:27:08 GMT) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-10-29.zip | 2026-12-18 05:32 | 4,209,875 | `c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a` |
| `fdc-sr-legacy-2018-04` | SR Legacy | April 2018, final release (server Last-Modified 25 Oct 2023) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip | 2026-12-18 05:31 | 6,074,592 | `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0` |
| `fdc-survey-2024-10` | Survey Foods (FNDDS 2021-2023) | files dated 2024-10-31 (server Last-Modified Wed, 22 Jan 2025) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip | 2026-12-22 21:38 | 3,325,692 | `5ccc25ec2777a8982fbb61378a42f415316173eb11e48c9a8ba4cb19f5a4f29c` |
| `fdc-branded-2026-10` | Branded Foods | files dated 2026-10-29 (server Last-Modified Thu, 19 Nov 2026) | https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_branded_food_csv_2026-10-29.zip | 2026-12-22 21:38 | 451,954,262 | `8083c1ee3d64d34b2ce5339bfca691b5c46cc675e51a938a64cb7c7eb9eab5e5` |

The first request for the Foundation archive returned a stale cached copy of the uncorrected file (1,127,612
bytes, Last-Modified 28 Oct 2026, SHA-256 `e396b1ff…ed817`, without `food.csv`, `food_nutrient.csv` or
`food_portion.csv`). It was deleted and fetched again with `Cache-Control: no-cache`, which returned the
corrected v2 file above. Experimental Foods were not downloaded.

Supporting pages saved in `raw/fdc/pages/` (all retrieved 2026-12-18; `robots.txt` is `User-agent: *` /
`Disallow:` with nothing disallowed):

| File | URL | SHA-256 |
| :--- | :--- | :--- |
| `download-datasets-2026-12-18.html` | https://fdc.nal.usda.gov/download-datasets | `843a987a8324dbbae380a25312a4cd4fe2353805275428af771db9b12b7140c1` |
| `api-guide-2026-12-18.html` (licence clause) | https://fdc.nal.usda.gov/api-guide | `40d7571f4643194e789f9dd3f3f5ec2c28b83f1a15cb9b5520b34c27903084da` |
| `foundation-foods-documentation-2026-12-18.html` | https://fdc.nal.usda.gov/Foundation_Foods_Documentation | `76183f2330e3f3c06519b249744c39cf868ad434ea31f0b517f8e628ceb4356f` |
| `data-documentation-2026-12-18.html` | https://fdc.nal.usda.gov/data-documentation | `bc18de3b1aefdb26382359b5eb95f4ce8f37fac8df9e9d581435082c5c25bc7c` |
| `inventory-update-log-2026-12-18.html` | https://fdc.nal.usda.gov/inventory-update-log | `3ae2076934ee786229293b9ec1a89ad31e0f80f6fec221679bf00ab641b74795` |
| `SR-Legacy_Doc-2026-12-18.pdf` | https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR-Legacy/SR-Legacy_Doc.pdf | `fdc33442adb5707d448676e92b54f9adeaad63b6df267b683b5fe728307391cf` |
| `api-search-foundation-2026-12-18.json` (`totalHits` 424) | https://api.nal.usda.gov/fdc/v1/foods/search, dataType Foundation, public `DEMO_KEY` | `006c7c4ec023ca0af2e985cf3dc809f91289362de8762d512cd151a9489dd999` |
| `api-search-sr-legacy-2026-12-18.json` (`totalHits` 7,793) | same, dataType SR Legacy | `ed54cd8d6ab57b84751a2851039b8867e2a94b6fcca7b2ca23038c752a39d391` |
| `api-search-apple-2026-12-18.json` (`totalHits` 95) | same, query "apple", Foundation and SR Legacy | `18e64a94d2277f9a3d1d64673a5311e65bca0ceeefe015231683f37ccb5f59cb` |
| `robots-2026-12-18.txt` | https://fdc.nal.usda.gov/robots.txt | `e5c4b84484ee4216e9373be99380320c25dd94805f99f0a805846f087636553f` |

**Licence** (FDC API Guide, https://fdc.nal.usda.gov/api-guide, saved 2026-12-18): "USDA FoodData Central data
are in the public domain and they are not copyrighted. They are published under CC0 1.0 Universal (CC0 1.0) No
permission is needed for their use, but we request that users list FoodData Central as the source of the data,
and when possible, notify us of the product that uses the data so we may better track how FDC is being used in
the public domain." The requested citation is in `NOTICE-fdc.md`. (Notifying FDC is left to the maintainer; no
message was sent.)

**FDC's own totals:** Foundation Foods lists 424 foods (`foundation_food.csv` and the API's `totalHits`,
2026-12-18; the release's `food.csv` also has sub-sample and older rows that are not current Foundation foods).
SR Legacy has 7,793 foods (its documentation, "Version Current: April 2018", and the API's `totalHits`).

### MenuStat: what restaurant chains publish

**DOHMH MenuStat (Historical)**, dataset `qgc5-ecnb` of NYC Open Data, https://data.cityofnewyork.us/d/qgc5-ecnb. New York City's
Department of Health and Mental Hygiene collected the nutrition tables of large US chains each January. The public dataset
has 65,219 rows: January 2017 (35,099) and January 2018 (30,120), 44,936 different items of 96 chains.

| File | URL | Retrieved | Bytes | SHA-256 |
| :--- | :--- | :--- | ---: | :--- |
| `rows-0.csv` (50,000 rows) | https://data.cityofnewyork.us/resource/qgc5-ecnb.csv, ordered by row id | 2026-12-31 | 17,232,100 | `7c6a8358affd63d0704c5c894d2cda8a33ca0247bd0d48dabd928415b1e23ab6` |
| `rows-1.csv` (15,219 rows) | same, offset 50,000 | 2026-12-31 | 5,156,588 | `9e9e0a8d23f04334b95aa2f03524acc5d682882bbcf6262afdd5d39f07cc75c3` |

The `sha256` of the two MenuStat releases in `catalog.json` is that of the two files one after the other.

**Terms** (pages saved 2026-12-31 in `raw/menustat/pages/`). The city's open data FAQ
(https://www.nyc.gov/opendata/get-started/FAQs): "Open Data belongs to all New Yorkers. There are no restrictions on the use of
Open Data." Local Law 11 of 2012, section 23-502 d, asks that public data sets be available without "restrictions on their use",
and lets the city ask users to name the source, its version and any changes; `NOTICE-menustat.md` does so.

**Newer years.** MenuStat's own site (menustat.org) has lapsed and leads to unrelated shops, so it was not used. A file with later
years is on Harvard Dataverse (doi:10.7910/DVN/K4NYTR, CC0), which answered scripts with a bot check; it was left alone.
So a restaurant item shows what the chain published in January 2018 or 2017, and says so. Menus change.

**The chains' own sites.** The review asked for the restaurants' own tables. The sites of 13 chains were asked for their terms, once
each, on 2026-12-31 (answers saved in `raw/chains/`). 7 have terms that could be read, and all 7 forbid copying or extracting
the content; 4 answered 403 to scripts, so their terms could not be read; for 2 no page of terms was found. None of the 13 is
used, and no nutrition page was opened.

| Chain | Page | What it says, or what happened |
| :--- | :--- | :--- |
| Wendy's | https://www.wendys.com/terms-and-conditions | No "spiders, robots, screen scrapers, or offline readers, to access the Site or extract content from the Site" |
| Chick-fil-A | https://www.chick-fil-a.com/legal/terms-conditions/chick-fil-a-inc-terms-conditions-of-use | No "page-scrape", robot "or any similar or equivalent manual process"; personal, noncommercial use only |
| Shake Shack | https://shakeshack.com/terms-conditions | The same clause |
| Sweetgreen | https://www.sweetgreen.com/terms | No "manual or automated software, devices or other processes" to "scrape" or download data |
| Popeyes | https://www.popeyes.com/terms-of-service | No copying, publishing or entering "into a database" of any part of its content |
| Chipotle | https://www.chipotle.com/terms-of-use | No copying or distributing "without Chipotle's prior written authorization" |
| The Cheesecake Factory | https://www.thecheesecakefactory.com/corporate-information/terms-of-use | No copying, downloading or publishing "without the prior written consent" |
| Panera, IHOP, Dairy Queen, McDonald's | their `robots.txt` | Answered 403 to scripts; stopped there |
| Dunkin', Olive Garden | https://www.dunkindonuts.com/en/terms-of-use; olivegarden.com | No terms page could be found (home page; 404) |

### Selection rule

`tools/build-catalog.cjs` reads the four USDA archives and the two MenuStat files directly (after checking their SHA-256),
with Node built-ins only and no random numbers, so the same bytes always give the same catalog.

1. Every Foundation, SR Legacy and Survey food that passes the rules below, in that order.
2. Then 6,000 places for Branded Foods. A record qualifies when it is sold in the United States, is not discontinued, has
   label data modified since 2021-01-01, names a brand, gives a serving in g or ml with a household measure, and has a
   branded category that maps to a Morselog category. One record is kept per barcode, the latest. The places are
   shared among FDC's branded categories in proportion to the square root of their size. Inside a category the brands
   take turns, the brand with the most records first, each giving its most recently modified product.
   The widely sold products of `tools/known-products.txt` come first in their categories: about 400 lines (brand and
   product words) written from general knowledge, not taken from any site. Each gets the label record that has all its
   words and the fewest others, then the newest. The list was added after the first food-lookup measurement
   (`evidence/lookup/`), which gives the result before and after.
   On top of the 5,995 so chosen, 103 records are taken by id (`tools/added-products.txt`): everyday dishes that no other
   release holds, well-known products with an older label or another brand on the record, and sausages and hot dogs. The
   sample has none of the last, because its rule for non-food aisles ("dog") also leaves out "Sausages, Hotdogs & Brats";
   changing the rule would have replaced foods already in use. The list says so.
3. Rules, in this order (a food is counted under the first rule it fails):
   - **Baby food, formula or human milk:** left out, because the App's targets start at age 19.
   - **No food group:** the Survey category "Not included in a food category".
   - **Industrial:** "industrial" in the name.
   - **Negative macro:** energy, protein, fat or carbohydrate below 0 (some Foundation raw meats and fish have a
     negative carbohydrate "by difference").
   - **Missing macro:** energy, protein, fat or carbohydrate absent.
   - **Impossible label (branded only):** more than 905 kcal, or more than 105 g of macronutrients, per 100; or energy under
     half of what the macronutrients give, except for sweeteners and flavourings labelled as 0 kcal.
   - **Duplicate name:** names are compared case- and space-insensitively. Of the generic foods that share a
     name, a must-include food is kept, then the one with household portions, then the one that reports more nutrients,
     then the earlier release. So "Strawberries, raw" is the SR Legacy record (cups, 81 nutrients), not the Foundation one
     (no portion, 25 nutrients).
4. The registry lists every nutrient of Cronometer's nutrient tables. Nutrients are per 100 g, rounded to 4 significant
   digits. A value FDC does not report stays absent, never 0. Where the registry lists several FDC nutrient IDs, the
   first available is used (the fallbacks are counted below). Omega-3 is ALA + EPA + DHA, plus DPA when reported;
   omega-6 is LA + AA; each total is given only when all its named parts are. Vitamin D given only in IU is divided by
   40. Folate is left absent where added folic acid would make total folate understate DFE. Beta-hydroxybutyrate,
   phytate and allulose have no value in any of the four releases, so only a custom food can carry them.
5. Portions come from `food_portion.csv`, with the gram weight FDC gives. Rows are dropped when they have no grams, no
   amount, a mass-only label (such as "1 oz") or a duplicate label. A branded food's portion is its label serving.
6. Branded names are the brand and the product name in title case, with the brand said once and a flavour repeated at
   the end removed.
7. Categories: 22 Morselog categories mapped from FDC food groups, Survey (WWEIA) categories, branded categories and
   MenuStat's. Each icon key equals its category ID. A branded category goes where USDA files the same plain foods: pickles with
   vegetables, flour with grains, popcorn with snacks. Meat is filed by what the product's name says it is. 167 foods of mixed
   categories are set by ID (`tools/food-groups.txt`). A product that its own source files oddly stays where the source has it.
8. **Restaurant items** (`tools/restaurant-foods.cjs`). A row needs energy, fat, carbohydrate and protein as plain numbers that
   can be true together. An item in both years is taken from January 2018; an item only in January 2017 when the 2018 table
   has none of its name. Left out are parts and extras, build-your-own rows, combos, rows that give the filling only, and
   drinks of other makers. The versions of one item (size, crust, bread, milk) are kept together: each item gets one version
   first, the middle size and the usual crust or milk, then the others in turn. A chain gives at most 140 dishes, 20 drinks
   (100 where most of its menu is drinks) and 10 sauces, sides and fillings (40 where the menu is a list of parts). Items on
   the menu in both years come first, and of those the ones sold in most versions; items for children, for one region or for a
   limited time come last. The limits keep the file under 12 MB and the search about as fast as before.
   A weight is used only when it can be believed: not the "6 oz" of a steak's name, which is the raw cut, nor "122 fl oz" for a
   cake. Items without one (8,612 of 12,924) keep their values per serving and have no weight anywhere in the App: they are
   logged in servings and cannot be part of a recipe. No weight is estimated.

### Names

A food has two names: `name`, short and plain, which the App shows, and the source's own description, unchanged (`s` in the
file, `source_name` in the tools), left out of the file where both are the same. "Bananas, raw" is shown as "Banana, fresh";
"Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt" as
"Oatmeal, regular or quick, cooked with water".

`tools/short-names.cjs` makes the short name by fixed rules: it puts the food first, drops words that tell nothing apart, and keeps
what does (form, fat, salt, skin, bone). When two foods would get one name, words come back until they differ, so names are
unique in the whole catalog. A word of the source's shelf that
tells a food apart stays: "Beverages, carbonated, orange" is "Orange soda", and "Fish, smoked" stays as it is. Plain misspellings of
the source are corrected in short names ("Bread, mulitgrain, commercial" is "Multigrain bread, store-bought") and in 4 portion labels
("Cappucino"); `source_name` stays as published. `tools/short-names.tsv` holds 87 names set one by one instead of by rule: 17 that the rules got wrong and 70
of the foods that people log most, chosen among the 300 most used in the hundred diaries. Restaurant items are "Chain, Item" with
the chain's usual spelling. A random sample of 300 USDA names was checked and its faults repaired by rule, then another
110; of the restaurant names 200 were checked.
Lengths before and after are in `catalog-manifest.json` under `names`.

### Usual serving

The source lists a food's portions in no order of use. The App offers a usual one first: a medium fruit, a tablespoon of oil, a cup of
coffee, 12 fl oz of soda, 3 oz of shrimp, the item itself for a restaurant food. `src/serving.cjs` picks it by a rule for each food group
among the portions that the source gives, or takes an ounce measure where none fits. No portion is added or reweighed, and logged
entries keep the unit they were logged with.

<!-- catalog-stats:start (written by tools/build-catalog.cjs) -->
| Source | Collected on this machine | Pass the rules | Shipped in the catalog | Shipped of collected |
| :--- | ---: | ---: | ---: | ---: |
| USDA FoodData Central, Foundation Foods (`fdc-foundation-2026-10`) | 424 | 364 | 282 | 66.5% |
| USDA FoodData Central, SR Legacy (`fdc-sr-legacy-2018-04`) | 7,793 | 7,402 | 7,389 | 94.8% |
| USDA FoodData Central, Survey (FNDDS) (`fdc-survey-2024-10`) | 5,432 | 5,203 | 5,104 | 94.0% |
| USDA FoodData Central, Branded Foods (`fdc-branded-2026-10`) | 2,010,212 (443,370 barcodes) | 180,856 | 6,098 | 0.30% |
| MenuStat (New York City), January 2018 (`menustat-2018`) | 30,120 | 18,474 | 11,221 | 37.3% |
| MenuStat (New York City), January 2017 (`menustat-2017`) | 35,099 | 8,239 | 1,703 | 4.9% |
| **Total** | **2,089,080** | | **31,797** | 1.5% |

Restaurant items: 65,219 rows are 44,936 items in two years, 36,445 of them with energy, fat, carbohydrate and protein. 12,924 items of 96 chains are shipped: 4,312 with a published weight or volume, 8,612 by the serving only. Left out, by rule:

| Rule | Items |
| :--- | ---: |
| no energy, fat, carbohydrate or protein as a plain number | 8,491 |
| part of a dish, an extra or a build-your-own row | 4,239 |
| drink of another maker, or without energy | 4,564 |
| combo, bundle or bulk pack | 534 |
| values that cannot be true together | 281 |
| values of a filling only | 114 |
| January 2017 row of an item that is in the 2018 table | 1,635 |
| child's size of an item that is in | 264 |
| name already in the catalog | 53 |
| over the limit for one chain | 11,837 |

| Chain | In the table | Pass the rules | Shipped | Dishes | Drinks | Sauces, sides, fillings | With a weight |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 7-Eleven | 22 | 21 | 21 | 9 | 12 | 0 | 21 |
| Applebee's | 335 | 231 | 170 | 140 | 20 | 10 | 4 |
| Arby's | 182 | 150 | 138 | 109 | 19 | 10 | 124 |
| Auntie Anne's | 190 | 123 | 89 | 61 | 20 | 8 | 88 |
| BJ's Restaurant & Brewhouse | 542 | 394 | 166 | 140 | 16 | 10 | 0 |
| Baskin-Robbins | 362 | 338 | 163 | 140 | 20 | 3 | 153 |
| Bob Evans | 536 | 474 | 170 | 140 | 20 | 10 | 145 |
| Bojangles' | 144 | 84 | 74 | 53 | 11 | 10 | 19 |
| Bonefish Grill | 259 | 225 | 153 | 140 | 3 | 10 | 0 |
| Boston Market | 125 | 116 | 97 | 87 | 0 | 10 | 16 |
| Burger King | 230 | 153 | 143 | 116 | 17 | 10 | 116 |
| California Pizza Kitchen | 435 | 289 | 165 | 140 | 20 | 5 | 6 |
| Captain D's | 87 | 68 | 67 | 55 | 5 | 7 | 5 |
| Carl's Jr. | 228 | 163 | 154 | 133 | 11 | 10 | 145 |
| Carrabba's Italian Grill | 270 | 200 | 160 | 140 | 14 | 6 | 4 |
| Casey's General Store | 285 | 235 | 157 | 140 | 12 | 5 | 12 |
| Checkers & Rally's | 166 | 149 | 140 | 110 | 20 | 10 | 23 |
| Chick-fil-A | 111 | 101 | 84 | 61 | 20 | 3 | 0 |
| Chili's | 435 | 295 | 170 | 140 | 20 | 10 | 1 |
| Chipotle | 75 | 60 | 41 | 12 | 2 | 27 | 38 |
| Chuck E. Cheese | 225 | 128 | 97 | 87 | 0 | 10 | 13 |
| Church's Chicken | 159 | 78 | 72 | 57 | 5 | 10 | 72 |
| CiCi's Pizza | 53 | 48 | 41 | 39 | 0 | 2 | 5 |
| Culver's | 366 | 312 | 170 | 140 | 20 | 10 | 26 |
| Dairy Queen | 509 | 443 | 170 | 140 | 20 | 10 | 0 |
| Del Taco | 144 | 123 | 119 | 105 | 14 | 0 | 105 |
| Denny's | 343 | 304 | 170 | 140 | 20 | 10 | 142 |
| Dickey's Barbecue Pit | 76 | 59 | 59 | 54 | 0 | 5 | 7 |
| Domino's | 642 | 205 | 96 | 86 | 0 | 10 | 18 |
| Dunkin' | 1,216 | 1,151 | 250 | 140 | 100 | 10 | 100 |
| Einstein Bros. Bagels | 335 | 329 | 170 | 140 | 20 | 10 | 170 |
| El Pollo Loco | 186 | 148 | 144 | 131 | 3 | 10 | 134 |
| Famous Dave's | 435 | 377 | 156 | 140 | 6 | 10 | 15 |
| Firehouse Subs | 879 | 220 | 148 | 118 | 20 | 10 | 21 |
| Five Guys | 38 | 34 | 31 | 20 | 1 | 10 | 30 |
| Friendly's | 328 | 295 | 155 | 140 | 14 | 1 | 0 |
| Frisch's Big Boy | 425 | 362 | 170 | 140 | 20 | 10 | 76 |
| Golden Corral | 838 | 777 | 156 | 140 | 6 | 10 | 156 |
| Hardee's | 216 | 161 | 158 | 140 | 9 | 9 | 147 |
| Hooters | 119 | 115 | 113 | 103 | 0 | 10 | 3 |
| IHOP | 451 | 318 | 170 | 140 | 20 | 10 | 8 |
| In-N-Out | 25 | 17 | 17 | 10 | 7 | 0 | 17 |
| Jack in the Box | 299 | 181 | 144 | 114 | 20 | 10 | 142 |
| Jamba Juice | 216 | 211 | 131 | 21 | 100 | 10 | 34 |
| Jason's Deli | 470 | 303 | 158 | 140 | 8 | 10 | 7 |
| Jersey Mike's Subs | 992 | 616 | 157 | 140 | 7 | 10 | 157 |
| Jimmy John's | 44 | 35 | 35 | 35 | 0 | 0 | 34 |
| Joe's Crab Shack | 258 | 194 | 170 | 140 | 20 | 10 | 5 |
| KFC | 212 | 96 | 87 | 71 | 6 | 10 | 6 |
| Krispy Kreme | 254 | 242 | 162 | 60 | 100 | 2 | 162 |
| Krystal | 194 | 137 | 119 | 89 | 20 | 10 | 47 |
| Little Caesars | 71 | 61 | 45 | 35 | 0 | 10 | 0 |
| Long John Silver's | 88 | 49 | 46 | 31 | 5 | 10 | 46 |
| LongHorn Steakhouse | 281 | 239 | 170 | 140 | 20 | 10 | 5 |
| Marco's Pizza | 309 | 152 | 101 | 91 | 0 | 10 | 0 |
| McAlister's Deli | 361 | 237 | 156 | 140 | 6 | 10 | 8 |
| McDonald's | 377 | 281 | 161 | 51 | 100 | 10 | 3 |
| Moe's Southwest Grill | 149 | 75 | 49 | 9 | 0 | 40 | 0 |
| Noodles & Company | 104 | 103 | 100 | 93 | 0 | 7 | 0 |
| O'Charley's | 201 | 191 | 150 | 140 | 0 | 10 | 11 |
| Olive Garden | 269 | 201 | 154 | 126 | 20 | 8 | 0 |
| On the Border | 209 | 182 | 154 | 140 | 4 | 10 | 0 |
| Outback Steakhouse | 174 | 167 | 152 | 140 | 2 | 10 | 5 |
| P.F. Chang's | 228 | 210 | 143 | 140 | 2 | 1 | 0 |
| Panda Express | 132 | 79 | 49 | 42 | 0 | 7 | 48 |
| Panera Bread | 328 | 275 | 170 | 140 | 20 | 10 | 44 |
| Papa John's | 946 | 521 | 166 | 140 | 16 | 10 | 22 |
| Papa Murphy's | 416 | 225 | 150 | 140 | 0 | 10 | 2 |
| Perkins | 562 | 425 | 170 | 140 | 20 | 10 | 159 |
| Pizza Hut | 880 | 628 | 150 | 140 | 0 | 10 | 10 |
| Popeyes | 110 | 94 | 92 | 81 | 1 | 10 | 30 |
| Potbelly Sandwich Shop | 259 | 203 | 170 | 140 | 20 | 10 | 2 |
| Qdoba | 81 | 78 | 56 | 16 | 0 | 40 | 55 |
| Quiznos | 515 | 240 | 152 | 140 | 2 | 10 | 2 |
| Red Lobster | 388 | 324 | 170 | 140 | 20 | 10 | 0 |
| Red Robin | 479 | 362 | 170 | 140 | 20 | 10 | 0 |
| Romano's Macaroni Grill | 147 | 139 | 135 | 135 | 0 | 0 | 0 |
| Round Table Pizza | 448 | 308 | 149 | 140 | 0 | 9 | 46 |
| Ruby Tuesday | 261 | 197 | 150 | 140 | 0 | 10 | 0 |
| Sbarro | 230 | 146 | 144 | 126 | 12 | 6 | 6 |
| Sheetz | 971 | 338 | 170 | 140 | 20 | 10 | 0 |
| Sonic | 1,003 | 761 | 250 | 140 | 100 | 10 | 1 |
| Starbucks | 3,559 | 3,260 | 221 | 120 | 100 | 1 | 221 |
| Steak 'n Shake | 507 | 282 | 167 | 140 | 20 | 7 | 5 |
| Subway | 284 | 262 | 150 | 140 | 0 | 10 | 150 |
| TGI Fridays | 559 | 452 | 170 | 140 | 20 | 10 | 9 |
| Taco Bell | 476 | 183 | 160 | 137 | 20 | 3 | 18 |
| The Capital Grille | 149 | 127 | 126 | 104 | 16 | 6 | 5 |
| Tim Hortons | 445 | 293 | 170 | 140 | 20 | 10 | 169 |
| Wawa | 1,504 | 1,024 | 170 | 140 | 20 | 10 | 20 |
| Wendy's | 305 | 189 | 105 | 75 | 20 | 10 | 0 |
| Whataburger | 371 | 264 | 170 | 140 | 20 | 10 | 163 |
| White Castle | 502 | 321 | 170 | 140 | 20 | 10 | 166 |
| Wingstop | 57 | 57 | 57 | 53 | 0 | 4 | 2 |
| Yard House | 384 | 334 | 170 | 140 | 20 | 10 | 0 |
| Zaxby's | 400 | 286 | 157 | 140 | 7 | 10 | 100 |

USDA foods removed, by rule (a food is counted under the first rule it fails):

| Rule | Foundation Foods | SR Legacy | Survey (FNDDS) | Branded Foods |
| :--- | ---: | ---: | ---: | ---: |
| baby food, formula or human milk | 0 | 345 | 152 | 0 |
| baby food, supplement or non-food category | 0 | 0 | 0 | 2,759 |
| branded category not mapped | 0 | 0 | 0 | 17 |
| duplicate name | 82 | 13 | 99 | 5 |
| industrial item | 0 | 46 | 0 | 0 |
| label data older than 2021-01-01 | 0 | 0 | 0 | 241,775 |
| label energy that does not fit its macronutrients | 0 | 0 | 0 | 16 |
| label values that cannot be right (over 105 g or 905 kcal per 100) | 0 | 0 | 0 | 24 |
| missing energy, protein, fat or carbohydrate | 50 | 0 | 0 | 101 |
| negative carbs value | 10 | 0 | 0 | 0 |
| no brand | 0 | 0 | 0 | 519 |
| no food group | 0 | 0 | 77 | 0 |
| no serving size with a household measure | 0 | 0 | 0 | 13,449 |
| no usable product name | 0 | 0 | 0 | 48 |
| not in the branded sample | 0 | 0 | 0 | 174,861 |
| not sold in the United States, or discontinued | 0 | 0 | 0 | 3,119 |
| oil labelled by volume (its weight is not given) | 0 | 0 | 0 | 876 |

Catalog by category:

| Category | Foundation Foods | SR Legacy | Survey (FNDDS) | Branded Foods | MenuStat (New York City), January 2018 | MenuStat (New York City), January 2017 | Total |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| American Indian and Alaska Native Foods (`native-foods`) | 0 | 165 | 0 | 0 | 0 | 0 | 165 |
| Baked Goods (`baked-goods`) | 6 | 516 | 528 | 649 | 660 | 110 | 2,469 |
| Beef (`beef`) | 7 | 954 | 41 | 49 | 0 | 0 | 1,051 |
| Beverages (`beverages`) | 3 | 366 | 484 | 709 | 1,326 | 255 | 3,143 |
| Breakfast Cereals (`cereals`) | 0 | 195 | 89 | 128 | 0 | 0 | 412 |
| Dairy and Eggs (`dairy-eggs`) | 27 | 286 | 322 | 437 | 0 | 0 | 1,072 |
| Fats and Oils (`fats-oils`) | 1 | 182 | 77 | 59 | 0 | 0 | 319 |
| Fish and Seafood (`fish-seafood`) | 21 | 264 | 150 | 147 | 0 | 0 | 582 |
| Fruits (`fruits`) | 33 | 355 | 114 | 130 | 0 | 0 | 632 |
| Grains and Pasta (`grains-pasta`) | 71 | 169 | 47 | 194 | 0 | 0 | 481 |
| Lamb, Veal and Game (`lamb-veal-game`) | 0 | 464 | 24 | 3 | 0 | 0 | 491 |
| Legumes (`legumes`) | 22 | 290 | 115 | 107 | 0 | 0 | 534 |
| Meals and Side Dishes (`meals-sides`) | 2 | 500 | 1,498 | 804 | 7,747 | 1,141 | 11,692 |
| Nuts and Seeds (`nuts-seeds`) | 14 | 137 | 78 | 186 | 0 | 0 | 415 |
| Pork (`pork`) | 5 | 336 | 28 | 46 | 0 | 0 | 415 |
| Poultry (`poultry`) | 6 | 382 | 223 | 90 | 0 | 0 | 701 |
| Sausages and Deli Meats (`sausages-deli`) | 9 | 165 | 81 | 169 | 0 | 0 | 424 |
| Snacks (`snacks`) | 0 | 176 | 232 | 444 | 0 | 0 | 852 |
| Soups and Sauces (`soups-sauces`) | 0 | 254 | 191 | 569 | 663 | 90 | 1,767 |
| Spices and Herbs (`spices-herbs`) | 0 | 63 | 0 | 113 | 0 | 0 | 176 |
| Sweets (`sweets`) | 0 | 358 | 199 | 700 | 825 | 107 | 2,189 |
| Vegetables (`vegetables`) | 55 | 812 | 583 | 365 | 0 | 0 | 1,815 |

Widely sold products (`tools/known-products.txt`): 366 of 397 have a usable label record and are in the catalog. Not found: honey nut cheerios | honey nut; post | grape nuts; ezekiel | sprouted bread; orville redenbacher | popcorn; fig newtons | fig; fairlife | core power; almond breeze | unsweetened vanilla; laughing cow | swiss; a.1. | steak sauce; nissin | top ramen; chef boyardee | ravioli; gogo squeez | applesauce; wild planet | sardines; oscar mayer | wieners; hebrew national | beef franks; johnsonville | brats; tofurky | sausage; stouffer's | macaroni cheese; evol | bowl; trader joe's | cauliflower gnocchi; trader joe's | orange chicken; kirkland | rotisserie chicken; uncrustables | peanut butter grape; coke zero | zero sugar; vitamin water | water beverage; starbucks | frappuccino; starbucks | doubleshot; naked | juice smoothie; crisco | shortening; pam | cooking spray; eagle brand | condensed milk.

Foods that report each nutrient:

| Nutrient | Foundation Foods | SR Legacy | Survey (FNDDS) | Branded Foods | MenuStat (New York City), January 2018 | MenuStat (New York City), January 2017 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| Energy | 282 | 7,389 | 5,104 | 6,098 | 11,221 | 1,703 |
| Alcohol | 0 | 5,042 | 5,104 | 0 | 0 | 0 |
| Ash | 282 | 7,386 | 0 | 5 | 0 | 0 |
| Beta-Hydroxybutyrate (no FDC value) | 0 | 0 | 0 | 0 | 0 | 0 |
| Caffeine | 0 | 4,868 | 5,104 | 3 | 0 | 0 |
| Oxalate | 10 | 0 | 0 | 0 | 0 | 0 |
| Phytate | 0 | 0 | 0 | 0 | 0 | 0 |
| Water | 282 | 7,389 | 5,104 | 2 | 0 | 0 |
| Carbs | 282 | 7,389 | 5,104 | 6,098 | 11,221 | 1,703 |
| Fiber | 159 | 6,859 | 5,104 | 5,301 | 10,978 | 1,652 |
| Insoluble Fiber | 3 | 0 | 0 | 39 | 0 | 0 |
| Soluble Fiber | 3 | 0 | 0 | 51 | 0 | 0 |
| Starch | 95 | 1,127 | 0 | 0 | 0 | 0 |
| Sugars | 93 | 5,636 | 5,104 | 5,829 | 10,951 | 1,628 |
| Allulose (no FDC value) | 0 | 0 | 0 | 0 | 0 | 0 |
| Fructose | 125 | 1,671 | 0 | 0 | 0 | 0 |
| Galactose | 42 | 1,522 | 0 | 0 | 0 | 0 |
| Glucose | 125 | 1,666 | 0 | 0 | 0 | 0 |
| Lactose | 125 | 1,627 | 0 | 4 | 0 | 0 |
| Maltose | 125 | 1,637 | 0 | 0 | 0 | 0 |
| Sucrose | 125 | 1,657 | 0 | 0 | 0 | 0 |
| Added Sugars | 0 | 0 | 0 | 4,016 | 0 | 0 |
| Sugar Alcohol | 0 | 0 | 0 | 84 | 0 | 0 |
| Fat | 282 | 7,389 | 5,104 | 6,098 | 11,221 | 1,703 |
| Monounsaturated | 121 | 6,898 | 5,104 | 771 | 0 | 0 |
| Polyunsaturated | 109 | 6,900 | 5,104 | 768 | 0 | 0 |
| Omega-3 (summed) | 30 | 5,367 | 5,104 | 0 | 0 | 0 |
| ALA | 91 | 6,565 | 5,104 | 0 | 0 | 0 |
| DHA | 30 | 5,394 | 5,104 | 0 | 0 | 0 |
| EPA | 30 | 5,435 | 5,104 | 0 | 0 | 0 |
| Omega-6 (summed) | 83 | 5,923 | 5,104 | 0 | 0 | 0 |
| AA | 83 | 5,925 | 5,104 | 0 | 0 | 0 |
| LA | 105 | 6,656 | 5,104 | 0 | 0 | 0 |
| Saturated | 121 | 7,070 | 5,104 | 5,422 | 11,214 | 1,682 |
| Trans-Fats | 94 | 4,117 | 0 | 5,328 | 10,736 | 1,536 |
| Cholesterol | 53 | 7,023 | 5,104 | 5,367 | 11,012 | 1,660 |
| Phytosterol | 0 | 459 | 0 | 0 | 0 | 0 |
| Protein | 282 | 7,389 | 5,104 | 6,098 | 11,221 | 1,703 |
| Alanine | 87 | 4,914 | 0 | 3 | 0 | 0 |
| Arginine | 87 | 4,959 | 0 | 3 | 0 | 0 |
| Aspartic acid | 87 | 4,760 | 0 | 2 | 0 | 0 |
| Cystine | 87 | 4,822 | 0 | 3 | 0 | 0 |
| Glutamic acid | 87 | 4,917 | 0 | 2 | 0 | 0 |
| Glycine | 87 | 4,914 | 0 | 3 | 0 | 0 |
| Histidine | 98 | 4,965 | 0 | 2 | 0 | 0 |
| Hydroxyproline | 79 | 1,419 | 0 | 0 | 0 | 0 |
| Isoleucine | 98 | 4,973 | 0 | 2 | 0 | 0 |
| Leucine | 98 | 4,972 | 0 | 2 | 0 | 0 |
| Lysine | 98 | 4,986 | 0 | 2 | 0 | 0 |
| Methionine | 98 | 4,984 | 0 | 2 | 0 | 0 |
| Phenylalanine | 98 | 4,968 | 0 | 2 | 0 | 0 |
| Proline | 87 | 4,905 | 0 | 3 | 0 | 0 |
| Serine | 87 | 4,914 | 0 | 3 | 0 | 0 |
| Threonine | 98 | 4,969 | 0 | 2 | 0 | 0 |
| Tryptophan | 98 | 4,923 | 0 | 2 | 0 | 0 |
| Tyrosine | 87 | 4,938 | 0 | 2 | 0 | 0 |
| Valine | 98 | 4,972 | 0 | 2 | 0 | 0 |
| B1 (Thiamin) | 168 | 6,999 | 5,104 | 319 | 0 | 0 |
| B2 (Riboflavin) | 142 | 7,018 | 5,104 | 317 | 0 | 0 |
| B3 (Niacin) | 169 | 6,999 | 5,104 | 363 | 0 | 0 |
| B5 (Pantothenic Acid) | 57 | 6,069 | 0 | 88 | 0 | 0 |
| B6 (Pyridoxine) | 192 | 6,858 | 5,104 | 232 | 0 | 0 |
| B12 (Cobalamin) | 51 | 6,712 | 5,104 | 209 | 0 | 0 |
| Biotin | 94 | 0 | 0 | 33 | 0 | 0 |
| Choline | 23 | 4,252 | 5,104 | 9 | 0 | 0 |
| Folate | 111 | 6,453 | 5,104 | 9 | 0 | 0 |
| Vitamin A | 24 | 6,521 | 5,104 | 1,275 | 0 | 0 |
| Alpha-carotene | 15 | 5,002 | 5,104 | 0 | 0 | 0 |
| Beta-carotene | 15 | 5,087 | 5,104 | 0 | 0 | 0 |
| Beta-cryptoxanthin | 15 | 4,991 | 5,104 | 0 | 0 | 0 |
| Lutein+Zeaxanthin | 9 | 4,944 | 5,104 | 0 | 0 | 0 |
| Lycopene | 14 | 4,963 | 5,104 | 0 | 0 | 0 |
| Retinol | 42 | 6,396 | 5,104 | 2 | 0 | 0 |
| Vitamin C | 65 | 6,935 | 5,104 | 1,611 | 0 | 0 |
| Vitamin D | 58 | 4,842 | 5,104 | 4,232 | 0 | 0 |
| Vitamin E | 43 | 5,206 | 5,104 | 3 | 0 | 0 |
| Beta Tocopherol | 40 | 1,816 | 0 | 0 | 0 | 0 |
| Delta Tocopherol | 40 | 1,798 | 0 | 0 | 0 | 0 |
| Gamma Tocopherol | 40 | 1,814 | 0 | 0 | 0 | 0 |
| Vitamin K | 47 | 4,689 | 5,104 | 43 | 0 | 0 |
| Calcium | 267 | 7,304 | 5,104 | 5,270 | 0 | 0 |
| Chromium | 0 | 0 | 0 | 23 | 0 | 0 |
| Copper | 267 | 6,884 | 5,104 | 67 | 0 | 0 |
| Fluoride | 0 | 458 | 0 | 0 | 0 | 0 |
| Iodine | 35 | 0 | 0 | 30 | 0 | 0 |
| Iron | 267 | 7,309 | 5,104 | 5,266 | 0 | 0 |
| Magnesium | 267 | 7,017 | 5,104 | 180 | 0 | 0 |
| Manganese | 267 | 6,287 | 0 | 68 | 0 | 0 |
| Molybdenum | 46 | 0 | 0 | 20 | 0 | 0 |
| Phosphorus | 267 | 7,063 | 5,104 | 163 | 0 | 0 |
| Potassium | 267 | 7,112 | 5,104 | 4,468 | 310 | 68 |
| Selenium | 115 | 6,474 | 5,104 | 54 | 0 | 0 |
| Sodium | 267 | 7,306 | 5,104 | 6,091 | 11,215 | 1,701 |
| Zinc | 267 | 7,002 | 5,104 | 161 | 0 | 0 |

Nutrient fallbacks used (registry id from a later FDC id): vitamin_d from 1110: 894; ala from 1270: 9,799; la from 1269: 10,029; folate from 1177: 481; energy from 2047: 233; cystine from 1232: 78; sugars from 1063: 88.
Folate left absent (added folic acid or label data without a DFE value, so total folate would understate it): 253 foods.
Portions: 44,850 on 30,434 foods; dropped 5,394 (not a household measure), 3,330 (mass unit (always available)), 11 (duplicate label), 16 (amount missing or 0).
Values given per 100 ml: 1,630 label products and restaurant drinks; their servings are exact, and a weight typed in grams or ounces counts 1 ml as 1 g.
Values given per serving, without a weight: 8,612 restaurant items; they are logged in servings only.
`catalog.json`: 11,716,528 bytes, SHA-256 `9b8d594712689f47b637f0ea5e7b6b3a71e33b42c95a58569b384c297c758507`.
<!-- catalog-stats:end -->

### Must-include foods

These come from the Cronometer captures (food names and amounts only, read locally). Each one maps to a
generic FDC food. All are present in `catalog.json`. The full rows, with names and portions, are in
`catalog-manifest.json` under `must_include`.

- **Diary day (14 foods):** steel-cut oats, cooked `fdc-173905` (FDC has no cooked steel-cut oats; this is
  oats cooked with water, with the same 234 g cup); banana `fdc-173944`; coffee, brewed `fdc-171890`; 2% milk
  `fdc-746778`; chicken breast, roasted `fdc-171477`; brown rice, cooked `fdc-169704`; broccoli, boiled
  `fdc-169967`; olive oil `fdc-171413`; Atlantic salmon, wild, cooked `fdc-171998`; sweet potato, baked
  `fdc-168483`; spinach, raw `fdc-168462`; Greek yogurt, nonfat `fdc-170894`; almonds `fdc-170567`; apple, raw,
  with skin `fdc-171688`. With these foods the captured day comes to 1,720.5 kcal, 131.2 g protein, 184.0 g
  carbohydrate and 54.2 g fat. Cronometer showed 1,803.8 kcal, 132.4 g, 200.9 g and 55.5 g; its own database
  differs from FDC.
- **Recipe ingredients:** rolled oats `fdc-173904`, chia seeds `fdc-170554`, 2% milk `fdc-746778`, whole milk
  `fdc-746782`, honey `fdc-169640`, maple syrup `fdc-169661`, chicken breast, raw `fdc-171077`, red bell pepper
  `fdc-170108`, soy sauce `fdc-174277`, vegetable (soybean) oil `fdc-172370`, canola oil `fdc-172336`, carrots,
  raw `fdc-170393`, celery, raw `fdc-2346405`, onion, raw `fdc-170000`, onion, cooked `fdc-170001`, lentils,
  boiled `fdc-172421`, vegetable broth `fdc-171583`.
- **"apple" search:** 18 further apple foods. In the catalog, 307 names have the word "apple" or "apples".

### Parsed records for env-real-data

`build-catalog.cjs --raw` also writes `raw/fdc/parsed.jsonl` (kind `catalog_foods`, one line per catalog food,
`source_id` = release ID, `page` = `<release dir>/<member root>food.csv` or the MenuStat file, plus the row references), for
`skills/env/skills/env-real-data/scripts/collect_stats.py`.

## 2. Default targets (`dri.json`)

### Sources

| ID | Document | URL | Retrieved | SHA-256 |
| :--- | :--- | :--- | :--- | :--- |
| `dga-2020-2025` | *Dietary Guidelines for Americans, 2020-2025* (USDA and HHS, December 2020), PDF, 32,476,619 bytes | https://www.dietaryguidelines.gov/sites/default/files/2021-03/Dietary_Guidelines_for_Americans-2020-2025.pdf | 2026-12-18 04:47 | `b5e602a73985c6f3715948885da967f863b49d4b6273b415381e80ce651ee0f6` |
| `dga-2025-2030` | *Dietary Guidelines for Americans, 2025-2030* (USDA and HHS), PDF, 10 pages, 3,422,452 bytes; linked as the current Guidelines from https://www.dietaryguidelines.gov/ | https://www.realfood.gov/documents/DGA.pdf | 2026-12-18 04:47 | `c34f1bec5c9416265670b7fcb24556bb8616ba95e8de2f2890460b6bbca1a472` |
| (licence) | DietaryGuidelines.gov "Policy and Links" | https://www.dietaryguidelines.gov/policy-and-links | 2026-12-18 04:47 | `782385f97d438d7fa31d3a5f34da1fef036a352017da402f51d7095d2be4a22f` |
| `ods-*` | NIH Office of Dietary Supplements, Health Professional fact sheets (table below) | https://ods.od.nih.gov/factsheets/<Name>-HealthProfessional/ | 2026-12-18 05:42; eight on 2026-12-22 | below |
| (licence) | ODS Site Policies | https://ods.od.nih.gov/About/Site_Policies.aspx | 2026-12-18 05:42 | `d9d1040297400238b2d9eba1ea46237a206dbdaf2908f74e52e59c04173ed0ac` |

| ODS fact sheet | "Updated" | SHA-256 of the saved HTML | Used for |
| :--- | :--- | :--- | :--- |
| Calcium | June 22, 2026 | `80f631c9495a29017b4fcfa16add2fb3b325c14360f86ecff80559659d0c10b5` | UL (Table 3) |
| Copper | October 18, 2022 | `1b11d505ff1145a2a8bec0b060eb948c1852b4157bd90b9cb388621f52183c91` | RDA (Table 1), UL (Table 3) |
| Folate | November 30, 2022 | `2ee707491b5aeb2971a7a5efcbbafd5173010486a79b69e388b08b81657b64a7` | form-specific UL (Table 3) |
| Iron | September 4, 2025 | `de7c93af10e40bb2adbe3b50e8b5d060b5fa5e79e510602868e3661a7acd39f0` | UL (Table 3) |
| Magnesium | January 6, 2026 | `8710fed9604f6a17485152f96f29a5717be1f53eb5456d696c13c865310a0d2a` | form-specific UL (Table 3) |
| Niacin | November 18, 2022 | `46b98133ade37383fc231ba2691108c990fe8f8031fee04d36da490fd12f9a2b` | form-specific UL (Table 3) |
| Phosphorus | May 4, 2023 | `ac73371642b70549464ed2968662526ee3fca751547bc5059abfc0c80b419a49` | UL (Table 3) |
| Potassium | June 2, 2022 | `efddbb9faec5d5ee7ba35fab85f24a77e3531e53d300feea0cc3d2b82dd3258d` | no UL (cross-check only) |
| Riboflavin | May 11, 2022 | `489ed259f62526e5122e05e6b8889e58162cad4843b6a27d05227547700f114e` | no UL (cross-check only) |
| Selenium | September 4, 2025 | `03395a856644dd5fd53414bb531437831217d1f22fd36b7dd7571fef17834220` | RDA (Table 1), UL (Table 3) |
| Thiamin | February 9, 2023 | `0d0034bbd5a1a4964363cf10a8a6e344b03230cd1b575c4faca78d361a80abfc` | no UL (cross-check only) |
| Vitamin A and Carotenoids | March 10, 2025 | `14ba49954800a39e6e970b8b02e970ca17b29e2781b80ea5bcc5a10a3dc42b98` | form-specific UL (Table 3) |
| Vitamin B12 | July 2, 2025 | `65283f00fd4cb56cc2bf673fd7b2927eaf41362324000f189d644fea08df3559` | no UL (cross-check only) |
| Vitamin B6 | June 16, 2023 | `ba5eb99a65ed1570f3a77cbefa584ba650b156a11d4a836416c61ae27ed276a8` | UL (Table 3) |
| Vitamin C | July 31, 2025 | `678d9d3d7ed6abaf6e2b9d2796d1e735242dbbe2bbca8f7a0c4914751083c7ae` | UL (Table 3) |
| Vitamin D | June 27, 2025 | `f2e0b01a0167d6eaa3d93333b8d7b60185ccf35baf29e74b52fa3bb2ed52c75d` | UL (Table 4); IU to µg factor |
| Vitamin E | October 19, 2026 | `424e77511be73f35ba707b94e5cb2599090d2b451930fcadcaea4211a5c59a9f` | form-specific UL (Table 3) |
| Vitamin K | October 22, 2026 | `9f690c864cf12efd683d40c5d43717acd8dc6ff4499215ec4b56ed42ab2377bc` | no UL (cross-check only) |
| Zinc | January 6, 2026 | `e6676a875dafc1e688795b967e1f50e03cca76eee88a3d0778f1b814f751dab2` | UL (Table 3) |
| Biotin | January 10, 2022 | `cc6237729a1ab837b2b91e829853d5e3f5991b664c851767cf8f7be008d55dc9` | AI (Table 1); no UL |
| Choline | June 2, 2022 | `b91f8fc80cf04d56257b588e5e46893789ed47348e8d5ccd402bc4ca60bd7b72` | UL (Table 3) |
| Chromium | June 2, 2022 | `9a0434b795e6c21cce87d811e8aaf07389de7cda8e5b0de3583637ae22e7ab0c` | AI (Table 1); no UL |
| Fluoride | April 11, 2025 | `cc84ea507b848a88efad020a7321039ddea6349aa7fd64f21f6f3d12b826c020` | AI (Table 1), UL (Table 4) |
| Iodine | November 5, 2024 | `8eea435ceb60645c064d4c17a6f91a8c427eb5fabeb96d896e158575c51e475f` | RDA (Table 1), UL (Table 3) |
| Manganese | March 29, 2021 | `556bc3c1e7ac9be01987acc5fc9f266735e700ba6c061f26699b7a50efc8677b` | AI (Table 1), UL (Table 3) |
| Molybdenum | March 30, 2021 | `7fb3aa39e4ff7063241097f92b1278673dd56b0826eb7363f4144bea59a57e10` | RDA (Table 1), UL (Table 3) |
| Pantothenic Acid | May 1, 2026 | `d4366fc1cefdbf8120d69d338322b56f92bbf1f8c3c651511a03f386a74366e9` | AI (Table 1); no UL |

ODS has no sodium fact sheet (the URL returns 404). The ODS `robots.txt` (SHA-256
`78cc6582a0536a02616ff4d44c2ad4af1b5bffb38d309feb3455f301efd64d0b`) does not disallow `/factsheets/` or
`/About/`. Each sheet was fetched once, with no crawling. The last
eight sheets of the table were saved on 2026-12-22 from the author's own browser session (Chrome, "Webpage, HTML only"),
because the site no longer answers scripted requests. nationalacademies.org was not visited, and no NASEM
table, text or layout is reproduced: the ODS rows name the NASEM report that the sheet cites, as text.

**Licences.** DietaryGuidelines.gov, "Policy and Links": "The information presented on DietaryGuidelines.gov
website is considered public domain information. This means it may be freely distributed and copied — but please
include a link to our website and acknowledge USDA and HHS as the source." (see `NOTICE-dga.md`). ODS Site
Policies, "Public Use Policy": "Most of the information available from this site is within the public domain and
unless stated otherwise, may be freely downloaded and reproduced, provided the content has not been changed or
modified." UL values are therefore copied unchanged. The only changes are the unit conversions below, and the
cell as printed is kept beside each value (`printed`).

### What comes from where

| Default | Source | Where |
| :--- | :--- | :--- |
| Minimums (RDA/AI) for carbohydrate, fiber, vitamins A, C, D, E, K, thiamin, riboflavin, niacin, B6, folate, B12, choline, calcium, iron, magnesium, phosphorus, potassium, zinc, linoleic acid and alpha-linolenic acid | DGA 2020-2025 Table A1-2 (pregnancy: A1-3; lactation: A1-4) | PDF pages 146-151 (printed 133-138) |
| Percent of energy: carbohydrate 45-65, fat 20-35 (AMDR), saturated fat and added sugars below 10 | DGA 2020-2025 Tables A1-2 to A1-4 | same |
| Sodium maximum 2,300 mg (CDRR) | DGA 2020-2025 Tables A1-2 to A1-4 | same |
| Energy by sex, age band and activity (78 rows) | DGA 2020-2025 Table A2-2 | PDF pages 153-154 (printed 140-141) |
| Energy change in pregnancy and lactation (`energy_adjustments`) | DGA 2020-2025 Table A2-3 | PDF page 154 (printed 141) |
| Protein 1.2-1.6 g per kg per day (`per_kg`) | DGA 2025-2030: "Protein serving goals: 1.2–1.6 grams of protein per kilogram of body weight per day, adjusting as needed based on your individual caloric requirements." | PDF page 3 |
| Maximums (ULs): vitamins C, D, B6, calcium, choline, copper, fluoride, iodine, iron, manganese, molybdenum, phosphorus, selenium, zinc | ODS fact sheets, UL table, each row with its sheet URL | captions in `dri-sources.json` |
| Minimums for biotin, chromium, copper, fluoride, iodine, manganese, molybdenum, pantothenic acid and selenium | ODS fact sheets, RDA or AI Table 1 (A1-2 has no row for them) | same |
| Supplement-only ULs: folate (synthetic), magnesium (supplemental), niacin (supplemental), vitamin A (preformed), vitamin E (supplemental alpha-tocopherol) | ODS fact sheets, UL table | `form_specific_uls`, not target sides |

**Groups (18).** Women and men aged 19-30, 31-50, 51-70 and 71+. The A1-2 "51+" column is copied to both
51-70 and 71+, and its footnotes give the 71+ exceptions: "Calcium RDA for males ages 71+ years is 1,200 mg."
and "Vitamin D RDA for males and females ages 71+ years is 800 IU." The ODS tables split at 70/71 too. Then
pregnancy aged 19-30 and 31-50, by trimester (6 groups; only fiber differs between trimesters), and lactation
aged 19-30 and 31-50, at 0-6 and 7-12 months postpartum (4 groups, with identical values within an age band).
Ages 14-18 are not covered.

**Conversions.** Vitamin D: IU ÷ 40 = µg (600 IU = 15 µg, 800 IU = 20 µg). ODS Vitamin D: "1 mcg vitamin D is
equal to 40 IU"; FDC Foundation Foods documentation: "The biological activity of vitamin D is 40 international
units per microgram (IU/μg)." Copper: mcg ÷ 1,000 = mg. Fluoride: mg × 1,000 = µg. "mcg" is written µg.

**Form-specific ULs.** ODS limits these ULs to supplements, fortified foods or one form. Magnesium: "The ULs
only include magnesium from dietary supplements and medications; they do not include magnesium found naturally
in food and beverages." Niacin: "...ULs for niacin that apply only to supplemental niacin...". Vitamin E: "The ULs
apply to all forms of supplemental alpha-tocopherol...". Folate: "...a UL for the synthetic forms of folate
available in dietary supplements and fortified foods". Vitamin A: "These ULs apply only to products from animal
sources and supplements whose vitamin A comes entirely from retinol or its ester forms...". Comparing them with
food totals would be wrong, so they are listed in `form_specific_uls` (with `applies_to`) for display only. The
ULs that are maximums apply to food plus supplements, in the sheets' words: "from food and supplements" for
copper, iron, phosphorus, selenium and zinc, and "apply to both food and supplement intakes" for B6 and C. The
calcium and vitamin D sheets do not limit their ULs to any source.

**Citation note.** The copper UL table's caption cites reference 10, the 1998 B-vitamin report. The sheet's
copper RDA table cites reference 3, the 2001 report that covers copper. The citation is copied as the sheet
gives it.

### Coverage (adults; the same nutrient set for all 18 groups)

| Nutrient | Minimum | Maximum |
| :--- | :--- | :--- |
| protein | 1.2 g/kg (DGA 2025-2030) | 1.6 g/kg (DGA 2025-2030) |
| carbs | RDA (130 g; 175 g pregnancy; 210 g lactation) and 45 % of energy | 65 % of energy |
| fat | 20 % of energy | 35 % of energy |
| saturated, added sugars | none | 10 % of energy |
| linoleic acid (LA), alpha-linolenic acid (ALA) | AI | none |
| fiber | 14 g per 1,000 kcal level (A1-2 g) | none |
| sodium | none | 2,300 mg CDRR |
| calcium, choline, copper, fluoride, iodine, iron, manganese, molybdenum, phosphorus, selenium, zinc, vitamin C, vitamin D, vitamin B6 | RDA or AI | UL (ODS) |
| magnesium, niacin, folate, vitamin A, vitamin E | RDA | none (only a supplement-only UL, shown separately) |
| potassium, vitamin K, biotin, chromium, pantothenic acid (AI); thiamin, riboflavin, vitamin B12 (RDA) | yes | none (ODS: no UL established) |
| every other nutrient of the registry (such as sugars, starch, single amino acids and fatty acids, cholesterol, caffeine, water) | none | none ("Not set": no numeric goal in these sources) |

### Checks

`build-dri.cjs` always checks the transcription's shape: cell counts per column, readable cells, footnote marks,
contiguous A2-2 age bands, one value per group, nutrient and side, the same nutrient set for every group,
minimum below maximum, and units equal to the registry. `--raw` also checks the transcription against the
sources:

- **DGA tables:** each table row is matched, in order, against the `pdftotext -layout` text of its pages, with
  every column, the label words and the goal type. No other row with the same number of values may appear. The
  footnotes, the A2-2 activity definitions, the A2-3 rows and scope sentence, and the protein sentence are
  checked too.
- **ODS sheets:** each table is found by its caption. Every adult row must match cell for cell, and no adult
  row may be left out. The cited NASEM report must match the caption's endnote, and the scope sentence and the
  "Updated" date must appear on the sheet.
- **Files:** the SHA-256 of every raw file.

The 28 ODS tables (42 rows) and all 31 raw files pass. On 2026-12-18 these checks found one transcription slip (a citation, fixed). The verifier was then
mutation-tested: a changed cell, swapped labels, a dropped row, a changed UL, a changed energy value, a changed
footnote, a changed goal type, a missing age row and a changed protein sentence were each detected. As an
independent cross-check, all 324 DGA micronutrient minimums (18 nutrients x 18 groups) agree with the ODS
sheets' own RDA/AI tables.

## 3. Exercise (`met.json`)

All 1,111 activities of the 2024 Adult Compendium of Physical Activities, from the 22 heading pages of https://pacompendium.com/
saved on 2026-12-23. Code, description and MET value are unchanged. The file lists each page with its address and SHA-256;
`tools/build-met.cjs --check` rebuilds it from the saved pages (`<raw>/compendium/`). The use clause, the citation and what it
means for redistribution are in `NOTICE-compendium.md`.

## 4. Figures of Morselog's own (`measures.json`, `macro-presets.json`, `fasting.json`)

These are not third-party data. `measures.json` lists 40 kinds of body measure; its plausible ranges are wide sanity ranges that
catch typing mistakes and wrong units, not medical reference ranges, and its unit factors are the exact definitions given in
`conversions`. `macro-presets.json` holds round numbers for widely described eating patterns, and `fasting.json` common fasting
patterns, both from general public knowledge. None of the three was taken from Cronometer, and none is advice.

## 5. Plausibility bounds (`plausibility.json`)

These are not third-party data. The bounds are copied from the approved proposal
(`proposals/environment/morselog.md`, line 36): "weight 20–350 kg (44–772 lb); systolic 60–260 mmHg, diastolic
30–160 mmHg, with systolic above diastolic; pulse 25–250 bpm; glucose 20–600 mg/dL (1.1–33.3 mmol/L); exercise
duration 1–600 minutes."

Version 3 also takes weight in stone. Its bounds, 3.15 to 55.11 st, are the kilogram bounds converted (1 st = 6.35029 kg)
and rounded inward.
