'use strict';
// Commits time effects that fell due before the current write or event.
// Reads never call this on stored data; they compute the same view on a copy.
const R = require('./rules.cjs');
const {ms, at, addDays, iso} = require('./clock.cjs');
const {notify, money, ref, day, when, siteName} = require('./notices.cjs');
const {nextId} = require('./ids.cjs');

function history(r, at_, action, extra = {}) {
  r.history.push({at: at_, action, ...extra});
  r.updated_at = at_;
}

function settle(ctx, data) {
  const now = ms(ctx.virtual_now);
  for (const h of data.holds) {
    if (h.status === 'active' && now >= ms(h.expires_at)) h.status = 'expired';
  }
  // Due transitions are stamped with their own deadline, in time order.
  const due = [];
  for (const r of data.reservations) {
    if (r.state === 'confirmed' && now >= R.releaseAt(data, r)) due.push({t: R.releaseAt(data, r), kind: 'no_show', r});
    const off = R.facility(data, r.facility_id).utc_offset;
    const checkout = at(r.departure, '12:00', off);
    if (r.state === 'checked_in' && now >= checkout) due.push({t: checkout, kind: 'completed', r});
  }
  for (const p of data.payments) {
    if (p.kind === 'refund' && p.status === 'pending' && now >= ms(p.posts_at)) due.push({t: ms(p.posts_at), kind: 'refund', p});
  }
  const order = (a, b) => a.t - b.t || (a.r || a.p).id.localeCompare((b.r || b.p).id);
  due.sort(order);
  // An index loop: a no-show's refund joins the queue and may itself be due.
  for (let i = 0; i < due.length; i++) {
    const item = due[i];
    const r = item.r || data.reservations.find(x => x.id === item.p.reservation_id);
    const stamp = iso(item.t, R.facility(data, r.facility_id).utc_offset);
    if (item.kind === 'no_show') {
      item.r.state = 'no_show';
      const refund = R.noShowRefund(data, item.r);
      history(item.r, stamp, 'no_show_released', {refund_cents: refund});
      if (refund > 0) {
        const pay = {id: nextId(data.payments, 'pay'), reservation_id: item.r.id, card_id: item.r.card_id, amount_cents: refund,
          kind: 'refund', reason: 'no_show', created_at: stamp, status: 'pending',
          posts_at: iso(item.t + R.REFUND_DELAY_DAYS * R.DAY, R.facility(data, item.r.facility_id).utc_offset)};
        data.payments.push(pay);
        if (ms(pay.posts_at) <= now) due.push(...due.splice(i + 1).concat({t: ms(pay.posts_at), kind: 'refund', p: pay}).sort(order));
      }
      notify(ctx, data, {kind: 'no_show', object_type: 'reservation', object_id: item.r.id,
        title: `No check-in: reservation number ${ref(item.r.id)} was released`,
        fields: [['Reservation number', ref(item.r.id)], ['Site', siteName(data.sites.find(x => x.id === item.r.site_id))], ['Arrival', day(item.r.arrival)],
          ['Released at', when(stamp)], ['No-show charge', `first night and ${money(R.policy(data, item.r.policy_id).no_show.fee_cents)} fee`],
          ['Refund', money(refund)]]});
    } else if (item.kind === 'completed') {
      item.r.state = 'completed';
      history(item.r, stamp, 'completed');
    } else {
      item.p.status = 'posted';
      const card = data.wallet.cards.find(c => c.id === item.p.card_id);
      notify(ctx, data, {kind: 'refund_posted', object_type: 'reservation', object_id: item.p.reservation_id,
        title: `Refund of ${money(item.p.amount_cents)} posted for reservation number ${ref(item.p.reservation_id)}`,
        fields: [['Reservation number', ref(item.p.reservation_id)], ['Refund', money(item.p.amount_cents)],
          ['Card', card ? R.cardLabel(card) : 'the card that paid'], ['Posted', day(stamp)]]});
    }
  }
  return data;
}

module.exports = {settle, history, addDays};
