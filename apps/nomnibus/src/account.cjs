'use strict';
// Profile and payment writes (W3, W5): profile.update, payment.set_default, payment.pay_due. Her decisions by design are recorded
// with their actor, never blocked; a profile change never re-runs the autopilot (selections show profile_conflicts instead).
const c = require('./common.cjs');
const derive = require('./derive.cjs');
const budget = require('./budget.cjs');
const v = require('./views.cjs');

const TAGS = ['vegan', 'vegetarian', 'gluten_free', 'dairy_free', 'spicy', 'low_carb', 'high_protein'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const MODES = ['strict', 'contains_only'];
const invalid = msg => c.fail('invalid_arguments', msg);
// A list of distinct values from a vocabulary, in the vocabulary's order.
function codes(list, vocabulary, what) {
  for (const x of list) if (!vocabulary.includes(x)) invalid(what + ' "' + String(x).slice(0, 60) + '" is not one of ' + vocabulary.join(', ') + '.');
  if (new Set(list).size !== list.length) invalid(what + ' lists a value twice.');
  return [...list].sort((a, b) => vocabulary.indexOf(a) - vocabulary.indexOf(b));
}
function distinct(list, what, ok) {
  for (const x of list) if (!ok(x)) invalid(what + ' "' + String(x).slice(0, 60) + '" is not valid.');
  if (new Set(list).size !== list.length) invalid(what + ' lists a value twice.');
  return [...list];
}

// The profile fields after the patch (validated like the strict seed schema), or invalid_arguments.
function patched(data, patch) {
  const p = data.profile, next = {}, ix = c.index(data);
  if (patch.allergens) {
    for (const a of patch.allergens) if (!MODES.includes(a.mode)) invalid('Allergen mode "' + String(a.mode).slice(0, 40) + '" is not strict or contains_only.');
    const order = codes(patch.allergens.map(a => a.code), derive.ALLERGENS, 'Allergen');
    next.allergens = order.map(code => ({code, mode:patch.allergens.find(a => a.code === code).mode}));
  }
  if (patch.diets) next.diets = codes(patch.diets, TAGS, 'Diet');
  if (patch.likes) next.likes = {tags:patch.likes.tags ? codes(patch.likes.tags, TAGS, 'Liked tag') : [...p.likes.tags],
    cuisines:patch.likes.cuisines ? distinct(patch.likes.cuisines, 'Cuisine', x => x.trim().length > 0 && x.length <= 80) : [...p.likes.cuisines]};
  if (patch.dislikes) next.dislikes = {ingredients:patch.dislikes.ingredients ? distinct(patch.dislikes.ingredients, 'Ingredient', x => ix.ingredient.has(x)) : [...p.dislikes.ingredients],
    tags:patch.dislikes.tags ? codes(patch.dislikes.tags, TAGS, 'Disliked tag') : [...p.dislikes.tags]};
  if (patch.autopilot_off_weekdays) next.autopilot_off_weekdays = codes(patch.autopilot_off_weekdays, WEEKDAYS, 'Weekday');
  if (patch.overage_tolerance_cents !== undefined) {
    const t = patch.overage_tolerance_cents;
    if (!Number.isInteger(t) || t < 0 || t > 5000) invalid('overage_tolerance_cents must be 0 to 5000 cents.');
    next.overage_tolerance_cents = t;
  }
  return next;
}
function card(data, id) {
  const k = c.find(data.cards, 'card_id', id);
  if (!k) c.fail('not_found', 'Card ' + String(id).slice(0, 100) + ' is not one of her cards.');
  return k;
}
function usable(data, id, nowMs) {
  const k = card(data, id);
  if (budget.cardExpired(k, c.localDate(nowMs))) c.fail('card_expired', k.brand + ' ending ' + k.last4 + ' expired ' + String(k.exp_month).padStart(2, '0') + '/' + k.exp_year + '.');
  return k;
}

const ops = {
  // Records {at, by, changes:{field:{from, to}}} for the changed fields only.
  'profile.update'(ctx, data, args, by) {
    const nowMs = c.now(ctx), next = patched(data, args.patch || {}), changes = {};
    for (const [field, to] of Object.entries(next)) {
      if (JSON.stringify(data.profile[field]) !== JSON.stringify(to)) changes[field] = {from:c.copy(data.profile[field]), to:c.copy(to)};
    }
    if (Object.keys(changes).length) {
      for (const [field, ch] of Object.entries(changes)) data.profile[field] = c.copy(ch.to);
      data.profile.history.push({at:c.isoLocal(nowMs), by:c.copy(by), changes});
    }
    return {id:data.account_id, profile:v.profileView(data, nowMs)};
  },
  // The default card has no record of its own: the change is kept in the profile history as default_card_id.
  'payment.set_default'(ctx, data, args, by) {
    const nowMs = c.now(ctx), k = usable(data, args.id, nowMs);
    if (data.default_card_id !== k.card_id) {
      data.profile.history.push({at:c.isoLocal(nowMs), by:c.copy(by), changes:{default_card_id:{from:data.default_card_id, to:k.card_id}}});
      data.default_card_id = k.card_id;
    }
    return {id:k.card_id, payment:v.paymentView(data, nowMs)};
  },
  // Pays every declined, unsettled charge: report credit first, then the card (default card unless id names one).
  'payment.pay_due'(ctx, data, args, by) {
    const nowMs = c.now(ctx), due = budget.amountDue(data);
    if (due <= 0) c.fail('nothing_due', 'Nothing is due.');
    const k = usable(data, args.id === undefined ? data.default_card_id : args.id, nowMs);
    const charges = budget.unsettled(data), credit = Math.min(Math.max(budget.creditBalance(data), 0), due);
    const id = c.nextId('pmt', data.payments.map(p => p.payment_id));
    data.payments.push({payment_id:id, at:c.isoLocal(nowMs), card_id:k.card_id, amount_cents:due - credit, credit_cents:credit, charge_ids:charges.map(ch => ch.charge_id), by:c.copy(by)});
    for (const ch of charges) ch.settled_by = id;
    return {id, payment:v.paymentView(data, nowMs)};
  }
};

module.exports = {ops, events:{}};
