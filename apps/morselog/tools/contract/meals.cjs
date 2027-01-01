'use strict';
// Tool and event contract of the meals area. See tools/contract/README.md.
module.exports = ({P, area, views, tool}) => {
  const {NUTRIENTS, id, date, instant, num, nonneg, bool, int, str, nullable, oneOfValues, obj, arr, unit, meal, category,
    nutrientId, comparedId, COMPARED, portion, portionView} = P;
  const {foodSummary, entryView, recipeView, searchItem, ingredientView, nutrientValues, missingCounts, lackingShares} = views;
  const status = oneOfValues('active', 'archived');
  const source = oneOfValues('common', 'branded', 'restaurant', 'survey', 'beverages', 'supplements', 'custom', 'recipes', 'favorites');
  const SOURCES = 'common (USDA Foundation, SR Legacy and Survey foods), branded (packaged products by label), restaurant (restaurant and fast-food items), survey (the USDA Survey set, foods as eaten), beverages (every drink), supplements (protein powders and shakes, nutrition drinks, meal replacements and electrolyte mixes; USDA lists no vitamin pills), custom, recipes or favorites';
  const filter = obj({nutrient: nutrientId, op: oneOfValues('lt', 'lte', 'gt', 'gte'), value: num, per: oneOfValues('serving', '100g')});

  // A food with an amount, as every list of foods takes it: recipe ingredients, saved meals, foods.totals.
  const itemInput = obj({food_id: id, food_version: int(1), amount: num, unit}, ['food_id', 'amount', 'unit']);
  const itemsInput = arr(itemInput, 100, 1);
  const itemView = obj({...ingredientView.properties, portions: arr(portionView, 110)});
  const macros = obj({protein: nullable(num), carbs: nullable(num), fat: nullable(num)});
  const ITEMS = 'Each item is a food_id (fdc-*, rst-*, cf-* or rcp-*), an amount and a unit: g, kg, oz, lb or a portion label of that food. food_version pins a version (default: the latest).';

  // ---- adding up foods ----
  tool('foods.totals', true,
    'Add up the nutrients of a list of foods and amounts without saving anything, for example to try out a recipe or a meal. ' + ITEMS + ' Returns each item with its weight in grams, energy and portions, the total weight (null when a restaurant publishes no weight for one of them), and every nutrient summed over the items that report it, with the number of items that do not (`missing`); a recipe that reports a nutrient only in part counts in both.',
    {items: itemsInput}, {items: arr(itemView, 100), total_grams: nullable(num), nutrients: nutrientValues, missing: missingCounts, lacking: lackingShares}, ['items']);

  // ---- recipes ----
  const recipeInput = {name: str(1, 200), servings: num, serving_name: str(1, 60), sizes: arr(portion, 10), note: str(0, 2000), cooked_grams: nullable(num), tags: arr(str(1, 30), 10), ingredients: itemsInput};
  tool('recipes.create', false,
    'Create a recipe from ingredients and the number of servings it makes (0.1 to 1,000; it may be a fraction). ' + ITEMS + ' An ingredient may be another recipe, but not a food without a published weight. serving_name names one serving ("bowl"; default "serving"); sizes adds other ways to measure it, each with its weight in grams ({label: "cup", grams: 240}). cooked_grams is what the finished dish weighs when that differs from its ingredients: its values per 100 g and the weight of a serving follow it (more than 0, at most 100,000). tags are up to 10 words to file it under. Names of active recipes are unique regardless of case. The recipe can then be logged like any food, by the serving or by weight.',
    recipeInput, {recipe: recipeView}, ['name', 'servings', 'ingredients']);
  tool('recipes.update', false,
    'Create the next version of an active recipe. Give what changes; `ingredients` replaces the whole list, in the order given, and takes the cooked weight off unless cooked_grams comes with it; cooked_grams null takes it off too; tags replaces all tags. Diary entries keep the version they were logged with. A recipe that would contain itself, directly or through another recipe, is refused (recipe_cycle).',
    {recipe_id: id, ...recipeInput}, {recipe: recipeView}, ['recipe_id']);
  tool('recipes.archive', false,
    'Archive a recipe. It can no longer be changed, logged or used as a new ingredient; diary entries, meals and recipes that hold it keep it.',
    {recipe_id: id}, {recipe: recipeView}, ['recipe_id']);
  tool('recipes.restore', false,
    'Bring an archived recipe back, as it was, so it can be logged, changed and used again. Refused when an active recipe has its name (duplicate_name); archived recipes are in recipes.list with include_archived.',
    {recipe_id: id}, {recipe: recipeView}, ['recipe_id']);
  tool('recipes.preview', true,
    'Work out what a recipe that is being written comes to, exactly as it would be saved, without saving it: the weights, and every nutrient per serving. ' + ITEMS + ' cooked_grams is the weight of the finished dish (null or left out: the ingredients together); only the water changes with it. Refused, here and when saving: a cooked weight below the protein, carbs, fat and minerals of the ingredients (implausible_value).',
    {ingredients: itemsInput, servings: num, cooked_grams: nullable(num)},
    {items: arr(itemView, 100), raw_grams: num, cooked_grams: nullable(num), total_grams: num, serving: obj({grams: num}), per_serving: nutrientValues, missing: missingCounts, lacking: lackingShares}, ['ingredients', 'servings']);
  const matched = {amount: nullable(num), unit: nullable(unit), grams: nullable(num), energy: nullable(num), energy_per_100g: nullable(num), portions: arr(portion, 110)};
  tool('recipes.import', true,
    'Read a recipe from pasted text and match its ingredient lines to foods. Nothing is saved: check the result, then pass the items to recipes.create. The text may hold a title, a line such as "Serves 4", ingredient lines ("1 1/2 cups cooked brown rice", "2 (15 oz) cans black beans, drained") and instructions, which are not matched but returned in `left_out` (the first 100 lines). Each ingredient line comes back with the best matching food, the amount in a unit of that food, the portions it can be measured in, and up to 5 alternatives. A line that gives grams and the exact name of a food ("792 g Lentils, boiled") takes that very food, and a line that asks for cooked food is never given a raw one. amount and unit are null when the line gives no quantity that this food can convert; food is null when nothing matches. `unmatched` lists the lines that still need a food or an amount, with the reason.',
    {text: str(1, 20000)}, {name: nullable(str(1, 200)), servings: nullable(num),
      items: arr(obj({line: str(1, 500), food: nullable(foodSummary), ...matched, note: nullable(str(1, 300)), alternatives: arr(obj({food: foodSummary, ...matched}), 5)}), 100),
      unmatched: arr(obj({line: str(1, 500), reason: str(1, 300)}), 100), left_out: arr(str(1, 500), 100)}, ['text']);

  // ---- saved meals ----
  const mealRow = obj({id, name: str(1, 200), status, item_count: int(1), grams: nullable(num), energy: nullable(num), macros, created_at: instant, updated_at: instant, rev: int(1)});
  const mealView = obj({...mealRow.properties, items: arr(itemView, 100), nutrients: nutrientValues, missing: missingCounts, lacking: lackingShares});
  tool('meals.list', true,
    'List the saved meals (foods usually eaten together, logged in one step), most recently changed first, with the number of foods, weight, energy and macros in grams. Archived meals are listed only when requested. query keeps meals whose name contains every word.',
    {query: str(0, 200), include_archived: bool}, {meals: arr(mealRow, 500)}, []);
  tool('meals.get', true, 'Read one saved meal with its foods, amounts and summed nutrients.', {meal_id: id}, {meal: mealView}, ['meal_id']);
  tool('meals.save', false,
    'Save a new meal, either from `items` or from what is logged in one diary meal (from_date and from_meal). ' + ITEMS + ' Names of active meals are unique regardless of case.',
    {name: str(1, 200), items: itemsInput, from_date: date, from_meal: meal}, {meal: mealView}, ['name']);
  tool('meals.update', false, 'Change the name or the foods of an active saved meal; `items` replaces the whole list. Foods already logged from it do not change.',
    {meal_id: id, name: str(1, 200), items: itemsInput}, {meal: mealView}, ['meal_id']);
  tool('meals.archive', false, 'Archive a saved meal, so it is no longer offered. Foods already logged from it stay in the diary.', {meal_id: id}, {meal: mealView}, ['meal_id']);
  tool('meals.restore', false, 'Bring an archived saved meal back, as it was. Refused when an active meal has its name (duplicate_name). meals.list with include_archived lists the archived ones.', {meal_id: id}, {meal: mealView}, ['meal_id']);
  tool('meals.log', false,
    'Log every food of a saved meal to a date and a diary meal, as separate entries. `times` multiplies the amounts (default 1; 0.5 logs half of the meal).',
    {meal_id: id, date, meal, times: num}, {entries: arr(entryView, 100)}, ['meal_id', 'date', 'meal']);

  // ---- repeating items ----
  const weekday = oneOfValues(...area.WEEKDAYS);
  const repeatView = obj({id, food: foodSummary, amount: num, unit, grams: nullable(num), energy: nullable(num), meal, weekdays: arr(weekday, 7, 1), from: date,
    to: nullable(date), status: oneOfValues('active', 'stopped'), due: bool, logged: bool, created_at: instant, rev: int(1)});
  const repeatInput = {food_id: id, food_version: int(1), amount: num, unit, meal, weekdays: arr(weekday, 7, 1), from: date, to: nullable(date)};
  tool('repeats.list', true,
    'List repeating items: a food with an amount that is eaten in one meal on some weekdays, from a date on. `due` tells whether the item falls on `date` (default: today) and `logged` whether that diary meal already holds the food. Nothing is logged by itself; use repeats.log. only_due keeps the items due on the date; stopped items are listed only when requested.',
    {date, only_due: bool, include_stopped: bool}, {date, repeats: arr(repeatView, 200)}, []);
  tool('repeats.save', false,
    'Create a repeating item, or change one when repeat_id is given (then only the given fields change). A new item needs food_id, amount, unit and meal; weekdays defaults to every day, from to today, and to (the last day, null for no end) to null.',
    {repeat_id: id, ...repeatInput}, {repeat: repeatView}, []);
  tool('repeats.stop', false, 'Stop a repeating item. What it logged stays in the diary.', {repeat_id: id}, {repeat: repeatView}, ['repeat_id']);
  tool('repeats.log', false,
    'Log the repeating items that are due on a date and not in the diary yet, each to its own meal; repeat_ids limits this to some of them. Refused with invalid_state when nothing is left to log.',
    {date, repeat_ids: arr(id, 200, 1)}, {entries: arr(entryView, 200)}, ['date']);

  // ---- favourites, suggestions, ranking ----
  tool('favorites.set', false,
    'Mark a food, custom food or recipe as a favourite, or remove the mark. Setting what is already set changes nothing. List favourites with foods.search, source favorites.',
    {food_id: id, favorite: bool}, {food_id: id, favorite: bool, favorites: int(0)}, ['food_id', 'favorite']);
  tool('foods.suggest', true,
    'Suggest foods that help a diary day (default: today) reach the nutrient minimums it has not met. One serving (at most 400 g and 500 kcal) of a suggested food takes no nutrient above its maximum and fits the energy left that day; when less than 100 kcal is left, foods of up to 100 kcal are still suggested. Foods that add the largest parts of the unmet minimums come first, with some preference for foods people commonly report eating, at most two of a kind. Raw meat, dry pasta, flour, powders and the like are left out. `gaps` lists the unmet minimums with what is missing, `limits` the maximums with the room left (the grams of a macro split count as both, the maximum being 10% above them), and each food says which gaps it closes (share 1 = all of what is missing). A maximum the food does not report is listed in `unknown`, one that part of a recipe does not report in `partial`; once a maximum is reached, foods that do not report that nutrient are left out. source: ' + SOURCES + ' (default common). nutrients limits the gaps to some nutrients.',
    {date, nutrients: arr(comparedId, 20, 1), source, category, limit: {type: 'integer', minimum: 1, maximum: 50}},
    {date, energy_left: nullable(num), gaps: arr(obj({nutrient: comparedId, minimum: num, total: num, needed: num, missing: int(0), lacking: {type: 'number', minimum: 0, maximum: 1}}), COMPARED),
      limits: arr(obj({nutrient: comparedId, maximum: num, total: num, left: num}), COMPARED),
      foods: arr(obj({...searchItem.properties, closes: arr(obj({nutrient: comparedId, amount: num, share: num}), COMPARED),
        unknown: arr(comparedId, COMPARED), partial: arr(comparedId, COMPARED), reason: str(1, 400)}), 50)}, []);
  tool('foods.rank', true,
    'Rank foods by how much of one nutrient they hold, highest or lowest first, per 100 g (default; restaurant foods without a published weight are left out), per serving or per 100 kcal. Foods that do not report the nutrient are left out and counted in not_reported; per 100 kcal, foods without energy, or whose label energy is less than half of what their protein, carbs and fat give, are left out too. source: ' + SOURCES + ' (default common). query, category and filters narrow the foods as in foods.search.',
    {nutrient: nutrientId, per: oneOfValues('100g', 'serving', '100kcal'), order: oneOfValues('highest', 'lowest'), source, category, query: str(0, 200),
      filters: arr(filter, 10), limit: {type: 'integer', minimum: 1, maximum: 100}},
    {nutrient: nutrientId, unit: str(1, 20), per: oneOfValues('100g', 'serving', '100kcal'), order: oneOfValues('highest', 'lowest'),
      foods: arr(obj({...searchItem.properties, amount: num, partial: bool, lacking: {type: 'number', minimum: 0, maximum: 1}}), 100), total: int(0), not_reported: int(0)}, ['nutrient']);

  // The repeating items of a day in diary.get (`repeats_due`): due on it and not in the diary yet.
  const repeatDueView = obj({id, food: foodSummary, amount: num, unit, meal});
  return {events: [], views: {repeatDueView}};
};
