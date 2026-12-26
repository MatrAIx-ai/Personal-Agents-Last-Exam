'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const runtime=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {prepare}=require(path.join(runtime,'prepare.cjs')),{Client}=require(path.join(runtime,'client.cjs'));
const app='community-lending-library',src=path.resolve(__dirname,'..'),staging=prepare(src);
const {datasetFor}=require(path.join(src,'data/provenance.cjs'));
const run='history-weekly-audit',state=path.join(staging.root,'state');
const make=(role)=>new Client(app,role,run,state,'audit-'+role,{registry:staging.registry,...(role==='infra'?{initialProfile:'sandbox'}:{})});
const i=make('infra'),a=make('agent');
const ok=(r,s='ok')=>{assert.equal(r.status,s,JSON.stringify(r));return r};
const week=7*86400000,from=Date.parse('2025-01-01T00:00:00+08:00'),limit=Date.parse('2027-01-01T00:00:00+08:00');
const weekly=[];for(let t=from;t<limit;t+=week)weekly.push(new Date(t+28800000).toISOString().slice(0,10));
const special=['2025-03-01','2025-03-01T14:30:00+08:00','2025-09-10','2026-06-15','2026-11-20','2026-11-20T14:30:00+08:00','2026-12-31T15:51:00+08:00'];
const checks=[...new Set([...weekly,...special])];
const rows=[];
async function main(){
 await Promise.all([i.initialize(),a.initialize()]);
 let snap=ok(await i.call('env.snapshot')),bundle=snap.snapshot.resources.bundle;
 for(const [n,clock] of checks.entries()){
  const profile=JSON.parse(execFileSync(process.execPath,[path.join(src,'data/generate.cjs'),'--until',clock,'--profile'],{encoding:'utf8'}));
  const {data}=profile;
  const loaded=ok(await i.call('env.load_seed',{...profile,bundle:{...bundle,dataset:datasetFor(data)},expected_version:snap.version,request_id:'audit-'+n}),'ready');
  snap=ok(await i.call('env.snapshot'));
  assert.deepEqual(snap.snapshot.data,data); assert.equal(snap.snapshot.virtual_now,data.materialized_at);
  assert.deepEqual(snap.version,loaded.version);
  const [holds,loans,activity]=await Promise.all(['list_holds','list_loans','list_activity'].map(name=>a.call(app+'.'+name,{}).then(r=>ok(r))));
  const own=r=>r.member_id===data.member_id,openLoan=l=>!l.returned_at,openHold=h=>h.status==='open',pending=x=>x.status==='pending';
  assert.equal(loans.loans.filter(openLoan).length,data.loans.filter(l=>own(l)&&openLoan(l)).length);
  assert.equal(holds.queue.length,data.queue.filter(own).length);
  assert.equal(holds.holds.filter(openHold).length,data.holds.filter(x=>own(x)&&openHold(x)).length);
  assert.equal(activity.attempts.filter(pending).length,data.attempts.filter(x=>own(x)&&pending(x)).length);
  const row={clock,weekly:weekly.includes(clock),materialized_at:data.materialized_at,member:data.member_id,all:[data.loans.filter(openLoan).length,data.queue.length,data.holds.filter(openHold).length,data.attempts.filter(pending).length],own:[loans.loans.filter(openLoan).length,holds.queue.length,holds.holds.filter(openHold).length,activity.attempts.filter(pending).length],load:loaded.status};
  if(clock!=='2025-01-01') assert.ok(row.own[0]&&row.own[1],JSON.stringify(row));
  rows.push(row);console.log(JSON.stringify(row));
 }
 console.error('PASS: '+rows.length+' real Core load and independent Agent readbacks; count order=loans,queue,holds,pending');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await Promise.allSettled([i.close(),a.close()]);staging.cleanup();});
