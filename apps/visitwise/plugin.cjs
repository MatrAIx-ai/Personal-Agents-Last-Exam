'use strict';
// Visitwise plugin hooks. Business logic lives in src/; this file only wires the six Core hooks.
module.exports = {
  ...require('./src/model.cjs'),      // validateSeed, records, objects, references
  ...require('./src/operations.cjs'), // handleTool
  ...require('./src/events.cjs')      // applyEvent
};
