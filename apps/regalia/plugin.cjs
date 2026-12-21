'use strict';
// Thin export of the hooks the host requires. Business logic lives in src/.
const model = require('./src/model.cjs');
module.exports = {...model, handleTool: require('./src/operations.cjs').handleTool, applyEvent: require('./src/events.cjs').applyEvent};
