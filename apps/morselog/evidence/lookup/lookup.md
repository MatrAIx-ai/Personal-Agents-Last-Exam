# Is the food catalog complete enough? A lookup of 604 everyday items

Written by `tools/lookup-sample.cjs` (do not edit by hand); `node tools/lookup-sample.cjs --check` repeats it.

The list holds foods, dishes, drinks, restaurant items and packaged products that people log, in 20 groups. It was written from general knowledge, not from the catalog, and nothing was collected from Cronometer. Each item is typed into the App's own search (`morselog.foods.search`, catalog only). **Found** means that the item itself is on the first page of 20 results: a similar food, another flavour of the product or a sauce named after the dish does not count (where the item is only a brand, any product of that line does). The match shown is the highest-ranked one that offers a household unit for the item, or the highest-ranked one when none does.

## Result

- **558 of 604 items found (92.4%)**, 545 of them with the first wording and 502 in the top three results.
- **537 of the 558 found (96.2%) can be logged in the household unit a person would use** (a cup, a slice, one item, a can). Grams, ounces, kilograms and pounds work for every food.
- The matched foods report 42.6 of the App's 94 nutrients on average, and 13.1 of the 15 a US Nutrition Facts label must list (21 CFR 101.9). A nutrient the source does not report is shown as unknown, never as 0.
- Matches come from Foundation Foods 10, SR Legacy 118, Survey (FNDDS) 298, Branded Foods 132.

### Two measurements

The list was looked up twice, with the same items and the same judging rules (SHA-256 `fac9a0b67bf4cb19...` both times). After the first measurement, products that many people know (chosen by how common the brand is) were added to the catalog: 366 of the 397 in `tools/known-products.txt` have a usable label record. Also, where two releases hold a food of the same name the record with household portions is now kept. **So the second figure is partly the result of the first: it shows what the catalog holds now, not how a catalog that never saw this list would do.** The first figure is that estimate.

After the final lookup every match was read again. 5 items had matched another product of the same name (Champagne: a seltzer with champagne flavour; Barilla spaghetti: protein spaghetti; Amy's bean and cheese burrito: the one with rice; Skittles: cotton candy; Red Bull: the sugar-free kind). Those foods were struck out: 2 of the items count as not found, and the others match a lower result.

| Measurement | Catalog | Foods | Found | Share | With the household unit |
| :--- | :--- | ---: | ---: | ---: | ---: |
| First (2026-12-23) | `30d6d34dd5df...` | 18,770 | 528 | 87.4% | 510 (96.6%) |
| Final | `b3f4b6ec80df...` | 18,770 | 558 | 92.4% | 537 (96.2%) |

Found only in the final catalog (31): Beyond Burger, Impossible Burger, Everything bagel, Special K, Rice Krispies, Cinnamon Toast Crunch, Risotto, Dunkin' iced coffee, LaCroix, Mountain Dew, SkinnyPop popcorn, KIND bar, dark chocolate nuts & sea salt, Quest protein bar, Nature Valley crunchy oats 'n honey, Pop-Tarts strawberry, Fage Total 0%, Oikos Triple Zero, Oatly oat milk, Babybel cheese, Heinz ketchup, Hellmann's mayonnaise, Rao's marinara, Barilla spaghetti, Tyson chicken nuggets, StarKist chunk light tuna, Healthy Choice Power Bowl, Haagen-Dazs vanilla, Tropicana orange juice, Good Culture cottage cheese, Kirkland Signature protein bar, Siete tortilla chips. Found only in the first (1): Overnight oats.

### Final catalog by group

| Group | Items | Found | Share | With the household unit | Nutrients (mean of 94) | Label nutrients (mean of 15) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fruit | 32 | 32 | 100% | 32 | 52.2 | 13.2 |
| Vegetables | 41 | 41 | 100% | 38 | 54.5 | 13.1 |
| Beans, soy and plant protein | 15 | 15 | 100% | 15 | 42.3 | 13.3 |
| Grains, rice and pasta | 20 | 19 | 95% | 15 | 47.2 | 12.9 |
| Bread and bakery | 27 | 27 | 100% | 27 | 47.8 | 13.1 |
| Breakfast cereal | 16 | 16 | 100% | 10 | 31.4 | 14.2 |
| Dairy and eggs | 32 | 32 | 100% | 32 | 49.5 | 13.2 |
| Meat and poultry | 26 | 26 | 100% | 26 | 48 | 13.1 |
| Deli meats and sausages | 12 | 12 | 100% | 12 | 49.2 | 12.9 |
| Fish and seafood | 16 | 16 | 100% | 16 | 40.9 | 13.1 |
| Nuts, seeds and nut butters | 16 | 16 | 100% | 16 | 49.1 | 12.8 |
| Oils, dressings and spreads | 16 | 16 | 100% | 16 | 44.4 | 12.9 |
| Sauces, condiments and baking | 23 | 23 | 100% | 23 | 50.6 | 13.3 |
| Snacks | 18 | 17 | 94.4% | 17 | 39.6 | 12.7 |
| Sweets and desserts | 23 | 23 | 100% | 23 | 44.6 | 13.1 |
| Soups and stews | 15 | 15 | 100% | 15 | 40.1 | 13.4 |
| Dishes | 87 | 75 | 86.2% | 72 | 44.7 | 13.1 |
| Restaurant and fast food | 48 | 26 | 54.2% | 26 | 51.9 | 12.6 |
| Drinks | 44 | 41 | 93.2% | 40 | 33.1 | 11.6 |
| Packaged products | 77 | 70 | 90.9% | 66 | 20.2 | 13.9 |
| **All** | 604 | 558 | 92.4% | 537 | 42.6 | 13.1 |

## Gaps

### Not in the catalog (46)

The last column is what the search offers for the same words, or for the words after the brand; it is a stand-in, not a match.

| Group | Item | Typed | Nearest result |
| :--- | :--- | :--- | :--- |
| Grains, rice and pasta | Polenta | polenta | none |
| Snacks | Veggie straws | veggie straws | Simple Truth, Apple Strawberry Beet with Chia Flavored Fruit & Veggie Bites |
| Dishes | Dim sum, shumai | shumai | none |
| Dishes | Butter chicken | butter chicken | Sharwood's, Butter Chicken Extra Mild Simmer Sauce |
| Dishes | Chana masala | chana masala | SMART SOUP, Indian Bean Masala |
| Dishes | Sashimi | sashimi | none |
| Dishes | Korean BBQ beef, bulgogi | bulgogi | Mikee, Bulgogi - Ribeye Authentic Korean BBQ Sauce |
| Dishes | Banh mi | banh mi | Mi Pueblo, 107 Oz Nacho Cheese Sauce |
| Dishes | Shawarma | shawarma | none |
| Dishes | Poke bowl | poke bowl | Bowl & Basket, California Golden Raisins 15oz Box |
| Dishes | Fish and chips | fish and chips | Cookie, chocolate chip sandwich |
| Dishes | Avocado toast | avocado toast | Crunchmaster, Ultimate Everything Avocado Toast Crunchy, Baked Rice Crackers |
| Dishes | Acai bowl | acai bowl | Bowl & Basket, California Golden Raisins 15oz Box |
| Dishes | Overnight oats | overnight oats | Oats, puffed |
| Restaurant and fast food | Wendy's chili | wendy's chili | Wendy's, Chili No Beans, 33g Protein Per Serving, Canned Chili, 15 oz. Can |
| Restaurant and fast food | Chick-fil-A nuggets | chick-fil-a nuggets | Nugget, Hardwood Smoked Honey Cured Center Cut Bacon-Layered-Fresh Packed 20/22 15# |
| Restaurant and fast food | Popeyes chicken sandwich | popeyes chicken sandwich | Original Philly, Chicken Sandwich Slices |
| Restaurant and fast food | Chipotle chicken burrito bowl | chipotle burrito bowl | Burrito bowl, NFS |
| Restaurant and fast food | Chipotle chips and guacamole | chipotle guacamole | Guacamole, NFS |
| Restaurant and fast food | Subway Italian B.M.T. | subway b.m.t. | none |
| Restaurant and fast food | Starbucks Caffe Latte | starbucks caffe latte | Coffee, Latte, decaffeinated |
| Restaurant and fast food | Starbucks Frappuccino | starbucks frappuccino | none |
| Restaurant and fast food | Starbucks egg bites | starbucks egg bites | Shoprite, Three Cheese Egg Bites |
| Restaurant and fast food | Dunkin' glazed donut | dunkin glazed donut | Mrs. Butterworth's, Dunkin' Glazed Donut Flavored Pancake Syrup Breakfast Topping, 24 fl. oz. |
| Restaurant and fast food | Panera Mac & Cheese | panera mac & cheese | Harris Teeter, Mac & Cheese |
| Restaurant and fast food | In-N-Out Double-Double | double-double | Double cheeseburger (McDonalds) |
| Restaurant and fast food | Five Guys cheeseburger | five guys cheeseburger | Cheeseburger, NFS |
| Restaurant and fast food | Shake Shack ShackBurger | shackburger | none |
| Restaurant and fast food | Panda Express orange chicken | panda express orange chicken | Orange chicken |
| Restaurant and fast food | Olive Garden breadstick | olive garden breadstick | Breadsticks, NFS |
| Restaurant and fast food | Olive Garden chicken Alfredo | olive garden alfredo | Alfredo sauce |
| Restaurant and fast food | Denny's Grand Slam breakfast | denny's grand slam | none |
| Restaurant and fast food | IHOP pancakes | ihop pancakes | Pancakes, NFS |
| Restaurant and fast food | Cheesecake Factory cheesecake | cheesecake factory cheesecake | Cheesecake, fruit |
| Restaurant and fast food | Dairy Queen Blizzard | dairy queen blizzard | none |
| Restaurant and fast food | Sweetgreen Harvest Bowl | sweetgreen harvest bowl | Bowl & Basket, California Golden Raisins 15oz Box |
| Drinks | Dr Pepper | dr pepper | Dr Pepper, Dark Berry Soda |
| Drinks | IPA | ipa | Beverages, water, tap, municipal |
| Drinks | Champagne | champagne | Champagne punch |
| Packaged products | Lay's Classic potato chips | lay's classic | Lay's, Classic Potato Chips |
| Packaged products | Fairlife milk | fairlife | Fairlife, Rich Chocolate Ultra-Filtered Milk |
| Packaged products | Hidden Valley ranch | hidden valley ranch | Hidden Valley, Simply Ranch Dressing, Classic Ranch |
| Packaged products | Ezekiel bread | ezekiel bread | Bread, egg |
| Packaged products | Amy's bean and cheese burrito | amy's burrito | Amy's, Bean, Rice & Cheese Burrito |
| Packaged products | Optimum Nutrition Gold Standard whey | optimum nutrition whey | Nutritional powder mix (EAS Whey Protein Powder) |
| Packaged products | Trader Joe's Mandarin Orange Chicken | trader joe's orange chicken | Orange chicken |

### Found, but without the household unit (21)

| Item | Match | Unit wanted | Units offered |
| :--- | :--- | :--- | :--- |
| Red bell pepper | Peppers, bell, red, raw (`fdc-2258590`) | each or cup | mass units only |
| Celery | Celery, raw (`fdc-2346405`) | each or cup | mass units only |
| Bok choy | Cabbage, bok choy, raw (`fdc-2685572`) | cup | mass units only |
| Farro | Farro, pearled, dry, raw (`fdc-2710828`) | cup | mass units only |
| Steel cut oats | Bob's Red Mill, Organic Gluten Free Steel Cut Oats (`fdc-2671896`) | cup | serving |
| Almond flour | Flour, almond (`fdc-2261420`) | cup | mass units only |
| Cornstarch | Cornstarch (`fdc-169698`) | tbsp | cup |
| Honey Nut Cheerios | Cheerios, Honey Nut Cheerios Gluten Free Breakfast Cereal Giant Size (`fdc-2777520`) | cup | serving |
| Special K | Kellogg's, Special K Cereal.62oz (`fdc-2720936`) | cup | container |
| Rice Krispies | Kellogg's, Rice Krispies Cereal.62oz (`fdc-2735979`) | cup | container |
| Froot Loops | Froot Loops, Fruit Sweetened Multigrain Cereal (`fdc-2658215`) | cup | serving |
| Cinnamon Toast Crunch | Cinnamon Toast Crunch, Cinnamon Crispy, Sweetened Whole Wheat & Rice Cereal (`fdc-2654611`) | cup | pouch |
| Frosted Mini-Wheats | Kellogg's, Mini-Wheats Cereal Frosted (`fdc-2662564`) | cup | container |
| Spaghetti with meat sauce | Spaghetti with meat sauce, frozen entree (`fdc-172089`) | cup | serving |
| Risotto | Bertolli, Three Cheese Risotto White Rice in A Creamy Cheese Sauce Sides (`fdc-2600604`) | cup | package |
| Buffalo wings | Tgi Fridays, Buffalo Style Chicken Wings (`fdc-2615803`) | each | 3 oz, edible portion |
| Mountain Dew | Mountain Dew, Real Sugar Soda (`fdc-2493850`) | can or fl oz | bottle |
| SkinnyPop popcorn | Skinnypop, Popcorn (`fdc-2628454`) | cup | package |
| Pop-Tarts strawberry | Kellogg's Pop-Tarts, Frosted Strawberry (`fdc-2649699`) | each | pouch |
| Rao's marinara | Rao's, Marinara Sauce (`fdc-2603273`) | cup | serving |
| Good Culture cottage cheese | Good Culture, Cottage Cheese (`fdc-2665020`) | cup | serving |

### Nutrients the matched foods do not report

Label nutrients, by the number of the 558 matched foods that lack them: Added Sugars 465, Trans-Fats 355, Vitamin D 78, Potassium 30, Fiber 29, Cholesterol 27, Sugars 26, Saturated 19, Iron 16, Calcium 15. Survey (FNDDS) foods report no trans fat or added sugars; those two come from the label records and part of SR Legacy.

All 94 nutrients, by the share of matched foods that report them:

| Share | Nutrients |
| :--- | :--- |
| 90% or more | Energy, Carbs, Fiber, Sugars, Fat, Saturated, Cholesterol, Protein, Calcium, Iron, Potassium, Sodium |
| 50% to 90% | Alcohol, Caffeine, Water, Monounsaturated, Polyunsaturated, Omega-3, ALA, DHA, EPA, Omega-6, AA, LA, B1 (Thiamin), B2 (Riboflavin), B3 (Niacin), B6 (Pyridoxine), B12 (Cobalamin), Choline, Folate, Vitamin A, Alpha-carotene, Beta-carotene, Beta-cryptoxanthin, Lutein+Zeaxanthin, Lycopene, Retinol, Vitamin C, Vitamin D, Vitamin E, Vitamin K, Copper, Magnesium, Phosphorus, Selenium, Zinc |
| 10% to 50% | Ash, Fructose, Galactose, Glucose, Lactose, Maltose, Sucrose, Added Sugars, Trans-Fats, Alanine, Arginine, Aspartic acid, Cystine, Glutamic acid, Glycine, Histidine, Isoleucine, Leucine, Lysine, Methionine, Phenylalanine, Proline, Serine, Threonine, Tryptophan, Tyrosine, Valine, B5 (Pantothenic Acid), Beta Tocopherol, Delta Tocopherol, Gamma Tocopherol, Manganese |
| under 10% | Insoluble Fiber, Soluble Fiber, Starch, Sugar Alcohol, Phytosterol, Hydroxyproline, Biotin, Chromium, Fluoride, Iodine, Molybdenum |
| none of them | Beta-Hydroxybutyrate, Oxalate, Phytate, Allulose |

## Every item

### Fruit (32 of 32)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Apple | yes | Apple, raw (`fdc-2709215`) | 1 | 47 | 13/15 | each |
| Banana | yes | Banana, raw (`fdc-2709224`) | 1 | 47 | 13/15 | each |
| Orange | yes | Orange, raw (`fdc-2709171`) | 1 | 47 | 13/15 | each |
| Clementine | yes | Clementine, raw (`fdc-2709164`) | 1 | 47 | 13/15 | each |
| Grapes | yes | Grapes, raw (`fdc-2709237`) | 1 | 47 | 13/15 | cup, each |
| Strawberries | yes | Strawberries, raw (`fdc-167762`) | 1 | 81 | 14/15 | cup, each |
| Blueberries | yes | Blueberries, raw (`fdc-171711`) | 1 | 79 | 14/15 | cup |
| Raspberries | yes | Raspberries, raw (`fdc-167755`) | 1 | 61 | 14/15 | cup |
| Blackberries | yes | Blackberries, raw (`fdc-173946`) | 1 | 61 | 14/15 | cup |
| Watermelon | yes | Watermelon, raw (`fdc-167765`) | 1 | 81 | 14/15 | cup |
| Cantaloupe | yes | Cantaloupe, raw (`fdc-2709226`) | 1 | 47 | 13/15 | cup, slice |
| Pineapple | yes | Pineapple, raw (`fdc-2709260`) | 1 | 47 | 13/15 | cup, slice |
| Mango | yes | Mango, raw (`fdc-2709242`) | 1 | 47 | 13/15 | cup, each |
| Peach | yes | Peach, raw (`fdc-2709249`) | 1 | 47 | 13/15 | each |
| Nectarine | yes | Nectarine, raw (`fdc-2709245`) | 1 | 47 | 13/15 | each |
| Plum | yes | Plum, raw (`fdc-2709265`) | 1 | 47 | 13/15 | each |
| Pear | yes | Pear, raw (`fdc-2709254`) | 1 | 47 | 13/15 | each |
| Cherries | yes | Cherries, raw (`fdc-2709231`) | 1 | 47 | 13/15 | cup, each |
| Kiwi | yes | Kiwi fruit, raw (`fdc-2709239`) | 1 | 47 | 13/15 | each |
| Avocado | yes | Avocados, raw, Florida (`fdc-171707`) | 3 | 65 | 14/15 | each, cup |
| Grapefruit | yes | Grapefruit, raw (`fdc-2709165`) | 1 | 47 | 13/15 | each |
| Lemon | yes | Lemon, raw (`fdc-2709168`) | 1 | 47 | 13/15 | each |
| Lime | yes | Lime, raw (`fdc-2709170`) | 1 | 47 | 13/15 | each |
| Papaya | yes | Papaya, raw (`fdc-2709246`) | 1 | 47 | 13/15 | cup, each |
| Pomegranate | yes | Pomegranate, raw (`fdc-2709267`) | 1 | 47 | 13/15 | cup, each |
| Dates | yes | Date (`fdc-2709203`) | 1 | 47 | 13/15 | each |
| Raisins | yes | Raisins (`fdc-2709212`) | 1 | 47 | 13/15 | cup, packet |
| Dried cranberries | yes | Cranberries, dried (`fdc-2709202`) | 1 | 47 | 13/15 | cup |
| Applesauce | yes | Applesauce, regular (`fdc-2709216`) | 1 | 47 | 13/15 | cup |
| Fruit cup, canned mixed fruit | yes | Fruit cocktail, canned, NFS (`fdc-2709289`) | 1 | 47 | 13/15 | cup |
| Coconut, shredded | yes | Nuts, coconut meat, dried (desiccated), sweetened, shredded (`fdc-168586`) | 2 | 68 | 13/15 | cup |
| Figs | yes | Fig, raw (`fdc-2709235`) | 1 | 47 | 13/15 | each |

### Vegetables (41 of 41)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Broccoli, cooked | yes | Broccoli, cooked, boiled, drained, with salt (`fdc-168510`) | 2 | 75 | 14/15 | cup |
| Broccoli, raw | yes | Broccoli, raw (`fdc-170379`) | 1 | 79 | 14/15 | cup |
| Carrots, raw | yes | Carrots, raw (`fdc-170393`) | 1 | 80 | 14/15 | each, cup |
| Baby carrots | yes | Carrots, baby, raw (`fdc-168568`) | 1 | 68 | 14/15 | each |
| Spinach, raw | yes | Spinach, raw (`fdc-168462`) | 1 | 79 | 14/15 | cup |
| Kale, raw | yes | Kale, raw (`fdc-168421`) | 1 | 78 | 14/15 | cup |
| Romaine lettuce | yes | Romaine lettuce, raw (`fdc-2709590`) | 1 | 47 | 13/15 | cup |
| Iceberg lettuce | yes | Lettuce, iceberg (includes crisphead types), raw (`fdc-169248`) | 2 | 79 | 14/15 | cup |
| Spring mix salad greens | yes | Mixed salad greens, raw (`fdc-2709792`) | 1 | 47 | 13/15 | cup |
| Tomato | yes | Tomatoes, raw (`fdc-2709719`) | 2 | 47 | 13/15 | each, slice |
| Cherry tomatoes | yes | Tomatoes, grape, raw (`fdc-321360`) | 1 | 31 | 9/15 | cup, each |
| Cucumber | yes | Cucumber, raw (`fdc-2709784`) | 1 | 47 | 13/15 | cup, each |
| Red bell pepper | yes | Peppers, bell, red, raw (`fdc-2258590`) | 5 | 24 | 9/15 | **none** |
| Jalapeno | yes | Peppers, jalapenos (`fdc-2710096`) | 15 | 47 | 13/15 | each |
| Onion | yes | Onions, raw (`fdc-170000`) | 1 | 81 | 14/15 | each, cup |
| Green onions | yes | Onions, green, raw (`fdc-2709794`) | 1 | 47 | 13/15 | each, cup |
| Garlic | yes | Garlic, raw (`fdc-169230`) | 1 | 69 | 14/15 | each, tsp |
| Mushrooms | yes | Mushrooms, raw (`fdc-2709793`) | 1 | 47 | 13/15 | cup |
| Zucchini | yes | Squash, zucchini, baby, raw (`fdc-168565`) | 6 | 53 | 13/15 | each |
| Cauliflower | yes | Cauliflower, raw (`fdc-169986`) | 1 | 80 | 14/15 | cup |
| Green beans | yes | Green beans, raw (`fdc-2709769`) | 1 | 47 | 13/15 | cup |
| Asparagus | yes | Asparagus, raw (`fdc-168389`) | 1 | 79 | 14/15 | each, cup |
| Brussels sprouts | yes | Brussels sprouts, raw (`fdc-170383`) | 1 | 69 | 14/15 | cup, each |
| Cabbage | yes | Cabbage, raw (`fdc-169975`) | 1 | 81 | 14/15 | cup |
| Celery | yes | Celery, raw (`fdc-2346405`) | 1 | 18 | 8/15 | **none** |
| Corn on the cob | yes | Best Choice, Corn on the Cob (`fdc-2654659`) | 1 | 15 | 15/15 | each |
| Sweet corn, canned | yes | Corn, canned, cooked with butter or margarine (`fdc-2709922`) | 2 | 47 | 13/15 | cup |
| Peas, frozen | yes | Green peas, frozen, cooked with oil (`fdc-2709968`) | 12 | 47 | 13/15 | cup |
| Edamame | yes | Edamame, cooked (`fdc-2707436`) | 1 | 47 | 13/15 | cup |
| Potato, baked | yes | Potato, baked, NFS (`fdc-2709383`) | 1 | 47 | 13/15 | each |
| Mashed potatoes | yes | Potato, mashed, NFS (`fdc-2709492`) | 1 | 47 | 13/15 | cup |
| Sweet potato, baked | yes | Sweet potato, baked, fat added (`fdc-2709700`) | 1 | 47 | 13/15 | each, cup |
| Butternut squash | yes | Squash, winter, butternut, raw (`fdc-169295`) | 7 | 74 | 14/15 | cup |
| Beets | yes | Beets, raw (`fdc-169145`) | 1 | 70 | 14/15 | cup, each |
| Eggplant | yes | Eggplant, raw (`fdc-169228`) | 1 | 73 | 14/15 | cup |
| Bok choy | yes | Cabbage, bok choy, raw (`fdc-2685572`) | 1 | 18 | 9/15 | **none** |
| Artichoke hearts | yes | Progresso, Marinated Artichoke Hearts (`fdc-2747079`) | 6 | 15 | 15/15 | each |
| Kimchi | yes | Kimchi (`fdc-2710077`) | 1 | 47 | 13/15 | cup |
| Sauerkraut | yes | Sauerkraut (`fdc-2709982`) | 1 | 47 | 13/15 | cup |
| Dill pickles | yes | Pickles, dill (`fdc-2710078`) | 1 | 47 | 13/15 | each, slice |
| Stir-fried vegetables, frozen mix | yes | Asian stir fry vegetables, cooked, fat added (`fdc-2710036`) | 2 | 47 | 13/15 | cup |

### Beans, soy and plant protein (15 of 15)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Black beans, canned | yes | Black beans, NFS (`fdc-2707359`) | 1 | 47 | 13/15 | cup |
| Chickpeas | yes | Chickpeas, NFS (`fdc-2707414`) | 1 | 47 | 13/15 | cup |
| Kidney beans | yes | Kidney beans, NFS (`fdc-2707379`) | 1 | 47 | 13/15 | cup |
| Pinto beans | yes | Pinto beans, NFS (`fdc-2707371`) | 1 | 47 | 13/15 | cup |
| Refried beans | yes | Refried beans (`fdc-2707396`) | 1 | 47 | 13/15 | cup |
| Baked beans | yes | Baked beans (`fdc-2707390`) | 1 | 47 | 13/15 | cup |
| Lentils, cooked | yes | Lentils, NFS (`fdc-2707423`) | 2 | 47 | 13/15 | cup |
| Tofu | yes | Tofu, hard, prepared with nigari (`fdc-174291`) | 4 | 51 | 13/15 | each |
| Tempeh | yes | Tempeh (`fdc-174272`) | 1 | 54 | 12/15 | cup |
| Seitan | yes | Sweet Earth, Traditional Seitan Slices (`fdc-2658596`) | 1 | 17 | 15/15 | serving |
| Hummus | yes | Hummus, plain (`fdc-2707402`) | 1 | 47 | 13/15 | tbsp |
| Falafel | yes | Falafel (`fdc-2707408`) | 1 | 47 | 13/15 | each |
| Beyond Burger | yes | Beyond Meat, Beyond Burger Plant-Based Patties (`fdc-2367272`) | 1 | 20 | 14/15 | each |
| Impossible Burger | yes | Impossible, Burger Patties Made From Plants (`fdc-2664240`) | 1 | 22 | 15/15 | each |
| Veggie burger | yes | Veggie burger, on bun (`fdc-2707481`) | 1 | 47 | 13/15 | each |

### Grains, rice and pasta (19 of 20)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| White rice, cooked | yes | Rice, white, cooked, no added fat (`fdc-2708408`) | 4 | 47 | 13/15 | cup |
| Brown rice, cooked | yes | Rice, brown, cooked, no added fat (`fdc-2708414`) | 4 | 47 | 13/15 | cup |
| Jasmine rice | yes | Ben's Original, Jasmine Rice (`fdc-2633893`) | 2 | 15 | 15/15 | cup |
| Quinoa, cooked | yes | Quinoa, cooked (`fdc-168917`) | 1 | 71 | 13/15 | cup |
| Couscous | yes | Couscous, cooked (`fdc-169700`) | 2 | 68 | 13/15 | cup |
| Farro | yes | Farro, pearled, dry, raw (`fdc-2710828`) | 1 | 21 | 9/15 | **none** |
| Oatmeal, cooked | yes | Oatmeal, regular or quick, made with water, fat added (`fdc-2708382`) | 11 | 47 | 13/15 | cup |
| Rolled oats, dry | yes | Bob's Red Mill, Organic Old Fashioned Rolled Oats (`fdc-2671798`) | 1 | 15 | 15/15 | cup |
| Steel cut oats | yes | Bob's Red Mill, Organic Gluten Free Steel Cut Oats (`fdc-2671896`) | 1 | 15 | 15/15 | **none** |
| Spaghetti, cooked | yes | Spaghetti, protein-fortified, cooked, enriched (n x 6.25) (`fdc-168934`) | 5 | 52 | 12/15 | cup |
| Whole wheat pasta | yes | Pasta, whole grain, cooked (`fdc-2708358`) | 1 | 47 | 13/15 | cup |
| Egg noodles | yes | Noodles, egg, enriched, cooked (`fdc-169732`) | 3 | 79 | 14/15 | cup |
| Ramen noodles, instant | yes | Soup, ramen noodles, water added (`fdc-2709152`) | 2 | 47 | 13/15 | cup, serving |
| Rice noodles | yes | Rice noodles, cooked (`fdc-168914`) | 2 | 68 | 13/15 | cup |
| Gluten-free pasta | yes | Pasta, gluten free (`fdc-2708359`) | 1 | 47 | 13/15 | cup |
| Grits | yes | Grits, NFS (`fdc-2708363`) | 1 | 47 | 13/15 | cup |
| Polenta | **no** | - | - | - | - | - |
| All-purpose flour | yes | Wheat flour, white, all-purpose, unenriched (`fdc-169761`) | 8 | 68 | 13/15 | cup |
| Almond flour | yes | Flour, almond (`fdc-2261420`) | 1 | 24 | 9/15 | **none** |
| Cornstarch | yes | Cornstarch (`fdc-169698`) | 1 | 71 | 13/15 | **none** |

### Bread and bakery (27 of 27)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| White bread | yes | Bread, white (`fdc-2707598`) | 1 | 47 | 13/15 | slice |
| Whole wheat bread | yes | Bread, whole wheat (`fdc-2707709`) | 1 | 47 | 13/15 | slice |
| Sourdough bread | yes | Bread, french or vienna (includes sourdough) (`fdc-172675`) | 1 | 61 | 14/15 | slice |
| Rye bread | yes | Bread, rye (`fdc-172684`) | 1 | 69 | 13/15 | slice |
| Multigrain bread | yes | Bread, multigrain (`fdc-2707777`) | 1 | 47 | 13/15 | slice |
| Gluten-free bread | yes | Bread, gluten free (`fdc-2707797`) | 1 | 47 | 13/15 | slice |
| Baguette | yes | Izzio, French Take & Bake Demi Baguette (`fdc-2660387`) | 1 | 15 | 15/15 | slice |
| Bagel | yes | Bagel (`fdc-2707684`) | 1 | 47 | 13/15 | each |
| Everything bagel | yes | Thomas', Everything Bagels (`fdc-2191638`) | 1 | 17 | 15/15 | each |
| English muffin | yes | English muffins, plain, enriched, without calcium propionate(includes sourdough) (`fdc-175063`) | 2 | 50 | 11/15 | each |
| Croissant | yes | Croissant (`fdc-2707678`) | 1 | 47 | 13/15 | each |
| Flour tortilla | yes | Tortilla, flour (`fdc-2707824`) | 1 | 47 | 13/15 | each |
| Corn tortilla | yes | Tortilla, corn (`fdc-2707823`) | 1 | 47 | 13/15 | each |
| Pita bread | yes | Bread, pita (`fdc-2707616`) | 1 | 47 | 13/15 | each |
| Naan | yes | Bread, naan (`fdc-2707613`) | 1 | 47 | 13/15 | each |
| Hamburger bun | yes | Roll, white, hamburger bun (`fdc-2707657`) | 1 | 47 | 13/15 | each |
| Hot dog bun | yes | Roll, white, hot dog bun (`fdc-2707656`) | 1 | 47 | 13/15 | each |
| Dinner roll | yes | Rolls, dinner, egg (`fdc-175027`) | 1 | 68 | 13/15 | each |
| Pancakes | yes | Pancakes, NFS (`fdc-2708294`) | 1 | 47 | 13/15 | each |
| Waffle | yes | Waffle, NFS (`fdc-2708312`) | 1 | 47 | 13/15 | each |
| French toast | yes | French toast, NFS (`fdc-2708331`) | 1 | 47 | 13/15 | slice |
| Blueberry muffin | yes | Muffins, blueberry, commercially prepared (Includes mini-muffins) (`fdc-172765`) | 3 | 80 | 14/15 | each |
| Banana bread | yes | Bread, banana, prepared from recipe, made with margarine (`fdc-174906`) | 1 | 60 | 11/15 | slice |
| Cinnamon roll | yes | Rhodes, Cinnamon Rolls (`fdc-2656030`) | 1 | 15 | 15/15 | each |
| Glazed donut | yes | Doughnuts, cake-type, plain, sugared or glazed (`fdc-174992`) | 3 | 56 | 11/15 | each |
| Biscuit | yes | Biscuit, NFS (`fdc-2707801`) | 1 | 47 | 13/15 | each |
| Scone | yes | Scone (`fdc-2707808`) | 1 | 47 | 13/15 | each |

### Breakfast cereal (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Cheerios | yes | Cereals ready-to-eat, GENERAL MILLS, CHEERIOS (`fdc-173884`) | 3 | 51 | 14/15 | cup |
| Honey Nut Cheerios | yes | Cheerios, Honey Nut Cheerios Gluten Free Breakfast Cereal Giant Size (`fdc-2777520`) | 1 | 26 | 15/15 | **none** |
| Frosted Flakes | yes | Kellogg's Frosted Flakes, Cereal (`fdc-2671976`) | 3 | 23 | 14/15 | cup |
| Corn flakes | yes | Cereals ready-to-eat, RALSTON Corn Flakes (`fdc-174648`) | 2 | 76 | 14/15 | cup |
| Raisin Bran | yes | Best Choice, Raisin Bran Wheat Bran Cereal with Raisins (`fdc-2669348`) | 4 | 27 | 15/15 | cup |
| Special K | yes | Kellogg's, Special K Cereal.62oz (`fdc-2720936`) | 4 | 22 | 15/15 | **none** |
| Rice Krispies | yes | Kellogg's, Rice Krispies Cereal.62oz (`fdc-2735979`) | 1 | 20 | 15/15 | **none** |
| Froot Loops | yes | Froot Loops, Fruit Sweetened Multigrain Cereal (`fdc-2658215`) | 1 | 23 | 15/15 | **none** |
| Lucky Charms | yes | Lucky Charms, Cereal (`fdc-2777504`) | 1 | 25 | 15/15 | cup |
| Cinnamon Toast Crunch | yes | Cinnamon Toast Crunch, Cinnamon Crispy, Sweetened Whole Wheat & Rice Cereal (`fdc-2654611`) | 1 | 25 | 15/15 | **none** |
| Life cereal | yes | Cereals ready-to-eat, QUAKER, Maple Brown Sugar LIFE Cereal (`fdc-174659`) | 1 | 28 | 13/15 | cup |
| Grape-Nuts | yes | Cereals ready-to-eat, POST, GRAPE-NUTS Cereal (`fdc-171647`) | 1 | 51 | 14/15 | cup |
| Frosted Mini-Wheats | yes | Kellogg's, Mini-Wheats Cereal Frosted (`fdc-2662564`) | 1 | 17 | 15/15 | **none** |
| Granola | yes | Cereal, granola (`fdc-2708461`) | 20 | 47 | 13/15 | cup |
| Muesli | yes | Bob's Red Mill, Old Country Style Muesli (`fdc-2673423`) | 1 | 14 | 12/15 | cup |
| Instant oatmeal, maple brown sugar | yes | Cereals, QUAKER, Weight Control Instant Oatmeal, maple and brown sugar (`fdc-173922`) | 1 | 28 | 13/15 | packet |

### Dairy and eggs (32 of 32)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Whole milk | yes | Milk, whole (`fdc-2705385`) | 1 | 47 | 13/15 | cup, fl oz |
| 2% milk | yes | Milk, reduced fat (2%) (`fdc-2705386`) | 1 | 47 | 13/15 | cup, fl oz |
| Skim milk | yes | Harris Teeter, Skim Milk (`fdc-2472442`) | 1 | 14 | 14/15 | cup |
| Chocolate milk | yes | Chocolate milk, NFS (`fdc-2705466`) | 1 | 47 | 13/15 | cup, fl oz |
| Almond milk, unsweetened | yes | Almond milk, unsweetened (`fdc-2705409`) | 1 | 47 | 13/15 | cup, fl oz |
| Oat milk | yes | Oat milk (`fdc-2705412`) | 1 | 47 | 13/15 | cup, fl oz |
| Soy milk | yes | Soy milk, sweetened (`fdc-2705404`) | 2 | 47 | 13/15 | cup, fl oz |
| Half and half | yes | Cream, half and half (`fdc-2705594`) | 1 | 47 | 13/15 | fl oz |
| Heavy cream | yes | Cream, heavy (`fdc-2705597`) | 1 | 47 | 13/15 | cup |
| Sour cream | yes | Sour cream, regular (`fdc-2705614`) | 2 | 47 | 13/15 | tbsp |
| Butter, salted | yes | Butter, NFS (`fdc-2710154`) | 1 | 47 | 13/15 | tbsp |
| Greek yogurt, plain nonfat | yes | Yogurt, Greek, plain, nonfat (`fdc-330137`) | 2 | 69 | 13/15 | serving |
| Strawberry yogurt | yes | Chobani, Zero Sugar Strawberry Yogurt (`fdc-2604359`) | 1 | 15 | 15/15 | serving |
| Kefir | yes | Kefir (`fdc-2705394`) | 1 | 47 | 13/15 | cup |
| Cottage cheese | yes | Cheese, cottage, NFS (`fdc-2705747`) | 3 | 47 | 13/15 | cup |
| Cream cheese | yes | Cream cheese, regular, plain (`fdc-2705760`) | 3 | 47 | 13/15 | tbsp |
| Cheddar cheese | yes | Cheese, cheddar (`fdc-328637`) | 1 | 49 | 12/15 | slice, cup |
| Mozzarella cheese | yes | Cheese, Mozzarella, NFS (`fdc-2705722`) | 2 | 47 | 13/15 | slice, cup |
| String cheese | yes | Sargento, String Cheese Snacks, 12 Count, 12 Oz (`fdc-2657544`) | 1 | 15 | 15/15 | each |
| American cheese | yes | Cheese, American (`fdc-2705764`) | 1 | 47 | 13/15 | slice |
| Swiss cheese | yes | Cheese, swiss (`fdc-171251`) | 1 | 78 | 14/15 | slice |
| Parmesan, grated | yes | Cheese, parmesan, grated (`fdc-171247`) | 3 | 78 | 14/15 | tbsp |
| Feta cheese | yes | Cheese, feta (`fdc-173420`) | 1 | 68 | 13/15 | cup |
| Goat cheese | yes | Cheese, goat (`fdc-2705716`) | 1 | 47 | 13/15 | cup |
| Brie | yes | Cheese, brie (`fdc-172177`) | 2 | 68 | 13/15 | serving, cup |
| Ricotta cheese | yes | Cheese, Ricotta (`fdc-2705750`) | 4 | 47 | 13/15 | cup |
| Egg, whole | yes | Egg, whole, raw (`fdc-2707152`) | 4 | 47 | 13/15 | each |
| Egg whites | yes | Egg, white, raw, fresh (`fdc-172183`) | 12 | 74 | 13/15 | each, cup |
| Scrambled eggs | yes | Egg omelet or scrambled egg, no added fat (`fdc-2707205`) | 2 | 47 | 13/15 | each, cup |
| Fried egg | yes | Egg, whole, fried with oil (`fdc-2707158`) | 2 | 47 | 13/15 | each |
| Hard-boiled egg | yes | Egg, whole, cooked, hard-boiled (`fdc-173424`) | 3 | 69 | 13/15 | each |
| Cheese omelet | yes | Egg omelet or scrambled egg, with cheese, no added fat (`fdc-2707212`) | 2 | 47 | 13/15 | each |

### Meat and poultry (26 of 26)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Chicken breast, cooked | yes | Chicken breast, sauteed, skin eaten (`fdc-2705971`) | 3 | 47 | 13/15 | each, cup |
| Chicken thigh | yes | Chicken thigh, stewed, skin eaten (`fdc-2706037`) | 1 | 47 | 13/15 | each |
| Rotisserie chicken | yes | Chicken thigh, rotisserie, skin eaten (`fdc-2706035`) | 3 | 47 | 13/15 | each, cup |
| Fried chicken | yes | Chicken wing, fried, coated, from raw (`fdc-2706065`) | 10 | 47 | 13/15 | each |
| Chicken wings | yes | Chicken wing, stewed (`fdc-2706061`) | 1 | 47 | 13/15 | each |
| Chicken drumstick | yes | Chicken drumstick, stewed, skin eaten (`fdc-2706014`) | 1 | 47 | 13/15 | each |
| Ground turkey | yes | Turkey, ground (`fdc-2706133`) | 1 | 47 | 13/15 | cup, each, serving |
| Turkey breast, roasted | yes | Turkey breast, sliced, prepackaged (`fdc-172941`) | 1 | 57 | 14/15 | slice |
| Ground beef, 80/20 | yes | Heinen's, 80% Lean/20% Fat Ground Beef Burgers (`fdc-2654639`) | 6 | 15 | 15/15 | each |
| Ground beef, 90% lean | yes | Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned (`fdc-171794`) | 5 | 69 | 14/15 | serving, each |
| Hamburger patty | yes | Signature Select, 80% Lean 20% Fat 100% Ground Beef Patties (`fdc-2632027`) | 4 | 15 | 15/15 | each |
| Ribeye steak | yes | Beef, Australian, imported, grass-fed, rib, ribeye steak/roast lip-on, boneless, separable lean only, raw (`fdc-171735`) | 1 | 49 | 12/15 | each |
| Sirloin steak | yes | Restaurant, family style, sirloin steak (`fdc-169016`) | 6 | 65 | 12/15 | serving |
| Filet mignon | yes | Beef, tenderloin, steak, separable lean and fat, trimmed to 1/8" fat, choice, raw (`fdc-169545`) | 4 | 71 | 12/15 | each, serving |
| Pork chop | yes | Pork, chop, lean only eaten (`fdc-2705868`) | 2 | 47 | 13/15 | each |
| Pork tenderloin | yes | Pork, tenderloin (`fdc-2705877`) | 1 | 47 | 13/15 | slice |
| Pulled pork | yes | Pulled pork in barbecue sauce (`fdc-173344`) | 1 | 61 | 14/15 | cup |
| Baby back ribs | yes | Pork, ribs (`fdc-2705894`) | 1 | 47 | 13/15 | each |
| Meatballs | yes | Meatballs, frozen, Italian style (`fdc-171638`) | 4 | 61 | 14/15 | each |
| Beef for stew | yes | Beef, stew meat (`fdc-2705849`) | 1 | 47 | 13/15 | cup |
| Lamb chop | yes | Lamb, chop (`fdc-2705906`) | 1 | 47 | 13/15 | each |
| Duck, roasted | yes | Duck, cooked, skin eaten (`fdc-2706137`) | 2 | 47 | 13/15 | cup, each |
| Bacon | yes | Bacon, NS as to type of meat, cooked (`fdc-2705885`) | 5 | 47 | 13/15 | slice |
| Turkey bacon | yes | Turkey bacon, cooked (`fdc-2706135`) | 1 | 47 | 13/15 | slice |
| Ham, sliced | yes | Ham, sliced, restaurant (`fdc-746952`) | 7 | 33 | 11/15 | slice |
| Venison | yes | Venison, NFS (`fdc-2705913`) | 1 | 47 | 13/15 | cup |

### Deli meats and sausages (12 of 12)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Turkey deli slices | yes | Turkey, prepackaged or deli, luncheon meat (`fdc-2706215`) | 1 | 47 | 13/15 | slice |
| Roast beef, deli | yes | Roast beef, deli style, prepackaged, sliced (`fdc-174570`) | 1 | 61 | 14/15 | slice |
| Salami | yes | Salami, NFS (`fdc-2706195`) | 1 | 47 | 13/15 | slice |
| Pepperoni | yes | Pepperoni, NFS (`fdc-2706185`) | 1 | 47 | 13/15 | slice |
| Bologna | yes | Bologna (`fdc-2706176`) | 1 | 47 | 13/15 | slice |
| Hot dog, beef | yes | Hot dog, beef (`fdc-2706167`) | 1 | 47 | 13/15 | each |
| Italian sausage | yes | Italian sausage (`fdc-2706189`) | 1 | 47 | 13/15 | each |
| Breakfast sausage links | yes | Sausage, turkey, breakfast links, mild, raw (`fdc-746783`) | 1 | 59 | 11/15 | each |
| Bratwurst | yes | Bratwurst (`fdc-2706174`) | 1 | 47 | 13/15 | each |
| Chicken sausage | yes | Turkey or chicken sausage (`fdc-2706200`) | 2 | 47 | 13/15 | each |
| Chorizo | yes | Chorizo (`fdc-2706179`) | 1 | 47 | 13/15 | each, serving |
| Beef jerky | yes | Beef jerky (`fdc-2705860`) | 1 | 47 | 13/15 | each |

### Fish and seafood (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Salmon, cooked | yes | Fish, salmon, grilled (`fdc-2706287`) | 20 | 47 | 13/15 | each, serving, cup |
| Smoked salmon | yes | Blue Hill Bay, Smoked Salmon (`fdc-2594868`) | 1 | 17 | 15/15 | serving |
| Tuna, canned in water | yes | Fish, tuna, canned (`fdc-2706311`) | 1 | 47 | 13/15 | can, cup |
| Tuna steak | yes | Harris Teeter, Yellowfin Wild Caught Tuna Steaks (`fdc-2448016`) | 1 | 13 | 12/15 | serving |
| Shrimp, cooked | yes | Shrimp, NFS (`fdc-2706360`) | 1 | 47 | 13/15 | each, cup |
| Cod | yes | Fish, cod, NFS (`fdc-2706240`) | 5 | 47 | 13/15 | each, serving |
| Tilapia | yes | Fish, tilapia, NFS (`fdc-2706318`) | 4 | 47 | 13/15 | each |
| Halibut | yes | Fish, halibut (`fdc-2706260`) | 1 | 47 | 13/15 | each, serving |
| Trout | yes | Fish, trout, NFS (`fdc-2706302`) | 1 | 47 | 13/15 | each, serving |
| Sardines, canned | yes | Sol-Mex, Sardines in Tomato Sauce with Chili (`fdc-2465570`) | 4 | 14 | 14/15 | can |
| Crab | yes | Crab (`fdc-2706344`) | 1 | 47 | 13/15 | cup, each |
| Lobster | yes | Lobster (`fdc-2706349`) | 1 | 47 | 13/15 | cup, each |
| Scallops | yes | Scallops, grilled (`fdc-2706357`) | 2 | 47 | 13/15 | each, cup |
| Oysters | yes | Oysters, raw (`fdc-2706351`) | 1 | 47 | 13/15 | each |
| Fish sticks | yes | Fish, stick (`fdc-2706231`) | 1 | 47 | 13/15 | each |
| Calamari, fried | yes | Calamari, fried (`fdc-2706334`) | 1 | 47 | 13/15 | cup, each |

### Nuts, seeds and nut butters (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Almonds | yes | Almonds, NFS (`fdc-2707485`) | 1 | 47 | 13/15 | cup, each |
| Walnuts | yes | Nuts, walnuts, english (`fdc-170187`) | 10 | 77 | 13/15 | cup |
| Cashews | yes | Cashews, NFS (`fdc-2707493`) | 1 | 47 | 13/15 | cup, each |
| Pistachios | yes | Pistachio nuts, NFS (`fdc-2707527`) | 1 | 47 | 13/15 | cup, each |
| Pecans | yes | Pecans, NFS (`fdc-2707521`) | 1 | 47 | 13/15 | cup, each |
| Peanuts | yes | Peanuts, NFS (`fdc-2707512`) | 1 | 47 | 13/15 | cup |
| Mixed nuts | yes | Mixed nuts, NFS (`fdc-2707504`) | 1 | 47 | 13/15 | cup |
| Macadamia nuts | yes | Macadamia nuts (`fdc-2707503`) | 1 | 47 | 13/15 | cup, each |
| Brazil nuts | yes | Brazil nuts (`fdc-2707492`) | 1 | 47 | 13/15 | each, cup |
| Sunflower seeds | yes | Sunflower seeds, NFS (`fdc-2707585`) | 1 | 47 | 13/15 | cup |
| Pumpkin seeds | yes | Pumpkin seeds, NFS (`fdc-2707579`) | 1 | 47 | 13/15 | cup |
| Chia seeds | yes | Badia, Ground Chia Seeds (`fdc-2563563`) | 6 | 20 | 10/15 | tbsp |
| Flaxseed, ground | yes | Seeds, flaxseed (`fdc-169414`) | 3 | 78 | 13/15 | tbsp |
| Peanut butter | yes | Peanut butter (`fdc-2707537`) | 1 | 47 | 13/15 | tbsp |
| Almond butter | yes | Almond butter (`fdc-2707533`) | 1 | 47 | 13/15 | tbsp |
| Tahini | yes | Tahini (`fdc-2707587`) | 1 | 47 | 13/15 | tbsp |

### Oils, dressings and spreads (16 of 16)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Olive oil | yes | Olive oil (`fdc-2710186`) | 1 | 47 | 13/15 | tbsp |
| Canola oil | yes | Canola oil (`fdc-2710188`) | 1 | 47 | 13/15 | tbsp |
| Coconut oil | yes | Coconut oil (`fdc-2710182`) | 1 | 47 | 13/15 | tbsp |
| Avocado oil | yes | Oil, avocado (`fdc-173573`) | 1 | 32 | 10/15 | tbsp, tsp |
| Cooking spray | yes | Oil, PAM cooking spray, original (`fdc-171430`) | 2 | 49 | 14/15 | serving, each |
| Mayonnaise | yes | Mayonnaise, regular (`fdc-2710204`) | 2 | 47 | 13/15 | tbsp |
| Ranch dressing | yes | Ranch dressing (`fdc-2710212`) | 1 | 47 | 13/15 | tbsp |
| Italian dressing | yes | Italian dressing, made with vinegar and oil (`fdc-2710203`) | 3 | 47 | 13/15 | tbsp |
| Caesar dressing | yes | Caesar dressing (`fdc-2710199`) | 1 | 47 | 13/15 | tbsp |
| Balsamic vinaigrette | yes | Market Pantry, Light Balsamic Vinaigrette (`fdc-2661870`) | 1 | 14 | 12/15 | tbsp |
| Margarine | yes | Margarine, NFS (`fdc-2710158`) | 1 | 47 | 13/15 | tbsp |
| Honey | yes | Honey (`fdc-169640`) | 1 | 74 | 13/15 | tbsp |
| Jam, strawberry | yes | Smucker's, 32 Ounce Strawberry Jam (`fdc-2770097`) | 1 | 15 | 15/15 | tbsp |
| Maple syrup | yes | Syrups, maple (`fdc-169661`) | 1 | 56 | 13/15 | tbsp |
| Chocolate hazelnut spread (Nutella) | yes | Chocolate hazelnut spread (`fdc-2710289`) | 1 | 47 | 13/15 | tbsp |
| Guacamole | yes | Guacamole, NFS (`fdc-2709307`) | 1 | 47 | 13/15 | tbsp |

### Sauces, condiments and baking (23 of 23)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Ketchup | yes | Ketchup (`fdc-2709733`) | 1 | 47 | 13/15 | tbsp |
| Mustard, yellow | yes | Mustard (`fdc-2710085`) | 1 | 47 | 13/15 | tbsp |
| Barbecue sauce | yes | Barbecue sauce (`fdc-2709750`) | 1 | 47 | 13/15 | tbsp |
| Soy sauce | yes | Soy sauce (`fdc-2707442`) | 1 | 47 | 13/15 | tbsp |
| Hot sauce | yes | Hot Thai sauce (`fdc-2709744`) | 1 | 47 | 13/15 | tbsp |
| Sriracha | yes | Sauce, hot chile, sriracha (`fdc-171186`) | 6 | 42 | 10/15 | tsp |
| Salsa | yes | Salsa, NFS (`fdc-2709736`) | 1 | 47 | 13/15 | tbsp, cup |
| Marinara sauce | yes | Sauce, pasta, spaghetti/marinara, ready-to-serve (`fdc-171192`) | 15 | 58 | 14/15 | cup |
| Pesto | yes | Pesto sauce (`fdc-2710175`) | 1 | 47 | 13/15 | tbsp |
| Alfredo sauce | yes | Alfredo sauce (`fdc-2705809`) | 1 | 47 | 13/15 | cup |
| Teriyaki sauce | yes | Teriyaki sauce (`fdc-2707445`) | 1 | 47 | 13/15 | tbsp |
| Fish sauce | yes | Fish sauce (`fdc-2706457`) | 1 | 47 | 13/15 | tbsp |
| Gravy, turkey | yes | Gravy, turkey, canned, ready-to-serve (`fdc-171568`) | 2 | 50 | 13/15 | cup, tbsp |
| Sugar, white | yes | Sugars, granulated (`fdc-169655`) | 8 | 57 | 13/15 | tsp |
| Brown sugar | yes | Sugar, brown (`fdc-2710260`) | 1 | 47 | 13/15 | tsp, cup |
| Stevia | yes | Best Choice, Stevia Sweetener (`fdc-2545534`) | 1 | 15 | 15/15 | tsp |
| Salt | yes | Salt, table (`fdc-173468`) | 1 | 71 | 14/15 | tsp |
| Black pepper | yes | Spices, pepper, black (`fdc-170931`) | 6 | 81 | 14/15 | tsp |
| Cinnamon, ground | yes | Spices, cinnamon, ground (`fdc-171320`) | 1 | 80 | 14/15 | tsp |
| Vanilla extract | yes | Vanilla extract (`fdc-173471`) | 1 | 50 | 14/15 | tsp |
| Apple cider vinegar | yes | White House, Apple Cider Vinegar (`fdc-2654090`) | 1 | 15 | 15/15 | tbsp |
| Lemon juice | yes | Lemon juice from concentrate, canned or bottled (`fdc-167748`) | 5 | 60 | 14/15 | tbsp |
| Cocoa powder | yes | Cocoa, dry powder, unsweetened (`fdc-169593`) | 1 | 68 | 13/15 | tbsp |

### Snacks (17 of 18)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Potato chips | yes | Potato chips, NFS (`fdc-2709421`) | 1 | 47 | 13/15 | each, cup |
| Tortilla chips | yes | Tortilla chips, plain (`fdc-2708202`) | 1 | 47 | 13/15 | each, cup |
| Pretzels | yes | Pretzels, NFS (`fdc-2708247`) | 1 | 47 | 13/15 | each, cup |
| Popcorn, buttered | yes | Popcorn, NFS (`fdc-2708216`) | 1 | 47 | 13/15 | cup |
| Saltine crackers | yes | Crackers, saltine (`fdc-2708167`) | 1 | 47 | 13/15 | each |
| Graham crackers | yes | Graham crackers (`fdc-2708133`) | 1 | 47 | 13/15 | each |
| Rice cakes | yes | Rice cake (`fdc-2708162`) | 1 | 47 | 13/15 | each |
| Trail mix | yes | Trail mix, NFS (`fdc-2707574`) | 1 | 47 | 13/15 | cup |
| Granola bar | yes | Kind, Granola Bars (`fdc-2666152`) | 2 | 14 | 12/15 | bar |
| Protein bar | yes | Nutrition bar (Snickers Marathon Protein Bar) (`fdc-2708122`) | 1 | 47 | 13/15 | bar |
| Fig bar | yes | Cookie, fig bar (`fdc-2707929`) | 1 | 47 | 13/15 | each |
| Fruit snacks | yes | Welch's, Fruit Snacks, Mixed Fruit (`fdc-2671720`) | 1 | 10 | 8/15 | packet, serving |
| Cheese puffs | yes | Clover Valley, Cheese Puffs Baked Cheese Snacks (`fdc-2641973`) | 2 | 17 | 15/15 | each |
| Pita chips | yes | Pita chips (`fdc-2708215`) | 1 | 47 | 13/15 | each, cup |
| Veggie straws | **no** | - | - | - | - | - |
| Seaweed snacks | yes | Gimme, Sea Salt Roasted Seaweed Snacks (`fdc-2643135`) | 1 | 17 | 15/15 | packet, serving |
| Pork rinds | yes | Pork skin rinds (`fdc-2705902`) | 1 | 47 | 13/15 | cup, serving |
| Beef stick | yes | Snacks, beef sticks, smoked (`fdc-168850`) | 2 | 52 | 10/15 | each |

### Sweets and desserts (23 of 23)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Dark chocolate | yes | Dark chocolate candy (`fdc-2710336`) | 1 | 47 | 13/15 | serving, each |
| Milk chocolate bar | yes | Carlos V, Milk Chocolate Bar 96 Count 96x0.63oz (18g) (`fdc-2775539`) | 2 | 15 | 15/15 | bar |
| Chocolate chip cookie | yes | Cookie, chocolate chip (`fdc-2707909`) | 1 | 47 | 13/15 | each |
| Oatmeal raisin cookie | yes | Cookie, oatmeal, with raisins (`fdc-2707946`) | 2 | 47 | 13/15 | each |
| Brownie | yes | Cookie, brownie, without icing (`fdc-2707904`) | 7 | 47 | 13/15 | each |
| Vanilla ice cream | yes | Ice cream, vanilla (`fdc-2705630`) | 1 | 47 | 13/15 | cup |
| Chocolate ice cream | yes | Ice cream, chocolate (`fdc-2705632`) | 1 | 47 | 13/15 | cup |
| Frozen yogurt | yes | Frozen yogurt, NFS (`fdc-2705451`) | 1 | 47 | 13/15 | cup |
| Sorbet | yes | Sorbet (`fdc-2709314`) | 1 | 47 | 13/15 | cup |
| Popsicle | yes | Popsicle (`fdc-2710320`) | 1 | 47 | 13/15 | each |
| Apple pie | yes | Pie, apple (`fdc-2707995`) | 2 | 47 | 13/15 | slice |
| Pumpkin pie | yes | Pie, pumpkin (`fdc-2708011`) | 1 | 47 | 13/15 | slice |
| Cheesecake | yes | Cheesecake, plain (`fdc-2707861`) | 2 | 47 | 13/15 | slice |
| Chocolate cake | yes | Cake, chocolate, prepared from recipe without frosting (`fdc-172697`) | 2 | 56 | 11/15 | slice |
| Cupcake | yes | Cake or cupcake, NFS (`fdc-2707853`) | 2 | 47 | 13/15 | each |
| Chocolate pudding | yes | Pudding, chocolate, NFS (`fdc-2705679`) | 1 | 47 | 13/15 | cup |
| Jell-O | yes | Gelatin dessert (`fdc-2710310`) | 1 | 47 | 13/15 | cup |
| Gummy bears | yes | Candy, gummy (`fdc-2710359`) | 1 | 47 | 13/15 | each, serving |
| Jelly beans | yes | First Street, Jelly Beans Mini Candy (`fdc-2601423`) | 1 | 15 | 15/15 | each |
| Marshmallows | yes | Candy, marshmallow (`fdc-2710353`) | 4 | 47 | 13/15 | each |
| Hard candy | yes | Candy, hard (`fdc-2710360`) | 1 | 47 | 13/15 | each |
| Tiramisu | yes | Tiramisu (`fdc-2705702`) | 1 | 47 | 13/15 | cup, slice |
| Baklava | yes | Baklava (`fdc-2708044`) | 1 | 47 | 13/15 | each |

### Soups and stews (15 of 15)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Chicken noodle soup | yes | Soup, chicken noodle (`fdc-2709149`) | 1 | 47 | 13/15 | cup |
| Tomato soup | yes | Soup, tomato (`fdc-2709757`) | 1 | 47 | 13/15 | cup |
| Vegetable soup | yes | Soup, vegetable (`fdc-2710113`) | 1 | 47 | 13/15 | cup |
| Minestrone | yes | Harris Teeter, Minestrone Ready-To-Serve Soup (`fdc-2679598`) | 1 | 14 | 12/15 | cup |
| Clam chowder | yes | Soup, Manhattan clam chowder (`fdc-2707138`) | 1 | 47 | 13/15 | cup |
| Cream of mushroom soup | yes | Soup, cream of mushroom (`fdc-2710107`) | 1 | 47 | 13/15 | cup |
| Lentil soup | yes | Soup, lentil (`fdc-2707462`) | 1 | 47 | 13/15 | cup |
| Black bean soup | yes | Soup, black bean, canned, condensed (`fdc-171141`) | 1 | 50 | 13/15 | cup |
| Miso soup | yes | Shoprite, Miso Soup (`fdc-2620760`) | 1 | 15 | 15/15 | cup |
| French onion soup | yes | Soup, French onion (`fdc-2710108`) | 1 | 47 | 13/15 | cup |
| Broccoli cheddar soup | yes | Soup, broccoli cheese (`fdc-2709659`) | 1 | 47 | 13/15 | cup |
| Chili with beans | yes | Chili with beans, canned (`fdc-175207`) | 1 | 69 | 14/15 | cup |
| Chicken broth | yes | H-E-B, Chicken Broth (`fdc-2621242`) | 1 | 15 | 15/15 | cup |
| Bone broth | yes | College Inn, Chicken Bone Broth (`fdc-2658718`) | 1 | 15 | 15/15 | cup |
| Pho | yes | Soup, pho, with meat (`fdc-2707124`) | 2 | 47 | 13/15 | cup |

### Dishes (75 of 87)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Cheese pizza | yes | Pizza, cheese, with fruit, thin crust (`fdc-2708632`) | 6 | 47 | 13/15 | slice |
| Pepperoni pizza | yes | PIZZA HUT 12" Pepperoni Pizza, Pan Crust (`fdc-173280`) | 8 | 65 | 12/15 | slice |
| Hamburger | yes | Hamburger, NFS (`fdc-2706920`) | 1 | 47 | 13/15 | each |
| Cheeseburger | yes | Cheeseburger, NFS (`fdc-2706888`) | 1 | 47 | 13/15 | each |
| Hot dog on a bun | yes | Hot dog sandwich, NFS, on wheat bun (`fdc-2707057`) | 13 | 47 | 13/15 | each |
| Grilled cheese sandwich | yes | Grilled cheese sandwich, NFS (`fdc-2705801`) | 1 | 47 | 13/15 | each |
| Peanut butter and jelly sandwich | yes | Peanut butter and jelly sandwich, NFS (`fdc-2707554`) | 1 | 47 | 13/15 | each |
| Turkey sandwich | yes | Turkey sandwich on wheat (`fdc-2706983`) | 2 | 47 | 13/15 | each |
| Tuna salad | yes | Tuna salad, made with mayonnaise (`fdc-2706828`) | 1 | 47 | 13/15 | cup |
| Chicken salad | yes | Chicken or turkey salad with egg (`fdc-2706801`) | 7 | 47 | 13/15 | cup |
| Egg salad | yes | Egg salad, made with mayonnaise (`fdc-2707182`) | 1 | 47 | 13/15 | cup |
| BLT sandwich | yes | Bacon, lettuce, tomato sandwich on wheat (`fdc-2706980`) | 1 | 47 | 13/15 | each |
| Mac and cheese | yes | Macaroni and cheese, frozen entree (`fdc-173342`) | 2 | 61 | 14/15 | cup |
| Spaghetti with meat sauce | yes | Spaghetti with meat sauce, frozen entree (`fdc-172089`) | 1 | 70 | 13/15 | **none** |
| Lasagna with meat | yes | Lasagna with meat (`fdc-2708750`) | 1 | 47 | 13/15 | each, cup |
| Fettuccine Alfredo | yes | Pasta with cream sauce, restaurant (`fdc-2708855`) | 1 | 47 | 13/15 | cup |
| Chicken Caesar salad | yes | Chicken or turkey caesar garden salad, chicken and/or turkey, lettuce, tomato, cheese, no dressing (`fdc-2706818`) | 1 | 47 | 13/15 | cup, serving |
| Garden salad | yes | Chicken or turkey garden salad, chicken and/or turkey, other vegetables excluding tomato and carrots, no dressing (`fdc-2706811`) | 2 | 47 | 13/15 | cup |
| Coleslaw | yes | Coleslaw (`fdc-2709815`) | 1 | 47 | 13/15 | cup |
| Potato salad | yes | Potato salad, home-prepared (`fdc-169269`) | 2 | 53 | 12/15 | cup |
| Meatloaf | yes | On-Cor, Home Style Gravy & Meatloaf Slices (`fdc-2463856`) | 6 | 14 | 14/15 | slice |
| Beef stroganoff | yes | Beef stroganoff (`fdc-2706382`) | 1 | 47 | 13/15 | cup |
| Chicken pot pie | yes | Chicken pot pie, frozen entree, prepared (`fdc-173331`) | 1 | 80 | 14/15 | each |
| Shepherd's pie | yes | Shepherd's pie (`fdc-2706594`) | 1 | 47 | 13/15 | cup |
| Beef tacos | yes | Taco, corn tortilla, beef, cheese (`fdc-2708515`) | 7 | 47 | 13/15 | each |
| Chicken burrito | yes | Burrito, chicken, cheese (`fdc-2708543`) | 1 | 47 | 13/15 | each |
| Bean and cheese burrito | yes | Burrito, bean and cheese, frozen (`fdc-173336`) | 1 | 61 | 14/15 | each |
| Cheese quesadilla | yes | Quesadilla, cheese only (`fdc-2708591`) | 1 | 47 | 13/15 | each |
| Chicken quesadilla | yes | Quesadilla, chicken (`fdc-2708593`) | 1 | 47 | 13/15 | each |
| Nachos with cheese | yes | Nachos, NFS (`fdc-2708576`) | 1 | 47 | 13/15 | cup, serving, each |
| Enchiladas | yes | Enchilada, NFS (`fdc-2708565`) | 1 | 47 | 13/15 | each |
| Tamale | yes | Tamale, NFS (`fdc-2708570`) | 1 | 47 | 13/15 | each |
| Chicken fajitas | yes | Fajita, chicken (`fdc-2708604`) | 1 | 47 | 13/15 | each, cup |
| Fried rice | yes | Rice, fried, NFS (`fdc-2708952`) | 1 | 47 | 13/15 | cup |
| Orange chicken | yes | Orange chicken (`fdc-2706443`) | 1 | 47 | 13/15 | cup |
| General Tso's chicken | yes | General Tso chicken (`fdc-2706794`) | 1 | 47 | 13/15 | cup |
| Kung pao chicken | yes | Kung pao chicken (`fdc-2706796`) | 1 | 47 | 13/15 | cup |
| Beef and broccoli | yes | Beef and broccoli (`fdc-2706738`) | 1 | 47 | 13/15 | cup |
| Sweet and sour pork | yes | Sweet and sour pork (`fdc-2706401`) | 1 | 47 | 13/15 | cup |
| Lo mein | yes | Lo mein, NFS (`fdc-2708798`) | 1 | 47 | 13/15 | cup |
| Egg roll | yes | Egg roll, meatless (`fdc-2708700`) | 1 | 47 | 13/15 | each |
| Spring roll | yes | Yankee Trader Seafood, Shrimp Spring Rolls (`fdc-2622780`) | 2 | 15 | 13/15 | each |
| Dumplings / potstickers | yes | Dumpling, no meat (`fdc-2708344`) | 1 | 47 | 13/15 | each |
| Dim sum, shumai | **no** | - | - | - | - | - |
| Pad Thai | yes | Pad Thai, NFS (`fdc-2708804`) | 1 | 47 | 13/15 | cup |
| Thai green curry | yes | Shoprite, Thai Green Curry with Jasmine Rice (`fdc-2632623`) | 1 | 15 | 15/15 | serving |
| Chicken tikka masala | yes | Deep Indian Kitchen, Chicken Tikka Masala Roasted Chicken, Creamy Sauce, Cumin Basmati Rice Meals (`fdc-2629712`) | 1 | 15 | 15/15 | serving |
| Butter chicken | **no** | - | - | - | - | - |
| Chana masala | **no** | - | - | - | - | - |
| Dal | yes | Dal (`fdc-2707427`) | 1 | 47 | 13/15 | cup |
| Samosa | yes | Samosa (`fdc-2708730`) | 1 | 47 | 13/15 | each |
| Vegetable biryani | yes | Biryani with vegetables (`fdc-2708985`) | 1 | 47 | 13/15 | cup |
| California roll | yes | Banzai, California Roll (`fdc-2468303`) | 1 | 15 | 15/15 | each |
| Salmon nigiri | yes | Sushi, topped with salmon (`fdc-2708969`) | 2 | 47 | 13/15 | each |
| Sashimi | **no** | - | - | - | - | - |
| Teriyaki chicken | yes | Green Dragon, Teriyaki Chicken - Gluten Free (`fdc-2775643`) | 2 | 15 | 15/15 | serving |
| Ramen bowl, restaurant | yes | Ramen bowl, NFS (`fdc-2709153`) | 1 | 47 | 13/15 | cup |
| Bibimbap | yes | Bibimbap, Korean (`fdc-2708950`) | 1 | 47 | 13/15 | cup |
| Korean BBQ beef, bulgogi | **no** | - | - | - | - | - |
| Banh mi | **no** | - | - | - | - | - |
| Gyro | yes | Gyro sandwich (`fdc-2706962`) | 1 | 47 | 13/15 | each |
| Shawarma | **no** | - | - | - | - | - |
| Greek salad | yes | Greek Salad, no dressing (`fdc-2709830`) | 1 | 47 | 13/15 | cup |
| Paella | yes | Paella, NFS (`fdc-2706723`) | 1 | 47 | 13/15 | cup |
| Risotto | yes | Bertolli, Three Cheese Risotto White Rice in A Creamy Cheese Sauce Sides (`fdc-2600604`) | 1 | 15 | 15/15 | **none** |
| Gnocchi | yes | Gnocchi, cheese (`fdc-2708721`) | 1 | 47 | 13/15 | cup |
| Eggplant Parmesan | yes | Eggplant parmesan casserole, regular (`fdc-2710050`) | 1 | 47 | 13/15 | cup |
| Chicken Parmesan | yes | Good & Gather, Chicken Parmesan Breaded in A Savory Blend of Panko Breadcrumbs & Parmesan Cheese (`fdc-2678289`) | 1 | 14 | 12/15 | each |
| Quiche | yes | Quiche with meat, poultry or fish (`fdc-2708731`) | 1 | 47 | 13/15 | slice |
| Jambalaya | yes | Jambalaya with meat and rice (`fdc-2706727`) | 1 | 47 | 13/15 | cup |
| Gumbo | yes | Gumbo, no rice (`fdc-2706879`) | 1 | 47 | 13/15 | cup |
| Corned beef and cabbage | yes | Corned beef, potatoes, and vegetables excluding carrots, broccoli, and dark-green leafy; no sauce (`fdc-2706590`) | 1 | 47 | 13/15 | cup |
| Poke bowl | **no** | - | - | - | - | - |
| Stuffed peppers | yes | Stuffed pepper, with meat (`fdc-2709072`) | 1 | 47 | 13/15 | each |
| French fries | yes | McDONALD'S, french fries (`fdc-170721`) | 4 | 54 | 12/15 | serving |
| Sweet potato fries | yes | Sweet potato fries, NFS (`fdc-2709709`) | 1 | 47 | 13/15 | each, cup |
| Onion rings | yes | Onion rings, breaded, par fried, frozen, unprepared (`fdc-170414`) | 1 | 53 | 12/15 | each |
| Tater tots | yes | Ore-Ida, Golden Tater Tots Seasoned Shredded Potatoes (`fdc-2673906`) | 1 | 15 | 15/15 | each |
| Mozzarella sticks | yes | Mozzarella sticks, breaded, baked, or fried (`fdc-2705817`) | 1 | 47 | 13/15 | each |
| Buffalo wings | yes | Tgi Fridays, Buffalo Style Chicken Wings (`fdc-2615803`) | 4 | 14 | 12/15 | **none** |
| Chicken nuggets | yes | Chicken nuggets, NFS (`fdc-2706092`) | 1 | 47 | 13/15 | each |
| Fish and chips | **no** | - | - | - | - | - |
| Breakfast burrito | yes | Fast foods, breakfast burrito, with egg, cheese, and sausage (`fdc-170787`) | 1 | 80 | 14/15 | each |
| Avocado toast | **no** | - | - | - | - | - |
| Smoothie, fruit | yes | Fruit smoothie, NFS (`fdc-2705513`) | 1 | 47 | 13/15 | cup, fl oz |
| Acai bowl | **no** | - | - | - | - | - |
| Overnight oats | **no** | - | - | - | - | - |

### Restaurant and fast food (26 of 48)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| McDonald's Big Mac | yes | Big Mac (McDonalds) (`fdc-2706916`) | 1 | 47 | 13/15 | each |
| McDonald's Quarter Pounder with Cheese | yes | Quarter Pounder with cheese (McDonalds) (`fdc-2706900`) | 2 | 47 | 13/15 | each |
| McDonald's McChicken | yes | McDONALD'S, McCHICKEN Sandwich (`fdc-173305`) | 1 | 39 | 13/15 | each |
| McDonald's Egg McMuffin | yes | McDONALD'S, Egg McMUFFIN (`fdc-173307`) | 1 | 43 | 13/15 | each |
| McDonald's french fries | yes | McDONALD'S, french fries (`fdc-170721`) | 1 | 54 | 12/15 | serving |
| McDonald's Chicken McNuggets | yes | McDONALD'S, Chicken McNUGGETS (`fdc-173297`) | 1 | 41 | 12/15 | each |
| McDonald's Filet-O-Fish | yes | McDONALD'S, FILET-O-FISH (`fdc-170319`) | 1 | 47 | 13/15 | each |
| McDonald's hash browns | yes | McDONALD'S, Hash Brown (`fdc-173298`) | 1 | 54 | 13/15 | serving |
| Burger King Whopper | yes | Whopper (Burger King) (`fdc-2706931`) | 1 | 47 | 13/15 | each |
| Wendy's Dave's Single | yes | WENDY'S, DAVE'S Hot 'N Juicy 1/4 LB, single (`fdc-170772`) | 1 | 75 | 13/15 | each |
| Wendy's chili | **no** | - | - | - | - | - |
| Wendy's Frosty | yes | WENDY'S, Frosty Dairy Dessert (`fdc-170326`) | 1 | 61 | 11/15 | cup |
| Chick-fil-A Chicken Sandwich | yes | CHICK-FIL-A, chicken sandwich (`fdc-170790`) | 1 | 45 | 13/15 | each |
| Chick-fil-A nuggets | **no** | - | - | - | - | - |
| Popeyes chicken sandwich | **no** | - | - | - | - | - |
| KFC Original Recipe chicken breast | yes | KFC, Fried Chicken, ORIGINAL RECIPE, Breast, meat and skin with breading (`fdc-170744`) | 1 | 62 | 12/15 | each |
| Taco Bell Crunchy Taco | yes | TACO BELL, Original Taco with beef, cheese and lettuce (`fdc-170332`) | 11 | 53 | 13/15 | each |
| Taco Bell Bean Burrito | yes | TACO BELL, Bean Burrito (`fdc-170734`) | 1 | 72 | 13/15 | each |
| Chipotle chicken burrito bowl | **no** | - | - | - | - | - |
| Chipotle chips and guacamole | **no** | - | - | - | - | - |
| Subway turkey sub, 6 inch | yes | SUBWAY, turkey breast sub on white bread with lettuce and tomato (`fdc-170711`) | 1 | 56 | 13/15 | each |
| Subway Italian B.M.T. | **no** | - | - | - | - | - |
| Domino's pepperoni pizza | yes | DOMINO'S 14" Pepperoni Pizza, Crunchy Thin Crust (`fdc-170370`) | 1 | 43 | 13/15 | slice |
| Pizza Hut pan pizza, cheese | yes | PIZZA HUT 12" Cheese Pizza, Pan Crust (`fdc-172041`) | 1 | 65 | 12/15 | slice |
| Papa John's cheese pizza | yes | PAPA JOHN'S 14" Cheese Pizza, Thin Crust (`fdc-173287`) | 1 | 67 | 12/15 | slice |
| Starbucks Caffe Latte | **no** | - | - | - | - | - |
| Starbucks Frappuccino | **no** | - | - | - | - | - |
| Starbucks egg bites | **no** | - | - | - | - | - |
| Dunkin' glazed donut | **no** | - | - | - | - | - |
| Dunkin' iced coffee | yes | Dunkin, Original Iced Coffee Beverage (`fdc-2678672`) | 1 | 8 | 8/15 | fl oz |
| Panera broccoli cheddar soup | yes | Panera Bread, Broccoli Cheddar Soup (`fdc-2598969`) | 1 | 15 | 15/15 | cup |
| Panera Mac & Cheese | **no** | - | - | - | - | - |
| In-N-Out Double-Double | **no** | - | - | - | - | - |
| Five Guys cheeseburger | **no** | - | - | - | - | - |
| Shake Shack ShackBurger | **no** | - | - | - | - | - |
| Panda Express orange chicken | **no** | - | - | - | - | - |
| Olive Garden breadstick | **no** | - | - | - | - | - |
| Olive Garden chicken Alfredo | **no** | - | - | - | - | - |
| Applebee's sirloin steak | yes | APPLEBEE'S, 9 oz house sirloin steak (`fdc-169831`) | 1 | 65 | 12/15 | serving |
| Denny's Grand Slam breakfast | **no** | - | - | - | - | - |
| Cracker Barrel mac and cheese | yes | CRACKER BARREL, macaroni n' cheese (`fdc-169849`) | 1 | 74 | 13/15 | serving |
| IHOP pancakes | **no** | - | - | - | - | - |
| Cheesecake Factory cheesecake | **no** | - | - | - | - | - |
| Dairy Queen Blizzard | **no** | - | - | - | - | - |
| Arby's roast beef sandwich | yes | ARBY'S, roast beef sandwich, classic (`fdc-170791`) | 1 | 44 | 13/15 | each |
| Sweetgreen Harvest Bowl | **no** | - | - | - | - | - |
| Chinese restaurant fried rice | yes | Restaurant, Chinese, fried rice, without meat (`fdc-167668`) | 1 | 78 | 14/15 | cup |
| Movie theater popcorn | yes | Popcorn, movie theater, no butter added (`fdc-2708218`) | 1 | 47 | 13/15 | cup |

### Drinks (41 of 44)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Water | yes | Water, tap (`fdc-2710707`) | 2 | 47 | 13/15 | fl oz, cup |
| Sparkling water | yes | Sanzo, Mango Sparkling Water (`fdc-2653505`) | 1 | 15 | 15/15 | fl oz |
| LaCroix | yes | Lacroix, Beach Plum Sparkling Water (`fdc-2560334`) | 1 | 5 | 5/15 | can |
| Coffee, brewed | yes | Coffee, brewed (`fdc-2710375`) | 3 | 47 | 13/15 | cup, fl oz |
| Coffee, decaf | yes | Coffee, brewed, decaffeinated (`fdc-2710452`) | 4 | 47 | 13/15 | cup, fl oz |
| Espresso | yes | Coffee, espresso (`fdc-2710378`) | 1 | 47 | 13/15 | fl oz |
| Latte with whole milk | yes | Coffee, Latte (`fdc-2710386`) | 1 | 47 | 13/15 | fl oz, cup |
| Cappuccino | yes | Coffee, Cappuccino (`fdc-2710472`) | 1 | 47 | 13/15 | fl oz, cup |
| Mocha | yes | Coffee, Cafe Mocha (`fdc-2710410`) | 1 | 47 | 13/15 | fl oz, cup |
| Cold brew coffee | yes | Signature Select, Cold Brew Coffee, Vanilla (`fdc-2658665`) | 2 | 15 | 15/15 | fl oz |
| Black tea | yes | O Organics, Unsweetened Organic Black Tea (`fdc-2603863`) | 4 | 7 | 7/15 | fl oz |
| Green tea | yes | Ssips, Brewed Green Tea (`fdc-2567014`) | 6 | 16 | 15/15 | fl oz |
| Chamomile tea | yes | Tea, hot, chamomile (`fdc-2710505`) | 1 | 47 | 13/15 | cup, fl oz |
| Iced tea, sweetened | yes | Milo's, All Natural Famous Sweet Tea (`fdc-2585384`) | 3 | 6 | 6/15 | fl oz |
| Matcha latte | yes | Califia Farms, Matcha Almond Latte Green Tea with Almondmilk (`fdc-2670645`) | 2 | 15 | 15/15 | fl oz |
| Chai latte | yes | Bolthouse Farms, Vanilla Chai Soy & Tea Beverage (`fdc-2657517`) | 4 | 19 | 13/15 | fl oz |
| Orange juice | yes | Orange juice, 100%, NFS (`fdc-2709186`) | 2 | 47 | 13/15 | fl oz |
| Apple juice | yes | Apple juice, 100% (`fdc-2709320`) | 1 | 47 | 13/15 | fl oz |
| Cranberry juice cocktail | yes | Cranberry juice cocktail, bottled (`fdc-171903`) | 5 | 58 | 14/15 | cup, fl oz |
| Lemonade | yes | Lemonade, fruit juice drink (`fdc-2710570`) | 1 | 47 | 13/15 | fl oz |
| Coca-Cola | yes | Coca-Cola, Cola (`fdc-2678649`) | 1 | 6 | 6/15 | can |
| Diet Coke | yes | Diet Coke, Diet Cola (`fdc-2622180`) | 1 | 5 | 5/15 | can |
| Pepsi | yes | Pepsi, Cola (`fdc-2667569`) | 1 | 7 | 7/15 | fl oz |
| Sprite | yes | Beverages, carbonated, SPRITE, lemon-lime, without caffeine (`fdc-173206`) | 4 | 55 | 14/15 | fl oz |
| Dr Pepper | **no** | - | - | - | - | - |
| Mountain Dew | yes | Mountain Dew, Real Sugar Soda (`fdc-2493850`) | 1 | 6 | 6/15 | **none** |
| Ginger ale | yes | Shoprite, Ginger Ale (`fdc-2630034`) | 1 | 7 | 7/15 | fl oz |
| Gatorade | yes | Gatorade, Orange Thirst Quencher (`fdc-2656006`) | 1 | 8 | 8/15 | bottle |
| Red Bull | yes | Red Bull, Energy Drink, 12 Fl Oz, 4 Count (`fdc-2578050`) | 3 | 10 | 6/15 | can |
| Monster Energy | yes | Energy drink (Monster) (`fdc-2710747`) | 2 | 47 | 13/15 | can, fl oz |
| Coconut water | yes | Coconut water, unsweetened (`fdc-2707572`) | 2 | 47 | 13/15 | fl oz |
| Kombucha | yes | Tea, kombucha (`fdc-2710509`) | 1 | 47 | 13/15 | fl oz, bottle |
| Hot chocolate | yes | Hot chocolate / cocoa, made with non-dairy milk (`fdc-2705475`) | 3 | 47 | 13/15 | cup, fl oz |
| Protein shake, ready to drink | yes | Muscle Milk, Protein Shake, Chocolate (`fdc-2460427`) | 1 | 17 | 14/15 | fl oz |
| Beer, regular | yes | Beer (`fdc-2710616`) | 1 | 47 | 13/15 | can, fl oz |
| Light beer | yes | Beer, light (`fdc-2710617`) | 1 | 47 | 13/15 | can, fl oz |
| IPA | **no** | - | - | - | - | - |
| Red wine | yes | Wine, red (`fdc-2710688`) | 1 | 47 | 13/15 | fl oz, glass |
| White wine | yes | Wine, white (`fdc-2710689`) | 1 | 47 | 13/15 | fl oz, glass |
| Champagne | **no** | - | - | - | - | - |
| Vodka | yes | Vodka (`fdc-2710704`) | 1 | 47 | 13/15 | fl oz |
| Whiskey | yes | Whiskey (`fdc-2710700`) | 1 | 47 | 13/15 | fl oz |
| Margarita | yes | Margarita (`fdc-2710638`) | 1 | 47 | 13/15 | fl oz, each |
| Hard seltzer | yes | Hard seltzer (`fdc-2710622`) | 1 | 47 | 13/15 | can, fl oz |

### Packaged products (70 of 77)

| Item | Found | Match | Rank | Nutrients | Label | Household unit |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| Oreo cookies | yes | Oreo, Chocolate Sandwich Cookies (`fdc-2679450`) | 1 | 15 | 15/15 | packet |
| Chips Ahoy | yes | Chips Ahoy!, Milk Chocolate Cookies (`fdc-2655814`) | 1 | 15 | 15/15 | each |
| Lay's Classic potato chips | **no** | - | - | - | - | - |
| Doritos Nacho Cheese | yes | Doritos, Nacho Cheese Tortilla Chips (`fdc-2672168`) | 1 | 14 | 14/15 | each |
| Doritos Cool Ranch | yes | Doritos, Cool Ranch Tortilla Chips (`fdc-2496966`) | 1 | 14 | 14/15 | each |
| Cheetos Crunchy | yes | Cheetos, Crunchy Cheese Flavored Snacks (`fdc-2658128`) | 1 | 14 | 14/15 | serving |
| Pringles Original | yes | Pringles, Crisps Original 5.2oz (`fdc-2775576`) | 1 | 15 | 15/15 | each |
| Goldfish crackers | yes | Crackers, cheese (Goldfish) (`fdc-2708152`) | 1 | 47 | 13/15 | each, cup |
| Ritz crackers | yes | Ritz, Crackers (`fdc-2500723`) | 1 | 15 | 15/15 | each |
| Cheez-It | yes | Crackers, cheese (Cheez-It) (`fdc-2708151`) | 3 | 47 | 13/15 | each |
| Triscuit | yes | Triscuit, Original Crackers (`fdc-2679118`) | 1 | 15 | 15/15 | each |
| Wheat Thins | yes | Wheat Thins, Original Snacks (`fdc-2655819`) | 1 | 15 | 15/15 | each |
| SkinnyPop popcorn | yes | Skinnypop, Popcorn (`fdc-2628454`) | 1 | 14 | 12/15 | **none** |
| Snickers bar | yes | Snickers, Peanuts, Caramel, Nougat Bar (`fdc-2673392`) | 2 | 15 | 15/15 | bar |
| Reese's Peanut Butter Cups | yes | Candies, REESE'S Peanut Butter Cups (`fdc-168763`) | 1 | 51 | 14/15 | each, packet |
| Kit Kat | yes | Kit Kat, Crisp Wafers in Milk Chocolate (`fdc-2667931`) | 1 | 15 | 15/15 | packet |
| M&M's Peanut | yes | Candies, MARS SNACKFOOD US, M&M's Peanut Chocolate Candies (`fdc-169582`) | 1 | 51 | 14/15 | packet, each, cup, serving |
| Twix | yes | Candies, MARS SNACKFOOD US, TWIX Caramel Cookie Bars (`fdc-168768`) | 4 | 51 | 14/15 | bar, packet |
| Hershey's Milk Chocolate | yes | Hershey's, Milk Chocolate Standard Bar (`fdc-2769915`) | 3 | 15 | 15/15 | bar |
| Skittles | yes | Skittles, Original Bite Size Candies (`fdc-2675182`) | 2 | 8 | 8/15 | each |
| KIND bar, dark chocolate nuts & sea salt | yes | Kind, Dark Chocolate Nuts & Sea Salt Bars (`fdc-2601851`) | 1 | 18 | 15/15 | bar |
| Clif Bar chocolate chip | yes | Clif Bar, Chocolate Chip Minis Snack-Size Energy Bar (`fdc-2666948`) | 1 | 17 | 15/15 | bar |
| Quest protein bar | yes | Quest, S'mores Protein Bars (`fdc-2669769`) | 1 | 16 | 15/15 | bar |
| RXBAR | yes | Rxbar, Chocolate Sea Salt (`fdc-2628806`) | 1 | 14 | 14/15 | bar |
| Nature Valley crunchy oats 'n honey | yes | Nature Valley, Crunchy Oats 'n Honey Granola Bar (`fdc-2770747`) | 1 | 12 | 12/15 | bar |
| Pop-Tarts strawberry | yes | Kellogg's Pop-Tarts, Frosted Strawberry (`fdc-2649699`) | 1 | 21 | 15/15 | **none** |
| Eggo waffles | yes | Eggo, Strawberry Waffles (`fdc-2657678`) | 1 | 15 | 15/15 | each |
| Quaker instant oatmeal | yes | Quaker, Maple & Brown Sugar Instant Oatmeal (`fdc-2600524`) | 1 | 18 | 15/15 | packet |
| Chobani Greek yogurt | yes | Chobani, Greek Yogurt, Plain (`fdc-1924595`) | 1 | 14 | 13/15 | each |
| Yoplait strawberry yogurt | yes | Yoplait, Strawberry Original Low Fat Yogurt (`fdc-2212121`) | 2 | 12 | 11/15 | serving |
| Fage Total 0% | yes | Fage, Total 0% Nonfat Greek Strained Yogurt (`fdc-2187461`) | 1 | 13 | 12/15 | cup |
| Oikos Triple Zero | yes | Oikos, Vanilla Triple Zero Blended Greek Nonfat Yogurt (`fdc-2098766`) | 1 | 14 | 13/15 | serving |
| Silk almond milk | yes | Silk, Unsweet Almondmilk (`fdc-2667730`) | 1 | 19 | 15/15 | cup |
| Oatly oat milk | yes | Oatly!, Oatmilk (`fdc-2677675`) | 1 | 20 | 15/15 | cup |
| Fairlife milk | **no** | - | - | - | - | - |
| Babybel cheese | yes | Babybel, Original Semisoft Cheese (`fdc-2552448`) | 1 | 14 | 14/15 | each |
| Philadelphia cream cheese | yes | Philadelphia, Original Cream Cheese Spread (`fdc-2676047`) | 1 | 15 | 15/15 | tbsp |
| Kraft Singles | yes | Kraft, Singles American Cheese (`fdc-2594746`) | 2 | 15 | 15/15 | slice |
| Kraft Macaroni & Cheese | yes | Kraft, Macaroni & Cheese Dinner (`fdc-2211073`) | 1 | 15 | 15/15 | serving |
| Jif peanut butter | yes | Jif, 12 OUNCE CREAMY PEANUT BUTTER Each (`fdc-2776011`) | 1 | 16 | 15/15 | tbsp |
| Skippy peanut butter | yes | Skippy, Creamy Peanut Butter (`fdc-2674433`) | 1 | 15 | 12/15 | tbsp |
| Heinz ketchup | yes | Heinz, Tomato Ketchup (`fdc-2654525`) | 1 | 15 | 15/15 | tbsp |
| Hellmann's mayonnaise | yes | Hellmann's, Real Mayonnaise (`fdc-2566520`) | 1 | 9 | 7/15 | tbsp |
| Hidden Valley ranch | **no** | - | - | - | - | - |
| Rao's marinara | yes | Rao's, Marinara Sauce (`fdc-2603273`) | 1 | 15 | 15/15 | **none** |
| Prego pasta sauce | yes | Prego, Mushroom Pasta Sauce, 24 oz Jar (`fdc-2778233`) | 1 | 15 | 15/15 | serving |
| Campbell's chicken noodle soup | yes | CAMPBELL'S, Chicken Noodle Soup, condensed (`fdc-171556`) | 1 | 34 | 12/15 | cup |
| Progresso soup | yes | Progresso, Vegetable Classics Lentil Soup (`fdc-2779059`) | 2 | 15 | 15/15 | cup |
| Annie's mac and cheese | yes | Annie's, Organic Shells & White Cheddar Macaroni & Cheese (`fdc-2747426`) | 1 | 16 | 15/15 | cup |
| Barilla spaghetti | yes | Barilla, Spaghetti Pasta (`fdc-2570691`) | 1 | 19 | 14/15 | serving |
| Uncle Ben's / Ben's Original rice | yes | Ben's Original, Jasmine Rice (`fdc-2633893`) | 1 | 15 | 15/15 | cup |
| Dave's Killer Bread | yes | Dave's Killer Bread, 21 Whole Grains and Seeds Organic Bread (`fdc-2674263`) | 1 | 27 | 13/15 | slice |
| Thomas' English muffins | yes | George Weston Bakeries, Thomas English Muffins (`fdc-167515`) | 1 | 18 | 9/15 | serving |
| Mission flour tortillas | yes | Mission, Fajita Flour Tortillas (`fdc-2657276`) | 2 | 15 | 15/15 | each |
| Ezekiel bread | **no** | - | - | - | - | - |
| Oscar Mayer bacon | yes | Oscar Mayer, Original Naturally Hardwood Smoked Bacon (`fdc-2615776`) | 2 | 14 | 12/15 | slice |
| Tyson chicken nuggets | yes | Tyson, Chicken Nuggets (`fdc-2617888`) | 1 | 16 | 12/15 | each |
| StarKist chunk light tuna | yes | Starkist, Chunk Light in Water Tuna (`fdc-2657835`) | 1 | 21 | 15/15 | can |
| Amy's bean and cheese burrito | **no** | - | - | - | - | - |
| Lean Cuisine | yes | Lean Cuisine, Grilled Chicken Caesar (`fdc-2777317`) | 1 | 17 | 15/15 | packet, serving |
| Healthy Choice Power Bowl | yes | Healthy Choice, Pesto Chicken Pasta Pulled Chicken with Vegetables Served on Rotini Pasta in A Kale Pesto Sauce Power Bowls (`fdc-2623382`) | 1 | 19 | 15/15 | each, serving |
| DiGiorno pepperoni pizza | yes | DIGIORNO Pizza, pepperoni topping, rising crust, frozen, baked (`fdc-170760`) | 1 | 51 | 13/15 | slice |
| Hot Pockets | yes | HOT POCKETS, meatballs & mozzarella stuffed sandwich, frozen (`fdc-172107`) | 1 | 60 | 14/15 | each |
| Ben & Jerry's ice cream | yes | Ben & Jerry's, Cherry Garcia Ice Cream (`fdc-2616813`) | 1 | 15 | 15/15 | serving |
| Haagen-Dazs vanilla | yes | Haagen-Dazs, Vanilla Ice Cream (`fdc-2479031`) | 1 | 15 | 15/15 | serving |
| Halo Top | yes | Halo Top, Vanilla Bean Frozen Dessert (`fdc-2651731`) | 1 | 16 | 15/15 | serving |
| Premier Protein shake | yes | Premier Protein, Chocolate High Protein Shake (`fdc-2622653`) | 1 | 34 | 15/15 | each |
| Optimum Nutrition Gold Standard whey | **no** | - | - | - | - | - |
| Ensure nutrition shake | yes | Ensure, Original Vanilla Nutrition Shake (`fdc-2214337`) | 1 | 31 | 14/15 | bottle |
| SlimFast shake | yes | Beverages, SLIMFAST, Meal replacement, High Protein Shake, Ready-To-Drink, 3-2-1 plan (`fdc-173170`) | 3 | 50 | 14/15 | bottle |
| Orgain protein powder | yes | Orgain, Chocolate Flavored Sport Protein Powder (`fdc-2640603`) | 1 | 14 | 14/15 | scoop |
| V8 vegetable juice | yes | V8, Original 100% Vegetable Juice, 11.5 fl oz Can (`fdc-2775979`) | 1 | 17 | 15/15 | can |
| Tropicana orange juice | yes | Tropicana, Orange Juice (`fdc-2501660`) | 1 | 10 | 9/15 | fl oz |
| Good Culture cottage cheese | yes | Good Culture, Cottage Cheese (`fdc-2665020`) | 1 | 15 | 15/15 | **none** |
| Trader Joe's Mandarin Orange Chicken | **no** | - | - | - | - | - |
| Kirkland Signature protein bar | yes | Kirkland Signature, Peanut Butter & Semisweet Chocolate Chip Chewy Protein Bars (`fdc-2417296`) | 1 | 15 | 15/15 | bar |
| Siete tortilla chips | yes | Siete, Ranch Grain Free Tortilla Chips (`fdc-2653380`) | 1 | 15 | 15/15 | each |
