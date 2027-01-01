'use strict';
// The checks that run on a sample in `npm test`, over everything: npm run test:long.
process.env.VISITWISE_TEST_ALL = '1';
require('./workflows/filters.cjs');
require('./workflows/third-look.cjs');
require('./workflows/well-guide.cjs');
