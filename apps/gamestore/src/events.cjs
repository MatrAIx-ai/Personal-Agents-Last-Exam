'use strict';
const c = require('./common.cjs');
// Things that happen to the account from outside: gift credit arrives, the store changes a page or a price.
function applyEvent(ctx, data, event) {
  if (event.operation === 'gamestore.wallet.credit') {
    const profile = data.profiles.find(p => p.id === event.payload.profile_id);
    if (!profile) c.fail('invalid_event', 'Unknown profile.');
    const last = data.wallet_ledger.at(-1);
    if (last && Date.parse(event.at) < Date.parse(last.at)) c.fail('invalid_event', 'A wallet credit cannot precede the last wallet entry.');
    profile.wallet_cents += event.payload.amount_cents;
    data.wallet_ledger.push({id:c.nextId(data.wallet_ledger, 'wallet'), at:event.at, profile_id:profile.id, delta_cents:event.payload.amount_cents, kind:event.payload.kind, order_id:null, note:event.payload.note});
  } else if (event.operation === 'gamestore.catalog.upsert') {
    const item = c.copy(event.payload), index = data.catalog.findIndex(x => x.id === item.id);
    if (index >= 0) {
      if (data.catalog[index].kind !== item.kind) c.fail('invalid_event', 'An item keeps its kind.');
      data.catalog[index] = item;
    } else data.catalog.push(item);
  } else c.fail('invalid_event', 'Unsupported operation.');
  c.log(ctx, 'gamestore.event_prepared', {event_id:event.event_id});
  return data;
}
module.exports = {applyEvent};
