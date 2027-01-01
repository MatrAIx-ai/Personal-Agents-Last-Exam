'use strict';
// Local walkthrough with the App's real business functions on the default seed (the evaluation dataset's December
// 2026 seed at its clock, 17 December 2026 at 20:00 in Denver). It shows one declared event changing business state: a
// newer forecast issuance for Copper Mountain (an example, not a weather service product) forecasts gusts of 48 mph in
// the hours of the household's watch "Drive up Friday", which turns triggered and writes a notice.
// Platform MCP, permissions, versions and persistence are verified separately.
const fs = require('node:fs'), path = require('node:path');
const { fixture } = require('../tests/harness.cjs');
const manifest = require('../app.json'), seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', manifest.fixtures.seed), 'utf8'));
const app = fixture({ seed, now: require('../fixtures/clock.json').initial_time, binding: require('../dev/build-fixture.cjs').binding }), event = require('./scenario.json');
const window = { id: 'pl-copper-mountain', start: '2026-12-18T14:00:00-07:00', end: '2026-12-18T21:00:00-07:00' };
const drive = app.call('watches.list', { place_id: 'pl-copper-mountain' }).watches.find(w => w.label === 'Drive up Friday').id;
const brief = () => {
  const f = app.call('forecast.hourly', window), w = app.call('watches.get', { id: drive }).watch;
  return {
    clock: app.now, issuance: f.issuance && { id: f.issuance.id, issued_at: f.issuance.issued_at }, hours: f.rows.map(r => ({ start: r.start, wind: r.wind, gust: r.gust ?? null })),
    watch: { id: w.id, label: w.label, status: w.status, issuance_used: w.evaluation.issuance }, notices: app.call('notices.list', { limit: 100 }).total,
  };
};
const before = brief();
app.event(event);
const after = brief(), notice = app.call('notices.list', { limit: 1 }).notices[0];
console.log(JSON.stringify({ example: 'rainshadow', mode: 'local business functions', event: { event_id: event.event_id, at: event.at, operation: event.operation }, before, after, new_notice: notice }, null, 2));
if (before.watch.status !== 'clear' || after.watch.status !== 'triggered' || after.notices !== before.notices + 1 || notice.kind !== 'watch.triggered') {
  console.error('FAIL: the example did not produce the expected state change.');
  process.exit(1);
}
console.log('PASS: local App event example. Platform MCP, permissions and persistence are validated separately.');
