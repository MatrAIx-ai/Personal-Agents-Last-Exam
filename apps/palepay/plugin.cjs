'use strict';
// Stable App entrypoint. Business behavior lives under src/.
module.exports = {
  ...require('./src/model.cjs'),
  ...require('./src/operations.cjs'),
  ...require('./src/events.cjs'),
  // Pure functions for evaluators and Infra: balances/fees, viewer sets, and Mail wire-message builder.
  ledger: require('./src/ledger.cjs'),
  visibility: require('./src/visibility.cjs'),
  approvals: require('./src/approvals.cjs'),
  notices: require('./src/notify-builder.cjs'),
};
