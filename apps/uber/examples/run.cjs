'use strict';
const {fixture} = require('../tests/harness.cjs');
const {scenarios, replay} = require('./replay.cjs');
(async () => {
  for (const scenario of scenarios) {
    const result = await replay(fixture(), scenario);
    console.log(JSON.stringify({scenario: scenario.id, statuses: result.data.trips.map(t => t.status), receipts_cents: result.data.receipts.map(r => r.amount_cents)}));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
