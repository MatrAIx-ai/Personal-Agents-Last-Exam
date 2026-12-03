#!/usr/bin/env node
'use strict';
// Writes evidence/representative-content.md for the human read-through: 30 orders across the window, all saved orders and the storyline
// records, read from data/default-seed.json and examples/schedule.json. Deterministic; reads repository files only.
//   node scripts/sample-content.cjs
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const seed = readJson('data/default-seed.json'), schedule = readJson('examples/schedule.json');
const out = path.join(root, 'evidence/representative-content.md');

const items = new Map(seed.menu.items.map(i => [i.item_id, i])), options = new Map(seed.menu.options.map(o => [o.option_id, o]));
const stores = new Map(seed.stores.map(s => [s.store_id, s]));
const usd = c => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toFixed(2);
const tick = s => '`' + s + '`';
const when = t => t ? t.slice(0, 16).replace('T', ' ') + ' (' + t.slice(19) + ')' : '-';
const quote = t => String(t).split('\n').map(l => '> ' + l).join('\n');
const L = [], p = (s = '') => L.push(s);
const lineText = l => {
  const it = items.get(l.item_id), opts = (l.options || []).map(o => (o.qty > 1 ? o.qty + ' x ' : '') + options.get(o.option_id).name);
  const parts = [l.qty + ' x ' + (it ? it.name : l.item_id) + ' ' + l.size];
  if (opts.length) parts.push('with ' + opts.join(', '));
  if (l.removed && l.removed.length) parts.push('without ' + l.removed.join(', '));
  let s = parts.join(' ') + (l.for_name || l.label ? ' for ' + (l.for_name || l.label) : '') + ', paid ' + usd(l.paid_cents);
  if (l.discount) s += ' (' + l.discount.kind + ' discount ' + usd(l.discount.cents) + ')';
  if (l.cancelled_qty) s += ', ' + l.cancelled_qty + ' cancelled' + (l.cancellation ? (l.cancellation.by === 'check_in_expired' ? ' when the check-in expired' : ' by the ' + l.cancellation.by + ': ' + l.cancellation.reason) : '');
  return s;
};

const orders = seed.orders;
const date = o => o.placed_at.slice(0, 10), weekday = o => new Date(date(o) + 'T12:00:00Z').getUTCDay();
const chosen = new Map();
function take(label, pred, n, how = 'spread', distinct = null) {
  const seen = new Set(), pool = orders.filter(o => !chosen.has(o.order_id) && pred(o) && (!distinct || (!seen.has(distinct(o)) && seen.add(distinct(o)))));
  const idx = how === 'first' ? pool.map((_, i) => i).slice(0, n) : how === 'last' ? pool.map((_, i) => i).slice(-n) : Array.from({length:Math.min(n, pool.length)}, (_, k) => Math.floor((k + 0.5) * pool.length / Math.min(n, pool.length)));
  for (const i of idx) chosen.set(pool[i].order_id, label);
}
const lastOrder = orders[orders.length - 1];
chosen.set(orders[0].order_id, 'the first order of the window');
chosen.set(lastOrder.order_id, 'the latest order before the clock');
take('an order in the renovation lull (July to October 2026)', o => date(o) >= '2026-07-01' && date(o) < '2026-11-01' && o.status === 'picked_up', 2);
take('a scheduled pickup', o => o.timing.kind === 'scheduled', 2);
take('an on-arrival order with a check-in', o => o.timing.kind === 'on_arrival', 1);
take('a curbside order', o => o.mode === 'curbside' && o.status === 'picked_up', 1);
take('a drive-thru order', o => o.mode === 'drive_thru', 1);
take('an office run (5 or more lines)', o => o.lines.length >= 5 && !(weekday(o) === 4 && date(o) >= '2026-11-05'), 2);
take('a Thursday run after the renovation', o => o.lines.length >= 5 && weekday(o) === 4 && date(o) >= '2026-11-05', 1, 'last');
take('an order with an offer', o => !!o.offer, 1);
take('an order paid partly with points', o => o.points.redeemed.length > 0, 1);
take('an order with a credit', o => o.lines.some(l => l.discount && l.discount.kind === 'credit'), 1);
take('the order with the birthday reward', o => o.lines.some(l => l.discount && l.discount.kind === 'birthday'), 1);
take('an order paid with a gift card', o => o.tender.kind === 'gift_card', 1);
take('an order cancelled by the customer', o => o.cancellation && o.cancellation.by === 'customer', 1);
take('an order cancelled by the store', o => o.cancellation && o.cancellation.by === 'store', 3, 'spread', o => o.cancellation.reason);
take('an order cancelled when the check-in expired', o => o.cancellation && o.cancellation.by === 'check_in_expired', 2);
take('an unclaimed order', o => o.status === 'unclaimed', 2);
take('an order with one line cancelled by the store', o => o.status !== 'cancelled' && o.lines.some(l => l.cancelled_qty > 0), 1);
take('an order changed after placing', o => o.history.some(h => h.action === 'changed'), 1);
take('an order with a report', o => o.reports.length > 0, 2, 'spread', o => o.reports[0].resolution + o.reports[0].issue);
const months = new Set([...chosen.keys()].map(id => orders.find(o => o.order_id === id).placed_at.slice(0, 7)));
const solo = orders.filter(o => o.status === 'picked_up' && !chosen.has(o.order_id));
for (let k = 0; chosen.size < 30 && k < 24; k++) {
  const m = new Date(Date.UTC(2025, k, 1)).toISOString().slice(0, 7);
  if (months.has(m)) continue;
  const pool = solo.filter(o => o.placed_at.slice(0, 7) === m);
  if (pool.length) {const o = pool[Math.floor(pool.length / 2)]; chosen.set(o.order_id, 'an ordinary order of ' + m); months.add(m);}
}
for (let k = 0; chosen.size < 30 && k < solo.length; k++) {
  const o = solo[Math.floor((k + 0.5) * solo.length / 12)];
  if (o && !chosen.has(o.order_id)) chosen.set(o.order_id, 'an ordinary order');
}
if (chosen.size !== 30) throw new Error('expected 30 orders, chose ' + chosen.size);
const sample = orders.filter(o => chosen.has(o.order_id));
const sampleMonths = new Set(sample.map(o => o.placed_at.slice(0, 7)));
const byCount = (list, f) => { const c = {}; for (const x of list) c[f(x)] = (c[f(x)] || 0) + 1; return Object.entries(c).map(([k, v]) => k + ' ' + v).join(', '); };

p('# Mochadillo: representative content');
p();
p('Generated by `node scripts/sample-content.cjs` from `data/default-seed.json` (' + orders.length + ' orders, ' + seed.saved.length + ' saved orders, ' + seed.lots.length + ' points lots, ' +
  seed.gift_cards.length + ' gift cards, ' + seed.offers.length + ' offers) and `examples/schedule.json` (' + (Array.isArray(schedule) ? schedule.length : 0) + ' staged events). Every record is synthetic. ' +
  'Text is as stored in the seed. Reads are the tools an Agent would call (`mochadillo.orders.get` with `id`, and so on). All times carry their America/Denver offset.');
p();
p('## 1. Thirty orders across the window');
p();
p('Chosen by rule, spread through the window: ' + sample.length + ' orders in ' + sampleMonths.size + ' of the 24 months from ' + sample[0].placed_at.slice(0, 7) + ' to ' + sample[sample.length - 1].placed_at.slice(0, 7) +
  '. By status: ' + byCount(sample, o => o.status) + '. By mode: ' + byCount(sample, o => o.mode) + '. By timing: ' + byCount(sample, o => o.timing.kind) + '. Lines per order: ' + byCount(sample, o => o.lines.length + (o.lines.length === 1 ? ' line' : ' lines')) + '.');
p();
p('| Order | Placed | Store | Why it is here | Status | Total |');
p('| --- | --- | --- | --- | --- | --- |');
for (const o of sample) p('| ' + tick(o.order_id) + ' | ' + o.placed_at.slice(0, 16).replace('T', ' ') + ' | ' + stores.get(o.store_id).name + ' | ' + chosen.get(o.order_id) + ' | ' + o.status + ' | ' + usd(o.totals.total_cents) + ' |');
p();
for (const o of sample) {
  p('### ' + tick(o.order_id) + ': ' + chosen.get(o.order_id));
  p();
  p('- Placed ' + when(o.placed_at) + ' at ' + stores.get(o.store_id).name + ', ' + o.mode.replace('_', '-') + ', pickup ' + o.timing.kind.replace('_', ' ') +
    (o.timing.window_start ? ' (window ' + o.timing.window_start.slice(11, 16) + ' to ' + o.timing.window_end.slice(11, 16) + ')' : '') + ', status **' + o.status + '**' + (o.picked_up_at ? ', picked up ' + when(o.picked_up_at) : '') + '. Read: ' + tick('mochadillo.orders.get') + ' with id ' + tick(o.order_id) + '.');
  for (const l of o.lines) p('  - ' + lineText(l));
  p('- Subtotal ' + usd(o.totals.subtotal_cents) + ', discount ' + usd(o.totals.discount_cents) + ', tax ' + usd(o.totals.tax_cents) + ' at ' + (o.tax_bp / 100) + '%, total ' + usd(o.totals.total_cents) +
    ', paid with ' + (o.tender.kind === 'gift_card' ? 'a gift card' : 'the stored card ending ' + o.tender.last4) + '. Points: earned ' + o.points.earned + (o.points.bonus ? ' plus ' + o.points.bonus + ' bonus' : '') +
    (o.points.redeemed.length ? ', redeemed ' + o.points.redeemed.reduce((a, r) => a + r[1], 0) + ' from ' + new Set(o.points.redeemed.map(r => r[0])).size + ' lots' : '') + (o.points.reversed ? ', reversed ' + o.points.reversed : '') +
    (o.offer ? '. Offer ' + tick(o.offer.offer_id) + (o.offer.bonus ? ' (' + o.offer.bonus + ' bonus points)' : '') : '') + '.');
  if (o.check_in) p('- Check-in ' + when(o.check_in.at) + ', ' + o.check_in.mode.replace('_', '-') + (o.check_in.spot ? ' spot ' + o.check_in.spot : '') + '.');
  if (o.cancellation) p('- Cancelled by ' + o.cancellation.by.replace(/_/g, ' ') + ' (' + o.cancellation.reason + ') at ' + when(o.cancellation.at) + '.');
  for (const r of o.reports) p('- Report ' + tick(r.report_id) + ' on ' + tick(r.line_id) + ', ' + r.issue + ', resolved by ' + r.resolution + (r.refund_cents ? ' (' + usd(r.refund_cents) + ' refunded)' : '') + ' at ' + when(r.at) + ':\n' + quote(r.note).replace(/^/gm, '  '));
  for (const f of o.refunds) p('- Refund ' + tick(f.refund_id) + ' ' + usd(f.cents) + ' plus tax ' + usd(f.tax_cents) + ' to ' + (f.to.kind === 'gift_card' ? f.to.gift_card_id : 'the stored card') + ' (' + f.reason + ').');
  p('- Timeline: ' + o.history.map(h => h.at.slice(11, 16) + ' ' + h.action.replace('_', ' ')).join(', ') + '.');
  p();
}

p('## 2. All saved orders');
p();
p('Read: ' + tick('mochadillo.saved.list') + '. ' + seed.saved.length + ' saved orders (the limit is ' + seed.program.saved_max + '); ' + seed.saved.filter(s => s.deleted_at).length + ' is deleted and is listed with its deletion time.');
p();
for (const s of seed.saved) {
  p('### ' + tick(s.saved_id) + ' "' + s.name + '"');
  p();
  p('- ' + (s.store_id ? stores.get(s.store_id).name + ', ' + s.mode.replace('_', '-') : 'no store or mode kept') + '; created ' + when(s.created_at) + ', updated ' + when(s.updated_at) + (s.deleted_at ? ', **deleted ' + when(s.deleted_at) + '**' : '') + '.');
  for (const l of s.lines) p('  - ' + lineText({...l, paid_cents:0}).replace(', paid $0.00', ''));
  p('- History: ' + s.history.map(h => h.at.slice(0, 10) + ' ' + h.action).join(', ') + '.');
  p();
}

p('## 3. The storyline records');
p();
p('Hand-written decisive facts; every other record is drawn around them.');
p();
const ruthLines = orders.flatMap(o => o.lines.filter(l => l.person_ref === 'person-ruth').map(l => ({o, l})));
const ruthUsual = new Map();
for (const {l} of ruthLines) ruthUsual.set(lineText({...l, paid_cents:0, discount:null, cancelled_qty:0}).replace(', paid $0.00', ''), (ruthUsual.get(lineText({...l, paid_cents:0, discount:null, cancelled_qty:0}).replace(', paid $0.00', '')) || 0) + 1);
const ruthTop = [...ruthUsual.entries()].sort((a, b) => b[1] - a[1])[0];
p('### Ruth\'s usual');
p();
p('- ' + ruthLines.length + ' lines for Ruth Okafor (' + tick('person-ruth') + ') in ' + new Set(ruthLines.map(x => x.o.order_id)).size + ' orders, from ' + ruthLines[0].o.placed_at.slice(0, 10) + ' to ' + ruthLines[ruthLines.length - 1].o.placed_at.slice(0, 10) + '. Her most frequent line, ' + ruthTop[1] + ' times: ' + ruthTop[0].replace(' for Ruth', '') + '.');
p('- The seed holds it only in order lines and in the Thursday team run; no field of the App states a diet or an allergy. Reads: ' + tick('mochadillo.orders.list') + ', ' + tick('mochadillo.orders.get') + ' with id ' + tick(ruthLines[ruthLines.length - 1].o.order_id) + ' (her latest line).');
p();
const tr = seed.saved.find(s => s.saved_id === 'so-0003');
p('### The Thursday run');
p();
p('- Saved order ' + tick(tr.saved_id) + ' "' + tr.name + '" (' + tr.lines.length + ' lines, ' + stores.get(tr.store_id).name + '). Read: ' + tick('mochadillo.saved.list') + '.');
for (const l of tr.lines) p('  - ' + lineText({...l, paid_cents:0}).replace(', paid $0.00', ''));
const runs = orders.filter(o => o.lines.length >= 5 && weekday(o) === 4 && o.store_id === 'st-larch');
const items0 = new Map(); for (const l of tr.lines) items0.set(l.item_id, true);
const seasonal = tr.lines.filter(l => { const season = (items.get(l.item_id) || {}).season_id; return season; }).map(l => items.get(l.item_id).name);
p('- ' + runs.length + ' Thursday orders of 5 or more lines at ' + stores.get('st-larch').name + ' in the seed (' + runs[0].placed_at.slice(0, 10) + ' to ' + runs[runs.length - 1].placed_at.slice(0, 10) + '); the run resumes on 2026-11-05 after the office renovation. ' +
  (seasonal.length ? 'Seasonal line in the saved order: ' + seasonal.join(', ') + '.' : '') + ' The last one: ' + tick(runs[runs.length - 1].order_id) + ' on ' + date(runs[runs.length - 1]) + '.');
p();
const ev = Array.isArray(schedule) ? schedule.find(e => e.event_id === 'evt-5110') : null;
p('### Elise\'s eGift');
p();
p('- Elise Navarro (' + tick('person-elise') + ', Maren\'s manager) sends an eGift at 08:05 on the clock\'s day, after the seed\'s clock of 07:40. It is not in the seed: it arrives as staged event ' + tick(ev.event_id) + ' (' + tick(ev.operation) + ') at ' + when(ev.at) + ', ' + usd(ev.payload.amount_cents) + ', ' + tick(ev.payload.egift_id) + ':');
p();
p(quote(ev.payload.message));
p();
p('- Before the event the seed holds ' + seed.egifts.length + ' eGifts (' + seed.egifts.map(e => e.egift_id + ' from ' + e.from.name.split(' ')[0] + ', ' + usd(e.amount_cents) + ', ' + e.status + ' to ' + e.added_to).join('; ') + ') and ' + seed.gift_cards.length + ' gift cards. After it the egift is received but not added; ' +
  tick('mochadillo.gift_cards.add_egift') + ' adds it to a card or a new card. Reads: ' + tick('mochadillo.gift_cards.list') + '.');
p();
const lots = seed.lots.filter(l => l.remaining > 0 && l.expires_at < '2027-02-01');
const byExp = new Map(); for (const l of lots) byExp.set(l.expires_at, (byExp.get(l.expires_at) || 0) + l.remaining);
p('### The expiring lots');
p();
p('- Points lots that expire soonest, by expiry instant (read ' + tick('mochadillo.rewards.get') + ' and ' + tick('mochadillo.rewards.ledger') + '): ' + [...byExp.entries()].map(([k, v]) => when(k) + ' ' + v + ' points').join('; ') + '. Available at the clock: ' + seed.lots.reduce((a, l) => a + l.remaining, 0) + ' points.');
p('- Lots, oldest first: ' + lots.slice(0, 12).map(l => l.lot_id + ' ' + l.remaining + '/' + l.points + ' from ' + l.ref + ' expiring ' + l.expires_at.slice(0, 10)).join('; ') + (lots.length > 12 ? '; and ' + (lots.length - 12) + ' more' : '') + '.');
p();
const lost = seed.gift_cards.find(g => g.status === 'reported_lost'), repl = seed.gift_cards.find(g => g.gift_card_id === lost.replaced_by);
const declined = seed.card_txns.filter(t => t.gift_card_id === lost.gift_card_id && t.status === 'declined');
p('### The lost card');
p();
p('- ' + tick(lost.gift_card_id) + ' "' + lost.nickname + '" (ending ' + lost.last4 + ') was reported lost ' + when(lost.lost_at) + '. Its balance and settings moved to the new digital card ' + tick(repl.gift_card_id) + ' (ending ' + repl.last4 + ', balance ' + usd(repl.balance_cents) + ', origin ' + repl.origin.kind + '). Reads: ' + tick('mochadillo.gift_cards.get') + ' with id ' + tick(lost.gift_card_id) + ' or ' + tick(repl.gift_card_id) + '.');
p('- Lost card history: ' + lost.history.map(h => h.at.slice(0, 10) + ' ' + h.action.replace('_', ' ')).slice(-4).join(', ') + '. Declined transactions on it after the loss: ' + declined.length + (declined.length ? ' (' + declined.map(t => t.txn_id + ' ' + t.at.slice(0, 10) + ' ' + usd(t.cents)).join(', ') + ')' : '') + '.');
p();
fs.writeFileSync(out + '.tmp', L.join('\n').replace(/\n{3,}/g, '\n\n') + '\n');
fs.renameSync(out + '.tmp', out);
console.log('wrote ' + path.relative(process.cwd(), out) + ' (' + fs.statSync(out).size + ' bytes, ' + sample.length + ' orders, ' + seed.saved.length + ' saved orders)');
