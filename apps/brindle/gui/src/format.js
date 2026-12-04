export const TX_KINDS = {
  purchase: 'Purchase', refund: 'Refund', fee: 'Fee', interest: 'Interest charge', credit: 'Statement credit', provisional_credit: 'Temporary credit', reversal: 'Temporary credit taken back',
};
export const TX_STATES = {pending: ['Pending', 'waiting'], posted: ['Posted', 'done'], dropped: ['Dropped', 'muted']};
export const CREDIT_KINDS = new Set(['refund', 'credit', 'provisional_credit']);
export const PAY_STATES = {scheduled: ['Scheduled', 'waiting'], posted: ['Paid', 'good'], skipped: ['Skipped', 'muted'], cancelled: ['Cancelled', 'muted'], returned: ['Returned', 'bad']};
export const AMOUNT_TYPES = {minimum_due: 'Minimum payment', statement_balance: 'Statement balance', current_balance: 'Current balance', fixed: 'Other amount'};
export const AUTOPAY_MODES = {off: 'Off', minimum_due: 'Minimum payment', statement_balance: 'Statement balance'};
export const DISPUTE_STATES = {
  open: ['Open', 'waiting'], withdrawn: ['Withdrawn', 'muted'], resolved_for_me: ['Resolved in your favor', 'good'],
  resolved_for_merchant: ['Resolved for the merchant', 'bad'], closed_matched: ['Closed: the merchant refunded you', 'done'],
};
export const REASONS = [
  ['not_received', 'I paid for something that I never received.'],
  ['not_as_described', 'What I received is damaged, or it is not what was described.'],
  ['credit_not_processed', 'I returned it or cancelled it, and the merchant has not refunded me.'],
  ['duplicate_charge', 'I was charged more than once for the same purchase.'],
  ['wrong_amount', 'I was charged a different amount than I agreed to.'],
  ['not_recognized', 'I do not recognize this charge.'],
  ['cancelled_recurring', 'I cancelled a subscription, but I was still charged.'],
  ['other', 'Something else is wrong with this charge.', 'Tell us what happened in your own words on the next step.'],
];
export const REASON_NAMES = {
  not_received: 'Not received', not_as_described: 'Damaged or not as described', credit_not_processed: 'Refund not received', duplicate_charge: 'Charged twice',
  wrong_amount: 'Wrong amount', not_recognized: 'Charge not recognized', cancelled_recurring: 'Cancelled subscription', other: 'Other problem',
};
export const FLAGS = {
  past_due: ['Your minimum payment is past due.', 'warn', 'bad'],
  statement_unpaid: ['The statement balance is not paid in full yet.', 'info', 'info'],
  payment_returned: ['A payment was returned by your bank. Check your bank account and pay again.', 'warn', 'bad'],
  credit_balance: ['You have a credit balance. No payment is due.', 'check', 'good'],
  fee_refund_open: ['Your annual fee is still refundable if you close the card.', 'info', 'info'],
};
export const NOTICE_KINDS = {
  'statement.issued': ['Statement', 'doc'], 'transaction.posted': ['Activity', 'card'], 'payment.returned': ['Payment', 'bank'],
  'dispute.updated': ['Dispute', 'shield'], 'offer.issued': ['Offer', 'gift'], 'points.adjusted': ['Points', 'star'],
};

export function makeClock(acct) {
  const tz = acct.issuer.timezone;
  const date = new Intl.DateTimeFormat('en-US', {timeZone: tz, month: 'short', day: 'numeric', year: 'numeric'});
  const time = new Intl.DateTimeFormat('en-US', {timeZone: tz, hour: 'numeric', minute: '2-digit'});
  const ymd = new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'});
  const plain = opts => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...opts});
  const dayYear = plain({month: 'short', day: 'numeric', year: 'numeric'}), dayLong = plain({weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'}), monthYear = plain({month: 'long', year: 'numeric'});
  const asDay = d => new Date(d + 'T12:00:00Z');
  const dayOf = iso => ymd.format(new Date(iso));
  return {
    tz, zoneName: tz.split('/').pop().replace(/_/g, ' '), now: acct.now, today: dayOf(acct.now),
    dateTime: iso => iso ? date.format(new Date(iso)) + ', ' + time.format(new Date(iso)) : '',
    date: iso => iso ? date.format(new Date(iso)) : '',
    dayOf,
    day: d => d ? dayYear.format(asDay(d)) : '',
    weekday: d => d ? dayLong.format(asDay(d)) : '',
    month: iso => monthYear.format(asDay(dayOf(iso))),
    addDays: (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10),
  };
}

export const money = n => n == null ? '' : Number(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export const signed = (n, credit) => (credit ? '-' : '') + money(n);
export const points = n => Number(n).toLocaleString('en-US');
export const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);

export function txTitle(tx) {
  if (tx.merchant) return tx.merchant;
  if (tx.kind === 'fee') return tx.fee_type === 'annual' ? 'Annual fee' : 'Fee';
  return TX_KINDS[tx.kind] || 'Transaction';
}
export const isCredit = tx => CREDIT_KINDS.has(tx.kind);

export function statementName(clock, s) { return clock.month(s.closing_at) + ' statement'; }

// Notice text names records by their IDs; show them the way the pages do.
export function readableText(text, lookup = {}) {
  return String(text ?? '')
    .replace(/\bthe statement (stm-\d{4}-\d{2})\b/g, (m, id) => lookup.statements?.[id] ? 'the ' + lookup.statements[id] : 'the statement')
    .replace(/\bstatement (stm-\d{4}-\d{2})\b/g, (m, id) => lookup.statements?.[id] || 'statement')
    .replace(/\s*\((off|pts|txn|pay|dsp)-[\w-]+\)/g, '')
    .replace(/\b(your )?dispute dsp-\d+\b/g, (m, your) => (your || '') + 'dispute')
    .replace(/\b(payment|transaction|offer|purchase) (pay|txn|off|dsp|pts)-[\w-]+\b/g, '$1')
    .replace(/\b(stm-\d{4}-\d{2}|(pay|txn|off|dsp|pts|ntf)-[a-z]?\d+)\b/g, 'it')
    .replace(/\b(\d{4}-\d{2}-\d{2})(T[\d:.]+([+-]\d{2}:\d{2}|Z))?\b/g, (m, d) => DAY.format(new Date(d + 'T12:00:00Z')));
}
const DAY = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'});

export function amountProblem(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return 'Enter an amount.';
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return 'Enter a positive amount with at most two decimals, for example 25.50.';
  const n = Number(text);
  if (n < 0.01) return 'The amount must be at least 0.01.';
  if (n > 100000000) return 'The amount can be at most 100,000,000.00.';
  return null;
}
export function dayProblem(raw) {
  const text = String(raw ?? '');
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(text) && +text.slice(0, 4) >= 1970 && +text.slice(0, 4) <= 2999 && new Date(text + 'T12:00:00Z').toISOString().slice(0, 10) === text;
  if (!ok && /^\d{4}-/.test(text) && +text.slice(0, 4) < 1000) return 'Enter the full year, for example 2027.';
  return ok ? null : 'Enter a payment date.';
}
