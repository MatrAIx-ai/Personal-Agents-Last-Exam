// Display metadata owned by the GUI: labels, icon keys and the order things are shown in.
// Business values (nutrients, targets, entries) always come from the App's tools.

// Food categories of data/catalog.json, with their icon (gui/public/icons/<icon>.svg).
export const CATEGORIES = [
  ['native-foods', 'American Indian and Alaska Native Foods'], ['baked-goods', 'Baked Goods'], ['beef', 'Beef'],
  ['beverages', 'Beverages'], ['cereals', 'Breakfast Cereals'], ['dairy-eggs', 'Dairy and Eggs'], ['fats-oils', 'Fats and Oils'],
  ['fish-seafood', 'Fish and Seafood'], ['fruits', 'Fruits'], ['grains-pasta', 'Grains and Pasta'],
  ['lamb-veal-game', 'Lamb, Veal and Game'], ['legumes', 'Legumes'], ['meals-sides', 'Meals and Side Dishes'],
  ['nuts-seeds', 'Nuts and Seeds'], ['pork', 'Pork'], ['poultry', 'Poultry'], ['sausages-deli', 'Sausages and Deli Meats'],
  ['snacks', 'Snacks'], ['soups-sauces', 'Soups and Sauces'], ['spices-herbs', 'Spices and Herbs'], ['sweets', 'Sweets'],
  ['vegetables', 'Vegetables']
].map(([id, name]) => ({id, name}));
const CATEGORY = new Map(CATEGORIES.map(c => [c.id, c]));
export const categoryName = id => CATEGORY.get(id)?.name || 'Other';
// The picture for a food: its category icon; recipes and uncategorised custom foods have their own.
export function foodIcon(food) {
  if (food.kind === 'recipe') return 'recipe';
  if (food.category && CATEGORY.has(food.category)) return food.category;
  return 'custom';
}

export const MEALS = [
  {id: 'uncategorized', name: 'Uncategorized', icon: 'meal-uncategorized'},
  {id: 'breakfast', name: 'Breakfast', icon: 'meal-breakfast'},
  {id: 'lunch', name: 'Lunch', icon: 'meal-lunch'},
  {id: 'dinner', name: 'Dinner', icon: 'meal-dinner'},
  {id: 'snacks', name: 'Snacks', icon: 'meal-snacks'}
];
export const mealName = id => MEALS.find(m => m.id === id)?.name || id;

// The nutrient registry for the page: id, name, unit, group, whether the diary shows it by default, and its indent in
// the nutrient tables. tests/workflows/model.cjs checks it against data/nutrients.json.
export const NUTRIENTS = [
  ['energy', 'Energy', 'kcal', 'general', true, 0],
  ['alcohol', 'Alcohol', 'g', 'general', true, 0],
  ['ash', 'Ash', 'g', 'general', false, 0],
  ['beta_hydroxybutyrate', 'Beta-Hydroxybutyrate', 'g', 'general', false, 0],
  ['caffeine', 'Caffeine', 'mg', 'general', true, 0],
  ['oxalate', 'Oxalate', 'mg', 'general', true, 0],
  ['phytate', 'Phytate', 'mg', 'general', true, 0],
  ['water', 'Water', 'g', 'general', true, 0],
  ['carbs', 'Carbs', 'g', 'carbohydrates', true, 0],
  ['fiber', 'Fiber', 'g', 'carbohydrates', true, 1],
  ['insoluble_fiber', 'Insoluble Fiber', 'g', 'carbohydrates', true, 2],
  ['soluble_fiber', 'Soluble Fiber', 'g', 'carbohydrates', true, 2],
  ['starch', 'Starch', 'g', 'carbohydrates', true, 1],
  ['sugars', 'Sugars', 'g', 'carbohydrates', true, 1],
  ['allulose', 'Allulose', 'g', 'carbohydrates', false, 2],
  ['fructose', 'Fructose', 'g', 'carbohydrates', false, 2],
  ['galactose', 'Galactose', 'g', 'carbohydrates', false, 2],
  ['glucose', 'Glucose', 'g', 'carbohydrates', false, 2],
  ['lactose', 'Lactose', 'g', 'carbohydrates', false, 2],
  ['maltose', 'Maltose', 'g', 'carbohydrates', false, 2],
  ['sucrose', 'Sucrose', 'g', 'carbohydrates', false, 2],
  ['added_sugars', 'Added Sugars', 'g', 'carbohydrates', true, 2],
  ['sugar_alcohol', 'Sugar Alcohol', 'g', 'carbohydrates', false, 1],
  ['fat', 'Fat', 'g', 'lipids', true, 0],
  ['monounsaturated', 'Monounsaturated', 'g', 'lipids', true, 1],
  ['polyunsaturated', 'Polyunsaturated', 'g', 'lipids', true, 1],
  ['omega_3', 'Omega-3', 'g', 'lipids', true, 2],
  ['ala', 'ALA', 'g', 'lipids', true, 3],
  ['dha', 'DHA', 'g', 'lipids', true, 3],
  ['epa', 'EPA', 'g', 'lipids', true, 3],
  ['omega_6', 'Omega-6', 'g', 'lipids', true, 2],
  ['aa', 'AA', 'g', 'lipids', true, 3],
  ['la', 'LA', 'g', 'lipids', true, 3],
  ['saturated', 'Saturated', 'g', 'lipids', true, 1],
  ['trans', 'Trans-Fats', 'g', 'lipids', true, 1],
  ['cholesterol', 'Cholesterol', 'mg', 'lipids', true, 0],
  ['phytosterol', 'Phytosterol', 'mg', 'lipids', false, 0],
  ['protein', 'Protein', 'g', 'protein', true, 0],
  ['alanine', 'Alanine', 'g', 'protein', false, 1],
  ['arginine', 'Arginine', 'g', 'protein', false, 1],
  ['aspartic_acid', 'Aspartic acid', 'g', 'protein', false, 1],
  ['cystine', 'Cystine', 'g', 'protein', true, 1],
  ['glutamic_acid', 'Glutamic acid', 'g', 'protein', false, 1],
  ['glycine', 'Glycine', 'g', 'protein', false, 1],
  ['histidine', 'Histidine', 'g', 'protein', true, 1],
  ['hydroxyproline', 'Hydroxyproline', 'g', 'protein', false, 1],
  ['isoleucine', 'Isoleucine', 'g', 'protein', true, 1],
  ['leucine', 'Leucine', 'g', 'protein', true, 1],
  ['lysine', 'Lysine', 'g', 'protein', true, 1],
  ['methionine', 'Methionine', 'g', 'protein', true, 1],
  ['phenylalanine', 'Phenylalanine', 'g', 'protein', true, 1],
  ['proline', 'Proline', 'g', 'protein', false, 1],
  ['serine', 'Serine', 'g', 'protein', false, 1],
  ['threonine', 'Threonine', 'g', 'protein', true, 1],
  ['tryptophan', 'Tryptophan', 'g', 'protein', true, 1],
  ['tyrosine', 'Tyrosine', 'g', 'protein', true, 1],
  ['valine', 'Valine', 'g', 'protein', true, 1],
  ['thiamin', 'B1 (Thiamin)', 'mg', 'vitamins', true, 0],
  ['riboflavin', 'B2 (Riboflavin)', 'mg', 'vitamins', true, 0],
  ['niacin', 'B3 (Niacin)', 'mg', 'vitamins', true, 0],
  ['pantothenic_acid', 'B5 (Pantothenic Acid)', 'mg', 'vitamins', true, 0],
  ['vitamin_b6', 'B6 (Pyridoxine)', 'mg', 'vitamins', true, 0],
  ['vitamin_b12', 'B12 (Cobalamin)', 'µg', 'vitamins', true, 0],
  ['biotin', 'Biotin', 'µg', 'vitamins', false, 0],
  ['choline', 'Choline', 'mg', 'vitamins', false, 0],
  ['folate', 'Folate', 'µg', 'vitamins', true, 0],
  ['vitamin_a', 'Vitamin A', 'µg', 'vitamins', true, 0],
  ['alpha_carotene', 'Alpha-carotene', 'µg', 'vitamins', false, 1],
  ['beta_carotene', 'Beta-carotene', 'µg', 'vitamins', false, 1],
  ['beta_cryptoxanthin', 'Beta-cryptoxanthin', 'µg', 'vitamins', false, 1],
  ['lutein_zeaxanthin', 'Lutein+Zeaxanthin', 'µg', 'vitamins', false, 1],
  ['lycopene', 'Lycopene', 'µg', 'vitamins', false, 1],
  ['retinol', 'Retinol', 'µg', 'vitamins', false, 1],
  ['vitamin_c', 'Vitamin C', 'mg', 'vitamins', true, 0],
  ['vitamin_d', 'Vitamin D', 'µg', 'vitamins', true, 0],
  ['vitamin_e', 'Vitamin E', 'mg', 'vitamins', true, 0],
  ['beta_tocopherol', 'Beta Tocopherol', 'mg', 'vitamins', false, 1],
  ['delta_tocopherol', 'Delta Tocopherol', 'mg', 'vitamins', false, 1],
  ['gamma_tocopherol', 'Gamma Tocopherol', 'mg', 'vitamins', false, 1],
  ['vitamin_k', 'Vitamin K', 'µg', 'vitamins', true, 0],
  ['calcium', 'Calcium', 'mg', 'minerals', true, 0],
  ['chromium', 'Chromium', 'µg', 'minerals', false, 0],
  ['copper', 'Copper', 'mg', 'minerals', true, 0],
  ['fluoride', 'Fluoride', 'µg', 'minerals', false, 0],
  ['iodine', 'Iodine', 'µg', 'minerals', false, 0],
  ['iron', 'Iron', 'mg', 'minerals', true, 0],
  ['magnesium', 'Magnesium', 'mg', 'minerals', true, 0],
  ['manganese', 'Manganese', 'mg', 'minerals', true, 0],
  ['molybdenum', 'Molybdenum', 'µg', 'minerals', false, 0],
  ['phosphorus', 'Phosphorus', 'mg', 'minerals', true, 0],
  ['potassium', 'Potassium', 'mg', 'minerals', true, 0],
  ['selenium', 'Selenium', 'µg', 'minerals', true, 0],
  ['sodium', 'Sodium', 'mg', 'minerals', true, 0],
  ['zinc', 'Zinc', 'mg', 'minerals', true, 0]
].map(([id, name, unit, group, visible, indent]) => ({id, name, unit, group, visible, indent}));
export const NUTRIENT = new Map(NUTRIENTS.map(n => [n.id, n]));
export const nutrientName = id => id === 'net_carbs' ? 'Net Carbs' : NUTRIENT.get(id)?.name || id;
export const nutrientUnit = id => id === 'net_carbs' ? 'g' : NUTRIENT.get(id)?.unit || '';

// The six nutrient tables of the diary, the food pages and Targets. Net carbs is worked out on the page (`derived`).
export const NUTRIENT_GROUPS = [['general', 'General'], ['carbohydrates', 'Carbohydrates'], ['lipids', 'Lipids'], ['protein', 'Protein'],
  ['vitamins', 'Vitamins'], ['minerals', 'Minerals']].map(([id, name]) => ({id, name, rows: NUTRIENTS.filter(n => n.group === id)
  .flatMap(n => n.id === 'carbs' ? [n, {id: 'net_carbs', derived: true, visible: true, indent: 1}] : [n])}));
export const HIGHLIGHTED = [['fiber', 'Fiber'], ['iron', 'Iron'], ['calcium', 'Calcium'], ['vitamin_a', 'Vit. A'], ['vitamin_c', 'Vit. C'],
  ['vitamin_b12', 'Vit. B12'], ['folate', 'Folate'], ['potassium', 'Potassium']];

// The four a custom food must report, then the rest in registry order.
export const REQUIRED_NUTRIENTS = ['energy', 'protein', 'carbs', 'fat'];

export const SET_BY = {self: 'You', professional: 'Professional', default: 'Default'};
export const DAY_STATUS = {open: 'Open', completed: 'Completed', reopened: 'Reopened'};
export const BIO_KINDS = [
  {id: 'weight', name: 'Weight', icon: 'bio-weight', units: ['kg', 'lb']},
  {id: 'blood_pressure', name: 'Blood Pressure', icon: 'bio-blood-pressure', units: ['mmHg']},
  {id: 'glucose', name: 'Blood Glucose', icon: 'bio-glucose', units: ['mg/dL', 'mmol/L']}
];
export const GLUCOSE_CONTEXT = [['fasting', 'Fasting'], ['before_meal', 'Before a meal'], ['after_meal', 'After a meal']];
// Why a control is disabled. LATER: a later milestone of the approved plan has it (M2 recipe editing, exercise and
// trends; M3 sharing). NOT_OFFERED: the plan leaves it out (fasting timers are excluded by its scope boundary; recipe
// import, weight goals, profile editing and custom measures are in no milestone).
export const LATER = 'Coming in a later version';
export const NOT_OFFERED = 'Not offered in Morselog';
// The visible note for a disabled control, worded from its title: reason('Exercise', LATER) is
// "Exercise: coming in a later version."
export const reason = (what, why) => what + ': ' + why.charAt(0).toLowerCase() + why.slice(1) + '.';

// What each App error code means to the person using the page. The code stays in data-code for tests.
export const ERRORS = {
  invalid_amount: 'Enter an amount greater than 0 and no more than 10,000.',
  no_conversion: 'This food has no such unit. Choose g, oz, lb, kg or one of the food’s own portions.',
  day_completed: 'This day is marked complete. Reopen the day to change it.',
  invalid_state: 'That change does not fit the record’s current state. Reload to see where it stands.',
  archived_food: 'This custom food is archived, so it cannot be logged, copied or changed.',
  duplicate_name: 'You already have an active custom food with this name. Choose another name.',
  invalid_range: 'Check the numbers: a minimum cannot be above the maximum, and limits cannot be negative.',
  invalid_nutrient: 'That nutrient cannot have a target.',
  override_reason_required: 'This loosens a limit set by a professional. Give a reason to record it as an override.',
  implausible_value: 'That reading is outside the plausible range for this unit. Check the value and unit.',
  not_found: 'That record no longer exists. Reload to see the current diary.',
  invalid_arguments: 'Some of the details are missing or not in the expected form.',
  invalid_date_range: 'The end date is before the start date.',
  range_too_large: 'Choose a range of at most 92 days.',
  stale_version: 'This diary changed after you opened this form (another tab or the assistant saved a change).',
  idempotency_conflict: 'This form was already sent with different details. Reload before sending it again.',
  permission_denied: 'This action is not allowed in the current session.',
  access_denied: 'The session has ended. Open the access link printed by the Host again.',
  internal_error: 'Morselog could not complete this request.'
};
export const errorText = e => ERRORS[e.code] || e.message || 'Something went wrong.';
