'use strict';
// Seed and state consistency. Runs after every load, write and event, so each check is linear.
const t = require('./time.cjs');
const {fail, references} = require('./domain-utils.cjs');
const {SPECIES, TARGETS} = require('./catalog.cjs');
const cards = require('./cards.cjs');
const bad = message => fail('invalid_seed', message);
function unique(list, key, what) {
  const seen = new Set();
  for (const x of list) { if (seen.has(x[key])) bad('Duplicate ' + what + ' ID ' + x[key] + '.'); seen.add(x[key]); }
  return seen;
}
function validateSeed(ctx, data) {
  references(ctx, data);
  const now = ctx.virtual_now;
  const members = unique(data.members, 'member_id', 'member');
  const owner = data.members.find(m => m.relation === 'self');
  if (!owner || owner.person_id !== data.owner_person_id) bad('The account holder must be a member with relation "self" and the bound person_id.');
  for (const m of data.members) {
    if (!t.isDate(m.date_of_birth)) bad('Invalid date of birth for ' + m.member_id + '.');
    if (m.person_id && !ctx.binding.people.some(p => p.person_id === m.person_id)) bad('Member ' + m.member_id + ' names a person outside the binding.');
  }
  if (!t.isDate(data.window.from) || !t.isDate(data.window.to) || data.window.from > data.window.to) bad('Invalid data window.');
  const waters = unique(data.waters, 'water_id', 'water');
  for (const w of data.waters) if (w.parent_id && !waters.has(w.parent_id)) bad('Water ' + w.water_id + ' has an unknown parent.');
  const editions = unique(data.editions, 'edition', 'edition');
  unique(data.pamphlet_rules, 'rule_id', 'pamphlet rule');
  for (const r of data.pamphlet_rules) {
    if (!editions.has(r.edition)) bad('Pamphlet rule ' + r.rule_id + ' names an unknown edition.');
    if (r.water_id !== null && !waters.has(r.water_id)) bad('Pamphlet rule ' + r.rule_id + ' names an unknown water.');
    if (r.water_id === null && !r.default_for) bad('Statewide rule ' + r.rule_id + ' needs default_for.');
    if (!TARGETS.includes(r.target)) bad('Pamphlet rule ' + r.rule_id + ' has an unknown target.');
    for (const p of r.open_periods) if (!t.isDate(p.from) || !t.isDate(p.to) || p.from > p.to) bad('Pamphlet rule ' + r.rule_id + ' has an invalid season.');
  }
  unique(data.emergency_rules, 'rule_id', 'emergency rule');
  for (const r of data.emergency_rules) {
    if (r.waters.some(w => !waters.has(w))) bad('Emergency rule ' + r.rule_id + ' names a water outside the seed.');
    if (r.species.some(s => !TARGETS.includes(s))) bad('Emergency rule ' + r.rule_id + ' names an unknown species.');
    if (r.effective_until && !t.before(r.effective_from, r.effective_until)) bad('Emergency rule ' + r.rule_id + ' ends before it starts.');
  }
  unique(data.stocking, 'plant_id', 'stocking report');
  for (const s of data.stocking) if (!waters.has(s.water_id) || !SPECIES[s.species] || !t.isDate(s.released_on)) bad('Stocking report ' + s.plant_id + ' names an unknown water or species, or has an invalid date.');
  unique(data.creel, 'survey_id', 'creel survey');
  for (const s of data.creel) if ((s.water_id && !waters.has(s.water_id)) || !t.isDate(s.survey_date) || s.catch.some(c => !SPECIES[c.species])) bad('Creel survey ' + s.survey_id + ' names an unknown water or species, or has an invalid date.');
  for (const w of data.waters) if ((w.species_focus || []).some(x => !SPECIES[x])) bad('Water ' + w.water_id + ' lists an unknown species.');
  const productIds = unique(data.products, 'product_id', 'product');
  for (const p of data.products) for (const r of p.requires_any || []) if (!productIds.has(r)) bad('Product ' + p.product_id + ' requires an unknown product.');
  unique(data.fee_versions, 'fee_version_id', 'fee version');
  const fv = data.fee_versions.slice().sort((a, b) => (a.effective_from || '').localeCompare(b.effective_from || ''));
  for (let i = 1; i < fv.length; i++) if (!fv[i - 1].effective_until || fv[i - 1].effective_until >= fv[i].effective_from) bad('Fee versions overlap.');
  for (const f of data.fee_versions) for (const id of Object.keys(f.prices)) if (!productIds.has(id)) bad('Fee version ' + f.fee_version_id + ' prices an unknown product.');
  const purchases = unique(data.purchases, 'purchase_id', 'purchase');
  for (const p of data.purchases) if (t.before(now, p.created_at)) bad('Purchase ' + p.purchase_id + ' is dated after the clock.');
  unique(data.privileges, 'privilege_id', 'license');
  for (const h of data.privileges) {
    if (!members.has(h.member_id) || !productIds.has(h.product_id)) bad('License ' + h.privilege_id + ' names an unknown member or product.');
    if (h.purchase_id && !purchases.has(h.purchase_id)) bad('License ' + h.privilege_id + ' names an unknown purchase.');
    if (!t.before(h.valid_from, h.valid_until)) bad('License ' + h.privilege_id + ' has an empty validity.');
  }
  unique(data.cards, 'card_id', 'card');
  for (const c of data.cards) {
    if (!members.has(c.member_id)) bad('Card ' + c.card_id + ' names an unknown member.');
    if (c.purchase_id && !purchases.has(c.purchase_id)) bad('Card ' + c.card_id + ' names an unknown purchase.');
    const ids = new Set();
    const usableFrom = c.delivery.state === 'in_mail' ? null : (c.delivery.delivered_at && t.before(c.valid_from, c.delivery.delivered_at) ? c.delivery.delivered_at : c.valid_from);
    for (const e of c.entries) {
      if (ids.has(e.entry_id)) bad('Duplicate entry ' + e.entry_id + '.');
      ids.add(e.entry_id);
      if (e.corrects && !ids.has(e.corrects)) bad('Correction ' + e.entry_id + ' points to an unknown earlier entry.');
      if (t.before(now, e.recorded_at)) bad('Entry ' + e.entry_id + ' is recorded after the clock.');
      // No catch entry on a card that was not usable that day.
      if (!usableFrom || t.before(e.recorded_at, usableFrom)) bad('Entry ' + e.entry_id + ' was recorded before card ' + c.card_id + ' was usable.');
      if (e.date < t.localDate(c.valid_from) || e.date >= t.localDate(c.valid_until)) bad('Entry ' + e.entry_id + ' falls outside card ' + c.card_id + "'s validity.");
      if (!c.covers.includes(e.species)) bad('Entry ' + e.entry_id + ' names a species card ' + c.card_id + ' does not cover.');
    }
    if (c.report && c.entries.some(e => t.before(c.report.submitted_at, e.recorded_at))) bad('Card ' + c.card_id + ' has entries after its report.');
  }
  unique(data.trips, 'trip_id', 'trip');
  for (const x of data.trips) {
    if (!waters.has(x.water_id) || x.member_ids.some(id => !members.has(id))) bad('Trip ' + x.trip_id + ' names an unknown water or person.');
    if (t.before(now, x.created_at)) bad('Trip ' + x.trip_id + ' is created after the clock.');
  }
  unique(data.alerts, 'subscription_id', 'alert');
  for (const a of data.alerts) if (a.waters.some(w => !waters.has(w))) bad('Alert ' + a.subscription_id + ' names an unknown water.');
  unique(data.notifications, 'notification_id', 'notification');
  for (const item of data.cart.items) if (!members.has(item.member_id) || !productIds.has(item.product_id)) bad('Cart item names an unknown member or product.');
}
// Business records Core counts, and their IDs (the same list, so counts agree).
const KEYS = [['members', 'member_id'], ['purchases', 'purchase_id'], ['privileges', 'privilege_id'], ['cards', 'card_id'], ['trips', 'trip_id'],
  ['alerts', 'subscription_id'], ['notifications', 'notification_id']];
function records(data) { return KEYS.flatMap(([k]) => data[k]); }
function objects(data) { return KEYS.flatMap(([k, id]) => data[k].map(x => x[id])); }
module.exports = {validateSeed, records, objects, references: () => []};
