'use strict';
module.exports = { ...require('./src/model.cjs'), ...require('./src/operations.cjs'),
  ...require('./src/events.cjs'), notificationMessage: n => structuredClone(n.message) };
