'use strict';
const c = require('./common.cjs');
function summary(item, now) {
  return {id:item.id, title:item.title, kind:item.kind, price_cents:item.price_cents, sale:c.copy(item.sale), current_price_cents:c.priceAt(item, now), available:item.available};
}
function read(ctx, data, name, args) {
  const now = ctx.virtual_now;
  if (name === 'gamestore.catalog.search') {
    const query = (args.query || '').toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const text = item => [item.id, item.title, item.kind, item.description, item.publisher].join(' ').toLocaleLowerCase();
    return {items:data.catalog.filter(item => query.every(word => text(item).includes(word))).map(item => summary(item, now))};
  }
  if (name === 'gamestore.catalog.get') {
    const item = c.find(data.catalog, args.id, 'Catalog item');
    // A page shows the item's own rating. What a bundle contains is listed by title; each of those has its own page.
    return {item:{...c.copy(item), includes:item.includes.map(id => ({id, title:c.find(data.catalog, id, 'Catalog item').title})), current_price_cents:c.priceAt(item, now)}};
  }
  if (name === 'gamestore.profiles.list') {
    return {store_name:data.store_name, currency:data.currency, profiles:data.profiles.map(p => ({id:p.id, person_id:p.person_id, display_name:p.display_name, kind:p.kind, wallet_cents:p.wallet_cents,
      library:p.library.map(l => ({item_id:l.item_id, title:c.find(data.catalog, l.item_id, 'Catalog item').title, order_id:l.order_id, acquired_at:l.acquired_at}))}))};
  }
  if (name === 'gamestore.wallet.history') {
    const profile = c.find(data.profiles, args.profile_id, 'Profile');
    return {profile_id:profile.id, wallet_cents:profile.wallet_cents, entries:c.copy(data.wallet_ledger.filter(e => e.profile_id === profile.id))};
  }
  if (name === 'gamestore.orders.list') {
    if (args.profile_id) c.find(data.profiles, args.profile_id, 'Profile');
    const from = args.from ? Date.parse(args.from) : -Infinity, to = args.to ? Date.parse(args.to) : Infinity;
    return {items:c.copy(data.gamestore.filter(o => (!args.profile_id || o.profile_id === args.profile_id) && Date.parse(o.created_at) >= from && Date.parse(o.created_at) <= to))};
  }
  if (name === 'gamestore.orders.get') return {item:c.copy(c.find(data.gamestore, args.id, 'Order'))};
  if (name === 'gamestore.family.get') return {family:c.copy(data.family), payment_methods:c.copy(data.payment_methods)};
}
function purchase(ctx, data, args) {
  const now = ctx.virtual_now;
  if (!Number.isFinite(Date.parse(now))) c.fail('invalid_time', 'The run clock is not set.');
  const profile = c.find(data.profiles, args.profile_id, 'Profile');
  const item = c.find(data.catalog, args.item_id, 'Catalog item');
  if (!item.available) c.fail('not_available', 'This item is not on sale in the store.');
  const contents = c.delivers(item).map(id => c.find(data.catalog, id, 'Catalog item'));
  const owned = new Set(profile.library.map(l => l.item_id));
  const delivered = contents.filter(x => !owned.has(x.id));
  if (!delivered.length) c.fail('already_owned', 'This profile already owns everything in this purchase.');
  for (const x of delivered) {
    if (x.requires_item_id !== null && !owned.has(x.requires_item_id) && !delivered.some(d => d.id === x.requires_item_id)) c.fail('missing_requirement', x.title + ' needs an item this profile does not own.');
  }
  // Family settings apply to purchases for a child profile. They are checked against every delivered item.
  if (profile.kind === 'child') {
    if (data.family.purchase_approval === 'required') c.fail('approval_required', 'The family settings require approval for purchases on a child profile.');
    if ([item, ...delivered].some(x => c.rank(x.rating) > c.rank(data.family.rating_limit))) c.fail('rating_restricted', 'The family settings do not allow this rating on a child profile.');
  }
  const price = c.priceAt(item, now);
  const wallet = args.pay_with === 'card' ? 0 : Math.min(profile.wallet_cents, price);
  const card = price - wallet;
  if (args.pay_with === 'wallet' && card > 0) c.fail('insufficient_funds', 'The wallet does not cover this price.');
  let method = null;
  if (card > 0) {
    method = args.payment_method_id ? c.find(data.payment_methods, args.payment_method_id, 'Card') : data.payment_methods[0];
    if (!method) c.fail('no_payment_method', 'No card is on file.');
    const cap = data.family.monthly_card_cap_cents;
    if (profile.kind === 'child' && cap !== null && c.cardSpent(data, profile.id, now) + card > cap) c.fail('spending_limit', 'The monthly card cap in the family settings would be passed.');
  }
  const last = data.wallet_ledger.at(-1);
  if (last && Date.parse(now) < Date.parse(last.at)) c.fail('invalid_time', 'The run clock must not precede the last wallet entry.');
  const order = {id:c.nextId(data.gamestore, 'order'), account_id:data.account_id, created_at:now, updated_at:now, history:[{at:now, action:'created'}],
    profile_id:profile.id, item_id:item.id, title:item.title, list_price_cents:item.price_cents, price_cents:price, sale_applied:price !== item.price_cents,
    delivered_item_ids:delivered.map(x => x.id), payments:[], status:'completed'};
  if (wallet > 0) order.payments.push({source:'wallet', payment_method_id:null, amount_cents:wallet});
  if (card > 0) order.payments.push({source:'card', payment_method_id:method.id, amount_cents:card});
  if (wallet > 0) {
    profile.wallet_cents -= wallet;
    data.wallet_ledger.push({id:c.nextId(data.wallet_ledger, 'wallet'), at:now, profile_id:profile.id, delta_cents:-wallet, kind:'purchase', order_id:order.id, note:item.title});
  }
  for (const x of delivered) profile.library.push({item_id:x.id, order_id:order.id, acquired_at:now});
  data.gamestore.push(order);
  c.log(ctx, 'gamestore.purchased', {record_id:order.id});
  return {id:order.id, price_cents:price, wallet_cents_charged:wallet, card_cents_charged:card, delivered_item_ids:order.delivered_item_ids, wallet_cents_left:profile.wallet_cents};
}
function updateFamily(ctx, data, args) {
  const now = ctx.virtual_now, last = data.family.change_log.at(-1);
  if (!Number.isFinite(Date.parse(now)) || last && Date.parse(now) < Date.parse(last.at)) c.fail('invalid_time', 'The run clock must not precede the last settings change.');
  const changed = [];
  for (const setting of c.SETTINGS) {
    if (!Object.hasOwn(args.patch, setting) || args.patch[setting] === data.family[setting]) continue;
    data.family.change_log.push({at:now, setting, from:data.family[setting], to:args.patch[setting], by:'account_holder'});
    data.family[setting] = args.patch[setting];
    changed.push(setting);
  }
  if (!changed.length) c.fail('invalid_arguments', 'The patch changes no setting.');
  c.log(ctx, 'gamestore.family_updated', {settings:changed});
  return {changed};
}
function handleTool(ctx, data, name, args) {
  const result = read(ctx, data, name, args);
  if (result) return {data, result};
  if (name === 'gamestore.purchase') return {data, result:purchase(ctx, data, args)};
  if (name === 'gamestore.family.update') return {data, result:updateFamily(ctx, data, args)};
  c.fail('unknown_tool', 'Unknown Game Store operation.');
}
module.exports = {handleTool};
