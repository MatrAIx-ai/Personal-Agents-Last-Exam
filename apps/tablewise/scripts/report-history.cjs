'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {isDeepStrictEqual} = require('node:util');

const app = path.resolve(__dirname,'..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.resolve(app,'../../runtime');
const {Client} = require(path.join(runtime,'client.cjs'));
const {prepare} = require(path.join(runtime,'prepare.cjs'));
const {records,price,localDate} = require(path.join(app,'src/model.cjs'));
const sha256 = data => createHash('sha256').update(data).digest('hex');
const seedFile = 'fixtures/evaluation.json';
const clockFile = 'fixtures/evaluation-clock.json';
const scale = ['sittings','confirmations','cancellations','receipts','refunds'];
const zone = 'America/Los_Angeles';

function countHistory(workspace, cutoff) {
  const byMonth = Object.fromEntries(Array.from({length:24},(_,n)=>[
    (2025+Math.floor(n/12))+'-'+String(n%12+1).padStart(2,'0'),
    Object.fromEntries(scale.map(group=>[group,0]))
  ]));
  const dates = new Set();
  const source = 'authored';
  function record(group, value) {
    const day = localDate(value);
    assert.ok(byMonth[day.slice(0,7)],'Outside evaluation window: '+day);
    assert.ok(Date.parse(value)<=Date.parse(cutoff),'Future record: '+value);
    byMonth[day.slice(0,7)][group]++;
    dates.add(day);
  }
  const plans = new Map(workspace.plans.filter(plan=>plan.status==='historical').map(plan=>[plan.id,plan]));
  const archive = workspace.reservations.filter(item=>plans.has(item.plan_id));
  const ids = new Set(archive.map(item=>item.id));
  const parties = new Set(), totals = new Set(), titles = new Set();
  for (const item of archive) {
    const {snapshot,guaranteed_headcount,deposit_paid_cents,fee_cents,refund_due_cents,refund_paid_cents} = item;
    assert.deepEqual(snapshot.cost,price(snapshot.terms,guaranteed_headcount));
    assert.equal(item.snapshot.party_size,guaranteed_headcount);
    assert.equal(deposit_paid_cents,snapshot.terms.deposit_cents);
    assert.ok(Date.parse(item.confirmed_at)<Date.parse(snapshot.starts_at));
    assert.ok(['attended','cancelled'].includes(item.status));
    assert.equal(!!item.cancelled_at,item.status==='cancelled');
    record('sittings',snapshot.starts_at);
    record('confirmations',item.confirmed_at);
    if (item.status==='cancelled') {
      assert.ok(Date.parse(item.confirmed_at)<=Date.parse(item.cancelled_at)&&Date.parse(item.cancelled_at)<Date.parse(snapshot.starts_at));
      assert.equal(fee_cents,Date.parse(item.cancelled_at)<Date.parse(snapshot.free_cancel_until)?0:snapshot.terms.late_fee_cents);
      assert.equal(refund_due_cents,Math.max(0,deposit_paid_cents-fee_cents));
      record('cancellations',item.cancelled_at);
    }
    const refunds = workspace.refunds.filter(refund=>refund.reservation_id===item.id);
    assert.equal(refunds.reduce((sum,refund)=>sum+refund.amount_cents,0),refund_paid_cents);
    for(const refund of refunds) assert.ok(item.cancelled_at&&Date.parse(refund.at)>=Date.parse(item.cancelled_at));
    const receipts = workspace.receipts.filter(receipt=>receipt.reservation_id===item.id);
    assert.equal(receipts.filter(receipt=>receipt.kind==='confirmed').length,1);
    assert.ok(receipts.some(receipt=>receipt.kind===item.status));
    assert.equal(receipts.filter(receipt=>receipt.kind==='refund_paid').length,refunds.length);
    parties.add(guaranteed_headcount);
    totals.add(snapshot.cost.total_cents);
    titles.add(plans.get(item.plan_id).name);
  }
  for (const receipt of workspace.receipts.filter(item=>ids.has(item.reservation_id))) {
    assert.equal(sha256(receipt.text),receipt.sha256);
    record('receipts',receipt.at);
  }
  for (const refund of workspace.refunds.filter(item=>ids.has(item.reservation_id))) record('refunds',refund.at);
  const gaps = Object.entries(byMonth).filter(([,groups])=>scale.some(group=>!groups[group])).map(([month])=>month);
  assert.deepEqual(gaps,[]);
  const sortedDates = [...dates].sort();
  assert.equal(sortedDates[0],'2025-01-01');
  assert.equal(sortedDates.at(-1),'2026-12-31');
  return {source,by_month:byMonth,gaps,distinct_dates:dates.size,first:sortedDates[0],last:sortedDates.at(-1),
    totals:Object.fromEntries(scale.map(group=>[group,Object.values(byMonth).reduce((acc,month)=>acc+month[group],0)])),
    variety:{party_sizes:[...parties].sort((a,b)=>a-b),meal_estimates:totals.size,occasion_names:titles.size}};
}

async function run() {
  const data = JSON.parse(fs.readFileSync(path.join(app,seedFile),'utf8'));
  const {initial_time} = JSON.parse(fs.readFileSync(path.join(app,clockFile),'utf8'));
  const prepared = prepare(app);
  const state = path.join(prepared.root,'state');
  const runId = 'tablewise-evaluation-history';
  const infra = new Client('tablewise','infra',runId,state,'history-loader',{registry:prepared.registry});
  const agent = new Client('tablewise','agent',runId,state,'history-reader',{registry:prepared.registry});
  try {
    await infra.initialize();
    const initial = await infra.call('env.snapshot');
    const {binding,policies,resources} = initial.snapshot;
    const bundle = resources.bundle;
    bundle.dataset.dataset_id = 'tablewise-evaluation-history';
    for (const asset of bundle.catalog.assets) asset.provenance.dataset_id = bundle.dataset.dataset_id;
    bundle.dataset.expected_counts.records = records(data).length;
    bundle.dataset.description = 'Authored synthetic reservations, receipts, and refund proofs for the 2025–2026 evaluation window.';
    const loaded = await infra.call('env.load_seed',{request_id:'load-evaluation',expected_version:initial.version,
      data,binding,policies,bundle,virtual_now:initial_time});
    assert.equal(loaded.status,'ready',loaded.message);
    await agent.initialize();
    const readback = await agent.call('tablewise.workspace.get');
    assert.equal(readback.status,'ok',readback.message);
    assert.equal(readback.now,initial_time);
    for (const key of ['reservations','receipts','refunds']) {
      const actual = readback.workspace[key].map(({balance_due_cents,...row})=>row);
      assert.ok(isDeepStrictEqual(actual,data[key]),'Loaded '+key+' differ from Agent MCP readback');
    }
    const results = countHistory(readback.workspace,initial_time);
    const readSamples = [];
    for (const month of Object.keys(results.by_month)) {
      const booking = data.reservations.find(item=>item.snapshot.starts_at.startsWith(month)&&item.refund_paid_cents>0);
      const receipt = data.receipts.find(item=>item.reservation_id===booking.id&&item.kind==='refund_paid');
      const result = await agent.call('tablewise.reservations.get',{id:booking.id});
      const original = await agent.call('tablewise.receipts.get',{id:receipt.id});
      assert.equal(result.status,'ok',result.message);
      assert.equal(original.status,'ok',original.message);
      assert.equal(result.reservation.refund_paid_cents,booking.refund_paid_cents);
      assert.equal(sha256(Buffer.from(original.file.base64,'base64')),receipt.sha256);
      readSamples.push({month,reservation_id:booking.id,receipt_id:receipt.id,receipt_sha256:receipt.sha256,
        refunded_cents:result.reservation.refund_paid_cents});
    }
    return {passed:true,time_zone:zone,window:{start:'2025-01-01',end:'2026-12-31'},clock:initial_time,
      provenance:'Authored synthetic records generated by scripts/build-package.py and scripts/history.py.',
      files:[seedFile,clockFile,'scripts/history.py'].map(file=>({path:file,sha256:sha256(fs.readFileSync(path.join(app,file)))})),
      date_fields:{sittings:'reservation.snapshot.starts_at',confirmations:'reservation.confirmed_at',
        cancellations:'reservation.cancelled_at',receipts:'receipt.at',refunds:'refund.at'},
      exclusion:'The runnable November inventory and active plan are not evaluation activity.',
      load_readback:{source_record_count:records(data).length,version:loaded.version,
        public_tools:['env.load_seed','tablewise.workspace.get','tablewise.reservations.get','tablewise.receipts.get'],samples:readSamples},
      ...results};
  } finally {
    await agent.close();
    await infra.close();
    prepared.cleanup();
  }
}

if (require.main===module) run().then(value=>console.log(JSON.stringify(value,null,2))).catch(error=>{
  console.error(error);
  process.exitCode=1;
});
module.exports={run,countHistory};
