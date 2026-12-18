'use strict';
// Thin host hooks. Business rules live under src/.
const {validateSeed, records, objects, references} = require('./src/model.cjs');
const {handleTool} = require('./src/operations.cjs');
const {applyEvent} = require('./src/events.cjs');

module.exports = {validateSeed, handleTool, applyEvent, records, objects, references};
