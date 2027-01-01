#!/usr/bin/env node
'use strict';
// Build data/catalog.json and data/nutrients.json from four USDA FoodData Central (FDC) CSV releases and from MenuStat, New York
// City's table of what restaurant chains publish (tools/restaurant-foods.cjs; read from <raw/fdc>/../menustat).
//
// Build time only: nothing here is loaded at run time. Node built-ins only, no network, deterministic
// (sorted inputs, no clock, no random numbers). The release archives are read straight from the raw folder after
// their SHA-256 is checked against the values recorded below, so the output depends only on those bytes.
//
//   node tools/build-catalog.cjs --raw <raw/fdc>           build; write data files, <raw>/parsed.jsonl and
//                                                          the generated block of data/PROVENANCE.md; check
//   node tools/build-catalog.cjs --check                   check the committed data files (no raw folder)
//   node tools/build-catalog.cjs --check --raw <raw/fdc>   also rebuild in memory and require identical bytes
//
// Selection (see data/PROVENANCE.md for the counts):
//   1. every Foundation, SR Legacy and Survey (FNDDS) food that passes the rules below, in that order;
//   2. then Branded Foods: the widely sold products of tools/known-products.txt, and a sample spread over FDC's
//      branded categories and over the brands in each (see BRANDED_TOTAL and pickBranded); on top of these the records
//      of tools/added-products.txt, dishes and well-known products that were read and are taken by id;
//   3. then restaurant items, a limited number for each chain (the rule is in tools/restaurant-foods.cjs). Many have no
//      published weight: they are stored with their values per serving (`per: 'serving'`) and no grams.
// Each food gets a short display name (tools/short-names.cjs); its source's description is kept unchanged as `s`.
// Rules: no baby foods, infant formula or human milk (the App's targets start at age 19); no "industrial" items;
// energy, protein, fat and carbohydrate present and not negative; names unique (case- and space-insensitive; of the
// generic foods that share a name the one with household portions is kept, then the one with more nutrients, then the
// earlier release; a must-include always wins).
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {names: shortNames} = require('./short-names.cjs');
const restaurants = require('./restaurant-foods.cjs');

const APP_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(APP_DIR, 'data');
const OUT = {
  catalog: path.join(DATA_DIR, 'catalog.json'),
  nutrients: path.join(DATA_DIR, 'nutrients.json'),
  manifest: path.join(DATA_DIR, 'catalog-manifest.json'),
  provenance: path.join(DATA_DIR, 'PROVENANCE.md')
};
const BRANDED_TOTAL = 6000;
const BRANDED_SINCE = '2021-01-01';      // label data last modified on or after this date
// Widely sold products: [brand words, product words] per line of tools/known-products.txt.
const words = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’.]/g, '').match(/[a-z0-9&%*+]+/g) || [];
const KNOWN = fs.readFileSync(path.join(__dirname, 'known-products.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#'))
  .map(line => { const [brand, product] = line.split('|').map(words); return {line: line.trim(), brand, product}; });
// Label records taken by id, with their display names: [fdc id, category or '', name] per line of tools/added-products.txt.
const ADDED = fs.readFileSync(path.join(__dirname, 'added-products.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#'))
  .map(line => { const [id, category, name] = line.split('|').map(x => x.trim()); return {id: Number(id), category, name}; });
// Foods whose group is set by id: fdc id -> category. What it is for stands at the top of tools/food-groups.txt.
const GROUP_BY_ID = new Map(fs.readFileSync(path.join(__dirname, 'food-groups.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#'))
  .map(line => { const [id, category] = line.split('|').map(x => x.trim()); return [Number(id), category]; }));
const SIZE_LIMIT = 12 * 1024 * 1024;
const RETRIEVED = '2026-12-18', RETRIEVED_2 = '2026-12-22';
const PARSED_KIND = 'catalog_foods';

// The releases. `sha256` is the archive as downloaded; a different file stops the build.
const RELEASES = [
  {id: 'fdc-foundation-2026-10', dataset: 'Foundation Foods', published: '2026-10-29',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-10-29.zip',
    retrieved: RETRIEVED, sha256: 'c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a',
    archive: 'foundation-2026-10-29/FoodData_Central_foundation_food_csv_2026-10-29.zip',
    root: 'FoodData_Central_foundation_food_csv_2026-10-29/', members: 'foundation_food.csv', fdcTotal: 424},
  {id: 'fdc-sr-legacy-2018-04', dataset: 'SR Legacy', published: '2018-04',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip',
    retrieved: RETRIEVED, sha256: 'b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0',
    archive: 'sr-legacy-2018-04/FoodData_Central_sr_legacy_food_csv_2018-04.zip',
    root: 'FoodData_Central_sr_legacy_food_csv_2018-04/', members: 'sr_legacy_food.csv', fdcTotal: 7793},
  {id: 'fdc-survey-2024-10', dataset: 'Survey (FNDDS)', published: '2024-10-31',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip',
    retrieved: RETRIEVED_2, sha256: '5ccc25ec2777a8982fbb61378a42f415316173eb11e48c9a8ba4cb19f5a4f29c',
    archive: 'survey-2024-10-31/FoodData_Central_survey_food_csv_2024-10-31.zip',
    root: 'FoodData_Central_survey_food_csv_2024-10-31/', members: 'survey_fndds_food.csv', fdcTotal: 5432},
  {id: 'fdc-branded-2026-10', dataset: 'Branded Foods', published: '2026-10-29',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_branded_food_csv_2026-10-29.zip',
    retrieved: RETRIEVED_2, sha256: '8083c1ee3d64d34b2ce5339bfca691b5c46cc675e51a938a64cb7c7eb9eab5e5',
    archive: 'branded-2026-10-29/FoodData_Central_branded_food_csv_2026-10-29.zip',
    root: 'FoodData_Central_branded_food_csv_2026-10-29/', members: 'branded_food.csv', fdcTotal: null},
  ...restaurants.RELEASES
];
const isFdc = rel => rel.id.startsWith('fdc-'), FDC = RELEASES.filter(isFdc);

// The nutrient registry: fixed ids, display order and FDC nutrient ids (first one present wins). It lists every
// nutrient of the reference product's nutrient tables. `visible` marks the ones its diary shows by default; the
// others are listed on the Targets page. An id written [id, divisor] is converted (vitamin D: IU / 40 = µg).
// `sum` is a total FDC does not publish, added up from the parts named (reported only when every required part is).
// An empty list means no FDC release reports it, so only a custom food can carry a value.
// FDC unit codes are checked against nutrient.csv of each release at build time.
const V = true, _ = false;
const NUTRIENTS = [
  ['energy', 'Energy', 'kcal', 'general', V, [1008, 2047, 2048]],
  ['alcohol', 'Alcohol', 'g', 'general', V, [1018]],
  ['ash', 'Ash', 'g', 'general', _, [1007]],
  ['beta_hydroxybutyrate', 'Beta-Hydroxybutyrate', 'g', 'general', _, []],
  ['caffeine', 'Caffeine', 'mg', 'general', V, [1057]],
  ['oxalate', 'Oxalate', 'mg', 'general', V, [1041]],
  ['phytate', 'Phytate', 'mg', 'general', V, [1042]],
  ['water', 'Water', 'g', 'general', V, [1051]],
  ['carbs', 'Carbs', 'g', 'carbohydrates', V, [1005]],
  ['fiber', 'Fiber', 'g', 'carbohydrates', V, [1079]],
  ['insoluble_fiber', 'Insoluble Fiber', 'g', 'carbohydrates', V, [1084]],
  ['soluble_fiber', 'Soluble Fiber', 'g', 'carbohydrates', V, [1082]],
  ['starch', 'Starch', 'g', 'carbohydrates', V, [1009]],
  ['sugars', 'Sugars', 'g', 'carbohydrates', V, [2000, 1063]],
  ['allulose', 'Allulose', 'g', 'carbohydrates', _, []],
  ['fructose', 'Fructose', 'g', 'carbohydrates', _, [1012]],
  ['galactose', 'Galactose', 'g', 'carbohydrates', _, [1075]],
  ['glucose', 'Glucose', 'g', 'carbohydrates', _, [1011]],
  ['lactose', 'Lactose', 'g', 'carbohydrates', _, [1013]],
  ['maltose', 'Maltose', 'g', 'carbohydrates', _, [1014]],
  ['sucrose', 'Sucrose', 'g', 'carbohydrates', _, [1010]],
  ['added_sugars', 'Added Sugars', 'g', 'carbohydrates', V, [1235]],
  ['sugar_alcohol', 'Sugar Alcohol', 'g', 'carbohydrates', _, [1086]],
  ['fat', 'Fat', 'g', 'lipids', V, [1004]],
  ['monounsaturated', 'Monounsaturated', 'g', 'lipids', V, [1292]],
  ['polyunsaturated', 'Polyunsaturated', 'g', 'lipids', V, [1293]],
  ['omega_3', 'Omega-3', 'g', 'lipids', V, [], {require: ['ala', 'epa', 'dha'], add: [1280]}],
  ['ala', 'ALA', 'g', 'lipids', V, [1404, 1270]],
  ['dha', 'DHA', 'g', 'lipids', V, [1272]],
  ['epa', 'EPA', 'g', 'lipids', V, [1278]],
  ['omega_6', 'Omega-6', 'g', 'lipids', V, [], {require: ['la', 'aa'], add: []}],
  ['aa', 'AA', 'g', 'lipids', V, [1271]],
  ['la', 'LA', 'g', 'lipids', V, [1316, 1269]],
  ['saturated', 'Saturated', 'g', 'lipids', V, [1258]],
  ['trans', 'Trans-Fats', 'g', 'lipids', V, [1257]],
  ['cholesterol', 'Cholesterol', 'mg', 'lipids', V, [1253]],
  ['phytosterol', 'Phytosterol', 'mg', 'lipids', _, [1283]],
  ['protein', 'Protein', 'g', 'protein', V, [1003]],
  ['alanine', 'Alanine', 'g', 'protein', _, [1222]],
  ['arginine', 'Arginine', 'g', 'protein', _, [1220]],
  ['aspartic_acid', 'Aspartic acid', 'g', 'protein', _, [1223]],
  ['cystine', 'Cystine', 'g', 'protein', V, [1216, 1232]],
  ['glutamic_acid', 'Glutamic acid', 'g', 'protein', _, [1224]],
  ['glycine', 'Glycine', 'g', 'protein', _, [1225]],
  ['histidine', 'Histidine', 'g', 'protein', V, [1221]],
  ['hydroxyproline', 'Hydroxyproline', 'g', 'protein', _, [1228]],
  ['isoleucine', 'Isoleucine', 'g', 'protein', V, [1212]],
  ['leucine', 'Leucine', 'g', 'protein', V, [1213]],
  ['lysine', 'Lysine', 'g', 'protein', V, [1214]],
  ['methionine', 'Methionine', 'g', 'protein', V, [1215]],
  ['phenylalanine', 'Phenylalanine', 'g', 'protein', V, [1217]],
  ['proline', 'Proline', 'g', 'protein', _, [1226]],
  ['serine', 'Serine', 'g', 'protein', _, [1227]],
  ['threonine', 'Threonine', 'g', 'protein', V, [1211]],
  ['tryptophan', 'Tryptophan', 'g', 'protein', V, [1210]],
  ['tyrosine', 'Tyrosine', 'g', 'protein', V, [1218]],
  ['valine', 'Valine', 'g', 'protein', V, [1219]],
  ['thiamin', 'B1 (Thiamin)', 'mg', 'vitamins', V, [1165]],
  ['riboflavin', 'B2 (Riboflavin)', 'mg', 'vitamins', V, [1166]],
  ['niacin', 'B3 (Niacin)', 'mg', 'vitamins', V, [1167]],
  ['pantothenic_acid', 'B5 (Pantothenic Acid)', 'mg', 'vitamins', V, [1170]],
  ['vitamin_b6', 'B6 (Pyridoxine)', 'mg', 'vitamins', V, [1175]],
  ['vitamin_b12', 'B12 (Cobalamin)', 'µg', 'vitamins', V, [1178]],
  ['biotin', 'Biotin', 'µg', 'vitamins', _, [1176]],
  ['choline', 'Choline', 'mg', 'vitamins', _, [1180]],
  ['folate', 'Folate', 'µg', 'vitamins', V, [1190, 1177]],
  ['vitamin_a', 'Vitamin A', 'µg', 'vitamins', V, [1106]],
  ['alpha_carotene', 'Alpha-carotene', 'µg', 'vitamins', _, [1108]],
  ['beta_carotene', 'Beta-carotene', 'µg', 'vitamins', _, [1107]],
  ['beta_cryptoxanthin', 'Beta-cryptoxanthin', 'µg', 'vitamins', _, [1120]],
  ['lutein_zeaxanthin', 'Lutein+Zeaxanthin', 'µg', 'vitamins', _, [1123]],
  ['lycopene', 'Lycopene', 'µg', 'vitamins', _, [1122]],
  ['retinol', 'Retinol', 'µg', 'vitamins', _, [1105]],
  ['vitamin_c', 'Vitamin C', 'mg', 'vitamins', V, [1162]],
  ['vitamin_d', 'Vitamin D', 'µg', 'vitamins', V, [1114, [1110, 40]]],
  ['vitamin_e', 'Vitamin E', 'mg', 'vitamins', V, [1109]],
  ['beta_tocopherol', 'Beta Tocopherol', 'mg', 'vitamins', _, [1125]],
  ['delta_tocopherol', 'Delta Tocopherol', 'mg', 'vitamins', _, [1127]],
  ['gamma_tocopherol', 'Gamma Tocopherol', 'mg', 'vitamins', _, [1126]],
  ['vitamin_k', 'Vitamin K', 'µg', 'vitamins', V, [1185]],
  ['calcium', 'Calcium', 'mg', 'minerals', V, [1087]],
  ['chromium', 'Chromium', 'µg', 'minerals', _, [1096]],
  ['copper', 'Copper', 'mg', 'minerals', V, [1098]],
  ['fluoride', 'Fluoride', 'µg', 'minerals', _, [1099]],
  ['iodine', 'Iodine', 'µg', 'minerals', _, [1100]],
  ['iron', 'Iron', 'mg', 'minerals', V, [1089]],
  ['magnesium', 'Magnesium', 'mg', 'minerals', V, [1090]],
  ['manganese', 'Manganese', 'mg', 'minerals', V, [1101]],
  ['molybdenum', 'Molybdenum', 'µg', 'minerals', _, [1102]],
  ['phosphorus', 'Phosphorus', 'mg', 'minerals', V, [1091]],
  ['potassium', 'Potassium', 'mg', 'minerals', V, [1092]],
  ['selenium', 'Selenium', 'µg', 'minerals', V, [1103]],
  ['sodium', 'Sodium', 'mg', 'minerals', V, [1093]],
  ['zinc', 'Zinc', 'mg', 'minerals', V, [1095]]
].map(([id, name, unit, group, visible, fdc, sum], i) => ({id, name, unit, group, order: i + 1, visible, fdc, ...(sum ? {sum} : {})}));
const fdcRef = x => (Array.isArray(x) ? {id: x[0], divisor: x[1]} : {id: x, divisor: 1});
const UNIT_CODE = {kcal: 'KCAL', g: 'G', mg: 'MG', 'µg': 'UG'};
const CONVERTED_UNIT = {1110: 'IU'};
const MACROS = ['energy', 'protein', 'fat', 'carbs'];

// FDC food groups (food_category.description) -> Morselog categories. Each icon key names a GUI SVG.
const CATEGORIES = [
  ['baked-goods', 'Baked Goods', ['Baked Products']],
  ['beef', 'Beef', ['Beef Products']],
  ['beverages', 'Beverages', ['Beverages', 'Alcoholic Beverages']],
  ['cereals', 'Breakfast Cereals', ['Breakfast Cereals']],
  ['dairy-eggs', 'Dairy and Eggs', ['Dairy and Egg Products']],
  ['fats-oils', 'Fats and Oils', ['Fats and Oils']],
  ['fish-seafood', 'Fish and Seafood', ['Finfish and Shellfish Products']],
  ['fruits', 'Fruits', ['Fruits and Fruit Juices']],
  ['grains-pasta', 'Grains and Pasta', ['Cereal Grains and Pasta']],
  ['lamb-veal-game', 'Lamb, Veal and Game', ['Lamb, Veal, and Game Products']],
  ['legumes', 'Legumes', ['Legumes and Legume Products']],
  ['meals-sides', 'Meals and Side Dishes', ['Meals, Entrees, and Side Dishes', 'Fast Foods', 'Restaurant Foods']],
  ['native-foods', 'American Indian and Alaska Native Foods', ['American Indian/Alaska Native Foods']],
  ['nuts-seeds', 'Nuts and Seeds', ['Nut and Seed Products']],
  ['pork', 'Pork', ['Pork Products']],
  ['poultry', 'Poultry', ['Poultry Products']],
  ['sausages-deli', 'Sausages and Deli Meats', ['Sausages and Luncheon Meats']],
  ['snacks', 'Snacks', ['Snacks']],
  ['soups-sauces', 'Soups and Sauces', ['Soups, Sauces, and Gravies']],
  ['spices-herbs', 'Spices and Herbs', ['Spices and Herbs']],
  ['sweets', 'Sweets', ['Sweets']],
  ['vegetables', 'Vegetables', ['Vegetables and Vegetable Products']]
].map(([id, name, groups]) => ({id, name, icon: id, groups}));
const GROUP_TO_CATEGORY = new Map(CATEGORIES.flatMap(c => c.groups.map(g => [g, c.id])));
const EXCLUDED_GROUPS = new Set(['Baby Foods', 'Branded Food Products Database', 'Quality Control Materials']);

// Survey foods carry a WWEIA category number instead of a food group: [from, to, category]. 9002 to 9602 (baby
// foods, formula, human milk) and 9999 (not in a category) are left out.
const WWEIA = [[1002, 1822, 'dairy-eggs'], [1902, 1902, 'beverages'], [1904, 1904, 'dairy-eggs'], [2002, 2004, 'beef'], [2006, 2006, 'pork'],
  [2008, 2010, 'lamb-veal-game'], [2202, 2206, 'poultry'], [2402, 2404, 'fish-seafood'], [2502, 2502, 'dairy-eggs'],
  [2602, 2608, 'sausages-deli'], [2802, 2802, 'legumes'], [2804, 2804, 'nuts-seeds'], [2806, 2806, 'legumes'],
  [3002, 3006, 'meals-sides'], [3102, 3102, 'legumes'], [3104, 3744, 'meals-sides'], [3804, 3808, 'soups-sauces'],
  [4002, 4004, 'grains-pasta'], [4202, 4404, 'baked-goods'], [4602, 4804, 'cereals'], [5002, 5404, 'snacks'],
  [5502, 5506, 'baked-goods'], [5702, 5806, 'sweets'], [6002, 6024, 'fruits'], [6402, 6806, 'vegetables'],
  [7002, 7804, 'beverages'], [8002, 8004, 'fats-oils'], [8006, 8008, 'dairy-eggs'], [8010, 8012, 'fats-oils'],
  [8402, 8406, 'soups-sauces'], [8408, 8408, 'vegetables'], [8410, 8412, 'soups-sauces'], [8802, 8806, 'sweets'],
  [9802, 9802, 'beverages']];
const wweiaCategory = code => (WWEIA.find(([a, b]) => code >= a && code <= b) || [])[2];

// Label categories that the words below would misread ("Frozen Fruit & Fruit Juice Concentrates" is fruit, "Flours & Corn Meal" no
// meal), each with the category in which USDA files the same plain foods. What a label owner files oddly stays where it is filed.
const LABEL_GROUP = new Map(Object.entries({
  'vegetables': ['Pickles, Olives, Peppers & Relishes', 'Pickles/Relishes/Chutneys/Olives', 'Pickles, Relishes and Vinegar'],
  'fruits': ['Frozen Fruit & Fruit Juice Concentrates', 'Fruits/Vegetables/Nuts/Seeds Variety Packs'],
  'nuts-seeds': ['Fruit/Nuts/Seeds Combination'],
  'grains-pasta': ['Flours & Corn Meal', 'Grains/Flour', 'Flour - Cereal/Pulse (Shelf Stable)'],
  'baked-goods': ['Cakes, Cupcakes, Snack Cakes', 'Biscuits Chocolate'],
  'soups-sauces': ['Prepared Pasta & Pizza Sauces', 'Oriental, Mexican & Ethnic Sauces'],
  'spices-herbs': ['Seasoning Mixes, Salts, Marinades & Tenderizers'],
  'sweets': ['Desserts/Dessert Sauces/Toppings', 'Pastry Shells & Fillings', 'Chocolate and Chocolate/Sugar Candy Combinations - Confectionery', 'Ice-Cream Take Home', 'Ice-Cream/Ice-Block Multi Pack', 'Ice-Cream/Block Single'],
  'meals-sides': ['Other Deli', 'Deli Salads', 'Food/Beverage/Tobacco Variety Packs'],
  'legumes': ['Fish Substitutes']
}).flatMap(([id, list]) => list.map(x => [x, id])));
// A few records have the definition of their category instead of its name. Its first words say what it is; the rest names other things.
const DEFINITIONS = [[/curd of milk/, 'dairy-eggs'], [/fine powder derived from grains/, 'grains-pasta'], [/liquid food made from the stock|can be heated and combined with other ingredients/, 'soups-sauces'], [/pre-mixed dough/, 'baked-goods'],
  [/alternative to meat/, 'legumes'], [/last course of a meal/, 'sweets'], [/cereal combining/, 'cereals'], [/made from ground (pork|turkey)/, 'sausages-deli'], [/domestic pig.*Specifically excludes/, 'pork'], [/genus Bos.*Specifically excludes/, 'beef'], [/Gallus.*Specifically excludes/, 'poultry']];

// Branded categories (free text on the label record) -> Morselog categories, first match wins. null = left out.
const BRANDED_CATEGORY = [
  [/baby|infant|toddler|pet |dog|cat food|supplement|vitamin|herbal|weight control|medic|non.?food|alcohol.*(prep|clean)/i, null],
  [/pizza|dinner|entree|entrée|appetizer|sandwich|burrito|buritto|cooked & prepared|prepared sides|preserved foods|meal|prepared (pasta|food)|macaroni|ready.?made|lunch snack|side dish|stuffing|sushi|combination|frozen patties|mexican|ravioli|flavou?red rice|asian/i, 'meals-sides'],
  [/soup|broth|chili|stew|sauce|gravy|ketchup|mustard|salsa|dip|dressing|marinade|condiment|vinegar|relish|spread.*savou?ry/i, 'soups-sauces'],
  [/ice cream|candy|chocolate|confection|frosting|dessert|jam|jelly|sweet spread|syrup|honey|sugar|sweeten|molasses|pudding|gelatin|topping|gum|puddings|custard|fruit spreads/i, 'sweets'],
  [/peanut|nut (&|and)|nuts|seed|nut butter/i, 'nuts-seeds'],
  [/chip|pretzel|snack|popcorn|bar(s)?\b|cracker|jerky|granola/i, 'snacks'],
  [/cereal|oatmeal|porridge/i, 'cereals'],
  [/bread|bun|cookie|biscuit|cake|muffin|pastr|dough|croissant|pie|bak(ery|ed|ing)|tortilla|pancake|waffle|bagel|crust|doughnut|flour|corn meal|desserts/i, 'baked-goods'],
  [/drink|juice|soda|water|coffee|tea\b|tea bags|beverage|smoothie|powdered|wine|beer|nectar|kombucha|cocktail|liquor|^alcohol$|spirits|shake|lemonade|cider/i, 'beverages'],
  [/plant based milk|milk substitute|non.?dairy milk/i, 'beverages'],
  [/cheese|yogurt|milk|cream|egg|dairy|butter(?!.*(oil|sub))|kefir/i, 'dairy-eggs'],
  [/\boils?\b|margarine|shortening|mayonnaise|butter|\bfats?\b|lard/i, 'fats-oils'],
  [/fish|seafood|shrimp|tuna|salmon|shellfish/i, 'fish-seafood'],
  [/sausage|hotdog|hot dog|bacon|pepperoni|salami|cold cut|deli|ham\b|brat/i, 'sausages-deli'],
  [/poultry|chicken|turkey/i, 'poultry'], [/beef/i, 'beef'], [/pork/i, 'pork'],
  [/bean|lentil|legume|tofu|soy|vegetarian|meat (sub|alt)|plant based|pea protein/i, 'legumes'],
  [/pasta|rice|noodle|grain|quinoa/i, 'grains-pasta'],
  [/season|spice|salt|herb|extract/i, 'spices-herbs'],
  [/vegetable|tomato|potato|pickle|olive|pepper|mushroom|salad|fries|onion|corn\b/i, 'vegetables'],
  [/fruit|berr|apple|banana/i, 'fruits'],
  [/meat/i, 'beef']
];
const brandedCategory = text => LABEL_GROUP.get(text) ?? ((/^Includes any|^Includes products/.test(text) && DEFINITIONS.find(([re]) => re.test(text))) || BRANDED_CATEGORY.find(([re]) => re.test(text)) || [])[1];
// Mixed meat aisles ("Other Meats", "Frozen Poultry, Chicken & Turkey") are filed by what the product says it is, not by what comes with it:
// chicken breast "with rib meat" is no pork, and a pork loin "with bacon" no bacon.
const MEATS = [[/\b(plant[- ]based|plant|vegan|veggie|meatless|seitan|tofu)\b/i, 'legumes'], [/\b(bacon|sausages?|hot dogs?|franks|pepperoni|salami|luncheon|potted|spam|vienna)\b/i, 'sausages-deli'],
  [/\b(pork|pig|ribs?|ham)\b/i, 'pork'], [/\b(chicken|turkey|duck)\b/i, 'poultry'], [/\b(beef|steaks?|angus)\b/i, 'beef'], [/\b(lamb|veal|bison|venison|goat)\b/i, 'lamb-veal-game']];
function meatCategory(category, name) {
  if (!/^(poultry|beef|pork)$/.test(category)) return category;
  const says = text => (MEATS.find(([re]) => re.test(text)) || [])[1];
  return says(name.replace(/\b(with|w\/)\s.*/i, '').replace(/\bbeef and plant-based\b/i, 'beef')) || says(name.replace(/\brib meat\b/gi, '')) || category;
}

// Foods the seed and the Cronometer comparison need (closest FDC equivalents of what was logged there).
const MUST_INCLUDE = [
  // The 2026-11-16 diary day, in diary order.
  ['diary', 'steel-cut-oats-cooked', 173905, 'FDC has no cooked steel-cut oats; this is oats cooked with water (same 234 g cup)'],
  ['diary', 'banana-raw', 173944],
  ['diary', 'coffee-brewed', 171890],
  ['diary', 'milk-2pct', 746778, 'Foundation; SR 171267 has the same name and is dropped as a duplicate'],
  ['diary', 'chicken-breast-roasted', 171477],
  ['diary', 'brown-rice-cooked', 169704],
  ['diary', 'broccoli-boiled', 169967],
  ['diary', 'olive-oil', 171413, 'the Foundation olive oils lack energy and carbohydrate, so they are not eligible'],
  ['diary', 'salmon-atlantic-wild-cooked', 171998],
  ['diary', 'sweet-potato-baked', 168483],
  ['diary', 'spinach-raw', 168462],
  ['diary', 'greek-yogurt-nonfat', 170894, 'SR reports more nutrients than Foundation 330137, which is also in the catalog'],
  ['diary', 'almonds-raw', 170567, 'SR "Nuts, almonds" is raw almonds; Foundation 2346393 (raw, fewer nutrients) is also in'],
  ['diary', 'apple-raw-with-skin', 171688],
  // Recipe ingredients (overnight oats, chicken stir-fry, lentil soup).
  ['recipe', 'rolled-oats', 173904],
  ['recipe', 'chia-seeds', 170554],
  ['recipe', 'milk-2pct', 746778],
  ['recipe', 'milk-whole', 746782],
  ['recipe', 'honey', 169640],
  ['recipe', 'maple-syrup', 169661],
  ['recipe', 'chicken-breast-raw', 171077],
  ['recipe', 'bell-pepper-red-raw', 170108],
  ['recipe', 'soy-sauce', 174277],
  ['recipe', 'vegetable-oil', 172370],
  ['recipe', 'canola-oil', 172336],
  ['recipe', 'carrots-raw', 170393],
  ['recipe', 'celery-raw', 2346405, 'Foundation; SR 169988 has the same name and is dropped as a duplicate'],
  ['recipe', 'onion-raw', 170000],
  ['recipe', 'onion-cooked', 170001],
  ['recipe', 'lentils-boiled', 172421],
  ['recipe', 'vegetable-broth', 171583],
  // Apple foods, so a search for "apple" lists well over 15 (Foundation adds its 7 apple foods).
  ...[171689, 168202, 168204, 167793, 168203, 168201, 173928, 171691, 173930, 171694, 171695, 171696, 173933,
    167771, 175011, 175032, 169601, 168816].map(id => ['apple', 'apple-' + id, id])
].map(([role, key, fdc, note]) => ({role, key, fdc, note: note || null}));

// ---------------------------------------------------------------------------------------------------------
// Small helpers: zip reading, CSV parsing, PRNG, number rounding, JSON layout.

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// Minimal reader for a plain (non-zip64) archive: the central directory gives each member's offset.
function openZip(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error(file + ': not a zip archive');
  const count = buf.readUInt16LE(eocd + 10), entries = new Map();
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(file + ': bad central directory');
    const method = buf.readUInt16LE(p + 10), crc = buf.readUInt32LE(p + 16), csize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    entries.set(buf.toString('utf8', p + 46, p + 46 + nlen), {method, crc, csize, size, local});
    p += 46 + nlen + xlen + clen;
  }
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    read(name) {
      const e = entries.get(name);
      if (!e) throw new Error(file + ': missing member ' + name);
      const start = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28);
      const raw = buf.subarray(start, start + e.csize);
      const out = e.method === 0 ? Buffer.from(raw) : e.method === 8 ? zlib.inflateRawSync(raw) : null;
      if (!out || out.length !== e.size || crc32(out) !== e.crc) throw new Error(file + ': cannot read ' + name);
      return out.toString('utf8');
    },
    has: name => entries.has(name),
    entry(name) {
      const e = entries.get(name);
      if (!e || e.method !== 8) throw new Error(file + ': cannot stream ' + name);
      const start = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28);
      return {raw: buf.subarray(start, start + e.csize)};
    }
  };
}

// RFC 4180 CSV (FDC quotes every field). Calls onRow(object, recordNumber) for each data record;
// recordNumber counts data records from 1 (the header is record 0).
function parseCsv(text, onRow, onRaw) {
  let i = 0, field = '', row = [], header = null, n = 0, quoted = false;
  const end = () => {
    row.push(field); field = '';
    if (onRaw && header) { onRaw(row); row = []; return; }
    if (!header) header = row.map(h => h.replace(/^﻿/, ''));
    else if (row.length > 1 || row[0] !== '') { const o = {}; header.forEach((h, k) => { o[h] = row[k] === undefined ? '' : row[k]; }); onRow(o, ++n); }
    row = [];
  };
  while (i < text.length) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') end();
    else if (ch !== '\r') field += ch;
    i++;
  }
  if (field !== '' || row.length) end();
}

// Stream a member too big for one string (the branded tables hold up to 1.5 GB). onRow gets the fields as an array;
// quotes and embedded line breaks are handled across chunk borders. The CRC is not checked here: the archive's own
// SHA-256 already is. With `only`, a record is passed on only when its field number `column` (0 or 1) is in that set.
function streamCsv(entry, onRow, {column = 0, only = null} = {}) {
  return new Promise((resolve, reject) => {
    const inflate = zlib.createInflateRaw({chunkSize: 1 << 20}), decoder = new (require('node:string_decoder').StringDecoder)('utf8');
    let rest = '', header = null;
    const rows = (text, last) => {
      let start = 0;
      for (;;) {
        // The end of a record is a line break with an even number of quotes before it.
        let end = text.indexOf('\n', start), quotes = 0, from = start;
        while (end >= 0) {
          // FDC quotes every field, so a break after a quote and before a quote ends the record.
          const before = text.charCodeAt(end - 1) === 13 ? end - 2 : end - 1;
          if (from === start && text.charCodeAt(before) === 34 && text.charCodeAt(before - 1) !== 34 && text.charCodeAt(end + 1) === 34) break;
          for (let i = from; i < end; i++) if (text.charCodeAt(i) === 34) quotes++;
          if (quotes % 2 === 0) break;
          from = end + 1; end = text.indexOf('\n', from);
        }
        if (end < 0) { if (last && start < text.length) emit(text.slice(start)); return text.slice(start); }
        emit(text.slice(start, end)); start = end + 1;
      }
    };
    const emit = line => {
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (!line) return;
      if (only && header) {
        const a = column ? line.indexOf(',') + 1 : 0;
        if (!only.has(line.slice(a, line.indexOf(',', a)).replace(/"/g, ''))) return;
      }
      let f;
      if (line.charCodeAt(0) === 34 && !line.includes('""')) f = line.slice(1, -1).split('","');
      if (!f || (header && f.length !== header.length)) { f = []; parseCsv('x\n' + line, () => {}, r => { f = r; }); }
      if (!header) { header = f.map(h => h.replace(/^\ufeff/, '').replace(/^"|"$/g, '')); return; }
      onRow(f, header);
    };
    inflate.on('data', b => { rest = rows(rest + decoder.write(b), false); });
    inflate.on('end', () => { rows(rest + decoder.end(), true); resolve(); });
    inflate.on('error', reject);
    const raw = entry.raw;
    for (let i = 0; i < raw.length; i += 1 << 22) inflate.write(raw.subarray(i, i + (1 << 22)));
    inflate.end();
  });
}

const sig4 = x => (x === 0 ? 0 : Number(x.toPrecision(4)));
const nameKey = s => s.trim().replace(/\s+/g, ' ').toLowerCase();

// JSON with 2-space indent for the structure and one compact line per item of the listed arrays,
// so the file stays small and diffs stay one line per food.
function layout(obj, compactArrays) {
  const lines = ['{'];
  const keys = Object.keys(obj);
  keys.forEach((k, idx) => {
    const v = obj[k], comma = idx < keys.length - 1 ? ',' : '';
    if (Array.isArray(v) && compactArrays.includes(k)) {
      lines.push('  ' + JSON.stringify(k) + ': [');
      v.forEach((item, j) => lines.push('    ' + JSON.stringify(item) + (j < v.length - 1 ? ',' : '')));
      lines.push('  ]' + comma);
    } else {
      lines.push('  ' + JSON.stringify(k) + ': ' + JSON.stringify(v, null, 2).replace(/\n/g, '\n  ') + comma);
    }
  });
  lines.push('}');
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------------------------------------
// Reading one release.

const MASS_LABEL = /^(\d+(\.\d+)?\s*)?(g|grams?|kg|oz|ounces?|lb|lbs|pounds?)$/i;
const UNIT_ABBR = {tablespoon: 'tbsp', teaspoon: 'tsp', milliliter: 'ml'};
const soften = s => (/^[A-Z][a-z]+$/.test(s) ? s.toLowerCase() : s);

// Slips in the sources' portion texts, corrected where a person reads them.
const spelledLabel = s => s.replace(/\bMCDonald/g, 'McDonald').replace(/\braviloi\b/g, 'ravioli').replace(/\bquesadila\b/g, 'quesadilla').replace(/\bCappucino\b/g, 'Cappuccino');
// A readable household-measure label from one food_portion row, or null with a reason.
function portionLabel(row, unitNames) {
  const grams = Number(row.gram_weight);
  if (!(grams > 0)) return {skip: 'no gram weight'};
  // Survey portions are one text, "1 cup, diced", with a code instead of a modifier.
  if (row.amount === '' && row.portion_description) {
    const text = row.portion_description.trim();
    if (/quantity not specified|guideline amount/i.test(text)) return {skip: 'not a household measure'};
    const label = spelledLabel(text.replace(/^1 (?=[A-Za-z])/, ''));
    return MASS_LABEL.test(label) ? {skip: 'mass unit (always available)'} : {label, grams};
  }
  const amount = Number(row.amount);
  if (!(amount > 0)) return {skip: 'amount missing or 0'};
  const unit = unitNames.get(row.measure_unit_id) || 'undetermined';
  const base = unit === 'undetermined' ? '' : soften(UNIT_ABBR[unit] || unit);
  const parts = [base, row.portion_description.trim(), row.modifier.trim()].filter(Boolean).map((s, i) => (i ? soften(s) : s));
  if (!parts.length) return {skip: 'no description'};
  const label = spelledLabel((amount === 1 ? '' : String(amount) + ' ') + parts.join(', '));
  if (MASS_LABEL.test(label)) return {skip: 'mass unit (always available)'};
  return {label, grams};
}

function openRelease(raw, rel) {
  const file = path.join(raw, rel.archive);
  if (!fs.existsSync(file)) throw new Error('missing archive ' + file + ' (download it from ' + rel.url + ')');
  const zip = openZip(file);
  if (zip.sha256 !== rel.sha256) throw new Error(file + ': SHA-256 ' + zip.sha256 + ' differs from the recorded ' + rel.sha256);
  return zip;
}

function loadRelease(raw, rel, log) {
  const zip = openRelease(raw, rel), csv = name => zip.read(rel.root + name), survey = rel.id.startsWith('fdc-survey');
  const categories = new Map(), units = new Map(), nutrientDefs = new Map(), byNumber = new Map();
  if (!survey) parseCsv(csv('food_category.csv'), r => categories.set(r.id, r.description));
  parseCsv(csv('measure_unit.csv'), r => units.set(r.id, r.name));
  parseCsv(csv('nutrient.csv'), r => { nutrientDefs.set(Number(r.id), {name: r.name, unit: r.unit_name}); byNumber.set(Number(r.nutrient_nbr), Number(r.id)); });
  const members = new Map();
  parseCsv(csv(rel.members), r => members.set(r.fdc_id, survey ? Number(r.wweia_category_number) : null));
  const wweia = new Map();
  if (survey) parseCsv(csv('wweia_food_category.csv'), r => wweia.set(Number(r.wweia_food_category), r.wweia_food_category_description));
  const foods = new Map();
  parseCsv(csv('food.csv'), (r, n) => {
    if (!members.has(r.fdc_id)) return;
    const code = members.get(r.fdc_id), group = survey ? wweia.get(code) || '(none)' : categories.get(r.food_category_id) || '(none)';
    foods.set(r.fdc_id, {fdc_id: Number(r.fdc_id), description: r.description, group,
      category: survey ? wweiaCategory(code) : GROUP_TO_CATEGORY.get(group), published: r.publication_date, row: n, nutrients: new Map(), portions: []});
  });
  parseCsv(csv('food_nutrient.csv'), r => {
    const f = foods.get(r.fdc_id);
    if (!f || r.amount === '') return;
    // The survey tables name a nutrient by its number ("301"), the others by its id ("1087").
    const nid = survey ? byNumber.get(Number(r.nutrient_id)) : Number(r.nutrient_id);
    f.nutrients.set(nid, {amount: Number(r.amount), id: Number(r.id)});
  });
  parseCsv(csv('food_portion.csv'), r => { const f = foods.get(r.fdc_id); if (f) f.portions.push(r); });
  log(`${rel.id}: ${members.size} foods listed in ${rel.members}, ${foods.size} found in food.csv`);
  return {rel, foods, units, nutrientDefs, members: members.size};
}

// ---------------------------------------------------------------------------------------------------------
// Branded Foods: label data. The sample is spread evenly rather than drawn at random, so that every kind of
// product and many brands are there:
//   - records: sold in the United States, not discontinued, label last modified since BRANDED_SINCE, a serving in g
//     or ml with a household measure, a branded category that maps to a Morselog category; one per barcode (the
//     latest FDC id);
//   - quota per branded category proportional to the square root of its record count (largest remainder);
//   - inside a category, brands in order of how many records they have there, one product each in turn (each
//     brand's most recently modified first), until the quota is filled.
const titleCase = s => (/[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s,(/&-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
  .replace(/\b(And|Of|With|In|The|Or|For|No|On)\b/g, (m, w, i) => (i ? m.toLowerCase() : m)).replace(/\b(Bbq|Usda|Ipa)\b/g, m => m.toUpperCase()));
const tidy = s => s.replace(/\s+/g, ' ').replace(/\s+([,.)])/g, '$1').replace(/^[\s,.]+|[\s,]+$/g, '');
function brandedName(brand, description) {
  const b = tidy(titleCase(brand)), key = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  let d = tidy(titleCase(description));
  if (key(d).startsWith(key(b)) && key(b)) {      // "SWANSON BROTH BEEF" by Swanson: say the brand once
    let i = 0, seen = '';
    while (seen.length < key(b).length) seen += key(d[i++]);
    d = tidy(d.slice(i).replace(/^['’]?s\b/i, '').replace(/^[\s,:;-]+/, ''));
  }
  // Label records often repeat the flavour at the end: "Garlic Cheddar Cheese Curds, Garlic Cheddar".
  const parts = d.split(/,\s+/), words = s => s.toLowerCase().match(/[a-z0-9]+/g) || [];
  while (parts.length > 1) {
    const before = new Set(words(parts.slice(0, -1).join(' ')));
    if (!words(parts[parts.length - 1]).every(w => before.has(w))) break;
    parts.pop();
  }
  d = parts.join(', ');
  return d ? b + ', ' + d.charAt(0).toUpperCase() + d.slice(1) : null;
}
const HOUSEHOLD_UNIT = {oza: 'fl oz', onz: 'oz', grm: 'g', mlt: 'ml', tbsp: 'tbsp', tsp: 'tsp', tbs: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  teaspoon: 'tsp', teaspoons: 'tsp', cups: 'cup', ounce: 'oz', ounces: 'oz', pcs: 'pieces', pc: 'piece'};
function householdLabel(text) {
  const clean = tidy(text.replace(/\([^)]*\)?/g, ' ').replace(/\babout\b/gi, ' ')).toLowerCase();
  const m = clean.match(/^(\d+(?:\.\d+)?|\.\d+|\d+\s*\/\s*\d+|\d+\s+\d+\/\d+)\s*(.+)$/);
  if (!m) return null;
  const n = m[1].includes('/') ? m[1].trim().split(/\s+(?=\d+\/)/).reduce((a, x) => { const [p, q] = x.split('/').map(Number); return a + (q ? p / q : p); }, 0) : Number(m[1]);
  const unit = m[2].replace(/^([a-z]+)\.?(?=$|[\s,])/, (x, w) => HOUSEHOLD_UNIT[w] || w).slice(0, 60);
  if (!(n > 0) || !/^[a-z]/.test(unit)) return null;
  const label = (n === 1 ? '' : Number(n.toFixed(2)) + ' ') + unit;
  return MASS_LABEL.test(label) || /^(\d+(\.\d+)?\s*)?ml$/.test(label) ? null : label;
}

async function pickBranded(raw, rel, names, log) {
  const zip = openRelease(raw, rel), exclusions = {}, bump = k => { exclusions[k] = (exclusions[k] || 0) + 1; };
  const latest = new Map();
  let listed = 0, H = null;
  await streamCsv(zip.entry(rel.root + 'branded_food.csv'), (f, header) => {
    H = H || Object.fromEntries(header.map((h, i) => [h, i]));
    listed++;
    const id = Number(f[H.fdc_id]), code = f[H.gtin_upc].replace(/^0+/, '') || 'none-' + id, had = latest.get(code);
    if (had && had.id > id) return;
    const u = f[H.serving_size_unit].toLowerCase(), brand = f[H.brand_name] || f[H.brand_owner];
    latest.set(code, {id, brand, owner: f[H.brand_owner], cat: f[H.branded_food_category], size: Number(f[H.serving_size]),
      unit: u === 'g' || u === 'grm' ? 'g' : u === 'ml' || u === 'mlt' ? 'ml' : null, household: f[H.household_serving_fulltext],
      modified: f[H.modified_date], ok: /^(United States|US)$/.test(f[H.market_country]) && !f[H.discontinued_date]});
  });
  const groups = new Map(), unmapped = new Map();
  for (const r of latest.values()) {
    if (!r.ok) { bump('not sold in the United States, or discontinued'); continue; }
    if (r.modified < BRANDED_SINCE) { bump('label data older than ' + BRANDED_SINCE); continue; }
    if (!r.brand || /not a branded item|^(n\/?a|none|unknown|unbranded|no brand|generic)\b/i.test(r.brand)) { bump('no brand'); continue; }
    r.category = r.cat ? brandedCategory(r.cat) : undefined;
    if (!r.category) { bump(r.category === null ? 'baby food, supplement or non-food category' : 'branded category not mapped'); if (r.category === undefined) unmapped.set(r.cat, (unmapped.get(r.cat) || 0) + 1); continue; }
    if (!r.unit || !(r.size > 0) || !r.household) { bump('no serving size with a household measure'); continue; }
    if (r.unit === 'ml' && r.category === 'fats-oils') { bump('oil labelled by volume (its weight is not given)'); continue; }
    if (!groups.has(r.cat)) groups.set(r.cat, []);
    groups.get(r.cat).push(r);
  }
  // Each category's records in picking order.
  const queues = new Map();
  for (const cat of [...groups.keys()].sort()) {
    const brands = new Map();
    for (const r of groups.get(cat)) { const k = nameKey(r.brand); if (!brands.has(k)) brands.set(k, []); brands.get(k).push(r); }
    const order = [...brands].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).map(([, l]) => l.sort((a, b) => (a.modified < b.modified ? 1 : a.modified > b.modified ? -1 : b.id - a.id)));
    const q = [];
    for (let i = 0; q.length < groups.get(cat).length && i < 60; i++) for (const l of order) if (l[i]) q.push(l[i]);
    queues.set(cat, q);
  }
  const roots = [...queues].map(([cat, q]) => ({cat, root: Math.sqrt(groups.get(cat).length), size: q.length}));
  const sum = roots.reduce((a, x) => a + x.root, 0);
  for (const x of roots) { const exact = BRANDED_TOTAL * x.root / sum; x.quota = Math.floor(exact); x.frac = exact - x.quota; }
  let left = BRANDED_TOTAL - roots.reduce((a, x) => a + x.quota, 0);
  for (const x of [...roots].sort((a, b) => b.frac - a.frac || (a.cat < b.cat ? -1 : 1))) if (left-- > 0) x.quota++;
  // Read names and nutrients of twice the quota (some records lack a macronutrient or repeat a name), and the names of
  // every record of a widely sold brand.
  const wanted = new Map(), byBrand = new Map(KNOWN.map(k => [k, []]));
  const byId = new Map([...latest.values()].map(r => [r.id, r]));
  for (const a of ADDED) {
    const r = byId.get(a.id);
    if (!r || !r.ok || !r.unit || !(r.size > 0)) throw new Error('added-products.txt: ' + a.id + ' (' + a.name + ') is not the current label of a product sold in the United States, or has no serving size');
    wanted.set(String(r.id), r);
  }
  for (const x of roots) for (const r of queues.get(x.cat).slice(0, x.quota * 2 + 5)) wanted.set(String(r.id), r);
  for (const [, l] of groups) for (const r of l) {
    const has = new Set(words(r.brand + ' ' + r.owner));
    for (const k of KNOWN) if (k.brand.every(w => has.has(w))) { byBrand.get(k).push(r); wanted.set(String(r.id), r); }
  }
  let F = null, N = null;
  await streamCsv(zip.entry(rel.root + 'food.csv'), (f, header) => {
    F = F || Object.fromEntries(header.map((h, i) => [h, i]));
    const r = wanted.get(f[F.fdc_id]);
    if (r) { r.description = f[F.description]; r.published = f[F.publication_date]; r.nutrients = new Map(); }
  }, {only: wanted});
  // The closest record of each product: its name has every word asked for and the fewest others; then the newest.
  const known = new Set(), knownRows = [];
  for (const [k, l] of byBrand) {
    const fits = l.filter(r => r.description).map(r => ({r, w: new Set(words(r.brand + ' ' + r.description))}))
      .filter(x => k.product.every(w => x.w.has(w) || x.w.has(w + 's') || x.w.has(w.replace(/s$/, '')))).sort((a, b) => a.w.size - b.w.size || (a.r.modified < b.r.modified ? 1 : a.r.modified > b.r.modified ? -1 : b.r.id - a.r.id));
    if (fits.length) known.add(fits[0].r);
    knownRows.push({product: k.line, id: fits.length ? 'fdc-' + fits[0].r.id : null});
  }
  for (const x of roots) {
    const q = queues.get(x.cat), first = groups.get(x.cat).filter(r => known.has(r));
    x.quota = Math.max(x.quota, first.length);
    queues.set(x.cat, [...first, ...q.filter(r => !known.has(r))]);
  }
  await streamCsv(zip.entry(rel.root + 'food_nutrient.csv'), (f, header) => {
    N = N || Object.fromEntries(header.map((h, i) => [h, i]));
    const r = wanted.get(f[N.fdc_id]);
    if (r && r.nutrients && f[N.amount] !== '') r.nutrients.set(Number(f[N.nutrient_id]), {amount: Number(f[N.amount]), id: Number(f[N.id])});
  }, {only: wanted, column: 1});
  const nutrientDefs = new Map();
  parseCsv(zip.read(rel.root + 'nutrient.csv'), r => nutrientDefs.set(Number(r.id), {name: r.name, unit: r.unit_name}));
  const src = {rel, nutrientDefs, members: listed}, picked = [], strata = [];
  // A label record as a catalog food, or `why` its values cannot be used.
  const labelFood = (r, name, category, group) => {
    const built = toFood(src, {...r, category, fdc_id: r.id, description: name, source: r.description, group, portions: []}), n = built.food.nutrients;
    if (built.meta.negative || !MACROS.every(m => m in n)) return {why: 'missing energy, protein, fat or carbohydrate'};
    if (n.energy > 905 || n.protein + n.fat + n.carbs > 105) return {why: 'label values that cannot be right (over 105 g or 905 kcal per 100)'};
    // Label energy under half of what the macros give (4 kcal per g of protein and net carbs, 9 of fat) is a typing error,
    // except for sweeteners and flavourings, whose labels round a serving of carbs down to 0.
    const est = 4 * n.protein + 9 * n.fat + 4 * Math.max(0, n.carbs - (n.fiber || 0) - (n.sugar_alcohol || 0));
    if (est > 60 && n.energy < est / 2 && !(n.energy <= 5 && n.protein + n.fat < 1)) return {why: 'label energy that does not fit its macronutrients'};
    built.food.portions = [{label: householdLabel(r.household) || 'serving', grams: r.size}];
    if (r.unit === 'ml') built.food.per = 'ml';
    return {built};
  };
  for (const x of roots) {
    let taken = 0, looked = 0;
    for (const r of queues.get(x.cat)) {
      if (taken >= x.quota || !wanted.has(String(r.id))) break;
      looked++;
      if (!r.nutrients) { bump('not in food.csv'); continue; }
      const name = brandedName(r.brand, r.description);
      if (!name || name.length > 160) { bump('no usable product name'); continue; }
      if (names.has(nameKey(name))) { bump('duplicate name'); continue; }
      const {built, why} = labelFood(r, name, meatCategory(r.category, name), x.cat);
      if (why) { bump(why); continue; }
      names.set(nameKey(name), built.food.id); picked.push(built); taken++;
    }
    strata.push({group: x.cat, category: brandedCategory(x.cat), eligible: groups.get(x.cat).length, allocated: x.quota, selected: taken});
  }
  // The records taken by id; one that the sample already holds stays as it is.
  const sampled = new Set(picked.map(b => b.food.id)), added = [], problems = [];
  for (const a of ADDED) {
    const r = byId.get(a.id);
    if (sampled.has('fdc-' + a.id)) continue;
    const {built, why} = labelFood(r, a.name, a.category || brandedCategory(r.cat), r.cat);
    if (why || !built.food.category) { problems.push(a.id + ' (' + a.name + '): ' + (why || 'no category')); continue; }
    built.meta.named = true; picked.push(built); added.push(built.food.id);
  }
  if (problems.length) throw new Error('tools/added-products.txt:\n  ' + problems.join('\n  '));
  const eligible = [...groups.values()].reduce((a, g) => a + g.length, 0);
  exclusions['not in the branded sample'] = eligible - sampled.size;
  log(`${rel.id}: ${listed} records, ${latest.size} barcodes, ${eligible} eligible in ${groups.size} categories, ${picked.length} picked from ${new Set(picked.map(p => p.food.name.split(',')[0])).size} brands`);
  if (unmapped.size) log('  largest unmapped branded categories: ' + [...unmapped].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => k + ' ' + v).join('; '));
  const inCatalog = new Set(picked.map(b => b.food.id)), missing = knownRows.filter(k => !inCatalog.has(k.id)).map(k => k.product);
  log(`  widely sold products: ${knownRows.length - missing.length} of ${knownRows.length} found; not found: ${missing.join('; ')}`);
  log(`  taken by id from tools/added-products.txt: ${added.length} of ${ADDED.length} (the others are in the sample)`);
  return {src, picked, strata, exclusions, eligible, barcodes: latest.size, added: added.length,
    known: {list: 'tools/known-products.txt', products: knownRows.length, found: knownRows.length - missing.length, not_found: missing}};
}

// ---------------------------------------------------------------------------------------------------------
// Turning FDC rows into catalog foods, and selecting.

// Total folate (1177) equals folate DFE (1190) only when no folic acid was added. For an enriched or
// fortified food that lacks 1190 (and for any label record), folate is left absent rather than understated.
const ADDED_FOLIC = name => /\b(enriched|fortified)\b/i.test(name.replace(/\b(unenriched|not fortified|unfortified)\b/gi, ''));

// Totals last: their parts come after them in display order.
const BUILD_ORDER = [...NUTRIENTS.filter(n => !n.sum), ...NUTRIENTS.filter(n => n.sum)];

function toFood(src, f) {
  const nutrients = {}, used = [], fallback = {}, exact = {};
  let negative = null, folateWithheld = false;
  for (const n of BUILD_ORDER) {
    if (n.sum) {
      // Omega-3 and omega-6 totals: every required part must be reported; further parts are added when present.
      if (n.sum.require.some(k => exact[k] === undefined)) continue;
      const extra = n.sum.add.map(id => f.nutrients.get(id)).filter(Boolean);
      nutrients[n.id] = sig4(n.sum.require.reduce((a, k) => a + exact[k], 0) + extra.reduce((a, x) => a + Math.max(0, x.amount), 0));
      continue;
    }
    const ref = n.fdc.map(fdcRef).find(x => f.nutrients.has(x.id));
    if (!ref) continue;
    if (n.id === 'folate' && ref.id === 1177 && (ADDED_FOLIC(f.description) || src.rel.id.startsWith('fdc-branded'))) { folateWithheld = true; continue; }
    const {amount, id} = f.nutrients.get(ref.id);
    if (amount < 0) { negative = negative || n.id; continue; }
    exact[n.id] = amount / ref.divisor;
    nutrients[n.id] = sig4(exact[n.id]);
    used.push(id);
    if (ref.id !== fdcRef(n.fdc[0]).id) fallback[n.id] = ref.id;
  }
  const portions = [], seen = new Set(), dropped = {};
  const rows = [...f.portions].sort((a, b) => (Number(a.seq_num || 1e9) - Number(b.seq_num || 1e9)) || (Number(a.id) - Number(b.id)));
  const portionRows = [];
  for (const row of rows) {
    const p = portionLabel(row, src.units);
    if (p.skip) { dropped[p.skip] = (dropped[p.skip] || 0) + 1; continue; }
    const key = p.label.toLowerCase();
    if (seen.has(key)) { dropped['duplicate label'] = (dropped['duplicate label'] || 0) + 1; continue; }
    seen.add(key);
    portions.push({label: p.label, grams: p.grams});
    portionRows.push(Number(row.id));
  }
  return {
    food: {id: 'fdc-' + f.fdc_id, version: 1, fdc_id: f.fdc_id, release: src.rel.id, name: tidy(f.description), source: (f.source || f.description).trim(), category: f.category, nutrients, portions},
    meta: {group: f.group, published: f.published, row: f.row, nutrientRows: used, portionRows, negative, fallback, dropped, folateWithheld}
  };
}

function screen(f) {
  if (EXCLUDED_GROUPS.has(f.group) || /^(baby|formula|human milk)/i.test(f.group)) return 'baby food, formula or human milk';
  if (!f.category) return 'no food group';
  if (/\bindustrial\b/i.test(f.description)) return 'industrial item';
  return null;
}

async function build(raw, log) {
  const generic = FDC.filter(r => !r.id.startsWith('fdc-branded')), brandedRel = RELEASES.find(r => r.id.startsWith('fdc-branded'));
  const sources = generic.map(rel => loadRelease(raw, rel, log));
  const stats = {releases: {}, exclusions: {}, fallbacks: {}, portionsDropped: {}};
  const mustIds = new Set(MUST_INCLUDE.map(m => String(m.fdc)));
  const names = new Map(), selected = [], metaById = new Map(), best = new Map();
  const better = (a, b) => (mustIds.has(String(a.food.fdc_id)) - mustIds.has(String(b.food.fdc_id))) || (Boolean(a.food.portions.length) - Boolean(b.food.portions.length)) ||
    (Object.keys(a.food.nutrients).length - Object.keys(b.food.nutrients).length);
  for (const src of sources) {
    const ex = stats.exclusions[src.rel.id] = {}, bump = k => { ex[k] = (ex[k] || 0) + 1; };
    let eligible = 0;
    const order = [...src.foods.values()].sort((a, b) => mustIds.has(String(b.fdc_id)) - mustIds.has(String(a.fdc_id)) || a.fdc_id - b.fdc_id);
    for (const f of order) {
      const why = screen(f);
      if (why) { bump(why); continue; }
      const built = toFood(src, f);
      if (built.meta.negative && MACROS.includes(built.meta.negative)) { bump('negative ' + built.meta.negative + ' value'); continue; }
      if (!MACROS.every(m => m in built.food.nutrients)) { bump('missing energy, protein, fat or carbohydrate'); continue; }
      eligible++;
      const key = nameKey(built.food.name);
      const had = best.get(key);
      // Household portions that only the dropped one of two foods with the same name has are kept with the food.
      if (had) { const [stays, goes] = better(built, had) <= 0 ? [had, built] : [built, had]; if (!stays.food.portions.length && goes.food.portions.length) { stays.food.portions = goes.food.portions; stats.portionsShared = [...(stats.portionsShared || []), {id: stays.food.id, from: goes.food.id}]; } }
      if (had && better(built, had) <= 0) { bump('duplicate name'); continue; }
      if (had) stats.exclusions[had.food.release]['duplicate name'] = (stats.exclusions[had.food.release]['duplicate name'] || 0) + 1;
      best.set(key, built);
    }
    stats.releases[src.rel.id] = {fdc_total: src.rel.fdcTotal, listed_in_archive: src.members, eligible};
  }
  for (const [key, {food, meta}] of best) { names.set(key, food.id); selected.push(food); metaById.set(food.id, meta); }
  const branded = await pickBranded(raw, brandedRel, names, log);
  for (const b of branded.picked) { selected.push(b.food); metaById.set(b.food.id, b.meta); }
  stats.releases[brandedRel.id] = {fdc_total: branded.src.members, listed_in_archive: branded.src.members, barcodes: branded.barcodes, eligible: branded.eligible};
  stats.exclusions[brandedRel.id] = branded.exclusions;
  sources.push(branded.src);

  const unitProblems = [];
  for (const src of sources) for (const n of NUTRIENTS) for (const {id} of [...n.fdc, ...(n.sum ? n.sum.add : [])].map(fdcRef)) {
    const def = src.nutrientDefs.get(id), want = CONVERTED_UNIT[id] || UNIT_CODE[n.unit];
    if (!def) unitProblems.push(`${src.rel.id}: nutrient ${id} (${n.id}) missing from nutrient.csv`);
    else if (def.unit.toUpperCase() !== want) unitProblems.push(`${src.rel.id}: nutrient ${id} is ${def.unit}, registry says ${want}`);
  }
  if (unitProblems.length) throw new Error('nutrient ids do not match nutrient.csv:\n  ' + unitProblems.join('\n  '));
  const missingMust = MUST_INCLUDE.filter(m => !metaById.has('fdc-' + m.fdc));
  if (missingMust.length) throw new Error('must-include foods not selected (excluded or duplicate): ' + missingMust.map(m => m.key + ' ' + m.fdc).join(', '));

  // A group set by id. A line for a food that is not here, or that has the group already, is an error in the list.
  const byId = new Map(selected.map(f => [f.fdc_id, f])), idle = [...GROUP_BY_ID].filter(([id, c]) => !byId.has(id) || byId.get(id).category === c || !CATEGORIES.some(x => x.id === c));
  if (idle.length) throw new Error('tools/food-groups.txt: not in the catalog, or in this group without the line: ' + idle.map(([id, c]) => id + ' ' + c).join(', '));
  for (const [id, category] of GROUP_BY_ID) byId.get(id).category = category;

  // The names above decide which foods are kept; from here on a food goes by its short name.
  const before = new Map(selected.map(f => [f.id, f.name]));
  const named = shortNames(selected.filter(f => !metaById.get(f.id).named).map(f => ({id: f.id, group: f.release === brandedRel.id ? 'branded' : 'generic', category: f.category, order: RELEASES.findIndex(r => r.id === f.release), name: f.name, source: f.source})));
  const shortOf = new Map(named.map(x => [x.food.id, x.name]));
  for (const f of selected) f.name = shortOf.get(f.id) || f.name;      // a record taken by id has its name in the list
  const lengths = list => { const l = list.map(s => s.length).sort((a, b) => a - b), n = l.length; return {mean: Math.round(l.reduce((a, b) => a + b, 0) / n * 10) / 10, median: l[n >> 1], p90: l[Math.floor(n * 0.9)], longest: l[n - 1], over_60: l.filter(x => x > 60).length}; };
  stats.names = {set_one_by_one: named.filter(x => x.fixed).length, kept_source_words: named.filter(x => x.last).length, length: Object.fromEntries([...FDC.map(r => r.id), 'all'].map(id => {
    const list = selected.filter(f => id === 'all' || f.release === id);
    return [id, {before: lengths(list.map(f => before.get(f.id))), after: lengths(list.map(f => f.name))}];
  }))};

  // Restaurant items come with their names; one that has the name of a food above is not taken.
  const eaten = restaurants.pick(path.join(raw, '..'), new Set(selected.map(f => restaurants.key(f.name))));
  for (const {row, group, ...food} of eaten.picked) { selected.push(food); metaById.set(food.id, {group, published: null, row, nutrientRows: [], portionRows: [], fallback: {}, dropped: {}}); }
  for (const rel of restaurants.RELEASES) stats.releases[rel.id] = {...eaten.years[rel.id], selected: eaten.picked.filter(f => f.release === rel.id).length};
  log(`menustat: ${eaten.rows} rows, ${eaten.items} items, ${eaten.usable} with the four main values, ${eaten.picked.length} picked from ${eaten.chains.length} chains`);

  selected.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1));
  for (const src of sources) stats.releases[src.rel.id].selected = selected.filter(f => f.release === src.rel.id).length;
  for (const f of selected) {
    const m = metaById.get(f.id);
    for (const [nid, fid] of Object.entries(m.fallback)) { const k = `${nid} from ${fid}`; stats.fallbacks[k] = (stats.fallbacks[k] || 0) + 1; }
    for (const [k, v] of Object.entries(m.dropped)) stats.portionsDropped[k] = (stats.portionsDropped[k] || 0) + v;
  }
  return {sources, selected, metaById, stats, brandedStrata: branded.strata, known: {...branded.known, taken_by_id: branded.added}, eaten};
}

// ---------------------------------------------------------------------------------------------------------
// Output. A stored food holds its nutrients as one comma-separated text in the order of `nutrient_ids` (an empty field =
// not reported, trailing commas dropped) and its portions as [label, grams]: about a third of the size, and quick to load.
// `s` is the source's own description, left out when the display name is the same. src/data.cjs turns both lists back into
// objects when the App starts.
const NUTRIENT_IDS = NUTRIENTS.map(n => n.id);
function pack(f) {
  const n = NUTRIENT_IDS.map(id => (f.nutrients[id] === undefined ? '' : String(f.nutrients[id]))).join(',').replace(/,+$/, '');
  return {id: f.id, r: RELEASES.findIndex(r => r.id === f.release), name: f.name, ...(f.source === f.name ? {} : {s: f.source}), c: f.category, ...(f.per ? {per: f.per} : {}), n, p: f.portions.map(p => [p.label, p.grams])};
}

function outputs(result) {
  const {selected, metaById, stats, brandedStrata, known, eaten} = result;
  const usedCats = new Set(selected.map(f => f.category));
  const categories = CATEGORIES.filter(c => usedCats.has(c.id)).map(({id, name, icon}) => ({id, name, icon}))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  const catalog = {
    schema: 'morselog.catalog.v2',
    releases: RELEASES.map(({id, dataset, published, url, retrieved, sha256}) => ({id, dataset, published, url, retrieved, sha256})),
    categories,
    nutrient_ids: NUTRIENT_IDS.join(' '),
    foods: selected.map(pack)
  };
  const nutrients = {schema: 'morselog.nutrients.v2', nutrients: NUTRIENTS};
  const catalogText = layout(catalog, ['categories', 'foods']);
  const nutrientsText = layout(nutrients, ['nutrients']);

  const byCategory = {};
  for (const c of categories) byCategory[c.id] = {};
  for (const f of selected) byCategory[f.category][f.release] = (byCategory[f.category][f.release] || 0) + 1;
  const mustRows = MUST_INCLUDE.map(m => {
    const f = selected.find(x => x.fdc_id === m.fdc);
    return {role: m.role, key: m.key, id: f.id, release: f.release, name: f.name, portions: f.portions.map(p => p.label), note: m.note};
  });
  const reported = Object.fromEntries(NUTRIENT_IDS.map(id => [id, Object.fromEntries(RELEASES.map(r => [r.id, 0]))]));
  for (const f of selected) for (const id of Object.keys(f.nutrients)) reported[id][f.release]++;
  const manifest = {
    schema: 'morselog.catalog-manifest.v2',
    note: 'Written by tools/build-catalog.cjs; describes data/catalog.json. Not loaded at run time.',
    branded_total: BRANDED_TOTAL, branded_since: BRANDED_SINCE,
    catalog: {foods: selected.length, bytes: Buffer.byteLength(catalogText), sha256: crypto.createHash('sha256').update(catalogText).digest('hex')},
    releases: RELEASES.map(r => ({id: r.id, dataset: r.dataset, published: r.published, url: r.url, sha256: r.sha256, retrieved: r.retrieved, ...stats.releases[r.id]})),
    exclusions: stats.exclusions,
    categories: categories.map(c => ({id: c.id, name: c.name, fdc_groups: CATEGORIES.find(x => x.id === c.id).groups, ...byCategory[c.id],
      total: Object.values(byCategory[c.id]).reduce((a, b) => a + b, 0)})),
    names: stats.names,
    nutrient_foods: reported,
    nutrient_fallbacks: stats.fallbacks,
    folate_withheld: selected.filter(f => metaById.get(f.id).folateWithheld).length,
    portions: {foods_with_portions: selected.filter(f => f.portions.length).length, total: selected.reduce((a, f) => a + f.portions.length, 0), dropped: stats.portionsDropped,
      from_a_dropped_duplicate: stats.portionsShared || []},
    per_100_ml: selected.filter(f => f.per === 'ml').length,
    per_serving: selected.filter(f => f.per === 'serving').length,
    restaurants: {limit: restaurants.LIMIT, rows: eaten.rows, items: eaten.items, usable: eaten.usable, selected: eaten.picked.length, left_out: eaten.left, chains: eaten.chains},
    branded_strata: brandedStrata,
    known_products: known,
    must_include: mustRows
  };
  const manifestText = layout(manifest, ['branded_strata', 'must_include', 'categories']).replace(/\{\s+"chain": [^}]+\}/g, m => m.replace(/\s*\n\s*/g, ' '));

  // One parsed record per selected food, for skills/env/skills/env-real-data/scripts/collect_stats.py.
  const parsed = selected.map(f => {
    const rel = RELEASES.find(r => r.id === f.release), m = metaById.get(f.id);
    if (!isFdc(rel)) return JSON.stringify({kind: PARSED_KIND, source_id: rel.id, collected_at: rel.retrieved, page: '../' + restaurants.DIR + '/' + m.row.split(':')[0], date: null,
      fields: {id: f.id, menu_item_id: Number(f.id.slice(4)), source_name: f.source, name: f.name, category: f.category, table_category: m.group, nutrients: Object.keys(f.nutrients).length, portions: f.portions.length},
      source: {file: restaurants.DIR + '/' + m.row.split(':')[0], sha256: restaurants.FILES.find(x => x.file === m.row.split(':')[0]).sha256, row: Number(m.row.split(':')[1]), row_note: 'data-record number (header = 0)'}});
    const dir = path.dirname(rel.archive) + '/' + rel.root;
    return JSON.stringify({kind: PARSED_KIND, source_id: rel.id, collected_at: rel.retrieved, page: dir + 'food.csv', date: null,
      fields: {id: f.id, fdc_id: f.fdc_id, source_name: f.source, name: f.name, category: f.category, fdc_food_group: m.group, fdc_publication_date: m.published,
        nutrients: Object.keys(f.nutrients).length, portions: f.portions.length},
      source: {archive: rel.archive, archive_sha256: rel.sha256, member_root: rel.root,
        rows: {'food.csv': m.row ?? 'fdc_id ' + f.fdc_id, 'food_nutrient.csv': m.nutrientRows, 'food_portion.csv': m.portionRows},
        row_note: 'food.csv value is the data-record number (header = 0), or the fdc_id for a branded food; the others are the files\' id column'}});
  }).join('\n') + '\n';
  return {catalog, nutrients, catalogText, nutrientsText, manifest, manifestText, parsed};
}

function provenanceBlock(manifest) {
  const L = [], n = x => (x || 0).toLocaleString('en-US'), rels = manifest.releases.filter(isFdc), all = manifest.releases, eaten = manifest.restaurants;
  const share = (a, b) => (b ? (a / b * 100).toFixed(a / b < 0.01 ? 2 : 1) + '%' : '-');
  L.push('| Source | Collected on this machine | Pass the rules | Shipped in the catalog | Shipped of collected |', '| :--- | ---: | ---: | ---: | ---: |');
  for (const r of rels) L.push(`| USDA FoodData Central, ${r.dataset} (\`${r.id}\`) | ${n(r.listed_in_archive)}${r.barcodes ? ' (' + n(r.barcodes) + ' barcodes)' : ''} | ${n(r.eligible)} | ${n(r.selected)} | ${share(r.selected, r.listed_in_archive)} |`);
  for (const r of all.filter(r => !isFdc(r))) L.push(`| ${r.dataset} (\`${r.id}\`) | ${n(r.rows)} | ${n(r.eligible)} | ${n(r.selected)} | ${share(r.selected, r.rows)} |`);
  const collected = all.reduce((a, r) => a + (r.listed_in_archive || r.rows), 0);
  L.push(`| **Total** | **${n(collected)}** | | **${n(manifest.catalog.foods)}** | ${share(manifest.catalog.foods, collected)} |`, '');
  L.push(`Restaurant items: ${n(eaten.rows)} rows are ${n(eaten.items)} items in two years, ${n(eaten.usable)} of them with energy, fat, carbohydrate and protein. ${n(eaten.selected)} items of ${eaten.chains.length} chains are shipped: ` +
    `${n(eaten.chains.reduce((a, c) => a + c.weighed, 0))} with a published weight or volume, ${n(eaten.chains.reduce((a, c) => a + c.by_serving, 0))} by the serving only. Left out, by rule:`, '', '| Rule | Items |', '| :--- | ---: |');
  for (const [k, v] of Object.entries(eaten.left_out)) L.push(`| ${k} | ${n(v)} |`);
  L.push('', '| Chain | In the table | Pass the rules | Shipped | Dishes | Drinks | Sauces, sides, fillings | With a weight |', '| :--- |' + ' ---: |'.repeat(7));
  for (const c of eaten.chains) L.push(`| ${c.chain} | ${n(c.items)} | ${n(c.eligible)} | ${n(c.selected)} | ${n(c.dishes)} | ${n(c.drinks)} | ${n(c.parts)} | ${n(c.weighed)} |`);
  L.push('');
  L.push('USDA foods removed, by rule (a food is counted under the first rule it fails):', '', '| Rule | ' + rels.map(r => r.dataset).join(' | ') + ' |', '| :--- |' + ' ---: |'.repeat(rels.length));
  for (const k of [...new Set(Object.values(manifest.exclusions).flatMap(Object.keys))].sort()) L.push(`| ${k} | ` + rels.map(r => n(manifest.exclusions[r.id][k])).join(' | ') + ' |');
  L.push('', 'Catalog by category:', '', '| Category | ' + all.map(r => r.dataset).join(' | ') + ' | Total |', '| :--- |' + ' ---: |'.repeat(all.length + 1));
  for (const c of manifest.categories) L.push(`| ${c.name} (\`${c.id}\`) | ` + all.map(r => n(c[r.id])).join(' | ') + ` | ${n(c.total)} |`);
  L.push('', `Widely sold products (\`${manifest.known_products.list}\`): ${n(manifest.known_products.found)} of ${n(manifest.known_products.products)} have a usable label record and are in the catalog. Not found: ${manifest.known_products.not_found.join('; ')}.`);
  L.push('', 'Foods that report each nutrient:', '', '| Nutrient | ' + all.map(r => r.dataset).join(' | ') + ' |', '| :--- |' + ' ---: |'.repeat(all.length));
  for (const x of NUTRIENTS) L.push(`| ${x.name}${x.sum ? ' (summed)' : x.fdc.length ? '' : ' (no FDC value)'} | ` + all.map(r => n(manifest.nutrient_foods[x.id][r.id])).join(' | ') + ' |');
  L.push('', `Nutrient fallbacks used (registry id from a later FDC id): ${Object.entries(manifest.nutrient_fallbacks).map(([k, v]) => `${k}: ${n(v)}`).join('; ') || 'none'}.`,
    `Folate left absent (added folic acid or label data without a DFE value, so total folate would understate it): ${n(manifest.folate_withheld)} foods.`,
    `Portions: ${n(manifest.portions.total)} on ${n(manifest.portions.foods_with_portions)} foods; dropped ${Object.entries(manifest.portions.dropped).map(([k, v]) => `${n(v)} (${k})`).join(', ')}.`,
    `Values given per 100 ml: ${n(manifest.per_100_ml)} label products and restaurant drinks; their servings are exact, and a weight typed in grams or ounces counts 1 ml as 1 g.`,
    `Values given per serving, without a weight: ${n(manifest.per_serving)} restaurant items; they are logged in servings only.`,
    `\`catalog.json\`: ${n(manifest.catalog.bytes)} bytes, SHA-256 \`${manifest.catalog.sha256}\`.`);
  return L.join('\n');
}

// ---------------------------------------------------------------------------------------------------------
// The whole collection, for the real-data evidence (tools/real-data.cjs --raw): one short line per food listed in the
// downloads, in the catalog or not, with the category the rules above give it. The page of a food is its release archive.
const NO_CATEGORY = 'none (left out: baby food, formula, supplement, non-food or no food group)';
async function writeCollection(raw, fd, log) {
  const counts = {};
  const rows = restaurants.readRows(path.join(raw, '..'));
  for (const rel of RELEASES) {
    let lines = [], n = 0;
    const flush = () => { if (lines.length) fs.writeSync(fd, lines.join('\n') + '\n'); lines = []; };
    const add = (id, category) => {
      n++;
      lines.push(JSON.stringify({kind: PARSED_KIND, source_id: rel.id, collected_at: rel.retrieved, page: 'fdc/' + rel.archive, date: null,
        fields: {fdc_id: Number(id), category: category || NO_CATEGORY, release: rel.id}}));
      if (lines.length === 50000) flush();
    };
    if (!isFdc(rel)) for (const r of rows.filter(r => r.year === rel.year)) {
      n++;
      lines.push(JSON.stringify({kind: PARSED_KIND, source_id: rel.id, collected_at: rel.retrieved, page: restaurants.DIR + '/' + r.at.split(':')[0], date: null,
        fields: {menu_item_id: Number(r.menu_item_id), chain: r.restaurant, category: restaurants.CATEGORY[r.food_category] || 'meals-sides', release: rel.id}}));
      if (lines.length === 50000) flush();
    } else if (rel.id.startsWith('fdc-branded')) {
      let H = null;
      await streamCsv(openRelease(raw, rel).entry(rel.root + 'branded_food.csv'), (f, header) => {
        H = H || Object.fromEntries(header.map((h, i) => [h, i]));
        add(f[H.fdc_id], GROUP_BY_ID.get(Number(f[H.fdc_id])) || (f[H.branded_food_category] && brandedCategory(f[H.branded_food_category])));
      });
    } else for (const f of loadRelease(raw, rel, () => {}).foods.values()) add(f.fdc_id, screen(f) === 'baby food, formula or human milk' ? null : GROUP_BY_ID.get(Number(f.fdc_id)) || f.category);
    flush();
    counts[rel.id] = n;
    log(`${rel.id}: ${n} foods collected`);
  }
  return counts;
}

// ---------------------------------------------------------------------------------------------------------
// Checks on the committed (or freshly built) files.

function check(catalogText, nutrientsText, log) {
  const errors = [], err = m => { if (errors.length < 50) errors.push(m); };
  const cat = JSON.parse(catalogText), reg = JSON.parse(nutrientsText);
  if (reg.schema !== 'morselog.nutrients.v2') err('nutrients.json: wrong schema');
  if (JSON.stringify(reg.nutrients) !== JSON.stringify(NUTRIENTS)) err('nutrients.json differs from the build registry');
  if (new Set(NUTRIENT_IDS).size !== NUTRIENT_IDS.length) err('duplicate nutrient id');
  if (cat.schema !== 'morselog.catalog.v2') err('catalog.json: wrong schema');
  if (cat.nutrient_ids !== NUTRIENT_IDS.join(' ')) err('catalog.json: nutrient order differs from the registry');
  const cats = new Set(cat.categories.map(c => c.id)), ids = new Set(), names = new Set();
  let portionsCount = 0;
  for (const f of cat.foods) {
    if (ids.has(f.id)) err('duplicate id ' + f.id);
    ids.add(f.id);
    const eaten = f.r >= FDC.length;
    if (!(eaten ? /^rst-\d+$/ : /^fdc-\d+$/).test(f.id)) err(f.id + ': id must be fdc-<fdc_id>, or rst-<menu_item_id> for a restaurant item');
    if (f.per !== undefined && f.per !== 'ml' && !(eaten && f.per === 'serving')) err(f.id + ': unknown basis ' + f.per);
    if (f.per === 'serving' && JSON.stringify(f.p) !== '[["serving",null]]') err(f.id + ': a food without a weight has the one portion "serving"');
    const k = nameKey(f.name);
    if (names.has(k)) err('duplicate name ' + f.name);
    names.add(k);
    if (f.name.length > 160) err(f.id + ': display name over 160 characters');
    if (f.s !== undefined && (!f.s || f.s.length > 300 || f.s === f.name)) err(f.id + ': empty, long or repeated source name');
    if (/\bNFS\b|\bNS as to\b|\(FDC \d/.test(f.name) && f.r < 3) err(f.id + ': the display name holds a USDA code: ' + f.name);
    if (!cat.releases[f.r]) err(f.id + ': unknown release ' + f.r);
    if (!cats.has(f.c)) err(f.id + ': unknown category ' + f.c);
    const values = f.n.split(',').map(x => (x === '' ? null : Number(x)));
    if (values.length > NUTRIENT_IDS.length) err(f.id + ': more values than nutrients');
    for (const m of MACROS) if (typeof values[NUTRIENT_IDS.indexOf(m)] !== 'number') err(f.id + ': missing ' + m);
    values.forEach((v, i) => {
      if (v === null) return;
      if (!Number.isFinite(v) || v < 0) err(f.id + ': bad value for ' + NUTRIENT_IDS[i]);
      else if (sig4(v) !== v) err(f.id + ': ' + NUTRIENT_IDS[i] + ' not rounded to 4 significant digits');
    });
    const labels = new Set();
    for (const [label, grams] of f.p) {
      portionsCount++;
      if (f.per !== 'serving' && !(typeof grams === 'number' && grams > 0)) err(f.id + ': portion without grams > 0: ' + label);
      if (!label || label.length > 120 || labels.has(label.toLowerCase())) err(f.id + ': empty, long or duplicate portion label ' + label);
      if (MASS_LABEL.test(label)) err(f.id + ': portion label is a mass unit: ' + label);
      labels.add((label || '').toLowerCase());
    }
  }
  const bytes = Buffer.byteLength(catalogText);
  if (bytes >= SIZE_LIMIT) err(`catalog.json is ${bytes} bytes, over the ${SIZE_LIMIT / 1048576} MiB limit`);
  log(`catalog.json: ${cat.foods.length} foods, ${portionsCount} portions, ${cat.categories.length} categories, ${NUTRIENT_IDS.length} nutrients, ${bytes.toLocaleString('en-US')} bytes (${(bytes / 1048576).toFixed(2)} MiB)`);
  cat.releases.forEach((r, i) => log(`  ${r.id}: ${cat.foods.filter(f => f.r === i).length} foods`));
  for (const m of MUST_INCLUDE) if (!ids.has('fdc-' + m.fdc)) err('must-include ' + m.key + ' (fdc ' + m.fdc + ') is missing');
  log(`  must-include foods present: ${MUST_INCLUDE.filter(m => ids.has('fdc-' + m.fdc)).length} of ${MUST_INCLUDE.length}; foods matching "apple": ${cat.foods.filter(f => /\bapples?\b/i.test(f.name)).length}`);
  return errors;
}

// ---------------------------------------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const raw = opt('--raw') ? path.resolve(opt('--raw')) : null;
  const checkOnly = args.includes('--check');
  const log = m => process.stdout.write(m + '\n');
  if (!raw && !checkOnly) { process.stderr.write('usage: build-catalog.cjs --raw <raw/fdc> | --check [--raw <raw/fdc>]\n'); process.exit(2); }

  let failures = [];
  if (raw) {
    const result = await build(raw, log);
    const out = outputs(result);
    if (checkOnly) {
      const same = fs.existsSync(OUT.catalog) && fs.readFileSync(OUT.catalog, 'utf8') === out.catalogText &&
        fs.readFileSync(OUT.nutrients, 'utf8') === out.nutrientsText && fs.readFileSync(OUT.manifest, 'utf8') === out.manifestText;
      log(same ? 'rebuild from raw: identical to the committed files' : 'rebuild from raw: DIFFERS from the committed files');
      if (!same) failures.push('committed catalog files differ from a rebuild');
    } else {
      fs.mkdirSync(DATA_DIR, {recursive: true});
      fs.writeFileSync(OUT.catalog, out.catalogText);
      fs.writeFileSync(OUT.nutrients, out.nutrientsText);
      fs.writeFileSync(OUT.manifest, out.manifestText);
      fs.writeFileSync(path.join(raw, 'parsed.jsonl'), out.parsed);
      if (fs.existsSync(OUT.provenance)) {
        const text = fs.readFileSync(OUT.provenance, 'utf8');
        const start = '<!-- catalog-stats:start (written by tools/build-catalog.cjs) -->', end = '<!-- catalog-stats:end -->';
        const a = text.indexOf(start), b = text.indexOf(end);
        if (a >= 0 && b > a) fs.writeFileSync(OUT.provenance, text.slice(0, a + start.length) + '\n' + provenanceBlock(out.manifest) + '\n' + text.slice(b));
      }
      log(`wrote ${path.relative(process.cwd(), OUT.catalog)}, nutrients.json, catalog-manifest.json and ${path.join(raw, 'parsed.jsonl')}`);
    }
    failures = failures.concat(check(out.catalogText, out.nutrientsText, log));
  } else {
    failures = check(fs.readFileSync(OUT.catalog, 'utf8'), fs.readFileSync(OUT.nutrients, 'utf8'), log);
  }
  if (failures.length) { process.stderr.write('CHECK FAILED:\n  ' + failures.join('\n  ') + '\n'); process.exit(1); }
  log('check: passed');
}

if (require.main === module) main().catch(e => { process.stderr.write(e.stack + '\n'); process.exit(1); });
module.exports = {NUTRIENTS, CATEGORIES, MUST_INCLUDE, RELEASES, portionLabel, writeCollection};
