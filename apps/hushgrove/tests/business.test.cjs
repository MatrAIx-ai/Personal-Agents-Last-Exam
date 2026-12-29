'use strict';
// App-only business tests. They need no runtime, network or installed package:
// node --test tests/business.test.cjs
require('./suite-rules.cjs');
require('./suite-tools.cjs');
require('./suite-events.cjs');
require('./suite-traces.cjs');
require('./suite-matching.cjs');
require('./suite-seed.cjs');
require('./suite-evaluator.cjs');
require('./suite-datasets.cjs');
