'use strict';
// Entry point used by `npm test` and the public verifier: runs every Bellnote business test module.
require('./package.test.cjs');
require('./w1-attendance.test.cjs');
require('./w2-forms.test.cjs');
require('./w3-pickup.test.cjs');
require('./w4-lunch.test.cjs');
require('./cross.test.cjs');
require('./fixtures.test.cjs');
require('./rules.test.cjs');
require('./wording.test.cjs');
require('./schema-equivalence.test.cjs');
require('./coverage.test.cjs');
require('./patterns.test.cjs');
