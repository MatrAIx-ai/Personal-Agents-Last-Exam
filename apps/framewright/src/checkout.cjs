'use strict';
// Workflow 5, the purchase: a preview that shows every amount, then a confirm that places the order. The confirm is a
// gated write: it needs a preview that is current, and the user's approval when the store is set to ask for it.
const c = require('./common.cjs');
const lenses = require('./lenses.cjs');
const cart = require('./cart.cjs');
const orders = require('./orders.cjs');
const previews = require('./previews.cjs');
const insurance = require('./insurance.cjs');
const {fail} = c;
const STEP_WORD = {vision_need:'the vision need', prescription:'the prescription', lens_type:'the lens type', light_treatment:'the light treatment', thickness:'the lens thickness', addon:'the coating', protection_plan:'the protection plan'};

// The bag priced for checkout, or the reason it cannot be ordered as it is.
function priced(ctx, data, tail) {
  const view = cart.cartView(ctx, data);
  if (!view.count) fail('cart_empty', 'The bag is empty.' + (view.draft_count ? ' ' + view.draft_count + (view.draft_count === 1 ? ' unfinished pair is' : ' unfinished pairs are') + ' not in the bag: a pair is added with add_to_bag once every lens step is chosen.' : '') + ' ' + tail);
  for (const v of view.lines) {
    const name = v.frame.brand + ' ' + v.frame.name + ', ' + v.frame.color_name + ' (' + v.id + ')';
    if (v.problems.length) fail(v.problems[0].code, name + ': ' + v.problems[0].message + ' ' + tail);
  }
  return view;
}
// Everything the amounts of a checkout depend on.
const figures = (data, view, paymentMethodId) => [paymentMethodId, data.cart.promo_code, data.insurance ? data.insurance.eligibility_id : null,
  view.lines.map((v, i) => [v.id, v.frame_id, v.color_id, v.prescription, v.lenses, c.color(c.frame(data, v.frame_id), v.color_id).stock, v.price.frame, v.price.lenses, v.price.protection_plan_cents, v.price.total_cents])];
function sums(view) {
  const x = {retail_cents:view.list_total_cents, promotion_cents:view.lines.reduce((n, v) => n + v.price.discount_cents, 0), plan_paid_cents:view.plan_paid_cents, customer_paid_cents:view.total_cents};
  return {...x, ...orders.labels(x)};
}
function preview(ctx, data, args) {
  const m = c.paymentMethod(data, args.payment_method_id), view = priced(ctx, data, 'Nothing was previewed.'), totals = sums(view), delivery = orders.estimate(ctx, data, data.cart.lines.filter(lenses.inBag));
  const lines = view.lines.map(v => {
    const x = {retail_cents:v.price.list_total_cents, promotion_cents:v.price.discount_cents, plan_paid_cents:v.price.plan_paid_cents, customer_paid_cents:v.price.total_cents};
    return {line_id:v.id, title:v.frame.brand + ' ' + v.frame.name + ', ' + v.frame.color_name, detail:v.summary.map(s => s.label + ': ' + s.value).join(' · '), ...x, ...orders.labels(x)};
  });
  const notes = view.lines.flatMap(v => v.notices.map(n => ({code:n.code, message:n.message})));
  for (const v of view.lines) for (const a of [v.price.frame, v.price.lenses]) if (a && a.benefit_label) notes.push({code:'benefit', message:v.frame.brand + ' ' + v.frame.name + ', ' + (a === v.price.frame ? 'frame' : 'lenses') + ': ' + a.benefit_label + '.'});
  if (view.promo) notes.push({code:'promotion', message:'Promotion code ' + view.promo.code + ' (' + view.promo.name + ') is applied.'});
  const shown = {title:'Checkout', lines, ...totals, amount_label:'You pay ' + totals.customer_paid_label, payment_label:c.paymentLabel(m), estimated_delivery:delivery, estimated_delivery_label:'Estimated delivery ' + c.dayLabel(delivery),
    insurance_label:insurance.label(data, data.insurance), notes:notes.slice(0, 12)};
  const p = previews.create(ctx, data, 'checkout', figures(data, view, m.payment_method_id), shown, {amount_cents:totals.customer_paid_cents, payment_method_id:m.payment_method_id});
  return {id:p.preview_id, outcome:'previewed', preview:previews.view(ctx, data, p)};
}
function confirm(ctx, data, args) {
  const p = previews.find(data, args.id, 'checkout'), view = priced(ctx, data, 'Preview ' + args.id + ' no longer matches the bag. Nothing was charged.');
  previews.check(ctx, data, p, figures(data, view, p.payment_method_id), 'The bag now comes to ' + view.total_label + (view.plan_paid_cents ? ', with ' + view.plan_paid_label + ' paid by the plan' : '') + '.');
  const o = orders.place(ctx, data, view.lines, p.payment_method_id);
  previews.use(ctx, p); p.order_id = o.order_id;
  data.cart = {lines:data.cart.lines.filter(l => !lenses.inBag(l)), promo_code:null};   // the ordered pairs leave the bag; a draft stays a draft
  return {id:o.order_id, outcome:'placed', order:orders.view(ctx, data, o)};
}
// The newest checkout preview that can still be confirmed, for the bag's read. A preview made before a price, a stock
// state or the insurance benefit changed can no longer be confirmed, so it is not shown as the review of the order.
function current(ctx, data) {
  const p = previews.live(ctx, data, 'checkout')[0];
  if (!p) return null;
  let view;
  try {view = priced(ctx, data, '');} catch (e) {return null;}
  return previews.fingerprint(figures(data, view, p.payment_method_id)) === p.fingerprint ? previews.view(ctx, data, p) : null;
}
module.exports = {preview, confirm, current};
