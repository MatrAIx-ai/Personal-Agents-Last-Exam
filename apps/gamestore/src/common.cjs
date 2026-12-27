'use strict';
const {fail, copy, references} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const APP = 'gamestore';
const RATINGS = ['E', 'E10+', 'T', 'M'];
const SETTINGS = ['rating_limit', 'monthly_card_cap_cents', 'purchase_approval'];
const rank = rating => RATINGS.indexOf(rating);
function find(list, id, what) {
  const found = list.find(entry => entry.id === id);
  if (!found) fail('not_found', what + ' does not exist in this account.');
  return found;
}
// The price a purchase pays at a given time: the sale price until the sale ends, the list price after.
function priceAt(item, now) {
  return item.sale && Date.parse(now) <= Date.parse(item.sale.ends_at) ? item.sale.price_cents : item.price_cents;
}
// What a purchase of this item delivers: the item itself, or every item inside a bundle.
const delivers = item => item.kind === 'bundle' ? [...item.includes] : [item.id];
// Card spending is counted per calendar month of the timestamp as written (records carry the account's UTC offset).
const month = iso => iso.slice(0, 7);
function cardSpent(data, profileId, now) {
  return data.gamestore.filter(o => o.profile_id === profileId && month(o.created_at) === month(now))
    .reduce((sum, o) => sum + o.payments.filter(p => p.source === 'card').reduce((s, p) => s + p.amount_cents, 0), 0);
}
function nextId(list, prefix) {
  const ids = new Set(list.map(entry => entry.id));
  let n = list.length + 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}
module.exports = {APP, RATINGS, SETTINGS, rank, fail, copy, references, log, find, priceAt, delivers, month, cardSpent, nextId};
