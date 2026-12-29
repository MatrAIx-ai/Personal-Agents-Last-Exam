'use strict';
// Products, eligibility, prices and purchases (W2; R1-R4, R7, R8).
const t = require('./time.cjs');
const people = require('./people.cjs');
const cards = require('./cards.cjs');
const {fail, copy, nextId, byId, member, product, fullName} = require('./common.cjs');
const ADMIN_FEE_CENTS = 1000;
function feeVersionOn(data, date) {
  const v = data.fee_versions.find(f => (!f.effective_from || f.effective_from <= date) && (!f.effective_until || date <= f.effective_until));
  if (!v) fail('out_of_range', 'No published fee version covers ' + date + '.');
  return v;
}
const onSale = (p, date) => (!p.available_from || p.available_from <= date) && (!p.available_until || date <= p.available_until);
function priceRow(fv, p, item) {
  const row = fv.prices[p.product_id];
  if (!row) return null;
  return row.days ? row.days[String(item.dates ? item.dates.length : 0)] || null : row;
}
// Licenses held or being bought: {member_id, product_id, license_year, dates}.
const heldPrivileges = (data, memberId) => data.privileges.filter(p => p.member_id === memberId);
const overlaps = (a, b) => a.some(d => b.includes(d));
function resolveYear(item, today) {
  const current = t.licenseYear(today);
  if (!item.license_year) return current;
  const next = Number(current.slice(0, 4)) + 1, nextYear = next + '-' + t.pad((next + 1) % 100);
  if (item.license_year === current) return current;
  if (item.license_year === nextYear && today.slice(5) >= '03-01' && today.slice(5) < '04-01') return nextYear;
  fail('not_eligible', 'License year ' + item.license_year + ' is not on sale on ' + today + '; the current license year is ' + current + ' (R2).');
}
function dayRange(item, p, today) {
  if (p.term !== 'short_term') return null;
  const days = item.dates || [];
  const bad = msg => fail('invalid_day_range', p.name + ': ' + msg + ' (R1).');
  if (days.length < 1 || days.length > 3) bad('choose 1 to 3 consecutive days');
  days.forEach((d, i) => { if (!t.isDate(d)) bad(d + ' is not a date'); if (i && t.addDays(days[i - 1], 1) !== d) bad('the days must be consecutive'); });
  if (days[0] < today) bad('the first day is in the past');
  if (t.licenseYear(days[0]) !== t.licenseYear(days[days.length - 1])) bad('the days must fall in one license year');
  return days;
}
// Evaluate one cart at `now`: per-item problems and priced lines. Problems never
// partly commit; checkout and store sales refuse a cart with any problem.
function evaluate(data, items, now) {
  const today = t.localDate(now), fv = feeVersionOn(data, today), problems = [], lines = [];
  const planned = [];
  const problem = (item, code, message) => problems.push({item_id: item.item_id, code, message});
  const resolved = items.map(item => {
    try {
      const p = product(data, item.product_id), m = member(data, item.member_id);
      const year = p.term === 'short_term' && item.dates?.length ? t.licenseYear(item.dates[0]) : resolveYear(item, today);
      const dates = dayRange(item, p, today);
      return {item, p, m, year, dates};
    } catch (e) { problem(item, e.code || 'invalid_arguments', e.message); return null; }
  });
  for (const r of resolved.filter(Boolean)) {
    const {item, p, m, year, dates} = r, cls = people.classOn(m, today), who = fullName(m);
    const fail1 = (code, message) => { problem(item, code, message); r.bad = true; };
    if (!onSale(p, today)) fail1('not_eligible', p.name + ' is not sold on ' + today + ' (R3).');
    else if (!p.classes.includes(cls)) {
      fail1('not_eligible', who + ' (' + people.CLASS_NAMES[cls] + ', age ' + t.ageOn(m.date_of_birth, today) + ') cannot buy ' + p.name + (cls === 'youth' && p.kind === 'license' ? '; no license is needed under ' + people.youthLimit(today) + ' (R1).' : ' (R1, R2).'));
    }
    const needsCard = !!(p.includes_card || p.card_kind);
    if (!r.bad && needsCard && !item.card_format) fail1('card_format_required', p.name + ' for ' + who + ' carries a catch record card; choose card_format electronic or paper.');
    if (!r.bad && item.card_format === 'electronic' && year < cards.ELECTRONIC_FROM) {
      fail1('format_not_offered', 'Electronic catch record cards start with the ' + cards.ELECTRONIC_FROM + ' license year (summer 2026 for crab); ' + year + ' cards are paper (R8).');
    }
    if (r.bad) continue;
    const row = priceRow(fv, p, item);
    const price = row ? row[cls] : null;
    if (price === null || price === undefined) { fail1('not_eligible', p.name + ' has no ' + people.CLASS_NAMES[cls] + ' price in fee version ' + fv.fee_version_id + ' (R3).'); continue; }
    r.cls = cls; r.price = price; r.row = row;
    planned.push({member_id: m.member_id, product_id: p.product_id, license_year: year, dates: dates || null, item_id: item.item_id});
  }
  const holds = (memberId, ids, year, dates, selfId) => heldPrivileges(data, memberId).some(h => ids.includes(h.product_id) && h.license_year === year &&
      (!dates || !h.dates || overlaps(h.dates, dates))) ||
    planned.some(x => x.member_id === memberId && x.item_id !== selfId && ids.includes(x.product_id) && x.license_year === year && (!dates || !x.dates || overlaps(x.dates, dates)));
  const fishCards = new Map();
  for (const r of resolved.filter(x => x && !x.bad)) {
    const {item, p, m, year, dates, cls} = r, who = fullName(m);
    // Duplicate: the same privilege for the same person and year (or overlapping days).
    const dupHeld = heldPrivileges(data, m.member_id).some(h => h.product_id === p.product_id && h.license_year === year && (!dates || overlaps(h.dates || [], dates)));
    const dupCart = planned.some(x => x.item_id !== item.item_id && x.member_id === m.member_id && x.product_id === p.product_id && x.license_year === year &&
      (!dates || overlaps(x.dates || [], dates)) && items.findIndex(i => i.item_id === x.item_id) < items.findIndex(i => i.item_id === item.item_id));
    if (p.kind !== 'card' && (dupHeld || dupCart)) { problem(item, 'duplicate_privilege', who + ' already ' + (dupHeld ? 'holds' : 'has in the cart') + ' ' + p.name + ' for ' + year + '.'); r.bad = true; continue; }
    if (p.kind === 'card' && p.card_kind !== 'fish') {
      const has = data.cards.some(c => c.member_id === m.member_id && c.kind === p.card_kind && c.license_year === year) || dupCart;
      if (has) { problem(item, 'duplicate_privilege', who + ' already has a ' + cards.KIND_NAMES[p.card_kind] + ' for ' + year + ' (R6).'); r.bad = true; continue; }
    }
    if (p.requires_any && !(cls === 'youth' && p.youth_without_license)) {
      if (!holds(m.member_id, p.requires_any, year, dates, item.item_id)) {
        problem(item, 'missing_prerequisite', p.name + ' for ' + who + ' needs one of: ' + p.requires_any.map(id => product(data, id).name).join(', ') + ' for ' + year + ' (R1, R4).');
        r.bad = true; continue;
      }
    }
    if (p.sale_window) {
      const start = year.slice(0, 4) + '-' + p.sale_window.from, end = year.slice(0, 4) + '-' + p.sale_window.to;
      if (today < start || today > end) { problem(item, 'not_eligible', p.name + ' is available from ' + start + ' to ' + end + '.'); r.bad = true; continue; }
    }
    // Price: CRCs before 2025-07-01 were free for the first card only.
    let price = r.price;
    const key = m.member_id + '|' + year;
    const hadFish = data.cards.some(c => c.member_id === m.member_id && c.kind === 'fish' && c.license_year === year) || fishCards.get(key);
    if (p.card_kind === 'fish' && r.row.first_free && !hadFish) price = 0;
    const line = {line_id: 'L' + (lines.length + 1), item_id: item.item_id, kind: p.kind, product_id: p.product_id, name: p.name,
      member_id: m.member_id, member_name: who, buyer_class: cls, license_year: year, dates: dates || null,
      price_cents: price, fee_version_id: fv.fee_version_id, card_format: item.card_format || null, cards: [], settles_card_ids: []};
    // Cards that come with the item (R4, R8).
    const fmt = item.card_format;
    if (p.includes_card === 'fish' && !hadFish) {
      line.cards.push({kind: 'fish', format: fmt, halibut: p.term === 'short_term' || today < '2025-07-01' || cls === 'youth' || cls === 'youth15'});
      fishCards.set(key, true);
    } else if (p.includes_card === 'fish') line.note = 'A catch record card for ' + year + ' is already issued.';
    if (p.card_kind) {
      line.cards.push({kind: p.card_kind, format: fmt, halibut: p.card_kind === 'fish' && (cls === 'youth' || cls === 'youth15' || today < '2025-07-01')});
      if (p.card_kind === 'fish') fishCards.set(key, true);
    }
    if (p.includes_card === 'crab') {
      const kind = cards.crabKindOn(today, year);
      const has = kind && data.cards.some(c => c.member_id === m.member_id && c.kind === kind && c.license_year === year);
      if (kind && !has) line.cards.push({kind, format: fmt, halibut: false});
      else if (!kind) line.note = 'No Puget Sound crab season is open from January to March; the summer card comes with the next license year.';
      // The $10 fee for each unreported crab card is collected with this endorsement (R7).
      const owed = data.cards.filter(c => c.member_id === m.member_id && cards.feeOwed(c, now));
      const already = lines.some(l => l.member_id === m.member_id && l.settles_card_ids.length);
      if (owed.length && !already) {
        line.settles_card_ids = owed.map(c => c.card_id);
        line.admin_fee_cents = owed.length * ADMIN_FEE_CENTS;
        line.admin_fee_note = 'Unreported crab card' + (owed.length > 1 ? 's ' : ' ') + owed.map(c => c.card_id + ' (' + c.season + ', due ' + t.localDate(t.plusMinutes(c.report_deadline, -1)) + ')').join(', ') + ' (R7).';
      }
    }
    lines.push(line);
  }
  const total = lines.reduce((n, l) => n + l.price_cents + (l.admin_fee_cents || 0), 0);
  return {fee_version_id: fv.fee_version_id, lines, total_cents: total, problems};
}
const signature = items => JSON.stringify(items.map(i => [i.item_id, i.product_id, i.member_id, i.card_format || null, i.license_year || null, i.dates || null]));
function quote(ctx, data) {
  if (!data.cart.items.length) fail('invalid_arguments', 'The cart is empty.');
  const r = evaluate(data, data.cart.items, ctx.virtual_now);
  if (r.problems.length) raise(r.problems);
  const q = {quote_id: nextId(data, 'quote', 'q'), created_at: ctx.virtual_now, expires_at: t.plusMinutes(ctx.virtual_now, 15),
    cart_signature: signature(data.cart.items), fee_version_id: r.fee_version_id, lines: r.lines, total_cents: r.total_cents, used_at: null};
  data.quotes.push(q);
  return q;
}
function raise(problems) {
  const first = problems[0];
  fail(first.code, problems.map(p => 'Item ' + p.item_id + ': ' + p.code + ' - ' + p.message).join(' '));
}
// Create licenses, endorsements and cards for priced lines (online or at a dealer).
function issue(data, lines, {now, purchaseId, channel}) {
  const privilegeIds = [], cardIds = [];
  for (const l of lines) {
    const p = product(data, l.product_id);
    let privilegeId = null;
    if (p.kind !== 'card') {
      const bounds = t.licenseYearBounds(l.license_year);
      const from = l.dates ? (t.before(t.startOfDay(l.dates[0]), now) ? now : t.startOfDay(l.dates[0]))
        : (t.before(t.startOfDay(bounds.from), now) ? now : t.startOfDay(bounds.from));
      const until = l.dates ? t.startOfNextDay(l.dates[l.dates.length - 1]) : t.startOfNextDay(bounds.to);
      privilegeId = nextId(data, p.kind, p.kind === 'license' ? 'lic' : 'end');
      data.privileges.push({privilege_id: privilegeId, member_id: l.member_id, product_id: p.product_id, kind: p.kind,
        license_year: l.license_year, dates: l.dates || null, valid_from: from, valid_until: until, purchase_id: purchaseId,
        channel, document: channel === 'online' ? 'emailed_temporary' : 'printed', card_ids: []});
      privilegeIds.push(privilegeId);
    }
    for (const spec of l.cards) {
      const w = cards.window(spec.kind, l.license_year, now), covers = cards.coverage(spec.kind, {halibut: spec.halibut});
      const id = nextId(data, 'card', 'crc');
      data.cards.push({card_id: id, member_id: l.member_id, kind: spec.kind, format: spec.format, license_year: l.license_year,
        season: w.season, covers, spaces: cards.spacesFor(covers), valid_from: w.valid_from, valid_until: w.valid_until,
        report_deadline: w.report_deadline, purchase_id: purchaseId, product_id: p.product_id, privilege_id: privilegeId, channel,
        delivery: spec.format === 'electronic' ? {state: 'electronic', delivered_at: now}
          : channel === 'online' ? {state: 'in_mail', delivered_at: null} : {state: 'handed_over', delivered_at: now},
        entries: [], report: null, version: 0, fee_settled_by: null, created_at: now});
      cardIds.push(id);
      if (privilegeId) data.privileges.find(x => x.privilege_id === privilegeId).card_ids.push(id);
    }
    for (const cardId of l.settles_card_ids) byId(data.cards, 'card_id', cardId, 'Card').fee_settled_by = {purchase_id: purchaseId, line_id: l.line_id};
  }
  return {privilegeIds, cardIds};
}
function checkout(ctx, data, args) {
  const now = ctx.virtual_now, q = byId(data.quotes, 'quote_id', args.quote_id, 'Quote');
  const stale = why => fail('quote_stale', 'Quote ' + q.quote_id + ' is stale: ' + why + '. Quote the cart again.');
  if (q.used_at) stale('it was already used for a purchase');
  if (!t.before(now, q.expires_at)) stale('it expired at ' + q.expires_at);
  if (signature(data.cart.items) !== q.cart_signature) stale('the cart changed');
  const r = evaluate(data, data.cart.items, now);
  if (r.problems.length) raise(r.problems);
  if (r.fee_version_id !== q.fee_version_id || r.total_cents !== q.total_cents || JSON.stringify(r.lines) !== JSON.stringify(q.lines)) {
    stale('the fee version, an outstanding fee or the date changed the price');
  }
  const purchaseId = nextId(data, 'purchase', 'p');
  const {privilegeIds, cardIds} = issue(data, q.lines, {now, purchaseId, channel: 'online'});
  data.purchases.push({purchase_id: purchaseId, channel: 'online', created_at: now, quote_id: q.quote_id, sale_id: null, dealer_label: null,
    fee_version_id: q.fee_version_id, lines: copy(q.lines), total_cents: q.total_cents, payment: {method: 'simulated', status: 'approved'},
    privilege_ids: privilegeIds, card_ids: cardIds});
  q.used_at = now;
  data.cart = {items: [], updated_at: now};
  return data.purchases[data.purchases.length - 1];
}
function storeSale(ctx, data, payload) {
  if (data.purchases.some(p => p.sale_id === payload.sale_id)) fail('invalid_event', 'Store sale ' + payload.sale_id + ' is already recorded.');
  if (t.before(ctx.virtual_now, payload.sold_at)) fail('invalid_event', 'A store sale cannot be recorded before it happens.');
  const items = payload.items.map((x, i) => ({item_id: 's' + (i + 1), ...copy(x)}));
  for (const i of items) { if (!data.products.some(p => p.product_id === i.product_id) || !data.members.some(m => m.member_id === i.member_id)) fail('invalid_event', 'Store sale names an unknown product or person.'); }
  const r = evaluate(data, items, payload.sold_at);
  if (r.problems.length) fail('invalid_event', 'Store sale refused: ' + r.problems.map(p => p.code + ' - ' + p.message).join(' '));
  const purchaseId = nextId(data, 'purchase', 'p');
  const {privilegeIds, cardIds} = issue(data, r.lines, {now: payload.sold_at, purchaseId, channel: 'dealer'});
  data.purchases.push({purchase_id: purchaseId, channel: 'dealer', created_at: payload.sold_at, quote_id: null, sale_id: payload.sale_id,
    dealer_label: payload.dealer_label, fee_version_id: r.fee_version_id, lines: r.lines, total_cents: r.total_cents,
    payment: {method: 'simulated', status: 'approved'}, privilege_ids: privilegeIds, card_ids: cardIds});
  return data.purchases[data.purchases.length - 1];
}
function privilegeView(data, h, now) {
  const p = data.products.find(x => x.product_id === h.product_id), m = data.members.find(x => x.member_id === h.member_id);
  const status = t.before(now, h.valid_from) ? 'upcoming' : t.before(now, h.valid_until) ? 'active' : 'expired';
  return {privilege_id: h.privilege_id, member_id: h.member_id, member_name: m ? fullName(m) : h.member_id, product_id: h.product_id,
    name: p ? p.name : h.product_id, kind: h.kind, license_year: h.license_year, dates: h.dates, valid_from: h.valid_from,
    valid_until: h.valid_until, status, covers: p ? p.covers.slice() : [], document: h.document, channel: h.channel,
    purchase_id: h.purchase_id, card_ids: h.card_ids.slice(), basis: ['R1', 'R8']};
}
function catalog(data, now, args = {}) {
  const today = t.localDate(now), fv = feeVersionOn(data, today);
  const m = args.member_id ? member(data, args.member_id) : null, cls = m ? people.classOn(m, today) : null;
  return data.products.filter(p => onSale(p, today) && (!args.kind || p.kind === args.kind)).map(p => {
    const row = fv.prices[p.product_id] || {};
    const prices = row.days ? Object.fromEntries(Object.entries(row.days).map(([d, v]) => [d + '_day', copy(v)])) : copy(row);
    delete prices.first_free;
    return {product_id: p.product_id, kind: p.kind, name: p.name, description: p.description, term: p.term, covers: p.covers.slice(),
      includes_card: p.includes_card || p.card_kind || null, requires_any: p.requires_any ? p.requires_any.slice() : null,
      vehicle_access_pass: !!p.vehicle_access_pass, wild_code: p.wild_code || null, fee_version_id: fv.fee_version_id, prices,
      first_card_free: !!row.first_free, eligible: m ? p.classes.includes(cls) : null, buyer_class: cls,
      member_price_cents: m && p.classes.includes(cls) ? (row.days ? null : row[cls] ?? null) : null, basis: ['R1', 'R3']};
  });
}
module.exports = {ADMIN_FEE_CENTS, feeVersionOn, evaluate, quote, checkout, storeSale, issue, privilegeView, catalog, signature, onSale};
