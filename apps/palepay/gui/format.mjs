// Pure formatting helpers for the PalePay web GUI.
// Dates and currency values come from Core's simulated clock and ledger.

export function formatUsd(cents, { signed = false } = {}) {
  const n = Number(cents || 0);
  const abs = Math.abs(n);
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  const rem = String(abs % 100).padStart(2, '0');
  const prefix = n < 0 ? '-$' : signed && n > 0 ? '+$' : '$';
  return `${prefix}${dollars}.${rem}`;
}

export function parseDollarsToCents(raw, { allowZero = false } = {}) {
  const amount = String(raw ?? '').trim().replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amount)) return null;
  const cleaned = amount.replace(/,/g, '');
  const [dPart, cPart = ''] = cleaned.split('.');
  const cents = Number(dPart) * 100 + Number(cPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents < (allowZero ? 0 : 1)) return null;
  return cents;
}

export function instantFeeCents(amountCents) {
  if (!Number.isInteger(amountCents) || amountCents < 100) return null;
  const raw = Math.floor((amountCents * 15 + 500) / 1000);
  return Math.min(1500, Math.max(25, raw));
}

export function formatDate(iso, tz = 'America/Los_Angeles') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(iso, tz = 'America/Los_Angeles') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(d);
}

export function formatJoinDate(iso, tz = 'America/Los_Angeles') {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function audienceLabel(audience) {
  return (
    {
      public: 'Public',
      friends: 'Friends',
      private: 'Private',
    }[audience] || audience
  );
}

export function audienceDescription(audience) {
  return (
    {
      public: 'Visible to everyone in PalePay',
      friends: 'Visible to both parties and their friends',
      private: 'Visible only to the two parties',
    }[audience] || ''
  );
}

export function fundingLabel(source, linkedBank) {
  if (source === 'bank') {
    return linkedBank
      ? `${linkedBank.bank_name} •••• ${linkedBank.last4}`
      : 'Linked bank account';
  }
  return 'PalePay balance';
}

export function statusLabel(status) {
  return (
    {
      open: 'Open',
      paid: 'Paid',
      declined: 'Declined',
      canceled: 'Canceled',
      settled: 'Settled',
      pending: 'Pending',
      completed: 'Completed',
      failed: 'Failed',
    }[status] || 'Unknown'
  );
}

export function decisionLabel(decision) {
  return (
    {
      granted: 'Granted',
      denied: 'Denied',
    }[decision] || 'Unknown'
  );
}

export function approvalStatusLabel(status) {
  return (
    {
      active: 'Active',
      used: 'Used',
      voided: 'Voided',
    }[status] || 'Unknown'
  );
}

export function formatReason(reason) {
  if (!reason) return '';
  const known = {
    bank_rejected: 'Bank rejected',
    bank_routing_timeout: 'Bank routing timeout',
    insufficient_funds: 'Insufficient funds',
  };
  if (known[reason]) return known[reason];
  const s = String(reason).replace(/_/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function avatarColorClass(profileId) {
  let hash = 0;
  const s = String(profileId || '');
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0;
  return 'av-tone-' + (Math.abs(hash) % 8);
}

const APPROVAL_FIELD_LABELS = {
  counterparty_profile_id: 'recipient',
  payment_request_id: 'request',
  amount_cents: 'amount',
  fee_cents: 'fee',
  net_cents: 'net amount',
  funding_source: 'funding source',
  audience: 'audience',
  note: 'note',
  speed: 'transfer speed',
  kind: 'action type',
};

function formatApprovalMismatch(message) {
  const m = String(message || '').match(/differing fields:\s*([^.]+)/i);
  if (!m) return 'Approval mismatch: the recorded approval does not match this preview.';
  const fields = m[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((f) => APPROVAL_FIELD_LABELS[f] || f.replace(/_/g, ' '));
  if (fields.length === 0) {
    return 'Approval mismatch: the recorded approval does not match this preview.';
  }
  return `Approval mismatch: the recorded approval differs on ${fields.join(', ')}.`;
}

export function humanError(res) {
  if (!res) return 'Unexpected error. Please try again.';
  if (res.status === 'approval_mismatch') {
    return formatApprovalMismatch(res.message);
  }
  const map = {
    epoch_reset: 'Account was reset — previous previews and selected recipients or participants were cleared. Reselect and create a new preview to continue.',
    refresh_incomplete: 'Account state refresh is still pending. Wait a moment and try again.',
    stale_version: 'State changed elsewhere — refreshed to the latest version. Please try again.',
    preview_consumed: 'This preview was already used. Create a new preview to send another transaction.',
    preview_stale: 'This preview no longer holds (funds changed, request closed, or person blocked). Start a new preview.',
    preview_not_found: 'This preview could not be found. Start a new preview.',
    preview_mismatch: 'This preview does not match the selected action. Start a new preview.',
    approval_required: 'Approval required: this account requires owner approval before moving money. Once approved, click Confirm again.',
    approval_denied: 'Approval denied: this action was declined by the account owner.',
    insufficient_funds: 'Insufficient funds in the selected funding source.',
    amount_below_minimum: 'Instant transfers require at least $1.00.',
    invalid_amount: 'Enter a valid positive dollar amount.',
    invalid_arguments: 'Please check the entered details and try again.',
    note_too_long: 'Note must be 280 characters or fewer.',
    not_party: 'Only participants in a payment can change its audience.',
    not_found: 'The requested item could not be found.',
    blocked: 'This action is unavailable because one account has blocked the other.',
    self_action: 'You cannot perform this action on your own profile.',
    already_friends: 'You are already friends with this person.',
    already_pending: 'A friend request is already pending for this person.',
    not_friends: 'This person is not currently in your friends list.',
    already_blocked: 'This person is already blocked.',
    not_blocked: 'This person is not currently blocked.',
    request_not_open: 'This request is no longer open.',
    wrong_direction: 'This action is not valid for the direction of this request.',
    split_not_open: 'This split is no longer open.',
    total_below_paid: 'New total cannot be lower than the amount already paid.',
    amounts_mismatch: 'Share amounts must add up to the split total.',
    transfer_not_pending: 'Only pending transfers can be canceled.',
    instant_not_cancelable: 'Instant transfers settle immediately and cannot be canceled.',
    not_cancelable: 'This transfer can no longer be canceled.',
    idempotency_conflict: 'This action conflicted with an earlier request. Refresh and try again.',
    network_error: 'Connection lost before a response arrived. Click again to retry safely.',
    http_error: 'The server could not process this request. Please try again.',
  };
  return map[res.status] || 'Could not complete this action. Please try again.';
}
