'use strict';
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
// Deterministic IDs from counters stored with the business data, so a replayed
// seed and the same calls produce the same IDs.
function nextId(data, kind, prefix) {
  const n = (data.counters[kind] || 0) + 1;
  data.counters[kind] = n;
  return prefix + '-' + String(n).padStart(4, '0');
}
function byId(list, key, id, what) {
  const item = list.find(x => x[key] === id);
  if (!item) fail('not_found', (what || 'Record') + ' ' + id + ' does not exist in this account.');
  return item;
}
const member = (data, id) => byId(data.members, 'member_id', id, 'Household member');
const water = (data, id) => byId(data.waters, 'water_id', id, 'Water');
const product = (data, id) => byId(data.products, 'product_id', id, 'Product');
const fullName = m => m.first_name + ' ' + m.last_name;
// One activity row per committed write or applied event (evaluator record).
function activity(ctx, data, row) {
  const seq = data.activity.length + 1;
  data.activity.push({seq, at: ctx.virtual_now, ...copy(row)});
  log(ctx, 'creelpass.' + row.name, {objects: row.objects || [], kind: row.kind});
}
function page(items, args, max = 200) {
  const limit = Math.min(args.limit || 50, max), offset = args.offset || 0;
  return {items: items.slice(offset, offset + limit), total: items.length, offset, limit};
}
const money = cents => '$' + (cents / 100).toFixed(2);
module.exports = {fail, copy, log, nextId, byId, member, water, product, fullName, activity, page, money};
