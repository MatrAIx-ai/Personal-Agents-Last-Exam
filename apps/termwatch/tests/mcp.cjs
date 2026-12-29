'use strict';
// Use distinct stdio processes and the real lock/clock/receipt store.
const assert = require('node:assert/strict');
const {launch,seed,read,bytes,sha} = require('../scripts/host.cjs');
const token = s => ({epoch:s.epoch,revision:s.revision});
const digest = value => sha(JSON.stringify(value));
const change = (op, version, request_id, extra) =>
  ({name:'termwatch.'+op,args:{...extra,expected_version:version,request_id}});

async function run(full) {
  const app = await launch(full?'termwatch-evaluation':'termwatch-smoke');
  const {agent,infra,connect,snapshot} = app;
  const observations = [];
  const pkg = seed({full});
  const checkpoints = [];
  const check = (name,condition=true) => {
    assert.ok(condition,name);
    checkpoints.push(name);
  };
  const state = async () => {
    const s=await snapshot();
    return {version:token(s),now:s.virtual_now,data:digest(s.data)};
  };
  async function expect(client,name,args,want) {
    const r = await client.call(name,args);
    assert.equal(r.status,want,name+' expected '+want+' got '+r.status+' '+(r.message||''));
    return r;
  }
  async function transition(client,{name,args},want,{repeat=false}={}) {
    const before=await state();
    const r=await expect(client,name,args,want);
    const after=await state();
    const request = name==='env.load_seed' ?
      {request_id:args.request_id,expected_version:args.expected_version,bytes:bytes(args),hash:digest(args.data)} : args;
    const event=args.event;
    if (want==='committed' && !repeat) {
      assert.deepEqual(r.version,after.version);
      assert.deepEqual(after.version,{epoch:before.version.epoch,revision:before.version.revision+1});
      if (name==='env.advance_time') assert.equal(after.data,before.data);
      else assert.notEqual(after.data,before.data);
    } else if (want==='ready' && !repeat) {
      assert.deepEqual(r.version,after.version);
      assert.deepEqual(after.version,{epoch:before.version.epoch+1,revision:0});
    } else assert.deepEqual(after,before);
    if (repeat) assert.equal(r.duplicate,true);
    const result = {status:r.status,version:r.version,duplicate:r.duplicate,id:r.id,
      request_id:r.request_id,event_id:r.event_id,change:r.change,patrol:r.patrol,action:r.action};
    observations.push({client:client.clientName,name,request,result,before,after});
    if (event && want==='committed') {
      const stored = (await infra.call('env.event_status',{event_id:event.event_id})).receipt;
      assert.deepEqual({...stored,...(repeat?{duplicate:true}:{})},r);
    }
    return r;
  }
  try {
    const other = await connect('agent','termwatch-second');
    const toolNames = async c => (await c.request('tools/list')).result.tools.map(t=>t.name).sort();
    const business = read('tools.json').map(t=>t.name).sort();
    assert.deepEqual(await toolNames(agent),business);
    const admins = await toolNames(infra);
    assert.equal(admins.length,7);
    for (const name of admins) await expect(agent,name,{},'permission_denied');
    await expect(infra,'termwatch.changes',{},'permission_denied');
    for (const extra of [{role:'infra'},{account_id:'elsewhere'},{run_id:'another'},{actor:'peer2'}]) {
      await expect(agent,'termwatch.items',extra,'invalid_arguments');
    }
    check('Discovery, roles and binding are fixed by the launcher');
    const {virtual_now:now,data} = pkg;
    const version = (await infra.call('env.snapshot')).version;
    const load = {name:'env.load_seed',args:{...pkg,request_id:'history',expected_version:version}};
    assert.ok(bytes(load.args)<1048576);
    // env.validate_bundle uses the *current* clock. Verify the requested
    // clock with env.load_seed, then run the no-write check at that clock.
    const loaded = await transition(infra,load,'ready');
    await transition(infra,load,'ready',{repeat:true});
    const baseline = await snapshot();
    assert.deepEqual(baseline.data,data);
    assert.equal(baseline.virtual_now,now);
    const {virtual_now:_,...withoutClock} = pkg;
    const validation=await expect(infra,'env.validate_bundle',withoutClock,'ok');
    check('The full record bundle validates for the loaded clock', validation.quality.automated_pass);
    const bad = structuredClone(pkg);
    bad.data.revisions[0].at='2027-02-10T00:00:00Z';
    await transition(infra,{name:load.name,args:{...bad,request_id:'future',expected_version:loaded.version}},'invalid_seed');
    const missing = structuredClone(pkg);
    missing.data.watches[0].account_id = 'foreign';
    await transition(infra,{name:load.name,args:{...missing,request_id:'foreign',expected_version:loaded.version}},'invalid_seed');
    check('Invalid future and foreign records cannot replace the seed');
    const target = full ? '2567952526' : 'demo1';
    const readDiff = async (id=target) => expect(agent,'termwatch.diff',{id},'ok');
    const start = await readDiff();
    assert.equal(start.change.patrol,null);
    const preview = async (id=target) => expect(agent,'termwatch.preview_undo',{id},'ok');
    const undoArgs = (p,key) => change('undo',p.version,key,{id:p.change.id,inverse:p.inverse,confirm:true,reason:'Restore the previous term for this exercise'});
    const initial = await preview();
    assert.deepEqual((await snapshot()).data,data);
    const noConfirm = undoArgs(initial,'no-confirm');
    delete noConfirm.args.confirm;
    await transition(agent,noConfirm,'invalid_arguments');
    const altered = undoArgs(initial,'altered');
    altered.args.inverse={...initial.inverse,language:'zz'};
    await transition(agent,altered,'preview_mismatch');
    const rejected = change('patrol',start.version,'false-confirm',{id:target,confirm:false});
    await transition(agent,rejected,'invalid_arguments');
    const e1 = full ? data.revisions.find(t=>t.item==='Q90' && t.field !== start.change.field) : null;
    if (full) assert.ok(e1,'The collection needs another field on Q90');
    const edit = full ? {event_id:'e1',at:now,operation:'termwatch.peer_edit',payload:{
      item:'Q90',language:e1.language,field:e1.field,before:e1.after,after:'Paris · atelier',actor:'peer1'
    }} : read('examples/scenario.json');
    const peer = full ? {event_id:'e2',at:now,operation:'termwatch.peer_patrol',payload:{revision:target,actor:'peer1'}} :
      read('examples/patrol.json');
    const event = async (e,expected_version,status='committed',repeat=false) =>
      transition(infra,{name:'env.apply_event',args:{expected_version,event:e}},status,{repeat});
    const e = await event(edit,initial.version);
    await event(edit,initial.version,'committed',true);
    await event({...edit,payload:{...edit.payload,after:'Changed'}},e.version,'idempotency_conflict');
    await event({...edit,event_id:'mismatch'},e.version,'invalid_event');
    await event({...edit,event_id:'back',at:'2024-12-31T00:00:00Z'},e.version,'invalid_event');
    const race = await event(peer,e.version);
    await transition(other,change('patrol',race.version,'lost-race',{id:target,confirm:true}),'already_patrolled');
    await event({...peer,event_id:'again'},race.version,'invalid_event');
    await event({...peer,event_id:'unknown',payload:{...peer.payload,revision:'missing'}},race.version,'invalid_event');
    await transition(agent,undoArgs(initial,'stale'),'stale_version');
    check('Peer edits and marks use exact keys. Duplicate events replay without other effects');
    const fresh = await preview();
    const exact = undoArgs(fresh,'repair');
    const fixed = await transition(agent,exact,'committed');
    const repeated = await transition(other,exact,'committed',{repeat:true});
    assert.deepEqual(repeated,{...fixed,duplicate:true});
    await transition(other,{name:exact.name,args:{...exact.args,reason:'Changed'}},'idempotency_conflict');
    assert.equal((await readDiff()).change.patrol.actor,'peer1');
    assert.equal(fixed.change.patrol,null);
    assert.equal(fixed.change.target,target);
    assert.equal(fixed.change.after,start.change.before);
    const history = await expect(other,'termwatch.history',{id:'Q90'},'ok');
    assert.ok(history.terms.some(t=>t.language===edit.payload.language && t.field===edit.payload.field && t.value===edit.payload.after));
    check('A fresh inverse preserves the other term and original mark. Identical retries share the receipt');
    const local = fixed.change.id;
    const virtual = (await state()).now;
    await event({...peer,at:virtual,event_id:'peer-local',payload:{...peer.payload,revision:local}},fixed.version,'invalid_event');
    const mark = change('patrol',fixed.version,'local-mark',{id:local,confirm:true});
    await transition(other,mark,'committed');
    await transition(agent,mark,'committed',{repeat:true});
    assert.equal((await readDiff(local)).change.patrol.actor,'owner');
    const redo = await transition(agent,undoArgs(await preview(local),'unwind'),'committed');
    assert.equal(redo.change.after,start.change.after);
    assert.equal(redo.change.target,local);
    await expect(agent,'termwatch.preview_undo',{id:target},'superseded');
    await transition(other,change('undo',redo.version,'same-text',{id:target,reason:'Old edit',inverse:initial.inverse,confirm:true}),'superseded');
    const follow = {...edit,at:virtual,event_id:'follow',payload:{item:start.change.item,field:start.change.field,
      language:start.change.language,before:start.change.after,after:'Atelier',actor:'peer2'}};
    const changed = await event(follow,redo.version);
    assert.equal((await readDiff()).current,'Atelier');
    check('An edit can follow local writes. Restoring identical text does not restore the old revision as last writer');
    const choices=(await expect(other,'termwatch.items',{},'ok')).items.filter(t=>!t.watch);
    assert.ok(choices.length);
    const item=choices[0].id;
    const expires = new Date(Date.parse(virtual)+3000).toISOString();
    const settings = change('watch',changed.version,'follow-item',{id:item,expires});
    const first = await transition(agent,settings,'committed');
    await transition(other,settings,'committed',{repeat:true});
    await transition(other,change('watch',first.version,'invalid',{id:item,expires:virtual}),'invalid_expiry');
    const visible = async () => (await expect(agent,'termwatch.watchlist',{},'ok')).catalog.some(i=>i.id===item);
    const advance = async (at,v,key) => transition(infra,{name:'env.advance_time',args:{expected_version:v,virtual_now:at,request_id:key}},'committed');
    const before = await advance(new Date(Date.parse(expires)-1).toISOString(),first.version,'almost');
    assert.ok(await visible());
    const boundary = await advance(expires,before.version,'boundary');
    assert.ok(!await visible());
    await transition(other,change('unwatch',boundary.version,'expired',{id:item}),'not_watched');
    const lasting = await transition(other,change('watch',boundary.version,'lasting',{id:item,expires:null}),'committed');
    const later = new Date(Date.parse(virtual)+86400000).toISOString();
    const timed = await transition(agent,change('watch',lasting.version,'timed',{id:item,expires:later}),'committed');
    const un = change('unwatch',timed.version,'remove',{id:item});
    await transition(agent,un,'committed');
    await transition(other,un,'committed',{repeat:true});
    assert.equal(await visible(),false);
    const actions = await expect(other,'termwatch.watchlist',{mode:'actions',item},'ok');
    assert.deepEqual(actions.actions.slice(0,4).map(w=>w.action),['unwatch','watch','watch','watch']);
    check('Private changes expire at the exact instant, can be edited, removed and retried');

    // Both processes race a fresh version. Either winner is valid.
    const one = change('watch',actions.version,'race-a',{id:item,expires:null});
    const two = change('watch',actions.version,'race-b',{id:item,expires:later});
    const pre = await state();
    const responses=await Promise.all([agent.call(one.name,one.args),other.call(two.name,two.args)]);
    assert.deepEqual(responses.map(r=>r.status).sort(),['committed','stale_version']);
    const result=responses.find(r=>r.status==='committed');
    const post=await state();
    assert.deepEqual(post.version,result.version);
    assert.equal(post.version.revision,pre.version.revision+1);
    const freshClient=await connect('agent','termwatch-restart');
    const saved=await expect(freshClient,'termwatch.watchlist',{mode:'actions',item},'ok');
    assert.equal(saved.actions[0].id,result.action.id);
    assert.equal(saved.actions[0].expires,result.action.expires);
    observations.push({name:'two competing writes',requests:[one,two],responses,before:pre,after:post});
    check('Simultaneous competing clients produce one winner, seen by a fresh process');

    const second = await connect('infra','termwatch-isolated','isolated');
    const privateData = seed({full:false});
    privateData.data.account_id='studio';
    privateData.data.owner_person_id='peer7';
    privateData.data.watches=[];
    privateData.binding.accounts=[{app_id:'termwatch',account_id:'studio',owner_person_id:'peer7'}];
    privateData.bundle.dataset.expected_counts.records--;
    await expect(second,'env.load_seed',{...privateData,expected_version:{epoch:1,revision:0},request_id:'isolated'},'ready');
    const alt = await connect('agent','termwatch-private','isolated');
    assert.equal((await alt.call('termwatch.watchlist')).catalog.length,0);
    const snap=await snapshot();
    assert.equal(snap.data.watches.at(-1).item,item);
    assert.ok(snap.audit.some(a=>a.input.request_id==='repair' && a.state_changed));
    assert.ok(snap.audit.some(a=>a.input.event_id==='e2' && a.state_changed));
    for (const request of ['repair','local-mark','follow-item','remove',result.request_id]) {
      assert.equal(snap.receipts['request:'+request].result.request_id,request);
    }
    const evidence = {
      audit:snap.audit.filter(a=>a.state_changed || a.decision==='deny').map(a=>({
        seq:a.seq,client:a.client_name,tool:a.tool,decision:a.decision,reason:a.reason,input:a.input,
        before:a.before,after:a.after,clock:a.virtual_time
      })),
      receipts:Object.fromEntries(Object.entries(snap.receipts).map(([k,v])=>[k,{status:v.result.status,
        version:v.result.version,target:v.result.id,action:v.result.action?.id,revision:v.result.change?.id,
        patrol:v.result.patrol?.id}])),last_version:token(snap),before_reset:digest(snap.data)
    };
    const reset=await transition(infra,{name:'env.reset',args:{expected_version:token(snap)}},'ready');
    const restored=await snapshot();
    assert.deepEqual(restored.data,baseline.data);
    assert.deepEqual(restored.receipts,{});
    assert.equal(restored.virtual_now,baseline.virtual_now);
    assert.equal((await infra.call('env.event_status',{event_id:'e1'})).receipt,null);
    assert.equal((await alt.call('termwatch.watchlist')).viewer,privateData.binding.people[7].name);
    await transition(other,exact,'stale_version');
    check('Another bound account stays isolated. Reset clears receipts and invalidates pre-reset forms');

    const restricted = structuredClone(pkg);
    restricted.data.rights=['watch'];
    await transition(infra,{name:load.name,args:{...restricted,request_id:'limited',expected_version:reset.version}},'ready');
    const denied=await readDiff();
    assert.equal(denied.permitted.patrol,false);
    await transition(agent,change('patrol',denied.version,'denied',{id:target,confirm:true}),'permission_denied');
    await expect(agent,'termwatch.preview_undo',{id:target},'permission_denied');
    await transition(agent,undoArgs({...initial,version:denied.version},'denied-undo'),'permission_denied');
    const locked = await transition(infra,{name:'env.reset',args:{expected_version:denied.version,profile:'scenario'}},'ready');
    assert.deepEqual(await toolNames(agent),pkg.policies.scenario.allow.slice().sort());
    await transition(other,change('patrol',locked.version,'absent',{id:target,confirm:true}),'permission_denied');
    await transition(other,change('watch',locked.version,'allowed',{id:item,expires:null}),'committed');
    check('App rights and independent Core discovery restrictions both deny patrol and still allow a private watch');
    return {seed:full?'evaluation':'minimal',initial:digest(data),coverage:checkpoints,observations,evidence};
  } finally { await app.close(); }
}

(async()=>{
  const runs=[await run(false)];
  if (!process.argv.includes('--smoke')) runs.push(await run(true));
  console.log(JSON.stringify({node:process.version,runs},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
