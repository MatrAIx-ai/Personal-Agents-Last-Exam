'use strict';
const c = require('./common.cjs');
const bad = message => c.fail('invalid_seed', message);
function unique(list, what) {
  if (new Set(list.map(entry => entry.id)).size !== list.length) bad('Duplicate ' + what + ' ID.');
}
function validateSeed(ctx, data) {
  c.references(ctx, data);
  for (const [list, what] of [[data.profiles, 'profile'], [data.payment_methods, 'payment method'], [data.catalog, 'catalog item'], [data.wallet_ledger, 'wallet entry'], [data.gamestore, 'order']]) unique(list, what);
  const items = new Map(data.catalog.map(item => [item.id, item]));
  const profiles = new Map(data.profiles.map(profile => [profile.id, profile]));
  const orders = new Map(data.gamestore.map(order => [order.id, order]));
  const owner = data.profiles.filter(p => p.person_id === data.owner_person_id);
  if (owner.length !== 1 || owner[0].kind !== 'adult') bad('The account holder needs exactly one adult profile.');
  for (const profile of data.profiles) {
    if (profile.person_id !== null && !ctx.binding.people.some(p => p.person_id === profile.person_id)) bad('Profile person is not in the task binding.');
  }
  for (const method of data.payment_methods) {
    if (profiles.get(method.holder_profile_id)?.kind !== 'adult') bad('A card on file belongs to an adult profile.');
  }
  for (const item of data.catalog) {
    if (item.kind === 'bundle') {
      if (item.includes.length < 2 || item.includes.some(id => !items.has(id) || items.get(id).kind === 'bundle')) bad('A bundle lists at least two existing items that are not bundles.');
    } else if (item.includes.length) bad('Only a bundle includes other items.');
    if (item.requires_item_id !== null && (!items.has(item.requires_item_id) || item.requires_item_id === item.id)) bad('Required item is missing.');
    if (item.sale && item.sale.price_cents >= item.price_cents) bad('A sale price is below the list price.');
  }
  // Orders: the generic record timeline, then money and delivery.
  for (const order of data.gamestore) {
    if (order.account_id !== data.account_id) bad('Wrong record account.');
    if (Date.parse(order.created_at) > Date.parse(order.updated_at)) bad('Record timestamps are reversed.');
    let previous = Date.parse(order.created_at);
    for (const entry of order.history) {
      const at = Date.parse(entry.at);
      if (!Number.isFinite(at) || at < previous || at > Date.parse(order.updated_at)) bad('Invalid history timeline.');
      previous = at;
    }
    if (!order.history.length || previous !== Date.parse(order.updated_at)) bad('History must include the last update.');
    const item = items.get(order.item_id);
    if (!profiles.has(order.profile_id) || !item) bad('Order references a missing profile or item.');
    if (!order.delivered_item_ids.length || order.delivered_item_ids.some(id => !c.delivers(item).includes(id))) bad('Order delivers items its purchase does not contain.');
    if (order.payments.reduce((sum, p) => sum + p.amount_cents, 0) !== order.price_cents || order.price_cents > order.list_price_cents) bad('Order payments must add up to its price.');
    if (new Set(order.payments.map(p => p.source)).size !== order.payments.length) bad('At most one payment per source.');
    for (const p of order.payments) {
      if (p.amount_cents <= 0 && order.price_cents > 0) bad('A payment has a positive amount.');
      if ((p.source === 'card') !== (p.payment_method_id !== null) || p.source === 'card' && !data.payment_methods.some(m => m.id === p.payment_method_id)) bad('A card payment names a card on file; a wallet payment names none.');
    }
  }
  // Wallets: the balance is the sum of the ledger, and every wallet payment has its ledger entry.
  let last = -Infinity;
  for (const entry of data.wallet_ledger) {
    const at = Date.parse(entry.at);
    if (!Number.isFinite(at) || at < last) bad('Wallet entries are in time order.');
    last = at;
    if (!profiles.has(entry.profile_id)) bad('Wallet entry references a missing profile.');
    if ((entry.kind === 'purchase') !== (entry.order_id !== null)) bad('Only a purchase entry names an order.');
    if (entry.kind === 'purchase') {
      const order = orders.get(entry.order_id), paid = order?.payments.find(p => p.source === 'wallet');
      if (!order || order.profile_id !== entry.profile_id || !paid || paid.amount_cents !== -entry.delta_cents) bad('Wallet debit does not match its order.');
    } else if (entry.delta_cents <= 0) bad('A wallet credit is positive.');
  }
  for (const order of data.gamestore) {
    const paid = order.payments.find(p => p.source === 'wallet');
    if (paid && data.wallet_ledger.filter(e => e.order_id === order.id).length !== 1) bad('Wallet payment has no ledger entry.');
  }
  for (const profile of data.profiles) {
    const sum = data.wallet_ledger.filter(e => e.profile_id === profile.id).reduce((s, e) => s + e.delta_cents, 0);
    if (sum !== profile.wallet_cents) bad('Wallet balance must equal the sum of its entries.');
    if (new Set(profile.library.map(l => l.item_id)).size !== profile.library.length) bad('A library holds an item once.');
    for (const owned of profile.library) {
      const order = orders.get(owned.order_id);
      if (!order || order.profile_id !== profile.id || !order.delivered_item_ids.includes(owned.item_id)) bad('Library entry has no order that delivered it.');
    }
  }
  for (const order of data.gamestore) {
    const library = profiles.get(order.profile_id).library;
    if (order.delivered_item_ids.some(id => !library.some(l => l.item_id === id && l.order_id === order.id))) bad('Delivered item is missing from the library.');
  }
  let changed = -Infinity;
  for (const entry of data.family.change_log) {
    const at = Date.parse(entry.at);
    if (!Number.isFinite(at) || at < changed) bad('Settings changes are in time order.');
    changed = at;
  }
}
module.exports = {validateSeed, records: data => data.gamestore, objects: data => data.gamestore.map(order => order.id), references: () => [], assetReferences: () => []};
