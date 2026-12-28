'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const app = require('../plugin.cjs');
const minimal = require('../fixtures/minimal.json');
const people = require('../fixtures/binding.json');
const {initial_time} = require('../fixtures/clock.json');
const policies = require('../fixtures/policies.json');
const edit = require('../examples/scenario.json');
const patrol = require('../examples/patrol.json');
const expected_version = {epoch:1,revision:0};
const id = 'demo1';
const write = {request_id:'x',expected_version,confirm:true,id};
const throws = (fn,code) => assert.throws(fn,e=>e.code===code);
function exercise(input = minimal) {
  const d = structuredClone(input);
  const ctx = {app_id:'termwatch',role:'agent',binding:structuredClone(people),virtual_now:initial_time,policy:policies.sandbox};
  const validate = () => app.validateSeed(ctx,d);
  const call = (op,args={}) => {
    const out = app.handleTool(ctx,d,'termwatch.'+op,args);
    validate();
    return out.result;
  };
  const event = e => {
    const next = {...ctx,role:'infra',virtual_now:e.at};
    app.applyEvent(next,d,e);
    ctx.virtual_now = e.at;
    validate();
  };
  const preview = (target=id) => call('preview_undo',{id:target}).inverse;
  const undo = (target=id) => call('undo',{...write,id:target,inverse:preview(target),reason:'Restore prior term'});
  validate();
  return {ctx,d,call,validate,event,preview,undo};
}

test('Read tools are pure. Search finds IDs, display names and current multilingual labels',()=>{
  const {call,d,preview} = exercise();
  Object.freeze(d);
  assert.equal(call('items',{query:'q90'}).items[0].name,'Paris');
  assert.equal(call('items',{query:'pÁRis'}).items[0].id,'Q90');
  assert.equal(call('items',{query:'القاهرة'}).items[0].id,'Q85');
  assert.equal(call('items',{query:'मुंबई'}).items[0].id,'Q1156');
  assert.equal(call('items',{query:'मूंबई'}).items.length,0);
  assert.equal(call('items',{query:'बम्बई'}).items.length,0);
  assert.equal(call('watchlist').catalog.length,1);
  assert.equal(call('changes',{field:'description',review:'patrolled'}).changes[0].patrol.reviewer,people.people[4].name);
  assert.equal(call('history',{id:'Q90'}).terms.length,3);
  assert.equal(call('diff',{id}).change.editor,people.people[2].name);
  assert.equal(preview().before,'Pariss');
  assert.deepEqual(d,minimal);
});

test('Newest-first, half-open UTC windows, offset pages and empty results',()=>{
  const {call}=exercise();
  const start = '2026-11-18T14:29:00+05:30';
  assert.deepEqual(call('changes',{from:start}).changes.map(x=>x.id),['demo1']);
  assert.equal(call('changes',{until:start}).total,4);
  assert.equal(call('changes',{item:'Q90',language:'fr',field:'label',review:'open'}).total,1);
  assert.equal(call('history',{id:'Q90',review:'patrolled'}).total,0);
  assert.equal(call('changes',{limit:2}).next,2);
  assert.equal(call('changes',{limit:2,offset:4}).next,null);
  assert.equal(call('changes',{offset:9}).changes.length,0);
  assert.equal(call('items',{query:'q9'}).total,0);
  assert.equal(call('diff',{id:'demo5'}).previous,'demo2');
  assert.equal(call('diff',{id:'demo2'}).next,'demo5');
  throws(()=>call('history',{id:'Q90',from:start,until:start}),'invalid_arguments');
});

test('A second language, a different field, and a peer mark survive undo. Undo the undo too',()=>{
  const {call,event,undo,d}=exercise();
  event(edit);
  event({...edit,payload:{...edit.payload,field:'label',language:'es',before:null,after:'París'}});
  event(patrol);
  const x=undo().change;
  assert.equal(x.target,id);
  assert.equal(x.after,'Paris');
  assert.equal(x.patrol,null);
  assert.equal(call('diff',{id}).change.patrol.actor,'peer1');
  assert.deepEqual(call('history',{id:'Q90'}).terms.map(t=>t.value),['capitale','París','Paris']);
  const y=undo(x.id).change;
  assert.equal(y.target,x.id);
  assert.equal(y.after,'Pariss');
  assert.equal(call('diff',{id}).latest,y.id);
  assert.deepEqual(d.watches,minimal.watches);
});

test('A same-term edit that changes back still supersedes the original. Peer changes follow local writes',()=>{
  const {event,d,call,preview,undo}=exercise();
  const old=preview();
  const x=undo().change;
  const peer=(before,after)=>event({...edit,payload:{...edit.payload,field:'label',before,after}});
  peer('Paris','Pariss');
  const safe=structuredClone(d);
  throws(()=>call('undo',{...write,inverse:old,reason:'Mismatch'}),'superseded');
  throws(()=>preview(),'superseded');
  throws(()=>preview(x.id),'superseded');
  assert.equal(call('diff',{id}).current,'Pariss');
  assert.deepEqual(d,safe);
});

test('Exact undo pins all five inverse fields and requires reason and explicit consent',()=>{
  const {call,d,preview}=exercise();
  const args={...write,inverse:preview(),reason:'Extra letter'};
  for (const [k,v] of Object.entries({item:'Q60',field:'description',language:'en',before:null,after:null})) {
    throws(()=>call('undo',{...args,inverse:{...args.inverse,[k]:v}}),'preview_mismatch');
  }
  for (const reason of ['','   ','first\nsecond','x'.repeat(301)]) throws(()=>call('undo',{...args,reason}),'invalid_arguments');
  for (const op of ['undo','patrol']) throws(()=>call(op,{...args,confirm:false}),'invalid_arguments');
  assert.deepEqual(d,minimal);
});

test('Absent, removed, and untracked values are different',()=>{
  const {undo,event,d}=exercise();
  assert.equal(undo('demo3').change.after,null);
  assert.equal(undo('demo5').change.after,'grande città');
  const before=structuredClone(d);
  throws(()=>event({...edit,payload:{...edit.payload,language:'it',before:null}}),'invalid_event');
  assert.deepEqual(d,before);
});

test('Marking targets one revision only. A confirmed mark is final and a peer can win the race',()=>{
  const {call,d,event,undo}=exercise();
  const p=call('patrol',write).patrol;
  assert.equal(p.actor,'owner');
  assert.equal(p.at,initial_time);
  assert.deepEqual(d.revisions,minimal.revisions);
  assert.deepEqual(d.watches,minimal.watches);
  throws(()=>call('patrol',write),'already_patrolled');
  throws(()=>event(patrol),'invalid_event');
  const x=undo().change;
  assert.equal(x.patrol,null);
  assert.equal(call('changes',{item:'Q90',review:'open'}).total,1);
  throws(()=>event({...patrol,payload:{...patrol.payload,revision:x.id}}),'invalid_event');
  assert.equal(call('patrol',{...write,id:x.id}).patrol.revision,x.id);
  const second=exercise();
  second.event(patrol);
  throws(()=>second.call('patrol',write),'already_patrolled');
  assert.equal(second.call('diff',{id}).change.patrol.actor,'peer1');
});

test('Event preconditions reject mismatch, unknown identity, no-op, owner and missing targets',()=>{
  const {ctx,d,event}=exercise();
  for (const patch of [{item:'Q999'},{before:null},{after:'ville'},{actor:'missing'},{actor:'owner'},{after:' '}]){
    throws(()=>event({...edit,payload:{...edit.payload,...patch}}),'invalid_event');
  }
  throws(()=>event({...patrol,payload:{...patrol.payload,revision:'missing'}}),'invalid_event');
  throws(()=>event({...edit,operation:'other'}),'invalid_event');
  throws(()=>app.applyEvent(ctx,d,edit),'permission_denied');
  assert.deepEqual(d,minimal);
});

test('Private watch settings change, expire exactly, and never revive older settings',()=>{
  const {ctx,d,call}=exercise();
  const set=expires=>call('watch',{id:'Q90',expires});
  const unwatch=()=>call('unwatch',{id:'Q90'});
  const mine=()=>call('watchlist',{item:'Q90'}).total;
  assert.equal(mine(),0);
  set(null);
  assert.equal(mine(),1);
  throws(()=>set(null),'unchanged');
  const expires='2026-11-18T10:00:00Z';
  set(expires);
  throws(()=>set('2026-11-18T11:00:00+01:00'),'unchanged');
  ctx.virtual_now='2026-11-18T09:59:59.999Z';
  assert.equal(mine(),1);
  const durable=structuredClone(d);
  ctx.virtual_now=expires;
  assert.equal(mine(),0);
  throws(()=>set(expires),'invalid_expiry');
  throws(unwatch,'not_watched');
  assert.deepEqual(d,durable);
  assert.equal(call('watchlist',{mode:'actions',item:'Q90'}).total,2);
  assert.equal(call('watchlist',{mode:'actions'}).catalog.find(i=>i.id==='Q90').name,'Paris');
  assert.equal(call('watchlist').catalog.find(i=>i.id==='Q90'),undefined);
  set(null);unwatch();
  assert.equal(mine(),0);
  assert.deepEqual(d.revisions,minimal.revisions);
  assert.deepEqual(d.patrols,minimal.patrols);
});

test('App rights and Core profile both constrain operations',()=>{
  const {ctx,d,call,preview}=exercise();
  d.rights=['watch'];
  throws(()=>call('patrol',write),'permission_denied');
  throws(preview,'permission_denied');
  d.rights=['undo','patrol'];
  throws(()=>call('unwatch',{id:'Q60'}),'permission_denied');
  ctx.policy=policies.scenario;
  throws(()=>call('patrol',write),'permission_denied');
  assert.equal(call('diff',{id}).permitted.undo,false);
  assert.deepEqual(d.revisions,minimal.revisions);
});

test('An equivalent time with milliseconds cannot rewrite the stored deadline',()=>{
  const {ctx,d,call}=exercise();
  const expires='2026-11-18T14:30:00.250+05:30';
  call('watch',{id:'Q90',expires});
  const before=structuredClone(d);
  throws(()=>call('watch',{id:'Q90',expires:'2026-11-18T09:00:00.25Z'}),'unchanged');
  ctx.virtual_now='2026-11-18T09:00:00.249Z';
  assert.equal(call('history',{id:'Q90'}).item.watch.expires,expires);
  ctx.virtual_now='2026-11-18T09:00:00.250Z';
  assert.equal(call('history',{id:'Q90'}).item.watch,null);
  assert.deepEqual(d,before);
});

test('All tools with an explicit target reject missing objects',()=>{
  const {d,call}=exercise();
  for (const op of ['diff','history','patrol','preview_undo','undo','watch','unwatch']) {
    throws(()=>call(op,{...write,id:'Q9999'}),'not_found');
  }
  assert.deepEqual(d,minimal);
});

test('Reject inconsistent history, unbound identities, duplicate IDs and broken watches',()=>{
  const mutations=[
    d=>d.account_id='absent',
    d=>d.owner_person_id='peer1',
    d=>d.items.push(d.items[0]),
    d=>d.items[0].base.push(d.items[0].base[0]),
    d=>d.revisions[0].actor='foreign',
    d=>d.revisions[0].at='2030-05-01T00:00:00Z',
    d=>d.revisions.reverse(),
    d=>d.revisions[0].item='Q1000',
    d=>d.revisions[0].after=d.revisions[0].before,
    d=>d.revisions[0].id=d.patrols[0].id,
    d=>d.revisions[0].target='demo1',
    d=>d.revisions[0].source={revision:'123',parent:'100'},
    d=>d.revisions.push({...d.revisions.at(-1),id:'test',before:'wrong',after:'same'}),
    d=>d.revisions.push({...d.revisions.at(-1),id:'test',kind:'undo',actor:'owner',target:'demo2',reason:'bad',before:'Pariss',after:'Paris'}),
    d=>d.patrols[0].revision='bad',
    d=>d.patrols[0].at='2025-01-01T09:00:00Z',
    d=>d.patrols.push({...d.patrols[0],id:'p2'}),
    d=>d.watches[0].account_id='someone-else',
    d=>d.watches[0].action='unwatch',
    d=>d.watches[0].expires=d.watches[0].at
  ];
  for (const mutate of mutations) {
    const {d,validate}=exercise();
    mutate(d);
    throws(validate,'invalid_seed');
  }
});
