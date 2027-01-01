'use strict';
// The tests that the business tests run over a few people, words and foods, over all of them: the hundred people, their recipes,
// every word and every recipe line (npm run test:long). The other tests of these files run again with them.
require('./workflows/scope.cjs').all = true;
require('./workflows/model.cjs');
require('./workflows/foods.cjs');
require('./workflows/no-weight.cjs');
require('./workflows/meals.cjs');
require('./workflows/reports.cjs');
require('./workflows/sharing.cjs');
require('./workflows/walk.cjs');
require('./workflows/users.cjs');
