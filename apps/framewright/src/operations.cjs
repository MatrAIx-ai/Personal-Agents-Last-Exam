'use strict';
// Agent-facing operations. Core has already checked policy, arguments, version and request_id.
const c = require('./common.cjs');
const catalog = require('./catalog.cjs');
const favorites = require('./favorites.cjs');
const prescriptions = require('./prescriptions.cjs');
const cart = require('./cart.cjs');
const insurance = require('./insurance.cjs');
const checkout = require('./checkout.cjs');
const orders = require('./orders.cjs');
const returns = require('./returns.cjs');
const notices = require('./notices.cjs');
const OPS = {
  'insurance.plans':insurance.plans, 'insurance.get':insurance.get, 'insurance.check':insurance.check, 'insurance.clear':insurance.clear,
  'checkout.preview':checkout.preview, 'checkout.confirm':checkout.confirm,
  'orders.list':orders.list, 'orders.get':orders.get, 'orders.receipt':orders.receipt, 'orders.change_preview':orders.changePreview, 'orders.change':orders.change, 'orders.cancel':orders.cancel, 'orders.hold.respond':orders.respond,
  'returns.get':returns.get, 'returns.preview':returns.preview, 'returns.create':returns.create, 'notices.outbound':notices.outbound,
  'account.get':catalog.account, 'payment_methods.list':catalog.paymentMethods,
  'frames.search':catalog.framesSearch, 'frames.get':catalog.framesGet,
  'favorites.list':catalog.favoritesList, 'favorites.add':favorites.add, 'favorites.remove':favorites.remove,
  'prescriptions.list':prescriptions.list, 'prescriptions.get':prescriptions.get, 'prescriptions.add':prescriptions.add, 'prescriptions.update':prescriptions.update, 'prescriptions.remove':prescriptions.remove,
  'cart.get':(ctx, data) => ({...cart.get(ctx, data), preview:checkout.current(ctx, data)}), 'cart.set_frame':cart.setFrame, 'cart.set_prescription':cart.setPrescription, 'cart.set_lenses':cart.setLenses, 'cart.apply_promo':cart.applyPromo, 'cart.clear':cart.clear
};
function handleTool(ctx, data, name, args) {
  c.guard(data);
  const op = name.startsWith(c.PREFIX) ? OPS[name.slice(c.PREFIX.length)] : null;
  if (!op) c.fail('unknown_tool', 'Unknown business operation.');
  const result = op(ctx, data, args);
  return {data, result};
}
module.exports = {handleTool};
