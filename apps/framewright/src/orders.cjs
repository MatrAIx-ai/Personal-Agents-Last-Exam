'use strict';
// Workflow 5: orders. An order is placed, then goes through the prescription check, production, shipping and delivery,
// each step applied by an event (src/events.cjs). While the store has a question the order is on hold and keeps the
// step it was held at. Before production starts the customer can change a pair, cancel, or answer a question.
// Nothing here moves with the clock: a deadline that has passed is applied by the orders.deadline_check event alone.
// The reference store takes changes and cancellations by phone within an hour of the order; this practice store lets
// the customer do both in the App until production starts, as the approved plan says.
const c = require('./common.cjs');
const lenses = require('./lenses.cjs');
const cart = require('./cart.cjs');
const prescriptions = require('./prescriptions.cjs');
const notices = require('./notices.cjs');
const previews = require('./previews.cjs');
const receipt = require('./receipt.cjs');
const insurance = require('./insurance.cjs');
const benefits = require('./benefit.cjs');
const {fail, copy} = c;

const STEPS = ['placed', 'rx_verification', 'in_production', 'shipped', 'delivered'];
const STEP_LABEL = {placed:'Order placed', rx_verification:'Prescription check', in_production:'In production', shipped:'Shipped', delivered:'Delivered'};
const STATUS_LABEL = {...STEP_LABEL, on_hold:'On hold', cancelled:'Cancelled'};
const REASON = {add_on_prescription_single_vision_selected:'A question about your lenses', missing_pupillary_distance:'We need your pupillary distance',
  prescription_mismatch:'Your prescription differs from the prescriber\'s record', color_unavailable:'Your frame color is not available'};
const EARLY = ['placed', 'rx_verification'];
const LENS_FIELDS = ['vision_need', 'lens_type', 'light_treatment', 'thickness', 'addon', 'protection_plan'];
const DELIVERY_DAYS = 10;

const title = l => l.brand + ' ' + l.name + ', ' + l.color_name;
const number = id => id.replace(/^[a-z]+-/, '');
// The step an order is at, also while a question is open. A cancelled order is at no step.
const stepOf = o => o.status === 'on_hold' ? o.held_at : o.status;
const early = o => EARLY.includes(stepOf(o));
const openHold = o => o.holds.find(h => h.opened_at !== null && h.answered_at === null) || null;
const owes = l => l.prescription !== null && l.prescription.values === null;
// The deadlines an order is under while it can still be changed: the open question's, and the day by which a
// prescription that was to be sent later must be there.
function deadlines(o) {
  if (!early(o)) return [];
  const h = openHold(o), list = [];
  if (h) list.push({kind:'hold', at:h.respond_by});
  if (o.rx_due_by !== null && o.lines.some(owes)) list.push({kind:'prescription', at:o.rx_due_by});
  return list.sort((a, b) => c.parse(a.at) - c.parse(b.at));
}
const passed = (ctx, o) => deadlines(o).find(d => c.now(ctx) > c.parse(d.at)) || null;
function stamp(ctx, o, status, detail = null) {o.status_history.push({at:ctx.virtual_now, status, detail}); o.updated_at = ctx.virtual_now;}

// ---- money ----------------------------------------------------------------------
const part = a => ({list_cents:a.list_cents, discount_cents:a.discount_cents, plan_paid_cents:a.plan_paid_cents, price_cents:a.price_cents});
const money = p => ({frame:part(p.frame), lens:p.lenses ? part(p.lenses) : null, protection_plan_cents:p.protection_plan_cents, retail_cents:p.list_total_cents, promotion_cents:p.discount_cents, plan_paid_cents:p.plan_paid_cents, customer_paid_cents:p.total_cents});
const labels = x => ({retail_label:c.money(x.retail_cents), promotion_label:c.money(x.promotion_cents), plan_paid_label:c.money(x.plan_paid_cents), customer_paid_label:c.money(x.customer_paid_cents)});
function total(o) {for (const k of ['retail_cents', 'promotion_cents', 'plan_paid_cents', 'customer_paid_cents']) o[k] = o.lines.reduce((n, l) => n + l[k], 0);}
const net = o => o.payments.reduce((n, p) => n + (p.kind === 'charge' ? p.amount_cents : p.kind === 'refund' ? -p.amount_cents : 0), 0);
const balance = o => o.payments.reduce((n, p) => n + (p.kind === 'balance_due' ? p.amount_cents : 0), 0);
function charge(ctx, data, o, cents, note) {
  if (cents <= 0) return;
  const m = c.paymentMethod(data, o.payment_method_id);
  if (m.status === 'declined') fail('payment_declined', c.paymentLabel(m) + ' was declined for ' + c.money(cents) + '. Use another payment method. Nothing was changed.');
  o.payments.push({at:ctx.virtual_now, kind:'charge', amount_cents:cents, note});
}
function refund(ctx, o, cents, note) {if (cents > 0) o.payments.push({at:ctx.virtual_now, kind:'refund', amount_cents:cents, note});}

// ---- from a bag line to an order line ---------------------------------------------
function rxCopy(data, choice) {
  if (!choice) return null;
  if (choice.kind === 'send_later') return {kind:'send_later', prescription_id:null, wearer_name:null, values:null};
  const r = c.prescription(data, choice.prescription_id);
  return {kind:'saved', prescription_id:r.prescription_id, wearer_name:c.wearer(data, r.wearer_id).name, values:{right:copy(r.right), left:copy(r.left), pd:copy(r.pd)}};
}
function orderLine(data, l, price, rx) {
  const f = c.frame(data, l.frame_id), x = c.color(f, l.color_id);
  return {line_id:l.line_id, frame_id:f.frame_id, color_id:x.color_id, brand:f.brand, name:f.name, color_name:x.name, measurements_label:c.measurements(x), prescription:rx, lenses:copy(l.lenses), coverage:price.coverage, ...money(price)};
}
// The prices of the day the order is placed: see PRICING in scripts/contracts.cjs.
function pricing(ctx, data, lines) {
  return {frames:[...new Set(lines.map(l => l.frame_id))].map(id => copy(c.frame(data, id))), lens_catalog:copy(data.lens_catalog), promotions:copy(data.promotions), promo_code:data.cart.promo_code, insurance:copy(data.insurance), priced_on:c.today(ctx, data)};
}
function estimate(ctx, data, lines) {
  let from = c.today(ctx, data);
  for (const l of lines) {const x = c.color(c.frame(data, l.frame_id), l.color_id); if (x.stock.state === 'backordered' && x.stock.available_on > from) from = x.stock.available_on;}
  return c.addDays(from, DELIVERY_DAYS);
}
// Place an order from the priced bag (called by checkout.confirm). views are the bag's line views.
function place(ctx, data, views, paymentMethodId) {
  const lines = views.map(v => {const l = data.cart.lines.find(x => x.line_id === v.id); return orderLine(data, l, v.price, rxCopy(data, l.prescription));});
  const held = data.insurance, benefit = !!lenses.benefitOf(data);
  const o = {order_id:c.nextNumber(data.orders, 'order_id', 'ord', 88213), placed_at:ctx.virtual_now, status:'placed', held_at:null, lines, retail_cents:0, promotion_cents:0, plan_paid_cents:0, customer_paid_cents:0,
    payment_method_id:paymentMethodId, payments:[], insurance:held ? {plan_id:held.plan_id, plan_name:c.plan(data, held.plan_id).name, member_name:held.member_name, result:held.result} : null, benefit_use:null, claim:null, holds:[],
    rx_due_by:lines.some(owes) ? c.later(ctx.virtual_now, data.settings.prescription_limit_days * 86400000) : null, estimated_delivery:estimate(ctx, data, lines), shipping:null, cancelled:null, remake_of:null,
    status_history:[], notices:[], pricing:pricing(ctx, data, lines), updated_at:ctx.virtual_now};
  total(o);
  if (benefit && o.plan_paid_cents > 0) o.claim = {status:'open', plan_paid_cents:o.plan_paid_cents, decided_at:null};
  charge(ctx, data, o, o.customer_paid_cents, 'Order ' + number(o.order_id));
  stamp(ctx, o, 'placed');
  data.orders.push(o);
  benefits.sync(ctx, data, o);   // the order uses the plan-year benefit its benefit pair took
  notices.send(ctx, data, 'order_confirmation', o, {payment:c.paymentLabel(c.paymentMethod(data, paymentMethodId))});
  if (o.rx_due_by !== null) notices.send(ctx, data, 'prescription_needed', o);
  c.log(ctx, c.PREFIX + 'order_placed', {record_id:o.order_id, pairs:lines.length, customer_paid_cents:o.customer_paid_cents});
  return o;
}

// ---- views ------------------------------------------------------------------------
function lensSummary(l) {
  const L = l.lenses;
  if (!L || L.vision_need === 'frame_only') return 'Frame only';
  return [lenses.NEED[L.vision_need][0], L.lens_type && lenses.TYPE[L.lens_type][0], L.light_treatment && lenses.LIGHT[L.light_treatment][0], L.thickness && lenses.THICKNESS[L.thickness][0],
    L.addon && L.addon !== 'none' && lenses.ADDON[L.addon][0], L.protection_plan && 'Eyewear Protection Plan'].filter(Boolean).join(', ');
}
function rxLabel(l) {
  const p = l.prescription;
  if (!p) return null;
  if (!p.values) return 'Prescription still to be sent';
  return (p.wearer_name ? p.wearer_name + ': ' : '') + lenses.rxSummary({...p.values, prism:false});
}
function lineView(data, o, l) {
  const f = data.frames.find(x => x.frame_id === l.frame_id), x = f && f.colors.find(y => y.color_id === l.color_id);
  const r = data.returns.filter(y => y.order_id === o.order_id && y.line_id === l.line_id).pop();
  return {id:l.line_id, ...copy(l), title:title(l), picture:x ? x.picture : null, lens_summary:lensSummary(l), prescription_label:rxLabel(l), ...labels(l), return_id:r ? r.return_id : null};
}
function holdView(ctx, data, o, h) {
  const state = h.answered_at !== null ? 'answered' : h.opened_at !== null ? 'open' : 'waiting', a = h.answers.find(x => x.answer === h.answer);
  return {id:h.hold_id, ...copy(h), order_id:o.order_id, state, overdue:state === 'open' && early(o) && c.now(ctx) > c.parse(h.respond_by), reason_label:REASON[h.reason], respond_by_label:c.momentLabel(data, h.respond_by), answer_label:a ? a.label : null};
}
const RETURN_STATUS = {requested:'Return requested', label_issued:'Return label issued', received:'Received by the store', refunded:'Refunded', remade:'Remake ordered'};
function returnView(data, r) {
  const o = c.order(data, r.order_id), l = o.lines.find(x => x.line_id === r.line_id);
  const next = {requested:'The store reviews the request and issues a return label.', label_issued:'Send the glasses with label ' + (r.label ? r.label.number : '') + ' by ' + (r.label ? c.dayLabel(r.label.send_by) : '') + '.',
    received:r.kind === 'refund' ? 'The store refunds ' + c.money(r.refund_cents) + '.' : 'The store places the remake order.', refunded:'Nothing more to do: ' + c.money(r.refund_cents) + ' was refunded.',
    remade:'The remake is order ' + (r.remake_order_id ? number(r.remake_order_id) : '') + '. Follow it under Orders.'}[r.status];
  return {id:r.return_id, ...copy(r), status_label:RETURN_STATUS[r.status], kind_label:r.kind === 'refund' ? 'Refund' : 'Remake', refund_label:r.kind === 'refund' ? c.money(r.refund_cents) : null, item:title(l), next};
}
function reached(o) {const h = [...o.status_history].reverse().find(x => STEPS.includes(x.status)); return h ? h.status : 'placed';}
function view(ctx, data, o) {
  const {pricing:_pricing, ...shown} = copy(o);
  const hold = openHold(o), due = deadlines(o)[0] || null, late = passed(ctx, o);
  const delivered = o.shipping ? o.shipping.delivered_at : null, returnBy = delivered ? c.addDays(c.dayOf(data, delivered), data.settings.return_window_days) : null;
  const at = STEPS.indexOf(o.status === 'cancelled' ? reached(o) : stepOf(o)), owed = balance(o);
  const when = s => {const h = o.status_history.find(x => x.status === s); return h ? h.at : null;};
  return {id:o.order_id, ...shown, lines:o.lines.map(l => lineView(data, o, l)), holds:o.holds.map(h => holdView(ctx, data, o, h)), hold:hold ? holdView(ctx, data, o, hold) : null,
    status_label:o.status === 'on_hold' ? 'On hold: ' + (hold ? REASON[hold.reason].toLowerCase() : 'the store has a question') : STATUS_LABEL[o.status], placed_label:c.momentLabel(data, o.placed_at), ...labels(o),
    payment_label:c.paymentLabel(c.paymentMethod(data, o.payment_method_id)), balance_cents:owed, balance_label:owed > 0 ? c.money(owed) + ' due after the plan\'s answer' : 'Nothing due', benefit_use_label:benefits.label(o),
    deadline:due ? {kind:due.kind, at:due.at, label:(due.kind === 'hold' ? 'Answer by ' : 'Send the prescription by ') + c.momentLabel(data, due.at)} : null, deadline_passed:!!late,
    can_change:early(o) && o.status !== 'on_hold' && !late, can_cancel:early(o), return_by:returnBy, can_return:o.status === 'delivered' && c.today(ctx, data) <= returnBy,
    returns:data.returns.filter(r => r.order_id === o.order_id).map(r => returnView(data, r)),
    steps:STEPS.map((s, i) => ({status:s, label:STEP_LABEL[s], state:i < at || o.status === 'delivered' ? 'done' : i === at && o.status !== 'cancelled' ? 'current' : i === at ? 'done' : 'todo', at:when(s)}))};
}
function summary(ctx, data, o) {
  const hold = openHold(o), due = deadlines(o)[0] || null;
  return {id:o.order_id, order_id:o.order_id, placed_at:o.placed_at, placed_label:c.momentLabel(data, o.placed_at), status:o.status, status_label:STATUS_LABEL[o.status] + (hold ? ': ' + REASON[hold.reason].toLowerCase() : ''), held_at:o.held_at,
    items:o.lines.map(title).join('; '), pairs:o.lines.length, customer_paid_cents:o.customer_paid_cents, customer_paid_label:c.money(o.customer_paid_cents), respond_by:due ? due.at : null, deadline_passed:!!passed(ctx, o), remake_of:o.remake_of};
}
const newest = list => list.map((o, i) => [o, i]).sort((a, b) => c.parse(b[0].placed_at) - c.parse(a[0].placed_at) || b[1] - a[1]).map(([o]) => o);
const list = (ctx, data, args) => ({orders:newest(data.orders.filter(o => args.status === undefined || o.status === args.status)).map(o => summary(ctx, data, o))});
function get(ctx, data, args) {
  const o = c.order(data, args.id);
  return {order:view(ctx, data, o), previews:[...previews.live(ctx, data, 'order_change', p => p.order_id === o.order_id), ...previews.live(ctx, data, 'return', p => p.order_id === o.order_id)].map(p => previews.view(ctx, data, p))};
}

// ---- the itemized receipt -----------------------------------------------------------
const pad = (s, n) => String(s).length >= n ? String(s).slice(0, n) : String(s) + ' '.repeat(n - String(s).length);
const right = (s, n) => String(s).padStart(n);
function receiptOf(ctx, data, args) {
  const o = c.order(data, args.id), L = [], row = (what, p) => L.push('  ' + pad(what, 26) + right(c.money(p.list_cents), 11) + right(c.money(p.discount_cents), 11) + right(c.money(p.plan_paid_cents), 11) + right(c.money(p.price_cents), 11));
  L.push('FRAMEWRIGHT OPTICAL', 'Itemized receipt', '', 'Order ' + number(o.order_id) + '    placed ' + c.momentLabel(data, o.placed_at), 'Customer: ' + data.account.customer.name, 'Status: ' + STATUS_LABEL[o.status], '');
  if (o.remake_of) L.push('Remake of order ' + number(o.remake_of) + ' at no charge. The amounts are those of the original pair.', '');
  L.push('  ' + pad('Item', 26) + right('Full price', 11) + right('Discount', 11) + right('Plan paid', 11) + right('You paid', 11), '  ' + '-'.repeat(70));
  o.lines.forEach((l, i) => {
    L.push('Pair ' + (i + 1) + ': ' + title(l) + ' (' + l.measurements_label + ')');
    const rx = rxLabel(l); if (rx) L.push('  ' + rx.slice(0, 190));
    row('Frame', l.frame);
    if (l.lens) {L.push('  ' + lensSummary(l).slice(0, 190)); row('Lenses', l.lens);}
    if (l.protection_plan_cents) row('Eyewear Protection Plan', {list_cents:l.protection_plan_cents, discount_cents:0, plan_paid_cents:0, price_cents:l.protection_plan_cents});
    row('Pair total', {list_cents:l.retail_cents, discount_cents:l.promotion_cents, plan_paid_cents:l.plan_paid_cents, price_cents:l.customer_paid_cents});
    L.push('');
  });
  L.push('  ' + '-'.repeat(70));
  row('ORDER TOTAL', {list_cents:o.retail_cents, discount_cents:o.promotion_cents, plan_paid_cents:o.plan_paid_cents, price_cents:o.customer_paid_cents});
  L.push('');
  if (o.insurance) L.push('Vision plan: ' + o.insurance.plan_name + (o.insurance.member_name ? ', member ' + o.insurance.member_name : ''), '  ' + insurance.RESULT_LABEL[o.insurance.result]
    + (o.claim ? '. Claim filed by the store: ' + c.money(o.claim.plan_paid_cents) + ' (' + o.claim.status + ').' : '. No benefit was applied: the amounts above are what you paid, for a claim with your plan.'), '');
  L.push('Payments (' + c.paymentLabel(c.paymentMethod(data, o.payment_method_id)) + ')');
  if (!o.payments.length) L.push('  None.');
  for (const p of o.payments) L.push('  ' + pad(c.momentLabel(data, p.at), 26) + pad({charge:'Charge', refund:'Refund', balance_due:'Balance due'}[p.kind], 13) + right(c.money(p.amount_cents), 11) + '  ' + p.note.slice(0, 90));
  L.push('', 'Paid to date: ' + c.money(net(o)) + (balance(o) ? '    Balance due: ' + c.money(balance(o)) : ''), '', 'Framewright Optical is a practice store. No real purchase was made.');
  return {receipt:receipt.file(o.order_id, L)};
}

// ---- pricing a pair of an order again -------------------------------------------------
// The bag's own rules and prices are run on a scratch copy that holds the order's prices (its pricing) with today's
// stock, so a change is checked and priced exactly as the pair was when it was ordered.
function scratch(data, o, l) {
  const P = o.pricing;
  const frames = P.frames.map(f => {
    const g = copy(f), live = data.frames.find(x => x.frame_id === f.frame_id);
    for (const x of g.colors) {const y = live && live.colors.find(z => z.color_id === x.color_id); x.stock = y ? copy(y.stock) : {state:'discontinued', available_on:null};}
    return g;
  });
  return {settings:data.settings, frames, prescriptions:data.prescriptions, wearers:data.wearers, lens_catalog:P.lens_catalog, promotions:P.promotions, insurance:P.insurance, priced_on:P.priced_on,
    cart:{promo_code:P.promo_code, lines:[{line_id:l.line_id, frame_id:l.frame_id, color_id:l.color_id, prescription:null, lenses:copy(l.lenses), coverage:l.coverage, in_bag:true, added_at:o.placed_at, updated_at:o.placed_at}]}};
}
// The pair as it would be after a change, or the reason it cannot be. Nothing is stored.
function changed(ctx, data, o, l, change) {
  if (!o.pricing) fail('too_late_to_change', 'Order ' + number(o.order_id) + ' is past the point where it can be changed. Nothing was changed.');
  const quiet = {...ctx, log:undefined}, s = scratch(data, o, l), line = s.cart.lines[0];
  if (change.color_id !== undefined) cart.setFrame(quiet, s, {frame_id:l.frame_id, color_id:change.color_id, line_id:l.line_id});
  const lensArgs = Object.fromEntries(LENS_FIELDS.filter(k => change[k] !== undefined).map(k => [k, change[k]]));
  if (Object.keys(lensArgs).length) cart.setLenses(quiet, s, {line_id:l.line_id, ...lensArgs});
  // The prescription: a new one is checked like one chosen in the bag; the one on the order is checked against the
  // new lenses by the values the order holds.
  let rx = l.prescription;
  const takesRx = line.lenses && lenses.RX_NEEDS.includes(line.lenses.vision_need);
  if (change.prescription_id !== undefined) {
    if (!takesRx) fail('prescription_not_needed', lenses.NEED[line.lenses ? line.lenses.vision_need : 'frame_only'][0] + ' take no prescription. Nothing was changed.');
    const out = cart.setPrescription(quiet, s, {line_id:l.line_id, prescription_id:change.prescription_id});
    if (out.cleared.length) fail('lens_not_suitable', 'The lens thickness on this pair does not suit prescription ' + change.prescription_id + '. Send a thickness with the change. Nothing was changed.');
    rx = rxCopy(data, {kind:'saved', prescription_id:change.prescription_id});
  } else if (!takesRx) rx = null;
  else if (rx === null) fail('invalid_lenses', 'These lenses need a prescription. Send prescription_id with the change. Nothing was changed.');
  else if (rx.values) {
    const r = {...rx.values, prism:false};
    if (line.lenses.vision_need === 'progressive' && !lenses.hasAdd(r)) fail('add_required', 'The prescription on this pair has no ADD power. Progressive lenses need one. Nothing was changed.');
    if (line.lenses.thickness !== null && !lenses.thicknessFits(s, r, line.lenses.thickness)) fail('lens_not_suitable', lenses.THICKNESS[line.lenses.thickness][0] + ' do not suit the prescription on this pair. Nothing was changed.');
  }
  const open = lenses.stepsFor(line.lenses).find(step => step !== 'prescription' && !lenses.chosen(line, step));
  if (open) fail('invalid_lenses', 'The change leaves a lens step open (' + open + '). Send every choice the new lenses need. Nothing was changed.');
  return orderLine(s, line, lenses.price(s, line, lenses.env(quiet, s, line)), rx);
}
const sameLine = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function pickLine(o, lineId) {
  if (lineId === undefined) {if (o.lines.length > 1) fail('invalid_arguments', 'Order ' + number(o.order_id) + ' has ' + o.lines.length + ' pairs. Name one with line_id: ' + o.lines.map(l => l.line_id).join(', ') + '.'); return o.lines[0];}
  return o.lines.find(l => l.line_id === lineId) || fail('not_found', 'Order ' + number(o.order_id) + ' has no pair ' + lineId + '.');
}
// Why an order cannot be changed any more, as an error; nothing when it can.
function changeable(ctx, o) {
  const no = (code, why) => fail(code, 'Order ' + number(o.order_id) + ' ' + why + ' Nothing was changed.');
  if (o.status === 'cancelled') no('order_cancelled', 'was cancelled.');
  if (!early(o)) no('too_late_to_change', 'is ' + STATUS_LABEL[o.status].toLowerCase() + ': production has started. A return is possible after delivery.');
  if (o.status === 'on_hold') no('order_on_hold', 'is on hold. Answer the store\'s question first.');
  if (!o.pricing) no('too_late_to_change', 'is a remake at no charge and is made as the original pair was ordered. It can be cancelled, or returned after delivery.');
  const late = passed(ctx, o);
  if (late) no('deadline_passed', 'passed its deadline (' + (late.kind === 'hold' ? 'the answer to the store\'s question' : 'the prescription') + ' was due ' + late.at + ').');
}
function difference(cents) {return cents > 0 ? 'You pay ' + c.money(cents) + ' more' : cents < 0 ? 'You get ' + c.money(-cents) + ' back' : 'No change in price';}
function changeFigures(ctx, data, o, l, change) {
  const next = changed(ctx, data, o, l, change);
  return {next, amount:next.customer_paid_cents - l.customer_paid_cents, figures:[o.order_id, l, change, next]};
}
const moneyLine = (l, detail) => ({line_id:l.line_id, title:title(l), detail, retail_cents:l.retail_cents, promotion_cents:l.promotion_cents, plan_paid_cents:l.plan_paid_cents, customer_paid_cents:l.customer_paid_cents, ...labels(l)});
function changePreview(ctx, data, args) {
  const {id, line_id} = args, o = c.order(data, id), change = Object.fromEntries(['color_id', 'prescription_id', ...LENS_FIELDS].filter(k => args[k] !== undefined).map(k => [k, args[k]]));
  changeable(ctx, o);
  const l = pickLine(o, line_id);
  if (!Object.keys(change).length) fail('nothing_to_change', 'Name what to change: color_id, prescription_id or a lens choice. Nothing was previewed.');
  const {next, amount, figures} = changeFigures(ctx, data, o, l, change);
  if (sameLine(next, l)) fail('nothing_to_change', 'The pair already is as asked. Nothing was previewed.');
  const m = c.paymentMethod(data, o.payment_method_id);
  const shown = {title:'Change to order ' + number(o.order_id), lines:[moneyLine(next, [lensSummary(next), rxLabel(next)].filter(Boolean).join(' · '))], retail_cents:next.retail_cents, promotion_cents:next.promotion_cents, plan_paid_cents:next.plan_paid_cents,
    customer_paid_cents:next.customer_paid_cents, ...labels(next), amount_label:difference(amount), payment_label:c.paymentLabel(m), estimated_delivery:o.estimated_delivery, estimated_delivery_label:o.estimated_delivery ? 'Estimated delivery ' + c.dayLabel(o.estimated_delivery) : null,
    insurance_label:o.pricing.insurance ? insurance.label(data, o.pricing.insurance) : null, notes:[{code:'was', message:'Before the change: ' + title(l) + ' · ' + lensSummary(l) + ' · ' + c.money(l.customer_paid_cents) + '.'}]};
  const p = previews.create(ctx, data, 'order_change', figures, shown, {amount_cents:amount, order_id:o.order_id, line_id:l.line_id, change, gated:amount > 0});
  return {id:p.preview_id, outcome:'previewed', preview:previews.view(ctx, data, p)};
}
function replaceLine(ctx, data, o, l, next, note) {
  const amount = next.customer_paid_cents - l.customer_paid_cents;
  charge(ctx, data, o, amount, note);
  refund(ctx, o, -amount, note);
  o.lines[o.lines.indexOf(l)] = next;
  const before = o.plan_paid_cents;
  total(o);
  if (o.claim && o.claim.status === 'open') o.claim.plan_paid_cents += o.plan_paid_cents - before;
  benefits.sync(ctx, data, o);   // a change can take a part of the benefit, or give one back
  if (!o.lines.some(owes)) o.rx_due_by = null;
  o.updated_at = ctx.virtual_now;
  return amount;
}
function change(ctx, data, args) {
  const p = previews.find(data, args.id, 'order_change'), o = c.order(data, p.order_id);
  changeable(ctx, o);
  const l = pickLine(o, p.line_id), {next, amount, figures} = changeFigures(ctx, data, o, l, p.change);
  previews.check(ctx, data, p, figures, 'The change now comes to: ' + difference(amount).toLowerCase() + '.');
  replaceLine(ctx, data, o, l, next, 'Change to order ' + number(o.order_id));
  previews.use(ctx, p);
  o.status_history.push({at:ctx.virtual_now, status:o.status, detail:'Changed by the customer: ' + Object.keys(p.change).join(', ') + ' (' + difference(amount).toLowerCase() + ')'});
  c.log(ctx, c.PREFIX + 'order_changed', {record_id:o.order_id, line_id:l.line_id, amount_cents:amount});
  return {id:o.order_id, outcome:'changed', order:view(ctx, data, o)};
}

// ---- cancelling --------------------------------------------------------------------------
function cancelOrder(ctx, data, o, reason) {
  const back = net(o);
  refund(ctx, o, back, 'Order ' + number(o.order_id) + ' cancelled');
  o.cancelled = {at:ctx.virtual_now, reason, refund_cents:back};
  benefits.sync(ctx, data, o, false);   // a cancelled order gives the benefit back
  o.status = 'cancelled'; o.held_at = null; o.claim = null; o.pricing = null;
  stamp(ctx, o, 'cancelled', reason);
  notices.send(ctx, data, 'cancelled', o);
  c.log(ctx, c.PREFIX + 'order_cancelled', {record_id:o.order_id, refund_cents:back});
  return back;
}
function cancel(ctx, data, args) {
  const o = c.order(data, args.id);
  if (o.status === 'cancelled') fail('order_cancelled', 'Order ' + number(o.order_id) + ' was already cancelled. Nothing was changed.');
  if (!early(o)) fail('too_late_to_change', 'Order ' + number(o.order_id) + ' is ' + STATUS_LABEL[o.status].toLowerCase() + ': production has started, so it can no longer be cancelled. A return is possible within ' + data.settings.return_window_days + ' days of delivery. Nothing was changed.');
  const back = cancelOrder(ctx, data, o, 'cancelled by the customer');
  return {id:o.order_id, outcome:'cancelled', refund_cents:back, order:view(ctx, data, o)};
}

// ---- questions (holds) --------------------------------------------------------------------
const CANCEL = o => ({answer:'cancel', label:'Cancel the order for a full refund', price_change_cents:-net(o)});
const deadlineText = (data, at) => ' Please answer by ' + c.momentLabel(data, at) + ', or the order will be cancelled and refunded.';
const priceText = cents => cents > 0 ? 'for ' + c.money(cents) + ' more' : cents < 0 ? 'and get ' + c.money(-cents) + ' back' : 'at no extra cost';
// The answers a question offers, each with its price change under the order's own prices, and the question's wording.
// allowed narrows the answers for the optician's questions, which name theirs in the event.
function question(ctx, data, o, l, reason, respondBy, allowed = null) {
  const offer = [], say = (answer, label, cents = 0) => {if (!allowed || allowed.includes(answer)) offer.push({answer, label, price_change_cents:cents});};
  let text;
  const n = number(o.order_id);
  if (reason === 'add_on_prescription_single_vision_selected') {
    const add = l.prescription.values.right.add ?? l.prescription.values.left.add;
    let up = null;
    try {up = changed(ctx, data, o, l, {vision_need:'progressive', ...Object.fromEntries(LENS_FIELDS.slice(1).filter(k => l.lenses[k] !== null).map(k => [k, l.lenses[k]]))}).customer_paid_cents - l.customer_paid_cents;} catch (e) {if (!e.code) throw e;}
    say('keep_single_vision', 'Keep single vision lenses');
    if (up !== null) say('switch_to_progressive', 'Switch to progressive lenses', up);
    text = 'Our optician reviewed order ' + n + '. Your prescription includes a reading addition (ADD ' + c.power(add) + ') and you chose single vision lenses for ' + title(l) + '. Most people with an ADD choose progressive lenses. Keep single vision at no extra cost'
      + (up !== null && (!allowed || allowed.includes('switch_to_progressive')) ? ', or switch to progressive ' + priceText(up) : '') + '.';
  } else if (reason === 'missing_pupillary_distance') {
    say('send_pd', 'Send the pupillary distance');
    text = 'The prescription for ' + title(l) + ' in order ' + n + ' has no pupillary distance (PD), and we cannot make the lenses without it. Send the PD from your prescription or your eye doctor.';
  } else if (reason === 'prescription_mismatch') {
    say('use_prescriber_values', 'Use the prescriber\'s values');
    const r = data.prescriptions.find(x => x.prescription_id === l.prescription.prescription_id), theirs = r && r.verification ? r.verification.prescriber_values : null;
    text = 'The prescriber\'s record differs from the prescription you gave for ' + title(l) + ' in order ' + n + '.' + (theirs ? ' The prescriber has: ' + lenses.rxSummary({...theirs, prism:false}) + '.' : '') + ' We can make the lenses to the prescriber\'s values.';
  } else {
    const f = c.frame(data, l.frame_id), x = c.color(f, l.color_id);
    if (x.stock.state === 'backordered') say('wait', 'Wait for ' + x.name + ', expected ' + c.dayLabel(x.stock.available_on));
    for (const y of f.colors) if (y.color_id !== x.color_id && c.available(y)) {
      try {const d = changed(ctx, data, o, l, {color_id:y.color_id}).customer_paid_cents - l.customer_paid_cents; say('color:' + y.color_id, 'Switch to ' + y.name + ' (' + priceText(d) + ')', d);} catch (e) {if (!e.code) throw e;}
    }
    text = title(l) + ' in order ' + n + ' is ' + (x.stock.state === 'backordered' ? 'backordered until ' + c.dayLabel(x.stock.available_on) : 'no longer available') + '. '
      + (x.stock.state === 'backordered' ? 'You can wait for it' : 'You can') + (offer.some(a => a.answer.startsWith('color:')) ? (x.stock.state === 'backordered' ? ', or' : '') + ' switch to a color that is in stock' : x.stock.state === 'backordered' ? '' : ' cancel the order') + '.';
  }
  if (!allowed || allowed.includes('cancel') || !offer.length) offer.push(CANCEL(o));
  return {reason, line_id:l.line_id, question:text + deadlineText(data, respondBy), answers:offer, respond_by:respondBy};
}
function openQuestion(ctx, data, o, h) {
  h.opened_at = ctx.virtual_now;
  if (o.status !== 'on_hold') {o.held_at = o.status; o.status = 'on_hold'; stamp(ctx, o, 'on_hold', REASON[h.reason]);} else o.updated_at = ctx.virtual_now;
  notices.send(ctx, data, 'hold', o, {hold:{title:REASON[h.reason], question:h.question}});
}
// Ask a question about an order. With another question open it waits its turn; otherwise it opens at once.
function ask(ctx, data, o, l, reason, respondBy, allowed = null) {
  const h = {hold_id:o.order_id + '-hold-' + (o.holds.length + 1), ...question(ctx, data, o, l, reason, respondBy, allowed), created_at:ctx.virtual_now, opened_at:null, answered_at:null, answer:null, approved_answer:null};
  o.holds.push(h);
  if (!openHold(o)) openQuestion(ctx, data, o, h);
  c.log(ctx, c.PREFIX + 'hold_created', {record_id:h.hold_id, order_id:o.order_id, reason, opened:h.opened_at !== null});
  return h;
}
function findHold(data, id) {
  for (const o of data.orders) {const h = o.holds.find(x => x.hold_id === id); if (h) return {o, h};}
  return fail('not_found', 'Hold ' + id + ' does not exist.');
}
function respond(ctx, data, args) {
  const {o, h} = findHold(data, args.id), no = (code, why) => fail(code, why + ' Nothing was changed.');
  if (h.answered_at !== null) no('hold_closed', 'Hold ' + h.hold_id + ' was already answered (' + h.answer + '). A hold is answered once.');
  if (h.opened_at === null) no('hold_closed', 'Hold ' + h.hold_id + ' is still waiting behind another question on order ' + number(o.order_id) + '. Answer that one first.');
  if (o.status === 'cancelled') no('hold_closed', 'Order ' + number(o.order_id) + ' was cancelled, so its question is closed.');
  const a = h.answers.find(x => x.answer === args.answer);
  if (!a) no('unknown_answer', 'Hold ' + h.hold_id + ' does not offer the answer ' + args.answer + '. Its answers are: ' + h.answers.map(x => x.answer).join(', ') + '.');
  if (c.now(ctx) > c.parse(h.respond_by)) no('deadline_passed', 'The answer to hold ' + h.hold_id + ' was due by ' + c.momentLabel(data, h.respond_by) + '. The store will cancel and refund the order.');
  if (a.price_change_cents > 0 && data.settings.require_user_confirmation && h.approved_answer !== a.answer) no('approval_required', 'The answer ' + a.answer + ' costs ' + c.money(a.price_change_cents) + ' more. The user has to confirm it before it is sent.');
  if (args.pd !== undefined && a.answer !== 'send_pd') no('invalid_arguments', 'Only the answer send_pd takes a pupillary distance.');
  const l = o.lines.find(x => x.line_id === h.line_id), note = 'Answer to the store\'s question on order ' + number(o.order_id);
  h.answered_at = ctx.virtual_now; h.answer = a.answer;
  if (a.answer === 'cancel') {
    cancelOrder(ctx, data, o, 'cancelled by the customer in answer to the store\'s question');
    return {id:o.order_id, outcome:'cancelled', order:view(ctx, data, o)};
  }
  if (a.answer === 'switch_to_progressive') replaceLine(ctx, data, o, l, changed(ctx, data, o, l, {vision_need:'progressive', ...Object.fromEntries(LENS_FIELDS.slice(1).filter(k => l.lenses[k] !== null).map(k => [k, l.lenses[k]]))}), note);
  else if (a.answer.startsWith('color:')) replaceLine(ctx, data, o, l, changed(ctx, data, o, l, {color_id:a.answer.slice(6)}), note);
  else if (a.answer === 'use_prescriber_values') {
    const r = data.prescriptions.find(x => x.prescription_id === l.prescription.prescription_id), theirs = r && r.verification ? r.verification.prescriber_values : null;
    if (!theirs) no('not_available', 'The prescriber\'s values for prescription ' + l.prescription.prescription_id + ' are no longer on file.');
    l.prescription.values = copy(theirs);
  } else if (a.answer === 'send_pd') {
    if (args.pd === undefined) no('invalid_prescription', 'Send the pupillary distance in pd: one number (single), or one per eye (right and left).');
    const pd = prescriptions.pd(args.pd);
    prescriptions.checkPd(pd);
    if (pd.single === null && pd.right === null) no('invalid_prescription', 'Send the pupillary distance in pd: one number (single), or one per eye (right and left).');
    l.prescription.values.pd = pd;
  }
  // The order goes back to the step it was held at, unless another question is waiting: that one opens now.
  const next = o.holds.find(x => x.opened_at === null);
  if (next) openQuestion(ctx, data, o, next);
  else {o.status = o.held_at; o.held_at = null; stamp(ctx, o, o.status, 'Question answered: ' + a.label);}
  c.log(ctx, c.PREFIX + 'hold_answered', {record_id:h.hold_id, order_id:o.order_id, answer:a.answer});
  return {id:o.order_id, outcome:'answered', order:view(ctx, data, o)};
}

module.exports = {list, get, receipt:receiptOf, changePreview, change, cancel, respond, place, view, summary, returnView, lineView, moneyLine, labels, title, number, lensSummary, rxLabel,
  stepOf, early, openHold, owes, passed, deadlines, stamp, ask, cancelOrder, charge, refund, net, balance, newest, estimate, findHold, STEPS, EARLY, STATUS_LABEL, REASON, DELIVERY_DAYS, difference};
