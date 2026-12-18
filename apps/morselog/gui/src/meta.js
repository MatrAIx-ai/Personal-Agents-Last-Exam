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
  {id: 'breakfast', name: 'Breakfast', icon: 'meal-breakfast'},
  {id: 'lunch', name: 'Lunch', icon: 'meal-lunch'},
  {id: 'dinner', name: 'Dinner', icon: 'meal-dinner'},
  {id: 'snacks', name: 'Snacks', icon: 'meal-snacks'}
];
export const mealName = id => MEALS.find(m => m.id === id)?.name || id;

// Nutrient table layout of the diary and targets pages. `derived` rows are display-only (net carbs).
export const NUTRIENT_GROUPS = [
  {id: 'general', name: 'General', rows: [{id: 'energy'}, {id: 'alcohol'}, {id: 'caffeine'}, {id: 'water'}]},
  {id: 'carbohydrates', name: 'Carbohydrates', rows: [{id: 'carbs'}, {id: 'net_carbs', derived: true, indent: 1}, {id: 'fiber', indent: 1}, {id: 'sugars', indent: 1}]},
  {id: 'lipids', name: 'Lipids', rows: [{id: 'fat'}, {id: 'saturated', indent: 1}, {id: 'monounsaturated', indent: 1}, {id: 'polyunsaturated', indent: 1}, {id: 'trans', indent: 1}, {id: 'cholesterol'}]},
  {id: 'protein', name: 'Protein', rows: [{id: 'protein'}]},
  {id: 'vitamins', name: 'Vitamins', rows: ['vitamin_a', 'vitamin_c', 'vitamin_d', 'vitamin_e', 'vitamin_k', 'thiamin', 'riboflavin', 'niacin', 'vitamin_b6', 'folate', 'vitamin_b12'].map(id => ({id}))},
  {id: 'minerals', name: 'Minerals', rows: ['calcium', 'copper', 'iron', 'magnesium', 'phosphorus', 'potassium', 'selenium', 'sodium', 'zinc'].map(id => ({id}))}
];
export const HIGHLIGHTED = [['fiber', 'Fiber'], ['iron', 'Iron'], ['calcium', 'Calcium'], ['vitamin_a', 'Vit. A'], ['vitamin_c', 'Vit. C'],
  ['vitamin_b12', 'Vit. B12'], ['folate', 'Folate'], ['potassium', 'Potassium']];

// The 34 registry nutrients (id, name, unit) for forms that list every nutrient (filters, custom foods, targets).
export const NUTRIENTS = [
  ['energy', 'Energy', 'kcal'], ['alcohol', 'Alcohol', 'g'], ['caffeine', 'Caffeine', 'mg'], ['water', 'Water', 'g'],
  ['carbs', 'Carbs', 'g'], ['fiber', 'Fiber', 'g'], ['sugars', 'Sugars', 'g'], ['fat', 'Fat', 'g'], ['saturated', 'Saturated', 'g'],
  ['monounsaturated', 'Monounsaturated', 'g'], ['polyunsaturated', 'Polyunsaturated', 'g'], ['trans', 'Trans fats', 'g'],
  ['cholesterol', 'Cholesterol', 'mg'], ['protein', 'Protein', 'g'], ['vitamin_a', 'Vitamin A', 'µg'], ['vitamin_c', 'Vitamin C', 'mg'],
  ['vitamin_d', 'Vitamin D', 'µg'], ['vitamin_e', 'Vitamin E', 'mg'], ['vitamin_k', 'Vitamin K', 'µg'], ['thiamin', 'Thiamin (B1)', 'mg'],
  ['riboflavin', 'Riboflavin (B2)', 'mg'], ['niacin', 'Niacin (B3)', 'mg'], ['vitamin_b6', 'Vitamin B6', 'mg'], ['folate', 'Folate', 'µg'],
  ['vitamin_b12', 'Vitamin B12', 'µg'], ['calcium', 'Calcium', 'mg'], ['copper', 'Copper', 'mg'], ['iron', 'Iron', 'mg'],
  ['magnesium', 'Magnesium', 'mg'], ['phosphorus', 'Phosphorus', 'mg'], ['potassium', 'Potassium', 'mg'], ['selenium', 'Selenium', 'µg'],
  ['sodium', 'Sodium', 'mg'], ['zinc', 'Zinc', 'mg']
].map(([id, name, unit]) => ({id, name, unit}));
export const NUTRIENT = new Map(NUTRIENTS.map(n => [n.id, n]));
export const nutrientName = id => id === 'net_carbs' ? 'Net Carbs' : NUTRIENT.get(id)?.name || id;
export const nutrientUnit = id => id === 'net_carbs' ? 'g' : NUTRIENT.get(id)?.unit || '';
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
