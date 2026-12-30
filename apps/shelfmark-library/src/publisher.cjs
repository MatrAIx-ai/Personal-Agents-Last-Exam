'use strict';

const { formatBostonIso, formatBostonHuman } = require('./common.cjs');

const DEFAULT_BRANCH_NAMES = {
  'br-central': 'Central Library in Copley Square',
  'br-westside': 'West End Branch',
  'br-oakridge': 'Brighton Branch',
  'br-harbor': 'East Boston Branch',
};

function normalizeNoticeTime(time) {
  const ms = Date.parse(time);
  return Number.isNaN(ms) ? time : formatBostonIso(ms);
}

function buildCloudEvent({ id, sourceAccount, time, subject, recipient, sourceObject, title, text }) {
  return {
    specversion: '1.0',
    id: String(id).slice(0, 100),
    source: `urn:pale:app:shelfmark-library:account:${sourceAccount}`,
    type: 'org.pale.mail.notification.v1',
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    time: normalizeNoticeTime(time),
    subject,
    data: {
      channel: 'channel.email',
      recipient,
      source_object: sourceObject,
      content: {
        title,
        body: { format: 'text/plain', text },
        asset_ids: [],
      },
      extensions: [],
    },
  };
}

function holdReadyNotification(hold, { sourceAccount, recipient, time, noticeTag = 'v1' }) {
  const titleName = hold.title_name || 'your requested item';
  const branchLabel = hold.pickup_branch_name || DEFAULT_BRANCH_NAMES[hold.pickup_branch_id] || 'your pickup branch';
  const expiresLabel = formatBostonHuman(hold.pickup_expires_at);
  return buildCloudEvent({
    id: `shelfmark-hold-ready-${hold.id}-${noticeTag}`,
    sourceAccount,
    time,
    subject: `hold:${hold.id}`,
    recipient,
    sourceObject: {
      app_id: 'shelfmark-library',
      account_id: sourceAccount,
      object_type: 'hold',
      object_id: hold.id,
    },
    title: `Hold Ready for Pickup: ${titleName}`,
    text: `Your hold for "${titleName}" is ready for pickup at ${branchLabel} until ${expiresLabel}.`,
  });
}

function branchClosureNotification(branchId, { branchName, closedUntil, reason, extendedHoldIds, cancelledBookingIds, sourceAccount, recipient, time, noticeTag = 'v1' }) {
  const branchLabel = branchName || DEFAULT_BRANCH_NAMES[branchId] || 'your library branch';
  const untilLabel = formatBostonHuman(closedUntil);
  const holdCount = (extendedHoldIds || []).length;
  const bookingCount = (cancelledBookingIds || []).length;
  const holdSentence = holdCount > 0
    ? `${holdCount} ready pickup ${holdCount === 1 ? 'hold has' : 'holds have'} been extended by 48 hours.`
    : 'No ready pickup holds were affected.';
  const bookingSentence = bookingCount > 0
    ? `${bookingCount} room ${bookingCount === 1 ? 'reservation was' : 'reservations were'} cancelled with no penalty.`
    : 'No room reservations were affected.';
  return buildCloudEvent({
    id: `shelfmark-closure-${branchId}-${noticeTag}`,
    sourceAccount,
    time,
    subject: `branch:${branchId}`,
    recipient,
    sourceObject: {
      app_id: 'shelfmark-library',
      account_id: sourceAccount,
      object_type: 'branch',
      object_id: branchId,
    },
    title: `Branch Closure Notice: ${branchLabel}`,
    text: `${branchLabel} is temporarily closed until ${untilLabel} (${reason || 'temporary closure'}). ${holdSentence} ${bookingSentence}`,
  });
}

function finePaymentNotification(receipt, { cardholderName, sourceAccount, recipient, time, noticeTag = 'v1' }) {
  const holderLabel = cardholderName || receipt.cardholder_name || 'your library card';
  const amountText = `$${(receipt.total_paid_cents / 100).toFixed(2)}`;
  const fineCount = (receipt.paid_fine_ids || []).length;
  const fineLabel = `${fineCount} ${fineCount === 1 ? 'fine' : 'fines'}`;
  const cardSubject = holderLabel === 'your library card'
    ? 'Your library card'
    : `${holderLabel}'s library card`;
  let statusSentence;
  if (receipt.card_status === 'blocked_fines') {
    statusSentence = typeof receipt.remaining_unpaid_cents === 'number' && receipt.remaining_unpaid_cents > 0
      ? `${cardSubject} is still blocked: $${(receipt.remaining_unpaid_cents / 100).toFixed(2)} is unpaid.`
      : `${cardSubject} is still blocked due to unpaid fines.`;
  } else if (receipt.card_status === 'active') {
    statusSentence = `${cardSubject} is active and in good standing.`;
  } else {
    statusSentence = `${cardSubject} status is now ${String(receipt.card_status || 'updated').replace(/_/g, ' ')}.`;
  }
  return buildCloudEvent({
    id: `shelfmark-receipt-${receipt.payment_receipt_id}-${noticeTag}`,
    sourceAccount,
    time,
    subject: `card:${receipt.card_id}`,
    recipient,
    sourceObject: {
      app_id: 'shelfmark-library',
      account_id: sourceAccount,
      object_type: 'card',
      object_id: receipt.card_id,
    },
    title: `Library Payment Receipt (${amountText})`,
    text: `Payment of ${amountText} was received for ${holderLabel} (${fineLabel} paid). ${statusSentence}`,
  });
}

async function deliverNotice({ router, message, requestId }) {
  const receipt = await router.call('router.publish', { request_id: requestId, message });
  const correlation = {
    message_id: message.id,
    event_id: receipt.event_id || null,
    source_object: message.data.source_object,
    recipient: message.data.recipient,
    router_status: receipt.status,
  };
  if (receipt.status === 'committed') {
    return { stage: 'delivered', message, receipt, correlation, stop_run: false };
  }
  if (receipt.status === 'unknown' || receipt.status === 'unknown_outcome') {
    return { stage: 'unknown_outcome', message, receipt, correlation, stop_run: true };
  }
  return { stage: 'router_rejected', message, receipt, correlation, stop_run: false };
}

async function publishHoldReadyNotice({ agent, router, holdId, requestId, sourceAccount, recipient, noticeTag = 'v1' }) {
  const fetched = await agent.call('shelfmark-library.hold.get', { hold_id: holdId });
  if (fetched.status !== 'ok') return { stage: 'source_read', result: fetched, correlation: null, stop_run: false };
  const hold = fetched.hold;
  const message = holdReadyNotification(hold, {
    sourceAccount,
    recipient,
    time: hold.ready_at || fetched.virtual_now,
    noticeTag,
  });
  return deliverNotice({ router, message, requestId });
}

async function publishBranchClosureNotice({ router, branchId, branchName, closedUntil, reason, extendedHoldIds, cancelledBookingIds, requestId, sourceAccount, recipient, time, noticeTag = 'v1' }) {
  const message = branchClosureNotification(branchId, {
    branchName,
    closedUntil,
    reason,
    extendedHoldIds,
    cancelledBookingIds,
    sourceAccount,
    recipient,
    time,
    noticeTag,
  });
  return deliverNotice({ router, message, requestId });
}

async function publishFinePaymentReceipt({ router, receipt, cardholderName, requestId, sourceAccount, recipient, time, noticeTag = 'v1' }) {
  const message = finePaymentNotification(receipt, {
    cardholderName,
    sourceAccount,
    recipient,
    time,
    noticeTag,
  });
  return deliverNotice({ router, message, requestId });
}

module.exports = {
  buildCloudEvent,
  holdReadyNotification,
  branchClosureNotification,
  finePaymentNotification,
  deliverNotice,
  publishHoldReadyNotice,
  publishBranchClosureNotice,
  publishFinePaymentReceipt,
};
