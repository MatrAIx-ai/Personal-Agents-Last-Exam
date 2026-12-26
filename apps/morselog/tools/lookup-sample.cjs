#!/usr/bin/env node
'use strict';
// How much of what people log does the food catalog hold? A fixed list of everyday foods, dishes, drinks, restaurant items and
// packaged products is looked up with the App's own search, and every item is judged: found or not, which food, the nutrients
// it reports, and whether it can be logged in the household units people use for it.
//
//   node tools/lookup-sample.cjs            write evidence/lookup/lookup.{json,md}
//   node tools/lookup-sample.cjs --check    look everything up again and require identical files
//   node tools/lookup-sample.cjs --first    write evidence/lookup/first-measurement.json (done once, on the catalog before the
//                                           well-known products were added; the report compares with it)
//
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
function readItems() {
  const items = [];
  for (const [group, categories, text] of GROUPS) for (const line of text.split('\n').filter(Boolean)) {
    const [item, units, query, must, not] = line.split('|');
    const words = plain(must || item.split(',')[0]).split(' ').filter(Boolean);
    items.push({group, item, categories: categories ? new Set(categories.split(' ')) : null, units: units.split('/'), queries: (query || item).split(';'),
      must: words.map(termTest), not: plain(not || '').split(' ').filter(Boolean).map(termTest)});
  }
  return items;
}

// The rules above were fixed before the well-known products were added to the catalog. Every match was then read again, and
// these, which the rules accept but a person would not, were struck out. This can only lower the count.
const STRUCK = {
  'Champagne': {'fdc-2657547': 'a seltzer with champagne flavour'},
  'Dr Pepper': {'fdc-2571100': 'the cherry flavour'},
  'Hidden Valley ranch': {'fdc-2597834': 'a dip, not the dressing'},
  'Barilla spaghetti': {'fdc-2623895': 'vegetable spaghetti', 'fdc-2631734': 'protein spaghetti'},
  "Amy's bean and cheese burrito": {'fdc-2452995': 'the non-dairy burrito', 'fdc-2630145': 'the one with rice'},
  "Nature Valley crunchy oats 'n honey": {'fdc-2746612': 'loose granola, not the bar'},
  'Kit Kat': {'fdc-2497524': 'the lemon flavour'},
  'Skittles': {'fdc-2585873': 'cotton candy'},
  'Red Bull': {'fdc-2578056': 'the sugar-free kind'}
};

// ---- look up and judge ----
// The first page of results for each wording, cut to the foods that are the item itself.
function lookUp(foods, state, item) {
  for (const [i, query] of item.queries.entries()) {
    const page = foods.search(state, {query, scope: 'catalog', limit: PAGE}).items;
    const hits = page.map((x, k) => ({food: packageData.get().foods.get(x.id), rank: k + 1})).filter(({food}) => {
      const name = plain(food.name);
      return (!item.categories || item.categories.has(food.category)) && item.must.every(f => f(name)) && !item.not.some(f => f(name)) && !STRUCK[item.item]?.[food.id];
    }).map(h => ({...h, unit: item.units.filter(u => offers(u, h.food.portions.map(p => p.label))), nutrients: Object.keys(h.food.nutrients).length}));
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

function measure() {
  const foods = require('../src/foods.cjs'), {emptyRecords} = require('./seed-areas.cjs');
  const state = {profile: {units: {}}, days: [], entries: [], custom_foods: [], recipes: [], target_versions: [], biometrics: [], catalog_corrections: [], ...emptyRecords()};
  return readItems().map(item => {
    const r = lookUp(foods, state, item), f = r.best && r.best.food;
    return {group: item.group, item: item.item, query: r.query, found: !!f, second_wording: r.wording > 1, rank: f ? r.best.rank : null,
      food_id: f ? f.id : null, name: f ? f.name : null, release: f ? f.release : null, matches_on_page: r.matches,
      nutrients: f ? r.best.nutrients : null, most_nutrients: f ? r.fullest : null, label_missing: f ? LABEL.filter(k => !(k in f.nutrients)) : null,
      units_wanted: item.units, units_met: f ? r.best.unit : [], units_offered: f ? f.portions.map(p => p.label) : [], nearest: f ? null : r.nearest};
  });
}

// ---- report ----
// The list and everything that decides a match, so that two measurements can be shown to use the same rules.
const RULES = require('node:crypto').createHash('sha256').update(JSON.stringify([GROUPS, Object.entries(UNITS).map(([k, r]) => [k, r.source]), NOT_EACH.source, PAGE, LABEL])).digest('hex');
const FIRST = path.join(OUT_DIR, 'first-measurement.json');
const pct = (n, d) => (d ? Math.round(n / d * 1000) / 10 : 0) + '%';
const mean = list => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length * 10) / 10 : 0);
function summarize(rows) {
  const found = rows.filter(r => r.found);
  return {items: rows.length, found: found.length, with_household_unit: found.filter(r => r.units_met.length).length,
    first_wording: found.filter(r => !r.second_wording).length, top_three: found.filter(r => r.rank <= 3).length,
    mean_nutrients: mean(found.map(r => r.nutrients)), mean_label_nutrients: mean(found.map(r => LABEL.length - r.label_missing.length))};
}
function report(rows) {
  const groups = GROUPS.map(([g]) => ({group: g, ...summarize(rows.filter(r => r.group === g))})), total = summarize(rows), found = rows.filter(r => r.found);
  const releases = [...packageData.get().releases.values()].map(r => ({id: r.id, dataset: r.dataset, matches: found.filter(x => x.release === r.id).length}));
  const nutrientCount = packageData.get().registry.length;
  const byNutrient = packageData.get().registry.map(n => ({id: n.id, name: n.name, foods: found.filter(r => n.id in packageData.get().foods.get(r.food_id).nutrients).length}));
  const manifest = require('../data/catalog-manifest.json');
  const first = fs.existsSync(FIRST) ? JSON.parse(fs.readFileSync(FIRST, 'utf8')) : null;
  const missing = rows.filter(r => !r.found);
  const two = first && first.catalog.sha256 !== manifest.catalog.sha256;
  if (two && first.rules_sha256 !== RULES) throw new Error('The list or the judging rules changed since the first measurement; the two figures would not compare.');
  const json = {schema: 'morselog.lookup.v1', catalog: {foods: manifest.catalog.foods, sha256: manifest.catalog.sha256}, rules_sha256: RULES, page: PAGE, label_nutrients: LABEL,
    total, groups, releases, nutrients: byNutrient, items: rows};
  const L = [], row = c => L.push('| ' + c.map(x => String(x).replace(/\|/g, '/')).join(' | ') + ' |');
  L.push('# Is the food catalog complete enough? A lookup of ' + total.items + ' everyday items', '',
    'Written by `tools/lookup-sample.cjs` (do not edit by hand); `node tools/lookup-sample.cjs --check` repeats it.', '',
    'The list holds foods, dishes, drinks, restaurant items and packaged products that people log, in ' + groups.length + ' groups. It was written from general knowledge, ' +
    'not from the catalog, and nothing was collected from Cronometer. Each item is typed into the App\'s own search (`morselog.foods.search`, catalog only). ' +
    '**Found** means that the item itself is on the first page of ' + PAGE + ' results: a similar food, another flavour of the product or a sauce named after the dish does not count (where the item is only a brand, any product of that line does). ' +
    'The match shown is the highest-ranked one that offers a household unit for the item, or the highest-ranked one when none does.', '');
  L.push('## Result', '');
  L.push('- **' + total.found + ' of ' + total.items + ' items found (' + pct(total.found, total.items) + ')**, ' + total.first_wording + ' of them with the first wording and ' + total.top_three + ' in the top three results.');
  L.push('- **' + total.with_household_unit + ' of the ' + total.found + ' found (' + pct(total.with_household_unit, total.found) + ') can be logged in the household unit a person would use** (a cup, a slice, one item, a can). Grams, ounces, kilograms and pounds work for every food.');
  L.push('- The matched foods report ' + total.mean_nutrients + ' of the App\'s ' + nutrientCount + ' nutrients on average, and ' + total.mean_label_nutrients + ' of the ' + LABEL.length + ' a US Nutrition Facts label must list (21 CFR 101.9). A nutrient the source does not report is shown as unknown, never as 0.');
  L.push('- Matches come from ' + releases.map(r => r.dataset + ' ' + r.matches).join(', ') + '.', '');
  if (two) {
    const was = new Set(first.missing), gained = found.filter(r => was.has(r.item)), lost = rows.filter(r => !r.found && !was.has(r.item)), t = first.total;
    L.push('### Two measurements', '',
      'The list was looked up twice, with the same items and the same judging rules (SHA-256 `' + RULES.slice(0, 16) + '...` both times). After the first measurement, products that many people know ' +
      '(chosen by how common the brand is) were added to the catalog: ' + manifest.known_products.found + ' of the ' + manifest.known_products.products + ' in `' + manifest.known_products.list + '` have a usable label record. Also, where two releases hold a food of the same name the record with household portions is now kept. ' +
      '**So the second figure is partly the result of the first: it shows what the catalog holds now, not how a catalog that never saw this list would do.** The first figure is that estimate.', '');
    const inCatalog = packageData.get().foods, struck = Object.entries(STRUCK).map(([item, ids]) => [item, Object.fromEntries(Object.entries(ids).filter(([id]) => inCatalog.has(id)))]).filter(([, ids]) => Object.keys(ids).length), gone = struck.filter(([item]) => missing.some(m => m.item === item)).length;
    L.push('After the final lookup every match was read again. ' + struck.length + ' items had matched another product of the same name (' +
      struck.map(([item, ids]) => item + ': ' + Object.values(ids).join(' and ')).join('; ') + '). Those foods were struck out: ' + gone + ' of the items count as not found, and the others match a lower result.', '');
    row(['Measurement', 'Catalog', 'Foods', 'Found', 'Share', 'With the household unit']); row([':---', ':---', '---:', '---:', '---:', '---:']);
    row(['First (' + first.measured_on + ')', '`' + first.catalog.sha256.slice(0, 12) + '...`', first.catalog.foods.toLocaleString('en-US'), t.found, pct(t.found, t.items), t.with_household_unit + ' (' + pct(t.with_household_unit, t.found) + ')']);
    row(['Final', '`' + manifest.catalog.sha256.slice(0, 12) + '...`', manifest.catalog.foods.toLocaleString('en-US'), total.found, pct(total.found, total.items), total.with_household_unit + ' (' + pct(total.with_household_unit, total.found) + ')']);
    L.push('', 'Found only in the final catalog (' + gained.length + '): ' + (gained.map(r => r.item).join(', ') || 'none') + '. Found only in the first (' + lost.length + '): ' + (lost.map(r => r.item).join(', ') || 'none') + '.', '',
      '### Final catalog by group', '');
  }
  row(['Group', 'Items', 'Found', 'Share', 'With the household unit', 'Nutrients (mean of ' + nutrientCount + ')', 'Label nutrients (mean of ' + LABEL.length + ')']);
  row([':---', '---:', '---:', '---:', '---:', '---:', '---:']);
  for (const g of [...groups, {group: '**All**', ...total}]) row([g.group, g.items, g.found, pct(g.found, g.items), g.with_household_unit, g.mean_nutrients, g.mean_label_nutrients]);
  const noUnit = found.filter(r => !r.units_met.length);
  L.push('', '## Gaps', '', '### Not in the catalog (' + missing.length + ')', '',
    'The last column is what the search offers for the same words, or for the words after the brand; it is a stand-in, not a match.', '');
  row(['Group', 'Item', 'Typed', 'Nearest result']); row([':---', ':---', ':---', ':---']);
  for (const r of missing) row([r.group, r.item, r.query, r.nearest || 'none']);
  L.push('', '### Found, but without the household unit (' + noUnit.length + ')', '');
  row(['Item', 'Match', 'Unit wanted', 'Units offered']); row([':---', ':---', ':---', ':---']);
  for (const r of noUnit) row([r.item, r.name + ' (`' + r.food_id + '`)', r.units_wanted.join(' or '), r.units_offered.join('; ') || 'mass units only']);
  L.push('', '### Nutrients the matched foods do not report', '',
    'Label nutrients, by the number of the ' + total.found + ' matched foods that lack them: ' +
    LABEL.map(id => [packageData.get().nutrient.get(id).name, found.filter(r => r.label_missing.includes(id)).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([n, c]) => n + ' ' + c).join(', ') + '. ' +
    'Survey (FNDDS) foods report no trans fat or added sugars; those two come from the label records and part of SR Legacy.', '');
  L.push('All ' + nutrientCount + ' nutrients, by the share of matched foods that report them:', '');
  const bands = [['90% or more', .9, 2], ['50% to 90%', .5, .9], ['10% to 50%', .1, .5], ['under 10%', 1e-9, .1], ['none of them', -1, 1e-9]];
  row(['Share', 'Nutrients']); row([':---', ':---']);
  for (const [label, lo, hi] of bands) row([label, byNutrient.filter(n => n.foods / total.found >= lo && n.foods / total.found < hi).map(n => n.name).join(', ') || '-']);
  L.push('', '## Every item', '');
  for (const g of groups) {
    L.push('### ' + g.group + ' (' + g.found + ' of ' + g.items + ')', '');
    row(['Item', 'Found', 'Match', 'Rank', 'Nutrients', 'Label', 'Household unit']); row([':---', ':---', ':---', '---:', '---:', '---:', ':---']);
    for (const r of rows.filter(x => x.group === g.group)) row(r.found ? [r.item, 'yes', r.name + ' (`' + r.food_id + '`)', r.rank, r.nutrients, (LABEL.length - r.label_missing.length) + '/' + LABEL.length, r.units_met.join(', ') || '**none**']
      : [r.item, '**no**', '-', '-', '-', '-', '-']);
    L.push('');
  }
  return {json: JSON.stringify(json, null, 1) + '\n', md: L.join('\n'), total};
}

function main() {
  const out = report(measure()), files = {json: path.join(OUT_DIR, 'lookup.json'), md: path.join(OUT_DIR, 'lookup.md')};
  console.log(JSON.stringify(out.total));
  if (process.argv.includes('--first')) {
    const j = JSON.parse(out.json);
    fs.writeFileSync(FIRST, JSON.stringify({measured_on: '2026-12-23', catalog: j.catalog, rules_sha256: j.rules_sha256, total: j.total,
      groups: j.groups.map(g => ({group: g.group, items: g.items, found: g.found, with_household_unit: g.with_household_unit})), missing: j.items.filter(r => !r.found).map(r => r.item)}, null, 1) + '\n');
    return;
  }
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
module.exports = {GROUPS, LABEL};
