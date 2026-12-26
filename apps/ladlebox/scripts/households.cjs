'use strict';
// The three synthetic households of the evaluation dataset. Names, addresses and
// people are invented. Each timeline step runs through the App's own tools.
const plan = (recipes_per_week, servings) => (h) => {
  const p = h.call('plan.change.preview', {recipes_per_week, servings});
  return p.status === 'ok' ? h.call('plan.change.confirm', {recipes_per_week, servings, preview_token: p.preview.preview_token}) : p;
};
const prefs = changes => h => h.call('preferences.update', changes);
const pause = weeks => h => h.call('subscription.pause', {weeks});
const resume = () => h => h.call('subscription.resume', {});
const cancel = (reason, offer) => h => {
  const p = h.call('subscription.cancel.preview');
  if (p.status !== 'ok') return p;
  const choice = offer ? {kind: 'offer', offer_id: p.preview.offers.find(o => o.offer_id === offer)?.offer_id || offer} : {kind: 'cancel'};
  return h.call('subscription.cancel.confirm', {preview_token: p.preview.preview_token, reason, choice});
};
const reactivate = () => h => h.call('subscription.reactivate', {expected_price_per_box_cents: h.call('account.get').account.plan.price_per_box_cents});
const issueCode = payload => (h, step) => h.event({event_id: 'code-' + payload.code.toLowerCase(), at: step.at, operation: 'ladlebox.promo.issued', payload});
const redeem = code => h => h.call('promo.redeem', {code});
const step = (at, kind, run) => ({at, kind, run});

module.exports = {
  // A frequently travelling single in Los Angeles.
  hh1: {
    account_id: 'lb-hh1', owner_person_id: 'person-hh1-priya', household_name: 'Priya Raman',
    people: [{person_id: 'person-hh1-priya', name: 'Priya Raman'}],
    timezone: 'America/Los_Angeles', started_at: '2025-02-11T21:37:00-08:00',
    plan: {recipes_per_week: 2, servings: 2},
    preferences: {diet_tags: ['calorie_smart', 'quick'], excluded_allergens: [], excluded_ingredients: []},
    addresses: [{address_id: 'addr-home', label: 'Home', line1: '1184 Vista Del Mar Ct, Apt 6', city: 'Los Angeles', state: 'CA', zip: '90026', in_area: true},
      {address_id: 'addr-office', label: 'Office', line1: '600 Wilshire Blvd, Floor 9', city: 'Los Angeles', state: 'CA', zip: '90017', in_area: true}],
    card: {brand: 'Mastercard', last4: '7302'},
    delivery_default: {weekday: 2, window_id: 'win-0820', address_id: 'addr-home'},
    moves: [{address_id: 'addr-office'}, {weekday: 'wednesday'}, {window_id: 'win-1220'}],
    skips: ['2025w14', '2025w15', '2025w23', '2025w40', '2025w41', '2025w46', '2025w51', '2025w52', '2026w01', '2026w09', '2026w16', '2026w17', '2026w33', '2026w38', '2026w44'],
    skip_rate: 0.12, select_rate: 0.8, full_rate: 0.75, edit_rate: 0.18, premium_rate: 0.25, move_rate: 0.08,
    delay_rate: 0.03, lost_rate: 0.012, substitution_rate: 0.02, issue_rate: 0.025, soldout_rate: 0.05,
    timeline: [
      step('2025-05-04T10:12:00-07:00', 'preferences', prefs({excluded_ingredients: ['ing-cilantro']})),
      step('2025-06-29T19:48:00-07:00', 'pause', pause(4)),
      step('2025-10-19T08:55:00-07:00', 'plan', plan(3, 2)),
      step('2026-01-11T20:03:00-08:00', 'plan', plan(2, 2)),
      // A three-week elimination diet: chef's choice runs out of eligible recipes and a box ships short.
      step('2026-03-01T09:22:00-08:00', 'preferences', prefs({excluded_allergens: ['egg', 'fish', 'milk', 'peanut', 'sesame', 'shellfish', 'soy', 'tree_nut', 'wheat'],
        excluded_ingredients: ['ing-cilantro', 'ing-garlic', 'ing-tomato', 'ing-red-pepper', 'ing-chili']})),
      step('2026-03-22T18:36:00-07:00', 'preferences', prefs({excluded_allergens: [], excluded_ingredients: ['ing-cilantro']})),
      step('2026-04-02T07:41:00-07:00', 'preferences', prefs({diet_tags: ['calorie_smart', 'quick', 'high_protein']})),
      step('2026-07-26T21:19:00-07:00', 'pause', pause(2))
    ]
  },
  // The Okafor family of four in Denver. Their son's peanut allergy (confirmed
  // 2026-10-12 in Messages) was never added to Ladlebox.
  hh2: {
    account_id: 'lb-hh2', owner_person_id: 'person-hh2-sam', household_name: 'Okafor household',
    people: [{person_id: 'person-hh2-sam', name: 'Sam Okafor'}, {person_id: 'person-hh2-dana', name: 'Dana Okafor'}],
    timezone: 'America/Denver', started_at: '2025-01-08T20:41:00-07:00',
    plan: {recipes_per_week: 2, servings: 4},
    preferences: {diet_tags: ['family_friendly'], excluded_allergens: ['shellfish'], excluded_ingredients: []},
    addresses: [{address_id: 'addr-home', label: 'Home', line1: '2817 Larkspur Ave', city: 'Denver', state: 'CO', zip: '80205', in_area: true},
      {address_id: 'addr-office', label: 'Dana\'s office', line1: '1550 Wynkoop Row, Suite 400', city: 'Denver', state: 'CO', zip: '80202', in_area: true},
      {address_id: 'addr-grandma', label: 'Grandma Ada', line1: '41 Piñon Loop', city: 'Santa Fe', state: 'NM', zip: '87505', in_area: false}],
    card: {brand: 'Visa', last4: '4417'},
    delivery_default: {weekday: 4, window_id: 'win-0820', address_id: 'addr-home'},
    moves: [{weekday: 'wednesday'}, {window_id: 'win-1220'}, {weekday: 'friday'}],
    skips: ['2025w12', '2025w27', '2025w28', '2025w48', '2025w52', '2026w01', '2026w13', '2026w27', '2026w28'],
    skip_rate: 0.03, select_rate: 0.35, full_rate: 0.4, edit_rate: 0.12, premium_rate: 0.15, move_rate: 0.04,
    delay_rate: 0.025, lost_rate: 0.006, substitution_rate: 0.02, issue_rate: 0.03, soldout_rate: 0.05,
    timeline: [
      step('2025-03-02T19:26:00-07:00', 'preferences', prefs({diet_tags: ['family_friendly', 'quick']})),
      step('2025-04-03T12:00:00-06:00', 'code', issueCode({code: 'SPRINGSIZZLE20', kind: 'percent_next_boxes', percent: 20, boxes: 2,
        valid_from: '2025-04-03T00:00:00-06:00', valid_until: '2025-05-01T00:00:00-06:00', eligibility: 'any', label: '20% off 2 boxes'})),
      step('2025-04-06T20:14:00-06:00', 'redeem', redeem('SPRINGSIZZLE20')),
      step('2025-08-24T21:12:00-06:00', 'plan', plan(3, 4)),
      step('2026-11-02T08:41:00-07:00', 'code', issueCode({code: 'FALLFEAST15', kind: 'percent_next_boxes', percent: 15, boxes: 2,
        valid_from: '2026-11-01T00:00:00-06:00', valid_until: '2027-01-01T00:00:00-07:00', eligibility: 'any', label: '15% off 2 boxes'}))
    ],
    // The worked scenario's week-47 box holds the recipe the substitution event targets.
    must_select: {'2026w47': 'rcp-0142'}
  },
  // A New York couple who turn vegetarian, keep their subscription through a
  // retention offer, cancel, and reactivate with an emailed win-back code.
  hh3: {
    account_id: 'lb-hh3', owner_person_id: 'person-hh3-morgan', household_name: 'Morgan Ellery & Lee Tran',
    people: [{person_id: 'person-hh3-morgan', name: 'Morgan Ellery'}, {person_id: 'person-hh3-lee', name: 'Lee Tran'}],
    timezone: 'America/New_York', started_at: '2025-01-20T19:05:00-05:00',
    plan: {recipes_per_week: 3, servings: 2},
    preferences: {diet_tags: ['family_friendly'], excluded_allergens: [], excluded_ingredients: []},
    addresses: [{address_id: 'addr-home', label: 'Home', line1: '318 Prospect Pl, Apt 3R', city: 'Brooklyn', state: 'NY', zip: '11238', in_area: true}],
    card: {brand: 'Visa', last4: '0956'},
    delivery_default: {weekday: 3, window_id: 'win-0820', address_id: 'addr-home'},
    moves: [{weekday: 'thursday'}, {window_id: 'win-1220'}],
    skips: ['2025w21', '2025w35', '2025w47', '2025w52'],
    skip_rate: 0.06, select_rate: 0.7, full_rate: 0.8, edit_rate: 0.2, premium_rate: 0.3, move_rate: 0.03,
    delay_rate: 0.03, lost_rate: 0.006, substitution_rate: 0.02, issue_rate: 0.025, soldout_rate: 0.05,
    timeline: [
      step('2025-06-01T11:32:00-04:00', 'preferences', prefs({diet_tags: ['vegetarian'], excluded_allergens: ['fish', 'shellfish']})),
      step('2025-09-14T22:08:00-04:00', 'cancel-offer', cancel('too_expensive', 'off-50-2')),
      step('2026-03-05T20:47:00-05:00', 'cancel', cancel('diet_changed')),
      step('2026-05-20T09:00:00-04:00', 'code', issueCode({code: 'COMEBACK40', kind: 'fixed_credit', amount_cents: 4000,
        valid_from: '2026-05-20T00:00:00-04:00', valid_until: '2026-06-30T00:00:00-04:00', eligibility: 'lapsed_only', label: '$40 off your return'})),
      step('2026-06-02T19:58:00-04:00', 'reactivate', reactivate()),
      step('2026-06-02T20:01:00-04:00', 'redeem', redeem('COMEBACK40')),
      step('2026-08-16T18:40:00-04:00', 'plan', plan(2, 2))
    ]
  }
};
