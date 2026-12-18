'use strict';
// Workflow 5 (lease reading) plus the account-wide reads: payments and notifications.
const { fail } = require('./util.cjs');
const { currentLease, leaseView, ledgerView, upcomingRent, feeCover, notificationView } = require('./views.cjs');

function lease(ctx, data) {
  const current = currentLease(data);
  if (!current) fail('no_lease', 'This account has no current lease.');
  return { lease: leaseView(ctx, data, current) };
}

function payments(ctx, data) {
  const cover = feeCover(ctx, data);
  return {
    ledger: data.ledger.map(ledgerView),
    upcoming_rent: upcomingRent(ctx, data),
    application_fee: { window_days: data.rules.application_fee_window_days, covered_by: cover.covered_by, covered_until: cover.covered_until },
  };
}

const notifications = (ctx, data) => ({ notifications: data.notifications.map(notificationView) });

module.exports = { tools: { 'lintel.lease.get': lease, 'lintel.payments.schedule': payments, 'lintel.notifications.list': notifications } };
