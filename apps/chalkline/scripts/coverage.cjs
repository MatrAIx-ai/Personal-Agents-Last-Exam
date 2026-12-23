'use strict';
// Prints the coverage table generated with the seed. One bundle is
// delivered, so the per-bundle row and the union row are the same numbers;
// both are printed so the equality is explicit.
const coverage = require('../evidence/dataset/coverage.json');
console.log(JSON.stringify({
  bundle: 'gym-001',
  per_bundle: coverage,
  union: coverage,
  note: 'Single delivered bundle: per-bundle counts equal union counts.',
}, null, 2));
