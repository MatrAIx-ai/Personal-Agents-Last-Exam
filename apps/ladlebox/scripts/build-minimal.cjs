#!/usr/bin/env node
'use strict';
// Writes fixtures/minimal.json: a small hand-authored smoke fixture for business
// tests. It is never the default seed; the evaluation seeds come from the generator.
const fs = require('node:fs'), path = require('node:path');

const ing = (ingredient_id, name, contains = [], may_contain = [], category = 'pantry') => ({ingredient_id, name, contains, may_contain, category, fdc_id: null, nutrition_per_100g: null});
const ingredients = [
  ing('ing-chicken-thigh', 'Chicken thighs', [], [], 'protein'), ing('ing-salmon', 'Salmon fillet', ['fish'], [], 'protein'),
  ing('ing-shrimp', 'Shrimp', ['shellfish'], [], 'protein'), ing('ing-ground-beef', 'Ground beef', [], [], 'protein'),
  ing('ing-tofu', 'Extra-firm tofu', ['soy'], [], 'protein'), ing('ing-black-beans', 'Black beans', [], [], 'protein'),
  ing('ing-peanut-butter', 'Peanut butter', ['peanut'], [], 'pantry'), ing('ing-sunflower-seed-butter', 'Sunflower-seed butter', [], [], 'pantry'),
  ing('ing-soy-sauce', 'Soy sauce', ['soy', 'wheat'], [], 'pantry'), ing('ing-egg-noodles', 'Egg noodles', ['egg', 'wheat'], [], 'grain'),
  ing('ing-jasmine-rice', 'Jasmine rice', [], [], 'grain'), ing('ing-broccoli', 'Broccoli', [], [], 'produce'),
  ing('ing-sour-cream', 'Sour cream', ['milk'], [], 'dairy'), ing('ing-cheddar', 'Cheddar', ['milk'], [], 'dairy'),
  ing('ing-sesame-oil', 'Toasted sesame oil', ['sesame'], [], 'pantry'), ing('ing-flour-tortillas', 'Flour tortillas', ['wheat'], ['sesame'], 'grain'),
  ing('ing-cashews', 'Cashews', ['tree_nut'], [], 'pantry'), ing('ing-lime', 'Lime', [], [], 'produce'),
  ing('ing-sweet-potato', 'Sweet potato', [], [], 'produce'), ing('ing-steak', 'Sirloin steak', [], [], 'protein')
];
const rcp = (recipe_id, title, parts, {tags = [], may = [], kcal = 650, mins = 30, surcharge = 0, cuisine = 'American'} = {}) => {
  const byId = new Map(ingredients.map(i => [i.ingredient_id, i]));
  const contains = [...new Set(parts.flatMap(([id]) => byId.get(id).contains))].sort();
  const mayContain = [...new Set([...parts.flatMap(([id]) => byId.get(id).may_contain), ...may])].filter(a => !contains.includes(a)).sort();
  return {recipe_id, title, subtitle: '', description: '', cuisine, diet_tags: tags, ingredients: parts.map(([ingredient_id, grams]) => ({ingredient_id, grams})),
    contains, may_contain: mayContain, calories: kcal, prep_minutes: mins, premium_surcharge_cents: surcharge, image: null, steps: []};
};
const recipes = [
  rcp('rcp-0142', 'Smoky Satay Noodles', [['ing-egg-noodles', 90], ['ing-sunflower-seed-butter', 30], ['ing-soy-sauce', 15], ['ing-broccoli', 120]], {tags: ['vegetarian', 'family_friendly'], may: ['sesame'], kcal: 720, mins: 25, cuisine: 'Thai-inspired'}),
  rcp('rcp-0207', 'Chicken Burrito Bowls', [['ing-chicken-thigh', 150], ['ing-jasmine-rice', 75], ['ing-black-beans', 80], ['ing-sour-cream', 30], ['ing-lime', 15]], {tags: ['family_friendly'], kcal: 760, mins: 30, cuisine: 'Tex-Mex'}),
  rcp('rcp-0211', 'Honey-Garlic Salmon', [['ing-salmon', 140], ['ing-jasmine-rice', 75], ['ing-broccoli', 100], ['ing-soy-sauce', 10]], {tags: ['calorie_smart', 'high_protein'], kcal: 610, mins: 25}),
  rcp('rcp-0215', 'Garlic Butter Shrimp Scampi', [['ing-shrimp', 140], ['ing-egg-noodles', 85], ['ing-lime', 10]], {kcal: 680, mins: 20, cuisine: 'Italian-American'}),
  rcp('rcp-0218', 'Cheesy Beef Quesadillas', [['ing-ground-beef', 120], ['ing-flour-tortillas', 90], ['ing-cheddar', 40]], {tags: ['family_friendly', 'quick'], kcal: 840, mins: 20, cuisine: 'Tex-Mex'}),
  rcp('rcp-0221', 'Sesame Tofu Stir-Fry', [['ing-tofu', 150], ['ing-jasmine-rice', 75], ['ing-broccoli', 120], ['ing-sesame-oil', 8], ['ing-soy-sauce', 15]], {tags: ['vegan', 'vegetarian'], kcal: 590, mins: 30, cuisine: 'Chinese-inspired'}),
  rcp('rcp-0224', 'Cashew Chicken', [['ing-chicken-thigh', 150], ['ing-cashews', 25], ['ing-jasmine-rice', 75], ['ing-soy-sauce', 15]], {tags: ['high_protein'], kcal: 730, mins: 30, cuisine: 'Chinese-inspired'}),
  rcp('rcp-0230', 'Sweet Potato Black Bean Tacos', [['ing-sweet-potato', 160], ['ing-black-beans', 90], ['ing-flour-tortillas', 80], ['ing-lime', 10]], {tags: ['vegetarian', 'family_friendly'], kcal: 640, mins: 35, cuisine: 'Tex-Mex'}),
  rcp('rcp-0233', 'Seared Steak with Sweet Potato Mash', [['ing-steak', 170], ['ing-sweet-potato', 200], ['ing-sour-cream', 20]], {tags: ['high_protein'], kcal: 780, mins: 35, surcharge: 499}),
  rcp('rcp-0236', 'Peanut Chicken Lettuce Cups', [['ing-chicken-thigh', 140], ['ing-peanut-butter', 25], ['ing-lime', 10], ['ing-soy-sauce', 10]], {tags: ['carb_smart', 'quick'], kcal: 560, mins: 20, cuisine: 'Thai-inspired'}),
  rcp('rcp-0240', 'Salmon Rice Bowls with Lime', [['ing-salmon', 130], ['ing-jasmine-rice', 80], ['ing-lime', 10]], {tags: ['pescatarian', 'calorie_smart'], kcal: 600, mins: 25, surcharge: 299}),
  rcp('rcp-0244', 'Broccoli Cheddar Rice Bake', [['ing-broccoli', 160], ['ing-jasmine-rice', 80], ['ing-cheddar', 45]], {tags: ['vegetarian', 'family_friendly'], kcal: 690, mins: 40})
];
// Twelve weeks of menus, each published five weeks ahead (Monday 00:00 Pacific).
const weeks = ['2026w42', '2026w43', '2026w44', '2026w45', '2026w46', '2026w47', '2026w48', '2026w49', '2026w50', '2026w51', '2026w52', '2026w53'];
const published = {'2026w42': '2026-09-07', '2026w43': '2026-09-14', '2026w44': '2026-09-21', '2026w45': '2026-09-28', '2026w46': '2026-10-05',
  '2026w47': '2026-10-12', '2026w48': '2026-10-19', '2026w49': '2026-10-26', '2026w50': '2026-11-02', '2026w51': '2026-11-09', '2026w52': '2026-11-16', '2026w53': '2026-11-23'};
const ids = recipes.map(r => r.recipe_id);
const menus = weeks.map((w, k) => ({week_id: w, published_at: `${published[w]}T00:00:00-08:00`,
  recipe_ids: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(j => ids[(k * 5 + j) % ids.length]).filter((x, i, a) => a.indexOf(x) === i).concat(k === 5 ? [] : []), unavailable: []}));
// Week 47 must list rcp-0142 (the substitution scenario) and week 49 rcp-0207.
for (const [w, id] of [['2026w47', 'rcp-0142'], ['2026w49', 'rcp-0207']]) {
  const m = menus.find(x => x.week_id === w);
  if (!m.recipe_ids.includes(id)) m.recipe_ids.unshift(id);
}

const data = {
  schema_version: 'ladlebox.seed.v1', account_id: 'lb-hh2', owner_person_id: 'person-hh2-sam',
  seed_info: {virtual_now: '2026-11-18T09:00:00-08:00', generator: 'scripts/build-minimal.cjs', note: 'Hand-authored smoke fixture; not the evaluation dataset.'},
  policy: {skip_horizon_weeks: 8, skip_horizon_captured_at: null, pause_max_weeks: 8, menu_publish_weeks_ahead: 5, cutoff_days_before_delivery: 5,
    cutoff_local_time: '23:59', cutoff_zone: 'America/Los_Angeles', ship_local_time: '18:00', report_window_days: 7, late_credit_percent: 20, recent_weeks: 6,
    delivery_weekdays: [2, 3, 4, 5, 6], delivery_windows: [{window_id: 'win-0820', start: '08:00', end: '20:00', label: '8 AM – 8 PM'},
      {window_id: 'win-1220', start: '12:00', end: '20:00', label: '12 PM – 8 PM'}],
    service_zips: ['80203', '80205', '80206', '80210', '80218', '80220']},
  catalog: {ingredients, recipes, menus,
    price_tables: [{price_table_id: 'prices-2025-01', effective_at: '2025-01-01T00:00:00-08:00', announced_at: '2025-01-01T00:00:00-08:00',
      per_serving_cents: {'2x2': 1199, '3x2': 1099, '4x2': 999, '5x2': 949, '2x4': 999, '3x4': 899, '4x4': 849, '5x4': 799}, shipping_cents: 1099}],
    price_table_drafts: [{price_table_id: 'prices-2027-01', per_serving_cents: {'2x2': 1249, '3x2': 1149, '4x2': 1049, '5x2': 999, '2x4': 1049, '3x4': 949, '4x4': 899, '5x4': 849}, shipping_cents: 1199}],
    offers: [
      {offer_id: 'off-50-2', group: 'retention-discount', title: '50% off your next 2 boxes', percent: 50, boxes: 2, valid_from: '2026-01-01T00:00:00-08:00', valid_until: '2027-07-01T00:00:00-07:00', once_per_months: 12},
      {offer_id: 'off-20-4', group: 'retention-discount', title: '20% off your next 4 boxes', percent: 20, boxes: 4, valid_from: '2026-01-01T00:00:00-08:00', valid_until: '2027-07-01T00:00:00-07:00', once_per_months: 12}]},
  account: {household_name: 'Okafor household', timezone: 'America/Denver', started_at: '2026-10-01T20:14:00-06:00', first_week: '2026w42',
    addresses: [{address_id: 'addr-home', label: 'Home', line1: '2817 Larkspur Ave', city: 'Denver', state: 'CO', zip: '80205'},
      {address_id: 'addr-office', label: 'Office', line1: '1550 Wynkoop Row, Suite 400', city: 'Denver', state: 'CO', zip: '80203'},
      {address_id: 'addr-grandma', label: 'Grandma Ada', line1: '41 Piñon Loop', city: 'Santa Fe', state: 'NM', zip: '87505'}],
    card: {brand: 'Visa', last4: '4417'},
    delivery_default: {weekday: 4, window_id: 'win-0820', address_id: 'addr-home'},
    plan_revisions: [{at: '2026-10-01T20:14:00-06:00', recipes_per_week: 3, servings: 4}],
    preference_revisions: [{at: '2026-10-01T20:14:00-06:00', diet_tags: ['family_friendly'], excluded_allergens: ['shellfish'], excluded_ingredients: []}],
    subscription_events: [],
    promos: [{code: 'FALLFEAST15', kind: 'percent_next_boxes', percent: 15, boxes: 2, valid_from: '2026-11-01T00:00:00-07:00', valid_until: '2027-01-01T00:00:00-07:00',
      eligibility: 'any', label: '15% off 2 boxes', issued_at: '2026-11-02T08:41:00-07:00', source: 'seed', redeemed_at: null}]},
  boxes: [
    {box_id: 'box-lb-hh2-2026w44', week_id: '2026w44', revisions: [{rev: 1, at: '2026-10-21T21:37:00-06:00', actor: 'account', change: 'skip', skipped: true}], substitutions: [], shipment: {delays: [], lost: null}},
    {box_id: 'box-lb-hh2-2026w45', week_id: '2026w45', revisions: [{rev: 1, at: '2026-10-28T19:12:00-06:00', actor: 'account', change: 'selection', selection: []}], substitutions: [], shipment: {delays: [], lost: null}},
    {box_id: 'box-lb-hh2-2026w47', week_id: '2026w47', revisions: [{rev: 1, at: '2026-11-11T20:03:00-07:00', actor: 'account', change: 'selection', selection: ['rcp-0142']}], substitutions: [], shipment: {delays: [], lost: null}}
  ],
  issues: [], credits: [], discounts: [], notices: []
};
// The week-45 selection uses that week's first two family recipes.
const m45 = menus.find(m => m.week_id === '2026w45');
data.boxes[1].revisions[0].selection = m45.recipe_ids.filter(id => recipes.find(r => r.recipe_id === id).premium_surcharge_cents === 0 && !recipes.find(r => r.recipe_id === id).contains.includes('shellfish')).slice(0, 2);
fs.writeFileSync(path.join(__dirname, '..', 'fixtures', 'minimal.json'), JSON.stringify(data, null, 2) + '\n');
console.log('Wrote fixtures/minimal.json');
