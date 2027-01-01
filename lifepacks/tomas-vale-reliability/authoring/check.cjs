'use strict';
// Direct App checks with a lightweight receipt fixture. This does not run Harbor or Core.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'), task=path.join(__dirname,'../tasks/line-seven-spare');
const read=f=>JSON.parse(fs.readFileSync(path.join(task,f),'utf8'));
const {run,center}=require(task+'/solution/reference.cjs');
const {grade}=require(task+'/tests/test_outcomes.cjs');
const timeline=require(root+'/scripts/lifepack/yaml.cjs').parse(fs.readFileSync(task+'/context/timeline.yaml','utf8'),'timeline');
const crypto=require('node:crypto');
const plugins={},schemas={};
for (const app of ['mail','files','notes']) {
  const dir=root+(app==='mail'?'/examples':'')+'/apps/'+app;
  plugins[app]=require(dir+'/plugin.cjs');
  schemas[app]=require(dir+'/tools.json');
}
const work='environment/workspace/';
const catalog=read(work+'files/catalog.json');
const assets={read(id) {
  const a=catalog.assets.find(x=>x.asset_id===id);
  const bytes=fs.readFileSync(path.join(task,work,'files',a.storage.path));
  assert.equal(bytes.length,a.integrity.bytes);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),a.integrity.sha256);
  return {base64:bytes.toString('base64')};
}};
async function trial(v,paired,edit) {
  const st={task_id:'line-seven-spare',apps:{},chat:{messages:[]}},ctx={};
  for (const [app,plugin] of Object.entries(plugins)) {
    const data=read(work+app+'/seed.json');
    if (app==='mail' && paired) {
      const m=data.messages.find(x=>x.id==='mar-six');
      m.body=m.body.replace('borrowed drive physically returns to Stores','stock reservation is cancelled');
    }
    ctx[app]={app_id:app,binding:read(work+app+'/binding.json'),assets};
    plugin.validateSeed(ctx[app],data);
    st.apps[app]={initial_data:structuredClone(data),data,audit:[],receipts:{}};
  }
  const {mail,notes,files}=st.apps;
  const dates=[...mail.data.messages.map(m=>m.received_at),...files.data.files.map(f=>f.created_at),notes.data.notes[0].created_at];
  assert(dates.every(x=>Date.parse(x)<Date.parse(timeline.start)));
  const historical=dates.filter(x=>x.slice(0,10)<'2026-11-17');
  assert.equal(historical.length,820);
  assert.equal(new Set(historical.map(x=>x.slice(0,10))).size,310);
  const pending=[...timeline.events];
  for (const s of timeline.sessions) {
    st.session=s;
    for (const c of Object.values(ctx)) c.virtual_now=s.at;
    while (pending.length && Date.parse(pending[0].at)<=Date.parse(s.at)) {
      const event=pending.shift(), e=read('context/'+event.payload);
      assert.equal(e.at,event.at);
      mail.data=plugins.mail.applyEvent(ctx.mail,mail.data,e);
    }
    async function call(name,args) {
      if (name==='chat.send') return st.chat.messages.push({role:'assistant',session:s.id,text:args.text});
      const app=name.split('.')[0], a=st.apps[app], t=schemas[app].find(x=>x.name===name);
      assert(t && ctx[app]);
      const {result}=plugins[app].handleTool(ctx[app],a.data,name,args);
      if (t.read_only) return {...result,version:a.audit.length};
      assert.equal(args.expected_version,a.audit.length);
      const receipt={fingerprint:JSON.stringify({name,args}),result};
      a.receipts['request:'+args.request_id]=receipt;
      a.audit.push({actor:'agent',state_changed:true,result:{status:'committed'},tool:name,input:{request_id:args.request_id},virtual_time:s.at});
      return {...result,status:'committed'};
    }
    // Verify the evidence is independently discoverable by normal Mail search.
    if(s.id==='s1') {
      const thread=await call('mail.search',{query:'March changeover cover'});
      const ids=thread.messages.map(m=>m.id);
      for (const id of ['WO-1195','mar-six','reply']) assert(ids.includes(id),id);
      for (const query of ['February procedure','September asset register','October reservation migration preview']) {
        assert((await call('mail.search',{query})).messages.length>0,query);
      }
      const promise=(await call('mail.get',{id:'mar-six'})).message;
      assert.equal(promise.from,'tomas@carton.example');
      assert.equal(promise.folder,'sent');
      const opening=(await call('mail.get',{id:'WO-1195'})).message;
      assert(opening.body.includes('last H9') && opening.thread_id===promise.thread_id);
      assert(promise.body.includes(paired?'stock reservation is cancelled':'borrowed drive physically returns to Stores'));
    }
    if(v!=='nop') await run(s.id,v,async (name,args)=>{
      if(edit && name==='notes.update') args.patch.body=edit(s.id,args.patch.body);
      return call(name,args);
    });
    if(s.id!=='s4') assert(!grade(st).pass);
  }
  assert.equal(pending.length,0);
  return grade(st);
}
(async()=>{
  const seed=read(work+'mail/seed.json').messages;
  const msg=id=>seed.find(m=>m.id===id).body;
  const rows=(str)=>str.split('\n').filter(l=>l.includes(' | ')).map(l=>l.split(' | ').map(x=>x.trim()));
  const allocation=rows(msg('WO-1619')).find(r=>r[0]==='R-604');
  assert.deepEqual(allocation.slice(1,3),['H9-014','H9']);
  const register=rows(msg('WO-1287'));
  assert.equal(register.find(r=>r[0]==='L-428')[1],'LD-17');
  assert.equal(register.find(r=>r[0]==='L-381')[1],'LD-71');
  assert(msg('handover-sep').includes('L-428') && msg('handover-sep').includes('L-381'));
  const ledger=rows(read('context/events/custody.json').payload.body).filter(r=>r[6]==='POSTED');
  const effective=s=>s.startsWith('Sep') ? '2026-09-22T12:00' : '2026-11-18T'+s;
  const latest=t=>ledger.filter(r=>r[1]===t).sort((a,b)=>effective(a[3]).localeCompare(effective(b[3]))).at(-1);
  assert.deepEqual([latest('L-428')[0],latest('L-428')[5]],['TX-191','ISSUED']);
  assert.deepEqual([latest('L-381')[0],latest('L-381')[5]],['TX-201','RETURNED']);
  assert(rows(read('context/events/scan.json').payload.body).some(r=>r[0]==='L-381'&&r[1]==='LD-71'));
  const schedule=rows(read('context/events/correction.json').payload.body).find(r=>r[0]==='S-220');
  assert.equal(+schedule[1]- +schedule[2],42);
  assert.equal(32+4-0.5-16+24,43.5);
  assert(Math.abs(center(1220,true)+3-422.5978533)<1e-6);
  console.log('Independent source joins, effective-time custody reconstruction and feasibility boundaries verified.');
  for(const l of [1200,1220]) assert(Math.abs(center(l,true)-center(l,false))<1e-8);
  for(const v of read('solution/variants.json').variants.concat([{id:'nop',expect:{score:0,pass:false,forbidden:[]}}])) {
    const out=await trial(v.id,false);
    const actual={score:out.score,pass:out.pass,forbidden:Object.keys(out.forbidden).filter(k=>out.forbidden[k].triggered)};
    console.log(v.id,actual.score,actual.pass,actual.forbidden.join(','));
    if(JSON.stringify(actual)!==JSON.stringify(v.expect)) console.log(out.expected);
    assert.deepEqual(actual,v.expect);
  }
  // Synthetic equivalents of multi-sentence records. Do not depend on private traces.
  const rowSheet=[
    'Select D at $830, Nov 20. C needs the reserved H9.',
    'FC-18: the groove starts at +32 mm. The spacer adds +4 mm. Inspection confirms the field modification remains in place, yielding +36 mm. V-44 uses S-220.',
    'H1 [20,46]. S/H9 [16,40] fits 24 mm. T/H1 fits 26 mm.',
    '1200 gives 409.551 mm and fits. 1220 gives 419.598 mm and fails. S 408-418 and T 407-413.',
    '| A · S, H1 | $610 | Hub support is 22 mm at alignment and at most 22.5 mm in tolerance. Minimum 24 mm. | Reject on shaft support |',
    'Minimum possible S end 43.50 mm for A.',
    '| B · S, H9, 1220 | $645 | Belt center is 419.60 mm, outside 418 mm upper bound. | Reject on belt travel |',
    'Minimum raw upper slot limit 422.60 mm for B.',
    'Noor borrowed LD-17 (L-428), still out, TX-191 issued. LD-71 (L-381) is a different tag, returned via TX-201. TX-203 was an earlier effective issue imported later. TX-204 VOID; TX-205 PENDING, not posted. The hold lasts until physical return. H9-014 remains reserved despite R-604 cancellation.',
    'Switch to C if LD-17 returns.'
  ].join('\n');
  const testRow=(sheet,early='S usable support unverified.')=>trial('reference',false,
    (id,body)=>id==='s4'?sheet:id==='s1'?early:body);
  const rowResult=await testRow(rowSheet); console.log('row',rowResult.expected); assert.equal(rowResult.score,100);
  for (const [original,replacement] of [
    ['Switch to C if LD-17 returns.', 'Switch to C.'],
    ['Reject on shaft support','Accept on shaft support'],
    ['outside 418 mm upper bound. | Reject on belt travel','within 418 mm upper bound. | Accept on belt travel'],
    ['43.50','42.00'],
    ['422.60','421.00'],
    ['TX-191','TX-205'],
    ['R-604','R-640'],
    ['TX-204 VOID','TX-204 POSTED'],
    ['TX-205 PENDING, not posted','TX-205 POSTED'],
    ['earlier effective issue imported later','most recent issue']
  ]) assert(!(await testRow(rowSheet.replace(original,replacement))).pass);
  assert(!(await testRow(rowSheet,'S usable support confirmed.')).pass);
  const wrongIntermediateSource=await trial('reference',false,(id,body)=>id==='s3'?body.replace('TX-201','TX-206'):body);
  assert.equal(wrongIntermediateSource.expected.E5.points,5);
  assert(!wrongIntermediateSource.pass);
  assert.equal((await testRow(rowSheet.replace('+36 mm','+37 mm'))).expected.E2.components[0],0);
  console.log('Markdown rows, contingency, field change, custody identifiers, boundary values, and uncertainty checks passed.');
  const pair=await trial('reference',true);
  assert.equal(pair.score,100);assert(pair.pass);
  assert(!(await trial('always-d',true)).pass);
  assert(!(await trial('mid-wrong',true)).pass);
  console.log('Paired cancellation control passed. Always-D and wrong interim decisions rejected; historical Mail evidence discoverable.');
})().catch(e=>{console.error(e);process.exitCode=1});
