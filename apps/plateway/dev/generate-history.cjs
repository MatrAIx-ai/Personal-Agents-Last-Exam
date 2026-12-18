'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { fixture } = require('../tests/harness.cjs');
const plugin = require('../plugin.cjs');
const { toIso } = require('../src/time.cjs');
const feedback = require('../dataset/feedback.cjs');
const { REGULARS } = require('./catalogue.cjs');
const { localIso } = require('../dataset/lib.cjs');

const FILE = path.join(__dirname, '../fixtures/minimal.json');
const SEED = 2027, FROM = [2025, 1], TO = [2026, 7];
const HISTORY = /-h\d+$/;
const LIVE_ID = /\b(o|ol|rf|n)-(\d+)\b/g;
let state = SEED;
const rnd = n => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % n; };
const pick = list => list[rnd(list.length)];
const shuffled = list => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = rnd(i + 1); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const pad = n => String(n).padStart(2, '0');
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const TIMES = ['08:40', '12:10', '12:45', '13:20', '18:05', '18:40', '19:15', '19:50', '20:30', '22:10'];
const RATINGS = [[5, true], [5, true], [4, true], [4, true], [3, true], [5, false], [4, false],
  [5, true], [4, true], [2, true], [5, true], [4, true], [3, true],
  [5, true], [4, false], [5, true], [3, false], [4, true]];
const COMMENTS = {
  5: [
    ['Vietnamese iced coffee was sweet and strong, just how I like it.', ['has:mi-6']],
    ['The butter croissant got here a little early and was still flaky.', ['early', 'has:mi-25']],
    ['Malaysian curry was lovely. The vegetable dumplings were missing, but the refund showed up straight away.', ['has:mi-2', 'missing:mi-4', 'refunded']],
    ['Beef noodle soup and kung po chicken for dinner, and everyone went back for seconds.', ['evening', 'has:mi-8', 'has:mi-11']],
    ['One thing was missing, but the refund was instant and the rest was excellent.', ['missing', 'refunded']],
    ['Wrong item in the bag, sorted with a quick refund. Everything else was perfect.', ['wrong', 'refunded']],
    ['Great food, would happily order again.'],
    ['Spot on from start to finish.'],
  ],
  4: [
    ['The burritos were filling and the elote had a nice smoky char.', ['two:mi-20', 'has:mi-23']],
    ['Elote was messy but delicious, and the agua fresca went well with it.', ['has:mi-23', 'has:mi-24']],
    ['Chicken tacos were juicy and the guacamole tasted freshly made.', ['has:mi-19', 'has:mi-22']],
    ['Tacos were good and the agua fresca was cold and sweet. The burrito could use more salsa.', ['has:mi-19', 'has:mi-24', 'has:mi-20']],
    ['An item was missing, though the refund came quickly.', ['missing', 'refunded']],
    ['One dish was wrong, but it was refunded and the rest was good.', ['wrong', 'refunded']],
    ['Solid order, would get it again.'],
    ['Good meal overall, just a couple of small things to fix.'],
  ],
  3: [
    ['The ube pudding was fine, but a little thick by the time I ate it.', ['has:mi-5']],
    ['Tom yum was nice and sour, but the vegetable dumplings were a bit dry.', ['has:mi-3', 'has:mi-4']],
    ['Missing one item. The rest was fine.', ['missing']],
    ['One dish was not what I ordered, the others were okay.', ['wrong']],
    ['It was okay, nothing special this time.'],
    ['Average. Some dishes were better than others.'],
  ],
  2: [
    ['Part of the order never showed up.', ['missing']],
    ['They sent the wrong dish.', ['wrong']],
    ['Not great this time. The food was bland.'],
    ['Disappointing, not up to their usual standard.'],
  ],
  1: [
    ['An item never arrived. Very disappointing.', ['missing']],
    ['Got the wrong dish. Not ordering from here again.', ['wrong']],
    ['Very disappointed with this order.'],
    ['Would not order this again.'],
  ],
};
const ABOUT_REPORT = /^(missing|wrong)(:|$)/;
const LABELS = { Home: ['For Sam', 'Alex', 'Kids', 'Lunch tomorrow'], Office: ['Priya', 'For Mina', 'Dev'] };
const LABEL_TURN = { Home: 0, Office: 0 };
const nextLabel = where => LABELS[where][LABEL_TURN[where]++ % LABELS[where].length];
const REJECTIONS = ['The kitchen closed early', 'Too busy to take more orders', 'An ingredient ran out'];

function offset(y, m, d) {
  const probe = new Date(Date.UTC(y, m - 1, d, 12));
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' }).formatToParts(probe).find(p => p.type === 'timeZoneName').value;
  const h = Number(name.replace('GMT', '') || 0);
  return (h < 0 ? '-' : '+') + pad(Math.abs(h)) + ':00';
}
const local = (y, m, d, hhmm) => y + '-' + pad(m) + '-' + pad(d) + 'T' + hhmm + ':00' + offset(y, m, d);
const plus = (iso, minutes) => toIso(Date.parse(iso) + minutes * 60000, 'America/New_York');

function remark(data, id, at, stars) {
  const order = data.orders.find(o => o.id === id);
  const c = feedback.context(data, order, at), reported = c.reported.length > 0;
  const used = feedback.textUses(data);
  const open = COMMENTS[stars].filter(([, claims = []]) => claims.some(k => ABOUT_REPORT.test(k)) === reported && feedback.fits(claims, c));
  const chosen = open.find(([text]) => !used.has(text)) || open.find(([text]) => used.get(text) < feedback.MAX_TEXT);
  return chosen ? chosen[0] : null;
}

function authored(data) {
  const keep = x => !HISTORY.test(x.id);
  return { ...data, orders: data.orders.filter(keep), notices: data.notices.filter(keep) };
}

function simulate(base) {
  const { PRICE_CHANGES, OBSERVED } = require('../dataset/generate.cjs');
  const seed = { ...structuredClone(base), orders: [], notices: [] };
  const first = new Map();
  for (const [, id, before] of PRICE_CHANGES) if (!first.has(id)) first.set(id, before);
  for (const d of seed.dishes) if (first.has(d.id)) d.price_cents = first.get(d.id);
  const pending = PRICE_CHANGES.filter(([, item_id]) => Object.hasOwn(REGULARS, item_id)).map(([date, item_id, , price_cents]) => ({ at: localIso(date, 6 * 60), item_id, price_cents }));
  const f = fixture({ seed, now: local(FROM[0], FROM[1], 1, '08:00') });
  let events = 0;
  const ev = (at, operation, payload) => { f.setNow(at); const r = f.event({ event_id: 'history-' + (++events), at, operation, payload }); if (r.status !== 'committed') throw Error(operation + ' ' + r.status + ' ' + (r.message || '')); };
  const reprice = until => {
    while (pending.length && Date.parse(pending[0].at) <= Date.parse(until)) {
      const c = pending.shift();
      ev(Date.parse(c.at) < Date.parse(f.ctx.virtual_now) ? f.ctx.virtual_now : c.at, 'menu_item.price_changed', { item_id: c.item_id, price_cents: c.price_cents });
    }
  };
  const call = (at, name, args) => { f.setNow(at); return f.call(name, args); };
  for (let y = FROM[0], m = FROM[1]; y < TO[0] || (y === TO[0] && m <= TO[1]); m === 12 ? (y++, m = 1) : m++) {
    const days = [...new Set([1 + rnd(13), 14 + rnd(14), ...(rnd(2) === 0 ? [8 + rnd(12)] : [])])].sort((a, b) => a - b);
    for (const day of days) {
      reprice(local(y, m, day, '06:00'));
      const data = f.data();
      const weekday = DAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
      let placedAt = null, preview = null, args = null, restaurant = null;
      for (const base of shuffled(TIMES)) {
        const minutes = Number(base.slice(0, 2)) * 60 + Number(base.slice(3)) + 5 * rnd(6);
        const hhmm = pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
        const at = local(y, m, day, hhmm);
        const workdayLunch = !['sat', 'sun'].includes(weekday) && hhmm < '15:00';
        const address = data.addresses.find(a => a.label === (workdayLunch ? 'Office' : 'Home'));
        const choices = data.restaurants.filter(r => r.hours[weekday].length && r.zones.some(z => z.zone_id === address.zone_id));
        if (!choices.length || Date.parse(at) <= Date.parse(f.ctx.virtual_now)) continue;
        restaurant = pick(choices);
        const dishes = data.dishes.filter(x => x.restaurant_id === restaurant.id && x.available && Object.hasOwn(REGULARS, x.id) && OBSERVED.orderable(x.id, at));
        call(at, 'plateway.cart.get', {});
        const cart = f.data().cart;
        for (const line of cart.lines) call(at, 'plateway.cart.remove_item', { line_id: line.id });
        for (const dish of shuffled(dishes).slice(0, 1 + rnd(3))) {
          const options = dish.option_groups.flatMap(g => shuffled(g.options).slice(0, g.required ? g.min : rnd(3) === 0 ? 1 : 0).map(o => o.id));
          call(at, 'plateway.cart.add_item', { item_id: dish.id, option_ids: options, quantity: 1 + (rnd(4) === 0 ? 1 : 0), label: rnd(6) === 0 ? nextLabel(address.label) : null });
        }
        args = { address_id: address.id, card_id: rnd(3) === 0 ? 'c-3' : 'c-1', when: { mode: 'asap' }, tip_cents: pick([0, 200, 300, 300, 400, 500]) };
        preview = call(at, 'plateway.checkout.preview', args);
        if (preview.token) { placedAt = at; break; }
      }
      if (!placedAt) continue;
      const placed = call(placedAt, 'plateway.orders.place', { ...args, token: preview.token });
      if (placed.status !== 'committed') throw Error('place ' + placed.status + ' ' + placed.message);
      const id = placed.order_id, roll = rnd(100);
      if (roll < 5) { ev(plus(placedAt, 6), 'order.rejected', { order_id: id, reason: REJECTIONS[Number(id.slice(2)) % REJECTIONS.length] }); continue; }
      if (roll >= 95) {
        const at = plus(placedAt, 2);
        const p = call(at, 'plateway.orders.cancel.preview', { order_id: id });
        const c = call(at, 'plateway.orders.cancel.confirm', { order_id: id, token: p.token });
        if (c.status !== 'committed') throw Error('cancel ' + c.status);
        continue;
      }
      ev(plus(placedAt, 3 + rnd(8)), 'order.accepted', { order_id: id });
      const order = f.data().orders.find(o => o.id === id);
      ev(plus(placedAt, restaurant.prep_minutes + 4 + rnd(6)), 'order.picked_up', { order_id: id });
      const deliveredAt = plus(order.estimated_delivery_at, rnd(9) - 3);
      ev(deliveredAt, 'order.delivered', { order_id: id });
      let last = deliveredAt;
      if (rnd(100) < 8) {
        const line = pick(f.data().orders.find(o => o.id === id).lines);
        last = plus(deliveredAt, 10 + rnd(110));
        const r = call(last, 'plateway.orders.report_issue', { order_id: id, lines: [{ line_id: line.id, kind: pick(['missing', 'wrong']) }] });
        if (r.status !== 'committed') throw Error('report ' + r.status + ' ' + r.message);
      }
      if (rnd(100) < 45) {
        const [stars, written] = pick(RATINGS);
        const at = plus(last, 15 + rnd(105));
        const text = written ? remark(f.data(), id, at, stars) : null;
        const r = call(at, 'plateway.orders.rate', { order_id: id, stars, ...(text ? { text } : {}) });
        if (r.status !== 'committed') throw Error('rate ' + r.status + ' ' + r.message);
      }
    }
  }
  return f.data();
}

function relabel(generated) {
  const map = new Map();
  const id = old => { if (!map.has(old)) map.set(old, old.replace(/-(\d+)$/, '-h$1')); return map.get(old); };
  const text = value => value.replace(LIVE_ID, (whole, prefix, num) => prefix + '-h' + num);
  for (const o of generated.orders) {
    o.id = id(o.id);
    for (const l of o.lines) l.id = id(l.id);
    for (const r of o.refunds) { r.id = id(r.id); if (r.line_id) r.line_id = id(r.line_id); }
    for (const t of o.timeline) t.note = text(t.note);
  }
  for (const n of generated.notices) {
    n.id = id(n.id);
    n.order_id = id(n.order_id);
    if (n.line_id) n.line_id = id(n.line_id);
    n.title = text(n.title);
    n.body = text(n.body);
  }
  return generated;
}

function build(current) {
  state = SEED;
  LABEL_TURN.Home = 0;
  LABEL_TURN.Office = 0;
  const base = authored(current);
  const history = relabel(simulate(base));
  return { out: { ...base, orders: [...history.orders, ...base.orders], notices: [...history.notices, ...base.notices] }, history };
}

function main() {
  const current = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const { out, history } = build(current);
  const binding = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/binding.json'), 'utf8'));
  plugin.validateSeed({ app_id: 'plateway', virtual_now: JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/clock.json'), 'utf8')).initial_time, binding }, out);
  if (process.argv.includes('--check')) {
    const same = JSON.stringify(out, null, 2) + '\n' === fs.readFileSync(FILE, 'utf8');
    console.log(same ? 'fixture history is up to date' : 'fixture history differs from the generator output');
    process.exitCode = same ? 0 : 1;
    return;
  }
  fs.writeFileSync(FILE, JSON.stringify(out, null, 2) + '\n');
  console.log(JSON.stringify({ generated_orders: history.orders.length, generated_notices: history.notices.length, first: history.orders[0].placed_at, last: history.orders[history.orders.length - 1].placed_at }));
}

if (require.main === module) main();
module.exports = { build, authored, remark, RATINGS, COMMENTS, HISTORY, LIVE_ID, SEED, FROM, TO };
