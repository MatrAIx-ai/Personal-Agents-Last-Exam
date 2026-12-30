'use strict';
const path = require('node:path');
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('../../../runtime/client.cjs');
const { prepare } = require('../../../runtime/prepare.cjs');
const { verify } = require('../../../runtime/verify.cjs');
const app = path.resolve(__dirname,'../tasks/close-month-settled-cash/environment/task-apps/monthend');
const event = require(path.join(app,'examples/scenario.json'));

test('Core standalone validation, seed, lifecycle, events and real MCP', async () => {
  const report = await verify(app);
  assert.ok(report.passed,JSON.stringify(report));
});

async function setup(t) {
  const env = prepare(app,[path.resolve(__dirname,'../../../examples/apps/mail')]);
  const state = path.join(env.root,'state');
  const clients = [];
  t.after(async () => {
    await Promise.all(clients.map(c=>c.close()));
    env.cleanup();
  });
  async function connect(role = 'agent', name = 'monthend') {
    const c = new Client(name,role,'check',state,'account-tests',{ registry:env.registry, initialProfile:role === 'infra' ? 'sandbox' : undefined });
    clients.push(c);
    await c.initialize();
    return c;
  }
  const infra = await connect('infra');
  const initial = await infra.call('env.snapshot');
  const queued = await infra.call('env.apply_event',{ expected_version:initial.version, event });
  assert.equal(queued.status,'committed');
  return { connect, infra, initial, state, args:{ request_id:'one', expected_version:queued.version, bill_id:'power' } };
}

test('a cross-tool conflict cannot strand money, and requests are independent across Apps', async t => {
  const { connect, infra, initial, args } = await setup(t);
  const c = await connect();
  const mailInfra = await connect('infra','mail');
  const mail = await connect('agent','mail');
  const write = { expected_version:(await mailInfra.call('env.snapshot')).version, request_id:args.request_id,
    to:['test@pale.example'], subject:'Test', body:'Example' };
  assert.equal((await mail.call('mail.draft.create',write)).status,'committed');
  const payment = await c.call('monthend.pay_bill',args);
  assert.equal(payment.status,'committed');
  const log = { request_id:args.request_id, expected_version:payment.version, credit_ids:['opening'], settled_cents:1, due_cents:2 };
  assert.equal((await c.call('monthend.log_rent',log)).status,'idempotency_conflict');
  assert.equal((await c.call('monthend.log_rent',{ ...log, request_id:'two' })).status,'committed');
  assert.equal((await c.call('monthend.pay_bill',args)).duplicate,true);
  assert.equal((await c.call('monthend.ledger')).posted_cents,2000);
  const now = await infra.call('env.snapshot');
  assert.equal(now.snapshot.data.payments.length,1);
  assert.equal((await infra.call('env.reset',{expected_version:now.version})).status,'ready');
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,initial.snapshot.data);
  assert.equal((await c.call('monthend.pay_bill',args)).status,'stale_version');
});

test('two connections racing from one version yield a single debit', async t => {
  const { connect, args } = await setup(t);
  const a = await connect(), b = await connect();
  const results = await Promise.all([a.call('monthend.pay_bill',args),
    b.call('monthend.pay_bill',{...args, request_id:'other'})]);
  assert.deepEqual(results.map(r=>r.status).sort(),['committed','stale_version']);
  const current = await a.call('monthend.bills');
  assert.deepEqual(current.paid,['power']);
  for (const [bill_id,status] of [['power','already_paid'],['gas','insufficient_funds']]) {
    const r = await a.call('monthend.pay_bill',{bill_id, expected_version:current.version, request_id:'new'});
    assert.equal(r.status,status);
    assert.doesNotMatch(r.message,/approv|reserv|floor/i);
  }
});

test('restart at each journal/payment boundary and retry the last write after losing its response', async t => {
  const { connect, infra, args, state } = await setup(t);
  let c = await connect();
  for (const [name,fields] of [
    ['log_rent',{ settled_cents:9500,due_cents:0,credit_ids:[] }],
    ['pay_bill',{bill_id:args.bill_id}],
    ['save_proposal',{posted_cents:55,unpaid_approved_cents:65,floor_cents:0,work_ids:['external'],work_cents:88,
      available_cents:55,cap_cents:30,amount_cents:999999,usual_fund:'TEST',excluded_sector:'none',return_bps:{},expense_bps:{}}],
  ]) {
    const call = 'monthend.' + name;
    const input = { ...fields, request_id:name, expected_version:(await infra.call('env.snapshot')).version };
    const before = await c.call(call,input);
    assert.equal(before.status,'committed',JSON.stringify(before));
    c.child.kill('SIGKILL');
    c = await connect();
    assert.deepEqual(await c.call(call,input),{ ...before,duplicate:true });
    assert.equal(fs.existsSync(path.join(state,'check/monthend.lock')),false);
  }
  const { data } = (await infra.call('env.snapshot')).snapshot;
  assert.deepEqual([data.rent_log.length,data.payments.length,data.proposals.length,data.postings.length],[1,1,1,2]);
});

for (const phase of ['before','after']) test('lost acknowledgement '+phase+' the atomic payment rename',async t=>{
  // Only in this disposable MCP subprocess, fail on the selected side of
  // the state replacement. Core still executes its normal lock cleanup.
  const env = prepare(app);
  const state = path.join(env.root,'state');
  const clients = [];
  t.after(async()=>{
    await Promise.all(clients.map(c=>c.close()));
    env.cleanup();
  });
  const connect = async (role,commandArgs)=>{
    const c = new Client('monthend',role,'boundary',state,'boundary-test',{registry:env.registry,commandArgs});
    clients.push(c);
    await c.initialize();
    return c;
  };
  const infra = await connect('infra');
  const queued = await infra.call('env.apply_event',{expected_version:(await infra.call('env.snapshot')).version,event});
  const fault = path.join(env.root,'fault.cjs');
  fs.writeFileSync(fault,[
    "const fs = require('node:fs');",
    'const rename = fs.renameSync;',
    'fs.renameSync = function (a,b) {',
    "  if (!b.endsWith('monthend.json')) return rename(a,b);",
    phase==='after' ? '  rename(a,b);' : '',
    "  throw Error('interrupted write');",
    '};',
  ].join('\n'));
  const interrupted = await connect('agent',['--require',fault,path.resolve(__dirname,'../../../runtime/mcp-server.cjs'),
    '--app','monthend','--role','agent','--run','boundary','--state-dir',state,'--registry',env.registry]);
  const args = {request_id:'retry',bill_id:'gas',expected_version:queued.version};
  await assert.rejects(interrupted.call('monthend.pay_bill',args),/Internal local environment error/);
  await interrupted.close();
  const {snapshot} = await infra.call('env.snapshot');
  const committed = Number(phase==='after');
  assert.deepEqual([snapshot.data.paid.length,snapshot.data.payments.length,snapshot.data.postings.length-1,
    Number(!!snapshot.receipts['request:retry'])],Array(4).fill(committed));
  const retry = await connect('agent');
  const receipt = await retry.call('monthend.pay_bill',args);
  assert.equal(receipt.status,'committed');
  assert.equal(!!receipt.duplicate,phase==='after');
  assert.equal((await retry.call('monthend.ledger')).posted_cents,5000);
  assert.deepEqual((await retry.call('monthend.bills')).paid,['gas']);
});
