'use strict';
const {instance}=require('./runtime.cjs');
const test=require('node:test'),assert=require('node:assert/strict');
const {accounts,replay}=require('../scripts/history.cjs');
const report=require('../evidence/data/months.json');
const {createHash}=require('node:crypto');
const digest=obj=>createHash('sha256').update(JSON.stringify(obj)+'\n').digest('hex');

test('all partitions and ordered action traces replay exactly, exclusive cutoff gives a prefix',()=>{
  for (const [i,p] of accounts.entries()) {
    const {data,summary,log}=replay(p);
    assert.deepEqual(summary,report.accounts[i]);
    assert.deepEqual(data,require('../fixtures/history/'+data.account_id+'.json'));
    assert.equal(digest(log),summary.trace_sha256);
    const cutoff=Date.parse('2026-05-16T09:10:00-04:00');
    const partial=replay(p,cutoff);
    assert.deepEqual(partial.log,log.filter(e=>Date.parse(e.at)<cutoff));
    assert.ok(partial.data.accounts[0].activity.every(s=>Date.parse(s.end)<cutoff));
  }
});
test('load each evaluation account with provenance, query activity and notices, write and reset',()=>instance(
  async({agent,snapshot,load,admin})=>{
    const baseline=(await snapshot()).snapshot.resources.bundle;
    for (const s of report.accounts) {
      const data=require('../fixtures/history/'+s.account_id+'.json');
      const binding=require('../fixtures/history/'+s.account_id+'.binding.json');
      const bundle=structuredClone(baseline);
      bundle.dataset.record_source_ids=['history'];
      bundle.dataset.description='Synthetic evaluation account '+s.account_id;
      const loaded=await load(data,report.exclusive_cutoff,{binding,bundle,request_id:'load-'+s.account_id});
      assert.equal(loaded.status,'ready',JSON.stringify(loaded.message));
      assert.equal(loaded.quality.counts.ready_assets,52);
      const rows=(await agent.call('tumblebar.activity.list')).activity;
      assert.deepEqual(rows,data.accounts[0].activity);
      assert.equal(rows.length,s.sessions);
      assert.equal((await agent.call('tumblebar.notices.list')).notices.length,24);
      const read=await agent.call('tumblebar.state.get');
      assert.deepEqual(read.board,data.accounts[0].board);
      const item=read.board.cells[0];
      const write=await agent.call('tumblebar.item.activate',{cell:{row:item.row,col:item.col},taps:1,
        expected_version:read.version,request_id:'inspect'});
      assert.equal(write.status,'committed');
      await admin('reset');
      assert.equal(digest((await snapshot()).snapshot.data),s.seed_sha256);
      console.log(s.account_id,rows.length,rows[0],rows.at(-1));
    }
  }));
