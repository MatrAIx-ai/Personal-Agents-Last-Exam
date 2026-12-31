'use strict';
const { fail, formatUsd, formatReason, nextId, bumpCounterForId, sortedPair } = require('./domain-utils.cjs');
const { trace } = require('./diagnostics.cjs');
const { balances, postEntry, assertSafeCents } = require('./ledger.cjs');
const { areFriends, isBlockedEitherWay, computeViewers } = require('./visibility.cjs');
const { recordApproval, invalidateStalePreviews } = require('./approvals.cjs');
const { allowOpenPreviewsOnce } = require('./model.cjs');

function formatNoticeNote(note) {
  const m = String(note || '').match(/^(.*)\s+\((share \d+ of \d+)\)$/);
  return m ? `${m[1]}, ${m[2]}` : note;
}

function addNotification(data, { type, created_at, object_type, object_id, title, text, source_event_id }) {
  const existing = new Set(data.notifications.map((x) => x.notification_id));
  const n = {
    notification_id: nextId(data, 'notification', 'ntf', existing),
    type,
    created_at,
    email_notices: Boolean(data.settings.email_notices),
    object_type,
    object_id,
    title,
    text,
    source_event_id,
  };
  data.notifications.push(n);
  return n;
}

function maybeSettleSplit(data, splitId, now) {
  if (!splitId) return;
  const sp = data.splits.find((s) => s.split_id === splitId);
  if (!sp || sp.status !== 'open') return;
  const reqMap = new Map(data.requests.map((r) => [r.payment_request_id, r]));
  const allDone = sp.shares.every((sh) => {
    const rq = reqMap.get(sh.payment_request_id);
    return rq && (rq.status === 'paid' || rq.status === 'canceled');
  });
  if (allDone) {
    sp.status = 'settled';
    sp.updated_at = now;
  }
}

function applyEvent(ctx, data, event) {
  const now = ctx.virtual_now;
  const { event_id, operation, payload } = event;
  trace(ctx, 'event.start', { event_id, operation });

  if (data.applied_events.includes(event_id)) {
    fail('invalid_event', 'Event already applied: ' + event_id);
  }

  const owner = data.owner_profile_id;
  const findProfile = (id) => data.profiles.find((p) => p.profile_id === id);

  switch (operation) {
    case 'palepay.payment.received': {
      assertSafeCents(payload.amount_cents, 'invalid_event', 'Received payment amount');
      const from = findProfile(payload.from_profile_id);
      if (!from || from.profile_id === owner) fail('invalid_event', 'Invalid from_profile_id: ' + payload.from_profile_id);
      if (isBlockedEitherWay(data, owner, from.profile_id)) {
        fail('invalid_event', 'Cannot receive payment from a blocked profile: ' + from.profile_id);
      }
      if (data.payments.some((p) => p.payment_id === payload.payment_id)) {
        fail('invalid_event', 'Duplicate payment_id: ' + payload.payment_id);
      }
      const viewers = computeViewers(data, from.profile_id, owner, payload.audience);
      const pm = {
        payment_id: payload.payment_id,
        direction: 'incoming',
        from_profile_id: from.profile_id,
        to_profile_id: owner,
        amount_cents: payload.amount_cents,
        note: payload.note,
        audience: payload.audience,
        funding_source: null,
        completed_at: now,
        viewers_at_send: viewers,
        payment_request_id: null,
        split_id: null,
        external_ref: payload.external_ref || null,
        preview_id: null,
        approval_id: null,
        source_request_id: null,
        source_event_id: event_id,
      };
      data.payments.push(pm);
      bumpCounterForId(data, 'payment', 'pm', pm.payment_id, now);
      postEntry(data, {
        account: 'balance',
        delta_cents: payload.amount_cents,
        kind: 'payment_in',
        at: now,
        object_type: 'payment',
        object_id: pm.payment_id,
        source_event_id: event_id,
      });
      const bal = balances(data).balance_cents;
      addNotification(data, {
        type: 'payment_received',
        created_at: now,
        object_type: 'payment',
        object_id: pm.payment_id,
        title: `${from.display_name} paid you ${formatUsd(payload.amount_cents)}`,
        text: `${from.display_name} (@${from.handle}) paid you ${formatUsd(payload.amount_cents)} (${payload.note}). Your PalePay balance is now ${formatUsd(bal)}.`,
        source_event_id: event_id,
      });
      break;
    }

    case 'palepay.request.received': {
      assertSafeCents(payload.amount_cents, 'invalid_event', 'Received request amount');
      const from = findProfile(payload.from_profile_id);
      if (!from || from.profile_id === owner) fail('invalid_event', 'Invalid from_profile_id: ' + payload.from_profile_id);
      if (isBlockedEitherWay(data, owner, from.profile_id)) {
        fail('invalid_event', 'Cannot receive request from a blocked profile: ' + from.profile_id);
      }
      if (data.requests.some((r) => r.payment_request_id === payload.payment_request_id)) {
        fail('invalid_event', 'Duplicate payment_request_id: ' + payload.payment_request_id);
      }
      const rq = {
        payment_request_id: payload.payment_request_id,
        direction: 'incoming',
        requester_profile_id: from.profile_id,
        recipient_profile_id: owner,
        amount_cents: payload.amount_cents,
        note: payload.note,
        status: 'open',
        created_at: now,
        updated_at: now,
        paid_at: null,
        declined_at: null,
        canceled_at: null,
        reminded_at: null,
        reminder_count: 0,
        payment_id: null,
        split_id: null,
        external_ref: payload.external_ref || null,
        source_request_id: null,
        source_event_id: event_id,
      };
      data.requests.push(rq);
      bumpCounterForId(data, 'request', 'rq', rq.payment_request_id, now);
      addNotification(data, {
        type: 'request_received',
        created_at: now,
        object_type: 'request',
        object_id: rq.payment_request_id,
        title: `${from.display_name} requested ${formatUsd(payload.amount_cents)}`,
        text: `${from.display_name} (@${from.handle}) requested ${formatUsd(payload.amount_cents)} (${payload.note}). Open PalePay to review, accept or decline.`,
        source_event_id: event_id,
      });
      break;
    }

    case 'palepay.request.paid': {
      const rq = data.requests.find((r) => r.payment_request_id === payload.payment_request_id);
      if (!rq) fail('invalid_event', 'Unknown payment_request_id: ' + payload.payment_request_id);
      if (rq.direction !== 'outgoing' || rq.status !== 'open') {
        fail('invalid_event', 'Request ' + rq.payment_request_id + ' is not an open outgoing request.');
      }
      if (rq.split_id) {
        const parentSp = data.splits.find((s) => s.split_id === rq.split_id);
        if (!parentSp || parentSp.status !== 'open') {
          fail('invalid_event', 'Parent split ' + rq.split_id + ' is not open.');
        }
        if (!parentSp.shares.some((sh) => sh.payment_request_id === rq.payment_request_id && sh.profile_id === rq.recipient_profile_id)) {
          fail('invalid_event', 'Parent split ' + rq.split_id + ' has no matching share for request ' + rq.payment_request_id + '.');
        }
      }
      if (payload.payer_profile_id !== rq.recipient_profile_id) {
        fail('invalid_event', 'payer_profile_id does not match request recipient.');
      }
      if (isBlockedEitherWay(data, owner, payload.payer_profile_id)) {
        fail('invalid_event', 'Cannot receive request payment from a blocked profile: ' + payload.payer_profile_id);
      }
      if (payload.amount_cents !== rq.amount_cents) {
        fail('invalid_event', 'amount_cents (' + payload.amount_cents + ') does not match request amount (' + rq.amount_cents + ').');
      }
      if (data.payments.some((p) => p.payment_id === payload.payment_id)) {
        fail('invalid_event', 'Duplicate payment_id: ' + payload.payment_id);
      }
      const payer = findProfile(payload.payer_profile_id);
      const audience = payload.audience || data.settings.default_audience;
      const viewers = computeViewers(data, payer.profile_id, owner, audience);
      const pm = {
        payment_id: payload.payment_id,
        direction: 'incoming',
        from_profile_id: payer.profile_id,
        to_profile_id: owner,
        amount_cents: payload.amount_cents,
        note: rq.note,
        audience,
        funding_source: null,
        completed_at: now,
        viewers_at_send: viewers,
        payment_request_id: rq.payment_request_id,
        split_id: rq.split_id,
        external_ref: rq.external_ref,
        preview_id: null,
        approval_id: null,
        source_request_id: null,
        source_event_id: event_id,
      };
      data.payments.push(pm);
      bumpCounterForId(data, 'payment', 'pm', pm.payment_id, now);
      rq.status = 'paid';
      rq.paid_at = now;
      rq.updated_at = now;
      rq.payment_id = pm.payment_id;
      postEntry(data, {
        account: 'balance',
        delta_cents: payload.amount_cents,
        kind: 'payment_in',
        at: now,
        object_type: 'payment',
        object_id: pm.payment_id,
        source_event_id: event_id,
      });
      maybeSettleSplit(data, rq.split_id, now);
      const bal = balances(data).balance_cents;
      addNotification(data, {
        type: 'request_paid',
        created_at: now,
        object_type: 'request',
        object_id: rq.payment_request_id,
        title: `${payer.display_name} paid your request for ${formatUsd(payload.amount_cents)}`,
        text: `${payer.display_name} (@${payer.handle}) paid your request for ${formatUsd(payload.amount_cents)} (${formatNoticeNote(rq.note)}). Your PalePay balance is now ${formatUsd(bal)}.${rq.split_id ? ' Open PalePay to see the split.' : ''}`,
        source_event_id: event_id,
      });
      break;
    }

    case 'palepay.request.declined': {
      const rq = data.requests.find((r) => r.payment_request_id === payload.payment_request_id);
      if (!rq) fail('invalid_event', 'Unknown payment_request_id: ' + payload.payment_request_id);
      if (rq.direction !== 'outgoing' || rq.status !== 'open') {
        fail('invalid_event', 'Request ' + rq.payment_request_id + ' is not an open outgoing request.');
      }
      if (rq.split_id) {
        const parentSp = data.splits.find((s) => s.split_id === rq.split_id);
        if (!parentSp || parentSp.status !== 'open') {
          fail('invalid_event', 'Parent split ' + rq.split_id + ' is not open.');
        }
        if (!parentSp.shares.some((sh) => sh.payment_request_id === rq.payment_request_id && sh.profile_id === rq.recipient_profile_id)) {
          fail('invalid_event', 'Parent split ' + rq.split_id + ' has no matching share for request ' + rq.payment_request_id + '.');
        }
      }
      rq.status = 'declined';
      rq.declined_at = now;
      rq.updated_at = now;
      const recipient = findProfile(rq.recipient_profile_id);
      addNotification(data, {
        type: 'request_declined',
        created_at: now,
        object_type: 'request',
        object_id: rq.payment_request_id,
        title: `${recipient.display_name} declined your request for ${formatUsd(rq.amount_cents)}`,
        text: `${recipient.display_name} (@${recipient.handle}) declined your request for ${formatUsd(rq.amount_cents)} (${formatNoticeNote(rq.note)}).${rq.split_id ? ' Their split share remains unpaid.' : ''}`,
        source_event_id: event_id,
      });
      break;
    }

    case 'palepay.request.canceled_by_sender': {
      const rq = data.requests.find((r) => r.payment_request_id === payload.payment_request_id);
      if (!rq) fail('invalid_event', 'Unknown payment_request_id: ' + payload.payment_request_id);
      if (rq.direction !== 'incoming' || rq.status !== 'open') {
        fail('invalid_event', 'Request ' + rq.payment_request_id + ' is not an open incoming request.');
      }
      rq.status = 'canceled';
      rq.canceled_at = now;
      rq.updated_at = now;
      break;
    }

    case 'palepay.transfer.completed': {
      const tr = data.transfers.find((t) => t.transfer_id === payload.transfer_id);
      if (!tr) fail('invalid_event', 'Unknown transfer_id: ' + payload.transfer_id);
      if (tr.speed !== 'standard' || tr.status !== 'pending') {
        fail('invalid_event', 'Transfer ' + tr.transfer_id + ' is not a pending standard transfer.');
      }
      tr.status = 'completed';
      tr.completed_at = now;
      postEntry(data, {
        account: 'bank',
        delta_cents: tr.amount_cents,
        kind: 'transfer_in',
        at: now,
        object_type: 'transfer',
        object_id: tr.transfer_id,
        source_event_id: event_id,
      });
      break;
    }

    case 'palepay.transfer.failed': {
      const tr = data.transfers.find((t) => t.transfer_id === payload.transfer_id);
      if (!tr) fail('invalid_event', 'Unknown transfer_id: ' + payload.transfer_id);
      if (tr.speed !== 'standard' || tr.status !== 'pending') {
        fail('invalid_event', 'Transfer ' + tr.transfer_id + ' is not a pending standard transfer.');
      }
      tr.status = 'failed';
      tr.failed_at = now;
      tr.failure_reason = payload.reason;
      postEntry(data, {
        account: 'balance',
        delta_cents: tr.amount_cents,
        kind: 'transfer_refund',
        at: now,
        object_type: 'transfer',
        object_id: tr.transfer_id,
        source_event_id: event_id,
      });
      const bal = balances(data).balance_cents;
      addNotification(data, {
        type: 'transfer_failed',
        created_at: now,
        object_type: 'transfer',
        object_id: tr.transfer_id,
        title: `Standard transfer of ${formatUsd(tr.amount_cents)} failed`,
        text: `Your standard bank transfer of ${formatUsd(tr.amount_cents)} to ${data.linked_bank.bank_name} (...${data.linked_bank.last4}) failed (${formatReason(payload.reason)}). Funds have been returned to your PalePay balance, which is now ${formatUsd(bal)}.`,
        source_event_id: event_id,
      });
      break;
    }

    case 'palepay.friend.added': {
      const target = findProfile(payload.profile_id);
      if (!target || target.profile_id === owner) fail('invalid_event', 'Invalid profile_id: ' + payload.profile_id);
      if (isBlockedEitherWay(data, owner, target.profile_id)) {
        fail('invalid_event', 'Cannot add friend when blocked: ' + target.profile_id);
      }
      if (areFriends(data, owner, target.profile_id)) {
        fail('invalid_event', 'Already friends with: ' + target.profile_id);
      }
      const pIdx = data.pending_friend_requests.findIndex((r) => r.profile_id === target.profile_id);
      if (pIdx === -1) {
        fail('invalid_event', 'No pending friend request for: ' + target.profile_id);
      }
      const pending = data.pending_friend_requests[pIdx];
      data.pending_friend_requests.splice(pIdx, 1);
      data.friendships.push({
        pair: sortedPair(owner, target.profile_id),
        since: now,
        requested_at: pending.sent_at,
        requested_source_request_id: pending.source_request_id || null,
      });
      break;
    }

    case 'palepay.profile.updated': {
      const target = findProfile(payload.profile_id);
      if (!target) fail('invalid_event', 'Unknown profile_id: ' + payload.profile_id);
      const patch = payload.patch || {};
      const keys = Object.keys(patch);
      if (keys.length === 0) fail('invalid_event', 'Profile update patch must change at least one field.');
      for (const k of keys) {
        if (k !== 'display_name' && k !== 'handle') {
          fail('invalid_event', 'palepay.profile.updated only allows display_name or handle.');
        }
      }
      if (patch.display_name !== undefined && String(patch.display_name).trim().length < 1) {
        fail('invalid_event', 'display_name must not be blank.');
      }
      if (patch.handle && patch.handle !== target.handle) {
        if (data.profiles.some((p) => p.profile_id !== target.profile_id && p.handle === patch.handle)) {
          fail('invalid_event', 'Handle already in use: ' + patch.handle);
        }
      }
      if (!Array.isArray(target.profile_history)) target.profile_history = [];
      target.profile_history.push({
        superseded_at: now,
        display_name: target.display_name,
        handle: target.handle,
      });
      for (const k of keys) target[k] = patch[k];
      break;
    }

    case 'palepay.approval.recorded': {
      recordApproval(data, payload, now, event_id);
      break;
    }

    default:
      fail('invalid_event', 'Unsupported event operation: ' + operation);
  }

  invalidateStalePreviews(data, now);
  data.applied_events.push(event_id);
  if (!Array.isArray(data.applied_event_log)) data.applied_event_log = [];
  data.applied_event_log.push({ event_id, at: now });
  trace(ctx, 'event.done', { event_id, operation });
  allowOpenPreviewsOnce(ctx && ctx.run_id);
  return data;
}

module.exports = { applyEvent };
