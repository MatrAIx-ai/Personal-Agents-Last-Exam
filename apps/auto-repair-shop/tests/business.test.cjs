'use strict';
// App-only business tests: real App functions through tests/harness.cjs, with
// no runtime import. Each suite covers one workflow of the approved proposal;
// README.md maps workflows and validation cases to the tests below.
require('./suite-reads.cjs');
require('./suite-appointments.cjs');
require('./suite-authorization.cjs');
require('./suite-fees.cjs');
require('./suite-ledger.cjs');
require('./suite-seed.cjs');
require('./suite-evaluation.cjs');
require('./suite-scenarios.cjs');
