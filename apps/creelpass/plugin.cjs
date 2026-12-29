'use strict';
// Thin exports of the hooks the host calls; business code lives in src/.
module.exports = {...require('./src/model.cjs'), ...require('./src/operations.cjs'), ...require('./src/events.cjs')};
