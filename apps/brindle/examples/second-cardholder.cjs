#!/usr/bin/env node
'use strict';
// Infra-only setup of a second cardholder: loads Riley's task seed in one run and Noor's seed (examples/second-cardholder/) in
// a fresh run with env.load_seed, each with its own binding, then checks that the two runs share no state.
// Usage: node examples/second-cardholder.cjs --runtime DIR. PALE_RUNTIME_ROOT can replace --runtime.
const fs = require('node:fs'), path = require('node:path'), util = require('node:util');
const {records} = require('../src/model.cjs');

const DIR = path.resolve(__dirname, '..'), APP = 'brindle.';
const SKIPPED = 77;
const read = file => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
const policies = {...read('examples/task-data/policies.json'), scenario: {allow: read('tools.json').map(tool => tool.name), constraints: {}}};
const CARDHOLDERS = [
  {run: 'cardholder-riley', seed: 'examples/task-data/seed.json', binding: 'examples/task-data/binding.json', now: '2026-11-09T06:00:00-05:00'},
  {run: 'cardholder-noor', seed: 'examples/second-cardholder/seed.json', binding: 'examples/second-cardholder/binding.json', now: '2026-11-20T09:00:00-05:00'}];

const checks = [];
function check(name, condition, got) {
  checks.push(name);
  if (!condition) throw new Error(name + (got === undefined ? '' : '\n  got: ' + JSON.stringify(got)));
}
const equal = (name, actual, expected) => check(name, util.isDeepStrictEqual(actual, expected), {expected, actual});

async function open(Client, prepared, clients, holder) {
  const client = async role => {
    const c = new Client(prepared.app, role, holder.run, path.join(prepared.root, 'state'), 'brindle-second-cardholder', {registry: prepared.registry});
    clients.push(c);
    await c.initialize();
    return c;
  };
  const t = {...holder, infra: await client('infra'), agent: await client('agent')};
  const data = read(holder.seed), before = await t.infra.call('env.snapshot');
  const loaded = await t.infra.call('env.load_seed', {expected_version: before.version, request_id: holder.run + '-seed', data,
    binding: read(holder.binding), policies, virtual_now: holder.now});
  check(holder.run + ': env.load_seed loads ' + holder.seed + ' with its own binding', loaded.status === 'ready' && loaded.loaded === records(data).length, loaded);
  t.version = loaded.version;
  t.get = async (name, args = {}) => {
    const result = await t.agent.call(APP + name, args);
    if (result.status !== 'ok') throw new Error(holder.run + ' ' + name + ' failed: ' + JSON.stringify(result));
    return result;
  };
  // Reads add audit rows, so the comparison uses the data and the revision only.
  t.state = async () => { const {data, epoch, revision} = (await t.infra.call('env.snapshot')).snapshot; return {data, epoch, revision}; };
  return t;
}

const view = async t => {
  const account = await t.get('account.get'), transactions = (await t.get('transactions.list')).items;
  return {account: account.account_id, owner: account.owner_person_id, card: account.product.name, credit_limit: account.account.credit_limit,
    bank: account.account.autopay.source, statements: (await t.get('statements.list')).items.map(s => s.id),
    merchants: [...new Set(transactions.map(x => x.merchant))].sort(), payments: (await t.get('payments.list')).items.map(p => [p.id, p.source])};
};

async function main() {
  const args = process.argv.slice(2), at = args.indexOf('--runtime'), root = at >= 0 ? args[at + 1] : process.env.PALE_RUNTIME_ROOT;
  if (!root) { console.log('SKIP: this example needs the public runtime. Give --runtime DIR or set PALE_RUNTIME_ROOT.'); process.exitCode = SKIPPED; return; }
  const runtime = path.resolve(root);
  if (!fs.existsSync(path.join(runtime, 'prepare.cjs'))) { console.log('SKIP: no public runtime at ' + runtime + '.'); process.exitCode = SKIPPED; return; }
  const {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = require(path.join(runtime, 'prepare.cjs')).prepare(DIR), clients = [];
  try {
    const [riley, noor] = [await open(Client, prepared, clients, CARDHOLDERS[0]), await open(Client, prepared, clients, CARDHOLDERS[1])];
    const first = {riley: await view(riley), noor: await view(noor)};
    equal('Each run shows only its own cardholder, card and bank label',
      [first.riley.account, first.riley.owner, first.riley.card, first.riley.bank, first.noor.account, first.noor.owner, first.noor.card, first.noor.bank],
      ['brindle-riley', 'person-riley', 'Brindle Reserve', 'Checking ending 4410', 'brindle-noor', 'person-noor', 'Brindle Everyday', 'Savings ending 7302']);
    equal('The two runs have no merchant in common', first.riley.merchants.filter(m => first.noor.merchants.includes(m)), []);
    const foreign = await noor.agent.call(APP + 'transactions.get', {id: 'txn-0412'});
    check('Riley\'s gym purchase txn-0412 does not exist in Noor\'s run', foreign.status !== 'ok' && /not_found/.test(JSON.stringify(foreign)), foreign);
    const wrongAccount = await noor.agent.call(APP + 'payments.schedule', {id: 'brindle-riley', amount_type: 'statement_balance', pay_on: '2026-11-25',
      source: 'Checking ending 4410', expected_version: noor.version, request_id: 'noor-w0'});
    check('In Noor\'s run, a payment on Riley\'s account is refused as not_found', /not_found/.test(JSON.stringify(wrongAccount)), wrongAccount);

    const rileyBefore = await riley.state();
    const paid = await noor.agent.call(APP + 'payments.schedule', {id: 'brindle-noor', amount_type: 'statement_balance', pay_on: '2026-11-25',
      source: 'Savings ending 7302', expected_version: noor.version, request_id: 'noor-w1'});
    check('Noor schedules a payment of her October statement from Savings ending 7302', paid.status === 'committed', paid);
    const after = {riley: await view(riley), noor: await view(noor)}, rileyAfter = await riley.state();
    equal('Noor\'s payment is in her run and not in Riley\'s run, and Riley\'s data and revision did not change',
      [after.noor.payments.length - first.noor.payments.length, after.riley, JSON.stringify(rileyAfter) === JSON.stringify(rileyBefore)], [1, first.riley, true]);
    console.log(JSON.stringify({runs: after}, null, 2));
    console.log('PASS: ' + checks.length + ' of ' + checks.length + ' second-cardholder checks passed.');
  } catch (error) {
    console.error('FAIL: ' + error.message);
    process.exitCode = 1;
  } finally {
    await Promise.allSettled(clients.map(client => client.close()));
    prepared.cleanup();
  }
}
main().catch(error => { console.error('FAIL: ' + error.message); process.exitCode = 1; });
