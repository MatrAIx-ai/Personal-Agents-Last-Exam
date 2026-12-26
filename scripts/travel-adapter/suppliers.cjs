'use strict';
// LOCAL event handlers for the two supplier packages. No money is held here.
// Curbline's ledger mirrors the capture/refund on its real booking for native readback.
const { check } = require('./finance.cjs');
function apply(app, data, kind, p, at) {
  const travel = data.travel_service;
  if (kind === 'inventory') {
    // Curbline #169 has no route publication event. Publish the new zone,
    // place, supply and routes together with the trusted inventory revision.
    if (app === 'curbline' && p.catalog) {
      for (const key of ['zones','places','supply','travel']) data[key].push(...p.catalog[key]);
    }
    Object.assign(travel, { offers: p.offers, issued_at: p.issued_at, expires_at: p.expires_at, revision: p.revision });
    return;
  }
  if (kind === 'draft' && app === 'waylark') {
    travel.drafts.push({ ...p, at });
    return;
  }
  check(p.supplier === app && p.supplier_account === data.account_id, 'wrong_account');
  const old = travel.reservations.find(r => r.request_id === p.request_id);
  if (kind === 'confirm') {
    check(!old && !travel.reservations.some(r => r.booking_id === p.booking_id), 'duplicate_reservation');
    check(travel.offers.some(t => t.component === p.component && t.available), 'unavailable');
    if (app === 'curbline') {
      const hold = data.ledger.find(e => e.entry_id === p.hold_id && e.booking_id === p.booking_id);
      check(hold?.status === 'authorized' && hold.amount_cents === p.quote.terms.charge_cents, 'hold_mismatch');
      hold.status = 'captured';
      hold.updated_at = at;
    }
    travel.reservations.push({ ...p, at, status: app === 'waylark' ? 'confirmed' : 'scheduled' });
  } else {
    check(kind === 'cancel' && old?.booking_id === p.booking_id && old.status !== 'cancelled', 'invalid_reservation');
    check(Date.parse(at) <= Date.parse(old.quote.terms.guarantee.until), 'outside_guarantee');
    if (app === 'curbline') {
      const booking = data.bookings.find(b => b.booking_id === old.booking_id);
      check(booking.status === 'cancelled', 'cancel_failed');
      const { entry } = require('../apps/curbline/src/bookings.cjs');
      entry(data, booking, { type: 'refund', kind: 'fare', amount_cents: old.quote.terms.charge_cents, status: 'refunded', at });
    }
    Object.assign(old, { status: 'cancelled', cancelled_at: at, fee_cents: 0 });
  }
}

function extend(plugin, app) {
  return { ...plugin, applyEvent(ctx, data, e) {
    if (e.operation !== app + '.travel') return plugin.applyEvent(ctx, data, e);
    check(ctx.role === 'infra', 'permission_denied');
    const { kind, record } = e.payload;
    if (app === 'finance' && kind === 'debit') {
      // Finance #6 requires a published obligation. Introduce this one-off
      // item in the same Core event as the native debit, never at seed time.
      const { obligation, occurrence_id } = record;
      check(!data.obligations.some(o => o.id === obligation.id), 'duplicate_obligation');
      data.obligations.push({ ...obligation, due_at: e.at });
      return plugin.applyEvent(ctx, data, { ...e, operation: 'finance.debit_due', payload: {
        account_id: obligation.account_id, obligation_id: obligation.id,
        amount_cents: obligation.amount_cents, occurrence_id
      } });
    }
    if (app === 'finance') require('./finance.cjs').apply(data, kind, record, ctx.virtual_now);
    else apply(app, data, kind, record, ctx.virtual_now);
    return data;
  } };
}
module.exports = { extend };
