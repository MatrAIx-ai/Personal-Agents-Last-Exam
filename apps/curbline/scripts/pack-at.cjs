'use strict';
// A scenario pack as it stood at another clock, for tasks set before 2026-12-03.
//
//   node scripts/pack-at.cjs <household|care|school> <virtual_now> <out_dir>
//   node scripts/pack-at.cjs household 2026-06-15T12:00:00-04:00 /tmp/household-june
//
// The pack's plan is replayed through Curbline only up to <virtual_now>, so bookings, ledger, shares,
// cases, flights, zone prices and the last 30 days of notifications are exactly what the account held at
// that moment (rides booked for later are still upcoming). Writes seed.json, binding.json and clock.json
// ({"initial_time": <virtual_now>}), ready for env.load_seed. The scenario events in events.json belong
// to the 2026-12-03 clock and are not written.
const fs = require('node:fs'), path = require('node:path');
const {packAt, MAKERS} = require('./packs.cjs');
const {render} = require('../src/time.cjs');
const {TZ, NOW} = require('./world.cjs');

function write(name, clock, outDir) {
  if (!MAKERS[name]) throw new Error('Unknown pack ' + name + '; use ' + Object.keys(MAKERS).join(', ') + '.');
  const t = Date.parse(clock);
  if (!Number.isFinite(t)) throw new Error('virtual_now must be an RFC 3339 time with an offset.');
  if (t < Date.parse('2025-01-01T00:00:00-05:00') || t > Date.parse(NOW)) throw new Error('virtual_now must be between 2025-01-01 and ' + NOW + '.');
  const virtualNow = render(t, TZ), pack = packAt(name, virtualNow);
  fs.mkdirSync(outDir, {recursive: true});
  fs.writeFileSync(path.join(outDir, 'seed.json'), JSON.stringify(pack.data) + '\n');
  fs.writeFileSync(path.join(outDir, 'binding.json'), JSON.stringify(pack.binding, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'clock.json'), JSON.stringify({initial_time: virtualNow}, null, 2) + '\n');
  return {pack: name, virtual_now: virtualNow, bookings: pack.data.bookings.length, out: outDir};
}

module.exports = {write};
if (require.main === module) {
  const [name, clock, outDir] = process.argv.slice(2);
  if (!name || !clock || !outDir) { console.error('usage: node scripts/pack-at.cjs <household|care|school> <virtual_now> <out_dir>'); process.exit(2); }
  console.log(JSON.stringify(write(name, clock, outDir)));
}
