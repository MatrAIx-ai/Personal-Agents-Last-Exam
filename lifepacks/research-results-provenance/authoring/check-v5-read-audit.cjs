'use strict';

// Exercise both supported body transports with the real Core service, without a
// model or a key. The counterfactual copy holds every metadata field fixed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const repo = path.resolve(__dirname,'../../..');
const task = path.resolve(__dirname,'../tasks/research-results-provenance');
const {Client} = require(path.join(repo,'runtime/client.cjs'));
const {applyFileEvent} = require(path.join(task,'environment/task-support.cjs'));
const {cardLedger} = require(path.join(task,'tests/snapshot.cjs'));
const {analyze} = require(path.join(task,'tests/reconstruct.cjs'));
const {getKey} = require('./materials.cjs');
const key = getKey();
const text = f => fs.readFileSync(path.join(task,f),'utf8');
const json = f => JSON.parse(text(f));
const events = json('tests/event-fingerprints.json');
const slots = ['2026-06-04T09:00:00-04:00','2026-06-08T09:00:00-04:00'];
const flip = {jade:'0',ink:'2',cedar:'J',larch:'I','proof-j':'N','proof-i':'Y'};
const seed = 'environment/workspace/files/';
process.env.PALE_ROOT = repo;

async function probe(other) {
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'qa-read-'));
  const clients = ['infra','agent'].map(role=>new Client('files',role,'test',tmp,role,{
    registry:path.join(repo,'apps.registry.json'),
    service:role==='agent'?path.join(task,'environment/files-service.cjs'):path.join(repo,'runtime/mcp-server.cjs'),
  }));
  try {
    const [infra,agent] = clients;
    for (const c of clients) await c.initialize();
    const snap = async()=> infra.call('env.snapshot');
    const catalog = json(seed+'catalog.json'), blobs = {};
    for (const a of catalog.assets) {
      const b = blobs[a.asset_id]=Buffer.from(text(seed+a.storage.path)).toString('base64');
      a.storage={adapter:'storage.inline',packaging:'bundled',path:path.basename(a.storage.path),inline_base64:b};
    }
    const start = await infra.call('env.load_seed',{
      data:json(seed+'seed.json'),binding:json(seed+'binding.json'),policies:json(seed+'policies.json'),
      bundle:{catalog,blobs,dataset:json(seed+'dataset.json')},expected_version:(await snap()).version,
      request_id:'load',virtual_now:'2026-06-01T09:00:00-04:00',
    });
    assert.equal(start.status,'ready',JSON.stringify(start));
    const read = (id,number)=>agent.call('files.read',{id,number});
    assert.equal((await read('jade')).status,'not_found');
    const actual = {};
    for (const [i,now] of slots.entries()) {
      for (const {id,at} of events.filter(e=>e.at.slice(0,10)===now.slice(0,10))) {
        const ev = json('context/events/release-'+id+'.json');
        assert.equal(ev.at,at);
        const raw = text('context/events/assets/'+ev.payload.name);
        const body = other && flip[id] ? raw.replace(/= .(?=\n?$)/,'= '+flip[id]) : raw;
        if (other && flip[id]) assert.notEqual(body,raw);
        assert.equal(Buffer.byteLength(body),Buffer.byteLength(raw));
        actual[id] = body;
        assert.equal((await applyFileEvent(infra,ev,body)).status,'committed');
      }
      const r = await infra.call('env.advance_time',{expected_version:(await snap()).version,
        virtual_now:now,request_id:'advance-'+i});
      assert.equal(r.status,'committed');
    }
    const list = await agent.call('files.list',{});
    const search = await agent.call('files.list',{query:'reversed B prints = 2'});
    const meta = await agent.call('files.get',{id:'jade'});
    const resources = (await agent.request('resources/list')).result.resources;
    assert.equal(search.items.length,0);
    assert.equal(meta.item.id,'jade');
    for (const [id,version] of [['jade',1],['jade',1],['ink',1]]) {
      const r = await read(id,version);
      assert.equal(Buffer.from(r.file.base64,'base64').toString(),actual[id]);
    }
    assert.equal((await read('cedar',2)).status,'not_found');
    for (const id of ['proof-j','jade']) {
      const uri = resources.find(x=>x.uri.endsWith('/'+id+'-v1')).uri;
      const response = await agent.request('resources/read',{uri});
      const {blob} = response.result.contents[0];
      assert.equal(Buffer.from(blob,'base64').toString(),actual[id]);
    }
    const audit = (await snap()).snapshot.audit;
    const ledger = cardLedger(audit,events,slots[1]);
    assert.deepEqual(ledger.map(x=>[x.id,x.via]),[
      ['jade','files.read'],['ink','files.read'],['proof-j','resources/read'],
    ]);
    const cost = analyze(key,ledger.map(r=>r.id)).cost;
    assert.equal(cost,4);
    assert.throws(()=>cardLedger(audit.filter(r=>r.trace?.event_id!=='release-proof-j'),events,slots[1]),/release/);
    return {list,search,meta,resources,ledger,cost};
  } finally {
    for (const c of clients) await c.close();
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
(async()=>{
  const x = await probe(false), y = await probe(true);
  assert.deepEqual(x,y);
  console.log(JSON.stringify({sameMetadata:true,earlyAndInvalidReadsExcluded:true,ledger:x.ledger,slots:x.cost}));
})().catch(e=>{console.error(e);process.exitCode=1;});
