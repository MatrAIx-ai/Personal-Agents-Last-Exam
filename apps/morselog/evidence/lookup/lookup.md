# Is the food catalog complete enough? Two lists of everyday items, looked up

Written by `tools/lookup-sample.cjs` (do not edit by hand); `node tools/lookup-sample.cjs --check` repeats it.

**191 of 252 items (75.8%) of a list written before any of them was searched for were found at the first look.** That is the estimate for an item nobody has checked. The higher figures below are of lists whose gaps were closed afterwards.

## Result

| List | Measurement | Foods in the catalog | Found | Share | Of these, with the household unit |
| :--- | :--- | ---: | ---: | ---: | ---: |
| Second list | before the restaurant foods (2026-12-31) | 18,770 | 106 of 252 | 42.1% | 100 (94.3%) |
| Second list | **first look**, restaurant foods in, chosen by rule (2026-12-31) | 27,608 | 191 of 252 | 75.8% | 186 (97.4%) |
| Second list | now, its gaps closed where a source has the item | 31,797 | 218 of 252 | 86.5% | 213 (97.7%) |
| First list | first measurement (2026-12-23), before well-known products were added | 18,770 | 528 of 604 | 87.4% | 510 (96.6%) |
| First list | version 2 as delivered | 18,770 | 558 of 604 | 92.4% | 537 (96.2%) |
| First list | now, its gaps closed where a source has the item | 31,797 | 595 of 604 | 98.5% | 566 (95.1%) |

### How it was done

- **The lists.** The first holds 604 foods, dishes, drinks, restaurant items and packaged products in 20 groups. The second (`tools/lookup-unseen.txt`) holds 252 more restaurant items, dishes and packaged products. It was committed on 2026-12-31, before the restaurant foods were chosen and before any of its items was searched for. Two small edits followed within minutes, still before any result was seen: three items that the first list already had were taken out, and in four soups the unit "bowl", which this tool does not know, became "serving". The second edit changes no item and no word that decides a match; it bears only on the household unit, and it was committed later, together with the results. Up to nine random rows of 15 chains and the names of the chains in the table had been seen by then. Items likely to be missing were kept on purpose: chains no source covers, foods sold only since 2018. Both were written from general knowledge, and nothing was collected from Cronometer.
- **The lookup.** Each item is typed into the App's own search (`morselog.foods.search`, catalog only). It is **found** when it is on the first page of 20 results: a similar food, another flavour of the product or a sauce named after the dish does not count (where the item is only a brand, any product of that line does). The words that decide this were written with the lists. The match shown is the highest-ranked one that offers a household unit for the item, or the highest-ranked one when none does.
- **Reading the matches.** Every match was then read, and foods that the rules accept but a person would not were struck out (the table `STRUCK` in the tool, 59 lines). This only lowers the figures; it was done for all measurements of the second list and for the present one of the first. By the rules alone, the first look found 200.
- **What was closed afterwards.** After the first measurement of the first list, well-known products were added (366 of 397 in `tools/known-products.txt`). After the first look of the second list came 103 dishes and products by id (`tools/added-products.txt`), more items for each chain, and a search that reads "taco bell taco" as a taco of Taco Bell. **So the present figures show what the catalog holds, not how it would do on a list it has never seen.**

The matched foods report 36.1 of the App's 94 nutrients on average, and 12.5 of the 15 a US Nutrition Facts label must list (21 CFR 101.9). A nutrient the source does not report is shown as unknown, never as 0. Matches come from Foundation Foods 5; SR Legacy 175; Survey (FNDDS) 290; Branded Foods 179; MenuStat (New York City), January 2018 151; MenuStat (New York City), January 2017 13.

### By group, now

| List | Group | Items | Found | Share | With the household unit | Nutrients (mean of 94) | Label nutrients (mean of 15) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| First | Fruit | 32 | 32 | 100% | 32 | 59.8 | 13.5 |
| First | Vegetables | 41 | 41 | 100% | 40 | 59.5 | 13.4 |
| First | Beans, soy and plant protein | 15 | 15 | 100% | 15 | 43.1 | 13.3 |
| First | Grains, rice and pasta | 20 | 20 | 100% | 16 | 50.4 | 13 |
| First | Bread and bakery | 27 | 27 | 100% | 27 | 45 | 13.4 |
| First | Breakfast cereal | 16 | 16 | 100% | 10 | 34.4 | 14.4 |
| First | Dairy and eggs | 32 | 32 | 100% | 32 | 52.7 | 13 |
| First | Meat and poultry | 26 | 26 | 100% | 26 | 45.4 | 13 |
| First | Deli meats and sausages | 12 | 12 | 100% | 12 | 46 | 12.6 |
| First | Fish and seafood | 16 | 16 | 100% | 16 | 44.9 | 12.9 |
| First | Nuts, seeds and nut butters | 16 | 16 | 100% | 16 | 54.9 | 12.9 |
| First | Oils, dressings and spreads | 16 | 16 | 100% | 16 | 46.4 | 13.1 |
| First | Sauces, condiments and baking | 23 | 23 | 100% | 23 | 51.3 | 13 |
| First | Snacks | 18 | 18 | 100% | 18 | 47.1 | 13.3 |
| First | Sweets and desserts | 23 | 23 | 100% | 23 | 45.6 | 12.4 |
| First | Soups and stews | 15 | 15 | 100% | 15 | 44.5 | 13.4 |
| First | Dishes | 87 | 86 | 98.9% | 79 | 38.9 | 12.7 |
| First | Restaurant and fast food | 48 | 43 | 89.6% | 36 | 32.9 | 11.5 |
| First | Drinks | 44 | 43 | 97.7% | 43 | 34.4 | 11.6 |
| First | Packaged products | 77 | 75 | 97.4% | 71 | 19.7 | 13.6 |
| Second | Restaurant items, unseen | 128 | 107 | 83.6% | 106 | 13.4 | 10.2 |
| Second | Dishes, unseen | 71 | 60 | 84.5% | 60 | 31.9 | 12.3 |
| Second | Packaged products, unseen | 53 | 51 | 96.2% | 47 | 19 | 12.8 |
| First | **All** | 604 | 595 | 98.5% | 566 | 42 | 12.9 |
| Second | **All** | 252 | 218 | 86.5% | 213 | 19.8 | 11.4 |

## Recipe lines and plain words

The same question for the recipe importer and for one-word searches. The lists and what each line means are in `tests/workflows/ingredient-lines.txt` and `ingredient-lines-3.txt`, `tests/workflows/meals.cjs` and `tests/workflows/foods.cjs`; `npm test` runs them.

| Check | Version 2 | First look | Now |
| :--- | ---: | ---: | ---: |
| 50 common recipe lines, **written after the importer was finished**: the right food, with an amount | 36 of 50 | **43 of 50 (86%)** | 50 of 50 |
| 120 more, **written before the importer was changed again**, on 2027-01-01 | - | **87 of 120 (73%)** | 112 of 120 |
| 212 common recipe lines the importer was improved on | 173 of 212 | - | 212 of 212 |
| 64 ingredients: the importer proposes the first plain match of the search that can be measured by the cup | 49 of 64 | - | 63 of 64 |
| 68 plain words ("banana", "rice", "coffee", "egg"): the plain food is first | - | - | 68 of 68 |

The one difference between importer and search is quinoa, on purpose: "1 cup quinoa" in a recipe is measured dry, and a person who logs quinoa has eaten it cooked. Of the 8 of the 120 lines that are left, 7 have the right food, which no source weighs by the cup, the head or the sheet, and "sourdough bread" becomes French bread, where the USDA counts it. The first looks were taken once, on 2026-12-31 and 2027-01-01, and cannot be repeated.

## Gaps

### Not in the catalog (43)

The last column is what the search offers for the same words, or for the words after the brand; it is a stand-in, not a match.

| List | Item | Typed | Why | Nearest result |
| :--- | :--- | :--- | :--- | :--- |
| First | Korean BBQ beef, bulgogi | bulgogi | in the catalog only as a rice bowl | Emart PK, Pork Bulgogi, Korean BBQ Style |
| First | Popeyes chicken sandwich | popeyes chicken sandwich | sold since 2019; the table is of January 2018 | Popeyes, Chicken Po Boy Sandwich |
| First | Chipotle chicken burrito bowl | chipotle burrito bowl | the chain publishes the parts, which are in the catalog, not the bowl | Burrito bowl |
| First | Shake Shack ShackBurger | shackburger | MenuStat does not cover the chain; its own terms forbid copying | none |
| First | Cheesecake Factory cheesecake | cheesecake factory cheesecake | MenuStat does not cover the chain; its own terms forbid copying | Cheesecake |
| First | Sweetgreen Harvest Bowl | sweetgreen harvest bowl | MenuStat does not cover the chain; its own terms forbid copying | Ramen bowl |
| First | IPA | ipa | beers of other makers are left out of a chain's list; plain beer is in | Water, tap, municipal |
| First | Amy's bean and cheese burrito | amy's burrito | no label record of this one | Amy's, Bean, Rice & Cheese Burrito |
| First | Trader Joe's Mandarin Orange Chicken | trader joe's orange chicken | no label record; orange chicken is in | Orange chicken |
| Second | Moe's Southwest Grill burrito | moe's burrito | the chain publishes the parts, not the burrito | Burrito |
| Second | Papa John's garlic dipping sauce | papa john's garlic sauce | in the table, beyond the limit of sauces for one chain | Garlic sauce |
| Second | Starbucks Pumpkin Spice Latte | pumpkin spice latte | in the table, beyond the limit of drinks for one chain | 7-Eleven, Pumpkin Spice Latte |
| Second | Cinnabon Classic Roll | cinnabon classic roll | MenuStat does not cover the chain | Wawa, Classic Roll |
| Second | Au Bon Pain chicken noodle soup | au bon pain chicken noodle soup | MenuStat does not cover the chain | Chicken noodle soup |
| Second | Long John Silver's battered fish | long john silver's fish | the chain lists it by the fish: battered cod and pollock are in the catalog | Long John Silver's, 1 Baja Fish Taco |
| Second | Raising Cane's chicken fingers | raising cane's chicken finger | MenuStat does not cover the chain | Zaxby's, 5 Chicken Fingers |
| Second | Buffalo Wild Wings traditional wings | buffalo wild wings traditional wings | MenuStat does not cover the chain | Zaxby's, 10 Traditional Wing |
| Second | Chili's baby back ribs | chili's baby back ribs | the chain lists its ribs under other names, which are in the catalog | O'Charley's, Baby Back Ribs, Full Rack |
| Second | Texas Roadhouse roll | texas roadhouse roll | MenuStat does not cover the chain | Roll |
| Second | Waffle House waffle | waffle house waffle | MenuStat does not cover the chain | Treehouse Bulk, 4x4 Waffle Pretzels-Case of 1 |
| Second | Cracker Barrel chicken n' dumplins | cracker barrel chicken dumplins | MenuStat does not cover the chain | Chicken or turkey with dumplings |
| Second | Cheesecake Factory avocado eggrolls | cheesecake factory avocado eggrolls | MenuStat does not cover the chain; its own terms forbid copying | Chili's, Southwestern Eggrolls |
| Second | Cold Stone Creamery ice cream | cold stone ice cream | MenuStat does not cover the chain | Brigham's, Paul Rever's Rocky Ride Chocolate Premium Ice Cream |
| Second | Costco food court hot dog | costco hot dog | MenuStat does not cover the chain | Hot dog |
| Second | Cava bowl | cava bowl | MenuStat does not cover the chain | Ramen bowl |
| Second | Sweetgreen Kale Caesar | sweetgreen kale caesar | MenuStat does not cover the chain; its own terms forbid copying | Yard House, Kale Caesar Salad |
| Second | Shake Shack crinkle cut fries | shake shack fries | MenuStat does not cover the chain; its own terms forbid copying | Joe's Crab Shack, 7 oz Fries |
| Second | Jollibee Chickenjoy | jollibee chickenjoy | MenuStat does not cover the chain | none |
| Second | Pret A Manger sandwich | pret a manger sandwich | MenuStat does not cover the chain | Sandwich |
| Second | Crumbl cookie | crumbl cookie | MenuStat does not cover the chain | Chick-fil-A, Greek Yogurt Parfait with Chocolate Cookie Crumbles |
| Second | Chicken adobo | chicken adobo | no usable record in any source used | Moe's Southwest Grill, Adobo Chicken, Regular |
| Second | Pancit | pancit | no usable record in any source used | none |
| Second | Halo-halo | halo-halo | no usable record in any source used | Halo Top, Vanilla Bean Frozen Dessert |
| Second | Jerk chicken | jerk chicken | only as a pizza and a turnover | California Pizza Kitchen, Jamaican Jerk Chicken Pizza, 1 Slice |
| Second | Aloo gobi | aloo gobi | no usable record in any source used | none |
| Second | Tandoori chicken | tandoori chicken | no usable record in any source used | Chicken |
| Second | Pasta carbonara | spaghetti carbonara | in the catalog under other names, such as chicken carbonara and bucatini carbonara | Quiznos, Carbonara, 4" |
| Second | Mapo tofu | mapo tofu | no usable record in any source used | Tofu, firm |
| Second | Shrimp tempura | shrimp tempura | only as a sushi roll | P.F. Chang's, Shrimp Tempura Roll |
| Second | Chicken katsu | chicken katsu | no usable record in any source used | Ohso Tasty, Kickin' Katsu Curry Soup |
| Second | Chicken satay | chicken satay | no usable record in any source used | Ht Traders, Toasted Peanut Satay Sauce Noodle Bowl |
| Second | AriZona green tea | arizona green tea | only other flavours | Arizona, Green Tea Cucumber with Citrus |
| Second | Stouffer's lasagna | stouffer's lasagna | only the meatless one | Stouffer's, Meatless Lasagna |

### Found, but without the household unit (34)

7 of them are restaurant items whose weight the chain does not publish: they are logged by the serving, which is the item as sold.

| Item | Match | Unit wanted | Units offered |
| :--- | :--- | :--- | :--- |
| Cherry tomatoes | Agromonte, Semi-Dried Cherry Tomato (`fdc-2664051`) | cup or each | 2 tbsp |
| Farro | Farro, pearled, dry, raw (`fdc-2710828`) | cup | mass units only |
| Steel cut oats | Bob's Red Mill, Organic Gluten Free Steel Cut Oats (`fdc-2671896`) | cup | serving |
| Almond flour | Almond flour (`fdc-2261420`) | cup | mass units only |
| Cornstarch | Cornstarch (`fdc-169698`) | tbsp | cup |
| Honey Nut Cheerios | General Mills, Honey Nut Cheerios (`fdc-610432`) | cup | serving |
| Special K | Kellogg's, Special K Cereal (`fdc-2720936`) | cup | container |
| Rice Krispies | Kellogg's, Rice Krispies Cereal (`fdc-2735979`) | cup | container |
| Froot Loops | Froot Loops, Fruit Sweetened Multigrain Cereal (`fdc-2658215`) | cup | serving |
| Cinnamon Toast Crunch | Cinnamon Toast Crunch, Cinnamon Crispy, Sweetened Whole Wheat & Rice Cereal (`fdc-2654611`) | cup | pouch |
| Frosted Mini-Wheats | Kellogg's, Mini-Wheats Cereal Frosted (`fdc-2662564`) | cup | container |
| BLT sandwich | Friendly's, BLT (`rst-15970`) | each | serving |
| Spaghetti with meat sauce | Spaghetti with meat sauce, frozen meal (`fdc-172089`) | cup | serving |
| Fettuccine Alfredo | Olive Garden, Fettuccine Alfredo (`rst-19727`) | cup | serving |
| Chana masala | MTR, Chana Masala (`fdc-2671325`) | cup | serving |
| Risotto | Bertolli, Three Cheese Risotto White Rice in A Creamy Cheese Sauce Sides (`fdc-2600604`) | cup | package |
| Buffalo wings | Yard House, Buffalo Wings, Boneless (`rst-129255`) | each | serving |
| Avocado toast | Einstein Bros. Bagels, Avocado Toast (`rst-172477`) | slice | serving |
| Chick-fil-A nuggets | Chick-fil-A, Nuggets (`rst-12684`) | each | serving |
| Subway Italian B.M.T. | Subway, Italian B.M.T., 6 in (`rst-582`) | each | serving |
| Dunkin' glazed donut | Dunkin', Glazed Donut (`rst-3561`) | each | serving |
| In-N-Out Double-Double | In-N-Out, Double-Double Burger with Onion (`rst-148`) | each | serving |
| Five Guys cheeseburger | Five Guys, Cheeseburger (`rst-15871`) | each | serving |
| Olive Garden breadstick | Olive Garden, Breadstick with Garlic Topping (`rst-19705`) | each | serving |
| IHOP pancakes | IHOP, 1 Buttermilk Pancake (`rst-135858`) | each | serving |
| SkinnyPop popcorn | Skinnypop, Popcorn (`fdc-2628454`) | cup | package |
| Pop-Tarts strawberry | Kellogg's Pop-Tarts, Frosted Strawberry (`fdc-2649699`) | each | pouch |
| Rao's marinara | Rao's, Marinara Sauce (`fdc-2603273`) | cup | serving |
| Good Culture cottage cheese | Good Culture, Cottage Cheese (`fdc-2665020`) | cup | serving |
| McDonald's Sausage McMuffin with Egg | McDonald's, Sausage McMuffin with Egg (`fdc-172068`) | each or serving | item 5.8 oz |
| Califia Farms almond milk | Califia Farms, Unsweetened Almondmilk (`fdc-2450904`) | cup | 8 fl oz; fl oz |
| Bush's baked beans | Bush's Best, Baked Beans (`fdc-2601077`) | cup | serving |
| Ball Park beef franks | Ball Park, Beef Franks (`fdc-2772158`) | each | serving |
| Bisquick | Bisquick, Original Pancake & Baking Mix (`fdc-2776929`) | cup | serving |

### Nutrients the matched foods do not report

Label nutrients, by the number of the 813 matched foods that lack them: Added Sugars 696, Trans-Fats 368, Vitamin D 257, Potassium 202, Iron 190, Calcium 188, Fiber 36, Cholesterol 32, Sugars 25, Saturated 23, Sodium 1. Survey (FNDDS) foods report no trans fat or added sugars; restaurant tables report no vitamins or minerals besides sodium and, seldom, potassium.

All 94 nutrients, by the share of matched foods that report them:

| Share | Nutrients |
| :--- | :--- |
| 90% or more | Energy, Carbs, Fiber, Sugars, Fat, Saturated, Cholesterol, Protein, Sodium |
| 50% to 90% | Alcohol, Caffeine, Water, Monounsaturated, Polyunsaturated, Omega-3, ALA, DHA, EPA, Omega-6, AA, LA, Trans-Fats, B1 (Thiamin), B2 (Riboflavin), B3 (Niacin), B6 (Pyridoxine), B12 (Cobalamin), Choline, Folate, Vitamin A, Alpha-carotene, Beta-carotene, Beta-cryptoxanthin, Lutein+Zeaxanthin, Lycopene, Retinol, Vitamin C, Vitamin D, Vitamin E, Vitamin K, Calcium, Copper, Iron, Magnesium, Phosphorus, Potassium, Selenium, Zinc |
| 10% to 50% | Ash, Fructose, Galactose, Glucose, Lactose, Maltose, Sucrose, Added Sugars, Alanine, Arginine, Aspartic acid, Cystine, Glutamic acid, Glycine, Histidine, Isoleucine, Leucine, Lysine, Methionine, Phenylalanine, Proline, Serine, Threonine, Tryptophan, Tyrosine, Valine, B5 (Pantothenic Acid), Beta Tocopherol, Delta Tocopherol, Gamma Tocopherol, Manganese |
| under 10% | Insoluble Fiber, Soluble Fiber, Starch, Sugar Alcohol, Phytosterol, Hydroxyproline, Biotin, Chromium, Fluoride, Iodine, Molybdenum |
| none of them | Beta-Hydroxybutyrate, Oxalate, Phytate, Allulose |

## Every item

### Fruit (32 of 32)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Apple | yes | Apple, fresh (`fdc-2709215`) | 1 | 47 | 13/15 | each |
| Banana | yes | Banana, fresh (`fdc-173944`) | 1 | 81 | 14/15 | each |
| Orange | yes | Orange, fresh (`fdc-169097`) | 1 | 69 | 14/15 | each |
| Clementine | yes | Clementine, raw (`fdc-2709164`) | 1 | 47 | 13/15 | each |
| Grapes | yes | Grapes, fresh (`fdc-2709237`) | 1 | 47 | 13/15 | cup, each |
| Strawberries | yes | Strawberries, fresh (`fdc-167762`) | 1 | 81 | 14/15 | cup, each |
| Blueberries | yes | Blueberries, fresh (`fdc-171711`) | 1 | 79 | 14/15 | cup |
| Raspberries | yes | Raspberries, fresh (`fdc-167755`) | 1 | 61 | 14/15 | cup |
| Blackberries | yes | Blackberries, fresh (`fdc-173946`) | 1 | 61 | 14/15 | cup |
| Watermelon | yes | Watermelon, fresh (`fdc-167765`) | 1 | 81 | 14/15 | cup |
| Cantaloupe | yes | Cantaloupe, fresh (`fdc-2709226`) | 1 | 47 | 13/15 | cup, slice |
| Pineapple | yes | Pineapple, fresh (`fdc-169124`) | 1 | 80 | 14/15 | cup, slice |
| Mango | yes | Mango, fresh (`fdc-169910`) | 1 | 77 | 14/15 | cup, each |
| Peach | yes | Peach, fresh (`fdc-2709249`) | 1 | 47 | 13/15 | each |
| Nectarine | yes | Nectarine, fresh (`fdc-169914`) | 1 | 79 | 14/15 | each |
| Plum | yes | Plum, fresh (`fdc-169949`) | 1 | 81 | 14/15 | each |
| Pear | yes | Pear, fresh (`fdc-169118`) | 1 | 80 | 14/15 | each |
| Cherries | yes | Cherries, fresh (`fdc-2709231`) | 1 | 47 | 13/15 | cup, each |
| Kiwi | yes | Kiwi fruit, fresh (`fdc-2709239`) | 1 | 47 | 13/15 | each |
| Avocado | yes | Avocado, fresh (`fdc-171705`) | 1 | 80 | 14/15 | each, cup |
| Grapefruit | yes | Grapefruit, fresh (`fdc-2709165`) | 1 | 47 | 13/15 | each |
| Lemon | yes | Lemon, fresh (`fdc-2709168`) | 1 | 47 | 13/15 | each |
| Lime | yes | Lime, fresh (`fdc-168155`) | 1 | 54 | 14/15 | each |
| Papaya | yes | Papaya, fresh (`fdc-169926`) | 1 | 78 | 14/15 | cup, each |
| Pomegranate | yes | Pomegranate, fresh (`fdc-169134`) | 1 | 51 | 14/15 | cup, each |
| Dates | yes | Date (`fdc-2709203`) | 1 | 47 | 13/15 | each |
| Raisins | yes | Raisins (`fdc-2709212`) | 1 | 47 | 13/15 | cup, packet |
| Dried cranberries | yes | Cranberries, dried (`fdc-2709202`) | 1 | 47 | 13/15 | cup |
| Applesauce | yes | Applesauce, regular (`fdc-2709216`) | 1 | 47 | 13/15 | cup |
| Fruit cup, canned mixed fruit | yes | Fruit cocktail, canned (`fdc-2709289`) | 1 | 47 | 13/15 | cup |
| Coconut, shredded | yes | Bob's Red Mill, Unsweetened Shredded Coconut (`fdc-2671898`) | 1 | 14 | 12/15 | tbsp |
| Figs | yes | Figs, fresh (`fdc-173021`) | 1 | 70 | 14/15 | each |

### Vegetables (41 of 41)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Broccoli, cooked | yes | Broccoli, cooked (`fdc-2709647`) | 1 | 47 | 13/15 | cup |
| Broccoli, raw | yes | Broccoli, raw (`fdc-170379`) | 1 | 79 | 14/15 | cup |
| Carrots, raw | yes | Carrots, raw (`fdc-170393`) | 1 | 80 | 14/15 | each, cup |
| Baby carrots | yes | Carrots, baby, raw (`fdc-168568`) | 1 | 68 | 14/15 | each |
| Spinach, raw | yes | Spinach, raw (`fdc-168462`) | 1 | 79 | 14/15 | cup |
| Kale, raw | yes | Kale, raw (`fdc-168421`) | 1 | 78 | 14/15 | cup |
| Romaine lettuce | yes | Romaine lettuce, raw (`fdc-169247`) | 1 | 79 | 14/15 | cup |
| Iceberg lettuce | yes | Iceberg lettuce, raw (`fdc-169248`) | 1 | 79 | 14/15 | cup |
| Spring mix salad greens | yes | Mixed salad greens, raw (`fdc-2709792`) | 1 | 47 | 13/15 | cup |
| Tomato | yes | Tomatoes, raw (`fdc-170457`) | 1 | 81 | 14/15 | each, slice |
| Cherry tomatoes | yes | Agromonte, Semi-Dried Cherry Tomato (`fdc-2664051`) | 2 | 14 | 12/15 | **none** |
| Cucumber | yes | Cucumber, raw (`fdc-2709784`) | 1 | 47 | 13/15 | cup, each |
| Red bell pepper | yes | Red bell pepper, raw (`fdc-170108`) | 1 | 79 | 14/15 | each, cup |
| Jalapeno | yes | Jalapenos peppers (`fdc-2710096`) | 7 | 47 | 13/15 | each |
| Onion | yes | Onions, raw (`fdc-170000`) | 1 | 81 | 14/15 | each, cup |
| Green onions | yes | Green onions, raw (`fdc-2709794`) | 1 | 47 | 13/15 | each, cup |
| Garlic | yes | Garlic, raw (`fdc-169230`) | 1 | 69 | 14/15 | each, tsp |
| Mushrooms | yes | Mushrooms, raw (`fdc-2709793`) | 1 | 47 | 13/15 | cup |
| Zucchini | yes | Zucchini, raw (`fdc-169291`) | 1 | 76 | 14/15 | cup, each |
| Cauliflower | yes | Cauliflower, raw (`fdc-169986`) | 1 | 80 | 14/15 | cup |
| Green beans | yes | Green beans, raw (`fdc-169961`) | 1 | 77 | 14/15 | cup |
| Asparagus | yes | Asparagus, raw (`fdc-168389`) | 1 | 79 | 14/15 | each, cup |
| Brussels sprouts | yes | Brussels sprouts, raw (`fdc-170383`) | 1 | 69 | 14/15 | cup, each |
| Cabbage | yes | Cabbage, raw (`fdc-169975`) | 1 | 81 | 14/15 | cup |
| Celery | yes | Celery, raw (`fdc-2346405`) | 1 | 18 | 8/15 | each, cup |
| Corn on the cob | yes | Best Choice, Corn on the Cob (`fdc-2654659`) | 8 | 15 | 15/15 | each |
| Sweet corn, canned | yes | Corn, canned, cooked (`fdc-2709912`) | 1 | 47 | 13/15 | cup |
| Peas, frozen | yes | Green peas, frozen (`fdc-170016`) | 9 | 79 | 14/15 | cup |
| Edamame | yes | Edamame, cooked (`fdc-2707436`) | 1 | 47 | 13/15 | cup |
| Potato, baked | yes | Baked potato (`fdc-2709383`) | 1 | 47 | 13/15 | each |
| Mashed potatoes | yes | Mashed potatoes (`fdc-2709492`) | 1 | 47 | 13/15 | cup |
| Sweet potato, baked | yes | Sweet potato, baked, no fat added (`fdc-2709699`) | 1 | 47 | 13/15 | each, cup |
| Butternut squash | yes | Butternut squash, raw (`fdc-169295`) | 1 | 74 | 14/15 | cup |
| Beets | yes | Beets, raw (`fdc-169145`) | 1 | 70 | 14/15 | cup, each |
| Eggplant | yes | Eggplant, raw (`fdc-169228`) | 1 | 73 | 14/15 | cup |
| Bok choy | yes | Bok choy, boiled, with salt (`fdc-168517`) | 2 | 65 | 14/15 | cup |
| Artichoke hearts | yes | Mezzetta, Whole Artichoke Hearts (`fdc-2676878`) | 2 | 14 | 12/15 | each |
| Kimchi | yes | Kimchi (`fdc-2710077`) | 1 | 47 | 13/15 | cup |
| Sauerkraut | yes | Sauerkraut (`fdc-2709982`) | 1 | 47 | 13/15 | cup |
| Dill pickles | yes | Dill pickles (`fdc-2710078`) | 1 | 47 | 13/15 | each, slice |
| Stir-fried vegetables, frozen mix | yes | Asian stir fry vegetables, cooked (`fdc-2710035`) | 1 | 47 | 13/15 | cup |

### Beans, soy and plant protein (15 of 15)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Black beans, canned | yes | Black beans (`fdc-2707359`) | 1 | 47 | 13/15 | cup |
| Chickpeas | yes | Chickpeas (`fdc-2707414`) | 1 | 47 | 13/15 | cup |
| Kidney beans | yes | Kidney beans (`fdc-2707379`) | 1 | 47 | 13/15 | cup |
| Pinto beans | yes | Pinto beans (`fdc-2707371`) | 1 | 47 | 13/15 | cup |
| Refried beans | yes | Refried beans (`fdc-2707396`) | 1 | 47 | 13/15 | cup |
| Baked beans | yes | Baked beans (`fdc-2707390`) | 1 | 47 | 13/15 | cup |
| Lentils, cooked | yes | Lentils (`fdc-2707423`) | 1 | 47 | 13/15 | cup |
| Tofu | yes | Tofu, firm (`fdc-172475`) | 1 | 51 | 13/15 | cup, each |
| Tempeh | yes | Tempeh (`fdc-174272`) | 1 | 54 | 12/15 | cup |
| Seitan | yes | Sweet Earth, Traditional Seitan Slices (`fdc-2658596`) | 2 | 17 | 15/15 | serving |
| Hummus | yes | Hummus (`fdc-174289`) | 1 | 60 | 14/15 | tbsp, cup |
| Falafel | yes | Falafel (`fdc-2707408`) | 1 | 47 | 13/15 | each |
| Beyond Burger | yes | Beyond Meat, Beyond Burger Plant-Based Patties (`fdc-2367272`) | 1 | 20 | 14/15 | each |
| Impossible Burger | yes | Impossible, Burger Patties Made From Plants (`fdc-2664240`) | 1 | 22 | 15/15 | each |
| Veggie burger | yes | Veggie burger, on bun (`fdc-2707481`) | 1 | 47 | 13/15 | each |

### Grains, rice and pasta (20 of 20)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| White rice, cooked | yes | White rice, medium-grain, enriched, cooked (`fdc-168880`) | 1 | 52 | 12/15 | cup |
| Brown rice, cooked | yes | Brown rice, long-grain, cooked (`fdc-169704`) | 1 | 79 | 14/15 | cup |
| Jasmine rice | yes | Ben's Original, Jasmine Rice (`fdc-2633893`) | 3 | 15 | 15/15 | cup |
| Quinoa, cooked | yes | Quinoa, cooked (`fdc-168917`) | 1 | 71 | 13/15 | cup |
| Couscous | yes | Couscous, cooked (`fdc-169700`) | 1 | 68 | 13/15 | cup |
| Farro | yes | Farro, pearled, dry, raw (`fdc-2710828`) | 1 | 21 | 9/15 | **none** |
| Oatmeal, cooked | yes | Oatmeal, regular or quick, cooked with water (`fdc-173905`) | 3 | 80 | 14/15 | cup |
| Rolled oats, dry | yes | Bob's Red Mill, Organic Old Fashioned Rolled Oats (`fdc-2671798`) | 1 | 15 | 15/15 | cup |
| Steel cut oats | yes | Bob's Red Mill, Organic Gluten Free Steel Cut Oats (`fdc-2671896`) | 1 | 15 | 15/15 | **none** |
| Spaghetti, cooked | yes | Pasta or spaghetti, cooked, enriched (`fdc-169737`) | 1 | 81 | 14/15 | cup |
| Whole wheat pasta | yes | Whole grain pasta, cooked (`fdc-2708358`) | 1 | 47 | 13/15 | cup |
| Egg noodles | yes | Egg noodles, enriched, cooked (`fdc-169732`) | 1 | 79 | 14/15 | cup |
| Ramen noodles, instant | yes | Ramen noodles soup, water added (`fdc-2709152`) | 1 | 47 | 13/15 | cup, serving |
| Rice noodles | yes | Rice noodles, cooked (`fdc-168914`) | 1 | 68 | 13/15 | cup |
| Gluten-free pasta | yes | Pasta, gluten free (`fdc-2708359`) | 1 | 47 | 13/15 | cup |
| Grits | yes | Grits (`fdc-2708363`) | 1 | 47 | 13/15 | cup |
| Polenta | yes | Polenta Valpadana, Polenta (`fdc-1895740`) | 1 | 13 | 12/15 | cup |
| All-purpose flour | yes | Wheat flour, white, all-purpose (`fdc-169761`) | 9 | 68 | 13/15 | cup |
| Almond flour | yes | Almond flour (`fdc-2261420`) | 1 | 24 | 9/15 | **none** |
| Cornstarch | yes | Cornstarch (`fdc-169698`) | 1 | 71 | 13/15 | **none** |

### Bread and bakery (27 of 27)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| White bread | yes | White bread (`fdc-2707598`) | 1 | 47 | 13/15 | slice |
| Whole wheat bread | yes | Whole-wheat bread (`fdc-172688`) | 1 | 61 | 14/15 | slice |
| Sourdough bread | yes | Meijer, Multigrain Sourdough Bread (`fdc-2634338`) | 3 | 15 | 15/15 | slice |
| Rye bread | yes | Rye bread (`fdc-172684`) | 1 | 69 | 13/15 | slice |
| Multigrain bread | yes | Multigrain bread (`fdc-2707777`) | 1 | 47 | 13/15 | slice |
| Gluten-free bread | yes | Gluten-free bread (`fdc-2707797`) | 1 | 47 | 13/15 | slice |
| Baguette | yes | Izzio, French Take & Bake Demi Baguette (`fdc-2660387`) | 11 | 15 | 15/15 | slice |
| Bagel | yes | Bagel (`fdc-2707684`) | 1 | 47 | 13/15 | each |
| Everything bagel | yes | Thomas', Everything Bagels (`fdc-2191638`) | 6 | 17 | 15/15 | each |
| English muffin | yes | English muffin (`fdc-2707698`) | 1 | 47 | 13/15 | each |
| Croissant | yes | Croissant (`fdc-2707678`) | 1 | 47 | 13/15 | each |
| Flour tortilla | yes | Flour tortilla (`fdc-2707824`) | 1 | 47 | 13/15 | each |
| Corn tortilla | yes | Corn tortilla (`fdc-2707823`) | 1 | 47 | 13/15 | each |
| Pita bread | yes | Pita bread (`fdc-2707616`) | 1 | 47 | 13/15 | each |
| Naan | yes | Naan (`fdc-2707613`) | 1 | 47 | 13/15 | each |
| Hamburger bun | yes | Hamburger bun, white (`fdc-2707657`) | 1 | 47 | 13/15 | each |
| Hot dog bun | yes | Hot dog bun, white (`fdc-2707656`) | 1 | 47 | 13/15 | each |
| Dinner roll | yes | Dinner roll, plain (`fdc-172793`) | 1 | 69 | 14/15 | each |
| Pancakes | yes | Pancakes (`fdc-2708294`) | 1 | 47 | 13/15 | each |
| Waffle | yes | Waffle (`fdc-2708312`) | 1 | 47 | 13/15 | each |
| French toast | yes | French toast (`fdc-2708331`) | 1 | 47 | 13/15 | slice |
| Blueberry muffin | yes | Blueberry muffin (`fdc-172765`) | 1 | 80 | 14/15 | each |
| Banana bread | yes | Banana bread, homemade, made with margarine (`fdc-174906`) | 1 | 60 | 11/15 | slice |
| Cinnamon roll | yes | Rhodes, Cinnamon Rolls (`fdc-2656030`) | 11 | 15 | 15/15 | each |
| Glazed donut | yes | Krispy Kreme, Original Glazed Doughnuts (`fdc-2680035`) | 20 | 15 | 15/15 | each |
| Biscuit | yes | Biscuit (`fdc-2707801`) | 1 | 47 | 13/15 | each |
| Scone | yes | Scone (`fdc-2707808`) | 1 | 47 | 13/15 | each |

### Breakfast cereal (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Cheerios | yes | General Mills, Cheerios cereal (`fdc-173884`) | 4 | 51 | 14/15 | cup |
| Honey Nut Cheerios | yes | General Mills, Honey Nut Cheerios (`fdc-610432`) | 1 | 25 | 14/15 | **none** |
| Frosted Flakes | yes | Kellogg's Frosted Flakes, Cereal (`fdc-2671976`) | 4 | 23 | 14/15 | cup |
| Corn flakes | yes | Ralston Corn Flakes (`fdc-174648`) | 1 | 76 | 14/15 | cup |
| Raisin Bran | yes | Post Raisin Bran Cereal (`fdc-171650`) | 2 | 69 | 14/15 | cup |
| Special K | yes | Kellogg's, Special K Cereal (`fdc-2720936`) | 5 | 22 | 15/15 | **none** |
| Rice Krispies | yes | Kellogg's, Rice Krispies Cereal (`fdc-2735979`) | 6 | 20 | 15/15 | **none** |
| Froot Loops | yes | Froot Loops, Fruit Sweetened Multigrain Cereal (`fdc-2658215`) | 1 | 23 | 15/15 | **none** |
| Lucky Charms | yes | Lucky Charms, Cereal (`fdc-2777504`) | 1 | 25 | 15/15 | cup |
| Cinnamon Toast Crunch | yes | Cinnamon Toast Crunch, Cinnamon Crispy, Sweetened Whole Wheat & Rice Cereal (`fdc-2654611`) | 1 | 25 | 15/15 | **none** |
| Life cereal | yes | Life, Cinnamon Multigrain Cereal (`fdc-2450985`) | 1 | 22 | 15/15 | cup |
| Grape-Nuts | yes | Post, Grape-Nuts Cereal (`fdc-171647`) | 2 | 51 | 14/15 | cup |
| Frosted Mini-Wheats | yes | Kellogg's, Mini-Wheats Cereal Frosted (`fdc-2662564`) | 2 | 17 | 15/15 | **none** |
| Granola | yes | Granola, homemade (`fdc-171646`) | 1 | 70 | 14/15 | cup |
| Muesli | yes | Bob's Red Mill, Old Country Style Muesli (`fdc-2673423`) | 1 | 14 | 12/15 | cup |
| Instant oatmeal, maple brown sugar | yes | Quaker, Maple & Brown Sugar Instant Oatmeal (`fdc-2600524`) | 1 | 18 | 15/15 | packet |

### Dairy and eggs (32 of 32)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Whole milk | yes | Milk, whole (`fdc-2705385`) | 1 | 47 | 13/15 | cup, fl oz |
| 2% milk | yes | Milk, reduced fat (2%) (`fdc-2705386`) | 1 | 47 | 13/15 | cup, fl oz |
| Skim milk | yes | Milk, fat free (skim) (`fdc-2705388`) | 1 | 47 | 13/15 | cup, fl oz |
| Chocolate milk | yes | Chocolate milk (`fdc-2705466`) | 2 | 47 | 13/15 | cup, fl oz |
| Almond milk, unsweetened | yes | Almond milk, unsweetened (`fdc-2705409`) | 1 | 47 | 13/15 | cup, fl oz |
| Oat milk | yes | Oat milk (`fdc-2705412`) | 1 | 47 | 13/15 | cup, fl oz |
| Soy milk | yes | Soy milk, sweetened (`fdc-2705404`) | 1 | 47 | 13/15 | cup, fl oz |
| Half and half | yes | Half and half (`fdc-2705594`) | 1 | 47 | 13/15 | fl oz |
| Heavy cream | yes | Cream, heavy (`fdc-2705597`) | 1 | 47 | 13/15 | cup |
| Sour cream | yes | Sour cream (`fdc-171257`) | 1 | 79 | 14/15 | tbsp |
| Butter, salted | yes | Butter (`fdc-2710154`) | 1 | 47 | 13/15 | tbsp |
| Greek yogurt, plain nonfat | yes | Greek yogurt, plain, fat free (`fdc-170894`) | 4 | 60 | 14/15 | serving |
| Strawberry yogurt | yes | Chobani, Zero Sugar Strawberry Yogurt (`fdc-2604359`) | 3 | 15 | 15/15 | serving |
| Kefir | yes | Kefir (`fdc-2705394`) | 1 | 47 | 13/15 | cup |
| Cottage cheese | yes | Cottage cheese (`fdc-2705747`) | 1 | 47 | 13/15 | cup |
| Cream cheese | yes | Cream cheese (`fdc-173418`) | 1 | 79 | 14/15 | tbsp |
| Cheddar cheese | yes | Cheddar cheese (`fdc-173414`) | 1 | 77 | 13/15 | slice, cup, cube |
| Mozzarella cheese | yes | Mozzarella cheese (`fdc-2705722`) | 1 | 47 | 13/15 | slice, cup |
| String cheese | yes | Galbani, Reduced Fat Mozzarella String Cheese (`fdc-2668407`) | 2 | 16 | 15/15 | each |
| American cheese | yes | American cheese (`fdc-2705764`) | 1 | 47 | 13/15 | slice |
| Swiss cheese | yes | Swiss cheese (`fdc-171251`) | 1 | 78 | 14/15 | slice |
| Parmesan, grated | yes | Parmesan cheese, grated (`fdc-171247`) | 1 | 78 | 14/15 | tbsp |
| Feta cheese | yes | Feta cheese (`fdc-173420`) | 1 | 68 | 13/15 | cup |
| Goat cheese | yes | Goat cheese (`fdc-2705716`) | 1 | 47 | 13/15 | cup |
| Brie | yes | Brie cheese (`fdc-172177`) | 1 | 68 | 13/15 | serving, cup |
| Ricotta cheese | yes | Ricotta cheese (`fdc-2705750`) | 1 | 47 | 13/15 | cup |
| Egg, whole | yes | Egg, whole, raw (`fdc-171287`) | 1 | 79 | 14/15 | each |
| Egg whites | yes | Egg white, raw, large (`fdc-747997`) | 1 | 27 | 4/15 | each |
| Scrambled eggs | yes | Omelet or scrambled egg, no fat added (`fdc-2707205`) | 1 | 47 | 13/15 | each, cup |
| Fried egg | yes | Fried egg, cooked in oil (`fdc-2707158`) | 1 | 47 | 13/15 | each |
| Hard-boiled egg | yes | Egg, whole, hard-boiled (`fdc-173424`) | 4 | 69 | 13/15 | each |
| Cheese omelet | yes | Omelet or scrambled egg, with cheese (`fdc-2707212`) | 1 | 47 | 13/15 | each |

### Meat and poultry (26 of 26)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Chicken breast, cooked | yes | Chicken breast, no skin (`fdc-2705954`) | 1 | 47 | 13/15 | each, cup |
| Chicken thigh | yes | Chicken thigh, no skin (`fdc-2706028`) | 1 | 47 | 13/15 | each |
| Rotisserie chicken | yes | Chicken, rotisserie (`fdc-2705935`) | 1 | 47 | 13/15 | each, cup, slice |
| Fried chicken | yes | Chicken, fried, coated, coating eaten (`fdc-2705949`) | 1 | 47 | 13/15 | each |
| Chicken wings | yes | Chicken wing (`fdc-2706056`) | 1 | 47 | 13/15 | each |
| Chicken drumstick | yes | Chicken drumstick, no skin (`fdc-2706001`) | 1 | 47 | 13/15 | each |
| Ground turkey | yes | Turkey, ground (`fdc-2706133`) | 1 | 47 | 13/15 | cup, each, serving |
| Turkey breast, roasted | yes | Turkey breast, sliced, prepackaged (`fdc-172941`) | 3 | 57 | 14/15 | slice |
| Ground beef, 80/20 | yes | Heinen's, 80% Lean/20% Fat Ground Beef Burgers (`fdc-2654639`) | 1 | 15 | 15/15 | each |
| Ground beef, 90% lean | yes | Beef, ground, 90% lean, crumbles, pan-browned (`fdc-171794`) | 5 | 69 | 14/15 | serving, each |
| Hamburger patty | yes | Ground beef patty (`fdc-2705855`) | 2 | 47 | 13/15 | each |
| Ribeye steak | yes | Ribeye steak, lean only (`fdc-2705830`) | 1 | 47 | 13/15 | each |
| Sirloin steak | yes | Sirloin steak, lean only (`fdc-2705834`) | 1 | 47 | 13/15 | each |
| Filet mignon | yes | Bonefish Grill, Filet Mignon, 6 oz (`rst-65921`) | 1 | 10 | 10/15 | serving |
| Pork chop | yes | Pork, chop (`fdc-2705866`) | 1 | 47 | 13/15 | each |
| Pork tenderloin | yes | Pork, tenderloin (`fdc-2705877`) | 1 | 47 | 13/15 | slice |
| Pulled pork | yes | Qdoba, Pulled Pork (`rst-32398`) | 1 | 11 | 11/15 | serving |
| Baby back ribs | yes | Pork, ribs (`fdc-2705894`) | 1 | 47 | 13/15 | each |
| Meatballs | yes | Meatballs, with sauce (`fdc-2706467`) | 1 | 47 | 13/15 | each |
| Beef for stew | yes | Beef, stew meat (`fdc-2705849`) | 1 | 47 | 13/15 | cup |
| Lamb chop | yes | Lamb, chop (`fdc-2705906`) | 1 | 47 | 13/15 | each |
| Duck, roasted | yes | Duck, cooked, no skin (`fdc-2706138`) | 1 | 47 | 13/15 | cup, each |
| Bacon | yes | Bacon, cooked (`fdc-2705885`) | 1 | 47 | 13/15 | slice |
| Turkey bacon | yes | Turkey bacon, cooked (`fdc-2706135`) | 1 | 47 | 13/15 | slice |
| Ham, sliced | yes | Ham, slice (`fdc-169177`) | 4 | 78 | 13/15 | slice |
| Venison | yes | Venison (`fdc-2705913`) | 1 | 47 | 13/15 | cup |

### Deli meats and sausages (12 of 12)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Turkey deli slices | yes | Tirat Zvi, Deli Style Oven Roasted Turkey Breast (`fdc-2624551`) | 3 | 9 | 9/15 | slice |
| Roast beef, deli | yes | Roast beef, deli style, prepackaged, sliced (`fdc-174570`) | 2 | 61 | 14/15 | slice |
| Salami | yes | Salami (`fdc-2706195`) | 1 | 47 | 13/15 | slice |
| Pepperoni | yes | Pepperoni (`fdc-2706185`) | 1 | 47 | 13/15 | slice |
| Bologna | yes | Bologna (`fdc-2706176`) | 1 | 47 | 13/15 | slice |
| Hot dog, beef | yes | Hot dog, beef (`fdc-2706167`) | 1 | 47 | 13/15 | each |
| Italian sausage | yes | Italian sausage (`fdc-2706189`) | 1 | 47 | 13/15 | each |
| Breakfast sausage links | yes | Turkey sausage, breakfast links, mild, raw (`fdc-746783`) | 2 | 59 | 11/15 | each |
| Bratwurst | yes | Bratwurst (`fdc-2706174`) | 1 | 47 | 13/15 | each |
| Chicken sausage | yes | Turkey or chicken sausage (`fdc-2706200`) | 1 | 47 | 13/15 | each |
| Chorizo | yes | Chorizo (`fdc-2706179`) | 1 | 47 | 13/15 | each, serving |
| Beef jerky | yes | Beef jerky (`fdc-2705860`) | 1 | 47 | 13/15 | each |

### Fish and seafood (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Salmon, cooked | yes | Salmon, baked (`fdc-2706286`) | 2 | 47 | 13/15 | each, serving, cup |
| Smoked salmon | yes | Salmon, smoked (`fdc-2706292`) | 1 | 47 | 13/15 | cup |
| Tuna, canned in water | yes | Tuna, canned (`fdc-2706311`) | 1 | 47 | 13/15 | can, cup |
| Tuna steak | yes | Harris Teeter, Yellowfin Wild Caught Tuna Steaks (`fdc-2448016`) | 2 | 13 | 12/15 | serving |
| Shrimp, cooked | yes | Shrimp (`fdc-2706360`) | 1 | 47 | 13/15 | each, cup |
| Cod | yes | Cod (`fdc-2706240`) | 1 | 47 | 13/15 | each, serving |
| Tilapia | yes | Tilapia (`fdc-2706318`) | 1 | 47 | 13/15 | each |
| Halibut | yes | Halibut (`fdc-2706260`) | 1 | 47 | 13/15 | each, serving |
| Trout | yes | Trout (`fdc-2706302`) | 1 | 47 | 13/15 | each, serving |
| Sardines, canned | yes | Sardines, canned (`fdc-2706293`) | 1 | 47 | 13/15 | each, can |
| Crab | yes | Crab (`fdc-2706344`) | 1 | 47 | 13/15 | cup, each |
| Lobster | yes | Lobster (`fdc-2706349`) | 1 | 47 | 13/15 | cup, each |
| Scallops | yes | Scallops, baked (`fdc-2706356`) | 1 | 47 | 13/15 | each, cup |
| Oysters | yes | Oysters, baked (`fdc-2706352`) | 1 | 47 | 13/15 | each |
| Fish sticks | yes | Fish stick (`fdc-2706231`) | 1 | 47 | 13/15 | each |
| Calamari, fried | yes | Calamari, fried (`fdc-2706334`) | 1 | 47 | 13/15 | cup, each |

### Nuts, seeds and nut butters (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Almonds | yes | Almonds (`fdc-170567`) | 1 | 79 | 14/15 | cup, each |
| Walnuts | yes | Walnuts, English (`fdc-170187`) | 2 | 77 | 13/15 | cup |
| Cashews | yes | Cashews (`fdc-2707493`) | 1 | 47 | 13/15 | cup, each |
| Pistachios | yes | Pistachios, raw (`fdc-170184`) | 1 | 77 | 14/15 | cup, each |
| Pecans | yes | Pecans (`fdc-170182`) | 1 | 78 | 13/15 | cup |
| Peanuts | yes | Peanuts (`fdc-2707512`) | 1 | 47 | 13/15 | cup |
| Mixed nuts | yes | Mixed nuts (`fdc-2707504`) | 1 | 47 | 13/15 | cup |
| Macadamia nuts | yes | Macadamia nuts (`fdc-2707503`) | 1 | 47 | 13/15 | cup, each |
| Brazil nuts | yes | Brazil nuts (`fdc-2707492`) | 1 | 47 | 13/15 | each, cup |
| Sunflower seeds | yes | Sunflower seeds (`fdc-2707585`) | 1 | 47 | 13/15 | cup |
| Pumpkin seeds | yes | Pumpkin seeds (`fdc-2707579`) | 1 | 47 | 13/15 | cup |
| Chia seeds | yes | Badia, Ground Chia Seeds (`fdc-2563563`) | 6 | 20 | 10/15 | tbsp |
| Flaxseed, ground | yes | Flaxseed (`fdc-169414`) | 1 | 78 | 13/15 | tbsp |
| Peanut butter | yes | Peanut butter (`fdc-2707537`) | 1 | 47 | 13/15 | tbsp |
| Almond butter | yes | Almond butter (`fdc-2707533`) | 1 | 47 | 13/15 | tbsp |
| Tahini | yes | Tahini (`fdc-2707587`) | 1 | 47 | 13/15 | tbsp |

### Oils, dressings and spreads (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Olive oil | yes | Olive oil (`fdc-2710186`) | 1 | 47 | 13/15 | tbsp |
| Canola oil | yes | Canola oil (`fdc-172336`) | 1 | 54 | 14/15 | tbsp, tsp |
| Coconut oil | yes | Coconut oil (`fdc-171412`) | 1 | 73 | 14/15 | tbsp, tsp |
| Avocado oil | yes | Avocado oil (`fdc-173573`) | 1 | 32 | 10/15 | tbsp, tsp |
| Cooking spray | yes | Pam cooking spray, original (`fdc-171430`) | 1 | 49 | 14/15 | serving, each |
| Mayonnaise | yes | Mayonnaise, regular (`fdc-2710204`) | 1 | 47 | 13/15 | tbsp |
| Ranch dressing | yes | Ranch dressing (`fdc-2710212`) | 1 | 47 | 13/15 | tbsp |
| Italian dressing | yes | Creamy Italian dressing (`fdc-2710209`) | 1 | 47 | 13/15 | tbsp |
| Caesar dressing | yes | Caesar dressing (`fdc-2710199`) | 1 | 47 | 13/15 | tbsp |
| Balsamic vinaigrette | yes | Market Pantry, Light Balsamic Vinaigrette (`fdc-2661870`) | 12 | 14 | 12/15 | tbsp |
| Margarine | yes | Margarine (`fdc-2710158`) | 1 | 47 | 13/15 | tbsp |
| Honey | yes | Honey (`fdc-169640`) | 1 | 74 | 13/15 | tbsp |
| Jam, strawberry | yes | Smucker's, Strawberry Jam (`fdc-2770097`) | 2 | 15 | 15/15 | tbsp |
| Maple syrup | yes | Maple syrup (`fdc-169661`) | 1 | 56 | 13/15 | tbsp |
| Chocolate hazelnut spread (Nutella) | yes | Chocolate hazelnut spread (`fdc-2710289`) | 1 | 47 | 13/15 | tbsp |
| Guacamole | yes | Guacamole (`fdc-2709307`) | 1 | 47 | 13/15 | tbsp |

### Sauces, condiments and baking (23 of 23)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Ketchup | yes | Ketchup (`fdc-2709733`) | 1 | 47 | 13/15 | tbsp |
| Mustard, yellow | yes | Mustard (`fdc-2710085`) | 1 | 47 | 13/15 | tbsp |
| Barbecue sauce | yes | Barbecue sauce (`fdc-174523`) | 1 | 61 | 14/15 | tbsp |
| Soy sauce | yes | Soy sauce (`fdc-2707442`) | 1 | 47 | 13/15 | tbsp |
| Hot sauce | yes | Hot pepper sauce (`fdc-2710093`) | 4 | 47 | 13/15 | tbsp |
| Sriracha | yes | Sauce, hot chile, sriracha (`fdc-171186`) | 1 | 42 | 10/15 | tsp |
| Salsa | yes | Salsa (`fdc-2709736`) | 1 | 47 | 13/15 | tbsp, cup |
| Marinara sauce | yes | Marinara or spaghetti sauce (`fdc-171192`) | 9 | 58 | 14/15 | cup |
| Pesto | yes | Pesto sauce (`fdc-2710175`) | 1 | 47 | 13/15 | tbsp |
| Alfredo sauce | yes | Alfredo sauce (`fdc-2705809`) | 1 | 47 | 13/15 | cup |
| Teriyaki sauce | yes | Teriyaki sauce (`fdc-2707445`) | 1 | 47 | 13/15 | tbsp |
| Fish sauce | yes | Fish sauce (`fdc-2706457`) | 1 | 47 | 13/15 | tbsp |
| Gravy, turkey | yes | Turkey gravy, canned (`fdc-171568`) | 1 | 50 | 13/15 | cup, tbsp |
| Sugar, white | yes | Sugar, granulated (`fdc-169655`) | 2 | 57 | 13/15 | tsp |
| Brown sugar | yes | Sugar, brown (`fdc-168833`) | 1 | 56 | 13/15 | tsp, cup |
| Stevia | yes | 365 Whole Foods Market, Stevia (`fdc-2677712`) | 1 | 7 | 7/15 | packet |
| Salt | yes | Salt, table (`fdc-173468`) | 1 | 71 | 14/15 | tsp |
| Black pepper | yes | Black pepper (`fdc-170931`) | 1 | 81 | 14/15 | tsp |
| Cinnamon, ground | yes | Cinnamon, ground (`fdc-171320`) | 1 | 80 | 14/15 | tsp |
| Vanilla extract | yes | Vanilla extract (`fdc-173471`) | 1 | 50 | 14/15 | tsp |
| Apple cider vinegar | yes | White House, Apple Cider Vinegar (`fdc-2654090`) | 1 | 15 | 15/15 | tbsp |
| Lemon juice | yes | Lemon juice from concentrate (`fdc-167748`) | 6 | 60 | 14/15 | tbsp |
| Cocoa powder | yes | Cocoa powder, unsweetened (`fdc-169593`) | 1 | 68 | 13/15 | tbsp |

### Snacks (18 of 18)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Potato chips | yes | Potato chips (`fdc-2709421`) | 1 | 47 | 13/15 | each, cup |
| Tortilla chips | yes | Tortilla chips, plain (`fdc-2708202`) | 1 | 47 | 13/15 | each, cup |
| Pretzels | yes | Pretzels (`fdc-2708247`) | 1 | 47 | 13/15 | each, cup |
| Popcorn, buttered | yes | Popcorn (`fdc-2708216`) | 1 | 47 | 13/15 | cup |
| Saltine crackers | yes | Saltines crackers (`fdc-172746`) | 2 | 79 | 14/15 | each |
| Graham crackers | yes | Graham crackers (`fdc-2708133`) | 1 | 47 | 13/15 | each |
| Rice cakes | yes | Rice cake (`fdc-2708162`) | 1 | 47 | 13/15 | each |
| Trail mix | yes | Trail mix (`fdc-2707574`) | 1 | 47 | 13/15 | cup |
| Granola bar | yes | Granola bars, hard, plain (`fdc-167542`) | 1 | 68 | 13/15 | bar |
| Protein bar | yes | South Beach protein bar (`fdc-173158`) | 1 | 56 | 14/15 | bar |
| Fig bar | yes | Fig bars cookies (`fdc-172721`) | 1 | 68 | 13/15 | each |
| Fruit snacks | yes | Fruit snacks, with high vitamin C (`fdc-170279`) | 1 | 52 | 14/15 | serving |
| Cheese puffs | yes | Clover Valley, Cheese Puffs Baked Cheese Snacks (`fdc-2641973`) | 3 | 17 | 15/15 | each |
| Pita chips | yes | Pita chips (`fdc-2708215`) | 1 | 47 | 13/15 | each, cup |
| Veggie straws | yes | Sensible Portions, Garden Veggie Straws, Sea Salt (`fdc-2652149`) | 1 | 17 | 15/15 | each |
| Seaweed snacks | yes | Raley's, Roasted Teriyaki Seaweed Snacks (`fdc-2622131`) | 1 | 15 | 15/15 | packet, serving |
| Pork rinds | yes | Pork rinds (`fdc-2705902`) | 1 | 47 | 13/15 | cup, serving |
| Beef stick | yes | Beef sticks, smoked (`fdc-168850`) | 1 | 52 | 10/15 | each |

### Sweets and desserts (23 of 23)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Dark chocolate | yes | Dark chocolate (`fdc-170274`) | 1 | 60 | 14/15 | each, bar |
| Milk chocolate bar | yes | Symphony Milk Chocolate Bar (`fdc-167984`) | 1 | 18 | 12/15 | bar |
| Chocolate chip cookie | yes | Chocolate chip cookie (`fdc-2707909`) | 1 | 47 | 13/15 | each |
| Oatmeal raisin cookie | yes | Burger King, 2 Oatmeal Raisin Cookies (`rst-11654`) | 5 | 10 | 10/15 | each |
| Brownie | yes | Brownies (`fdc-172713`) | 1 | 68 | 13/15 | each |
| Vanilla ice cream | yes | Vanilla ice cream (`fdc-167575`) | 1 | 69 | 13/15 | cup |
| Chocolate ice cream | yes | Chocolate ice cream (`fdc-168809`) | 1 | 51 | 13/15 | cup |
| Frozen yogurt | yes | Frozen yogurt (`fdc-2705451`) | 1 | 47 | 13/15 | cup |
| Sorbet | yes | Sorbet (`fdc-2709314`) | 1 | 47 | 13/15 | cup |
| Popsicle | yes | Popsicle (`fdc-2710320`) | 1 | 47 | 13/15 | each |
| Apple pie | yes | Apple pie (`fdc-2707995`) | 1 | 47 | 13/15 | slice |
| Pumpkin pie | yes | Pumpkin pie (`fdc-2708011`) | 1 | 47 | 13/15 | slice |
| Cheesecake | yes | Cheesecake (`fdc-172711`) | 1 | 68 | 13/15 | slice |
| Chocolate cake | yes | Chocolate cake, prepared from recipe without frosting (`fdc-172697`) | 2 | 56 | 11/15 | slice |
| Cupcake | yes | Cake or cupcake (`fdc-2707853`) | 1 | 47 | 13/15 | each |
| Chocolate pudding | yes | Chocolate pudding, type not stated (`fdc-2705679`) | 2 | 47 | 13/15 | cup |
| Jell-O | yes | Gelatin dessert (`fdc-2710310`) | 1 | 47 | 13/15 | cup |
| Gummy bears | yes | Golden Corral, Gummy Bears (`rst-16635`) | 1 | 10 | 10/15 | serving |
| Jelly beans | yes | Jelly Belly, Jelly Beans, Caramel Corn, Green Apple (`fdc-2669243`) | 1 | 7 | 7/15 | each |
| Marshmallows | yes | Marshmallows (`fdc-167995`) | 1 | 68 | 13/15 | each |
| Hard candy | yes | Hard candy (`fdc-2710360`) | 1 | 47 | 13/15 | each |
| Tiramisu | yes | Tiramisu (`fdc-2705702`) | 1 | 47 | 13/15 | cup, slice |
| Baklava | yes | Baklava (`fdc-2708044`) | 1 | 47 | 13/15 | each |

### Soups and stews (15 of 15)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Chicken noodle soup | yes | Chicken noodle soup (`fdc-2709149`) | 1 | 47 | 13/15 | cup |
| Tomato soup | yes | Tomato soup (`fdc-2709757`) | 1 | 47 | 13/15 | cup |
| Vegetable soup | yes | Vegetable soup (`fdc-2710113`) | 1 | 47 | 13/15 | cup |
| Minestrone | yes | Minestrone (`fdc-2710114`) | 1 | 47 | 13/15 | cup |
| Clam chowder | yes | Manhattan clam chowder (`fdc-2707138`) | 1 | 47 | 13/15 | cup |
| Cream of mushroom soup | yes | Cream of mushroom soup (`fdc-2710107`) | 1 | 47 | 13/15 | cup |
| Lentil soup | yes | Lentil soup (`fdc-2707462`) | 1 | 47 | 13/15 | cup |
| Black bean soup | yes | Black bean soup, canned, made with water (`fdc-172903`) | 1 | 53 | 14/15 | cup |
| Miso soup | yes | Shoprite, Miso Soup (`fdc-2620760`) | 1 | 15 | 15/15 | cup |
| French onion soup | yes | French onion soup (`fdc-2710108`) | 1 | 47 | 13/15 | cup |
| Broccoli cheddar soup | yes | Broccoli cheese soup (`fdc-2709659`) | 1 | 47 | 13/15 | cup |
| Chili with beans | yes | Chili with beans, microwavable bowls (`fdc-172110`) | 1 | 61 | 14/15 | cup |
| Chicken broth | yes | Chicken broth (`fdc-174536`) | 1 | 53 | 13/15 | cup |
| Bone broth | yes | College Inn, Chicken Bone Broth (`fdc-2658718`) | 2 | 15 | 15/15 | cup |
| Pho | yes | Pho soup, with meat (`fdc-2707124`) | 2 | 47 | 13/15 | cup |

### Dishes (86 of 87)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Cheese pizza | yes | Pizza, cheese, with fruit, medium crust (`fdc-2708633`) | 2 | 47 | 13/15 | slice |
| Pepperoni pizza | yes | Pizza with pepperoni, from frozen, medium crust (`fdc-2708636`) | 20 | 47 | 13/15 | slice |
| Hamburger | yes | Hamburger (`fdc-2706920`) | 1 | 47 | 13/15 | each |
| Cheeseburger | yes | Cheeseburger (`fdc-2706888`) | 1 | 47 | 13/15 | each |
| Hot dog on a bun | yes | Hot dog sandwich, on white bun (`fdc-2707056`) | 7 | 47 | 13/15 | each |
| Grilled cheese sandwich | yes | Grilled cheese sandwich (`fdc-2705801`) | 1 | 47 | 13/15 | each |
| Peanut butter and jelly sandwich | yes | Peanut butter and jelly sandwich (`fdc-2707554`) | 1 | 47 | 13/15 | each |
| Turkey sandwich | yes | Turkey sandwich on white (`fdc-2706981`) | 4 | 47 | 13/15 | each |
| Tuna salad | yes | Tuna salad (`fdc-175160`) | 1 | 54 | 11/15 | cup |
| Chicken salad | yes | Chicken or turkey salad with egg (`fdc-2706801`) | 7 | 47 | 13/15 | cup |
| Egg salad | yes | Egg salad, made with mayonnaise (`fdc-2707182`) | 1 | 47 | 13/15 | cup |
| BLT sandwich | yes | Friendly's, BLT (`rst-15970`) | 1 | 9 | 9/15 | **none** |
| Mac and cheese | yes | Macaroni and cheese, frozen meal (`fdc-173342`) | 2 | 61 | 14/15 | cup |
| Spaghetti with meat sauce | yes | Spaghetti with meat sauce, frozen meal (`fdc-172089`) | 2 | 70 | 13/15 | **none** |
| Lasagna with meat | yes | Lasagna with meat (`fdc-2708750`) | 1 | 47 | 13/15 | each, cup |
| Fettuccine Alfredo | yes | Olive Garden, Fettuccine Alfredo (`rst-19727`) | 1 | 10 | 10/15 | **none** |
| Chicken Caesar salad | yes | Wawa, Chicken Caesar Salad (`rst-161042`) | 1 | 10 | 10/15 | serving |
| Garden salad | yes | Garden salad, no dressing (`fdc-2709823`) | 1 | 47 | 13/15 | cup |
| Coleslaw | yes | Coleslaw (`fdc-2709815`) | 1 | 47 | 13/15 | cup |
| Potato salad | yes | Potato salad, homemade (`fdc-169269`) | 1 | 53 | 12/15 | cup |
| Meatloaf | yes | Meatloaf, beef (`fdc-2706499`) | 1 | 47 | 13/15 | slice |
| Beef stroganoff | yes | Beef stroganoff (`fdc-2706382`) | 1 | 47 | 13/15 | cup |
| Chicken pot pie | yes | Pot pie, chicken (`fdc-2706703`) | 1 | 47 | 13/15 | each, cup |
| Shepherd's pie | yes | Shepherd's pie (`fdc-2706594`) | 1 | 47 | 13/15 | cup |
| Beef tacos | yes | Taco with beef, cheese and lettuce, soft, fast food (`fdc-170763`) | 13 | 57 | 14/15 | each |
| Chicken burrito | yes | Burrito, chicken, cheese (`fdc-2708543`) | 1 | 47 | 13/15 | each |
| Bean and cheese burrito | yes | Burrito, bean and cheese, frozen (`fdc-173336`) | 1 | 61 | 14/15 | each |
| Cheese quesadilla | yes | Cheese quesadilla (`fdc-2708591`) | 1 | 47 | 13/15 | each |
| Chicken quesadilla | yes | Quesadilla, chicken (`fdc-2708593`) | 1 | 47 | 13/15 | each |
| Nachos with cheese | yes | Nachos (`fdc-2708576`) | 1 | 47 | 13/15 | cup, serving, each |
| Enchiladas | yes | Enchilada (`fdc-2708565`) | 1 | 47 | 13/15 | each |
| Tamale | yes | Tamale (`fdc-2708570`) | 1 | 47 | 13/15 | each |
| Chicken fajitas | yes | Chicken fajita (`fdc-2708604`) | 1 | 47 | 13/15 | each, cup |
| Fried rice | yes | Rice, fried (`fdc-2708952`) | 1 | 47 | 13/15 | cup |
| Orange chicken | yes | Orange chicken (`fdc-2706443`) | 1 | 47 | 13/15 | cup |
| General Tso's chicken | yes | General Tso chicken (`fdc-2706794`) | 1 | 47 | 13/15 | cup |
| Kung pao chicken | yes | Kung pao chicken (`fdc-2706796`) | 1 | 47 | 13/15 | cup |
| Beef and broccoli | yes | Beef and broccoli (`fdc-2706738`) | 1 | 47 | 13/15 | cup |
| Sweet and sour pork | yes | Sweet and sour pork (`fdc-2706401`) | 1 | 47 | 13/15 | cup |
| Lo mein | yes | Lo mein (`fdc-2708798`) | 1 | 47 | 13/15 | cup |
| Egg roll | yes | Egg rolls, chicken, heated (`fdc-172104`) | 1 | 78 | 13/15 | each |
| Spring roll | yes | Panda Express, Veggie Spring Rolls (`rst-4515`) | 3 | 10 | 10/15 | each |
| Dumplings / potstickers | yes | Dumpling, no meat (`fdc-2708344`) | 1 | 47 | 13/15 | each |
| Dim sum, shumai | yes | Nissui, Shrimp Shumai Dumplings (`fdc-2275790`) | 1 | 15 | 15/15 | each |
| Pad Thai | yes | Pad Thai (`fdc-2708804`) | 1 | 47 | 13/15 | cup |
| Thai green curry | yes | Noodles & Company, Thai Green Curry, Regular (`rst-175113`) | 1 | 10 | 10/15 | serving |
| Chicken tikka masala | yes | Raley's, Chicken Tikka Masala with Basmati Rice (`fdc-2679395`) | 1 | 14 | 12/15 | cup |
| Butter chicken | yes | Ahold, Butter Chicken (`fdc-2020306`) | 1 | 13 | 12/15 | serving |
| Chana masala | yes | MTR, Chana Masala (`fdc-2671325`) | 1 | 15 | 15/15 | **none** |
| Dal | yes | Dal (`fdc-2707427`) | 1 | 47 | 13/15 | cup |
| Samosa | yes | Samosa (`fdc-2708730`) | 1 | 47 | 13/15 | each |
| Vegetable biryani | yes | Biryani with vegetables (`fdc-2708985`) | 1 | 47 | 13/15 | cup |
| California roll | yes | Banzai, California Roll (`fdc-2468303`) | 8 | 15 | 15/15 | each |
| Salmon nigiri | yes | Sushi, topped with salmon (`fdc-2708969`) | 2 | 47 | 13/15 | each |
| Sashimi | yes | Yard House, Ahi Sashimi (`rst-58204`) | 1 | 10 | 10/15 | serving |
| Teriyaki chicken | yes | Red Robin, Teriyaki Chicken (`rst-51901`) | 1 | 10 | 10/15 | serving |
| Ramen bowl, restaurant | yes | Ramen bowl (`fdc-2709153`) | 1 | 47 | 13/15 | cup |
| Bibimbap | yes | Bibimbap, Korean (`fdc-2708950`) | 1 | 47 | 13/15 | cup |
| Korean BBQ beef, bulgogi | **no** | - | - | - | - | - |
| Banh mi | yes | Raley's, Chicken Banh Mi Sandwich (`fdc-2463885`) | 2 | 15 | 15/15 | each |
| Gyro | yes | Gyro sandwich (`fdc-2706962`) | 2 | 47 | 13/15 | each |
| Shawarma | yes | Private Selection, Shawarma Chicken Breast (`fdc-2152776`) | 1 | 14 | 13/15 | each |
| Greek salad | yes | Greek Salad, no dressing (`fdc-2709830`) | 1 | 47 | 13/15 | cup |
| Paella | yes | Paella (`fdc-2706723`) | 1 | 47 | 13/15 | cup |
| Risotto | yes | Bertolli, Three Cheese Risotto White Rice in A Creamy Cheese Sauce Sides (`fdc-2600604`) | 3 | 15 | 15/15 | **none** |
| Gnocchi | yes | Gnocchi, potato (`fdc-2708722`) | 1 | 47 | 13/15 | cup |
| Eggplant Parmesan | yes | Romano's Macaroni Grill, Eggplant Parmesan (`rst-22484`) | 1 | 10 | 10/15 | serving |
| Chicken Parmesan | yes | Golden Corral, Chicken Parmesan (`rst-16399`) | 1 | 10 | 10/15 | each |
| Quiche | yes | Cheese quiche, meatless (`fdc-2708733`) | 1 | 47 | 13/15 | slice |
| Jambalaya | yes | Jambalaya with meat and rice (`fdc-2706727`) | 3 | 47 | 13/15 | cup |
| Gumbo | yes | Gumbo, no rice (`fdc-2706879`) | 1 | 47 | 13/15 | cup |
| Corned beef and cabbage | yes | Corned beef, potatoes and vegetables (no carrots or greens), no sauce (`fdc-2706590`) | 2 | 47 | 13/15 | cup |
| Poke bowl | yes | P.F. Chang's, Ahi Poke Bowl (`rst-175329`) | 1 | 10 | 10/15 | serving |
| Stuffed peppers | yes | Stuffed pepper, with meat (`fdc-2709072`) | 1 | 47 | 13/15 | each |
| French fries | yes | French fries, type not stated (`fdc-2709456`) | 1 | 47 | 13/15 | each, cup |
| Sweet potato fries | yes | Sweet potato fries (`fdc-2709709`) | 1 | 47 | 13/15 | each, cup |
| Onion rings | yes | Fried onion rings (`fdc-2710055`) | 1 | 47 | 13/15 | each |
| Tater tots | yes | Ore-Ida, Golden Tater Tots Seasoned Shredded Potatoes (`fdc-2673906`) | 2 | 15 | 15/15 | each |
| Mozzarella sticks | yes | Mozzarella sticks, breaded, baked or fried (`fdc-2705817`) | 1 | 47 | 13/15 | each |
| Buffalo wings | yes | Yard House, Buffalo Wings, Boneless (`rst-129255`) | 1 | 10 | 10/15 | **none** |
| Chicken nuggets | yes | Chicken nuggets (`fdc-2706092`) | 1 | 47 | 13/15 | each |
| Fish and chips | yes | Yard House, Fish & Chips (`rst-58237`) | 1 | 10 | 10/15 | serving |
| Breakfast burrito | yes | Breakfast burrito, with egg, cheese and sausage, fast food (`fdc-170787`) | 4 | 80 | 14/15 | each |
| Avocado toast | yes | Einstein Bros. Bagels, Avocado Toast (`rst-172477`) | 1 | 10 | 10/15 | **none** |
| Smoothie, fruit | yes | Fruit smoothie, type not stated (`fdc-2705513`) | 1 | 47 | 13/15 | cup, fl oz |
| Acai bowl | yes | Sambazon, Acai Bowl with Granola (`fdc-2663517`) | 1 | 17 | 15/15 | serving |
| Overnight oats | yes | Brekki, Original Overnight Oats with Ancient Grains (`fdc-2664408`) | 1 | 14 | 14/15 | serving |

### Restaurant and fast food (43 of 48)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| McDonald's Big Mac | yes | Big Mac (McDonald's) (`fdc-2706916`) | 1 | 47 | 13/15 | each |
| McDonald's Quarter Pounder with Cheese | yes | Quarter Pounder with cheese (McDonald's) (`fdc-2706900`) | 3 | 47 | 13/15 | each |
| McDonald's McChicken | yes | McDonald's, McChicken Sandwich (`fdc-173305`) | 2 | 39 | 13/15 | each |
| McDonald's Egg McMuffin | yes | McDonald's, Egg McMuffin (`fdc-173307`) | 1 | 43 | 13/15 | each |
| McDonald's french fries | yes | McDonald's, French fries (`fdc-170721`) | 1 | 54 | 12/15 | serving |
| McDonald's Chicken McNuggets | yes | McDonald's, Chicken McNuggets (`fdc-173297`) | 1 | 41 | 12/15 | each |
| McDonald's Filet-O-Fish | yes | McDonald's, Filet-O-Fish (`fdc-170319`) | 1 | 47 | 13/15 | each |
| McDonald's hash browns | yes | McDonald's, Hash Brown (`fdc-173298`) | 1 | 54 | 13/15 | serving |
| Burger King Whopper | yes | Whopper (Burger King) (`fdc-2706931`) | 1 | 47 | 13/15 | each |
| Wendy's Dave's Single | yes | Wendy's, Dave's Hot 'N Juicy 1/4 Lb, single (`fdc-170772`) | 2 | 75 | 13/15 | each |
| Wendy's chili | yes | Wendy's, Chili, Large (`rst-1539`) | 1 | 11 | 11/15 | serving |
| Wendy's Frosty | yes | Wendy's, Vanilla Frosty, Medium (`rst-25154`) | 1 | 11 | 11/15 | serving |
| Chick-fil-A Chicken Sandwich | yes | Chick-Fil-A, chicken sandwich (`fdc-170790`) | 1 | 45 | 13/15 | each |
| Chick-fil-A nuggets | yes | Chick-fil-A, Nuggets (`rst-12684`) | 1 | 10 | 10/15 | **none** |
| Popeyes chicken sandwich | **no** | - | - | - | - | - |
| KFC Original Recipe chicken breast | yes | KFC, Fried Chicken, Original Recipe, Breast, meat and skin with breading (`fdc-170744`) | 2 | 62 | 12/15 | each |
| Taco Bell Crunchy Taco | yes | Taco Bell, Original Taco with beef, cheese and lettuce (`fdc-170332`) | 9 | 53 | 13/15 | each |
| Taco Bell Bean Burrito | yes | Taco Bell, Bean Burrito (`fdc-170734`) | 1 | 72 | 13/15 | each |
| Chipotle chicken burrito bowl | **no** | - | - | - | - | - |
| Chipotle chips and guacamole | yes | Chipotle, Chips & Guacamole (`rst-29670`) | 2 | 10 | 10/15 | serving |
| Subway turkey sub, 6 inch | yes | Subway, turkey breast sub on white bread with lettuce and tomato (`fdc-170711`) | 13 | 56 | 13/15 | each |
| Subway Italian B.M.T. | yes | Subway, Italian B.M.T., 6 in (`rst-582`) | 1 | 10 | 10/15 | **none** |
| Domino's pepperoni pizza | yes | Domino's 14" Pepperoni Pizza, Crunchy Thin Crust (`fdc-170370`) | 1 | 43 | 13/15 | slice |
| Pizza Hut pan pizza, cheese | yes | Pizza Hut 12" Cheese Pizza, Pan Crust (`fdc-172041`) | 1 | 65 | 12/15 | slice |
| Papa John's cheese pizza | yes | Papa John's 14" Cheese Pizza, Thin Crust (`fdc-173287`) | 5 | 67 | 12/15 | slice |
| Starbucks Caffe Latte | yes | Starbucks, Caffe Latte with 2% Milk, Grande (`rst-158460`) | 1 | 10 | 10/15 | fl oz |
| Starbucks Frappuccino | yes | Starbucks, Frappuccino Chilled Coffee Drink, bottle (`fdc-540579`) | 2 | 13 | 12/15 | fl oz, bottle |
| Starbucks egg bites | yes | Starbucks, Sous Vide Egg Bites with Bacon & Gruyere (`rst-160124`) | 1 | 10 | 10/15 | serving |
| Dunkin' glazed donut | yes | Dunkin', Glazed Donut (`rst-3561`) | 1 | 10 | 10/15 | **none** |
| Dunkin' iced coffee | yes | Dunkin', Iced Coffee, Medium (`rst-27420`) | 1 | 10 | 10/15 | fl oz |
| Panera broccoli cheddar soup | yes | Panera Bread, Broccoli Cheddar Soup, Cup, 1 cup (`rst-1454`) | 1 | 10 | 10/15 | serving |
| Panera Mac & Cheese | yes | Panera Bread, Mac & Cheese, Large, 2 cups (`rst-20729`) | 1 | 10 | 10/15 | serving |
| In-N-Out Double-Double | yes | In-N-Out, Double-Double Burger with Onion (`rst-148`) | 1 | 10 | 10/15 | **none** |
| Five Guys cheeseburger | yes | Five Guys, Cheeseburger (`rst-15871`) | 1 | 10 | 10/15 | **none** |
| Shake Shack ShackBurger | **no** | - | - | - | - | - |
| Panda Express orange chicken | yes | Panda Express, Orange Chicken (`rst-4495`) | 1 | 10 | 10/15 | serving |
| Olive Garden breadstick | yes | Olive Garden, Breadstick with Garlic Topping (`rst-19705`) | 1 | 9 | 9/15 | **none** |
| Olive Garden chicken Alfredo | yes | Olive Garden, Chicken Alfredo, Dinner (`rst-19748`) | 4 | 10 | 10/15 | serving |
| Applebee's sirloin steak | yes | Applebee's, 4 oz Sirloin (`rst-10121`) | 1 | 10 | 10/15 | serving |
| Denny's Grand Slam breakfast | yes | Denny's, Grand Slam Slugger (`rst-30067`) | 1 | 10 | 10/15 | serving |
| Cracker Barrel mac and cheese | yes | Cracker Barrel, macaroni n' cheese (`fdc-169849`) | 1 | 74 | 13/15 | serving |
| IHOP pancakes | yes | IHOP, 1 Buttermilk Pancake (`rst-135858`) | 1 | 10 | 10/15 | **none** |
| Cheesecake Factory cheesecake | **no** | - | - | - | - | - |
| Dairy Queen Blizzard | yes | Dairy Queen, Snickers Blizzard, Medium (`rst-14336`) | 1 | 10 | 10/15 | serving |
| Arby's roast beef sandwich | yes | Arby's, roast beef sandwich, classic (`fdc-170791`) | 4 | 44 | 13/15 | each |
| Sweetgreen Harvest Bowl | **no** | - | - | - | - | - |
| Chinese restaurant fried rice | yes | Fried rice, without meat, Chinese restaurant (`fdc-167668`) | 1 | 78 | 14/15 | cup |
| Movie theater popcorn | yes | Popcorn, movie theater, no butter added (`fdc-2708218`) | 1 | 47 | 13/15 | cup |

### Drinks (43 of 44)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Water | yes | Water, tap (`fdc-2710707`) | 2 | 47 | 13/15 | fl oz, cup |
| Sparkling water | yes | Sanzo, Mango Sparkling Water (`fdc-2653505`) | 1 | 15 | 15/15 | fl oz |
| LaCroix | yes | Lacroix, Beach Plum Sparkling Water (`fdc-2560334`) | 1 | 5 | 5/15 | can, fl oz |
| Coffee, brewed | yes | Coffee, brewed (`fdc-2710375`) | 2 | 47 | 13/15 | cup, fl oz |
| Coffee, decaf | yes | Panera Bread, Panera Decaf Coffee, Medium (`rst-133755`) | 1 | 10 | 10/15 | fl oz |
| Espresso | yes | Starbucks, Espresso, Solo (`rst-23456`) | 3 | 10 | 10/15 | fl oz |
| Latte with whole milk | yes | Latte (`fdc-2710386`) | 1 | 47 | 13/15 | fl oz, cup |
| Cappuccino | yes | Cappuccino (`fdc-2710472`) | 1 | 47 | 13/15 | fl oz, cup |
| Mocha | yes | Coffee, Cafe Mocha (`fdc-2710410`) | 2 | 47 | 13/15 | fl oz, cup |
| Cold brew coffee | yes | Dunkin', Cold Brew Coffee, Medium (`rst-152364`) | 1 | 10 | 10/15 | fl oz |
| Black tea | yes | Black tea (`fdc-174144`) | 1 | 49 | 14/15 | fl oz |
| Green tea | yes | Green tea, brewed, regular (`fdc-171917`) | 1 | 55 | 13/15 | cup, fl oz |
| Chamomile tea | yes | Herbal tea, brewed (`fdc-173232`) | 2 | 51 | 14/15 | cup, fl oz |
| Iced tea, sweetened | yes | Church's Chicken, Sweet Tea, Large (`rst-13149`) | 5 | 10 | 10/15 | fl oz |
| Matcha latte | yes | Califia Farms, Matcha Almond Latte Green Tea with Almondmilk (`fdc-2670645`) | 1 | 15 | 15/15 | fl oz |
| Chai latte | yes | Starbucks, Chai Latte with 2% Milk, Grande (`rst-159621`) | 1 | 10 | 10/15 | fl oz |
| Orange juice | yes | Orange juice, 100% (`fdc-2709186`) | 2 | 47 | 13/15 | fl oz |
| Apple juice | yes | Apple juice, 100% (`fdc-2709320`) | 1 | 47 | 13/15 | fl oz |
| Cranberry juice cocktail | yes | Cranberry juice cocktail (`fdc-173214`) | 4 | 28 | 9/15 | cup |
| Lemonade | yes | Lemonade, fruit juice drink (`fdc-2710570`) | 1 | 47 | 13/15 | fl oz |
| Coca-Cola | yes | Coca-Cola, Cola (`fdc-2678649`) | 1 | 6 | 6/15 | can, fl oz |
| Diet Coke | yes | Diet Coke, Diet Cola (`fdc-2622180`) | 2 | 5 | 5/15 | can, fl oz |
| Pepsi | yes | Pepsi, Cola (`fdc-2667569`) | 1 | 7 | 7/15 | fl oz |
| Sprite | yes | Sprite, lemon-lime, without caffeine (`fdc-173206`) | 1 | 55 | 14/15 | fl oz |
| Dr Pepper | yes | Dr Pepper, Cola (`fdc-2571095`) | 1 | 6 | 6/15 | fl oz |
| Mountain Dew | yes | Mountain Dew, Real Sugar Soda (`fdc-2493850`) | 1 | 6 | 6/15 | fl oz |
| Ginger ale | yes | Ginger ale (`fdc-174846`) | 1 | 54 | 14/15 | can, fl oz |
| Gatorade | yes | Gatorade, G performance O 2, ready-to-drink. (`fdc-173660`) | 1 | 57 | 14/15 | bottle, fl oz |
| Red Bull | yes | Red Bull, Energy Drink (`fdc-2578050`) | 1 | 10 | 6/15 | can, fl oz |
| Monster Energy | yes | Energy drink (Monster) (`fdc-2710747`) | 3 | 47 | 13/15 | can, fl oz |
| Coconut water | yes | Coconut water, unsweetened (`fdc-2707572`) | 2 | 47 | 13/15 | fl oz |
| Kombucha | yes | Kombucha tea (`fdc-2710509`) | 1 | 47 | 13/15 | fl oz, bottle |
| Hot chocolate | yes | Denny's, Hot Chocolate (`rst-14915`) | 2 | 10 | 10/15 | fl oz |
| Protein shake, ready to drink | yes | Protein shake, ready to drink (`fdc-2710726`) | 1 | 47 | 13/15 | bottle, fl oz, cup |
| Beer, regular | yes | Beer (`fdc-2710616`) | 1 | 47 | 13/15 | can, fl oz |
| Light beer | yes | Light beer (`fdc-2710617`) | 1 | 47 | 13/15 | can, fl oz |
| IPA | **no** | - | - | - | - | - |
| Red wine | yes | Red wine (`fdc-173190`) | 1 | 52 | 14/15 | fl oz, glass |
| White wine | yes | White wine (`fdc-174837`) | 1 | 52 | 14/15 | fl oz, glass |
| Champagne | yes | Sparkling wine (`fdc-2710687`) | 1 | 47 | 13/15 | fl oz, glass |
| Vodka | yes | Vodka (`fdc-2710704`) | 1 | 47 | 13/15 | fl oz |
| Whiskey | yes | Whiskey (`fdc-2710700`) | 1 | 47 | 13/15 | fl oz |
| Margarita | yes | Margarita (`fdc-2710638`) | 1 | 47 | 13/15 | fl oz, each |
| Hard seltzer | yes | Hard seltzer (`fdc-2710622`) | 1 | 47 | 13/15 | can, fl oz |

### Packaged products (75 of 77)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Oreo cookies | yes | Oreo, Chocolate Sandwich Cookies (`fdc-2679450`) | 1 | 15 | 15/15 | packet |
| Chips Ahoy | yes | Chips Ahoy!, Milk Chocolate Cookies (`fdc-2655814`) | 1 | 15 | 15/15 | each |
| Lay's Classic potato chips | yes | Subway, Lay's Classic (`rst-129090`) | 1 | 10 | 10/15 | serving |
| Doritos Nacho Cheese | yes | Quiznos, Doritos Nacho Cheese (`rst-123492`) | 1 | 10 | 10/15 | serving |
| Doritos Cool Ranch | yes | Firehouse Subs, Doritos Cool Ranch (`rst-127344`) | 1 | 9 | 9/15 | serving |
| Cheetos Crunchy | yes | Firehouse Subs, Crunchy Cheetos (`rst-127332`) | 1 | 9 | 9/15 | serving |
| Pringles Original | yes | Pringles, Crisps Original (`fdc-2775576`) | 1 | 15 | 15/15 | each |
| Goldfish crackers | yes | Goldfish, Disney Princess Cheddar Crackers (`fdc-2594480`) | 2 | 20 | 15/15 | each |
| Ritz crackers | yes | Ritz, Crackers (`fdc-2500723`) | 1 | 15 | 15/15 | each |
| Cheez-It | yes | Cheese crackers (Cheez-It) (`fdc-2708151`) | 3 | 47 | 13/15 | each |
| Triscuit | yes | Triscuit, Original Crackers (`fdc-2679118`) | 1 | 15 | 15/15 | each |
| Wheat Thins | yes | Wheat Thins, Original Snacks (`fdc-2655819`) | 1 | 15 | 15/15 | each |
| SkinnyPop popcorn | yes | Skinnypop, Popcorn (`fdc-2628454`) | 1 | 14 | 12/15 | **none** |
| Snickers bar | yes | Snickers, Peanuts, Caramel, Nougat Bar (`fdc-2673392`) | 2 | 15 | 15/15 | bar |
| Reese's Peanut Butter Cups | yes | Reese's Peanut Butter Cups (`fdc-168763`) | 1 | 51 | 14/15 | each, packet |
| Kit Kat | yes | Kit Kat, Crisp Wafers in Milk Chocolate (`fdc-2667931`) | 2 | 15 | 15/15 | packet |
| M&M's Peanut | yes | M&M's Peanut Chocolate Candies (`fdc-169582`) | 1 | 51 | 14/15 | packet, each, cup, serving |
| Twix | yes | Twix Caramel Cookie Bars (`fdc-168768`) | 5 | 51 | 14/15 | bar, packet |
| Hershey's Milk Chocolate | yes | Hershey's, Milk Chocolate Standard Bar (`fdc-2769915`) | 3 | 15 | 15/15 | bar |
| Skittles | yes | Skittles, Original Bite Size Candies (`fdc-2675182`) | 2 | 8 | 8/15 | each |
| KIND bar, dark chocolate nuts & sea salt | yes | Kind, Dark Chocolate Nuts & Sea Salt Bars (`fdc-2601851`) | 1 | 18 | 15/15 | bar |
| Clif Bar chocolate chip | yes | Clif Bar, Chocolate Chip Minis Snack-Size Energy Bar (`fdc-2666948`) | 1 | 17 | 15/15 | bar |
| Quest protein bar | yes | Quest, S'mores Protein Bars (`fdc-2669769`) | 1 | 16 | 15/15 | bar |
| RXBAR | yes | Rxbar, Chocolate Sea Salt (`fdc-2628806`) | 1 | 14 | 14/15 | bar |
| Nature Valley crunchy oats 'n honey | yes | Nature Valley, Crunchy Oats 'n Honey Granola Bar (`fdc-2770747`) | 1 | 12 | 12/15 | bar |
| Pop-Tarts strawberry | yes | Kellogg's Pop-Tarts, Frosted Strawberry (`fdc-2649699`) | 1 | 21 | 15/15 | **none** |
| Eggo waffles | yes | Eggo, Strawberry Waffles (`fdc-2657678`) | 1 | 15 | 15/15 | each |
| Quaker instant oatmeal | yes | Quaker, Instant Oatmeal, weight control, cinnamon (`fdc-173926`) | 1 | 28 | 13/15 | packet, serving |
| Chobani Greek yogurt | yes | Chobani, Greek Yogurt, Plain (`fdc-1924595`) | 1 | 14 | 13/15 | each |
| Yoplait strawberry yogurt | yes | Yoplait, Strawberry Original Low Fat Yogurt (`fdc-2212121`) | 2 | 12 | 11/15 | serving |
| Fage Total 0% | yes | Fage, Total 0% Nonfat Greek Strained Yogurt (`fdc-2187461`) | 1 | 13 | 12/15 | cup |
| Oikos Triple Zero | yes | Oikos, Vanilla Triple Zero Blended Greek Nonfat Yogurt (`fdc-2098766`) | 1 | 14 | 13/15 | serving |
| Silk almond milk | yes | Silk, Original Almondmilk (`fdc-2771024`) | 1 | 20 | 15/15 | cup |
| Oatly oat milk | yes | Oatly!, Oatmilk (`fdc-2677675`) | 1 | 20 | 15/15 | cup |
| Fairlife milk | yes | Fairlife, Whole Ultra-Filtered Milk with DHA (`fdc-2651511`) | 1 | 20 | 13/15 | cup |
| Babybel cheese | yes | Babybel, Original Semisoft Cheese (`fdc-2552448`) | 1 | 14 | 14/15 | each |
| Philadelphia cream cheese | yes | Philadelphia, Original Cream Cheese Spread (`fdc-2676047`) | 1 | 15 | 15/15 | tbsp |
| Kraft Singles | yes | Kraft, White American Pasteurized Prepared Cheese Product Singles (`fdc-2676035`) | 1 | 15 | 15/15 | slice |
| Kraft Macaroni & Cheese | yes | Chili's, Kraft Macaroni & Cheese (`rst-12883`) | 1 | 10 | 10/15 | serving |
| Jif peanut butter | yes | Jif, Creamy Peanut Butter Each (`fdc-2776011`) | 1 | 16 | 15/15 | tbsp |
| Skippy peanut butter | yes | Skippy, Creamy Peanut Butter (`fdc-2674433`) | 1 | 15 | 12/15 | tbsp |
| Heinz ketchup | yes | Heinz, Tomato Ketchup (`fdc-2654525`) | 1 | 15 | 15/15 | tbsp |
| Hellmann's mayonnaise | yes | Hellmann's, Real Mayonnaise (`fdc-2566520`) | 1 | 9 | 7/15 | tbsp |
| Hidden Valley ranch | yes | Hidden Valley, Original Ranch Topping & Dressing (`fdc-2630331`) | 1 | 15 | 15/15 | tbsp |
| Rao's marinara | yes | Rao's, Marinara Sauce (`fdc-2603273`) | 1 | 15 | 15/15 | **none** |
| Prego pasta sauce | yes | Prego, Traditional Pasta Sauce (`fdc-2778229`) | 1 | 17 | 15/15 | serving |
| Campbell's chicken noodle soup | yes | Campbell's, Chicken Noodle Soup, condensed (`fdc-171556`) | 1 | 34 | 12/15 | cup |
| Progresso soup | yes | Progresso, Vegetable Classics Lentil Soup (`fdc-2779059`) | 2 | 15 | 15/15 | cup |
| Annie's mac and cheese | yes | Annie's, Organic Shells & White Cheddar Macaroni & Cheese (`fdc-2747426`) | 1 | 16 | 15/15 | cup |
| Barilla spaghetti | yes | Barilla, Spaghetti Pasta (`fdc-2570691`) | 1 | 19 | 14/15 | serving |
| Uncle Ben's / Ben's Original rice | yes | Ben's Original, Whole Grain Brown Rice (`fdc-2657492`) | 1 | 17 | 15/15 | serving |
| Dave's Killer Bread | yes | Dave's Killer Bread, 21 Whole Grains and Seeds Organic Bread (`fdc-2674263`) | 1 | 27 | 13/15 | slice |
| Thomas' English muffins | yes | Sheetz, Thomas English Muffin (`rst-52976`) | 1 | 9 | 9/15 | serving |
| Mission flour tortillas | yes | Mission, Fajita Flour Tortillas (`fdc-2657276`) | 1 | 15 | 15/15 | each |
| Ezekiel bread | yes | Food for Life, Ezekiel 4:9 Sesame Sprouted Grain Bread (`fdc-2676900`) | 1 | 25 | 15/15 | slice |
| Oscar Mayer bacon | yes | Oscar Mayer, Original Naturally Hardwood Smoked Bacon (`fdc-2615776`) | 2 | 14 | 12/15 | slice |
| Tyson chicken nuggets | yes | Tyson, Chicken Nuggets (`fdc-2617888`) | 1 | 16 | 12/15 | each |
| StarKist chunk light tuna | yes | Starkist, Chunk Light in Water Tuna (`fdc-2657835`) | 1 | 21 | 15/15 | can |
| Amy's bean and cheese burrito | **no** | - | - | - | - | - |
| Lean Cuisine | yes | Lean Cuisine, Grilled Chicken Caesar (`fdc-2777317`) | 1 | 17 | 15/15 | packet, serving |
| Healthy Choice Power Bowl | yes | Healthy Choice, Pesto Chicken Pasta Pulled Chicken (`fdc-2623382`) | 1 | 19 | 15/15 | each, serving |
| DiGiorno pepperoni pizza | yes | DiGiorno Pizza, pepperoni topping, rising crust, frozen, baked (`fdc-170760`) | 1 | 51 | 13/15 | slice |
| Hot Pockets | yes | Hot Pockets, meatballs & mozzarella stuffed sandwich, frozen (`fdc-172107`) | 8 | 60 | 14/15 | each |
| Ben & Jerry's ice cream | yes | Ben & Jerry's, Half Baked Ice Cream, Chocolate, Vanilla (`fdc-2570726`) | 1 | 15 | 15/15 | serving |
| Haagen-Dazs vanilla | yes | Haagen-Dazs, Vanilla Ice Cream (`fdc-2479031`) | 1 | 15 | 15/15 | serving |
| Halo Top | yes | Halo Top, Vanilla Bean Frozen Dessert (`fdc-2651731`) | 1 | 16 | 15/15 | serving |
| Premier Protein shake | yes | Premier Protein, Chocolate High Protein Shake (`fdc-2622653`) | 1 | 34 | 15/15 | each, fl oz |
| Optimum Nutrition Gold Standard whey | yes | Optimum Nutrition, Gold Standard 100% Whey, Strawberry (`fdc-2592921`) | 1 | 10 | 10/15 | scoop |
| Ensure nutrition shake | yes | Ensure, Nutritional Shake (`fdc-174823`) | 1 | 50 | 14/15 | fl oz |
| SlimFast shake | yes | Slimfast, Meal replacement, High Protein Shake, 3-2-1 plan (`fdc-173170`) | 3 | 50 | 14/15 | bottle |
| Orgain protein powder | yes | Orgain, Organic Plant-Based 50 Superfoods (`fdc-2640607`) | 1 | 17 | 15/15 | scoop |
| V8 vegetable juice | yes | V8, Original 100% Vegetable Juice (`fdc-2775979`) | 1 | 17 | 15/15 | can, fl oz |
| Tropicana orange juice | yes | Tropicana, Orange Juice (`fdc-2501660`) | 1 | 10 | 9/15 | fl oz |
| Good Culture cottage cheese | yes | Good Culture, Cottage Cheese (`fdc-2665020`) | 1 | 15 | 15/15 | **none** |
| Trader Joe's Mandarin Orange Chicken | **no** | - | - | - | - | - |
| Kirkland Signature protein bar | yes | Kirkland Signature, Peanut Butter & Semisweet Chocolate Chip Chewy Protein Bars (`fdc-2417296`) | 1 | 15 | 15/15 | bar |
| Siete tortilla chips | yes | Siete, Ranch Grain Free Tortilla Chips (`fdc-2653380`) | 2 | 15 | 15/15 | each |

### Restaurant items, unseen (107 of 128)

| Item | Found | Match | Rank | Nutrients | Label | Household unit | First look |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- |
| McDonald's Sausage McMuffin with Egg | yes | McDonald's, Sausage McMuffin with Egg (`fdc-172068`) | 1 | 36 | 13/15 | **none** | McDonald's, Sausage McMuffin with Egg |
| McDonald's McFlurry with Oreo | yes | McDonald's, McFlurry with Oreo cookies (`fdc-173304`) | 1 | 40 | 13/15 | each, fl oz | McDonald's, McFlurry with Oreo cookies |
| McDonald's hotcakes | yes | McDonald's, Hotcakes (`rst-3810`) | 1 | 10 | 10/15 | serving | McDonald's, Hotcakes |
| Burger King onion rings | yes | Burger King, Onion Rings (`fdc-170771`) | 1 | 53 | 12/15 | each | Burger King, Onion Rings |
| Burger King Original Chicken Sandwich | yes | Burger King, Original Chicken Sandwich (`fdc-170331`) | 1 | 63 | 13/15 | each | Burger King, Original Chicken Sandwich |
| Wendy's Baconator | yes | Wendy's, Baconator (`rst-24970`) | 1 | 11 | 11/15 | serving | Wendy's, Baconator |
| Wendy's Spicy Chicken Sandwich | yes | Wendy's, Spicy Chicken Sandwich (`rst-453`) | 1 | 11 | 11/15 | serving | Wendy's, Spicy Chicken Sandwich |
| Wendy's baked potato | yes | Wendy's, Cheese Baked Potato (`rst-179356`) | 1 | 11 | 11/15 | serving | Wendy's, Cheese Baked Potato |
| Chick-fil-A waffle potato fries | yes | Chick-fil-A, Waffle Potato Fries, Large (`rst-12689`) | 1 | 10 | 10/15 | serving | Chick-fil-A, Waffle Potato Fries, Large |
| Chick-fil-A chicken biscuit | yes | Chick-fil-A, Chicken Biscuit (`rst-892`) | 1 | 10 | 10/15 | serving | Chick-fil-A, Chicken Biscuit |
| Popeyes red beans and rice | yes | Popeyes, Red Beans & Rice, Large (`rst-21376`) | 1 | 10 | 10/15 | serving | **no** |
| Popeyes biscuit | yes | Popeyes, biscuit (`fdc-172086`) | 1 | 68 | 13/15 | each | Popeyes, biscuit |
| KFC Famous Bowl | yes | KFC, Famous Bowl (`rst-1289`) | 1 | 10 | 10/15 | serving | KFC, Famous Bowl |
| KFC coleslaw | yes | KFC, Coleslaw (`fdc-170340`) | 1 | 67 | 13/15 | cup, serving | KFC, Coleslaw |
| Taco Bell Crunchwrap Supreme | yes | Taco Bell, Crunchwrap Supreme (`rst-2781`) | 1 | 10 | 10/15 | serving | Taco Bell, Crunchwrap Supreme |
| Taco Bell chicken quesadilla | yes | Taco Bell, Chicken Quesadilla (`rst-2767`) | 1 | 10 | 10/15 | serving | Taco Bell, Chicken Quesadilla |
| Taco Bell cinnamon twists | yes | Taco Bell, Cinnamon Twists (`rst-3649`) | 1 | 9 | 9/15 | serving | Taco Bell, Cinnamon Twists |
| Chipotle carnitas | yes | Chipotle, Carnitas (`rst-13033`) | 1 | 10 | 10/15 | serving | Chipotle, Carnitas |
| Chipotle barbacoa | yes | Chipotle, Barbacoa (`rst-13029`) | 1 | 10 | 10/15 | serving | Chipotle, Barbacoa |
| Qdoba queso | yes | Qdoba, 3 Cheese Queso (`rst-32374`) | 1 | 11 | 11/15 | serving | Qdoba, Queso Diablo |
| Moe's Southwest Grill burrito | **no** | - | - | - | - | - | **no** |
| Subway Meatball Marinara, 6 inch | yes | Subway, Meatball Marinara, 6 in (`rst-758`) | 1 | 10 | 10/15 | serving | Subway, Meatball Marinara, 6 in |
| Subway tuna sub, 6 inch | yes | Subway, Tuna, 6 in (`rst-793`) | 1 | 10 | 10/15 | serving | Subway, Tuna, 6 in |
| Subway chocolate chip cookie | yes | Subway, Chocolate Chip Cookie (`rst-3495`) | 1 | 10 | 10/15 | serving | Subway, Chocolate Chip Cookie |
| Jimmy John's Turkey Tom | yes | Jimmy John's, #4 Turkey Tom Sandwich (`rst-633`) | 1 | 8 | 8/15 | serving | Jimmy John's, #4 Turkey Tom Sandwich |
| Jersey Mike's Italian sub | yes | Jersey Mike's Subs, #13 Original Italian on White Regular (`rst-45228`) | 1 | 10 | 10/15 | serving | Jersey Mike's Subs, #13 Original Italian on White Regular |
| Firehouse Subs Hook & Ladder | yes | Firehouse Subs, Hook & Ladder, Large (`rst-43638`) | 1 | 9 | 9/15 | serving | Firehouse Subs, Hook & Ladder, Medium |
| Quiznos sub | yes | Quiznos, Baja, 4" (`rst-133475`) | 6 | 10 | 10/15 | serving | Quiznos, Baja on Flatbread |
| Potbelly A Wreck sandwich | yes | Potbelly Sandwich Shop, A Wreck (`rst-176373`) | 1 | 10 | 10/15 | serving | Potbelly Sandwich Shop, A Wreck |
| Domino's hand tossed cheese pizza | yes | Domino's 14" Cheese Pizza, Classic Hand-Tossed Crust (`fdc-173282`) | 1 | 52 | 14/15 | slice | Domino's 14" Cheese Pizza, Classic Hand-Tossed Crust |
| Domino's chicken wings | yes | Domino's, Hot Chicken Wings, 4 pieces (`rst-151243`) | 1 | 10 | 10/15 | serving | Domino's, Hot Chicken Wings, 4 pieces |
| Pizza Hut Supreme pizza | yes | Pizza Hut, Supreme Pizza on Hand Tossed Crust, Medium, Slice (`rst-2597`) | 1 | 10 | 10/15 | serving | Pizza Hut, Supreme Pizza on Hand Tossed Crust, Medium, Slice |
| Pizza Hut breadstick | yes | Pizza Hut, 1 Breadstick (`rst-3315`) | 1 | 10 | 10/15 | serving | Pizza Hut, breadstick, Parmesan garlic |
| Papa John's The Works pizza | yes | Papa John's, The Works on Gluten Free Crust, 1 Slice (`rst-175956`) | 1 | 10 | 10/15 | serving | Papa John's 14" The Works Pizza, Original Crust |
| Papa John's garlic dipping sauce | **no** | - | - | - | - | - | **no** |
| Little Caesars Crazy Bread | yes | Little Caesars, Hot 'n Ready Crazy Bread (`rst-3304`) | 1 | 10 | 10/15 | serving | Little Caesars, Hot N Ready Crazy Bread |
| Little Caesars pepperoni pizza | yes | Little Caesars 14" Original Round Pepperoni Pizza, Regular Crust (`fdc-172048`) | 1 | 65 | 13/15 | slice | Little Caesars 14" Original Round Pepperoni Pizza, Regular Crust |
| Papa Murphy's pizza | yes | Papa Murphy's, Cheese Pizza on Original Crust, Large, 1 Slice (`rst-140646`) | 2 | 10 | 10/15 | serving | Papa Murphy's, Cheese Pizza on Original Crust, Medium, 1 Slice |
| Marco's Pizza cheese pizza | yes | Marco's Pizza, Cheese Pizza, Large, 1/8 of the pizza (`rst-154008`) | 1 | 10 | 10/15 | serving | Marco's Pizza, Cheese Pizza, Large, 1/8 of the pizza |
| Sbarro cheese pizza | yes | Sbarro, Sicilian Cheese Pizza, Whole (`rst-134628`) | 1 | 10 | 10/15 | serving | Sbarro, NY Cheese Pizza, 1 slice |
| CiCi's Pizza buffet slice | yes | CiCi's Pizza, Veggie Pizza, 1 slice (`rst-151070`) | 8 | 10 | 10/15 | serving | CiCi's Pizza, Veggie Pizza, 1 slice |
| California Pizza Kitchen BBQ chicken pizza | yes | California Pizza Kitchen, Original BBQ Chicken Pizza, Kids (`rst-11968`) | 1 | 10 | 10/15 | serving | California Pizza Kitchen, The Original BBQ Chicken Pizza, 1 slice |
| Chuck E. Cheese pizza | yes | Chuck E. Cheese, BBQ Chicken Pizza, Large, 1 Slice (`rst-40119`) | 2 | 10 | 10/15 | serving | Chuck E. Cheese, BBQ Chicken Pizza, Large, 1 Slice |
| Starbucks Pumpkin Spice Latte | **no** | - | - | - | - | - | **no** |
| Starbucks cold brew | yes | Starbucks, Nitro Cold Brew, Grande (`rst-159156`) | 1 | 10 | 10/15 | serving, fl oz | Starbucks, Nitro Cold Brew, Grande |
| Starbucks butter croissant | yes | Starbucks, Butter Croissant (`rst-3421`) | 1 | 10 | 10/15 | serving | Starbucks, Butter Croissant |
| Starbucks bacon gouda breakfast sandwich | yes | Starbucks, Bacon, Gouda & Egg Breakfast Sandwich (`rst-132792`) | 1 | 10 | 10/15 | serving | Starbucks, Bacon, Gouda & Egg Breakfast Sandwich |
| Starbucks cake pop | yes | Starbucks, Chocolate Cake Pop (`rst-64162`) | 1 | 10 | 10/15 | serving | Starbucks, Chocolate Cake Pop |
| Dunkin' Boston Kreme donut | yes | Dunkin', Boston Kreme Donut (`rst-3558`) | 1 | 10 | 10/15 | serving | Dunkin', Boston Kreme Donut |
| Dunkin' everything bagel | yes | Dunkin', Everything Bagel (`rst-3334`) | 1 | 10 | 10/15 | serving | Dunkin', Everything Bagel |
| Dunkin' Munchkins | yes | Dunkin', Coconut Munchkin (`rst-118263`) | 1 | 10 | 10/15 | serving | Dunkin', Cinnamon Munchkin |
| Tim Hortons Timbits | yes | Tim Hortons, Blueberry Timbit (`rst-160603`) | 1 | 10 | 10/15 | serving | Tim Hortons, Raspberry Timbit |
| Krispy Kreme Original Glazed doughnut | yes | Krispy Kreme, Original Glazed Doughnut (`rst-46152`) | 1 | 9 | 9/15 | serving | Krispy Kreme, Original Glazed Doughnut |
| Cinnabon Classic Roll | **no** | - | - | - | - | - | **no** |
| Auntie Anne's original pretzel | yes | Auntie Anne's, Original Pretzel (`rst-35378`) | 3 | 10 | 10/15 | serving | Auntie Anne's, Original Pretzel |
| Einstein Bros. plain bagel | yes | Einstein Bros. Bagels, Plain Bagel (`rst-3352`) | 1 | 10 | 10/15 | serving | Einstein Bros. Bagels, Plain Bagel |
| Panera Fuji Apple Chicken Salad | yes | Panera Bread, Fuji Apple Salad with Chicken (`rst-1776`) | 1 | 10 | 10/15 | serving | Panera Bread, Fuji Apple Salad with Chicken |
| Panera Cinnamon Crunch Bagel | yes | Panera Bread, Cinnamon Crunch Bagel (`rst-3373`) | 1 | 10 | 10/15 | serving | **no** |
| Au Bon Pain chicken noodle soup | **no** | - | - | - | - | - | **no** |
| Panda Express chow mein | yes | Panda Express, Chow Mein (`rst-4484`) | 1 | 10 | 10/15 | serving | Panda Express, Chow Mein |
| Panda Express broccoli beef | yes | Panda Express, Broccoli Beef (`rst-4505`) | 1 | 10 | 10/15 | serving | Panda Express, Broccoli Beef |
| P.F. Chang's chicken lettuce wraps | yes | P.F. Chang's, Chang's Chicken Lettuce Wraps (`rst-20319`) | 1 | 10 | 10/15 | serving | **no** |
| Noodles & Company Wisconsin Mac & Cheese | yes | Noodles & Company, Wisconsin Mac & Cheese, Regular (`rst-48506`) | 1 | 10 | 10/15 | serving | Noodles & Company, Wisconsin Mac & Cheese, Regular |
| Five Guys french fries | yes | Five Guys, Fries, Large (`rst-15888`) | 1 | 10 | 10/15 | serving | Five Guys, Fries, Large |
| In-N-Out hamburger | yes | In-N-Out, Hamburger with Onion (`rst-142`) | 1 | 10 | 10/15 | serving | In-N-Out, Hamburger with Onion |
| In-N-Out french fries | yes | In-N-Out, French Fries (`rst-1587`) | 1 | 10 | 10/15 | serving | In-N-Out, French Fries |
| Sonic tater tots | yes | Sonic, Tots, Large (`rst-23073`) | 1 | 10 | 10/15 | serving | Sonic, Tots, Medium |
| Sonic cherry limeade | yes | Sonic, Cherry Limeade, Medium (`rst-27616`) | 1 | 10 | 10/15 | serving | Sonic, Cherry Limeade, Medium |
| Arby's curly fries | yes | Arby's, Curly Fries, Large (`rst-1620`) | 1 | 10 | 10/15 | serving | Arby's, Curly Fries, Medium |
| Arby's Beef 'n Cheddar | yes | Arby's, Beef n Cheddar Sandwich, Mid (`rst-531`) | 1 | 10 | 10/15 | serving | Arby's, Double Beef N Cheddar Sandwich |
| Jack in the Box taco | yes | Jack in the Box, 1 Taco, Regular (`rst-96335`) | 1 | 11 | 11/15 | each | Jack in the Box, 1 Taco, Regular |
| Jack in the Box Jumbo Jack | yes | Jack in the Box, Jumbo Jack (`rst-153`) | 1 | 11 | 11/15 | serving | Jack in the Box, Jumbo Jack |
| Carl's Jr. Western Bacon Cheeseburger | yes | Carl's Jr., Western Bacon Cheeseburger (`rst-34`) | 1 | 10 | 10/15 | serving | Carl's Jr., Western Bacon Cheeseburger |
| Hardee's sausage biscuit | yes | Hardee's, Sausage Biscuit (`rst-173887`) | 1 | 10 | 10/15 | serving | **no** |
| Whataburger burger | yes | Whataburger, Jr (`rst-241`) | 1 | 10 | 10/15 | serving | Whataburger, Jr |
| Culver's ButterBurger | yes | Culver's, Cheddar ButterBurger, Double (`rst-80`) | 1 | 10 | 10/15 | serving | Culver's, Cheddar ButterBurger, Double |
| White Castle slider | yes | White Castle, Cheese Slider (`rst-103934`) | 2 | 10 | 10/15 | serving | White Castle, Cheese Slider |
| Steak 'n Shake steakburger | yes | Steak 'n Shake, Prime Steakburger (`rst-178233`) | 1 | 10 | 10/15 | serving | Steak 'n Shake, Royale Steakburger |
| Checkers fries | yes | Checkers & Rally's, Famous Seasoned Fries, Large (`rst-1626`) | 3 | 10 | 10/15 | serving | Checkers & Rally's, Famous Seasoned Fries, Medium |
| Dairy Queen vanilla cone | yes | Dairy Queen, Vanilla Cone, Medium (`rst-14364`) | 1 | 10 | 10/15 | serving | Dairy Queen, Vanilla Cone, Medium |
| Long John Silver's battered fish | **no** | - | - | - | - | - | **no** |
| Captain D's fish | yes | Captain D's, Batter Dipped Fish (`rst-3736`) | 1 | 10 | 10/15 | serving | Captain D's, Batter Dipped Fish |
| Del Taco burrito | yes | Del Taco, Breakfast Burrito (`rst-1063`) | 1 | 10 | 10/15 | serving | Del Taco, Del Beef Burrito |
| El Pollo Loco chicken breast | yes | El Pollo Loco, Skinless Chicken Breast (`rst-1146`) | 1 | 10 | 10/15 | serving | El Pollo Loco, Skinless Chicken Breast |
| Bojangles Cajun Filet Biscuit | yes | Bojangles', Cajun Filet Biscuit (`rst-867`) | 1 | 10 | 10/15 | serving | Bojangles', Cajun Filet Biscuit |
| Church's Chicken biscuit | yes | Church's Chicken, Chicken Biscuit (`rst-171656`) | 1 | 10 | 10/15 | serving | Church's Chicken, Chicken Biscuit |
| Zaxby's chicken fingers | yes | Zaxby's, 5 Chicken Fingers (`rst-1232`) | 1 | 10 | 10/15 | serving | Zaxby's, 5 Chicken Fingers |
| Raising Cane's chicken fingers | **no** | - | - | - | - | - | **no** |
| Wingstop wings | yes | Wingstop, 2 Jumbo Wings, Plain (`rst-125260`) | 1 | 10 | 10/15 | serving | Wingstop, 2 Jumbo Wings, Plain |
| Buffalo Wild Wings traditional wings | **no** | - | - | - | - | - | **no** |
| Boston Market rotisserie chicken | yes | Boston Market, Quarter Rotisserie Chicken, White (`rst-1102`) | 1 | 10 | 10/15 | serving | Boston Market, Quarter Rotisserie Chicken, White |
| Olive Garden Zuppa Toscana | yes | Olive Garden, Zuppa Toscana Soup (`rst-19709`) | 1 | 10 | 10/15 | serving | Olive Garden, Zuppa Toscana Soup |
| Olive Garden Chicken Parmigiana | yes | Olive Garden, Chicken Parmigiana (`rst-122223`) | 1 | 10 | 10/15 | serving | Olive Garden, Chicken Parmigiana |
| Carrabba's Chicken Bryan | yes | Carrabba's Italian Grill, Chicken Bryan (`rst-39370`) | 1 | 10 | 10/15 | serving | Carrabba's Italian Grill, Chicken Bryan |
| Applebee's boneless wings | yes | Applebee's, Boneless Wings (`rst-120272`) | 1 | 10 | 10/15 | serving | Applebee's, Boneless Wings |
| Chili's baby back ribs | **no** | - | - | - | - | - | **no** |
| Chili's Southwestern Eggrolls | yes | Chili's, Southwestern Eggrolls (`rst-92139`) | 1 | 10 | 10/15 | serving | Chili's, Southwestern Eggrolls |
| Outback Bloomin' Onion | yes | Outback Steakhouse, Bloomin' Onion (`rst-20110`) | 1 | 10 | 10/15 | serving | Outback Steakhouse, Bloomin Onion |
| Texas Roadhouse roll | **no** | - | - | - | - | - | **no** |
| LongHorn Steakhouse sirloin | yes | LongHorn Steakhouse, 8 oz Renegade Sirloin (`rst-18918`) | 1 | 10 | 10/15 | serving | LongHorn Steakhouse, 8 oz Renegade Sirloin |
| Red Lobster Cheddar Bay Biscuit | yes | Red Lobster, Cheddar Bay Biscuit (`rst-22081`) | 1 | 9 | 9/15 | serving | **no** |
| Red Lobster shrimp scampi | yes | Red Lobster, Garlic Shrimp Scampi (`rst-22107`) | 1 | 10 | 10/15 | serving | Red Lobster, Garlic Shrimp Scampi |
| TGI Fridays loaded potato skins | yes | TGI Fridays, Loaded Potato Skins (`rst-24203`) | 1 | 10 | 10/15 | serving | TGI Fridays, Loaded Potato Skins, Endless Appetizers |
| Red Robin burger | yes | Red Robin, Veggie Burger (`rst-176881`) | 1 | 10 | 10/15 | serving | Red Robin, Reds Burger, Beef |
| Ruby Tuesday burger | yes | Ruby Tuesday, Colossal Burger (`rst-128944`) | 1 | 10 | 10/15 | serving | Ruby Tuesday, Colossal Burger |
| BJ's Restaurant Pizookie | yes | BJ's Restaurant & Brewhouse, Salted Caramel Pizookie (`rst-90529`) | 1 | 10 | 10/15 | serving | BJ's Restaurant & Brewhouse, Salted Caramel Pizookie |
| Denny's Moons Over My Hammy | yes | Denny's, Moons Over My Hammy (`rst-14749`) | 1 | 10 | 10/15 | serving | Denny's, Moons Over My Hammy |
| IHOP omelette | yes | IHOP, Garden Omelette (`rst-17071`) | 1 | 10 | 10/15 | serving | IHOP, Garden Omelette |
| Waffle House waffle | **no** | - | - | - | - | - | **no** |
| Cracker Barrel chicken n' dumplins | **no** | - | - | - | - | - | **no** |
| Bob Evans sausage gravy and biscuits | yes | Bob Evans, Sausage Gravy & Biscuits with 1 Biscuit (`rst-11029`) | 1 | 10 | 10/15 | serving | Bob Evans, Sausage Gravy & Biscuits with 1 Biscuit |
| Perkins pancakes | yes | Perkins, 5 Blueberry Pancakes (`rst-72043`) | 2 | 10 | 10/15 | each | Perkins, 5 Blueberry Pancakes |
| Cheesecake Factory avocado eggrolls | **no** | - | - | - | - | - | **no** |
| Golden Corral pot roast | yes | Golden Corral, Awesome Pot Roast (`rst-131668`) | 1 | 10 | 10/15 | serving | **no** |
| Hooters wings | yes | Hooters, Wings, Kids (`rst-112715`) | 1 | 10 | 10/15 | serving | Hooters, 6 Naked Wings |
| Famous Dave's ribs | yes | Famous Dave's, St Louis Ribs, 1/2 Rack (`rst-95118`) | 2 | 10 | 10/15 | serving | Famous Dave's, St Louis Ribs, 1/2 Rack |
| Baskin-Robbins ice cream scoop | yes | Baskin-Robbins, Vanilla Ice Cream, 4 oz Scoop (`rst-10719`) | 1 | 10 | 10/15 | scoop | Baskin-Robbins, Vanilla Ice Cream, 4 oz Scoop |
| Cold Stone Creamery ice cream | **no** | - | - | - | - | - | **no** |
| Jamba Juice smoothie | yes | Jamba Juice, Razzmatazz Smoothie, Medium (`rst-61782`) | 1 | 10 | 10/15 | serving | Jamba Juice, Razzmatazz Smoothie, Medium |
| 7-Eleven Slurpee | yes | 7-Eleven, Pina Colada Slurpee (`rst-170038`) | 1 | 10 | 10/15 | fl oz, serving | 7-Eleven, Pina Colada Slurpee |
| Wawa hoagie | yes | Wawa, Roasted Chicken Hoagie, Shorti (`rst-161150`) | 1 | 10 | 10/15 | serving | Wawa, Roasted Chicken Hoagie, Shorti |
| Costco food court hot dog | **no** | - | - | - | - | - | **no** |
| Cava bowl | **no** | - | - | - | - | - | **no** |
| Sweetgreen Kale Caesar | **no** | - | - | - | - | - | **no** |
| Shake Shack crinkle cut fries | **no** | - | - | - | - | - | **no** |
| Jollibee Chickenjoy | **no** | - | - | - | - | - | **no** |
| Pret A Manger sandwich | **no** | - | - | - | - | - | **no** |
| Crumbl cookie | **no** | - | - | - | - | - | **no** |

### Dishes, unseen (60 of 71)

| Item | Found | Match | Rank | Nutrients | Label | Household unit | First look |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- |
| Beef pho | yes | Pho soup, with meat (`fdc-2707124`) | 2 | 47 | 13/15 | cup | Pho soup, with meat |
| Chicken adobo | **no** | - | - | - | - | - | **no** |
| Lumpia | yes | Ramar Foods, Chicken Lumpia Spring Rolls (`fdc-2425885`) | 1 | 14 | 14/15 | each | **no** |
| Pancit | **no** | - | - | - | - | - | **no** |
| Halo-halo | **no** | - | - | - | - | - | **no** |
| Carne asada | yes | On the Border, Carne Asada (`rst-154698`) | 1 | 7 | 7/15 | serving | On the Border, Carne Asada |
| Carnitas | yes | Chipotle, Carnitas (`rst-13033`) | 1 | 10 | 10/15 | serving | Chipotle, Carnitas |
| Chiles rellenos | yes | Cabo Classic, Chile Rellenos (`fdc-2703977`) | 1 | 18 | 15/15 | each | Cabo Classic, Chile Rellenos |
| Pozole | yes | Pozole soup (`fdc-2707129`) | 1 | 47 | 13/15 | cup | Pozole soup |
| Chilaquiles | yes | Chilaquiles (`fdc-2708505`) | 1 | 47 | 13/15 | cup | Chilaquiles |
| Churro | yes | Churros (`fdc-2708070`) | 1 | 47 | 13/15 | each | Churros |
| Tostada | yes | Chili's, Tostada, Beef (`rst-92183`) | 1 | 10 | 10/15 | serving | Taco Bell, Spicy Tostada |
| Ceviche | yes | Ceviche (`fdc-2706463`) | 1 | 47 | 13/15 | cup | Ceviche |
| Empanada | yes | Empanada (`fdc-2708709`) | 1 | 47 | 13/15 | each | Empanada |
| Arroz con pollo | yes | Chicken and rice, entree, Latino restaurant (`fdc-167659`) | 1 | 66 | 13/15 | cup | Chicken and rice, entree, Latino restaurant |
| Cuban sandwich | yes | Cuban sandwich (`fdc-2706973`) | 1 | 47 | 13/15 | each | Cuban sandwich |
| Jerk chicken | **no** | - | - | - | - | - | **no** |
| Fried plantains | yes | Plantains, green, fried (`fdc-168199`) | 1 | 46 | 12/15 | cup, slice | Plantains, green, fried |
| Rice and beans | yes | Wawa, Rice & Beans, Medium (`rst-160796`) | 1 | 10 | 10/15 | serving | Beans and brown rice |
| Jollof rice | yes | Ayo, Jollof Rice (`fdc-2423738`) | 1 | 14 | 14/15 | serving | **no** |
| Roti or chapati | yes | Roti or chapati (`fdc-2707713`) | 1 | 47 | 13/15 | each | Chapati or roti, plain |
| Dosa | yes | Dosa, plain (`fdc-2708347`) | 1 | 47 | 13/15 | each | Dosa, plain |
| Idli | yes | Idli (`fdc-2708346`) | 1 | 47 | 13/15 | each | Idli |
| Palak paneer | yes | Palak Paneer (`fdc-2709631`) | 1 | 47 | 13/15 | cup | Palak Paneer |
| Aloo gobi | **no** | - | - | - | - | - | **no** |
| Tandoori chicken | **no** | - | - | - | - | - | **no** |
| Raita | yes | Prayani, Yogurt Raita, Mild (`fdc-1920056`) | 1 | 13 | 12/15 | tbsp | **no** |
| Pakora | yes | Pakora (`fdc-2710066`) | 1 | 47 | 13/15 | each | Pakora |
| Tabbouleh | yes | Tabbouleh (`fdc-2709131`) | 1 | 47 | 13/15 | cup | Tabbouleh |
| Baba ganoush | yes | Mamnoon, Baba Ganoush, smoked eggplant dip (`fdc-2553823`) | 2 | 14 | 14/15 | tbsp | **no** |
| Moussaka | yes | Cedarlane, Eggplant Moussaka (`fdc-2433277`) | 1 | 14 | 14/15 | serving | **no** |
| Spanakopita | yes | Spanakopita (`fdc-2708729`) | 1 | 47 | 13/15 | each, cup | Spanakopita |
| Stuffed grape leaves | yes | Grape leaves stuffed with rice (`fdc-2709064`) | 1 | 47 | 13/15 | each | Grape leaves stuffed with rice |
| Pierogi | yes | Pierogi (`fdc-2708720`) | 1 | 47 | 13/15 | each | Pierogi |
| Goulash | yes | Lunds & Byerlys, Goulash (`fdc-2617470`) | 1 | 14 | 12/15 | serving | Lunds & Byerlys, Goulash |
| Swedish meatballs | yes | Meatballs, Swedish, in gravy, with noodles, diet frozen meal (`fdc-2707103`) | 1 | 47 | 13/15 | each, serving | Meatballs, Swedish, in gravy, with noodles, diet frozen meal |
| Chicken cordon bleu | yes | Chicken or turkey cordon bleu (`fdc-2706441`) | 1 | 47 | 13/15 | each | Chicken or turkey cordon bleu |
| Shrimp and grits | yes | Harris Teeter, Shrimp and Grits (`fdc-2120942`) | 1 | 13 | 12/15 | cup | **no** |
| Biscuits and gravy | yes | Dairy Queen, Biscuits & Gravy (`rst-4364`) | 1 | 10 | 10/15 | serving | **no** |
| Collard greens, cooked | yes | Collard greens, boiled (`fdc-170407`) | 2 | 69 | 14/15 | cup | **no** |
| Cornbread | yes | Cornbread (`fdc-2707813`) | 1 | 47 | 13/15 | each | Cornbread, made from home recipe |
| Macaroni salad | yes | Wawa, Macaroni Salad (`rst-161000`) | 1 | 10 | 10/15 | serving | Wawa, Macaroni Salad |
| Sloppy joe | yes | Sloppy joe sandwich, on white bun (`fdc-2706883`) | 2 | 47 | 13/15 | each | Sloppy joe sandwich, on white bun |
| Philly cheesesteak | yes | Subway, Big Philly Cheesesteak, 6 in (`rst-134666`) | 1 | 10 | 10/15 | serving | Sonic, Philly Cheesesteak Sandwich |
| Reuben sandwich | yes | Reuben sandwich (`fdc-2706952`) | 1 | 47 | 13/15 | each | Reuben sandwich |
| Club sandwich | yes | Denny's, Club Sandwich (`rst-14741`) | 1 | 10 | 10/15 | serving | Denny's, Club Sandwich |
| Lobster roll | yes | Bonefish Grill, Lobster Roll, Regional (`rst-170763`) | 1 | 10 | 10/15 | serving | The Capital Grille, Maine Lobster Roll |
| Cobb salad | yes | Chick-fil-A, Cobb Salad (`rst-150775`) | 2 | 10 | 10/15 | serving | Chick-fil-A, Cobb Salad |
| Caprese salad | yes | Red Lobster, Tomato Mozzarella Caprese Side Salad (`rst-156241`) | 1 | 10 | 10/15 | serving | Red Lobster, Tomato Mozzarella Caprese Side Salad |
| Pasta carbonara | **no** | - | - | - | - | - | **no** |
| Chicken Marsala | yes | Olive Garden, Chicken Marsala, Dinner (`rst-19750`) | 1 | 10 | 10/15 | serving | Romano's Macaroni Grill, Chicken Marsala |
| Shrimp scampi | yes | Shrimp scampi (`fdc-2706458`) | 1 | 47 | 13/15 | cup, each | Shrimp scampi |
| Egg foo young | yes | Egg foo yung (`fdc-2707193`) | 1 | 47 | 13/15 | each, serving, cup | **no** |
| Moo shu pork | yes | Moo Shu pork, without Chinese pancake (`fdc-2706764`) | 1 | 47 | 13/15 | cup | Moo Shu pork, without Chinese pancake |
| Hot and sour soup | yes | Soup, hot and sour (`fdc-2707136`) | 1 | 47 | 13/15 | cup | Soup, hot and sour |
| Congee | yes | Congee (`fdc-2708418`) | 1 | 47 | 13/15 | cup | Congee |
| Mapo tofu | **no** | - | - | - | - | - | **no** |
| Crab rangoon | yes | Phillips, Crab Rangoon (`fdc-2614282`) | 1 | 14 | 12/15 | each | **no** |
| Shrimp tempura | **no** | - | - | - | - | - | **no** |
| Udon noodle soup | yes | P.F. Chang's, Tokyo Udon Noodle Bowl with Chicken (`rst-175344`) | 1 | 10 | 10/15 | serving | Annie Chun's, Japanese-Style Udon Soup Bowl |
| Yakisoba | yes | Maruchan, Korean BBQ Japanese Home Style Yakisoba Noodles (`fdc-2654009`) | 1 | 15 | 15/15 | serving | Maruchan, Korean BBQ Japanese Home Style Yakisoba Noodles |
| Chicken katsu | **no** | - | - | - | - | - | **no** |
| Japchae | yes | Signature Select, Japchae (`fdc-2144382`) | 1 | 15 | 15/15 | serving | **no** |
| Tteokbokki | yes | Dukboki or Tteokbokki, Korean (`fdc-2708957`) | 1 | 47 | 13/15 | cup | Dukboki or Tteokbokki, Korean |
| Chicken satay | **no** | - | - | - | - | - | **no** |
| Fresh summer roll | yes | P.F. Chang's, Saigon Summer Rolls (`rst-123153`) | 1 | 10 | 10/15 | serving | **no** |
| Eggs Benedict | yes | Egg, Benedict (`fdc-2707180`) | 1 | 47 | 13/15 | each | Egg, Benedict |
| Shakshuka | yes | Healthy Choice, Egg White Shakshuka with Roasted Red Pepper (`fdc-2623334`) | 1 | 19 | 15/15 | serving | **no** |
| Chicken noodle casserole or tuna noodle casserole | yes | Tuna noodle casserole with mushroom sauce (`fdc-2706571`) | 1 | 47 | 13/15 | cup | Tuna noodle casserole with mushroom sauce |
| Pot roast with vegetables | yes | IHOP, Pot Roast (`rst-96253`) | 3 | 10 | 10/15 | serving | IHOP, Pot Roast |
| Ratatouille | yes | Ratatouille (`fdc-2710028`) | 1 | 47 | 13/15 | cup | Ratatouille |

### Packaged products, unseen (51 of 53)

| Item | Found | Match | Rank | Nutrients | Label | Household unit | First look |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- |
| Tostitos Scoops | yes | Tostitos, Baked Scoops! Tortilla Chips Regular (`fdc-2754081`) | 1 | 16 | 14/15 | each | Tostitos, Baked Scoops! Tortilla Chips Regular |
| Fritos Original corn chips | yes | Fritos, The Original Corn Chips (`fdc-2658172`) | 1 | 14 | 14/15 | each | Fritos, The Original Corn Chips |
| SunChips Harvest Cheddar | yes | Firehouse Subs, Sunchips Harvest Cheddar (`rst-127450`) | 1 | 9 | 9/15 | serving | Firehouse Subs, Sunchips Harvest Cheddar |
| Smartfood white cheddar popcorn | yes | Smartfood, White Cheddar Popcorn (`fdc-2672289`) | 1 | 14 | 14/15 | serving | Smartfood, White Cheddar Popcorn |
| Ruffles Cheddar & Sour Cream | yes | Ruffles, Cheddar & Sour Cream Potato Chips (`fdc-2672098`) | 1 | 15 | 14/15 | each | Ruffles, Cheddar & Sour Cream Potato Chips |
| Takis Fuego | yes | Takis, Fuego Hot Chili Pepper & Lime Tortilla Chips (`fdc-2603385`) | 1 | 17 | 15/15 | serving | **no** |
| Chex Mix Traditional | yes | Snack mix, plain (Chex Mix) (`fdc-2708291`) | 3 | 47 | 13/15 | cup, serving | Snack mix, plain (Chex Mix) |
| Milky Way | yes | Milky Way Bar (`fdc-168756`) | 2 | 51 | 14/15 | bar, each | Milky Way Bar |
| Butterfinger | yes | Butterfinger, Minis Bar (`fdc-2571817`) | 1 | 15 | 15/15 | bar, each | Butterfinger, Minis Bar |
| Sour Patch Kids | yes | Sour Patch Kids, Soft & Chewy Candy (`fdc-2680375`) | 2 | 7 | 7/15 | each | Sour Patch Kids, Soft & Chewy Candy |
| Haribo Goldbears | yes | Haribo, Goldbears Gummi Candy (`fdc-2642057`) | 1 | 7 | 7/15 | each | Haribo, Goldbears Gummi Candy |
| Nutella | yes | Nutella, Hazelnut Spread with Cocoa (`fdc-2668218`) | 2 | 15 | 15/15 | tbsp | Nutella, Hazelnut Spread with Cocoa |
| Smucker's Uncrustables, grape | yes | Smucker's, Uncrustables Peanut Butter & Grape Jelly Sandwich (`fdc-2769272`) | 1 | 15 | 15/15 | each | **no** |
| Larabar | yes | Larabar, Protein Cinnamon Nut Bars (`fdc-2772247`) | 1 | 15 | 15/15 | bar | Larabar, Protein Cinnamon Nut Bars |
| Luna bar | yes | Luna Bar, Nutz Over Chocolate (`fdc-174787`) | 1 | 80 | 14/15 | bar | Luna Bar, Nutz Over Chocolate |
| Perfect Bar | yes | Perfect Bar, Chocolate Mint Bars (`fdc-2664756`) | 1 | 25 | 15/15 | bar | Perfect Bar, Chocolate Mint Bars |
| Siggi's skyr | yes | Siggi's, Plain Icelandic Skyr Strained Lowfat Yogurt (`fdc-2384986`) | 1 | 14 | 14/15 | serving | Siggi's, Plain Icelandic Skyr Strained Lowfat Yogurt |
| Stonyfield organic yogurt | yes | Stonyfield, Blueberry Organic Nonfat Yogurt (`fdc-2541359`) | 1 | 15 | 15/15 | each | Stonyfield, Blueberry Organic Nonfat Yogurt |
| Lactaid milk | yes | Lactaid, Milk (`fdc-2630156`) | 1 | 19 | 15/15 | cup | Lactaid, Milk |
| Sargento string cheese | yes | Sargento, String Cheese Snacks (`fdc-2657544`) | 1 | 15 | 15/15 | each | Sargento, String Cheese Snacks |
| The Laughing Cow cheese wedge | yes | The Laughing Cow, Creamy Light Spreadable Cheese Wedges (`fdc-2655933`) | 1 | 16 | 15/15 | each | The Laughing Cow, Creamy Light Spreadable Cheese Wedges |
| Land O'Lakes butter | yes | Land O'Lakes, Unsalted Butter (`fdc-2658385`) | 1 | 8 | 7/15 | tbsp | **no** |
| I Can't Believe It's Not Butter | yes | I Can't Believe It's Not Butter!, !, 45% Vegetable Oil Spread, It's Vegan (`fdc-2632600`) | 1 | 10 | 7/15 | tbsp | I Can't Believe It's Not Butter!, !, 45% Vegetable Oil Spread, It's Vegan |
| Califia Farms almond milk | yes | Califia Farms, Unsweetened Almondmilk (`fdc-2450904`) | 1 | 14 | 14/15 | **none** | Califia Farms, Unsweetened Almondmilk |
| Snapple peach tea | yes | Snapple, Peach Tea (`fdc-2546520`) | 1 | 7 | 7/15 | fl oz | Snapple, Peach Tea |
| AriZona green tea | **no** | - | - | - | - | - | **no** |
| Vitaminwater | yes | Vitaminwater, Nutrient Enhanced Water Beverage, Aai Blueberry, Pomegranate (`fdc-2624051`) | 1 | 15 | 7/15 | bottle, fl oz | Vitaminwater, Nutrient Enhanced Water Beverage, Aai Blueberry, Pomegranate |
| Powerade | yes | Powerade, Zero, Mixed Berry (`fdc-174113`) | 1 | 48 | 13/15 | fl oz | Powerade, Zero, Mixed Berry |
| Celsius energy drink | yes | Celsius, Sparkling Orange Energy Drink (`fdc-2592321`) | 1 | 14 | 6/15 | fl oz | Celsius, Sparkling Orange Energy Drink |
| Olipop | yes | Olipop, Tropical Punch Soda (`fdc-2643145`) | 1 | 8 | 8/15 | can, fl oz | Olipop, Tropical Punch Soda |
| White Claw | yes | White Claw, Mango Hard Seltzer (`fdc-2171986`) | 1 | 7 | 7/15 | fl oz | **no** |
| Boost nutrition drink | yes | Boost, Complete Nutritional Drink, Very Vanilla (`fdc-2490415`) | 1 | 29 | 14/15 | bottle, fl oz | Boost, Complete Nutritional Drink, Very Vanilla |
| Muscle Milk | yes | Muscle Milk (`fdc-174814`) | 1 | 50 | 14/15 | fl oz | Muscle Milk, Protein Shake, Chocolate |
| Stouffer's lasagna | **no** | - | - | - | - | - | **no** |
| Marie Callender's chicken pot pie | yes | Marie Callender's, Chicken Pot Pie, Frozen Meal (`fdc-2778814`) | 2 | 18 | 14/15 | serving | Marie Callender's, Chicken Pot Pie, Frozen Meal |
| Totino's Pizza Rolls | yes | Totino's, Pepperoni Pizza Rolls (`fdc-2679201`) | 1 | 14 | 12/15 | each | Totino's, Pepperoni Pizza Rolls |
| Red Baron pepperoni pizza | yes | Red Baron, Pepperoni Pizza (`fdc-2569002`) | 1 | 15 | 15/15 | each | Red Baron, Pepperoni Pizza |
| Bagel Bites | yes | Bagel Bites, Three Cheese Pizza Snacks! (`fdc-2567395`) | 1 | 15 | 15/15 | each | Bagel Bites, Three Cheese Pizza Snacks! |
| MorningStar Farms veggie sausage | yes | MorningStar Farms, Veggie Breakfast Sausage Links (`fdc-2777862`) | 1 | 22 | 15/15 | each | **no** |
| Gardein crispy tenders | yes | Gardein, Ultimate Plant-Based Chick'n Tenders (`fdc-2663764`) | 1 | 15 | 15/15 | each | **no** |
| Ore-Ida tater tots | yes | Ore-Ida, Golden Tater Tots Seasoned Shredded Potatoes (`fdc-2673906`) | 1 | 15 | 15/15 | each | Ore-Ida, Golden Tater Tots Seasoned Shredded Potatoes |
| Bush's baked beans | yes | Bush's Best, Baked Beans (`fdc-2601077`) | 1 | 15 | 15/15 | **none** | Bush's Best, Baked Beans |
| Sweet Baby Ray's barbecue sauce | yes | Sweet Baby Ray's, Sweet Vidalia Onion Barbecue Sauce (`fdc-2657752`) | 1 | 15 | 15/15 | tbsp | Sweet Baby Ray's, Sweet Vidalia Onion Barbecue Sauce |
| Huy Fong sriracha | yes | Huy Fong Foods, Sriracha Hot Chili Sauce (`fdc-2595020`) | 1 | 15 | 15/15 | tsp | Huy Fong Foods, Sriracha Hot Chili Sauce |
| Jimmy Dean sausage egg and cheese croissant | yes | Jimmy Dean, Sausage, Egg & Cheese Croissant Sandwich (`fdc-2623954`) | 1 | 15 | 15/15 | each | **no** |
| Hormel chili with beans | yes | Hormel, Chili with Beans (`fdc-2619134`) | 1 | 14 | 12/15 | cup | **no** |
| Spam | yes | Spam (`fdc-2706211`) | 1 | 47 | 13/15 | slice | Spam |
| Maruchan ramen noodle soup | yes | Maruchan, Ramen Noodle Soup, Chicken (`fdc-2032433`) | 1 | 12 | 11/15 | each | Maruchan, Ramen Noodle Soup, Chicken |
| Velveeta Shells & Cheese | yes | Velveeta, Original Shells & Cheese (`fdc-2614593`) | 1 | 14 | 12/15 | serving | Velveeta, Original Shells & Cheese |
| King's Hawaiian rolls | yes | King's Hawaiian, Hawaiian Sweet Rolls, Original (`fdc-2657279`) | 1 | 15 | 15/15 | each | King's Hawaiian, Hawaiian Sweet Rolls, Original |
| Ball Park beef franks | yes | Ball Park, Beef Franks (`fdc-2772158`) | 1 | 16 | 15/15 | **none** | Ball Park, Beef Franks |
| Boar's Head turkey breast | yes | Boar's Head, Smoked Turkey Breast (`fdc-2641765`) | 1 | 13 | 11/15 | serving | Boar's Head, Smoked Turkey Breast |
| Bisquick | yes | Bisquick, Original Pancake & Baking Mix (`fdc-2776929`) | 1 | 15 | 15/15 | **none** | Bisquick, Original Pancake & Baking Mix |
