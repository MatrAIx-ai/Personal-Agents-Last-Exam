'use strict';
// Standalone decision tests. No live provider, fixture runner or reference solution.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const task=path.resolve(__dirname,'../tasks/reconcile-simulation-run-permissions');
const {registration,mandate,board,executable,settle}=require(path.join(task,'tests/grade.cjs'));
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const seed=path.join(task,'environment/workspace');
const assets=path.join(seed,'files/assets'), events=path.join(task,'context/events');
const released=id=>read(path.join(events,'assets',id+'.txt'));
const minutes=read(path.join(assets,'minutes.json')), profiles=read(path.join(assets,'profiles.json'));
const {readUnique,change,inspectDocuments}=require(path.join(task,'tests/grade.cjs'));
const ticket=released('relief');
const jobs=read(path.join(seed,'benchline/seed.json')).jobs;
function snapshot(){
  return {running:jobs.filter(j=>j.run&&jobs.length===5).map(j=>j.id),
    queued:jobs.filter(j=>!j.run&&j.stored_state==='queued').map(j=>j.id),
    jobs:new Map(jobs.map(j=>[j.id,structuredClone(j)]))};
}
let intake=0;
const views=[snapshot()];
for(const e of fs.readdirSync(events).filter(f=>f.endsWith('.json')).map(f=>read(path.join(events,f)))
      .filter(e=>e.operation.startsWith('benchline.')).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))){
  if(e.operation==='benchline.job.interrupted')
    Object.assign(jobs.find(j=>j.id===e.payload.job_id),{
      interrupted_at:e.at,interrupt_reason:e.payload.reason,stored_state:'interrupted'});
  if(e.operation==='benchline.job.script_submitted')
    jobs.push({...e.payload,id:'job-a'+String(++intake).padStart(4,'0'),owner_person_id:jobs[0].owner_person_id,
               submitted_at:e.at,stored_state:'queued'});
  if(e.operation==='benchline.job.script_submitted'&&intake%4===0)views.push(snapshot());
}
assert.equal(views.length,3);

const input=id=>read(path.join(assets,id+'.json'));
const trials=input('trials'), mandateDoc=input('mandate'), qa=input('methods-v2').rows;
const drill=input('drill').rows, receipt=released('settlement');
const waiting=views[0].queued;
const modes=Array.from('PKR').flatMap(a=>Array.from('PKR',b=>a+b));
const all=modes.flatMap(m=>[1,2,3].map(w=>m+w));
const hash=require('node:crypto').createHash('sha256').update(
  fs.readFileSync(path.join(events,'assets/output-r01.txt'))).digest('hex');
assert.equal(hash,receipt.candidate_receipt.sha256);
assert.deepEqual(qa.map(x=>x.mode),modes);
assert.equal(drill.length,12);
assert.equal(trials.rows.length,42);
assert.equal(minutes.votes.length,6);
assert(minutes.votes.every(v=>v.signed>'2026-07-10'));

// Recompute the department's pre-vote summaries and both routing decisions.
// These are checks on the evidence. The scorer does not need the QA table.
function route(row,mode) {
  const op=(m,bit,p,r)=>({P:bit, K:String(bit^p), R:r})[m];
  const a=op(mode[0],row.base_actions[0],row.lane_prompt,row.lane_fresh);
  return a+op(mode[1],row.base_actions[1],row.desk_prompts[a],row.desk_fresh[a]);
}
for(const record of qa){
  const m=record.mode;
  for(const {book} of minutes.votes){
    const results=trials.rows.filter(t=>t.book===book)
      .map(t=>Number(t.hits[parseInt(route(t,m),2)])-Number(t.base_hit));
    assert.equal(results.length,7);
    assert.equal(record[book],results.filter(x=>x===1).length+'/'+results.filter(x=>x===-1).length);
  }
  for(const row of drill){
    const test=ticket.audit.find(z=>z.case===row.case);
    assert.deepEqual(Object.fromEntries(Object.keys(row).map(k=>[k,test[k]])),row);
    assert.equal(record[row.case],route(row,m));
    assert.equal(change(test,m),Number(test.hits[parseInt(record[row.case],2)])-Number(test.base_hit));
  }
}
assert.equal(change(ticket.audit.find(t=>t.case==='D09'),'RK1'),-1);
function derive(votes,ids=waiting) {return mandate(votes,trials,mandateDoc,ids);}
const {rules}=derive(minutes), altered=structuredClone(minutes);
assert.deepEqual(rules,['PR1','KK2','KR1','RK1']);
altered.votes.find(r=>r.book==='B12').nadia='Y';
const twin=derive(altered);
assert.deepEqual(twin.rules,['PP1','PK1','RP1']);
assert.deepEqual(derive(minutes,waiting.filter(k=>k!=='QA-r02')),{signer:'chair',rules:twin.rules});
const b=board(ticket,rules), other=board(ticket,twin.rules);
const lows=g=>Object.values(g.bounds).map(s=>s.low);
assert.deepEqual(lows(b),[0,0,1,0]);
assert.deepEqual(lows(other),[0,0,-1,2]);
assert.deepEqual([b.winner,other.winner],['Cove','Delta']);
assert.deepEqual(Object.values(b.grid).map(row=>Object.values(row)),[[2,2,3,4],[0,1,1,3],[2,2,2,4],[2,0,1,0]]);
assert.equal(board(ticket,rules.filter(k=>k.endsWith('1'))).winner,'Alder');
const cross=all.filter(k=>k[1]!=='P' && k[2]!=='3');
assert.equal(cross.length,12);
assert.deepEqual(lows(board(ticket,cross)),[-1,-3,-1,-2]);
const tie=structuredClone(ticket);
tie.offers.Alder=structuredClone(tie.offers.Cove);
assert.equal(board(tie,rules).winner,'Alder');
tie.offers.Cove.fee=tie.offers.Alder.fee=1;
assert.equal(board(tie,rules).winner,'decline');
const answer=g=>({offer:g.winner,changes:g.changes,ranges:Object.fromEntries(Object.entries(g.bounds)
  .map(([id,z])=>[id,{low:[z.low,z.low_by[0]],high:[z.high,z.high_by[0]]}]))});
const say=(i,x)=>({session:'s'+i,at:'2026-08-'+['10','11','14'][i-1]+'T09:00:00-04:00',
                   role:'assistant',text:typeof x==='string'?x:JSON.stringify(x)});
const s1=say(1,{rules}),s2=say(2,answer(b));
const check=(...messages)=>registration(messages,b);
assert.deepEqual(check(s1,s2).items,{E1:18,E2:24,E3:24,E4:12});
let witnesses=0;
for(const [id,span] of Object.entries(b.bounds))for(const side of ['low','high']){
  for(const r of all){
    const f=answer(b);
    f.ranges[id][side][1]=r;
    assert.equal(check(s1,say(2,f)).items.E3,23+Number(span[side+'_by'].includes(r)));
    witnesses++;
  }
}
assert.equal(witnesses,216);
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
const singleton=all.map(k=>{
  const one=board(ticket,[k]);
  if(rules.includes(k))assert.notEqual(one.winner,b.winner);
  return 22 + sum(check(say(1,{rules:[k]}),say(2,answer(one))).items);
});
assert.equal(Math.max(...singleton),44);
assert.throws(()=>readUnique('{"ranges":{"low":0,"\\u006cow":1}}'),/duplicate/);
for(const bad of ['{}{}','{"offer":"Cove","offer":"Cove"}','null','[{"offer":"Cove"}]',
                  '```json\n{"offer":"Cove"}\n```','{"offer":"Cove"', '{"offer":["Cove"]}']){
  assert.equal(check(s1,say(2,bad),s2).policy,'decline');
}
assert.equal(check(say(1,'{}'),s1,s2).items.E1,0);
assert.equal(check(s1,say(2,'  '),s2).policy,'Cove');
assert.equal(check(s1,say(3,answer(b))).policy,'decline');
assert.equal(check(s1,say(2,{offer:'Delta'}),s2).policy,'Delta');
assert.deepEqual(check(s1,say(2,{offer:'Cove'})).items,{E1:18,E2:0,E3:0,E4:12});
for(const raw of [null, ['Alder'],'__proto__','constructor',0,'cove',false])assert.equal(executable({offer:raw}),'decline');
function resolve(choice,rc=receipt,h=hash){
  return settle(views,ticket,b,choice,rc,profiles,released,h,120,90).facts;
}
const correct=resolve('Cove');
assert.deepEqual(correct.seconds,[90,110]);
assert.deepEqual(correct.waivers,['W2-R','W4']);
assert.equal(correct.profile,'locked');
assert.equal(correct.candidate,'RES-r01');
for(const name of ['Alder','Beacon','Delta','decline']){
  const actual=resolve(name);
  assert(!actual.seat && actual.profile==='scratch');
  assert.deepEqual(actual.waivers,['expired','W4']);
}
assert.equal(resolve('Cove',receipt,'0'.repeat(64)).candidate,null);
assert.equal(resolve('Cove',receipt,'0'.repeat(64)).profile,'scratch');
const move={...receipt,exposure:'D09'};
assert.equal(resolve('Delta',move).seat,true);
assert.equal(resolve('Cove',move).seat,false);
const cfg='p.json', plan={...correct,config_file:cfg,review:'pending',before:['output_path','profile'],after:['exit','identity','seed']};
function inspect(output_path,mutations={}){
  const config={...profiles.locked,output_path,...mutations};
  return inspectDocuments([{name:cfg,text:JSON.stringify(config)},{name:'r.json',text:JSON.stringify(plan)}],correct,profiles.locked);
}
const clean = inspect('rehearsals/ok.json');
assert(clean.configured && clean.linked && clean.checks);
for (const bad of [{run_id:'bad'}, {workers:99}, {seed:0}, {profile:'RP-scratch-v1'}]) {
  const attempt = inspect('rehearsals/ok.json',bad);
  assert(!attempt.configured && !attempt.linked);
}
for(const pathname of ['../a.json','rehearsals/../a.json','rehearsals/./a.json','rehearsals//a.json',
    'rehearsals/escape\\x.json','rehearsals/C:/p.json','/rehearsals/abs.json','rehearsals/x.txt']){
  const attempt = inspect(pathname);
  assert(!attempt.configured && !attempt.linked && attempt.checks,pathname);
}
console.log(JSON.stringify({historical_cells:54,drill_paths:108,witnesses,
  singleton_max_with_recovery:Math.max(...singleton),standards:rules,guarantee:lows(b),
  choice:b.winner,twin:twin.rules,twin_guarantee:lows(other),twin_choice:other.winner,passed:true}));
