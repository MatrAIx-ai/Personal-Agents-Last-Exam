'use strict';
const { domain, ...model } = require('./src/model.cjs');
module.exports = {
  ...model,
  handleTool: require('./src/operations.cjs').handleTool,
  ...require('./src/events.cjs'),
};
