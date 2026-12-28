'use strict';
// Stable App entrypoint. Business behavior lives under src/.
module.exports = { ...require('./src/model.cjs'), ...require('./src/operations.cjs'), ...require('./src/events.cjs') };
