'use strict';
module.exports={...require('./src/model.cjs'),...require('./src/operations.cjs'),...require('./src/events.cjs')};

// Public navigation imagery has no per-account attachment owners.
module.exports.assetReferences = () => [];
