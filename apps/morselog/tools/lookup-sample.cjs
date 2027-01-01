#!/usr/bin/env node
'use strict';
// How much of what people log does the food catalog hold? A fixed list of everyday foods, dishes, drinks, restaurant items and
// packaged products is looked up with the App's own search, and every item is judged: found or not, which food, the nutrients
// it reports, and whether it can be logged in the household units people use for it.
//
//   node tools/lookup-sample.cjs            write evidence/lookup/lookup.{json,md}
//   node tools/lookup-sample.cjs --check    look everything up again and require identical files
//   node tools/lookup-sample.cjs --snapshot print one measurement of the second list as JSON
//
// evidence/lookup/first-measurement.json (first list, 2026-12-23) and second-list-first-look.json (second list, 2026-12-31) were
// each written once, on the catalogs of those moments, and the report compares with them.
// The list was written from general knowledge, not from the catalog's names, and no item was dropped for being missing.
// One line per item:   item | units | query | must match | must not match
//   units           household units a person would log it in; `a/b` = either one will do (see UNITS)
//   query           what the person types (default: the item); `;` separates a second wording, tried only when the first fails
//   must match      words the food's name must hold for an honest match (default: every word of the item); `a/b` = either word,
//                   `~x_y` = the text "x y" anywhere. For a brand or restaurant item this names the brand and the product.
//   must not match  words that make it another food
// A group also names the food categories its items belong to ('' = any), so "cherry tomatoes" is not met by a pasta with them.
// "Found" means that such a food is on the first page of results (20). The best match is the highest-ranked such food
// that offers one of the household units, or simply the highest-ranked one when none does.
const fs = require('node:fs');
const path = require('node:path');
const APP_DIR = path.join(__dirname, '..');
const OUT_DIR = path.join(APP_DIR, 'evidence', 'lookup');
const PAGE = 20;
const packageData = require('../src/data.cjs');

const GROUPS = [
  ['Fruit', 'fruits nuts-seeds', `
Apple|each|apple|apple/apples|juice pie sauce applesauce candied baked chips dried
Banana|each|banana|banana/bananas|bread chips pepper baked
Orange|each|orange|orange/oranges|juice soda chicken peel drink
Clementine|each|clementine|clementine/clementines
Grapes|cup/each|grapes|grape/grapes|juice jelly leaves
Strawberries|cup/each|strawberries|strawberry/strawberries raw/fresh|
Blueberries|cup|blueberries|blueberry/blueberries raw/fresh/frozen|muffin
Raspberries|cup|raspberries|raspberry/raspberries raw/fresh/frozen
Blackberries|cup|blackberries|blackberry/blackberries raw/fresh/frozen
Watermelon|cup/slice|watermelon|watermelon|seeds candy
Cantaloupe|cup/slice|cantaloupe|cantaloupe
Pineapple|cup/slice|pineapple|pineapple raw/fresh|
Mango|cup/each|mango|mango/mangos|dried juice
Peach|each|peach|peach/peaches raw/fresh
Nectarine|each|nectarine|nectarine/nectarines
Plum|each|plum|plum/plums|dried sauce
Pear|each|pear|pear/pears raw/fresh|prickly
Cherries|cup/each|cherries|cherry/cherries raw/fresh/sweet|pie
Kiwi|each|kiwi|kiwi/kiwifruit
Avocado|each/cup|avocado|avocado/avocados|oil dressing dip
Grapefruit|each|grapefruit|grapefruit|juice
Lemon|each|lemon|lemon/lemons raw|juice
Lime|each|lime|lime/limes raw|juice
Papaya|cup/each|papaya|papaya raw
Pomegranate|cup/each|pomegranate|pomegranate/pomegranates|juice
Dates|each|dates|date/dates|
Raisins|cup/packet|raisins|raisin/raisins|bread bran cookie
Dried cranberries|cup|dried cranberries|cranberry/cranberries dried|
Applesauce|cup|applesauce
Fruit cup, canned mixed fruit|cup|fruit cocktail|fruit cocktail/mixed
Coconut, shredded|cup/tbsp|shredded coconut|coconut shredded/dried/flaked
Figs|each|figs|fig/figs|cookie newton bar`],
  ['Vegetables', 'vegetables legumes spices-herbs', `
Broccoli, cooked|cup|cooked broccoli;broccoli|broccoli cooked/boiled/steamed|cheese sauce soup restaurant
Broccoli, raw|cup|broccoli raw|broccoli raw
Carrots, raw|each/cup|carrots|carrot/carrots raw
Baby carrots|each/cup|baby carrots|carrots baby|blend vegetable vegetables
Spinach, raw|cup|spinach|spinach raw
Kale, raw|cup|kale|kale raw
Romaine lettuce|cup|romaine lettuce|romaine
Iceberg lettuce|cup|iceberg lettuce|iceberg
Spring mix salad greens|cup|spring mix;mixed salad greens|greens/mix salad/spring|dressing
Tomato|each/slice|tomato|tomato/tomatoes raw/fresh|
Cherry tomatoes|cup/each|cherry tomatoes;grape tomatoes|tomatoes/tomato cherry/grape|blend glazed vegetables
Cucumber|cup/each|cucumber|cucumber|
Red bell pepper|each/cup|red bell pepper;sweet red pepper|pepper/peppers red bell/sweet
Jalapeno|each|jalapeno|jalapeno pepper/peppers|stuffed cheese pickled
Onion|each/cup|onion|onion/onions raw|rings
Green onions|each/cup|green onions|onion/onions/scallions green/spring/scallions
Garlic|each/tsp|garlic|garlic raw/fresh/clove|
Mushrooms|cup|mushrooms|mushroom/mushrooms raw/white/fresh|soup
Zucchini|cup/each|zucchini|zucchini|bread pickled
Cauliflower|cup|cauliflower|cauliflower|pickled green
Green beans|cup|green beans|beans green/string
Asparagus|each/cup|asparagus|asparagus
Brussels sprouts|cup/each|brussels sprouts|brussels sprouts
Cabbage|cup|cabbage|cabbage|kimchi
Celery|each/cup|celery|celery raw
Corn on the cob|each|corn on the cob|corn cob
Sweet corn, canned|cup|canned corn|corn canned|oil
Peas, frozen|cup|frozen peas|pea/peas frozen|carrots onions soup blackeyed
Edamame|cup|edamame|edamame
Potato, baked|each|baked potato|potato/potatoes baked|sweet chips
Mashed potatoes|cup|mashed potatoes|potato/potatoes mashed|sweet
Sweet potato, baked|each/cup|baked sweet potato;sweet potato baked|sweet potato/potatoes baked
Butternut squash|cup|butternut squash|squash butternut
Beets|cup/each|beets|beet/beets|pickled
Eggplant|cup|eggplant|eggplant|parmesan pickled
Bok choy|cup|bok choy|choy/pak
Artichoke hearts|cup/each|artichoke hearts|artichoke/artichokes
Kimchi|cup|kimchi
Sauerkraut|cup|sauerkraut
Dill pickles|each/slice|dill pickles;pickles dill|pickle/pickles dill
Stir-fried vegetables, frozen mix|cup|stir fry vegetables;mixed vegetables frozen|vegetables/vegetable mixed/stir/blend`],
  ['Beans, soy and plant protein', '', `
Black beans, canned|cup|black beans|beans black|soup
Chickpeas|cup|chickpeas|chickpeas/chickpea/garbanzo|flour
Kidney beans|cup|kidney beans|beans kidney
Pinto beans|cup|pinto beans|beans pinto
Refried beans|cup|refried beans|beans refried
Baked beans|cup|baked beans|beans baked
Lentils, cooked|cup|lentils|lentils/lentil|soup flour
Tofu|cup/slice/each|tofu|tofu|fried dried-frozen fermented
Tempeh|cup/slice/serving|tempeh|tempeh
Seitan|slice/serving/cup|seitan;wheat gluten|seitan/gluten|burrito
Hummus|tbsp/cup|hummus
Falafel|each|falafel
Beyond Burger|each|beyond burger|beyond burger
Impossible Burger|each|impossible burger|impossible burger
Veggie burger|each|veggie burger|veggie/vegetarian/vegetable burger/burgers/patty`],
  ['Grains, rice and pasta', 'grains-pasta cereals soups-sauces nuts-seeds meals-sides', `
White rice, cooked|cup|white rice|rice white cooked|glutinous fried
Brown rice, cooked|cup|brown rice|rice brown cooked
Jasmine rice|cup|jasmine rice|rice jasmine
Quinoa, cooked|cup|quinoa|quinoa cooked
Couscous|cup|couscous|couscous|dry
Farro|cup|farro|farro|soup
Oatmeal, cooked|cup|oatmeal|oatmeal/oats cooked/prepared/water
Rolled oats, dry|cup|rolled oats|oats/oat rolled/dry/regular|
Steel cut oats|cup|steel cut oats|oats steel
Spaghetti, cooked|cup|spaghetti;pasta cooked|spaghetti/pasta cooked|squash spinach
Whole wheat pasta|cup|whole wheat pasta;whole grain pasta|pasta/spaghetti ~whole_wheat/~whole_grain|51%
Egg noodles|cup|egg noodles|noodles egg|dry
Ramen noodles, instant|packet/cup/serving|ramen noodles|ramen/noodles ramen/instant
Rice noodles|cup|rice noodles|noodles rice
Gluten-free pasta|cup|gluten free pasta|pasta ~gluten
Grits|cup|grits|grits
Polenta|cup/slice|polenta|polenta
All-purpose flour|cup|all purpose flour|flour ~all-purpose/~all_purpose
Almond flour|cup|almond flour|flour almond
Cornstarch|tbsp|cornstarch|cornstarch`],
  ['Bread and bakery', 'baked-goods sweets', `
White bread|slice|white bread|bread white
Whole wheat bread|slice|whole wheat bread|bread ~whole_wheat/~whole-wheat
Sourdough bread|slice|sourdough bread|bread sourdough
Rye bread|slice|rye bread|bread rye
Multigrain bread|slice|multigrain bread|bread multigrain/~multi-grain
Gluten-free bread|slice|gluten free bread|bread ~gluten
Baguette|slice/each|baguette;french bread|baguette/french bread/baguette
Bagel|each|bagel|bagel/bagels|chips
Everything bagel|each|everything bagel|bagel/bagels everything
English muffin|each|english muffin|muffin/muffins english|sandwich
Croissant|each|croissant|croissant|sandwich
Flour tortilla|each|flour tortilla|tortilla/tortillas flour/wheat
Corn tortilla|each|corn tortilla|tortilla/tortillas corn|chips
Pita bread|each|pita bread|pita|chips
Naan|each|naan|naan
Hamburger bun|each|hamburger bun|bun/buns/roll/rolls hamburger
Hot dog bun|each|hot dog bun|bun/buns/roll/rolls ~hot_dog/~hotdog/frankfurter
Dinner roll|each|dinner roll|roll/rolls dinner|gluten
Pancakes|each|pancakes|pancake/pancakes|syrup mix
Waffle|each|waffle|waffle/waffles|cone fries
French toast|slice|french toast|french toast|sticks
Blueberry muffin|each|blueberry muffin|muffin/muffins blueberry|toaster-type
Banana bread|slice|banana bread|bread banana
Cinnamon roll|each|cinnamon roll|cinnamon roll/rolls/bun|toasts cookie dough
Glazed donut|each|glazed doughnut;glazed donut|doughnut/doughnuts/donut/donuts glazed|crullers
Biscuit|each|biscuit|biscuit/biscuits|gravy sandwich
Scone|each|scone|scone/scones`],
  ['Breakfast cereal', 'cereals', `
Cheerios|cup|cheerios|cheerios|honey
Honey Nut Cheerios|cup|honey nut cheerios|cheerios honey
Frosted Flakes|cup|frosted flakes|~kellogg frosted flakes
Corn flakes|cup|corn flakes|corn flakes|frosted sugar
Raisin Bran|cup|raisin bran|raisin bran|muffin oats
Special K|cup|special k|~special_k|bar
Rice Krispies|cup|rice krispies|rice krispies|treats
Froot Loops|cup|froot loops|froot loops
Lucky Charms|cup|lucky charms|lucky charms|pancake
Cinnamon Toast Crunch|cup|cinnamon toast crunch|cinnamon toast crunch|popcorn mexican kit
Life cereal|cup|life cereal|life
Grape-Nuts|cup|grape-nuts;grape nuts|~grape-nuts/~grape_nuts
Frosted Mini-Wheats|cup|mini-wheats;frosted mini wheats|~mini-wheats/~mini_wheats
Granola|cup|granola|granola|bar bars
Muesli|cup|muesli|muesli
Instant oatmeal, maple brown sugar|packet/cup|instant oatmeal maple brown sugar;oatmeal maple|oatmeal/oats maple`],
  ['Dairy and eggs', 'dairy-eggs beverages fats-oils', `
Whole milk|cup/fl oz|whole milk|milk whole|chocolate
2% milk|cup/fl oz|2% milk|milk ~2%
Skim milk|cup/fl oz|skim milk|milk skim/nonfat/~fat_free
Chocolate milk|cup/fl oz|chocolate milk|milk chocolate|candy
Almond milk, unsweetened|cup/fl oz|unsweetened almond milk|almond milk/almondmilk unsweetened
Oat milk|cup/fl oz|oat milk|oat milk/oatmilk
Soy milk|cup/fl oz|soy milk|soy/soymilk milk/soymilk|chocolate
Half and half|tbsp/fl oz|half and half|~half_and_half/~half_&_half
Heavy cream|tbsp/cup|heavy cream|cream heavy|
Sour cream|tbsp|sour cream|cream sour|chips dip light
Butter, salted|tbsp|butter|butter|peanut almond cookie
Greek yogurt, plain nonfat|cup/serving|plain greek yogurt|yogurt greek plain ~nonfat/~non_fat/~fat-free
Strawberry yogurt|cup/serving|strawberry yogurt|yogurt strawberry|kit peach
Kefir|cup|kefir|kefir
Cottage cheese|cup|cottage cheese|cheese cottage|farmer's
Cream cheese|tbsp|cream cheese|cheese cream|light fat
Cheddar cheese|slice/cup/cube|cheddar cheese|cheese cheddar
Mozzarella cheese|slice/cup|mozzarella cheese|cheese mozzarella|stick
String cheese|each|string cheese|cheese string/stick
American cheese|slice|american cheese|cheese american
Swiss cheese|slice|swiss cheese|cheese swiss
Parmesan, grated|tbsp|parmesan cheese|cheese parmesan|fat
Feta cheese|cup|feta cheese|cheese feta
Goat cheese|tbsp/slice/cup/serving|goat cheese|cheese goat
Brie|slice/serving/cup|brie|brie
Ricotta cheese|cup|ricotta|ricotta
Egg, whole|each|egg|egg/eggs whole|noodle
Egg whites|each/cup/tbsp|egg white|egg white/whites|with dried
Scrambled eggs|each/cup|scrambled eggs|egg/eggs scrambled
Fried egg|each|fried egg|egg/eggs fried|rice
Hard-boiled egg|each|hard boiled egg;boiled egg|egg/eggs ~boiled
Cheese omelet|each|cheese omelet|omelet cheese`],
  ['Meat and poultry', 'beef pork poultry lamb-veal-game sausages-deli meals-sides', `
Chicken breast, cooked|each/cup|chicken breast|chicken breast|raw roll stewed
Chicken thigh|each|chicken thigh|chicken thigh
Rotisserie chicken|each/cup/slice|rotisserie chicken|chicken rotisserie|wing
Fried chicken|each|fried chicken|chicken fried|rice frozen potatoes sandwich
Chicken wings|each|chicken wings;chicken wing|chicken wing/wings|teriyaki marinated
Chicken drumstick|each|chicken drumstick|chicken drumstick/drumsticks
Ground turkey|cup/each/serving|ground turkey|turkey ground
Turkey breast, roasted|slice/cup/serving|turkey breast|turkey breast
Ground beef, 80/20|serving/each/cup|ground beef 80%|beef ground ~80%
Ground beef, 90% lean|serving/each/cup|ground beef 90%|beef ground ~90%
Hamburger patty|each|hamburger patty;beef patty|patty/patties beef/hamburger/ground|bun fast corned jalapeno
Ribeye steak|each/serving|ribeye steak;ribeye|~ribeye/~rib_eye/~rib-eye
Sirloin steak|each/serving|sirloin steak|beef/steak sirloin|denny's applebee's barrel friday's
Filet mignon|each/serving|filet mignon;beef tenderloin|beef/filet tenderloin/mignon
Pork chop|each|pork chop|pork chop/chops|stuffed
Pork tenderloin|slice/serving/each|pork tenderloin|pork tenderloin
Pulled pork|cup/serving|pulled pork|pork pulled/shredded/bbq/barbecue
Baby back ribs|each/serving|pork ribs|pork ribs/spareribs/~back_rib
Meatballs|each|meatballs|meatball/meatballs|soup sandwich meatless rican
Beef for stew|cup/serving/each|beef stew meat;beef for stew|beef stew/stewed|canned soup entree
Lamb chop|each|lamb chop|lamb chop/chops
Duck, roasted|cup/serving/each|duck|duck|egg sauce peking raw
Bacon|slice|bacon|bacon|turkey bits
Turkey bacon|slice|turkey bacon|bacon turkey
Ham, sliced|slice|ham|ham slice/sliced/deli/luncheon/cured/honey/smoked
Venison|serving/each/cup|venison|venison/deer`],
  ['Deli meats and sausages', 'sausages-deli pork beef poultry snacks', `
Turkey deli slices|slice|deli turkey;turkey breast luncheon|turkey deli/luncheon/sliced/lunchmeat
Roast beef, deli|slice|deli roast beef;roast beef|~roast_beef
Salami|slice|salami|salami
Pepperoni|slice|pepperoni|pepperoni|pizza
Bologna|slice|bologna|bologna
Hot dog, beef|each|beef hot dog;frankfurter beef|frankfurter/~hot_dog/frankfurters beef
Italian sausage|each|italian sausage|sausage italian
Breakfast sausage links|each|breakfast sausage links;pork sausage link|sausage/sausages link/links
Bratwurst|each|bratwurst|bratwurst
Chicken sausage|each|chicken sausage|sausage/sausages chicken|beef
Chorizo|each/serving|chorizo|chorizo
Beef jerky|each/serving|beef jerky|jerky beef`],
  ['Fish and seafood', 'fish-seafood', `
Salmon, cooked|each/serving/cup|salmon;salmon cooked|salmon cooked/baked/broiled/grilled/sauteed|raw canned
Smoked salmon|slice/serving/cup|smoked salmon|salmon smoked/lox
Tuna, canned in water|can/cup|canned tuna|tuna canned/can/water
Tuna steak|each/serving/cup|tuna steak;tuna cooked dry heat|tuna steak/yellowfin/bluefin/ahi
Shrimp, cooked|each/cup|shrimp|shrimp|raw
Cod|each/serving|cod|cod|oil crusted breaded
Tilapia|each|tilapia|tilapia|parmesan garlic crusted
Halibut|each/serving|halibut|halibut
Trout|each/serving|trout|trout
Sardines, canned|each/can|sardines|sardine/sardines
Crab|cup/each|crab|crab|cake soup
Lobster|cup/each|lobster|lobster|soup roll
Scallops|each/cup/serving|scallops|scallop/scallops|fried
Oysters|each|oysters|oyster/oysters|sauce mushroom
Fish sticks|each|fish sticks|fish stick/sticks
Calamari, fried|cup/each|fried calamari;squid fried|squid/calamari fried`],
  ['Nuts, seeds and nut butters', 'nuts-seeds legumes', `
Almonds|cup/each|almonds|almonds/almond|butter milk flour chocolate
Walnuts|cup/each|walnuts|walnuts/walnut|honey
Cashews|cup/each|cashews|cashews/cashew|butter
Pistachios|cup/each|pistachios|pistachios/pistachio/pistachios,
Pecans|cup/each|pecans|pecans/pecan|pie
Peanuts|cup|peanuts|peanuts|butter
Mixed nuts|cup|mixed nuts|nuts mixed
Macadamia nuts|cup/each|macadamia nuts|macadamia
Brazil nuts|each/cup|brazil nuts|brazil/brazilnuts
Sunflower seeds|cup/tbsp|sunflower seeds|sunflower seeds/seed/kernels
Pumpkin seeds|cup/tbsp|pumpkin seeds|pumpkin seeds
Chia seeds|tbsp|chia seeds|chia
Flaxseed, ground|tbsp|flaxseed;flax seed|~flaxseed/~flax_seed|oil
Peanut butter|tbsp|peanut butter|peanut butter|cookie cup
Almond butter|tbsp|almond butter|almond butter
Tahini|tbsp|tahini|tahini`],
  ['Oils, dressings and spreads', 'fats-oils sweets soups-sauces vegetables fruits', `
Olive oil|tbsp/tsp|olive oil|oil olive|spray
Canola oil|tbsp/tsp|canola oil|oil canola
Coconut oil|tbsp/tsp|coconut oil|oil coconut
Avocado oil|tbsp/tsp|avocado oil|oil avocado|spray chips
Cooking spray|serving/each/tsp|cooking spray|~spray
Mayonnaise|tbsp|mayonnaise|mayonnaise|light
Ranch dressing|tbsp|ranch dressing|dressing ranch
Italian dressing|tbsp|italian dressing|dressing italian|light fat
Caesar dressing|tbsp|caesar dressing|dressing caesar
Balsamic vinaigrette|tbsp|balsamic vinaigrette|balsamic
Margarine|tbsp|margarine|margarine
Honey|tbsp/tsp|honey|honey|
Jam, strawberry|tbsp|strawberry jam;jam|jam/jams/preserves
Maple syrup|tbsp|maple syrup|syrup/syrups maple
Chocolate hazelnut spread (Nutella)|tbsp|nutella;chocolate hazelnut spread|nutella/hazelnut|coffee
Guacamole|tbsp/cup|guacamole|guacamole`],
  ['Sauces, condiments and baking', 'soups-sauces spices-herbs sweets vegetables fruits baked-goods fats-oils', `
Ketchup|tbsp|ketchup;catsup|ketchup/catsup
Mustard, yellow|tsp/tbsp|mustard|mustard|greens seed
Barbecue sauce|tbsp|barbecue sauce|sauce barbecue/bbq
Soy sauce|tbsp|soy sauce|~soy_sauce
Hot sauce|tsp/tbsp|hot sauce|sauce hot/pepper
Sriracha|tsp/tbsp|sriracha|sriracha|mayo jam
Salsa|tbsp/cup|salsa|salsa
Marinara sauce|cup|marinara sauce|marinara/spaghetti
Pesto|tbsp/cup|pesto|pesto
Alfredo sauce|cup|alfredo sauce|alfredo sauce
Teriyaki sauce|tbsp|teriyaki sauce|teriyaki sauce
Fish sauce|tbsp|fish sauce|sauce fish
Gravy, turkey|cup/tbsp|turkey gravy|gravy turkey/poultry/chicken
Sugar, white|tsp/tbsp|sugar|sugar/sugars granulated/white
Brown sugar|tsp/tbsp/cup|brown sugar|sugar/sugars brown
Stevia|packet/tsp|stevia|stevia
Salt|tsp|salt|salt table
Black pepper|tsp|black pepper;ground black pepper|pepper black|seasoning blend steak
Cinnamon, ground|tsp|cinnamon;ground cinnamon|cinnamon ground
Vanilla extract|tsp|vanilla extract|vanilla extract
Apple cider vinegar|tbsp|apple cider vinegar;cider vinegar|vinegar cider
Lemon juice|tbsp|lemon juice|lemon juice
Cocoa powder|tbsp|cocoa powder|cocoa`],
  ['Snacks', 'snacks baked-goods sweets vegetables nuts-seeds pork sausages-deli', `
Potato chips|each/cup|potato chips|chips potato|
Tortilla chips|each/cup|tortilla chips|chips tortilla
Pretzels|each/cup|pretzels|pretzel/pretzels
Popcorn, buttered|cup|popcorn|popcorn
Saltine crackers|each|saltines|saltine/saltines|~fat-free
Graham crackers|each|graham crackers|graham
Rice cakes|each|rice cakes|~rice_cake
Trail mix|cup|trail mix|~trail_mix
Granola bar|bar|granola bar|granola bar/bars
Protein bar|bar|protein bar|protein bar/bars
Fig bar|each|fig bar;fig cookie|fig/figs bar/bars/cookie/cookies
Fruit snacks|packet/serving|fruit snacks|fruit snacks/snack
Cheese puffs|cup/each|cheese puffs|cheese puffs/puff/puffed
Pita chips|each/cup|pita chips|pita chips
Veggie straws|each/cup|veggie straws|straws/sticks veggie/vegetable
Seaweed snacks|packet/each/serving|seaweed snack|seaweed
Pork rinds|cup/serving|pork rinds|rinds/skins
Beef stick|each|beef stick|beef stick/sticks`],
  ['Sweets and desserts', 'sweets baked-goods dairy-eggs snacks', `
Dark chocolate|serving/each/bar|dark chocolate|chocolate dark
Milk chocolate bar|bar|milk chocolate bar;milk chocolate|chocolate milk
Chocolate chip cookie|each|chocolate chip cookie|cookie/cookies chip/chips
Oatmeal raisin cookie|each|oatmeal raisin cookie|cookie/cookies oatmeal
Brownie|each|brownie|brownie/brownies|mix iced creme batter dough butterscotch
Vanilla ice cream|cup|vanilla ice cream|ice cream/creams vanilla
Chocolate ice cream|cup|chocolate ice cream|ice cream/creams chocolate
Frozen yogurt|cup|frozen yogurt|yogurt/yogurts frozen
Sorbet|cup|sorbet|sorbet
Popsicle|each|popsicle;ice pop|popsicle/pop/pops
Apple pie|slice|apple pie|pie apple
Pumpkin pie|slice|pumpkin pie|pie pumpkin
Cheesecake|slice|cheesecake|cheesecake|fruit
Chocolate cake|slice|chocolate cake|cake chocolate|flourless mix
Cupcake|each|cupcake|cupcake
Chocolate pudding|cup|chocolate pudding|pudding/puddings chocolate
Jell-O|cup|gelatin dessert;jell-o|gelatin/~jell-o
Gummy bears|each/serving|gummy bears;gummy candy|gummy/gummies/gumdrops
Jelly beans|each/serving|jelly beans|jelly/jellybeans
Marshmallows|each|marshmallows|marshmallow/marshmallows|gummies
Hard candy|each|hard candy|candy/candies hard
Tiramisu|cup/slice/serving|tiramisu|tiramisu
Baklava|each|baklava|baklava`],
  ['Soups and stews', 'soups-sauces meals-sides legumes', `
Chicken noodle soup|cup|chicken noodle soup|soup chicken noodle/noodles
Tomato soup|cup|tomato soup|soup tomato
Vegetable soup|cup|vegetable soup|soup vegetable
Minestrone|cup|minestrone|minestrone
Clam chowder|cup|clam chowder|chowder clam
Cream of mushroom soup|cup|cream of mushroom soup|soup mushroom
Lentil soup|cup|lentil soup|soup lentil
Black bean soup|cup|black bean soup|soup bean black
Miso soup|cup|miso soup|soup miso
French onion soup|cup|french onion soup;onion soup|soup onion
Broccoli cheddar soup|cup|broccoli cheese soup|soup broccoli
Chili with beans|cup|chili with beans|chili beans
Chicken broth|cup|chicken broth|chicken broth/stock/bouillon
Bone broth|cup|bone broth|broth/stock bone/beef
Pho|cup|pho|pho|~no_meat`],
  ['Dishes', '', `
Cheese pizza|slice|cheese pizza|pizza cheese|stuffed gluten-free whole
Pepperoni pizza|slice|pepperoni pizza|pizza pepperoni|stuffed
Hamburger|each|hamburger|hamburger|bun helper
Cheeseburger|each|cheeseburger|cheeseburger
Hot dog on a bun|each|hot dog bun;hot dog|frankfurter/~hot_dog bun/sandwich|roll buns ~no_bun chili
Grilled cheese sandwich|each|grilled cheese sandwich;grilled cheese|sandwich cheese grilled/toasted
Peanut butter and jelly sandwich|each|peanut butter and jelly sandwich|sandwich peanut jelly
Turkey sandwich|each|turkey sandwich|sandwich turkey|wrap
Tuna salad|cup|tuna salad|tuna salad
Chicken salad|cup|chicken salad|chicken salad|spread
Egg salad|cup|egg salad|egg salad
BLT sandwich|each|blt;bacon lettuce tomato sandwich|~blt/~bacon,_lettuce/~bacon_and_lettuce/~bacon_sandwich
Mac and cheese|cup|macaroni and cheese|macaroni cheese
Spaghetti with meat sauce|cup|spaghetti with meat sauce;pasta with meat sauce;pasta sauce meat|spaghetti/pasta meat/meatballs/beef|~spaghetti_sauce canned helper hoops
Lasagna with meat|each/cup|lasagna with meat|lasagna meat/beef
Fettuccine Alfredo|cup|fettuccine alfredo;pasta cream sauce|alfredo/~cream_sauce fettuccine/fettucini/pasta/noodles|helper
Chicken Caesar salad|cup/serving|chicken caesar salad;caesar salad|salad caesar
Garden salad|cup|garden salad;lettuce salad|salad garden/lettuce/tossed/mixed|seafood
Coleslaw|cup|coleslaw|coleslaw
Potato salad|cup|potato salad|potato salad|german
Meatloaf|slice|meatloaf;meat loaf|meatloaf/~meat_loaf|vegetarian
Beef stroganoff|cup|beef stroganoff|stroganoff
Chicken pot pie|each/cup|chicken pot pie|~pot_pie
Shepherd's pie|cup|shepherd's pie|shepherd
Beef tacos|each|beef taco;taco with meat|taco/tacos beef/meat|burrito ~taco_bell salad
Chicken burrito|each|chicken burrito|burrito/burritos chicken
Bean and cheese burrito|each|bean and cheese burrito|burrito/burritos bean/beans cheese
Cheese quesadilla|each|cheese quesadilla|quesadilla cheese
Chicken quesadilla|each|chicken quesadilla|quesadilla/quesadillas chicken
Nachos with cheese|cup/serving/each|nachos|nachos
Enchiladas|each|enchilada|enchilada/enchiladas
Tamale|each|tamale|tamale/tamales
Chicken fajitas|each/cup|chicken fajita|fajita/fajitas chicken
Fried rice|cup|fried rice|rice fried
Orange chicken|cup/serving|orange chicken|chicken orange
General Tso's chicken|cup/serving|general tso|~general_tso
Kung pao chicken|cup|kung pao chicken|kung pao
Beef and broccoli|cup|beef and broccoli|beef broccoli
Sweet and sour pork|cup|sweet and sour pork|sweet sour pork
Lo mein|cup|lo mein|lo mein
Egg roll|each|egg roll|egg roll/rolls
Spring roll|each|spring roll|spring roll/rolls|wrapper chicken
Dumplings / potstickers|each|dumpling;potsticker|dumpling/dumplings/potstickers/potsticker/wonton
Dim sum, shumai|each|shumai;dim sum|shumai/~dim_sum
Pad Thai|cup|pad thai|pad thai
Thai green curry|cup/serving|thai green curry;green curry|curry thai/green
Chicken tikka masala|cup/serving|chicken tikka masala|tikka masala
Butter chicken|cup/serving|butter chicken|chicken ~butter_chicken/makhani|sauce
Chana masala|cup|chana masala|chana/chickpeas/chickpea masala/curry
Dal|cup|dal|dal/dahl
Samosa|each|samosa|samosa
Vegetable biryani|cup|vegetable biryani;biryani|biryani vegetable/vegetables
California roll|each|california roll|california roll
Salmon nigiri|each|sushi salmon;salmon nigiri|salmon ~topped/nigiri
Sashimi|each/serving|sashimi|sashimi
Teriyaki chicken|cup/each/serving|teriyaki chicken|teriyaki chicken|diet
Ramen bowl, restaurant|cup/serving|tonkotsu ramen;ramen bowl|ramen bowl/tonkotsu/restaurant/pork
Bibimbap|cup/serving|bibimbap|bibimbap
Korean BBQ beef, bulgogi|cup/serving|bulgogi|bulgogi|mandu sauce
Banh mi|each|banh mi|banh
Gyro|each|gyro|gyro
Shawarma|each|shawarma|shawarma
Greek salad|cup|greek salad|salad greek
Paella|cup|paella|paella
Risotto|cup|risotto|risotto
Gnocchi|cup|gnocchi|gnocchi
Eggplant Parmesan|cup/serving|eggplant parmesan|eggplant parmesan/parmigiana
Chicken Parmesan|each/serving|chicken parmesan|chicken parmesan/parmigiana
Quiche|slice|quiche|quiche
Jambalaya|cup|jambalaya|jambalaya
Gumbo|cup|gumbo|gumbo
Corned beef and cabbage|cup|corned beef and cabbage;corned beef|~corned_beef cabbage/vegetables
Poke bowl|cup/serving|poke bowl;poke|poke bowl
Stuffed peppers|each|stuffed pepper|pepper/peppers stuffed
French fries|each/cup/serving|french fries|fries/~french_fried|denny's wendy's barrel applebee's
Sweet potato fries|each/cup/serving|sweet potato fries|sweet potato/potatoes fries
Onion rings|each|onion rings|onion rings
Tater tots|each|tater tots|~tater_tots/~puffs
Mozzarella sticks|each|mozzarella sticks|mozzarella sticks
Buffalo wings|each|buffalo wings;buffalo chicken wings|wings/wing buffalo/hot|sauce seasoning
Chicken nuggets|each|chicken nuggets|nuggets/nugget chicken
Fish and chips|each/serving|fish and chips;fried fish|fish chips/fries
Breakfast burrito|each|breakfast burrito|burrito/burritos breakfast/egg
Avocado toast|slice|avocado toast|avocado toast|crackers
Smoothie, fruit|cup/fl oz|fruit smoothie|smoothie
Acai bowl|cup/serving|acai bowl;acai|acai bowl
Overnight oats|cup/serving/packet|overnight oats|oats overnight`],
  ['Restaurant and fast food', '', `
McDonald's Big Mac|each|big mac|~big_mac
McDonald's Quarter Pounder with Cheese|each|quarter pounder|~quarter_pounder cheese
McDonald's McChicken|each|mcchicken|~mcchicken
McDonald's Egg McMuffin|each|egg mcmuffin|~mcmuffin
McDonald's french fries|each/serving|mcdonald's french fries|~mcdonald fries
McDonald's Chicken McNuggets|each|mcnuggets|~mcnuggets
McDonald's Filet-O-Fish|each|filet-o-fish|~filet-o-fish
McDonald's hash browns|each/serving|mcdonald's hash browns;mcdonald's hash brown|~mcdonald ~hash_brown
Burger King Whopper|each|whopper|whopper
Wendy's Dave's Single|each|dave's single;wendy's hamburger|~wendy ~dave's/~single/~classic_single
Wendy's chili|cup/serving|wendy's chili|~wendy chili|canned
Wendy's Frosty|each/serving/cup|wendy's frosty|frosty
Chick-fil-A Chicken Sandwich|each|chick-fil-a chicken sandwich|~chick-fil-a sandwich
Chick-fil-A nuggets|each|chick-fil-a nuggets;chick-n-strips|~chick-fil-a nuggets
Popeyes chicken sandwich|each|popeyes chicken sandwich|~popeyes sandwich
KFC Original Recipe chicken breast|each|kfc original recipe breast|kfc original breast
Taco Bell Crunchy Taco|each|taco bell taco|~taco_bell taco crunchy/original/hard
Taco Bell Bean Burrito|each|taco bell bean burrito|~taco_bell burrito bean
Chipotle chicken burrito bowl|each/serving|chipotle burrito bowl;chipotle chicken bowl|chipotle bowl
Chipotle chips and guacamole|serving|chipotle guacamole|chipotle guacamole
Subway turkey sub, 6 inch|each|subway turkey|subway turkey
Subway Italian B.M.T.|each|subway b.m.t.;subway italian|subway ~b.m.t.
Domino's pepperoni pizza|slice|domino's pepperoni pizza|~domino pepperoni
Pizza Hut pan pizza, cheese|slice|pizza hut cheese pizza pan|~pizza_hut cheese
Papa John's cheese pizza|slice|papa john's cheese pizza|~papa_john cheese
Starbucks Caffe Latte|fl oz/each/cup|starbucks caffe latte;starbucks latte|starbucks latte|creamer
Starbucks Frappuccino|fl oz/each/bottle|starbucks frappuccino;frappuccino|frappuccino
Starbucks egg bites|each/serving|starbucks egg bites|starbucks egg
Dunkin' glazed donut|each|dunkin glazed donut|~dunkin glazed|syrup
Dunkin' iced coffee|fl oz/each/cup|dunkin iced coffee|~dunkin coffee iced
Panera broccoli cheddar soup|cup/serving|panera broccoli cheddar soup|panera broccoli
Panera Mac & Cheese|cup/serving|panera mac & cheese|panera mac
In-N-Out Double-Double|each|double-double|~double-double
Five Guys cheeseburger|each|five guys cheeseburger|~five_guys cheeseburger
Shake Shack ShackBurger|each|shackburger|~shackburger/~shake_shack
Panda Express orange chicken|serving/cup|panda express orange chicken|~panda_express orange
Olive Garden breadstick|each|olive garden breadstick|~olive_garden breadstick/breadsticks
Olive Garden chicken Alfredo|serving|olive garden alfredo|~olive_garden alfredo
Applebee's sirloin steak|each/serving|applebee's sirloin|~applebee sirloin
Denny's Grand Slam breakfast|serving|denny's grand slam|~denny slam
Cracker Barrel mac and cheese|serving|cracker barrel macaroni|~cracker_barrel macaroni
IHOP pancakes|each|ihop pancakes|ihop pancake/pancakes
Cheesecake Factory cheesecake|slice|cheesecake factory cheesecake|~cheesecake_factory
Dairy Queen Blizzard|each/serving|dairy queen blizzard|~dairy_queen/~blizzard
Arby's roast beef sandwich|each|arby's roast beef|~arby
Sweetgreen Harvest Bowl|each/serving|sweetgreen harvest bowl|sweetgreen
Chinese restaurant fried rice|cup/serving|restaurant chinese fried rice|~restaurant,_chinese rice
Movie theater popcorn|cup|movie theater popcorn|popcorn movie/theater/~theatre`],
  ['Drinks', 'beverages', `
Water|fl oz/cup|water|water tap/bottled/drinking
Sparkling water|fl oz/can|sparkling water|water sparkling/carbonated
LaCroix|can/fl oz|lacroix|~lacroix/~la_croix
Coffee, brewed|cup/fl oz|coffee|coffee brewed|decaffeinated
Coffee, decaf|cup/fl oz|decaf coffee;coffee decaffeinated|coffee decaf/decaffeinated|frozen latte
Espresso|fl oz/each|espresso|espresso
Latte with whole milk|fl oz/cup|latte|latte coffee
Cappuccino|fl oz/cup|cappuccino|cappuccino
Mocha|fl oz/cup|cafe mocha;mocha|mocha coffee
Cold brew coffee|fl oz/cup/can/bottle|cold brew coffee|coffee ~cold_brew
Black tea|cup/fl oz|black tea|tea black
Green tea|cup/fl oz|green tea|tea green|cucumber
Chamomile tea|cup/fl oz|chamomile tea|tea chamomile
Iced tea, sweetened|cup/fl oz|sweet tea;iced tea sweetened|tea sweet/sweetened/iced
Matcha latte|cup/fl oz|matcha latte;matcha|matcha
Chai latte|cup/fl oz|chai latte;chai|chai|bar mix protein
Orange juice|cup/fl oz|orange juice|juice orange
Apple juice|cup/fl oz|apple juice|juice apple
Cranberry juice cocktail|cup/fl oz|cranberry juice|juice cranberry cocktail
Lemonade|cup/fl oz|lemonade|lemonade
Coca-Cola|can/fl oz|coca-cola|~coca-cola/~coke
Diet Coke|can/fl oz|diet coke|~diet_coke
Pepsi|can/fl oz|pepsi|pepsi
Sprite|can/fl oz|sprite|sprite|zero
Dr Pepper|can/fl oz|dr pepper|~dr_pepper/~dr._pepper|berry
Mountain Dew|can/fl oz|mountain dew|~mountain_dew/~mtn_dew|amp
Ginger ale|can/fl oz|ginger ale|~ginger_ale|whiskey
Gatorade|bottle/fl oz|gatorade|gatorade
Red Bull|can/fl oz|red bull|~red_bull|edition
Monster Energy|can/fl oz|monster energy|monster|ultra low
Coconut water|cup/fl oz|coconut water|~coconut_water|sweetened
Kombucha|cup/fl oz/bottle|kombucha|kombucha
Hot chocolate|cup/fl oz|hot chocolate;cocoa hot|~hot_chocolate/~hot_cocoa/~cocoa,_hot
Protein shake, ready to drink|bottle/fl oz/each/cup|protein shake|protein shake
Beer, regular|can/fl oz|beer|beer|root ginger batter
Light beer|can/fl oz|light beer|beer light
IPA|can/fl oz|ipa;india pale ale|ipa/~pale_ale
Red wine|fl oz/glass|red wine|wine red|vinegar
White wine|fl oz/glass|white wine|wine white
Champagne|fl oz/glass|champagne;sparkling wine|champagne/~sparkling_wine|punch
Vodka|fl oz|vodka|vodka
Whiskey|fl oz|whiskey|whiskey
Margarita|fl oz/glass/each|margarita|margarita|pizza
Hard seltzer|can/fl oz|hard seltzer|seltzer`],
  ['Packaged products', '', `
Oreo cookies|each/packet|oreo|oreo cookies/cookie|gluten mcflurry golden
Chips Ahoy|each|chips ahoy|~chips_ahoy
Lay's Classic potato chips|each/serving|lay's classic|~lay's_classic
Doritos Nacho Cheese|each/serving|doritos nacho cheese|doritos nacho
Doritos Cool Ranch|each/serving|doritos cool ranch|doritos cool|reduced
Cheetos Crunchy|each/serving|cheetos crunchy;cheetos|cheetos|flamin
Pringles Original|each/serving|pringles original|pringles
Goldfish crackers|each/cup|goldfish crackers|goldfish
Ritz crackers|each|ritz crackers|ritz
Cheez-It|each|cheez-it|~cheez-it|double
Triscuit|each|triscuit|triscuit|garlic
Wheat Thins|each|wheat thins|~wheat_thins|reduced
SkinnyPop popcorn|cup|skinnypop|~skinnypop/~skinny_pop
Snickers bar|bar|snickers|snickers|ice
Reese's Peanut Butter Cups|each/packet|reese's peanut butter cups|~reese cups/cup
Kit Kat|bar/each/packet|kit kat|~kit_kat|donut-flavored
M&M's Peanut|packet/each/cup/serving|m&m's peanut|~m&m peanut
Twix|bar/each/packet|twix|twix|bark creme
Hershey's Milk Chocolate|bar/serving|hershey's milk chocolate|~hershey milk chocolate bar/standard/plain|ice reesesticks
Skittles|packet/each/serving|skittles|skittles
KIND bar, dark chocolate nuts & sea salt|bar|kind dark chocolate nuts sea salt|kind nuts/nut|zero
Clif Bar chocolate chip|bar|clif bar chocolate chip|clif
Quest protein bar|bar|quest protein bar|quest bar/bars
RXBAR|bar|rxbar|~rxbar
Nature Valley crunchy oats 'n honey|bar|nature valley oats honey|~nature_valley
Pop-Tarts strawberry|each|pop-tarts strawberry|~pop-tarts/~pop_tarts strawberry
Eggo waffles|each|eggo waffles|eggo
Quaker instant oatmeal|packet/serving|quaker instant oatmeal|quaker oatmeal/oats
Chobani Greek yogurt|serving/each/cup|chobani greek yogurt|chobani
Yoplait strawberry yogurt|serving/each/cup|yoplait strawberry|yoplait|oui peach
Fage Total 0%|serving/cup|fage total 0%|fage
Oikos Triple Zero|serving/each/cup|oikos triple zero|oikos
Silk almond milk|cup|silk almond milk|silk almond/almondmilk
Oatly oat milk|cup|oatly|oatly
Fairlife milk|cup/bottle|fairlife|fairlife milk|chocolate
Babybel cheese|each|babybel|babybel|light
Philadelphia cream cheese|tbsp|philadelphia cream cheese|philadelphia
Kraft Singles|slice|kraft singles|kraft singles/american|free
Kraft Macaroni & Cheese|cup/serving/packet|kraft macaroni & cheese|kraft macaroni|applebee's
Jif peanut butter|tbsp|jif peanut butter|jif|reduced
Skippy peanut butter|tbsp|skippy peanut butter|skippy
Heinz ketchup|tbsp|heinz ketchup|heinz ketchup
Hellmann's mayonnaise|tbsp|hellmann's mayonnaise|~hellmann
Hidden Valley ranch|tbsp|hidden valley ranch|~hidden_valley|simply
Rao's marinara|cup|rao's marinara|~rao's
Prego pasta sauce|cup/serving|prego|prego
Campbell's chicken noodle soup|cup|campbell's chicken noodle soup|~campbell noodle/noodles
Progresso soup|cup|progresso soup|progresso
Annie's mac and cheese|cup/serving|annie's macaroni|~annie's
Barilla spaghetti|cup/serving|barilla spaghetti|barilla
Uncle Ben's / Ben's Original rice|cup/serving/packet|ben's original rice;uncle ben's|~ben's
Dave's Killer Bread|slice|dave's killer bread|~dave's_killer
Thomas' English muffins|each/serving|thomas' english muffins|~thomas muffin/muffins
Mission flour tortillas|each|mission flour tortillas|mission tortillas/tortilla
Ezekiel bread|slice|ezekiel bread|ezekiel
Oscar Mayer bacon|slice|oscar mayer bacon|~oscar_mayer bacon
Tyson chicken nuggets|each|tyson chicken nuggets|tyson nuggets/chicken
StarKist chunk light tuna|can/serving/packet|starkist light tuna;starkist|~starkist light
Amy's bean and cheese burrito|each|amy's burrito|~amy's burrito/burritos
Lean Cuisine|each/packet/serving|lean cuisine|~lean_cuisine
Healthy Choice Power Bowl|each/serving|healthy choice power bowl|~healthy_choice ~power_bowl
DiGiorno pepperoni pizza|slice|digiorno pepperoni pizza|~digiorno
Hot Pockets|each|hot pockets|~hot_pockets
Ben & Jerry's ice cream|cup/serving|ben & jerry's|~ben_&_jerry|dough
Haagen-Dazs vanilla|cup/serving|haagen-dazs vanilla|~haagen
Halo Top|cup/serving|halo top|~halo_top|mix pops
Premier Protein shake|bottle/each/fl oz/serving|premier protein|~premier_protein
Optimum Nutrition Gold Standard whey|scoop|optimum nutrition whey|~optimum_nutrition/~gold_standard
Ensure nutrition shake|bottle/fl oz|ensure|ensure
SlimFast shake|bottle/each/fl oz|slimfast shake;slim-fast shake|~slimfast/~slim-fast/~slim_fast shake|mix powder
Orgain protein powder|scoop|orgain|orgain
V8 vegetable juice|cup/can/fl oz/serving|v8;v8 vegetable juice|v8 vegetable
Tropicana orange juice|cup/fl oz|tropicana orange juice|tropicana
Good Culture cottage cheese|cup|good culture cottage cheese|~good_culture
Trader Joe's Mandarin Orange Chicken|cup/serving|trader joe's orange chicken|~trader_joe orange
Kirkland Signature protein bar|bar|kirkland protein bar|kirkland bar/bars
Siete tortilla chips|each/serving|siete chips|siete tortilla`]
];

// Household units, matched against the portion labels a food offers. `each` is a whole item: any label that names a thing
// or a size rather than a volume, a slice, a serving or a weight.
const UNITS = {
  cup: /\bcups?\b/, tbsp: /\b(tbsp|tablespoons?)\b/, tsp: /\b(tsp|teaspoons?)\b/, 'fl oz': /\bfl\.? ?oz\b/,
  slice: /\b(slices?|strips?|piece)\b/, cube: /\b(cube|cubic)/, can: /\bcans?\b/, bottle: /\b(bottles?|can or bottle)\b/,
  bar: /\bbars?\b/, scoop: /\bscoops?\b/, glass: /\b(glass|serving \(5 fl oz\))/, packet: /\b(packets?|packages?|pack|pouch|bag|box|envelope)\b/,
  serving: /\b(servings?|container|order|bowl|fillet|steak|patty|portion|package|pack|bag|pouch|box|tray|meal|platter|plate|salad|entree)\b/
};
const NOT_EACH = /\b(cups?|tbsp|tablespoons?|tsp|teaspoons?|fl\.? ?oz|quart|pint|gallon|liter|ml|slices?|servings?|cubic|surface|linear|packages?|pack|box|bag|pouch|container|cans?|bottles?|ounces?|oz|lb|pounds?|100 g)\b/;
// A weight written after the thing itself ("roll, 1.5 oz.") or in brackets does not make it a weight.
const thing = label => label.replace(/\([^)]*\)/g, '').replace(/,\s*[\d./ ]+(oz|g)\.?$/, '');
const offers = (unit, labels) => labels.some(l => (unit === 'each' ? !NOT_EACH.test(thing(l)) : UNITS[unit].test(l)));

// The nutrients a US Nutrition Facts label must list (21 CFR 101.9(c)).
const LABEL = ['energy', 'fat', 'saturated', 'trans', 'cholesterol', 'sodium', 'carbs', 'fiber', 'sugars', 'added_sugars', 'protein', 'vitamin_d',
  'calcium', 'iron', 'potassium'];

const plain = s => s.toLowerCase().replace(/[\u2018\u2019]/g, "'");
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function termTest(term) {
  const tests = term.split('/').map(t => t.startsWith('~') ? (x => n => n.includes(x))(t.slice(1).replace(/_/g, ' '))
    : (re => n => re.test(n))(new RegExp('(^|[^a-z0-9])' + escape(t) + '(e?s)?($|[^a-z0-9])')));
  return n => tests.some(f => f(n));
}
// The second list (tools/lookup-unseen.txt), in the same format.
const UNSEEN_FILE = path.join(__dirname, 'lookup-unseen.txt');
const UNSEEN = fs.readFileSync(UNSEEN_FILE, 'utf8').split(/^## /m).slice(1).map(part => {
  const [head, ...lines] = part.split('\n'), [name, categories = ''] = head.split('|').map(s => s.trim());
  return [name, categories, lines.filter(l => l && !l.startsWith('#')).join('\n')];
});
function readItems(list = GROUPS) {
  const items = [];
  for (const [group, categories, text] of list) for (const line of text.split('\n').filter(Boolean)) {
    const [item, units, query, must, not] = line.split('|');
    const words = plain(must || item.split(',')[0]).split(' ').filter(Boolean);
    items.push({group, item, categories: categories ? new Set(categories.split(' ')) : null, units: units.split('/'), queries: (query || item).split(';'),
      must: words.map(termTest), not: plain(not || '').split(' ').filter(Boolean).map(termTest)});
  }
  return items;
}

// The rules above were fixed before anything was looked up. Afterwards every match was read, and these, which the rules accept
// but a person would not, are struck out: [item, name of the food, why]. This can only lower the count.
const STRUCK = [
  // first list
  ['Champagne', /^Dos Equis|Seltzer/, 'a seltzer with champagne flavour'], ['Dr Pepper', /Cherry|Berry|Cream/, 'another flavour'], ['Hidden Valley ranch', /Dip\b/, 'a dip, not the dressing'],
  ['Barilla spaghetti', /Protein|Veggie|Vegetable/, 'another kind of spaghetti'], ["Amy's bean and cheese burrito", /Non-Dairy|Rice|Southwestern|Gluten/i, 'another burrito'],
  ["Nature Valley crunchy oats 'n honey", /Granola$|Protein Granola/, 'loose granola, not the bar'], ['Kit Kat', /Lemon|Crunch|Duos/, 'another flavour'], ['Skittles', /Cotton Candy/i, 'cotton candy'],
  ['Red Bull', /Sugar ?free|Zero/i, 'the sugar-free kind'], ['Cheese pizza', /^Topping/, 'the topping alone'], ['Popeyes chicken sandwich', /Po Boy|Wrap/, 'another sandwich'],
  ['Chipotle chicken burrito bowl', /^(?!Chipotle, )/, "another chain's"], ['Chipotle chips and guacamole', /^Chipotle, Guacamole/, 'without the chips'], ['Olive Garden chicken Alfredo', /^(?!.*Chicken)/, 'without chicken'],
  ['Risotto', /Bites|Shrimp/, 'fried bites, or shrimp with risotto'], ['Coca-Cola', /Powerade/, 'a sports drink by the same maker'], ['Fried egg', /omelet/i, 'an omelet'], ['Cheese puffs', /pastry/, 'a pastry'], ['Hot sauce', /Thai/, 'a Thai sauce'],
  ['French fries', /with (chili|cheese)/, 'with a topping'], ['Lemonade', /powder/, 'the powder'], ['Garden salad', /chicken|turkey/i, 'with meat'], ['Korean BBQ beef, bulgogi', /Pork|Chicken/, 'not beef'],
  // second list
  ['Quiznos sub', /^(?!.*(\bSub\b|Flatbread|, 4"|, 8"|, 12"|Club))|Lay'?s/, 'not a sub'], ["CiCi's Pizza buffet slice", /^(?!.*Pizza, .*(Pizza|Crust))|Dessert/, 'not a pizza'], ["Papa Murphy's pizza", /Dessert/, 'a dessert'],
  ["Marco's Pizza cheese pizza", /\bSub\b/, 'a sub'], ['Pizza Hut Supreme pizza', /Cavatini/, 'a pasta dish'], ['Chuck E. Cheese pizza', /Dessert|Apple Pie/, 'a dessert'], ['Starbucks Pumpkin Spice Latte', /^(?!Starbucks, )/, "another chain's"],
  ["P.F. Chang's chicken lettuce wraps", /Vegetarian|Sauce/, 'without chicken, or a sauce'], ['Bob Evans sausage gravy and biscuits', /^(?!.*Biscuit)/, 'without the biscuits'], ['Perkins pancakes', /Dippers|Potato/, 'not plain pancakes'],
  ['Whataburger burger', /^Whataburger, (?!Whataburger|Jr$|Justaburger)/, 'not a burger'], ["Hardee's sausage biscuit", /Egg/, 'another biscuit'], ["Long John Silver's battered fish", /Taco|Sandwich/, 'not the fish alone'],
  ['Boston Market rotisserie chicken', /Bowl|Carver|Salad|Soup/, 'a dish with it'], ['Jack in the Box taco', /Monster/, 'another taco'], ['White Castle slider', /Fish|Chicken|Turkey|Veggie|Surf/, 'another slider'], ['Checkers fries', /Loaded|Chili|Bites/, 'fries with something'],
  ["Auntie Anne's original pretzel", /^(?!.*Original Pretzel)|Dog/, 'another flavour'], ["Famous Dave's ribs", /Burnt Ends|Tips/, 'another cut'], ['Baskin-Robbins ice cream scoop', /Float|Quart/, 'not a scoop'], ['Hooters wings', /Shrimp/, 'not wings'],
  ['Beef pho', /no meat/, 'without meat'], ['Chicken adobo', /./, 'a Mexican or chipotle dish, not the Filipino one'], ['Tostada', /Salad|Pizza|Kitchen/i, 'another dish'], ['Jerk chicken', /Turnover|Pizza/, 'another dish'],
  ['Philly cheesesteak', /Omelette|Potstickers|Pizza/, 'another dish'], ['Shrimp tempura', /Roll/, 'a sushi roll'], ['Pot roast with vegetables', /^(Tongue|Potato from)/, 'another dish'], ['Cornbread', /^Chicken/, 'with chicken'],
  ['Udon noodle soup', /Noodles$/, 'noodles only'], ['Chex Mix Traditional', /Muddy|Bars/, 'another product'], ['Sour Patch Kids', /Lolli|Frozen|Soda/, 'another product'], ['Milky Way', /Caramel|Midnight/, 'another flavour'],
  ['AriZona green tea', /Cucumber|Diet/, 'another flavour'], ["Stouffer's lasagna", /Meatless/, 'another kind'], ["Land O'Lakes butter", /Cocoa/, 'a cocoa mix']
];
const struck = (item, food) => STRUCK.some(([i, re]) => i === item.item && re.test(food.name));

// Why an item is missing, for the report. Items without a line here: no source used has a record of it.
const NOT_LISTED = 'MenuStat does not cover the chain';
const WHY = {'Korean BBQ beef, bulgogi': 'in the catalog only as a rice bowl', 'Pasta carbonara': 'in the catalog under other names, such as chicken carbonara and bucatini carbonara', 'Shrimp tempura': 'only as a sushi roll', 'Jerk chicken': 'only as a pizza and a turnover',
  'AriZona green tea': 'only other flavours', "Stouffer's lasagna": 'only the meatless one', 'Shake Shack ShackBurger': NOT_LISTED + "; its own terms forbid copying", 'Shake Shack crinkle cut fries': NOT_LISTED + "; its own terms forbid copying",
  'Cheesecake Factory cheesecake': NOT_LISTED + '; its own terms forbid copying', 'Cheesecake Factory avocado eggrolls': NOT_LISTED + '; its own terms forbid copying',
  'Sweetgreen Harvest Bowl': NOT_LISTED + '; its own terms forbid copying', 'Sweetgreen Kale Caesar': NOT_LISTED + '; its own terms forbid copying',
  'Popeyes chicken sandwich': 'sold since 2019; the table is of January 2018', 'Chipotle chicken burrito bowl': 'the chain publishes the parts, which are in the catalog, not the bowl', "Moe's Southwest Grill burrito": 'the chain publishes the parts, not the burrito',
  'IPA': "beers of other makers are left out of a chain's list; plain beer is in", "Amy's bean and cheese burrito": 'no label record of this one', "Trader Joe's Mandarin Orange Chicken": 'no label record; orange chicken is in',
  "Papa John's garlic dipping sauce": 'in the table, beyond the limit of sauces for one chain', "Chili's baby back ribs": 'the chain lists its ribs under other names, which are in the catalog', 'Starbucks Pumpkin Spice Latte': 'in the table, beyond the limit of drinks for one chain',
  "Long John Silver's battered fish": 'the chain lists it by the fish: battered cod and pollock are in the catalog', 'Texas Roadhouse roll': NOT_LISTED, 'Waffle House waffle': NOT_LISTED, "Cracker Barrel chicken n' dumplins": NOT_LISTED, 'Cinnabon Classic Roll': NOT_LISTED,
  'Au Bon Pain chicken noodle soup': NOT_LISTED, "Raising Cane's chicken fingers": NOT_LISTED, 'Buffalo Wild Wings traditional wings': NOT_LISTED, 'Cold Stone Creamery ice cream': NOT_LISTED, 'Costco food court hot dog': NOT_LISTED,
  'Cava bowl': NOT_LISTED, 'Jollibee Chickenjoy': NOT_LISTED, 'Pret A Manger sandwich': NOT_LISTED, 'Crumbl cookie': NOT_LISTED};

// ---- look up and judge ----
// The first page of results for each wording, cut to the foods that are the item itself.
// The household units the App offers for a food: its portions, and fluid ounces when its values are given by volume.
const labelsOf = food => [...food.portions.map(p => p.label), ...(food.per === 'ml' && !food.portions.some(p => p.label === 'fl oz') ? ['fl oz'] : [])];
function lookUp(foods, state, item) {
  for (const [i, query] of item.queries.entries()) {
    const page = foods.search(state, {query, scope: 'catalog', limit: PAGE}).items;
    const hits = page.map((x, k) => ({food: packageData.get().foods.get(x.id), rank: k + 1})).filter(({food}) => {
      const name = plain(food.name + ' | ' + food.source_name);   // the display name and the source's own
      return (!item.categories || item.categories.has(food.category)) && item.must.every(f => f(name)) && !item.not.some(f => f(name)) && !struck(item, food);
    }).map(h => ({...h, unit: item.units.filter(u => offers(u, labelsOf(h.food))), nutrients: Object.keys(h.food.nutrients).length}));
    if (hits.length) {
      return {query, wording: i + 1, matches: hits.length, best: hits.find(h => h.unit.length) || hits[0], fullest: Math.max(...hits.map(h => h.nutrients))};
    }
  }
  // Not in the catalog: what the search offers instead, dropping leading words (usually the brand) until something comes back.
  const words = item.queries[0].split(' ');
  let nearest = [];
  for (let i = 0; i < words.length && !nearest.length; i++) nearest = foods.search(state, {query: words.slice(i).join(' '), scope: 'catalog', limit: 1}).items;
  return {query: item.queries[0], wording: null, matches: 0, best: null, nearest: nearest[0] ? nearest[0].name : null};
}

function measure(list) {
  const foods = require('../src/foods.cjs'), {emptyRecords} = require('./seed-areas.cjs');
  const state = {profile: {units: {}}, days: [], entries: [], custom_foods: [], recipes: [], target_versions: [], biometrics: [], catalog_corrections: [], ...emptyRecords()};
  return readItems(list).map(item => {
    const r = lookUp(foods, state, item), f = r.best && r.best.food;
    return {group: item.group, item: item.item, query: r.query, found: !!f, second_wording: r.wording > 1, rank: f ? r.best.rank : null,
      food_id: f ? f.id : null, name: f ? f.name : null, release: f ? f.release : null, matches_on_page: r.matches,
      nutrients: f ? r.best.nutrients : null, most_nutrients: f ? r.fullest : null, label_missing: f ? LABEL.filter(k => !(k in f.nutrients)) : null,
      units_wanted: item.units, units_met: f ? r.best.unit : [], units_offered: f ? labelsOf(f) : [], nearest: f ? null : r.nearest};
  });
}

// ---- report ----
// The lists and everything that decides a match, so that two measurements can be shown to use the same rules.
const RULES = require('node:crypto').createHash('sha256').update(JSON.stringify([GROUPS, Object.entries(UNITS).map(([k, r]) => [k, r.source]), NOT_EACH.source, PAGE, LABEL])).digest('hex');
const LIST2 = require('node:crypto').createHash('sha256').update(fs.readFileSync(UNSEEN_FILE)).digest('hex');
const FIRST = path.join(OUT_DIR, 'first-measurement.json'), FIRST_2 = path.join(OUT_DIR, 'second-list-first-look.json');
const pct = (n, d) => (d ? Math.round(n / d * 1000) / 10 : 0) + '%';
const mean = list => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length * 10) / 10 : 0);
const read = file => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
function summarize(rows) {
  const found = rows.filter(r => r.found);
  return {items: rows.length, found: found.length, with_household_unit: found.filter(r => r.units_met.length).length,
    first_wording: found.filter(r => !r.second_wording).length, top_three: found.filter(r => r.rank <= 3).length,
    mean_nutrients: mean(found.map(r => r.nutrients)), mean_label_nutrients: mean(found.map(r => LABEL.length - r.label_missing.length))};
}
// The first list as version 2 was delivered (its evidence/lookup/lookup.json, commit c91a624b).
const VERSION_2 = {foods: 18770, sha256: 'b3f4b6ec80dfb16e8a1bf9aa8bf8dc86e8bc614afee71f1665632e459ec40edd', total: {items: 604, found: 558, with_household_unit: 537}};
function report(rows, rows2) {
  const all = [...rows, ...rows2], pack = packageData.get(), manifest = require('../data/catalog-manifest.json'), first = read(FIRST), first2 = read(FIRST_2);
  const groups = [...GROUPS, ...UNSEEN].map(([g]) => ({group: g, list: GROUPS.some(x => x[0] === g) ? 1 : 2, ...summarize(all.filter(r => r.group === g))}));
  const total = summarize(rows), total2 = summarize(rows2), found = all.filter(r => r.found), missing = all.filter(r => !r.found), nutrientCount = pack.registry.length;
  const releases = [...pack.releases.values()].map(r => ({id: r.id, dataset: r.dataset, matches: found.filter(x => x.release === r.id).length}));
  const byNutrient = pack.registry.map(n => ({id: n.id, name: n.name, foods: found.filter(r => n.id in pack.foods.get(r.food_id).nutrients).length}));
  if (first && first.rules_sha256 !== RULES) throw new Error('The first list or its rules changed since the first measurement; the figures would not compare.');
  if (first2 && first2.list_sha256 !== LIST2) throw new Error('The second list changed since its first look; the figures would not compare.');
  const json = {schema: 'morselog.lookup.v2', catalog: {foods: manifest.catalog.foods, sha256: manifest.catalog.sha256}, rules_sha256: RULES, second_list_sha256: LIST2, page: PAGE, label_nutrients: LABEL,
    second_list: {first_look: first2 && first2.first_look.total, before_restaurants: first2 && first2.before_restaurants.total, now: total2}, first_list: {first_measurement: first && first.total, version_2: VERSION_2, now: total},
    groups, releases, nutrients: byNutrient, items: all};
  const L = [], row = c => L.push('| ' + c.map(x => String(x).replace(/\|/g, '/')).join(' | ') + ' |'), n = x => x.toLocaleString('en-US');
  L.push('# Is the food catalog complete enough? Two lists of everyday items, looked up', '',
    'Written by `tools/lookup-sample.cjs` (do not edit by hand); `node tools/lookup-sample.cjs --check` repeats it.', '');
  if (first2) L.push('**' + first2.first_look.total.found + ' of ' + first2.first_look.total.items + ' items (' + pct(first2.first_look.total.found, first2.first_look.total.items) + ') of a list written before any of them was searched for were found at the first look.** ' +
    'That is the estimate for an item nobody has checked. The higher figures below are of lists whose gaps were closed afterwards.', '');
  L.push('## Result', '');
  row(['List', 'Measurement', 'Foods in the catalog', 'Found', 'Share', 'Of these, with the household unit']); row([':---', ':---', '---:', '---:', '---:', '---:']);
  const line = (list, label, foods, t) => row([list, label, n(foods), t.found + ' of ' + t.items, pct(t.found, t.items), t.with_household_unit + ' (' + pct(t.with_household_unit, t.found) + ')']);
  if (first2) { line('Second list', 'before the restaurant foods (' + first2.measured_on + ')', first2.before_restaurants.catalog.foods, first2.before_restaurants.total);
    line('Second list', '**first look**, restaurant foods in, chosen by rule (' + first2.measured_on + ')', first2.first_look.catalog.foods, first2.first_look.total); }
  line('Second list', 'now, its gaps closed where a source has the item', manifest.catalog.foods, total2);
  if (first) line('First list', 'first measurement (' + first.measured_on + '), before well-known products were added', first.catalog.foods, first.total);
  line('First list', 'version 2 as delivered', VERSION_2.foods, VERSION_2.total);
  line('First list', 'now, its gaps closed where a source has the item', manifest.catalog.foods, total);
  L.push('', '### How it was done', '',
    '- **The lists.** The first holds ' + total.items + ' foods, dishes, drinks, restaurant items and packaged products in ' + GROUPS.length + ' groups. The second (`tools/lookup-unseen.txt`) holds ' + total2.items + ' more restaurant items, dishes and packaged products. ' +
      'It was committed on 2026-12-31, before the restaurant foods were chosen and before any of its items was searched for. Two small edits followed within minutes, still before any result was seen: three items that the first list already had were taken out, and in four soups the unit "bowl", which this tool does not know, became "serving". ' +
      'The second edit changes no item and no word that decides a match; it bears only on the household unit, and it was committed later, together with the results. Up to nine random rows of 15 chains and the names of the chains in the table had been seen by then. Items likely to be missing were kept on purpose: chains no source covers, foods sold only since 2018. ' +
      'Both were written from general knowledge, and nothing was collected from Cronometer.',
    '- **The lookup.** Each item is typed into the App\'s own search (`morselog.foods.search`, catalog only). It is **found** when it is on the first page of ' + PAGE + ' results: a similar food, another flavour of the product or a sauce named after the dish does not count (where the item is only a brand, any product of that line does). ' +
      'The words that decide this were written with the lists. The match shown is the highest-ranked one that offers a household unit for the item, or the highest-ranked one when none does.',
    '- **Reading the matches.** Every match was then read, and foods that the rules accept but a person would not were struck out (the table `STRUCK` in the tool, ' + STRUCK.length + ' lines). This only lowers the figures; it was done for all measurements of the second list and for the present one of the first.' +
      (first2 ? ' By the rules alone, the first look found ' + first2.first_look.by_rules_alone + '.' : ''),
    '- **What was closed afterwards.** After the first measurement of the first list, well-known products were added (' + manifest.known_products.found + ' of ' + manifest.known_products.products + ' in `' + manifest.known_products.list + '`). After the first look of the second list came ' + manifest.known_products.taken_by_id +
      ' dishes and products by id (`tools/added-products.txt`), more items for each chain, and a search that reads "taco bell taco" as a taco of Taco Bell. **So the present figures show what the catalog holds, not how it would do on a list it has never seen.**', '');
  L.push('The matched foods report ' + mean(found.map(r => r.nutrients)) + ' of the App\'s ' + nutrientCount + ' nutrients on average, and ' + mean(found.map(r => LABEL.length - r.label_missing.length)) + ' of the ' + LABEL.length + ' a US Nutrition Facts label must list (21 CFR 101.9). A nutrient the source does not report is shown as unknown, never as 0. ' +
    'Matches come from ' + releases.map(r => r.dataset + ' ' + r.matches).join('; ') + '.', '');
  L.push('### By group, now', '');
  row(['List', 'Group', 'Items', 'Found', 'Share', 'With the household unit', 'Nutrients (mean of ' + nutrientCount + ')', 'Label nutrients (mean of ' + LABEL.length + ')']);
  row([':---', ':---', '---:', '---:', '---:', '---:', '---:', '---:']);
  for (const g of groups) row([g.list === 1 ? 'First' : 'Second', g.group, g.items, g.found, pct(g.found, g.items), g.with_household_unit, g.mean_nutrients, g.mean_label_nutrients]);
  row(['First', '**All**', total.items, total.found, pct(total.found, total.items), total.with_household_unit, total.mean_nutrients, total.mean_label_nutrients]);
  row(['Second', '**All**', total2.items, total2.found, pct(total2.found, total2.items), total2.with_household_unit, total2.mean_nutrients, total2.mean_label_nutrients]);
  L.push('', '## Recipe lines and plain words', '',
    'The same question for the recipe importer and for one-word searches. The lists and what each line means are in `tests/workflows/ingredient-lines.txt` and `ingredient-lines-3.txt`, `tests/workflows/meals.cjs` and `tests/workflows/foods.cjs`; `npm test` runs them.', '');
  row(['Check', 'Version 2', 'First look', 'Now']); row([':---', '---:', '---:', '---:']);
  row(['50 common recipe lines, **written after the importer was finished**: the right food, with an amount', '36 of 50', '**43 of 50 (86%)**', '50 of 50']);
  row(['120 more, **written before the importer was changed again**, on 2027-01-01', '-', '**87 of 120 (73%)**', '112 of 120']);
  row(['212 common recipe lines the importer was improved on', '173 of 212', '-', '212 of 212']);
  row(['64 ingredients: the importer proposes the first plain match of the search that can be measured by the cup', '49 of 64', '-', '63 of 64']);
  row(['68 plain words ("banana", "rice", "coffee", "egg"): the plain food is first', '-', '-', '68 of 68']);
  L.push('', 'The one difference between importer and search is quinoa, on purpose: "1 cup quinoa" in a recipe is measured dry, and a person who logs quinoa has eaten it cooked. Of the 8 of the 120 lines that are left, 7 have the right food, which no source weighs by the cup, the head or the sheet, and "sourdough bread" becomes French bread, where the USDA counts it. The first looks were taken once, on 2026-12-31 and 2027-01-01, and cannot be repeated.', '');
  L.push('## Gaps', '', '### Not in the catalog (' + missing.length + ')', '', 'The last column is what the search offers for the same words, or for the words after the brand; it is a stand-in, not a match.', '');
  row(['List', 'Item', 'Typed', 'Why', 'Nearest result']); row([':---', ':---', ':---', ':---', ':---']);
  for (const r of missing) row([rows.includes(r) ? 'First' : 'Second', r.item, r.query, WHY[r.item] || 'no usable record in any source used', r.nearest || 'none']);
  const noUnit = found.filter(r => !r.units_met.length), byServing = noUnit.filter(r => pack.foods.get(r.food_id).per === 'serving');
  L.push('', '### Found, but without the household unit (' + noUnit.length + ')', '', byServing.length + ' of them are restaurant items whose weight the chain does not publish: they are logged by the serving, which is the item as sold.', '');
  row(['Item', 'Match', 'Unit wanted', 'Units offered']); row([':---', ':---', ':---', ':---']);
  for (const r of noUnit) row([r.item, r.name + ' (`' + r.food_id + '`)', r.units_wanted.join(' or '), r.units_offered.join('; ') || 'mass units only']);
  L.push('', '### Nutrients the matched foods do not report', '',
    'Label nutrients, by the number of the ' + found.length + ' matched foods that lack them: ' +
    LABEL.map(id => [pack.nutrient.get(id).name, found.filter(r => r.label_missing.includes(id)).length]).filter(([, c]) => c).sort((a, b) => b[1] - a[1]).map(([name, c]) => name + ' ' + c).join(', ') + '. ' +
    'Survey (FNDDS) foods report no trans fat or added sugars; restaurant tables report no vitamins or minerals besides sodium and, seldom, potassium.', '');
  L.push('All ' + nutrientCount + ' nutrients, by the share of matched foods that report them:', '');
  const bands = [['90% or more', .9, 2], ['50% to 90%', .5, .9], ['10% to 50%', .1, .5], ['under 10%', 1e-9, .1], ['none of them', -1, 1e-9]];
  row(['Share', 'Nutrients']); row([':---', ':---']);
  for (const [label, lo, hi] of bands) row([label, byNutrient.filter(x => x.foods / found.length >= lo && x.foods / found.length < hi).map(x => x.name).join(', ') || '-']);
  L.push('', '## Every item', '');
  const then = new Map((first2 ? first2.first_look.items : []).map(x => [x.item, x]));
  for (const g of groups) {
    L.push('### ' + g.group + ' (' + g.found + ' of ' + g.items + ')', '');
    const second = g.list === 2 && first2;
    row(['Item', 'Found', 'Match', 'Rank', 'Nutrients', 'Label', 'Household unit', ...(second ? ['First look'] : [])]); row([':---', ':---', ':---', '---:', '---:', '---:', ':---', ...(second ? [':---'] : [])]);
    for (const r of all.filter(x => x.group === g.group)) row([...(r.found ? [r.item, 'yes', r.name + ' (`' + r.food_id + '`)', r.rank, r.nutrients, (LABEL.length - r.label_missing.length) + '/' + LABEL.length, r.units_met.join(', ') || '**none**']
      : [r.item, '**no**', '-', '-', '-', '-', '-']), ...(second ? [then.get(r.item).name || '**no**'] : [])]);
    L.push('');
  }
  return {json: JSON.stringify(json, null, 1) + '\n', md: L.join('\n'), total, total2};
}
// One measurement of the second list, for evidence/lookup/second-list-first-look.json.
function snapshot() {
  const manifest = require('../data/catalog-manifest.json'), rows = measure(UNSEEN), kept = STRUCK.splice(0), alone = measure(UNSEEN).filter(r => r.found).length;
  STRUCK.push(...kept);
  return {catalog: manifest.catalog, by_rules_alone: alone, total: summarize(rows), items: rows.map(r => ({item: r.item, food_id: r.food_id, name: r.name}))};
}

function main() {
  if (process.argv.includes('--snapshot')) { console.log(JSON.stringify(snapshot())); return; }
  const out = report(measure(GROUPS), measure(UNSEEN)), files = {json: path.join(OUT_DIR, 'lookup.json'), md: path.join(OUT_DIR, 'lookup.md')};
  console.log(JSON.stringify({first_list: out.total, second_list: out.total2}));
  if (process.argv.includes('--check')) {
    const stale = Object.entries(files).filter(([k, f]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== out[k]).map(([, f]) => path.relative(APP_DIR, f));
    if (stale.length) console.error('stale: ' + stale.join(', ') + ' (run node tools/lookup-sample.cjs to rewrite)');
    process.exit(stale.length ? 1 : 0);
  }
  fs.mkdirSync(OUT_DIR, {recursive: true});
  for (const [k, f] of Object.entries(files)) fs.writeFileSync(f, out[k]);
  console.log('wrote ' + Object.values(files).map(f => path.relative(APP_DIR, f)).join(', '));
}

if (require.main === module) main();
module.exports = {GROUPS, UNSEEN, LABEL, measure};
