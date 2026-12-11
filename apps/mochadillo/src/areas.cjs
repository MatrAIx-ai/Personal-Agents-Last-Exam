'use strict';
// Area registry. An area module src/areas/<name>.cjs exports {tools, events}: handlers keyed by the operation without the
// "mochadillo." prefix. Read handler (ctx, data, args) -> result; write handler (ctx, data, args, actedBy) -> result;
// event handler (ctx, data, payload, actedBy, event). An operation whose module or handler is missing answers
// not_implemented. Modules load on first use, so an area may require this file at top level and reach another area only
// through area(name) inside a function body.
const fs = require('node:fs'), path = require('node:path');
const c = require('./common.cjs');

const TOOL_AREAS = {
  'account.get':'account',
  'stores.list':'stores', 'stores.get':'stores',
  'menu.list':'menu', 'menu.item.get':'menu',
  'cart.get':'cart', 'cart.add_line':'cart', 'cart.update_line':'cart', 'cart.remove_line':'cart', 'cart.add_from':'cart',
  'saved.list':'saved', 'saved.save':'saved', 'saved.delete':'saved',
  'checkout.preview':'checkout', 'orders.place':'checkout',
  'orders.list':'orders', 'orders.get':'orders', 'orders.change':'orders', 'orders.cancel':'orders', 'orders.check_in':'orders', 'orders.report_issue':'orders',
  'orders.receipt':'receipts',
  'rewards.get':'rewards', 'rewards.ledger':'rewards',
  'offers.list':'offers', 'offers.activate':'offers',
  'gift_cards.list':'cards', 'gift_cards.get':'cards', 'gift_cards.reload':'cards', 'gift_cards.update':'cards', 'gift_cards.transfer':'cards',
  'gift_cards.report_lost':'cards', 'gift_cards.add_egift':'cards'
};
// user.acted has no area: src/events.cjs runs the write handler it names.
const EVENT_AREAS = {
  'store.hours_changed':'orders', 'store.availability_changed':'stores',
  'order.progress':'orders', 'order.cancelled_by_store':'orders', 'order.timeout':'orders',
  'offer.issued':'offers', 'points.adjusted':'rewards', 'in_store.purchase':'cards', 'gift_card.received':'cards'
};
const AREA_NAMES = [...new Set([...Object.values(TOOL_AREAS), ...Object.values(EVENT_AREAS)])];
const loaded = new Map();
function area(name) {
  if (!AREA_NAMES.includes(name)) throw new Error('Unknown area ' + name + '.');
  if (!loaded.has(name)) {
    const file = path.join(__dirname, 'areas', name + '.cjs');
    loaded.set(name, fs.existsSync(file) ? require(file) : {});
  }
  return loaded.get(name);
}
function stub(op) {
  return () => c.fail('not_implemented', c.PREFIX + op + ' is not implemented yet.');
}
// {area, fn, stub} for an operation, or null when the operation is unknown.
function lookup(table, kind, op) {
  const name = Object.hasOwn(table, op) ? table[op] : null;
  if (!name) return null;
  const fn = (area(name)[kind] || {})[op];
  return typeof fn === 'function' ? {area:name, fn, stub:false} : {area:name, fn:stub(op), stub:true};
}
const tool = op => lookup(TOOL_AREAS, 'tools', op);
const event = op => lookup(EVENT_AREAS, 'events', op);

module.exports = {TOOL_AREAS, EVENT_AREAS, AREA_NAMES, area, tool, event};
