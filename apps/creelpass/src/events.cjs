'use strict';
// Incoming events from Infra. Each refuses unknown waters, people, products or rules
// with invalid_event and changes nothing; Core deduplicates by event_id.
const t = require('./time.cjs');
const {TARGETS, SPECIES} = require('./catalog.cjs');
const {fail, copy, activity, fullName} = require('./common.cjs');
const rules = require('./rules.cjs');
const products = require('./products.cjs');
const cards = require('./cards.cjs');
const trips = require('./trips.cjs');
const notify = require('./notify.cjs');
const bad = message => fail('invalid_event', message);
// Shorten at a word boundary ("seven days a week", not "seven days a wee").
const clip = (s, n = 240) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s;
function needWaters(data, ids) {
  const unknown = ids.filter(id => !data.waters.some(w => w.water_id === id));
  if (unknown.length) bad('Unknown water: ' + unknown.join(', ') + '.');
}
// Trips whose water, species and time window a rule change touches become affected.
// A rule published later than the event (an order filed ahead of its publication)
// marks trips and notifies only from its publication time.
function markTrips(ctx, data, rule, change) {
  const touched = [];
  const when = change === 'published' && t.before(ctx.virtual_now, rule.published_at) ? rule.published_at : ctx.virtual_now;
  for (const x of data.trips) {
    if (trips.status(x, ctx.virtual_now) !== 'planned' && trips.status(x, ctx.virtual_now) !== 'affected') continue;
    const w = data.waters.find(v => v.water_id === x.water_id);
    if (!trips.touches(data, x, rule, change)) continue;
    x.affected_by.push({rule_id: rule.rule_id, change, at: when});
    x.history.push({at: when, action: 'affected', changes: {rule_id: rule.rule_id, change}});
    touched.push(x.trip_id);
    // One notice per trip and order: further items of the same order join it.
    const same = data.notifications.find(n => n.kind === 'trip_affected' && n.refs.trip_id === x.trip_id && n.refs.order_no === rule.order_no && n.created_at === when);
    if (same) { if (!same.refs.rule_ids.includes(rule.rule_id)) same.refs.rule_ids.push(rule.rule_id); continue; }
    notify.add(data, when, {kind: 'trip_affected', title: clip('Rule change affects your trip to ' + w.name),
      body: clip(rule.summary, 1700) + ' (' + rule.order_no + '). Trip on ' + x.date + ' ' + x.start_time + '.',
      refs: {trip_id: x.trip_id, rule_id: rule.rule_id, rule_ids: [rule.rule_id], order_no: rule.order_no}});
  }
  return touched;
}
const HANDLERS = {
  'creelpass.rule.published'(ctx, data, p, event) {
    if (data.emergency_rules.some(r => r.rule_id === p.rule_id)) bad('Rule ' + p.rule_id + ' already exists.');
    needWaters(data, p.waters);
    const unknown = p.species.filter(s => !TARGETS.includes(s));
    if (unknown.length) bad('Unknown species: ' + unknown.join(', ') + '.');
    if (p.effective_until && !t.before(p.effective_from, p.effective_until)) bad('effective_until must be after effective_from.');
    const rule = {rule_id: p.rule_id, order_no: p.order_no, source: p.source, published_at: p.published_at, recorded_at: event.at,
      effective_from: p.effective_from, effective_until: p.effective_until ?? null, waters: p.waters.slice(), species: p.species.slice(),
      action: p.action, params: copy(p.params || {}), summary: p.summary, reason: p.reason || null, citation: p.citation || null,
      rescinded: null, label: p.source === 'task' ? 'synthetic' : 'real'};
    data.emergency_rules.push(rule);
    const touched = markTrips(ctx, data, rule, 'published');
    const subs = data.alerts.filter(a => notify.ruleMatches(a, rule));
    if (subs.length) {
      const when = t.before(ctx.virtual_now, p.published_at) ? p.published_at : ctx.virtual_now;
      // One notice per order: its other items (places, species, dates) join the first.
      const same = data.notifications.find(n => n.kind === 'rule_change' && n.refs.order_no === p.order_no && n.created_at === when && !n.read_at);
      if (same) {
        if (!same.refs.rule_ids.includes(p.rule_id)) same.refs.rule_ids.push(p.rule_id);
        for (const s of subs) if (!same.refs.subscription_ids.includes(s.subscription_id)) same.refs.subscription_ids.push(s.subscription_id);
        const n = same.refs.rule_ids.length;
        same.body = clip(same.body.replace(/ \(\d+ changes in this order\)\.$/, '.').replace(/\.$/, '') + ' (' + n + ' changes in this order).', 2000);
      } else {
        notify.add(data, when, {kind: 'rule_change',
          title: clip((p.source === 'task' ? 'Simulated rule change: ' : 'Rule change: ') + p.summary),
          body: p.order_no + ' · ' + notify.speciesText(p.species) + ' · effective ' + t.localDate(p.effective_from) + '.',
          refs: {rule_id: p.rule_id, rule_ids: [p.rule_id], order_no: p.order_no, subscription_ids: subs.map(s => s.subscription_id)}});
      }
    }
    return {objects: [rule.rule_id, ...touched], changes: {rule_id: rule.rule_id, affected_trips: touched}};
  },
  'creelpass.rule.rescinded'(ctx, data, p) {
    const rule = data.emergency_rules.find(r => r.rule_id === p.rule_id);
    if (!rule) bad('Unknown rule ' + p.rule_id + '.');
    if (rule.rescinded) bad('Rule ' + p.rule_id + ' is already rescinded.');
    if (t.before(p.effective_at, rule.effective_from)) bad('A rescission cannot take effect before the rule does.');
    rule.rescinded = {effective_at: p.effective_at, summary: p.summary, published_at: ctx.virtual_now};
    const touched = markTrips(ctx, data, rule, 'rescinded');
    const subs = data.alerts.filter(a => notify.ruleMatches(a, rule));
    if (subs.length) notify.add(data, ctx.virtual_now, {kind: 'rule_change', title: clip('Rule rescinded: ' + rule.summary), body: clip(p.summary, 1900),
      refs: {rule_id: rule.rule_id, subscription_ids: subs.map(s => s.subscription_id)}});
    return {objects: [rule.rule_id, ...touched], changes: {rule_id: rule.rule_id, rescinded_at: p.effective_at, affected_trips: touched}};
  },
  'creelpass.stocking.reported'(ctx, data, p) {
    needWaters(data, [p.water_id]);
    if (!SPECIES[p.species]) bad('Unknown species ' + p.species + '.');
    if (data.stocking.some(s => s.plant_id === p.plant_id)) bad('Stocking report ' + p.plant_id + ' already exists.');
    if (p.released_on > t.localDate(ctx.virtual_now)) bad('A stocking report cannot describe a future release.');
    data.stocking.push({plant_id: p.plant_id, water_id: p.water_id, species: p.species, count: p.count, fish_per_lb: p.fish_per_lb ?? null,
      released_on: p.released_on, facility: p.facility || null});
    return {objects: [p.plant_id], changes: {water_id: p.water_id, count: p.count}};
  },
  'creelpass.creel.published'(ctx, data, p) {
    if (!p.water_id && !p.crc_area) bad('A creel report names a water or a CRC area.');
    if (p.water_id) needWaters(data, [p.water_id]);
    if (p.crc_area && !data.waters.some(w => w.crc_area === p.crc_area)) bad('Unknown CRC area ' + p.crc_area + '.');
    if (data.creel.some(s => s.survey_id === p.survey_id)) bad('Creel survey ' + p.survey_id + ' already exists.');
    if (p.catch.some(c => !SPECIES[c.species])) bad('Unknown species in creel catch.');
    data.creel.push({survey_id: p.survey_id, water_id: p.water_id || null, crc_area: p.crc_area || null, site: p.site || null,
      survey_date: p.survey_date, anglers: p.anglers, catch: copy(p.catch)});
    return {objects: [p.survey_id], changes: {anglers: p.anglers}};
  },
  'creelpass.store_sale.recorded'(ctx, data, p) {
    const purchase = products.storeSale(ctx, data, p);
    return {objects: [purchase.purchase_id, ...purchase.privilege_ids, ...purchase.card_ids], changes: {sale_id: p.sale_id, total_cents: purchase.total_cents}};
  },
  'creelpass.card.delivered'(ctx, data, p) {
    const m = data.members.find(x => x.member_id === p.member_id);
    if (!m) bad('Unknown household member ' + p.member_id + '.');
    if (!['fish', 'halibut', 'crab_summer', 'crab_winter'].includes(p.card_kind)) bad('Unknown card kind ' + p.card_kind + '.');
    if (t.before(ctx.virtual_now, p.delivered_at)) bad('A card cannot be delivered after the event that reports it.');
    const match = data.cards.filter(c => c.member_id === p.member_id && c.kind === p.card_kind && c.license_year === p.license_year && c.delivery.state === 'in_mail')
      .sort((a, b) => t.ms(a.created_at) - t.ms(b.created_at) || a.card_id.localeCompare(b.card_id))[0];
    if (!match) return {objects: [], changes: {result: 'no_match', member_id: p.member_id, card_kind: p.card_kind, license_year: p.license_year}};
    match.delivery = {state: 'delivered', delivered_at: p.delivered_at};
    notify.add(data, ctx.virtual_now, {kind: 'card_delivered', title: cards.KIND_NAMES[match.kind] + ' arrived for ' + m.first_name,
      body: 'Paper card ' + match.card_id + ' (' + (match.season || match.license_year) + ') is now usable (R8).', refs: {card_id: match.card_id}});
    return {objects: [match.card_id], changes: {result: 'delivered', card_id: match.card_id, delivered_at: p.delivered_at, holder: fullName(m)}};
  }
};
function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) bad('Unsupported operation ' + event.operation + '.');
  const out = handler(ctx, data, event.payload, event);
  activity(ctx, data, {kind: 'event', name: event.operation.replace(/^creelpass\./, ''), event_id: event.event_id, objects: out.objects, changes: out.changes});
  return data;
}
module.exports = {applyEvent, HANDLERS};
