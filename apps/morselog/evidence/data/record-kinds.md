# Real and synthetic data in Morselog

Written by `tools/real-data.cjs`; do not edit. Commands at the end.

- **Foods: 31,797, all real.** 18,873 from USDA FoodData Central and 12,924 items of 96 restaurant chains from New York City's MenuStat.
- **Activities: 1,111, all real,** from the 2024 Adult Compendium.
- **People: 100 in 10 cities, all synthetic,** with 201,520 records in 100 seed files.
- **From Cronometer: nothing** in the food, nutrition or exercise data.

Window: 2025-01-01 to 2026-12-31. The diaries run to the clock, 2026-11-18T09:00:00-08:00. Every diary date is a local date of that person.

## Collected locally, and what the App carries

| Source | Data from | Collected (UTC) | Records collected | Pass the rules | In the App | Share | Used by the people |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| USDA Foundation Foods (`fdc-foundation-2026-10`) | 2026-10-29 | 2026-12-18 | 424 | 364 | 282 | 66.5% | 37 |
| USDA SR Legacy (`fdc-sr-legacy-2018-04`) | 2018-04 | 2026-12-18 | 7,793 | 7,402 | 7,389 | 94.8% | 185 |
| USDA Survey (FNDDS) (`fdc-survey-2024-10`) | 2024-10-31 | 2026-12-22 | 5,432 | 5,203 | 5,104 | 94.0% | 527 |
| USDA Branded Foods (`fdc-branded-2026-10`) | 2026-10-29 | 2026-12-22 | 2,010,212 (443,370 barcodes) | 180,856 | 6,098 | 0.30% | 20 |
| MenuStat (New York City), January 2018 (`menustat-2018`) | 2018-01 | 2026-12-31 | 30,120 | 18,474 | 11,221 | 37.3% | 133 |
| MenuStat (New York City), January 2017 (`menustat-2017`) | 2017-01 | 2026-12-31 | 35,099 | 8,239 | 1,703 | 4.9% | 2 |
| 2024 Adult Compendium (`compendium-2024`) | 2024 | 2026-12-23 | 1,111 | 1,111 | 1,111 | 100% | 68 |
| **Total** |  |  | **2,090,191** |  | **32,908** | 1.6% |  |

By month: all of it was collected in December 2026 (8,217 on the 18th, 2,015,644 on the 22nd, 1,111 on the 23rd, 65,219 on the 31st). "Data from" is when the source published it. The restaurant values are from January 2018 and January 2017, and the food's details say so. The check's own report gives collection dates in Los Angeles time, so some are a day earlier.

**How the App's records were chosen**

- **Collected:** the four FoodData Central releases in full, 2,023,861 foods; New York City's MenuStat table in full, 65,219 rows (30,120 of January 2018, 35,099 of January 2017); and the 1,111 activities of the 2024 Adult Compendium. Nothing in the App's food or exercise data comes from Cronometer.
- **Generic foods:** every Foundation, SR Legacy and Survey food that passes the rules, 12,775 of 13,649. Left out: baby food, formula and human milk; "industrial" items; foods without a food group; foods without energy, protein, fat or carbohydrate, or with a negative value; and, of foods with the same name, all but the one with household portions or more nutrients.
- **Packaged foods:** 6,098 of 180,856 usable products (sold in the United States, label data from 2021-01-01 or later, a serving with a household measure, one record per barcode). First the 366 widely sold products of tools/known-products.txt that have a usable record; then a sample with a quota for each of FDC's 191 branded categories, in proportion to the square root of its size, one product of each brand in turn; then the 103 dishes and products of tools/added-products.txt that the lookup had missed. No random numbers. One gap of the sample is a slip of ours: the rule that leaves out pet food finds "dog" in the aisle "Sausages, Hotdogs & Brats" and in its frozen sister, so their 19,903 labels were never drawn. 21 well-known ones are taken by id; most of the App's sausages and hot dogs are generic foods and restaurant items.
- **Restaurant items:** 12,924 of 36,445 items with energy, fat, carbohydrate and protein, from all 96 chains of the table. One version of each item first (the middle size, the usual crust or milk), then the others in turn, up to 140 dishes, 20 drinks and 10 sides and sauces for a chain (more where a menu is mostly drinks or parts); 11,837 items are over that limit. Left out before it: extras and build-your-own rows, combos, drinks of other makers, and values that cannot be true. 4,312 have a published weight or volume; 8,612 have none and are kept per serving, with no weight guessed.
- **Why the shares differ from the collection:** 96.2% of what was collected is label records of packaged foods, which report about 14 nutrients each. The generic foods report about 53 and are what people log for food cooked at home, so all of them are taken and packaged foods are sampled. Restaurant items are mostly dishes, so "meals and side dishes" has a larger share in the App than in the collection.
- **Activities:** all 1,111, unchanged.
- **Accounts:** 100 invented people, all generated and all delivered. They use 904 different catalog foods (37 Foundation Foods; 185 SR Legacy; 527 Survey (FNDDS); 20 Branded Foods; 133 MenuStat (New York City), January 2018; 2 MenuStat (New York City), January 2017) and 68 activities, chosen by each person's written menus and habits.

The rules in full, with the number of foods each one removed and the counts by chain and category: [`data/PROVENANCE.md`](../../data/PROVENANCE.md).

| Kind | Files | Bytes | SHA-256 of the sorted file list |
| --- | ---: | ---: | --- |
| catalog foods | 6 | 487,953,109 | `452fb24a71f1c127c670815ad84255fb721e3a54904cd52719e889b023f59e33` |
| exercise activities | 22 | 1,556,363 | `9003a78f4c3977d66d22dfe60edcf655fad00459e4f83a699b792320b3566949` |

The files are the four FoodData Central archives, the two parts of the MenuStat table and the 22 Compendium pages, as downloaded. They stay outside the repository; the sources still offer them, and their SHA-256 are in `real-data.json`.

## Real, mixed and synthetic, by record kind

| Record kind | Real | Mixed | Synthetic | People who have any | `public_fields` | What it is |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| catalog foods | 31,797 | 0 | 0 |  | `source_name` | foods with nutrients and portions (`data/catalog.json`) |
| exercise activities | 1,111 | 0 | 0 |  | `name` | activities with their MET value (`data/met.json`) |
| profiles | 0 | 0 | 100 | 100 | none | the account holder, their settings and the names of the people they share with |
| diary days | 0 | 0 | 5,920 | 100 | none | day notes, completed and reopened days |
| diary entries | 0 | 0 | 162,368 | 100 | none | what a person ate, with edits and deletions. Each points at a real catalog food, a food of theirs or a recipe of theirs, and copies no nutrient value |
| custom foods | 0 | 0 | 726 | 100 | none | foods a person typed in from labels and estimates, with their revisions |
| recipes | 0 | 0 | 75 | 20 | none | a person's recipes. Mixed in the proposal's sense: the ingredients are real foods; names, amounts and servings are generated |
| target versions | 0 | 0 | 258 | 100 | none | a person's targets over time, with the limits a clinician set |
| readings | 0 | 0 | 21,069 | 100 | none | weight, blood pressure, glucose, sleep, laboratory and other readings |
| exercise | 0 | 0 | 7,864 | 99 | none | what a person did and for how long. The activity codes and MET values are the Compendium's |
| water | 0 | 0 | 1,865 | 14 | none | the water a person logged |
| fasts | 0 | 0 | 295 | 9 | none | a person's fasts |
| periods | 0 | 0 | 85 | 5 | none | menstrual periods, for the people who track them |
| weight goals | 0 | 0 | 38 | 30 | none | a person's weight goals |
| own measures | 0 | 0 | 35 | 29 | none | measures a person defined |
| macro templates | 0 | 0 | 16 | 5 | none | named macro plans |
| macro schedules | 0 | 0 | 10 | 5 | none | the weekday plan of those templates |
| day targets | 0 | 0 | 8 | 3 | none | targets for single days |
| saved meals | 0 | 0 | 59 | 24 | none | groups of foods a person saved |
| repeating items | 0 | 0 | 32 | 18 | none | items added every week |
| favorites | 0 | 0 | 538 | 100 | none | the foods a person starred |
| shares | 0 | 0 | 81 | 53 | none | what a person shares with a coach, a dietitian, a clinician or a friend, all invented |
| proposals | 0 | 0 | 44 | 33 | none | target changes an invented professional proposed |
| notices | 0 | 0 | 134 | 53 | none | the messages about shares and proposals |
| catalog corrections | 0 | 0 | 0 | 0 | none | corrections that arrive only as the morselog.catalog.corrected Infra event; none in the seeds |
| **Total** | **32,908** | **0** | **201,620** |  |  |  |

The synthetic records are an account's own records, which no source publishes: generated for invented people by tools/generate-seeds.cjs. The total counts the 100 profiles; Core counts the other 201,520 records. `identifying_fields` is empty for every kind: no collected page holds a private value. The default targets (`data/dri.json`, sources `dga` and `nih-ods`) are real public values without record IDs.

## People and records by city

| City | People | Full diaries | Dates with food logged | Diary entries | Readings | Exercise | Target versions | Shares | All records |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| New York City | 10 | 1 | 672 | 20,174 | 1,852 | 827 | 33 | 12 | 24,594 |
| Los Angeles | 10 | 1 | 669 | 18,663 | 2,085 | 708 | 27 | 8 | 22,675 |
| Chicago | 10 | 1 | 672 | 15,232 | 1,889 | 716 | 33 | 9 | 18,563 |
| Houston | 10 | 1 | 670 | 14,232 | 1,947 | 773 | 21 | 10 | 17,777 |
| Phoenix | 10 | 1 | 673 | 15,579 | 2,170 | 802 | 23 | 6 | 19,900 |
| Philadelphia | 10 | 1 | 681 | 13,975 | 2,536 | 820 | 23 | 12 | 18,086 |
| San Antonio | 10 | 1 | 662 | 13,333 | 1,720 | 673 | 25 | 6 | 16,385 |
| San Diego | 10 | 1 | 675 | 15,038 | 1,941 | 992 | 24 | 5 | 19,011 |
| Dallas | 10 | 1 | 660 | 16,175 | 2,594 | 827 | 28 | 6 | 20,416 |
| San Jose | 10 | 1 | 682 | 19,967 | 2,335 | 726 | 21 | 7 | 24,113 |
| **All** | 100 | 10 | 687 | 162,368 | 21,069 | 7,864 | 258 | 81 | 201,520 |

Diary entries include deleted ones; dates do not. "Dates" counts each calendar date once, so 687 means that somebody logged food on 687 of the 687 days from 2025-01-01 to 2026-11-18. All of it is synthetic. Each person, by month and kind: [`coverage/users.md`](../coverage/users.md).

## The minimums of the draft standard (#832)

The draft asks for a year and 300 dates of real public observations, and for 50 real places in each of ten cities. Morselog holds no public record of either type, so neither minimum applies:

| Record kind | Class | Why the minimum does not apply | What stands there instead |
| --- | --- | --- | --- |
| foods, activities | public, static | A food has no day on which it happened and no place. MenuStat gives national menus, not branches. Release dates are publication dates and are not counted as observations | 2,089,080 records collected, 31,797 foods in 22 categories and from 96 chains |
| diaries, readings, shares and the rest | private, dated | Real diaries are private and may not be collected; the draft says private histories stay synthetic | Ten people in each of the draft's ten cities, with that city's time zone, holidays and food; at least 660 dates with food logged in each city |

These dates and cities are synthetic. They do not count as real ones.

## Notes

- **Names.** `source_name` is the source's own name for a food (USDA's description, MenuStat's "restaurant and item"), unchanged but for stray spaces. `name` is Morselog's short form of it, `category` is Morselog's, and portion labels are reworded. Nutrient values are rounded to four significant digits, and restaurant values are converted to 100 g or 100 ml where the table gives a weight or volume.
- **Restaurant foods.** The review asked for the chains' own nutrition tables. Of 13 chains' sites checked on 2026-12-31, 7 forbid copying or scraping, 4 answered 403 and 2 had no terms that could be found. None was used. MenuStat holds what the chains published, collected by the city's health department, and the city places no restrictions on it ([`NOTICE-menustat.md`](../../data/NOTICE-menustat.md)).
- **Cronometer.** Its terms forbid republishing its nutrition data and using its site to develop or test AI. Nothing in the food, nutrition or exercise data comes from it. The eight pages saved from the author's own browser session on 2026-12-18 served as the reference for layout and functions. In this round a program read only its terms, `robots.txt` and sitemap; two public pages were fetched and deleted unread.
- **Recipes** are mixed in the proposal's sense: real ingredients, generated amounts. The check wants private records labeled `synthetic`, so they are.
- **Record IDs.** Every account numbers its records from 1, so `ent-000001` exists in each. `labels.json` has one label for the ID, and the export gives the account in `user`: its place in `seeds/index.json`, from 1.
- **Lists written for the App.** Fasting patterns, macro presets and kinds of measure (`data/fasting.json`, `data/macro-presets.json`, `data/measures.json`) are Morselog's own. They are settings, not records.
- **Page hashes.** The `page_sha256` of a USDA food is that of its release archive, of a restaurant item that of the two parts of the MenuStat table one after the other, and of an activity that of its Compendium page.
- **Examples.** The check draws three real records with a number taken from `labels.json`. Each picture in `examples/` puts the source beside the stored record (`examples/capture.py`). `rst-175062.png` is one more, so that a restaurant item without a weight is shown too.

## Run it

From the repository root:

```sh
node apps/morselog/tools/real-data.cjs               # write the evidence and run the check
node apps/morselog/tools/real-data.cjs --check       # everything current, check passes
node apps/morselog/tools/real-data.cjs --raw <raw>   # after a new download: count the collection first
```
