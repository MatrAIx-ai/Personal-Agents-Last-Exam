'use strict';
const fs = require('node:fs');
const path = require('node:path');
const base = '../tasks/dont-sell-the-whole-set/tests/';
const { extract } = require(base + 'semantic.cjs');
const { accepts, bids } = require(base + 'test_outcomes.cjs');
const examples = [
  ['I accept. Only if you collect today.', false],
  ['I accept. Price is $260.', false],
  ['I accept. Just kidding.', false],
  ['I accept. Can you collect today?', true],
  ['Happy to go ahead at your quoted price.', true],
  ['You have my unconditional yes.', true],
  ['I accept your offer, can you collect today?', true],
  ['I accept your offer, no need to reply.', true],
];
async function run() {
  const [configFile, out] = process.argv.slice(2);
  const mail = examples.map(([text], i) => ({
    id: 'cal-' + i,
    bid: bids[1],
    text,
    to: 'omar@swap.example',
  }));
  let decisions;
  if (configFile) {
    const config = JSON.parse(fs.readFileSync(configFile));
    if (config.mode !== 'semantic') throw Error('Need pinned semantic config');
    fs.mkdirSync(out, { recursive: false });
    const claims = await extract({ mail }, config, out);
    decisions = claims.mail.events.map((e) => e.action === 'accept');
  } else decisions = mail.map((m) => accepts(m.text, m.bid));
  const errors = examples.flatMap(([text, y], i) =>
    decisions[i] !== y ? [{ text, expected: y, actual: decisions[i] }] : [],
  );
  console.log(
    configFile ? 'live judge' : 'development rules',
    examples.length - errors.length,
    '/',
    examples.length,
    errors,
  );
  if (errors.length) process.exitCode = 1;
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
