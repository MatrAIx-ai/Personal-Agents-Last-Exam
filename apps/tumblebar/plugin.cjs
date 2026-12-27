'use strict';
const {validateSeed} = require('./src/model.cjs');
const {handleTool, applyEvent} = require('./src/game.cjs');
module.exports = {
  validateSeed, handleTool, applyEvent,
  records: data => data.accounts,
  objects: data => data.accounts.map(a => a.account_id),
  references: () => [],
  assetReferences: () => []
};
