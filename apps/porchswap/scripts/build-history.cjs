#!/usr/bin/env node
'use strict';
// Builds fixtures/history.json, the account's history from January 2025 to the
// end of December 2026, by replaying scripts/history-source.cjs through the
// App's own handlers, as scripts/build-fixture.cjs does for the small fixture.
//   node scripts/build-history.cjs                    rewrite fixtures/history.json
//   node scripts/build-history.cjs --check            fail if it differs
//   node scripts/build-history.cjs --as-of <time>     print the history as it stood at <time>, an ISO time with its
//                                                     offset: what a Task whose clock is <time> loads
const fs = require('node:fs');
const path = require('node:path');
const { replay } = require('./build-fixture.cjs');
const source = require('./history-source.cjs');

const target = path.join(__dirname, '..', 'fixtures', 'history.json');
const write = data => JSON.stringify(data, null, 2) + '\n';
function build({ check = false } = {}) {
  const expected = write(replay(source, { until: source.end }));
  if (!check) fs.writeFileSync(target, expected);
  else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) throw new Error('fixtures/history.json is out of date; run node scripts/build-history.cjs');
  return JSON.parse(expected);
}
const asOf = until => replay(source, { until });

module.exports = { build, asOf, end: source.end };
if (require.main === module) {
  const at = process.argv.indexOf('--as-of');
  if (at > 0) {
    const until = process.argv[at + 1];
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(until || '')) { console.error('--as-of takes an ISO time with its offset, like 2026-03-01T09:00:00-08:00'); process.exit(2); }
    process.stdout.write(write(asOf(until)));
  } else {
    const data = build({ check: process.argv.includes('--check') });
    console.log(JSON.stringify({
      members: data.members.length, listings: data.listings.length, offers: data.offers.length, threads: data.threads.length,
      messages: data.threads.reduce((n, t) => n + t.messages.length, 0), orders: data.orders.length, pickups: data.pickups.length,
      ledger: data.ledger.length, payouts: data.payouts.length, notifications: data.notifications.length, bytes: fs.statSync(target).size
    }));
  }
}
