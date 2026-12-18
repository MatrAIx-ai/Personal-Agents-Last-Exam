'use strict';
// Wiring only. Business logic lives in src/.
module.exports = {...require('./src/model.cjs'), ...require('./src/operations.cjs'), ...require('./src/events.cjs')};
