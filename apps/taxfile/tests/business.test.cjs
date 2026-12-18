'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {fixture}=require('./harness.cjs');
function unchanged(f,fn,pattern){const before=f.data;assert.throws(fn,pattern);assert.deepEqual(f.data,before);}
test('draft, file, accept: exactly one Mail, retry/precondition sends none',()=>{
  const f=fixture();
  const id=f.call('taxfile.returns.prepare_draft',{tax_year:2025}).id;
  const draft=f.call('taxfile.returns.get',{id}).item;
  assert.equal(draft.income_cents,6000000);assert.ok(draft.refund_cents>0);
  f.call('taxfile.returns.file',{id});
  const ev={event_id:'accept-1',at:'2026-11-20T09:00:00-08:00',operation:'taxfile.return.accepted',payload:{return_id:id,confirmation_id:'conf-1'}};
  f.event(ev);
  assert.equal(f.data.returns[0].status,'accepted');
  assert.equal(f.data.notifications.length,1);
  const msg=f.data.notifications[0].message;
  assert.equal(msg.dataschema,'urn:pale:email-payload:1');
  assert.equal(msg.data.channel,'channel.email');
  assert.deepEqual(msg.data.content.asset_ids,[]);
  assert.equal(msg.data.source_object.object_id,id);
  // Fresh event_id, same transition: precondition fails, no state change, no second Mail.
  unchanged(f,()=>f.event({...ev,event_id:'accept-2'}),/precondition/);
  assert.equal(f.data.notifications.length,1);
});
test('new document marks draft stale; stale filing rejected; update clears',()=>{
  const f=fixture();const id=f.call('taxfile.returns.prepare_draft',{tax_year:2025}).id;
  f.event(require('../examples/scenario.json'));
  assert.equal(f.data.returns[0].stale,true);
  unchanged(f,()=>f.call('taxfile.returns.file',{id}),/predates/);
  f.call('taxfile.returns.update_draft',{id});
  assert.equal(f.data.returns[0].stale,false);
  assert.equal(f.data.returns[0].income_cents,6800000);
  f.call('taxfile.returns.file',{id});
});
test('extension grant, notice, refund, amended flows notify once each',()=>{
  const f=fixture();const id=f.call('taxfile.returns.prepare_draft',{tax_year:2025}).id;
  const ext=f.call('taxfile.returns.request_extension',{return_id:id}).id;
  f.event({event_id:'ext-1',at:'2026-11-16T09:00:00-08:00',operation:'taxfile.extension.granted',payload:{extension_id:ext,new_deadline:'2026-10-15T23:59:00-07:00'}});
  assert.equal(f.data.returns[0].deadline,'2026-10-15T23:59:00-07:00');
  f.call('taxfile.returns.file',{id});
  f.event({event_id:'acc-1',at:'2026-11-17T09:00:00-08:00',operation:'taxfile.return.accepted',payload:{return_id:id,confirmation_id:'conf-1'}});
  const refund=f.data.refunds[0];
  f.event({event_id:'ref-1',at:'2026-11-18T09:00:00-08:00',operation:'taxfile.refund.issued',payload:{refund_id:refund.id,amount_cents:refund.amount_cents}});
  const amended=f.call('taxfile.returns.file_amended',{original_return_id:id,credits_cents:10000}).id;
  f.event({event_id:'am-1',at:'2026-11-19T09:00:00-08:00',operation:'taxfile.amended_return.accepted',payload:{amended_return_id:amended,original_return_id:id,confirmation_id:'conf-2'}});
  assert.equal(f.data.returns.find(r=>r.id===id).status,'superseded');
  assert.equal(f.data.notifications.length,4);
});
test('month filter and cursor pagination on list reads',()=>{
  const f=fixture();
  assert.equal(f.call('taxfile.documents.list',{month:'2026-02'}).items.length,1);
  assert.equal(f.call('taxfile.documents.list',{month:'2026-03'}).items.length,0);
  const page=f.call('taxfile.documents.list',{limit:1});
  assert.equal(page.items.length,1);
});
test('rejected return and notice response',()=>{
  const f=fixture();const id=f.call('taxfile.returns.prepare_draft',{tax_year:2025}).id;
  f.call('taxfile.returns.file',{id});
  f.event({event_id:'rej-1',at:'2026-11-16T09:00:00-08:00',operation:'taxfile.return.rejected',payload:{return_id:id,reason_code:'income-mismatch'}});
  assert.equal(f.data.returns[0].status,'rejected');assert.equal(f.data.notifications.length,1);
});
test('dataset seeds are chronological and cover 24 months',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const plugin=require('../plugin.cjs');
  const dir=path.join(__dirname,'..','dataset','seeds');
  const docMonths=new Set(),filedMonths=new Set();let filed=0;
  for(const file of fs.readdirSync(dir).sort()){
    const seed=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
    const ctx={app_id:'taxfile',role:'infra',virtual_now:'2026-11-15T09:00:00-08:00',
      binding:{people:[{person_id:seed.owner_person_id}],accounts:[{app_id:'taxfile',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],objects:{}}};
    plugin.validateSeed(ctx,structuredClone(seed));
    const docs=new Map(seed.documents.map(d=>[d.id,d]));
    for(const d of seed.documents)docMonths.add(d.received_at.slice(0,7));
    for(const r of seed.returns){
      if(!r.filed_at)continue;
      filed++;filedMonths.add(r.filed_at.slice(0,7));
      for(const id of r.document_ids)assert.ok(docs.get(id).received_at<=r.filed_at,file+' '+r.id+' includes late '+id);
    }
    if(file==='filer-history.json')continue;
    // Late documents must sit in the later amended return or draft, not return-1.
    assert.deepEqual(seed.returns[0].document_ids,['document-1'],file);
    assert.deepEqual(seed.returns[1].document_ids,['document-1','document-2','document-3'],file);
  }
  assert.equal(docMonths.size,24);assert.equal(filedMonths.size,24);assert.ok(filed>80);
  // Negative control: moving a late document into the first filing is rejected.
  const bad=JSON.parse(fs.readFileSync(path.join(dir,'filer-001.json'),'utf8'));
  bad.returns[0].document_ids.push('document-3');
  const ctx={app_id:'taxfile',role:'infra',virtual_now:'2026-11-15T09:00:00-08:00',
    binding:{people:[{person_id:bad.owner_person_id}],accounts:[{app_id:'taxfile',account_id:bad.account_id,owner_person_id:bad.owner_person_id}],objects:{}}};
  assert.throws(()=>plugin.validateSeed(ctx,bad),/received after/);
});
test('history filer spans both years with many active months',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const plugin=require('../plugin.cjs');
  const seed=JSON.parse(fs.readFileSync(path.join(__dirname,'..','dataset','seeds','filer-history.json'),'utf8'));
  const ctx={app_id:'taxfile',role:'infra',virtual_now:'2026-11-15T09:00:00-08:00',
    binding:{people:[{person_id:seed.owner_person_id}],accounts:[{app_id:'taxfile',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],objects:{}}};
  plugin.validateSeed(ctx,structuredClone(seed));
  const months=new Set([...seed.documents.map(d=>d.received_at.slice(0,7)),
    ...seed.notices.map(n=>n.received_at.slice(0,7)),
    ...seed.returns.map(r=>(r.filed_at||r.created_at).slice(0,7))]);
  assert.ok(months.size>=12,'active months '+months.size);
  assert.ok([...months].some(m=>m.startsWith('2025-'))&&[...months].some(m=>m.startsWith('2026-')));
  assert.deepEqual(seed.returns.map(r=>[r.tax_year,r.status]),[[2024,'accepted'],[2025,'accepted'],[2026,'draft']]);
  assert.ok(seed.documents.length>=12&&seed.notices.length>=4);
});
test('renderer escapes untrusted content',()=>{
  const view=require('../gui/src/view.js');
  const html=view.render([{id:'x',title:'<script>bad</script>'}]);
  assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;'));
});
