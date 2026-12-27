'use strict';
// Core hooks: validateSeed, records, objects, references and assetReferences (src/model.cjs), handleTool
// (src/operations.cjs) and applyEvent (src/events.cjs). effectiveState (src/time-rules.cjs) is the documented grading path
// for time rules, exported for graders and loaded on first use.
const model = require('./src/model.cjs');
const {handleTool} = require('./src/operations.cjs');
const {applyEvent} = require('./src/events.cjs');
module.exports = {validateSeed:model.validateSeed, records:model.records, objects:model.objects, references:model.references,
  assetReferences:model.assetReferences, handleTool, applyEvent,
  effectiveState:(data, virtualNow) => require('./src/time-rules.cjs').effectiveState(data, virtualNow)};
