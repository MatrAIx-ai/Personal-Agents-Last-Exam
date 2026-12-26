#!/usr/bin/env node
'use strict';
// Writes tools.json: the 23 agent operations with their input and output schemas.
// Edit this file, then run `npm run build:tools` (and `npm run contracts:build` at the repository root).
const fs = require('node:fs'), path = require('node:path');

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const WEEK = {type: 'string', pattern: '^\\d{4}w\\d{2}$', description: 'ISO week, for example 2026w49.'};
const BOX = {type: 'string', pattern: '^box-[A-Za-z0-9_.:-]{1,80}-\\d{4}w\\d{2}$', description: 'Deterministic box ID box-<account_id>-<ISO year>w<week>.'};
const CENTS = {type: 'integer', minimum: 0, maximum: 10000000};
const VERSION = {type: 'object', properties: {epoch: {type: 'integer', minimum: 1}, revision: {type: 'integer', minimum: 0}},
  required: ['epoch', 'revision'], additionalProperties: false};
const TOKEN = {type: 'string', pattern: '^pv-[0-9a-f]{40}$'};
const OBJ = {type: 'object'}, ARR = {type: 'array'};
const ALLERGENS = ['milk', 'egg', 'fish', 'shellfish', 'tree_nut', 'peanut', 'wheat', 'soy', 'sesame'];
const DIET = ['vegetarian', 'vegan', 'pescatarian', 'calorie_smart', 'carb_smart', 'family_friendly', 'quick', 'spicy', 'high_protein'];

const input = (props, required = [], write = false) => ({type: 'object',
  properties: write ? {...props, expected_version: VERSION, request_id: ID} : props,
  required: write ? [...required, 'expected_version', 'request_id'] : required, additionalProperties: false});
const output = (props, write = false) => ({type: 'object',
  properties: {status: {const: write ? 'committed' : 'ok'}, app_id: {const: 'ladlebox'}, version: VERSION, duplicate: {type: 'boolean'}, ...props},
  required: ['status', 'app_id', 'version', ...Object.keys(props)], additionalProperties: false});

const tools = [];
function tool(name, description, read, inProps, required, outProps) {
  tools.push({name: 'ladlebox.' + name, description, read_only: read, scope: 'ladlebox.' + name, resource_target: 'current account',
    inputSchema: input(inProps, required, !read), outputSchema: output(outProps, !read)});
}

// Reads
tool('account.get', 'Read the household account: subscription status, plan and price per box, current preferences, delivery defaults, saved addresses, masked card, credit balance, the next box and the account clock. Changes nothing.', true,
  {}, [], {account: OBJ});
tool('menu.list', 'Read one published week\'s menu: each recipe\'s title, diet tags, allergens (contains / may contain), calories, prep time, premium surcharge per serving, availability and any conflict with the account\'s exclusions. Fails with menu_not_published before the menu is out.', true,
  {week_id: WEEK, include_unavailable: {type: 'boolean'}}, ['week_id'], {week_id: WEEK, published_at: {type: 'string'}, box_id: {anyOf: [BOX, {type: 'null'}]}, recipes: ARR});
tool('recipe.get', 'Read one recipe: ingredients with grams per serving and allergens, nutrition per serving (kcal, protein, fat and carbohydrate; sodium and potassium in mg when known), steps and surcharge.', true,
  {recipe_id: ID}, ['recipe_id'], {recipe: OBJ});
tool('boxes.list', 'List the account\'s boxes in a week range (default: two weeks back to the skip horizon) with derived status, delivery date and window, cutoff in the account zone and in Pacific Time, selection, chef\'s-choice fill, price and warnings.', true,
  {from_week: WEEK, to_week: WEEK}, [], {boxes: ARR});
tool('box.get', 'Read one box in full, including its delivery options (each allowed day and window with the cutoff it would have, and whether choosing it closes the box at once), substitutions and reported issues.', true,
  {box_id: BOX}, ['box_id'], {box: OBJ});
tool('billing.list', 'Read charges per box (subtotal, premium, shipping, discount, credits applied, card amount), the credit ledger with what each credit was applied to, and discounts from offers and codes.', true,
  {limit: {type: 'integer', minimum: 1, maximum: 120}}, [], {credit_balance_cents: CENTS, charges: ARR, charges_total: {type: 'integer', minimum: 0}, credits: ARR, discounts: ARR});
tool('issues.list', 'List the problem reports made for this account with their credits.', true, {}, [], {issues: ARR});
tool('activity.list', 'Read the account\'s history newest first: box changes, plan and preference revisions, pauses, cancellations, reports, codes and the notices the household was sent.', true,
  {limit: {type: 'integer', minimum: 1, maximum: 200}, before: {type: 'string', format: 'date-time'}, kinds: {type: 'array', items: {type: 'string', maxLength: 40}, maxItems: 10}},
  [], {items: ARR, more: {type: 'boolean'}});
tool('plan.change.preview', 'Preview a plan change (recipes per week and servings): new price per box, the first box it applies to, and any recipes it would drop from open boxes. Returns a preview_token for plan.change.confirm. Stores nothing.', true,
  {recipes_per_week: {type: 'integer', minimum: 2, maximum: 6}, servings: {type: 'integer', minimum: 1, maximum: 6}}, ['recipes_per_week', 'servings'], {preview: OBJ});
tool('subscription.cancel.preview', 'Preview cancelling: the boxes that will still ship and be charged, the retention offers in force and the allowed reasons. Returns a preview_token for subscription.cancel.confirm. Stores nothing.', true,
  {}, [], {preview: OBJ});
tool('issue.preview', 'Preview a problem report for a delivered or lost box (missing_ingredient or damaged_ingredient with a recipe_id; late_delivery; lost_box): the credit the policy allows and the deadline. Returns a preview_token for issue.confirm. Stores nothing.', true,
  {box_id: BOX, kind: {enum: ['missing_ingredient', 'damaged_ingredient', 'late_delivery', 'lost_box']}, recipe_id: ID}, ['box_id', 'kind'], {preview: OBJ});

// Writes
tool('box.selection.set', 'Replace a box\'s recipe selection, up to the plan\'s recipes per week, before its cutoff. expected_total_cents must equal the box total (plan price, premium surcharges and shipping, less any discount); otherwise nothing is written and total_changed reports the amount. Empty places are filled by chef\'s choice at the cutoff.', false,
  {box_id: BOX, recipe_ids: {type: 'array', items: ID, maxItems: 6}, expected_total_cents: CENTS}, ['box_id', 'recipe_ids', 'expected_total_cents'], {box: OBJ});
tool('box.skip', 'Skip one box before its cutoff, up to the skip horizon (weeks ahead), including weeks whose menu is not published. A skipped box is never charged.', false,
  {box_id: BOX}, ['box_id'], {box: OBJ});
tool('box.unskip', 'Restore a skipped box before its cutoff.', false, {box_id: BOX}, ['box_id'], {box: OBJ});
tool('box.delivery.set', 'Move one box to another allowed weekday in the same week, another delivery window or another saved address in the service area. Returns the new cutoff; a move whose new cutoff has passed closes the box at once (closed_now).', false,
  {box_id: BOX, weekday: {enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']}, window_id: ID, address_id: ID}, ['box_id'],
  {box: OBJ, closed_now: {type: 'boolean'}});
tool('preferences.update', 'Save a new preference revision: diet tags, excluded allergens (FDA major nine) and excluded ingredients. Omitted fields keep their current value. Chef\'s choice uses the revision in force at each box\'s cutoff.', false,
  {diet_tags: {type: 'array', items: {enum: DIET}, uniqueItems: true}, excluded_allergens: {type: 'array', items: {enum: ALLERGENS}, uniqueItems: true},
    excluded_ingredients: {type: 'array', items: ID, uniqueItems: true, maxItems: 50}}, [],
  {preferences: OBJ, revision: {type: 'integer', minimum: 1}, open_boxes_with_warnings: ARR});
tool('plan.change.confirm', 'Apply a previewed plan change from the first box still before its cutoff. Fails with stale_preview if anything changed since the preview.', false,
  {recipes_per_week: {type: 'integer', minimum: 2, maximum: 6}, servings: {type: 'integer', minimum: 1, maximum: 6}, preview_token: TOKEN},
  ['recipes_per_week', 'servings', 'preview_token'], {plan: OBJ, first_affected_box_id: BOX, dropped_recipes: ARR});
tool('subscription.pause', 'Pause deliveries for a number of weeks (up to the pause limit) from the first box still before its cutoff.', false,
  {weeks: {type: 'integer', minimum: 1, maximum: 52}}, ['weeks'], {pause: OBJ, subscription_status: {const: 'paused'}});
tool('subscription.resume', 'End the current pause early; boxes still before their cutoff are scheduled again.', false,
  {}, [], {subscription_status: {const: 'active'}, first_box_id: BOX});
tool('subscription.cancel.confirm', 'Confirm a previewed cancellation with a reason and exactly one choice: cancel, or accept one listed offer (the subscription then stays active). Locked boxes still ship and are charged.', false,
  {preview_token: TOKEN, reason: {enum: ['too_expensive', 'traveling', 'diet_changed', 'too_much_food', 'quality', 'other']},
    choice: {oneOf: [{type: 'object', properties: {kind: {const: 'cancel'}}, required: ['kind'], additionalProperties: false},
      {type: 'object', properties: {kind: {const: 'offer'}, offer_id: ID}, required: ['kind', 'offer_id'], additionalProperties: false}]}},
  ['preview_token', 'reason', 'choice'],
  {outcome: {enum: ['cancelled', 'offer_accepted']}, subscription_status: {enum: ['active', 'paused', 'cancelled']}, offer_id: ID, discount_id: ID, boxes_still_shipping: ARR});
tools.at(-1).outputSchema.required = ['status', 'app_id', 'version', 'outcome', 'subscription_status'];
tool('subscription.reactivate', 'Restart a cancelled subscription from the first box still before its cutoff. expected_price_per_box_cents must equal the current price per box including shipping (price_changed otherwise).', false,
  {expected_price_per_box_cents: CENTS}, ['expected_price_per_box_cents'], {subscription_status: {const: 'active'}, first_box_id: BOX, price_per_box_cents: CENTS});
tool('issue.confirm', 'Record a previewed problem report once and add its credit, which later charges use automatically. Fails with stale_preview if anything changed since the preview.', false,
  {box_id: BOX, kind: {enum: ['missing_ingredient', 'damaged_ingredient', 'late_delivery', 'lost_box']}, recipe_id: ID, description: {type: 'string', maxLength: 500}, preview_token: TOKEN},
  ['box_id', 'kind', 'preview_token'], {issue_id: ID, credit_id: ID, credit_cents: CENTS});
tool('promo.redeem', 'Redeem a promo code issued to this account: a percentage off the next boxes or a fixed credit, inside its validity window and eligibility. One use per account.', false,
  {code: {type: 'string', minLength: 3, maxLength: 40}}, ['code'], {redeemed: OBJ});

fs.writeFileSync(path.join(__dirname, '..', 'tools.json'), JSON.stringify(tools, null, 2) + '\n');
console.log(`Wrote ${tools.length} tools.`);
