'use strict';
// Exercise the real Infra and Agent services against a separate account state per run.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {Client} = require('../../../runtime/client.cjs');
const {cities} = require('../src/cities.cjs');
const {importHistory,historyPackage,checkBaseline} = require('../src/history-package.cjs');
const registry = path.resolve(__dirname,'../registry.json');
const out = path.resolve(__dirname,'../../../.artifacts/lyft/history');
async function test() {
  const report = {passed:false,cities:[]};
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(),'lyft-import-'));
  fs.mkdirSync(out,{recursive:true});
  try {
    for(const city of cities()) {
      const run='import-'+city.id;
      const infra=new Client('lyft','infra',run,stateDir,'history-infra',{registry,initialProfile:'sandbox'});
      const agent=new Client('lyft','agent',run,stateDir,'history-rider',{registry});
      const snapshot=()=>infra.call('env.snapshot');
      try {
        await infra.initialize();
        const loaded=await importHistory(infra,{city:city.id});
        await agent.initialize();
        const baseline=await snapshot();
        checkBaseline(baseline.snapshot,city.id);
        assert.equal(loaded.trips,336);
        const list=await agent.call('lyft.rides.list',{order:'newest',limit:1});
        assert.equal(list.total,336);
        const data=baseline.snapshot.data;
        const trip=data.trips.find(t=>t.status==='completed');
        const receipt=(await agent.call('lyft.receipts.get',{id:trip.receipt_id})).receipt;
        assert.deepEqual(receipt,data.receipts.find(r=>r.id===trip.receipt_id));
        const denied=await agent.call('env.reset',{expected_version:baseline.version});
        assert.equal(denied.status,'permission_denied');
        const posted=await agent.call('lyft.rides.rate',{id:trip.id,stars:4,expected_version:baseline.version,request_id:'manual-rating'});
        assert.equal(posted.status,'committed');
        await assert.rejects(importHistory(infra,{city:city.id}),/rider data/);
        const reset=await infra.call('env.reset',{expected_version:posted.version});
        assert.equal(reset.status,'ready');
        assert.deepEqual((await snapshot()).snapshot.data,data);
        const asOf=data.trips[100].updated_at;
        await importHistory(infra,{city:city.id,asOf,replace:true});
        const selected=(await snapshot()).snapshot;
        checkBaseline(selected,city.id,asOf);
        assert.deepEqual(selected.data,historyPackage(asOf,city.id).data);
        assert.equal((await agent.call('lyft.rides.list')).total,100);
        const reserved=await agent.call('lyft.rides.get',{id:data.trips[100].id});
        assert.equal(reserved.status,'not_found');
        const version=(await snapshot()).version;
        const again=await importHistory(infra,{city:city.id,asOf,replace:true});
        assert.ok(again.result.version.epoch>version.epoch);
        report.cities.push({city:city.id,run,account:data.account_id,full:list.total,receipt:receipt.id,
          amount_cents:receipt.amount_cents,cutoff:asOf,selected:selected.data.trips.length,excluded_trip_status:reserved.status,
          agent_reset:denied.status,reset_matches_baseline:true});
        console.log('PASS',city.id);
      } finally {await agent.close();await infra.close();}
    }
    report.passed=true;
  } finally {
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    fs.rmSync(stateDir,{recursive:true,force:true});
  }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
