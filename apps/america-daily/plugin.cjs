'use strict';
// Thin Core hooks; business code lives under src/.
module.exports = { ...require('./src/model.cjs'), handleTool: require('./src/operations.cjs').handleTool, applyEvent: require('./src/events.cjs').applyEvent };
