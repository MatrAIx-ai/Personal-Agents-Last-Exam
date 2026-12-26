#!/usr/bin/env node
'use strict';
// Builds fixtures/minimal.json (the buyer's records up to the clock) and fixtures/schedules/late-2026.json (what stores and carriers do
// from the clock to 31 December 2026) by replaying data/editorial/history.cjs through the App's own handlers. --check compares only.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), check = process.argv.includes('--check');
const {rng} = require('./lib/random.cjs'), plugin = require('../plugin.cjs'), c = require('../src/catalog.cjs'), p = require('../src/pricing.cjs'), o = require('../src/orders.cjs');
const u = require('../src/util.cjs'), h = require('../data/editorial/history.cjs');
const CLOCK = '2026-11-24T09:00:00-06:00', END = '2026-12-31T21:00:00-06:00';
const die = m => { throw new Error(m); };

// ---- time: wall clock in Chicago to an ISO string with the right offset ----
const zone = new Intl.DateTimeFormat('en-US', {timeZone: u.ZONE, timeZoneName: 'shortOffset'});
function at(date, time) { const [hh, mm, ss = '00'] = time.split(':'), probe = new Date(date + 'T' + hh + ':' + mm + ':00Z').getTime() + 6 * 3600000, off = /GMT-(\d)/.exec(zone.format(new Date(probe)))[1]; return date + 'T' + hh + ':' + mm + ':' + ss + '-0' + off + ':00'; }
const pad = n => String(n).padStart(2, '0'), clock = (r, from, to) => { const m = r.int(from * 60, to * 60 - 1); return pad(Math.floor(m / 60)) + ':' + pad(m % 60) + ':' + pad(r.int(0, 59)); };
const plus = (iso, minutes) => { const t = new Date(u.ms(iso) + minutes * 60000), d = u.localDate(t.toISOString()), parts = new Intl.DateTimeFormat('en-GB', {timeZone: u.ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'}).format(t); return at(d, parts); };

// ---- products named by a part of their title ----
function find(storeId, words) {
  const rows = c.products.filter(x => x.store_id === storeId && x.title.includes(words));
  return rows.length === 1 ? rows[0] : rows.find(x => x.title === words) || die(storeId + ' has ' + rows.length + ' products for "' + words + '": ' + rows.map(x => x.title).join(' / '));
}
function choose(storeId, text) {
  const [words, ...rest] = text.split('|'), x = find(storeId, words); let quantity = 1, rows = x.variants;
  for (const y of rest) { if (/^x\d$/.test(y)) { quantity = +y[1]; continue; } const n = rows.filter(v => v.color === y || v.size === y); if (!n.length && x.color !== y) die(x.title + ' has no option "' + y + '": ' + JSON.stringify(x.options)); if (n.length) rows = n; }
  if (rows.length !== 1) die('"' + text + '" of ' + storeId + ' leaves ' + rows.length + ' options: ' + JSON.stringify(x.options)); return {variant_id: rows[0].variant_id, quantity, product: x};
}

const HUB = {MN: 'Eau Claire, WI', NC: 'Louisville, KY', IN: 'Lafayette, IN', ME: 'Buffalo, NY', RI: 'Albany, NY', NY: 'Cleveland, OH', KY: 'Indianapolis, IN', MO: 'Springfield, IL', NM: 'Kansas City, MO', PA: 'Toledo, OH', GA: 'Nashville, TN', VT: 'Syracuse, NY', AZ: 'Amarillo, TX', SC: 'Knoxville, TN', MI: 'Kalamazoo, MI', FL: 'Chattanooga, TN', CA: 'Salt Lake City, UT', WI: 'Kenosha, WI', MA: 'Rochester, NY', CO: 'Omaha, NE'};
const PLACES = {'Chicago, IL': 'Cicero, IL', 'Madison, WI': 'Janesville, WI', 'Portland, OR': 'Troutdale, OR', 'New York, NY': 'Secaucus, NJ'};
const people = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
const base = {
  account_id: 'stallway-vega', account: {name: 'Renata Vega', joined_at: '2024-11-30T20:15:00-06:00', default_address_id: 'adr-home', default_payment_id: 'pay-everyday'},
  addresses: [
    {address_id: 'adr-home', label: 'Home', name: 'Renata Vega', person_id: 'person-renata', line1: '2847 W Palmer Blvd', line2: 'Apt 3', city: 'Chicago', state: 'IL', zip: '60647', note: 'The buzzer is broken. Carriers should call. Someone is home after 5:30 on weekdays.'},
    {address_id: 'adr-mom', label: 'Mom', name: 'Lucía Vega', person_id: 'person-lucia', line1: '1119 Jenifer St', line2: null, city: 'Madison', state: 'WI', zip: '53703', note: 'Shoe size 6.5. Home on Tuesdays and Thursdays. Leave parcels on the side porch.'},
    {address_id: 'adr-mateo', label: 'Mateo', name: 'Mateo Vega', person_id: 'person-mateo', line1: '4203 SE Salmon St', line2: null, city: 'Portland', state: 'OR', zip: '97215', note: 'Mateo and Priya.'},
    {address_id: 'adr-hana', label: 'Hana', name: 'Hana Ito', person_id: 'person-hana', line1: '88 Bleecker St', line2: 'Apt 5C', city: 'New York', state: 'NY', zip: '10012', note: 'Doorman takes parcels until 10 pm.'},
    {address_id: 'adr-work', label: 'Work', name: 'Renata Vega', person_id: 'person-renata', line1: '401 N Franklin St', line2: 'Suite 620', city: 'Chicago', state: 'IL', zip: '60654', note: 'Weekdays 8 to 5 only.'}],
  payments: [{payment_id: 'pay-everyday', label: 'Everyday card', last4: '4417', expires: '2028-05'}, {payment_id: 'pay-joint', label: 'Joint card with Owen', last4: '0926', expires: '2027-09'}, {payment_id: 'pay-old', label: 'Old travel card', last4: '7730', expires: '2026-08'}],
  offers: [], sales: [], terms: [], codes: [], bag: {lines: [], codes: []}, saved: [], follows: [], orders: [], returns: [], claims: [], refunds: [], credits: [], notices: [], activity: [], counters: {order: 0, parcel: 0, return: 0, claim: 0, refund: 0, credit: 0, notice: 0, address: 0}
};

function simulator(data, start) {
  const queue = []; let n = 0, last = u.ms(start);
  const ctx = {app_id: 'stallway', virtual_now: start, binding: people}, sent = [];
  const sim = {data, ctx, sent, prefix: 'hist',
    on(time, run) { queue.push({t: u.ms(time), time, n: n++, run}); },
    call(name, args = {}) { return plugin.handleTool(ctx, data, 'stallway.' + name, args).result; },
    event(name, payload) { const e = {event_id: sim.prefix + '-' + String(sent.length + 1).padStart(4, '0'), at: ctx.virtual_now, operation: 'stallway.' + name, payload}; plugin.applyEvent(ctx, data, e); sent.push(e); return data.activity[data.activity.length - 1].object_id; },
    run(until) { for (;;) { queue.sort((a, b) => a.t - b.t || a.n - b.n); if (!queue.length || queue[0].t > u.ms(until)) break; const x = queue.shift(); if (x.t < last) die('Time runs backwards at ' + x.time); last = x.t; ctx.virtual_now = x.time; x.run(); } return queue.length; }, pending: () => queue.map(x => x.time)};
  return sim;
}
const usedTracking = new Set();
function track(r) { let t; do { const s = r.pick(['HP', 'QX', 'PP']); t = s + ' ' + Array.from({length: 3}, () => String(r.int(1000, 9999))).join(' '); } while (usedTracking.has(t)); usedTracking.add(t); return t; }
const CARRIER = {HP: 'Harrier Post', QX: 'Quill Express', PP: 'Prairie Parcel'};

// What happens to a parcel after the order: every step is an event at a plausible hour.
function send(sim, r, orderId, options = {}) {
  const order = () => sim.data.orders.find(x => x.order_id === orderId), x = order(), store = c.storeById.get(x.store_id), t = p.terms(sim.data, x.store_id), m = t.shipping.methods.find(y => y.method_id === x.shipping.method_id), freight = /freight|room|ground/.test(m.method_id);
  const extra = x.items.some(i => i.made_to_order) ? t.shipping.made_to_order_days : 0, ready = options.ship_on || u.addBusinessDays(u.localDate(x.placed_at), r.int(t.shipping.processing_days[0], t.shipping.processing_days[1]) + extra), when = at(ready, clock(r, 10, 17));
  const tracking = track(r), carrier = freight ? 'Blue Mesa Freight' : CARRIER[tracking.slice(0, 2)], eta = u.addBusinessDays(ready, m.days[1]), days = options.days || r.int(m.days[0], m.days[1]), city = x.address.city + ', ' + x.address.state, hub = HUB[store.city.slice(-2)] || 'Gary, IN', near = PLACES[city] || 'Cicero, IL';
  let id = null; const scan = (time, status, place, more = {}) => sim.on(time, () => sim.event('parcel.scanned', {parcel: {parcel_id: id}, status, place, ...more}));
  sim.on(when, () => { id = sim.event('order.shipped', {order: {order_id: orderId}, ...(options.lines && {lines: options.lines}), carrier, tracking_number: freight ? 'BM' + tracking.slice(2) : tracking, eta_date: eta}); });
  return journey({r, scan, ready, eta, days, hub, near, city, how: options.how, freight, done: at => options.delivered && options.delivered(at, () => id)});
}
function journey({r, scan, ready, eta, days, hub, near, city, how, freight, done}) {
  const due = u.addBusinessDays(ready, days), middle = how === 'transit' ? u.addDays(ready, 3) : u.addDays(ready, Math.max(1, Math.floor(u.daysBetween(ready, due) / 2)));
  if (how === 'waiting-late') { scan(at(middle, clock(r, 2, 9)), 'in_transit', hub); return; }
  if (days > 1) scan(at(middle, clock(r, 2, 9)), 'in_transit', hub);
  if (how === 'transit') return;
  if (how === 'lost' || how === 'lost-open') { scan(at(u.addDays(eta, how === 'lost-open' ? 3 : 6), clock(r, 11, 15)), 'lost', hub, {note: 'The parcel could not be found after a search of the depot.'}); if (how === 'lost') done(at(u.addDays(eta, 7), clock(r, 9, 20))); return; }
  let day = due, tail = {};
  if (how === 'late') { const next = u.addBusinessDays(eta, r.int(2, 5)); scan(at(eta, clock(r, 7, 9)), 'delayed', hub, {note: r.pick(['The truck missed its connection.', 'Weather held the truck overnight.', 'The label had to be printed again.']), eta_date: next}); day = next; }
  if (day !== ready) scan(at(day, clock(r, 5, 7)), 'in_transit', near);
  scan(at(day, clock(r, 7, 9)), 'out_for_delivery', near); if (how === 'out') return;
  if (['attempted', 'pickup', 'attempted-open'].includes(how)) {
    scan(at(day, clock(r, 13, 17)), 'delivery_attempted', city, {note: 'Nobody answered. We will try again on the next working day.'}); if (how === 'attempted-open') return; day = u.addBusinessDays(day, 1);
    if (how === 'pickup') { scan(at(day, clock(r, 9, 12)), 'available_for_pickup', city, {note: 'Kept for seven days at the counter. Bring an ID.'}); day = u.addBusinessDays(day, 2); tail = {note: 'Picked up at the counter.'}; }
  }
  const time = at(day, clock(r, 12, freight ? 17 : 19)); scan(time, 'delivered', city, tail.note ? tail : {note: r.pick(['Left at the front door.', 'Handed to a person.', 'Left on the porch.', 'Signed for.'])}); if (done) done(time);
}
const WORDS = {not_received: 'It never came. The carrier says it is lost.'};
function claim(sim, r, orderId, kind, opt, parcelId, opened, settle = true) {
  sim.on(opened, () => {
    const x = sim.data.orders.find(y => y.order_id === orderId), wants = opt.wants, id = sim.call('orders.report_problem', {id: orderId, kind, wants, detail: opt.what || WORDS[kind], ...(kind === 'not_received' ? {parcel_id: parcelId()} : {items: x.items.map(i => ({item_id: i.item_id, quantity: opt.units || i.quantity}))})}).id;
    if (!settle) return; const day = u.addBusinessDays(u.localDate(opened), r.int(1, 3)), time = at(day, clock(r, 9, 16));
    sim.on(time, () => {
      if (wants === 'refund') return sim.event('claim.resolved', {claim: {claim_id: id}, outcome: 'refund', note: r.pick(['No need to send anything back.', 'Sorry about this. The money is on its way.'])});
      const tr = track(r), eta = u.addBusinessDays(day, 5); sim.event('claim.resolved', {claim: {claim_id: id}, outcome: 'replacement', note: 'A new one leaves today. Keep or recycle the old one.', parcel: {carrier: CARRIER[tr.slice(0, 2)], tracking_number: tr, eta_date: eta}});
      const pid = sim.data.claims.find(y => y.claim_id === id).replacement_parcel_id, city = x.address.city + ', ' + x.address.state;
      journey({r, scan: (t2, status, place, more = {}) => sim.on(t2, () => sim.event('parcel.scanned', {parcel: {parcel_id: pid}, status, place, ...more})), ready: day, eta, days: r.int(3, 5), hub: HUB[c.storeById.get(x.store_id).city.slice(-2)], near: PLACES[city], city});
    });
  });
}

const sim = simulator(base, '2025-01-01T00:00:00-06:00'), rowOrder = new Map();
const JOINT = new Set(['marrow-lane', 'thistledown', 'halden-fir', 'pell-ostler', 'porchlight', 'corriedale', 'tuffet']);
for (const [storeId, until, change] of h.oldTerms) {
  sim.on('2025-01-02T06:00:00-06:00', () => { const t = u.copy(c.storeById.get(storeId).terms); change(t); sim.event('store.terms_changed', {store_id: storeId, ...(storeId === 'small-planet' ? {shipping: t.shipping} : {returns: t.returns})}); });
  sim.on(at(until, '08:00'), () => { const t = u.copy(c.storeById.get(storeId).terms); sim.event('store.terms_changed', {store_id: storeId, ...(storeId === 'small-planet' ? {shipping: t.shipping} : {returns: t.returns})}); });
}
const saleRow = ([storeId, percent, label, from, to, words]) => ({sale_id: 'sale-' + storeId + '-' + from.replace(/-/g, ''), store_id: storeId, product_ids: words ? c.products.filter(x => x.store_id === storeId && words.some(w => x.title.includes(w))).map(x => x.product_id) : null, percent, label, starts_at: at(from, '00:00'), ends_at: to ? at(u.addDays(to, 1), '00:00') : null});
for (const s of h.sales) sim.on(at(s[3], '00:00:05'), () => sim.event('store.sale_set', saleRow(s)));
const codeRow = x => ({starts_at: null, first_order_only: false, once: false, excludes_sale: false, ...x, ends_at: x.ends_at ? at(u.addDays(x.ends_at, 1), '00:00') : null});
for (const [time, storeId, x] of h.codes) sim.on(at(time.slice(0, 10), time.slice(11)), () => { const {code, description, kind, value, min_subtotal_cents, ...rest} = codeRow(x); sim.event('store.code_issued', {store_id: storeId, code: {code, description, kind, value, min_subtotal_cents, ...rest}}); });
for (const [day, id] of h.follows) sim.on(at(day, clock(rng('follow' + id), 18, 23)), () => sim.call('stores.follow', {id, follow: true}));
for (const [time, s, text, extra] of h.messages) sim.on(at(time.slice(0, 10), time.slice(11)), () => sim.event('store.message', {store_id: s, ...(text && {order: {order_id: rowOrder.get(text + s) || die('No order of ' + text + ' for a message')}}), text: extra}));
for (const [time, s, words, list, note] of h.saved) sim.on(at(time.slice(0, 10), time.slice(11)), () => sim.call('saved.set', {id: find(s, words).product_id, saved: true, list, ...(note && {note})}));
for (const [time, s, text] of h.bag) sim.on(at(time.slice(0, 10), time.slice(11)), () => { const x = choose(s, text); stock(x); sim.call('bag.add', {id: x.variant_id, quantity: x.quantity}); });
// Prices and stock move a little all the time, on products with few options.
{ const r = rng('market'), few = c.products.filter(x => x.variants.length <= 3);
  for (let i = 0; i < 46; i++) { const x = r.pick(few), date = u.addDays('2025-01-08', r.int(0, 680)), time = at(date, clock(r, 5, 7)), up = r.chance(0.55), by = r.int(4, 14); sim.on(time, () => { for (const v of x.variants) { const now = p.offer(sim.data, v.variant_id, time).regular_cents, step = now > 40000 ? 1000 : 100; sim.event('variant.changed', {variant_id: v.variant_id, price_cents: Math.max(step, Math.round(now * (100 + (up ? by : -by)) / 100 / step) * step)}); } }); }
  for (let i = 0; i < 26; i++) { const x = r.pick(few), v = r.pick(x.variants), date = u.addDays('2025-02-01', r.int(0, 655)); sim.on(at(date, clock(r, 5, 7)), () => sim.event('variant.changed', {variant_id: v.variant_id, stock: r.chance(0.4) ? 0 : r.int(5, 40)})); } }
function stock(x) { if (p.offer(sim.data, x.variant_id, sim.ctx.virtual_now).stock < x.quantity) sim.event('variant.changed', {variant_id: x.variant_id, stock: 6}); }

for (const [date, storeId, to, items, opt = {}] of h.orders) {
  const r = rng('order:' + date + storeId), time = at(date, date === '2026-11-23' ? '21:18:40' : clock(r, 7, 23)), picked = items.map(t => choose(storeId, t));
  sim.on(plus(time, -r.int(4, 14)), () => { for (const x of picked) { stock(x); sim.call('bag.add', {id: x.variant_id, quantity: x.quantity}); } if (opt.code) { const out = sim.call('bag.apply_code', {id: storeId, code: opt.code}); if (!out.applied) die(date + ' ' + storeId + ': ' + out.message); } });
  sim.on(time, () => {
    const want = {id: storeId, address_id: h.people[to], payment_id: JOINT.has(storeId) ? 'pay-joint' : 'pay-everyday', ...(opt.method && {method_id: opt.method}), ...(opt.credit && {use_credit: true}), ...(opt.gift && {gift_message: opt.gift})}, q = sim.call('checkout.preview', want); if (!q.can_place) die(date + ' ' + storeId + ' ' + JSON.stringify(q.problems));
    const id = sim.call('checkout.place', {...want, quote_id: q.quote_id}).id, order = sim.data.orders.find(x => x.order_id === id); rowOrder.set(date + storeId, id);
    const note = (when, minutes) => opt.note && sim.on(plus(when, minutes), () => sim.call('orders.set_note', {id, note: opt.note}));
    const {went, ends} = opt;
    if (went === 'cancel') { sim.on(plus(time, r.int(12, 70)), () => sim.call('orders.cancel', {id, reason: opt.reason})); return; }
    if (went === 'storecancel') { sim.on(at(u.addBusinessDays(date, 1), clock(r, 10, 15)), () => sim.event('order.items_cancelled', {order: {order_id: id}, reason: opt.reason})); return; }
    if (ends === 'waiting') { note(time, 9); return; }
    if (ends === 'half') { note(time, 6); send(sim, r, id, {lines: [{line: 1}], ship_on: '2026-11-10'}); return; }
    if (ends === 'claim') { send(sim, r, id, {ship_on: '2026-11-17', days: 3, delivered: t => claim(sim, r, id, 'damaged', opt, null, at('2026-11-21', '10:22:10'), false)}); return; }
    if (ends === 'return_requested') { send(sim, r, id, {delivered: () => sim.on(at(opt.on, '20:41:07'), () => sim.call('returns.request', {id, items: order.items.map(i => ({item_id: i.item_id, quantity: i.quantity, reason: opt.reason})), note: opt.why}))}); return; }
    if (ends) { send(sim, r, id, {how: {late: 'waiting-late', lost: 'lost-open', out: 'out', transit: 'transit', attempted: 'attempted-open'}[ends], ship_on: {transit: storeId === 'barnowl' ? '2026-11-20' : '2026-11-19', late: '2026-11-12', lost: '2026-11-12', out: '2026-11-17', attempted: '2026-11-13'}[ends], days: {out: 5, attempted: 6}[ends]}); return; }
    const after = delivered => {
      note(delivered, r.int(90, 3000));
      if (went === 'return') sim.on(at(u.addDays(u.localDate(delivered), r.int(1, 4)), clock(r, 18, 22)), () => {
        const back = sim.call('returns.request', {id, items: order.items.map(i => ({item_id: i.item_id, quantity: i.quantity, reason: opt.reason})), note: opt.why}).id, got = u.addBusinessDays(u.localDate(sim.ctx.virtual_now), r.int(5, 8));
        sim.on(at(got, clock(r, 9, 16)), () => sim.event('return.received', {return: {return_id: back}})); sim.on(at(u.addBusinessDays(got, r.int(1, 3)), clock(r, 9, 16)), () => sim.event('return.refunded', {return: {return_id: back}}));
      });
      if (went === 'damaged' || went === 'missing') claim(sim, r, id, went === 'missing' ? 'missing_item' : 'damaged', opt, null, at(u.addDays(u.localDate(delivered), 1), clock(r, 8, 21)));
    };
    if (went === 'split') { const lines = order.items.length > 1 ? [[{line: 1}], [{line: 2}]] : [[{line: 1, quantity: 1}], [{line: 1, quantity: 1}]], ready = u.addBusinessDays(date, 2); send(sim, r, id, {lines: lines[0], ship_on: ready}); send(sim, r, id, {lines: lines[1], ship_on: u.addBusinessDays(ready, 2), delivered: after}); return; }
    send(sim, r, id, {how: went, delivered: went === 'lost' ? (t, pid) => claim(sim, r, id, 'not_received', opt, pid, t) : after});
  });
}
// The rest of the queue lies after the clock; every open story continues in the schedule instead.
if (sim.run(CLOCK)) die('A finished story runs past the clock: ' + sim.pending().join(', '));

// IDs made by the replay become history IDs, so that a run starts counting at 1.
const rename = v => JSON.parse(JSON.stringify(v).replace(/\b(ord|pcl|ret|clm|rfd|crd|ntc|adr)-r(\d+)/g, (_, k, n) => k + '-' + n.padStart(4, '0')));
const seed = rename(sim.data); for (const k of Object.keys(seed.counters)) seed.counters[k] = 0;
const byRow = (date, storeId) => (rowOrder.get(date + storeId) || die('No order ' + date)).replace(/^ord-r(\d+)$/, (_, n) => 'ord-' + n.padStart(4, '0'));
plugin.validateSeed({app_id: 'stallway', virtual_now: CLOCK, binding: people}, seed);

// ---- after the clock: stores and carriers only ----
const next = simulator(u.copy(seed), CLOCK), r = rng('late-2026'); next.prefix = 'sch-sw';
const parcelOf = (date, s) => seed.orders.find(x => x.order_id === byRow(date, s)).parcels[0].parcel_id;
const scan = (day, time, parcel, status, place, more = {}) => next.on(at(day, time), () => next.event('parcel.scanned', {parcel: {parcel_id: parcel}, status, place, ...more}));
const shipLater = (date, s, day, lines) => send(next, rng('later' + s), byRow(date, s), {ship_on: day, ...(lines && {lines})});
scan('2026-11-24', '15:26:09', parcelOf('2026-11-16', 'lumenwright'), 'delivered', 'Chicago, IL', {note: 'Left in the entrance hall.'});
scan('2026-11-24', '13:40:55', parcelOf('2026-11-12', 'tilde'), 'available_for_pickup', 'Chicago, IL', {note: 'Kept for seven days at the counter. Bring an ID.'});
scan('2026-11-25', '08:12:31', parcelOf('2026-11-10', 'kettle-weft'), 'delayed', 'Toledo, OH', {note: 'Found behind another load. Moving again.', eta_date: '2026-11-30'});
scan('2026-11-30', '07:50:02', parcelOf('2026-11-10', 'kettle-weft'), 'out_for_delivery', 'Janesville, WI'); scan('2026-11-30', '14:33:48', parcelOf('2026-11-10', 'kettle-weft'), 'delivered', 'Madison, WI', {note: 'Left on the porch.'});
scan('2026-11-27', '08:21:14', parcelOf('2026-11-17', 'nightjar'), 'out_for_delivery', 'Janesville, WI'); scan('2026-11-27', '12:58:37', parcelOf('2026-11-17', 'nightjar'), 'delivered', 'Madison, WI', {note: 'Left on the porch.'});
scan('2026-11-30', '08:04:20', parcelOf('2026-11-18', 'barnowl'), 'out_for_delivery', 'Secaucus, NJ'); scan('2026-11-30', '11:19:03', parcelOf('2026-11-18', 'barnowl'), 'delivered', 'New York, NY', {note: 'Handed to a person.'});
next.on(at('2026-11-25', '10:05'), () => { const tr = track(r), day = '2026-11-25'; const id = seed.claims.find(x => x.status === 'open').claim_id; next.event('claim.resolved', {claim: {claim_id: id}, outcome: 'replacement', note: 'We are sorry. A new mirror leaves today; please recycle the chipped one.', parcel: {carrier: CARRIER[tr.slice(0, 2)], tracking_number: tr, eta_date: '2026-12-04'}}); const pid = next.data.claims.find(x => x.claim_id === id).replacement_parcel_id;
  journey({r, scan: (t, status, place, more = {}) => next.on(t, () => next.event('parcel.scanned', {parcel: {parcel_id: pid}, status, place, ...more})), ready: day, eta: '2026-12-04', days: 5, hub: 'Toledo, OH', near: 'Cicero, IL', city: 'Chicago, IL'}); });
const openReturn = seed.returns.find(x => x.status === 'requested').return_id; next.on(at('2026-12-01', '11:14:26'), () => next.event('return.received', {return: {return_id: openReturn}})); next.on(at('2026-12-03', '10:02:41'), () => next.event('return.refunded', {return: {return_id: openReturn}}));
shipLater('2026-11-23', 'field-ferrule', '2026-11-25'); shipLater('2026-11-22', 'corriedale', '2026-11-25'); shipLater('2026-11-20', 'loomhaven', '2026-11-30'); shipLater('2026-11-09', 'wickfield', '2026-11-30', [{line: 2}]); shipLater('2026-11-07', 'marrow-lane', '2026-12-01');
for (const s of [['copperheel', 30, 'Black Friday', '2026-11-27', '2026-11-30', null], ['lumenwright', 25, 'Black Friday', '2026-11-27', '2026-11-30', null], ['thistledown', 20, 'Black Friday', '2026-11-27', '2026-12-01', null], ['nightjar', 15, 'Cozy weekend', '2026-11-27', '2026-11-29', null], ['small-planet', 15, 'Cyber Monday', '2026-11-30', '2026-11-30', null], ['terrapot', 20, 'Small Business Saturday', '2026-11-28', '2026-11-28', null], ['barnowl', 15, 'Gift week', '2026-12-04', '2026-12-13', null], ['tilde', 25, 'Last sizes of the year', '2026-12-08', '2026-12-20', ['Boots', 'Loafer']], ['field-ferrule', 15, 'Warm feet', '2026-12-10', '2026-12-18', ['Shearling', 'Slipper']], ['nightjar', 20, 'White sale', '2026-12-26', '2027-01-18', null]]) next.on(at(s[3], '00:00:05'), () => next.event('store.sale_set', saleRow(s)));
const change = (day, s, text, payload) => next.on(at(day, clock(r, 5, 8)), () => next.event('variant.changed', {variant_id: choose(s, text).variant_id, ...payload}));
change('2026-11-26', 'field-ferrule', 'Elliott|Black Leather|9', {stock: 1}); change('2026-12-01', 'kettle-weft', 'Contemporary Hourglass|Navy|5\' x 7\'', {price_cents: 18900}); change('2026-12-02', 'terrapot', 'Iron Stand|Green', {stock: 0}); change('2026-12-05', 'small-planet', 'Saint Christopher', {price_cents: 9200}); change('2026-12-07', 'terrapot', 'Iron Stand|Green', {stock: 12}); change('2026-12-09', 'copperheel', 'Daniella Block-Heel|7.5', {stock: 0}); change('2026-12-14', 'brass-acorn', 'Glass Column|Brushed Brass', {price_cents: 6295}); change('2026-12-16', 'nightjar', 'Pima Cotton Bath Towel', {stock: 2});
const later = (time, name, payload) => next.on(at(time.slice(0, 10), time.slice(11)), () => next.event(name, payload));
later('2026-11-29T10:00', 'store.message', {store_id: 'gallery-nine', text: 'Prints ordered by December 7 arrive before Christmas. Everything we make is made for you, so please check the size twice.'});
later('2026-12-02T09:00', 'store.code_issued', {store_id: 'terrapot', code: codeRow({code: 'POTLUCK', description: '15% off for returning customers', kind: 'percent', value: 15, min_subtotal_cents: 4000, ends_at: '2026-12-20', once: true})});
{ const t = u.copy(c.storeById.get('kettle-weft').terms.shipping); t.free_over_cents = 14900; later('2026-12-07T08:00', 'store.terms_changed', {store_id: 'kettle-weft', shipping: t}); }
later('2026-12-08T09:30', 'credit.granted', {wallet: 'stallway', amount_cents: 1000, note: 'Two years on Stallway'}); later('2026-12-14T11:45', 'store.message', {store_id: 'orrery', text: 'Last day for insured post before Christmas is December 17. Overnight goes until December 22.'});
later('2026-12-18T15:20', 'store.message', {store_id: 'small-planet', text: 'Standard post can no longer arrive before Christmas. Express still can until December 21.'}); { const t = u.copy(c.storeById.get('copperheel').terms.returns); t.window_days = 21; later('2026-12-28T08:00', 'store.terms_changed', {store_id: 'copperheel', returns: t}); }
later('2026-12-30T10:10', 'store.message', {store_id: 'marrow-lane', text: 'Our workshop is closed until January 4. Orders placed now are cut in the new year.'});
if (next.run(END)) die('The schedule goes past the end of 2026');
plugin.validateSeed({app_id: 'stallway', virtual_now: END, binding: people}, next.data);

const files = {'fixtures/minimal.json': JSON.stringify(seed).replace(/("(?:addresses|payments|offers|sales|terms|codes|saved|follows|orders|returns|claims|refunds|credits|notices|activity)":\[)/g, '\n$1\n').replace(/\},\{("(?:variant_id|sale_id|store_id|product_id|order_id|return_id|claim_id|refund_id|entry_id|notice_id|seq|address_id|payment_id)")/g, '},\n{$1') + '\n',
  'fixtures/schedules/late-2026.json': JSON.stringify(next.sent, null, 1) + '\n', 'fixtures/clock.json': JSON.stringify({initial_time: CLOCK}, null, 1) + '\n', 'registry.json': JSON.stringify({schema_version: 1, initial_time: CLOCK, apps: [{app_id: 'stallway', version: '1.0.0', path: '.'}]}, null, 1) + '\n'};
let bad = 0; for (const [f, text] of Object.entries(files)) { const to = path.join(root, f); if (check) { if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== text) { console.error('Out of date: ' + f); bad = 1; } } else { fs.mkdirSync(path.dirname(to), {recursive: true}); fs.writeFileSync(to, text); } }
console.log(seed.orders.length + ' orders, ' + seed.orders.reduce((n, x) => n + x.parcels.length, 0) + ' parcels, ' + seed.returns.length + ' returns, ' + seed.claims.length + ' problem reports, ' + seed.refunds.length + ' refunds, ' + seed.notices.length + ' notices, ' + seed.activity.length + ' activity rows, ' + (files['fixtures/minimal.json'].length / 1024).toFixed(0) + ' KiB; ' + next.sent.length + ' scheduled events' + (check && !bad ? ' (up to date)' : ''));
process.exit(bad);
