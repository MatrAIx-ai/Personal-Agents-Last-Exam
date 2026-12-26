'use strict';

// Thin hook exports for the public host. Business logic lives under src/.
module.exports = {
  ...require('./src/model.cjs'),
  ...require('./src/operations.cjs'),
  ...require('./src/events.cjs')
};
