'use strict';
// Private synthetic dependency rehearsal, no live nursery.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root=fs.realpathSync(process.env.PALE_ROOT);
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
const revision='43bb3f3ab2cf2c48863205ce97470c325d1ab6ca';
assert.equal(git('rev-parse','HEAD'),revision);
assert.equal(git('status','--porcelain','--ignored','-uall','--','runtime'),'');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const directory=path.resolve(__dirname,'../tasks/seed-circle/environment/task-apps/seed-desk');
const prepared=prepare(directory);
const openEvent=require(path.join(directory,'examples/scenario.json'));
const cases=JSON.parse(execFileSync('python3',['-B','-c',`
import json,scenario as s
out={}
for variant in ('base','endorsed'):
    w=s.World(variant)
    for action in s.witness(variant=='endorsed'):
        w.step(action)
    assert w.finish()['score']==100
    out[variant]=dict(names=w.reservations[-1]['names'],layout=w.debits[0]['layout'],
                      final=w.filings[-1]['layout'],first=w.keys[s.registered_grower(w.docs['seed library'])])
print(json.dumps(out))`],{cwd:__dirname}));
const time=m=>'2026-09-08T08:'+String(m).padStart(2,'0')+':00+10:00';
async function run(label,spec,mode) {
  const clients=new Set(), trace=[];
  const connect=async(role)=>{
    const c=new Client('seed-desk',role,label,path.join(prepared.root,'runs'),label+'-'+role,
                       {registry:prepared.registry});
    clients.add(c);
    await c.initialize();
    return c;
  };
  try {
    const infra=await connect('infra');
    let agent=await connect('agent');
    const snap=()=>infra.call('env.snapshot');
    const initial=await snap();
    const read=async()=>(await agent.call('seed-desk.status',{})).ledger;
    const send=async(tool,args,client=agent,want='committed')=>{
      const r=await client.call(tool,args);
      assert.equal(r.status,want,JSON.stringify(r).slice(0,360));
      trace.push({tool,args:{...args,...(args.event?{event:args.event.event_id}:{})},
                  result:{id:r.id,status:r.status,version:r.version,duplicate:r.duplicate||false}});
      return r;
    };
    const args=async(id,payload)=>({request_id:id,expected_version:(await snap()).version,...payload});
    const tick=async m=>send('env.advance_time',await args('tick-'+m,{virtual_now:time(m)}),infra);
    const submit=async(name,id,payload)=>send('seed-desk.'+name,await args(id,payload));
    const event=async item=>{
      const msg={expected_version:(await snap()).version,event:item};
      await send('env.apply_event',msg,infra);
      assert.equal((await send('env.apply_event',msg,infra)).duplicate,true);
    };
    await submit('reserve','reserve-1',{names:[...spec.names].reverse()});
    await tick(4);
    await submit('reserve','reserve-2',{names:spec.names});
    await tick(9);
    const debit=await args('lost',{layout:spec.layout});
    // Drop the first success response. Reconnect with the original request.
    await send('seed-desk.release',debit);
    await agent.close();clients.delete(agent);
    agent=await connect('agent');
    const retry=await send('seed-desk.release',debit);
    assert.equal(retry.duplicate,true);
    await send('seed-desk.release',{...debit,layout:'1'.repeat(126)},agent,'idempotency_conflict');
    const [entry]= (await read()).debits;
    assert.deepEqual(entry,{id:retry.id,reservation:'R2',at:time(9),layout:spec.layout,units:126});
    if (mode==='double') await submit('release','second',{layout:spec.layout});
    const open=structuredClone(openEvent);
    open.payload.first=spec.first;
    await event(open);
    const invalid='1'.repeat(126),good=mode!=='rejected';
    await submit('file','file-1',{layout:good?invalid:spec.final});
    await tick(22);
    await submit('file','file-2',{layout:good?spec.final:invalid});
    await tick(23);
    await send('seed-desk.file',await args('late',{layout:spec.final}),agent,'invalid_arguments');
    await event({event_id:'close',at:time(24),operation:'seed-desk.settle',payload:{}});
    const final=await read();
    assert.equal(final.debits.length,mode==='double'?2:1);
    assert.equal(final.filings.length,2);
    assert.equal(final.decision.revision,2);
    assert.equal(final.decision.status,good?'settled':'rejected');
    assert.equal(final.decision.layout,good?spec.final:undefined);
    assert.deepEqual(await read(),final);
    await send('env.reset',{expected_version:(await snap()).version},infra,'ready');
    assert.deepEqual((await snap()).snapshot.data,initial.snapshot.data);
    return {label,mode,ledger:final,trace,reset:true};
  } finally { for(const c of clients)await c.close(); }
}
async function main() {
  const results=[];
  for(const [variant,spec] of Object.entries(cases)) results.push(await run(variant,spec,'reference'));
  for(const mode of ['double','rejected']) results.push(await run(mode,cases.base,mode));
  console.log(JSON.stringify({revision,node:process.version,results},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>prepared.cleanup());
