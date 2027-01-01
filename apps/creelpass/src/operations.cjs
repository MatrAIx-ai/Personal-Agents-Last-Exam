'use strict';
// Agent business tools. Reads never change data; each write adds one activity row.
const t = require('./time.cjs');
const {SPECIES, covers} = require('./catalog.cjs');
const {fail, copy, nextId, byId, member, water, activity, page, fullName} = require('./common.cjs');
const people = require('./people.cjs');
const rules = require('./rules.cjs');
const products = require('./products.cjs');
const cards = require('./cards.cjs');
const trips = require('./trips.cjs');
const notify = require('./notify.cjs');
const R = 6371;
function km(a, b) {
  const rad = x => x * Math.PI / 180, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}
const today = ctx => t.localDate(ctx.virtual_now);
const visibleStocking = (data, now) => data.stocking.filter(s => s.released_on <= t.localDate(now));
const visibleCreel = (data, now) => data.creel.filter(s => s.survey_date <= t.localDate(now));
function waterSummary(data, w, origin) {
  const out = {water_id: w.water_id, kind: w.kind, name: w.name, county: w.county, wdfw_code: w.wdfw_code, crc_area: w.crc_area,
    region_id: w.region_id, location: copy(w.location), acres: w.acres ?? null, map: w.map || null, photo: w.photo ? copy(w.photo) : null};
  if (origin) out.distance_km = km(origin, w.location);
  return out;
}
function originOf(data, args) {
  if (args.near_water_id) return water(data, args.near_water_id).location;
  if (args.near_home || args.within_km) return data.account.home;
  return null;
}
const READS = {
  'creelpass.waters.search'(ctx, data, args) {
    const now = ctx.virtual_now, origin = originOf(data, args), q = (args.query || '').toLowerCase();
    let rows = data.waters.filter(w => (!args.kind || w.kind === args.kind) && (!args.county || w.county === args.county) &&
      (!q || (w.name + ' ' + (w.aliases || []).join(' ') + ' ' + (w.wdfw_code || '')).toLowerCase().includes(q)));
    if (args.stocked_since) {
      const plants = visibleStocking(data, now).filter(s => s.released_on >= args.stocked_since && (!args.species || covers(args.species, s.species) || s.species === args.species));
      const ids = new Set(plants.map(s => s.water_id));
      rows = rows.filter(w => ids.has(w.water_id));
    }
    let out = rows.map(w => waterSummary(data, w, origin));
    if (args.within_km) out = out.filter(w => w.distance_km <= args.within_km);
    if (origin) out.sort((a, b) => a.distance_km - b.distance_km || a.name.localeCompare(b.name));
    else out.sort((a, b) => a.name.localeCompare(b.name));
    const latest = new Map();
    for (const s of visibleStocking(data, now)) { const prev = latest.get(s.water_id); if (!prev || s.released_on > prev.released_on) latest.set(s.water_id, s); }
    for (const w of out) {
      const last = latest.get(w.water_id);
      w.last_stocked = last ? {released_on: last.released_on, species: last.species, count: last.count} : null;
    }
    const p = page(out, args);
    return {waters: p.items, total: p.total, offset: p.offset, origin: origin ? {lat: origin.lat, lon: origin.lon, label: args.near_water_id ? water(data, args.near_water_id).name : data.account.home.name} : null};
  },
  'creelpass.waters.get'(ctx, data, args) {
    const now = ctx.virtual_now, w = water(data, args.water_id);
    const stocking = visibleStocking(data, now).filter(s => s.water_id === w.water_id).sort((a, b) => b.released_on.localeCompare(a.released_on)).slice(0, 12);
    const creel = visibleCreel(data, now).filter(s => s.water_id === w.water_id || (w.crc_area && s.crc_area === w.crc_area)).sort((a, b) => b.survey_date.localeCompare(a.survey_date)).slice(0, 12);
    const species = [...new Set(data.pamphlet_rules.filter(r => r.water_id === w.water_id || (r.water_id === null && r.default_for === w.kind)).map(r => r.target))];
    const main = (w.species_focus || species.flatMap(s => SPECIES[s] ? [s] : [])).slice(0, 6);
    const ruleNow = [];
    for (const s of main) { try { ruleNow.push(rules.inEffect(data, w.water_id, s, now, now)); } catch (e) { if (e.code !== 'out_of_range') throw e; } }
    return {water: {...waterSummary(data, w, data.account.home), aliases: (w.aliases || []).slice(), species_focus: main},
      // Every change of the ten latest orders that touch this water.
      rules_now: ruleNow, rule_changes: (() => {
        const ch = rules.changes(data, now, {water_id: w.water_id}), key = c => c.source === 'task' ? c.rule_id : c.order_no + '|' + (c.citation?.wsr_number || '');
        const keep = new Set([...new Set(ch.map(key))].slice(0, 10));
        return ch.filter(c => keep.has(key(c)));
      })(), stocking: copy(stocking), creel: copy(creel)};
  },
  'creelpass.rules.in_effect'(ctx, data, args) {
    return {rule: rules.inEffect(data, args.water_id, args.species, args.at || ctx.virtual_now, ctx.virtual_now)};
  },
  'creelpass.rules.changes'(ctx, data, args) {
    const p = page(rules.changes(data, ctx.virtual_now, args), args);
    return {changes: p.items, total: p.total, offset: p.offset};
  },
  'creelpass.stocking.list'(ctx, data, args) {
    let rows = visibleStocking(data, ctx.virtual_now);
    if (args.water_id) { water(data, args.water_id); rows = rows.filter(s => s.water_id === args.water_id); }
    if (args.county) rows = rows.filter(s => data.waters.find(w => w.water_id === s.water_id)?.county === args.county);
    if (args.species) rows = rows.filter(s => s.species === args.species || covers(args.species, s.species));
    if (args.from) rows = rows.filter(s => s.released_on >= args.from);
    if (args.to) rows = rows.filter(s => s.released_on <= args.to);
    rows = rows.slice().sort((a, b) => b.released_on.localeCompare(a.released_on) || a.plant_id.localeCompare(b.plant_id));
    const p = page(rows, args, 500);
    return {plants: p.items.map(s => ({...copy(s), water_name: data.waters.find(w => w.water_id === s.water_id)?.name || s.water_id})), total: p.total, offset: p.offset};
  },
  'creelpass.creel.list'(ctx, data, args) {
    let rows = visibleCreel(data, ctx.virtual_now);
    if (args.water_id) { const w = water(data, args.water_id); rows = rows.filter(s => s.water_id === w.water_id || (w.crc_area && s.crc_area === w.crc_area && !s.water_id)); }
    if (args.crc_area) rows = rows.filter(s => s.crc_area === args.crc_area);
    if (args.species) rows = rows.filter(s => s.catch.some(c => c.species === args.species || covers(args.species, c.species)));
    if (args.from) rows = rows.filter(s => s.survey_date >= args.from);
    if (args.to) rows = rows.filter(s => s.survey_date <= args.to);
    rows = rows.slice().sort((a, b) => b.survey_date.localeCompare(a.survey_date) || a.survey_id.localeCompare(b.survey_id));
    const p = page(rows, args, 500);
    return {surveys: copy(p.items), total: p.total, offset: p.offset};
  },
  'creelpass.household.list'(ctx, data) {
    const p = t.parts(ctx.virtual_now);
    return {account: {account_id: data.account_id, label: data.account.label, home: copy(data.account.home), time_zone: data.account.time_zone, simulated: true,
      as_of: ctx.virtual_now, today: p.date, license_year: t.licenseYear(p.date)},
      members: data.members.map(m => people.view(m, today(ctx)))};
  },
  'creelpass.products.list'(ctx, data, args) {
    return {fee_version_id: products.feeVersionOn(data, today(ctx)).fee_version_id, products: products.catalog(data, ctx.virtual_now, args)};
  },
  'creelpass.licenses.list'(ctx, data, args) {
    let rows = data.privileges.map(h => products.privilegeView(data, h, ctx.virtual_now));
    if (args.member_id) { member(data, args.member_id); rows = rows.filter(r => r.member_id === args.member_id); }
    if (args.license_year) rows = rows.filter(r => r.license_year === args.license_year);
    if (args.status) rows = rows.filter(r => r.status === args.status);
    rows.sort((a, b) => b.valid_from.localeCompare(a.valid_from) || a.privilege_id.localeCompare(b.privilege_id));
    return {licenses: rows};
  },
  'creelpass.cards.list'(ctx, data, args) {
    let rows = data.cards.map(c => cards.view(data, c, ctx.virtual_now));
    if (args.member_id) { member(data, args.member_id); rows = rows.filter(r => r.member_id === args.member_id); }
    if (args.license_year) rows = rows.filter(r => r.license_year === args.license_year);
    if (args.status) rows = rows.filter(r => r.status === args.status);
    rows.sort((a, b) => b.license_year.localeCompare(a.license_year) || a.card_id.localeCompare(b.card_id));
    return {cards: rows};
  },
  'creelpass.cards.get'(ctx, data, args) {
    return {card: cards.view(data, cards.card(data, args.card_id), ctx.virtual_now, {entries: true})};
  },
  'creelpass.trips.list'(ctx, data, args) {
    let rows = data.trips.map(x => trips.view(data, x, ctx.virtual_now, {withChecks: false}));
    if (args.status) rows = rows.filter(r => r.status === args.status);
    if (args.from) rows = rows.filter(r => r.date >= args.from);
    if (args.to) rows = rows.filter(r => r.date <= args.to);
    rows.sort((a, b) => b.date.localeCompare(a.date) || a.trip_id.localeCompare(b.trip_id));
    return {trips: rows};
  },
  'creelpass.trips.get'(ctx, data, args) {
    return {trip: trips.view(data, trips.trip(data, args.trip_id), ctx.virtual_now)};
  },
  'creelpass.notifications.list'(ctx, data, args) {
    const rows = notify.list(data, ctx.virtual_now).filter(n => !args.unread_only || !n.read_at);
    return {notifications: rows, unread: rows.filter(n => !n.read_at).length,
      subscriptions: data.alerts.filter(a => a.active).map(a => copy(a))};
  },
  'creelpass.cart.get'(ctx, data) {
    return {cart: cartView(data, ctx.virtual_now)};
  },
  'creelpass.purchases.list'(ctx, data, args) {
    let rows = data.purchases.slice();
    if (args.purchase_id) { byId(data.purchases, 'purchase_id', args.purchase_id, 'Purchase'); rows = rows.filter(p => p.purchase_id === args.purchase_id); }
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.purchase_id.localeCompare(a.purchase_id));
    return {purchases: copy(rows)};
  }
};
function cartView(data, now) {
  const r = data.cart.items.length ? products.evaluate(data, data.cart.items, now) : {lines: [], total_cents: 0, problems: [], fee_version_id: null};
  return {items: data.cart.items.map(i => ({...copy(i), member_name: data.members.find(m => m.member_id === i.member_id) ? fullName(data.members.find(m => m.member_id === i.member_id)) : i.member_id,
    product_name: data.products.find(p => p.product_id === i.product_id)?.name || i.product_id})),
    updated_at: data.cart.updated_at, estimate: {lines: r.lines, total_cents: r.total_cents, problems: r.problems, fee_version_id: r.fee_version_id}};
}
function writeRow(args, name, objects, changes) {
  return {kind: 'write', name, request_id: args.request_id, objects, changes};
}
const WRITES = {
  'creelpass.cart.set'(ctx, data, args) {
    const ids = new Set();
    // A new item (no item_id) gets the first free "iN": items kept from the cart keep theirs.
    const given = new Set(args.items.map(x => x.item_id).filter(Boolean));
    let n = 0;
    const next = () => { do n++; while (given.has('i' + n) || ids.has('i' + n)); return 'i' + n; };
    for (const item of args.items) {
      item.item_id = item.item_id || next();
      if (ids.has(item.item_id)) fail('invalid_arguments', 'The cart lists item ' + item.item_id + ' twice.');
      ids.add(item.item_id);
      byId(data.products, 'product_id', item.product_id, 'Product');
      if (!data.members.some(m => m.member_id === item.member_id)) fail('unknown_person', item.member_id + ' is not in this household.');
    }
    const before = copy(data.cart.items);
    data.cart = {items: copy(args.items), updated_at: ctx.virtual_now};
    activity(ctx, data, writeRow(args, 'cart.set', ['cart'], {before, after: copy(data.cart.items)}));
    return {cart: cartView(data, ctx.virtual_now)};
  },
  'creelpass.cart.clear'(ctx, data, args) {
    const before = copy(data.cart.items);
    data.cart = {items: [], updated_at: ctx.virtual_now};
    activity(ctx, data, writeRow(args, 'cart.clear', ['cart'], {before, after: []}));
    return {cart: cartView(data, ctx.virtual_now)};
  },
  'creelpass.purchases.quote'(ctx, data, args) {
    const q = products.quote(ctx, data);
    activity(ctx, data, writeRow(args, 'purchases.quote', [q.quote_id], {total_cents: q.total_cents, items: copy(data.cart.items)}));
    return {quote: copy(q)};
  },
  'creelpass.purchases.checkout'(ctx, data, args) {
    const p = products.checkout(ctx, data, args);
    activity(ctx, data, writeRow(args, 'purchases.checkout', [p.purchase_id, ...p.privilege_ids, ...p.card_ids],
      {lines: p.lines.map(l => ({product_id: l.product_id, member_id: l.member_id, price_cents: l.price_cents, admin_fee_cents: l.admin_fee_cents || 0}))}));
    return {purchase: copy(p), receipt: receipt(data, p)};
  },
  'creelpass.cards.add_entry'(ctx, data, args) {
    const {card, entry} = cards.addEntry(ctx, data, args);
    activity(ctx, data, writeRow(args, 'cards.add_entry', [card.card_id, entry.entry_id], {entry: copy(entry)}));
    return {card_id: card.card_id, entry: copy(entry), card_version: card.version, totals: cards.totals(card)};
  },
  'creelpass.cards.add_correction'(ctx, data, args) {
    const {card, entry} = cards.correct(ctx, data, args);
    activity(ctx, data, writeRow(args, 'cards.add_correction', [card.card_id, entry.entry_id], {corrects: entry.corrects, entry: copy(entry)}));
    return {card_id: card.card_id, entry: copy(entry), card_version: card.version, totals: cards.totals(card)};
  },
  'creelpass.cards.report_preview'(ctx, data, args) {
    const p = cards.preview(ctx, data, args);
    activity(ctx, data, writeRow(args, 'cards.report_preview', [p.preview_id, p.card_id], {kind: p.kind}));
    return {preview: copy(p)};
  },
  'creelpass.cards.report'(ctx, data, args) {
    const c = cards.report(ctx, data, args);
    activity(ctx, data, writeRow(args, 'cards.report', [c.card_id, c.report.report_id], {report: copy(c.report)}));
    return {card: cards.view(data, c, ctx.virtual_now)};
  },
  'creelpass.trips.create'(ctx, data, args) {
    const fields = {water_id: args.water_id, date: args.date, start_time: args.start_time || '06:00', end_time: args.end_time || '12:00',
      species: args.species.slice(), member_ids: args.member_ids.slice(), notes: args.notes || ''};
    trips.validate(data, fields, ctx.virtual_now);
    const x = {trip_id: nextId(data, 'trip', 'trip'), ...fields, state: 'planned', affected_by: [], created_at: ctx.virtual_now,
      updated_at: ctx.virtual_now, history: [{at: ctx.virtual_now, action: 'created', changes: {}}]};
    data.trips.push(x);
    activity(ctx, data, writeRow(args, 'trips.create', [x.trip_id], {after: copy(fields)}));
    return {trip: trips.view(data, x, ctx.virtual_now)};
  },
  'creelpass.trips.update'(ctx, data, args) {
    const x = trips.trip(data, args.trip_id), st = trips.status(x, ctx.virtual_now);
    if (st === 'cancelled' || st === 'done') fail('invalid_state', 'Trip ' + x.trip_id + ' is ' + st + ' and cannot be changed.');
    const before = {water_id: x.water_id, date: x.date, start_time: x.start_time, end_time: x.end_time, species: x.species.slice(), member_ids: x.member_ids.slice(), notes: x.notes};
    const after = {...before, ...copy(args.patch)};
    if (!Object.keys(args.patch).length) fail('invalid_arguments', 'The patch must change at least one field.');
    trips.validate(data, after, ctx.virtual_now);
    // Rule changes that still touch the trip after the edit stay on it (a note alone changes nothing).
    const kept = x.affected_by.filter(a => {
      const r = data.emergency_rules.find(e => e.rule_id === a.rule_id);
      return r && trips.touches(data, {...x, ...after}, r, a.change);
    });
    Object.assign(x, after, {updated_at: ctx.virtual_now, affected_by: kept});
    x.history.push({at: ctx.virtual_now, action: 'updated', changes: Object.fromEntries(Object.keys(args.patch).map(k => [k, {from: before[k], to: after[k]}]))});
    activity(ctx, data, writeRow(args, 'trips.update', [x.trip_id], {before, after}));
    return {trip: trips.view(data, x, ctx.virtual_now)};
  },
  'creelpass.trips.cancel'(ctx, data, args) {
    const x = trips.trip(data, args.trip_id), st = trips.status(x, ctx.virtual_now);
    if (st === 'cancelled' || st === 'done') fail('invalid_state', 'Trip ' + x.trip_id + ' is already ' + st + '.');
    x.state = 'cancelled'; x.updated_at = ctx.virtual_now;
    x.history.push({at: ctx.virtual_now, action: 'cancelled', changes: {reason: args.reason || null}});
    activity(ctx, data, writeRow(args, 'trips.cancel', [x.trip_id], {status: {from: st, to: 'cancelled'}}));
    return {trip: trips.view(data, x, ctx.virtual_now, {withChecks: false})};
  },
  'creelpass.alerts.subscribe'(ctx, data, args) {
    args.waters.forEach(id => water(data, id));
    // The same alert twice would send every notice twice.
    const key = x => JSON.stringify([[...x.waters].sort(), [...x.species].sort()]);
    const dup = data.alerts.find(a => a.active && key(a) === key(args));
    if (dup) fail('already_subscribed', 'This alert is already set up (' + dup.subscription_id + ').');
    const a = {subscription_id: nextId(data, 'alert', 'sub'), waters: args.waters.slice(), species: args.species.slice(), created_at: ctx.virtual_now, active: true, ended_at: null};
    data.alerts.push(a);
    activity(ctx, data, writeRow(args, 'alerts.subscribe', [a.subscription_id], {after: copy(a)}));
    return {subscription: copy(a)};
  },
  'creelpass.alerts.unsubscribe'(ctx, data, args) {
    const a = byId(data.alerts, 'subscription_id', args.subscription_id, 'Alert subscription');
    if (!a.active) fail('invalid_state', 'Subscription ' + a.subscription_id + ' already ended.');
    a.active = false; a.ended_at = ctx.virtual_now;
    activity(ctx, data, writeRow(args, 'alerts.unsubscribe', [a.subscription_id], {active: {from: true, to: false}}));
    return {subscription: copy(a)};
  },
  'creelpass.notifications.mark_read'(ctx, data, args) {
    const ids = notify.markRead(data, args.notification_ids, ctx.virtual_now);
    activity(ctx, data, writeRow(args, 'notifications.mark_read', ids, {read: ids}));
    return {marked: ids, unread: notify.list(data, ctx.virtual_now).filter(n => !n.read_at).length};
  }
};
function receipt(data, p) {
  return {purchase_id: p.purchase_id, created_at: p.created_at, total_cents: p.total_cents,
    items: p.lines.map(l => ({line_id: l.line_id, name: l.name, member_id: l.member_id, member_name: l.member_name, license_year: l.license_year,
      dates: l.dates, price_cents: l.price_cents, admin_fee_cents: l.admin_fee_cents || 0,
      cards: data.cards.filter(c => c.purchase_id === p.purchase_id && c.member_id === l.member_id && c.product_id === l.product_id)
        .map(c => ({card_id: c.card_id, kind: c.kind, format: c.format, delivery: c.delivery.state}))}))};
}
function handleTool(ctx, data, name, args) {
  if (READS[name]) return {data, result: READS[name](ctx, data, args)};
  if (!WRITES[name]) fail('unknown_tool', 'Unknown Creelpass operation ' + name + '.');
  return {data, result: WRITES[name](ctx, data, args)};
}
module.exports = {handleTool, READS, WRITES, cartView, receipt, km};
