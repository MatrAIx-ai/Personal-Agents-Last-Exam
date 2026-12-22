'use strict';
// Stable App entrypoint. Business behavior lives under src/.
module.exports = {
  ...require('./src/model.cjs'),
  ...require('./src/operations.cjs'),
  ...require('./src/events.cjs'),
  // Pure helpers for evaluators and Infra: rating/ranking derivation and Mail wire builder.
  derive: require('./src/derive.cjs'),
  notices: require('./src/notify-builder.cjs'),
};
