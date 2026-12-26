'use strict';
// A slice of the evaluation dataset at an earlier clock: the generator's simulation (scripts/generate-dataset.cjs and
// scripts/gen/) re-run to that instant, never a filter of the final seed. Every step at or before the clock runs exactly as
// in the full run (random streams keyed by day, month and record; no step reads the clock), so the slice is an exact
// prefix of the default seed's history. Checked against schemas/seed.schema.json and validateSeed at every month end and
// at the clock. Reads data/text/bank.json and data/sources/*.json; writes only the --out file (keep slices out of the
// repository).
//   node scripts/slice-seed.cjs --clock <instant> [--out FILE]
const fs = require('node:fs'), path = require('node:path');
const model = require('../src/model.cjs');
const {generate, CLOCK} = require('./generate-dataset.cjs');

function slice(clock) {
  const at = Date.parse(clock);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(String(clock)) || !Number.isFinite(at)) {
    throw new Error('The clock must be an instant with an offset, such as 2026-01-15T20:00:00-07:00; got ' + clock);
  }
  if (at > Date.parse(CLOCK)) throw new Error('A slice clock must be at or before the default seed clock ' + CLOCK);
  const {story, text, checks} = generate({clock, write:false});
  if (text.stats.missing.length) throw new Error(text.stats.missing.length + ' text briefs have no entry in data/text/bank.json; run scripts/generate-dataset.cjs --write-bank first');
  const seed = story.data, json = JSON.stringify(seed) + '\n';
  return {seed, clock, json, bytes:Buffer.byteLength(json), records:model.records(seed).length, validated_at:checks + ' month ends and the clock'};
}

if (require.main === module) {
  const arg = flag => {const i = process.argv.indexOf(flag); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;};
  const clock = arg('--clock'), out = arg('--out');
  if (!clock) {
    console.error('usage: node scripts/slice-seed.cjs --clock <instant> [--out FILE]');
    process.exit(64);
  }
  try {
    const r = slice(clock), d = r.seed;
    if (out) {
      fs.mkdirSync(path.dirname(path.resolve(out)), {recursive:true});
      fs.writeFileSync(out, r.json);
    }
    console.log(JSON.stringify({clock:r.clock, bytes:r.bytes, records:r.records, validated_at:r.validated_at, orders:d.orders.length, ledger:d.ledger.length,
      card_txns:d.card_txns.length, offers:d.offers.length, written:out ? path.basename(out) : null}));
  } catch (e) {
    console.error(e.stack || e.message);
    process.exit(1);
  }
}

module.exports = {slice};
