'use strict';
// Workflow 5, after delivery: within the return window a pair can be returned for a refund, or remade once with a
// corrected prescription. A return is requested through a preview and a gated create; the store's steps (the label,
// the receipt of the glasses, the refund or the remake order) are events (src/events.cjs).
const c = require('./common.cjs');
const lenses = require('./lenses.cjs');
const orders = require('./orders.cjs');
const previews = require('./previews.cjs');
const {fail, copy} = c;

const get = (ctx, data, args) => ({return:orders.returnView(data, c.returned(data, args.id))});
function pick(o, lineId) {
  if (lineId === undefined || lineId === null) {if (o.lines.length > 1) fail('invalid_arguments', 'Order ' + orders.number(o.order_id) + ' has ' + o.lines.length + ' pairs. Name one with line_id: ' + o.lines.map(l => l.line_id).join(', ') + '.'); return o.lines[0];}
  return o.lines.find(l => l.line_id === lineId) || fail('not_found', 'Order ' + orders.number(o.order_id) + ' has no pair ' + lineId + '.');
}
// Whether this pair can be returned this way now, as an error when it cannot; and what the return would be.
function figures(ctx, data, a) {
  const o = c.order(data, a.order_id), n = orders.number(o.order_id), l = pick(o, a.line_id), no = (code, why) => fail(code, why + ' Nothing was changed.');
  if (o.status !== 'delivered') no('not_delivered', 'Order ' + n + ' is ' + orders.STATUS_LABEL[o.status].toLowerCase() + '. A return is possible after delivery' + (orders.early(o) ? '; until production starts the order can be changed or cancelled' : '') + '.');
  const by = c.addDays(c.dayOf(data, o.shipping.delivered_at), data.settings.return_window_days);
  if (c.today(ctx, data) > by) no('return_window_closed', 'Order ' + n + ' was delivered on ' + c.dayLabel(c.dayOf(data, o.shipping.delivered_at)) + '. Returns were possible until ' + c.dayLabel(by) + ', ' + data.settings.return_window_days + ' days later.');
  const mine = data.returns.filter(r => r.order_id === o.order_id && r.line_id === l.line_id);
  if (mine.some(r => !['refunded', 'remade'].includes(r.status))) no('already_returned', 'Return ' + mine.find(r => !['refunded', 'remade'].includes(r.status)).return_id + ' is already open for this pair.');
  if (mine.some(r => r.kind === 'refund')) no('already_returned', 'This pair was already returned for a refund.');
  let rx = null;
  if (a.kind === 'remake') {
    if (o.remake_of !== null || mine.some(r => r.kind === 'remake')) no('remake_used', 'This pair was already remade once. It can still be returned for a refund.');
    if (!l.lenses || !lenses.RX_NEEDS.includes(l.lenses.vision_need)) no('invalid_arguments', 'A remake is for prescription lenses. This pair has none; it can be returned for a refund.');
    if (a.prescription_id === undefined || a.prescription_id === null) no('invalid_arguments', 'A remake needs the corrected prescription: name it with prescription_id.');
    const r = c.prescription(data, a.prescription_id), f = data.frames.find(x => x.frame_id === l.frame_id);
    const p = f ? lenses.rxProblem(ctx, data, f, l.lenses.vision_need, r) : null;
    if (p) no(p.code, p.message);
    if (l.lenses.thickness !== null && !lenses.thicknessFits(data, r, l.lenses.thickness)) no('lens_not_suitable', lenses.THICKNESS[l.lenses.thickness][0] + ' do not suit prescription ' + r.prescription_id + '. A pair with other lenses is a new order.');
    rx = r.prescription_id;
  } else if (a.prescription_id !== undefined && a.prescription_id !== null) no('invalid_arguments', 'Only a remake takes a prescription.');
  const amount = a.kind === 'refund' ? l.customer_paid_cents : 0;
  return {o, l, rx, amount, by, key:[o.order_id, l.line_id, a.kind, rx, amount, mine.map(r => [r.return_id, r.status])]};
}
function preview(ctx, data, args) {
  const f = figures(ctx, data, args), {o, l} = f;
  const shown = {title:(args.kind === 'refund' ? 'Return for a refund' : 'Remake') + ': order ' + orders.number(o.order_id), lines:[orders.moneyLine(l, orders.lensSummary(l))], retail_cents:l.retail_cents, promotion_cents:l.promotion_cents, plan_paid_cents:l.plan_paid_cents,
    customer_paid_cents:l.customer_paid_cents, ...orders.labels(l), amount_label:args.kind === 'refund' ? 'Refund of ' + c.money(f.amount) : 'Remake at no charge', payment_label:c.paymentLabel(c.paymentMethod(data, o.payment_method_id)),
    estimated_delivery:null, estimated_delivery_label:null, insurance_label:null,
    notes:[{code:'window', message:'Returns for this order are possible until ' + c.dayLabel(f.by) + '.'}, {code:'steps', message:'After the request the store issues a return label; ' + (args.kind === 'refund' ? 'the refund follows' : 'the remake order follows') + ' when the glasses arrive.'},
      ...(f.rx ? [{code:'prescription', message:'Remade to prescription ' + f.rx + ': ' + lenses.rxSummary(c.prescription(data, f.rx)) + '.'}] : [])]};
  const p = previews.create(ctx, data, 'return', f.key, shown, {amount_cents:f.amount ? -f.amount : 0, order_id:o.order_id, line_id:l.line_id, return_kind:args.kind, prescription_id:f.rx, reason:args.reason});
  return {id:p.preview_id, outcome:'previewed', preview:previews.view(ctx, data, p)};
}
function create(ctx, data, args) {
  const p = previews.find(data, args.id, 'return');
  const f = figures(ctx, data, {order_id:p.order_id, line_id:p.line_id, kind:p.return_kind, prescription_id:p.prescription_id});
  previews.check(ctx, data, p, f.key, p.return_kind === 'refund' ? 'The refund would now be ' + c.money(f.amount) + '.' : 'The remake is still at no charge.');
  const r = {return_id:c.nextNumber(data.returns, 'return_id', 'ret', 4101), order_id:f.o.order_id, line_id:f.l.line_id, kind:p.return_kind, status:'requested', reason:p.reason, prescription_id:f.rx, refund_cents:f.amount, label:null, remake_order_id:null,
    created_at:ctx.virtual_now, updated_at:ctx.virtual_now, history:[{at:ctx.virtual_now, action:'requested', detail:p.reason}]};
  data.returns.push(r);
  previews.use(ctx, p);
  c.log(ctx, c.PREFIX + 'return_requested', {record_id:r.return_id, order_id:r.order_id, kind:r.kind});
  return {id:r.return_id, outcome:'requested', return:orders.returnView(data, r)};
}
// The remake order of a return whose glasses the store received: the same pair, made to the corrected prescription,
// at no charge. It starts at placed and goes through the same steps as any order.
function remake(ctx, data, r) {
  const o = c.order(data, r.order_id), l = o.lines.find(x => x.line_id === r.line_id), rx = c.prescription(data, r.prescription_id);
  const line = {...copy(l), prescription:{kind:'saved', prescription_id:rx.prescription_id, wearer_name:c.wearer(data, rx.wearer_id).name, values:{right:copy(rx.right), left:copy(rx.left), pd:copy(rx.pd)}}};
  const n = {order_id:c.nextNumber(data.orders, 'order_id', 'ord', 88213), placed_at:ctx.virtual_now, status:'placed', held_at:null, lines:[line], retail_cents:line.retail_cents, promotion_cents:line.promotion_cents, plan_paid_cents:line.plan_paid_cents,
    customer_paid_cents:line.customer_paid_cents, payment_method_id:o.payment_method_id, payments:[], insurance:null, benefit_use:null, claim:null, holds:[], rx_due_by:null, estimated_delivery:c.addDays(c.today(ctx, data), orders.DELIVERY_DAYS), shipping:null, cancelled:null,
    remake_of:o.order_id, status_history:[{at:ctx.virtual_now, status:'placed', detail:'Remake of order ' + orders.number(o.order_id) + ' for return ' + r.return_id}], notices:[], pricing:null, updated_at:ctx.virtual_now};
  data.orders.push(n);
  return n;
}
module.exports = {get, preview, create, remake};
