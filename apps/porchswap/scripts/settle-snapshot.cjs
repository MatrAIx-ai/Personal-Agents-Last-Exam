#!/usr/bin/env node
'use strict';
// For evaluators. Reads and env.advance_time write nothing, so a snapshot taken
// after the clock moved can still store a status that has since changed: an
// offer stored as pending past its expires_at, a payout stored as pending past
// its arrives_at. This prints the snapshot's business data with everything
// that has fallen due applied, which is what the Agent's reads show.
//   node scripts/settle-snapshot.cjs path/to/snapshot.json [virtual_now]
// The file is the `snapshot` object of env.snapshot (it has `data` and
// `virtual_now`), or the business data alone with virtual_now as the second
// argument. Nothing is written.
const fs = require('node:fs');
const { settle } = require('../src/state.cjs');

function settled(input, now) {
  const data = input.data && input.virtual_now ? input.data : input;
  const at = now || input.virtual_now;
  if (!at) throw new Error('Give virtual_now as the second argument when the file holds the business data alone.');
  return settle(structuredClone(data), at);
}

module.exports = { settled };
if (require.main === module) {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: node scripts/settle-snapshot.cjs path/to/snapshot.json [virtual_now]');
  console.log(JSON.stringify(settled(JSON.parse(fs.readFileSync(file, 'utf8')), process.argv[3]), null, 2));
}
