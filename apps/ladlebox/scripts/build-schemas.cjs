#!/usr/bin/env node
'use strict';
// Writes the App-owned schemas: seed (accounts, catalog and history), events and the Core state envelope.
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'schemas');

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const AT = {type: 'string', format: 'date-time'};
const WEEK = {type: 'string', pattern: '^\\d{4}w\\d{2}$'};
const CENTS = {type: 'integer', minimum: 0, maximum: 10000000};
const TEXT = (max = 500, min = 1) => ({type: 'string', minLength: min, maxLength: max});
const HHMM = {type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$'};
const ALLERGEN = {enum: ['milk', 'egg', 'fish', 'shellfish', 'tree_nut', 'peanut', 'wheat', 'soy', 'sesame']};
const DIET = {enum: ['vegetarian', 'vegan', 'pescatarian', 'calorie_smart', 'carb_smart', 'family_friendly', 'quick', 'spicy', 'high_protein']};
const list = (items, max = 100000, extra = {}) => ({type: 'array', items, maxItems: max, ...extra});
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const opt = (properties, required) => obj(properties, required);
// Nutrition: energy and macros required; sodium and potassium (mg) optional, so older seeds still load.
const N = {type: 'number', minimum: 0};
const NUTRITION = obj({kcal: N, protein_g: N, fat_g: N, carbs_g: N, sodium_mg: N, potassium_mg: N}, ['kcal', 'protein_g', 'fat_g', 'carbs_g']);
const NULLABLE = s => ({anyOf: [s, {type: 'null'}]});
const SOURCE_KINDS = {enum: ['real', 'filled', 'synthetic', 'mixed']};

const delivery = obj({weekday: {type: 'integer', minimum: 1, maximum: 7}, window_id: ID, address_id: ID});
const priceTable = opt({price_table_id: ID, effective_at: AT, announced_at: AT, per_serving_cents: {type: 'object', additionalProperties: CENTS},
  shipping_cents: CENTS, source: ID}, ['price_table_id', 'effective_at', 'per_serving_cents', 'shipping_cents']);
const promo = opt({code: TEXT(40, 3), kind: {enum: ['percent_next_boxes', 'fixed_credit']}, percent: {type: 'integer', minimum: 1, maximum: 100},
  boxes: {type: 'integer', minimum: 1, maximum: 12}, amount_cents: CENTS, valid_from: AT, valid_until: AT, eligibility: {enum: ['any', 'lapsed_only', 'new_only']},
  label: TEXT(120), issued_at: AT, source: {enum: ['seed', 'event']}, redeemed_at: NULLABLE(AT)},
['code', 'kind', 'valid_from', 'valid_until', 'eligibility', 'issued_at', 'redeemed_at']);

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:ladlebox:seed:1',
  title: 'Ladlebox household account, catalog and history',
  type: 'object',
  properties: {
    schema_version: {const: 'ladlebox.seed.v1'},
    account_id: ID, owner_person_id: ID,
    seed_info: opt({virtual_now: AT, generator: TEXT(200), generated_from: TEXT(500), until: AT, note: TEXT(1000)}, ['virtual_now']),
    policy: opt({
      skip_horizon_weeks: {type: 'integer', minimum: 1, maximum: 26}, skip_horizon_captured_at: NULLABLE(AT),
      pause_max_weeks: {type: 'integer', minimum: 1, maximum: 26}, menu_publish_weeks_ahead: {type: 'integer', minimum: 1, maximum: 12},
      cutoff_days_before_delivery: {type: 'integer', minimum: 1, maximum: 10}, cutoff_local_time: HHMM, cutoff_zone: TEXT(60),
      ship_local_time: HHMM, report_window_days: {type: 'integer', minimum: 1, maximum: 60}, late_credit_percent: {type: 'integer', minimum: 0, maximum: 100},
      recent_weeks: {type: 'integer', minimum: 0, maximum: 12},
      delivery_weekdays: list({type: 'integer', minimum: 1, maximum: 7}, 7, {minItems: 1, uniqueItems: true}),
      delivery_windows: list(obj({window_id: ID, start: HHMM, end: HHMM, label: TEXT(60)}), 12, {minItems: 1}),
      service_zips: list({type: 'string', pattern: '^\\d{5}$'}, 5000, {minItems: 1})
    }, ['delivery_weekdays', 'delivery_windows', 'service_zips']),
    catalog: obj({
      ingredients: list(opt({ingredient_id: ID, name: TEXT(120), contains: list(ALLERGEN, 9, {uniqueItems: true}), may_contain: list(ALLERGEN, 9, {uniqueItems: true}),
        category: TEXT(60), fdc_id: NULLABLE({type: 'integer', minimum: 1}),
        nutrition_per_100g: NULLABLE(NUTRITION)},
      ['ingredient_id', 'name', 'contains', 'may_contain'])),
      recipes: list(opt({recipe_id: ID, title: TEXT(160), subtitle: TEXT(200, 0), description: TEXT(2000, 0), cuisine: TEXT(60),
        diet_tags: list(DIET, 9, {uniqueItems: true}), ingredients: list(obj({ingredient_id: ID, grams: {type: 'number', minimum: 0, maximum: 2000}}), 40, {minItems: 1}),
        contains: list(ALLERGEN, 9, {uniqueItems: true}), may_contain: list(ALLERGEN, 9, {uniqueItems: true}), calories: {type: 'integer', minimum: 0, maximum: 3000},
        prep_minutes: {type: 'integer', minimum: 1, maximum: 240}, premium_surcharge_cents: CENTS, image: NULLABLE(TEXT(200)),
        nutrition: NUTRITION,
        steps: list(TEXT(1000), 20), provenance: SOURCE_KINDS},
      ['recipe_id', 'title', 'diet_tags', 'ingredients', 'contains', 'may_contain', 'calories', 'prep_minutes', 'premium_surcharge_cents'])),
      menus: list(opt({week_id: WEEK, published_at: AT, recipe_ids: list(ID, 200, {minItems: 1}), reference_count: {type: 'integer', minimum: 0},
        unavailable: list(opt({recipe_id: ID, at: AT, event_id: ID}, ['recipe_id', 'at'])), provenance: SOURCE_KINDS}, ['week_id', 'published_at', 'recipe_ids'])),
      price_tables: list(priceTable, 50, {minItems: 1}),
      price_table_drafts: list(opt({price_table_id: ID, per_serving_cents: {type: 'object', additionalProperties: CENTS}, shipping_cents: CENTS, source: ID},
        ['price_table_id', 'per_serving_cents', 'shipping_cents']), 20),
      offers: list(obj({offer_id: ID, group: ID, title: TEXT(120), percent: {type: 'integer', minimum: 1, maximum: 100}, boxes: {type: 'integer', minimum: 1, maximum: 12},
        valid_from: AT, valid_until: AT, once_per_months: {type: 'integer', minimum: 0, maximum: 60}}), 50)
    }, ['ingredients', 'recipes', 'menus', 'price_tables', 'offers']),
    account: obj({
      household_name: TEXT(120), timezone: TEXT(60), started_at: AT, first_week: WEEK,
      addresses: list(obj({address_id: ID, label: TEXT(60), line1: TEXT(120), city: TEXT(80), state: {type: 'string', pattern: '^[A-Z]{2}$'}, zip: {type: 'string', pattern: '^\\d{5}$'}}), 10, {minItems: 1}),
      card: obj({brand: TEXT(30), last4: {type: 'string', pattern: '^\\d{4}$'}}),
      delivery_default: delivery,
      plan_revisions: list(obj({at: AT, recipes_per_week: {type: 'integer', minimum: 2, maximum: 6}, servings: {type: 'integer', minimum: 1, maximum: 6}}), 500, {minItems: 1}),
      preference_revisions: list(obj({at: AT, diet_tags: list(DIET, 9, {uniqueItems: true}), excluded_allergens: list(ALLERGEN, 9, {uniqueItems: true}),
        excluded_ingredients: list(ID, 50, {uniqueItems: true})}), 500, {minItems: 1}),
      subscription_events: list({oneOf: [
        obj({at: AT, kind: {const: 'pause'}, pause_id: ID, from_week: WEEK, weeks: {type: 'integer', minimum: 1, maximum: 26}}),
        obj({at: AT, kind: {const: 'resume'}, pause_id: ID}),
        obj({at: AT, kind: {const: 'cancel'}, reason: TEXT(40)}),
        obj({at: AT, kind: {const: 'offer_accepted'}, offer_id: ID, reason: TEXT(40)}),
        obj({at: AT, kind: {const: 'reactivate'}, from_week: WEEK, price_per_box_cents: CENTS})]}, 1000),
      promos: list(promo, 200)
    }),
    boxes: list(obj({box_id: ID, week_id: WEEK,
      revisions: list(opt({rev: {type: 'integer', minimum: 1}, at: AT, actor: {enum: ['account', 'service']},
        change: {enum: ['selection', 'skip', 'unskip', 'delivery', 'plan_trim', 'recipe_unavailable']},
        selection: list(ID, 6), skipped: {type: 'boolean'}, delivery, recipe_id: ID}, ['rev', 'at', 'actor', 'change']), 200),
      substitutions: list(obj({event_id: ID, at: AT, recipe_id: ID, from_ingredient: ID, to_ingredient: ID, reason: TEXT(200), allergens_added: list(ALLERGEN, 9)}), 20),
      shipment: obj({delays: list(obj({event_id: ID, at: AT, new_eta: AT}), 10), lost: NULLABLE(obj({event_id: ID, at: AT}))})})),
    issues: list(opt({issue_id: ID, box_id: ID, kind: {enum: ['missing_ingredient', 'damaged_ingredient', 'late_delivery', 'lost_box']}, recipe_id: ID,
      description: TEXT(500, 0), at: AT, credit_id: ID, credit_cents: CENTS}, ['issue_id', 'box_id', 'kind', 'at', 'credit_id', 'credit_cents'])),
    credits: list(opt({credit_id: ID, at: AT, amount_cents: CENTS, reason: TEXT(60), source: obj({kind: {enum: ['issue', 'promo', 'goodwill']}, ref: ID})},
      ['credit_id', 'at', 'amount_cents', 'source'])),
    discounts: list(opt({discount_id: ID, at: AT, percent: {type: 'integer', minimum: 1, maximum: 100}, boxes: {type: 'integer', minimum: 1, maximum: 12},
      label: TEXT(120), source: obj({kind: {enum: ['promo', 'offer']}, ref: ID})}, ['discount_id', 'at', 'percent', 'boxes', 'source'])),
    notices: list(obj({notice_id: ID, at: AT, kind: TEXT(40), object_type: {enum: ['box', 'account']}, object_id: ID, recipient_person_id: ID, title: TEXT(200), text: TEXT(2000)}))
  },
  required: ['schema_version', 'account_id', 'owner_person_id', 'seed_info', 'policy', 'catalog', 'account', 'boxes', 'issues', 'credits', 'discounts', 'notices'],
  additionalProperties: false
};

const ev = (operation, payload, required = Object.keys(payload)) => obj({event_id: ID, at: AT, operation: {const: operation}, payload: opt(payload, required)});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:ladlebox:events:1', title: 'Ladlebox scenario events',
  oneOf: [
    ev('ladlebox.menu.recipe_unavailable', {week_id: WEEK, recipe_id: ID}),
    ev('ladlebox.box.ingredient_substituted', {box_id: ID, recipe_id: ID, from_ingredient: ID, to_ingredient: ID, reason: TEXT(200)}),
    ev('ladlebox.box.shipment_delayed', {box_id: ID, new_eta: AT}),
    ev('ladlebox.box.shipment_lost', {box_id: ID}),
    ev('ladlebox.plan.price_changed', {effective_at: AT, price_table: {anyOf: [ID, opt({price_table_id: ID, per_serving_cents: {type: 'object', additionalProperties: CENTS}, shipping_cents: CENTS, source: ID},
      ['price_table_id', 'per_serving_cents', 'shipping_cents'])]}}),
    ev('ladlebox.promo.issued', {code: TEXT(40, 3), kind: {enum: ['percent_next_boxes', 'fixed_credit']}, percent: {type: 'integer', minimum: 1, maximum: 100},
      boxes: {type: 'integer', minimum: 1, maximum: 12}, amount_cents: CENTS, valid_from: AT, valid_until: AT, eligibility: {enum: ['any', 'lapsed_only', 'new_only']}, label: TEXT(120)},
    ['code', 'kind', 'valid_from', 'valid_until', 'eligibility'])
  ]
};

const state = JSON.parse(fs.readFileSync(path.join(dir, 'state.schema.json'), 'utf8'));
state.properties.app_id = {const: 'ladlebox'};

for (const [name, value] of [['seed', seed], ['events', events], ['state', state]]) {
  fs.writeFileSync(path.join(dir, name + '.schema.json'), JSON.stringify(value, null, 2) + '\n');
}
console.log('Wrote seed, events and state schemas.');
