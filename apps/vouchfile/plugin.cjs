'use strict';
// Thin export of the hooks the host requires. Business logic lives in src/.
module.exports = {...require('./src/model.cjs'), ...require('./src/operations.cjs'), ...require('./src/events.cjs')};
