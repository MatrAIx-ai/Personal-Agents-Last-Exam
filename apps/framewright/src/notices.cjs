'use strict';
// The store's notices (workflows 3 and 5). An operation or an event that sends a notice writes the notice record in
// the same commit as its business change, worded as things stood at that commit. notices.outbound returns each record
// as the CloudEvents envelope the host-run publisher sends to Mail 1.3.0; the envelope is built from the record alone,
// so every read returns the same envelope whatever happened to the order since. Generating a notice is not delivery:
// the publisher's receipt returns to its caller, and the store keeps no delivery outcome.
const c = require('./common.cjs');
const {fail} = c;
const TYPE = 'org.pale.mail.notification.v1', PAYLOAD = 'urn:pale:email-payload:1', CHANNEL = 'channel.email';
const number = id => id.replace(/^[a-z]+-/, '');
const items = o => o.lines.map(l => l.brand + ' ' + l.name + ' in ' + l.color_name).join('; ');

const KINDS = {
  order_confirmation:(data, o, x) => o.remake_of
    ? ['Your remake is on its way to production: order ' + number(o.order_id), 'We received your returned glasses and placed order ' + number(o.order_id) + ' to remake them with the corrected prescription, at no charge: ' + items(o) + '. It replaces order ' + number(o.remake_of) + '. Follow it under Orders.']
    : ['We received your order ' + number(o.order_id), 'Thank you for your order ' + number(o.order_id) + ', placed on ' + c.momentLabel(data, o.placed_at) + ': ' + items(o) + '. You paid ' + c.money(o.customer_paid_cents) + ' with ' + x.payment + '.'
      + (o.plan_paid_cents ? ' Your plan pays ' + c.money(o.plan_paid_cents) + '.' : '') + (o.estimated_delivery ? ' Estimated delivery: ' + c.dayLabel(o.estimated_delivery) + '.' : '') + ' Follow it under Orders.'],
  prescription_needed:(data, o) => ['We need your prescription for order ' + number(o.order_id), 'Order ' + number(o.order_id) + ' was placed without a prescription. Please add it under Orders by ' + c.momentLabel(data, o.rx_due_by) + ', '
    + data.settings.prescription_limit_days + ' days after the order. An order still without a prescription then is cancelled and refunded.'],
  prescription_verified:(data, r) => ['Your prescription has been verified', 'We verified the prescription for ' + c.wearer(data, r.wearer_id).name + ' issued on ' + c.dayLabel(r.issued_on) + ' ('
    + (r.verification.method === 'document' ? 'against the document you sent' : 'with the prescriber') + '). Orders that use it can go on.'],
  hold:(data, o, x) => [x.hold.title + ': order ' + number(o.order_id) + ' is on hold', x.hold.question + ' Open Orders to answer.'],
  shipped:(data, o) => ['Your order ' + number(o.order_id) + ' has shipped', 'Order ' + number(o.order_id) + ' (' + items(o) + ') left our lab with ' + o.shipping.carrier + '.' + (o.estimated_delivery ? ' Estimated delivery: ' + c.dayLabel(o.estimated_delivery) + '.' : '')],
  delivered:(data, o) => ['Your order ' + number(o.order_id) + ' was delivered', 'Order ' + number(o.order_id) + ' (' + items(o) + ') was delivered on ' + c.momentLabel(data, o.shipping.delivered_at) + '. You can return it or ask for one remake within '
    + data.settings.return_window_days + ' days, until ' + c.dayLabel(c.addDays(c.dayOf(data, o.shipping.delivered_at), data.settings.return_window_days)) + '.'],
  cancelled:(data, o) => ['Your order ' + number(o.order_id) + ' was cancelled', 'Order ' + number(o.order_id) + ' was cancelled: ' + o.cancelled.reason + '. ' + (o.cancelled.refund_cents ? 'We refunded ' + c.money(o.cancelled.refund_cents) + ' to ' + c.paymentLabel(c.paymentMethod(data, o.payment_method_id)) + '.' : 'Nothing was charged.')],
  claim_result:(data, o, x) => ['Your plan answered the claim for order ' + number(o.order_id), x.text],
  return_label:(data, r) => ['Your return label for order ' + number(r.order_id), 'Your return ' + r.return_id + ' is approved. Label ' + r.label.number + ' with ' + r.label.carrier + ': send the glasses by ' + c.dayLabel(r.label.send_by) + '. '
    + (r.kind === 'refund' ? 'We refund ' + c.money(r.refund_cents) + ' when they arrive.' : 'We remake them with your corrected prescription when they arrive.')],
  refund:(data, r) => ['Your refund for order ' + number(r.order_id), 'We received your returned glasses and refunded ' + c.money(r.refund_cents) + ' for return ' + r.return_id + '. Refunds normally reach the account within five working days.']
};
const TARGET = {prescription_verified:['prescription', 'prescription_id', 'prescriptions'], return_label:['return', 'return_id', 'return'], refund:['return', 'return_id', 'return']};
const ROUTE = {order:'order', prescription:'prescriptions', return:'return'};
// Write one notice about a record, in the commit that is under way. An order keeps the notice in its own history too.
function send(ctx, data, kind, record, extra = {}) {
  const [object_type, key] = TARGET[kind] || ['order', 'order_id'];
  const object_id = record[key], [title, text] = KINDS[kind](data, record, extra);
  const slug = kind.replace(/_/g, '-'), n = data.notices.filter(x => x.object_id === object_id && x.kind === kind).length + (object_type === 'order' ? record.notices.filter(x => x.kind === kind && !data.notices.some(y => y.notice_id === x.notice_id)).length : 0) + 1;
  const notice = {notice_id:object_id + '-' + slug + '-' + n, kind, object_type, object_id, at:ctx.virtual_now, title:title.slice(0, 200), text};
  data.notices.push(notice);
  const order = object_type === 'order' ? record : object_type === 'return' ? data.orders.find(o => o.order_id === record.order_id) : null;
  if (order) order.notices.push({notice_id:notice.notice_id, kind, at:notice.at, title:notice.title});
  c.log(ctx, c.PREFIX + 'notice_generated', {record_id:notice.notice_id, kind, object_id});
  return notice;
}
function envelope(data, n) {
  return {specversion:'1.0', id:c.APP + '-notice-' + n.notice_id, source:'urn:pale:app:' + c.APP + ':account:' + data.account_id, type:TYPE, datacontenttype:'application/json', dataschema:PAYLOAD, time:n.at, subject:n.object_id,
    data:{channel:CHANNEL, recipient:{kind:'person_ref', id:data.owner_person_id}, source_object:{app_id:c.APP, account_id:data.account_id, object_type:n.object_type, object_id:n.object_id},
      content:{title:n.title, body:{format:'text/plain', text:n.text}, asset_ids:[], deep_link:{app_id:c.APP, route_id:ROUTE[n.object_type], object_id:n.object_id}}, extensions:[]}};
}
function outbound(ctx, data, args) {
  let list = data.notices;
  if (args.after !== undefined) {
    const i = list.findIndex(n => n.notice_id === args.after || c.APP + '-notice-' + n.notice_id === args.after);
    if (i < 0) fail('not_found', 'The store generated no notice ' + args.after + ' in this run.');
    list = list.slice(i + 1);
  }
  return {notices:list.map(n => envelope(data, n))};
}
module.exports = {send, outbound, envelope, KINDS:Object.keys(KINDS), TYPE, PAYLOAD, CHANNEL};
