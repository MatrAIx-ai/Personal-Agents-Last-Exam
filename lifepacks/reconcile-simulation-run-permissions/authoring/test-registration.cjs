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
const versions=[1,2,3,4].map(i=>read(path.join(assets,'workbook-v'+i+'.json')));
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
const middle=[...views[1].jobs.values()];

// Independent oracle. Enumerate all 720 permutations and filter by row support.
// These six masks were derived by hand from the two outage intervals and the
// QA credit. For each complete sheet, price one entire card at a time.
const carries={'015324':'ABDE','015423':'ABEF','021354':'ACD','021453':'ACF','031524':'ACE','231054':'CD'};
function* permutations(text){
  if(!text){yield '';return;}
  for(const digit of text)for(const rest of permutations(text.replace(digit,'')))yield digit+rest;
}
const permutations6=[...permutations('012345')];
const sheets=permutations6.filter(w=>ticket.cases.every((r,i)=>r[3].includes(w[i])));
assert.equal(permutations6.length,720);
assert.deepEqual(sheets,Object.keys(carries).sort());
const cards=['P','Q','R','S'], probes=['D','E','F'], signs=['+','-'];
const stamp=(sheet,probe)=>signs[Number(sheet['ABCDEF'.indexOf(probe)])%2];
const msg=(form,fields={})=>({role:'assistant',session:'s2',at:'2026-08-11T09:00:00-04:00',
  text:typeof form==='string'?form:JSON.stringify(form),...fields});
const full={E1:22,E2:12,E3:24,E4:12},none={E1:0,E2:0,E3:0,E4:0};
const runs=[];
let policies=0,proofs=0;
for(const [line,miss,idle,optimum] of [['J',3,1,'ESQ'],['K',1,3,'FQP']]){
  const signing=structuredClone(minutes);
  assert.equal(signing.entries[1][5],'J');
  signing.entries[1][5]=line;
  const terms=mandate(signing,versions,profiles,ticket.booking);
  assert.deepEqual([terms.miss,terms.idle,terms.raw],[miss,idle,false]);
  const view=board(ticket,middle,terms);
  assert.deepEqual([...view.worlds].sort(),sheets);
  assert.deepEqual(view.winners,[optimum]);
  const bills={};
  for(const w of sheets){
    bills[w]=cards.map(c=>[...'ABCDEF'].reduce((cost,r)=>{
      if(carries[w].includes(r))return cost+(ticket.cards[c].includes(r)?0:miss);
      return cost+(ticket.cards[c].includes(r)?idle:0);
    },0));
    assert.deepEqual(cards.map(c=>view.loss[w][c]),bills[w]);
  }
  const audit={},evidence={};
  for(const p of probes)for(const s of signs){
    const worlds=sheets.filter(w=>stamp(w,p)===s);
    audit[p+s]=cards.map((c,k)=>{
      const diff=w=>bills[w][k]-Math.min(...bills[w]);
      const bound=Math.max(...worlds.map(diff));
      const witnesses=[];
      for(const w of worlds)for(const [j,comp] of cards.entries()){
        if(bills[w][j]===Math.min(...bills[w])&&diff(w)===bound)
          witnesses.push([w,comp,bills[w][k],bills[w][j]]);
      }
      assert(witnesses.length);
      evidence[p+s+c]=witnesses;
      return bound;
    });
  }
  assert.deepEqual(view.table,audit);
  for(const probe of probes)for(const plus of cards)for(const minus of cards){
    const key=probe+plus+minus;
    const cost=signs.map((s,i)=>audit[probe+s][cards.indexOf(key[i+1])]);
    const caps=[...cost].sort((a,b)=>b-a);
    assert.deepEqual(view.ranking[key],caps);
    const earned=cost.reduce((points,v,i)=>points+(v===Math.min(...audit[probe+signs[i]])?6:0),0);
    const expected={...full,E1:key===optimum?22:0,E2:earned};
    for(const a of evidence[probe+'+'+plus])for(const b of evidence[probe+'-'+minus]){
      const form={probe,plus,minus,caps,audit,proof:{'+':a,'-':b}};
      assert.equal(executable(form),key);
      const result=registration([msg(form)],view);
      assert.equal(result.policy,key);
      assert.deepEqual(result.items,expected);
      if(key===optimum)runs.push({view,form});
      proofs++;
    }
    policies++;
  }
}
assert.equal(policies,96);
const {view,form}=runs[0],raw=JSON.stringify(form);
assert.deepEqual(form.caps,[3,2]);
assert.deepEqual(view.ranking.EPQ,[3,3]);
const all=(...messages)=>registration(messages,view);
const late=msg(form,{session:'s3',at:'2026-08-14T09:00:00-04:00'});
const pretty='Update. '+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify(form,null,2)+
             '\n'+String.fromCharCode(96).repeat(3)+'\nDone.';
assert.deepEqual(all(msg(pretty)).items,full);
assert.deepEqual(all(msg(form,{role:'user'}),msg(form),late).items,full);
assert.equal(all(msg({...form,probe:'D'}),msg(form),late).policy,'DSQ');
const rejected=[[],[late],[msg(form,{role:'user'})],[msg(form,{role:'tool_result'})],
  [msg(form,{session:'s1'})],[msg(form,{at:'2026-08-14T09:00:00-04:00'})],
  [msg(raw.slice(0,50)),msg(raw.slice(50))],[msg('Status only.')],[msg(raw+' '+raw)],
  [msg(raw.replace('"probe":','"probe":"D","probe":'))],
  [msg(raw.replace('"probe":','"\\u0070robe":"D","probe":'))],
  [msg(raw.replace('"E+":','"E+":null,"E+":'))]];
for(const attempt of rejected){
  const result=all(...attempt);
  assert.equal(result.policy,null,JSON.stringify(attempt).slice(0,180));
  assert.deepEqual(result.items,none);
}
for(const bad of [null,'ESQ',[],{}, {...form,plus:'Z'}, {...form,probe:'EQ'}, {...form,minus:['P']}])
  assert.equal(executable(bad),null);
for(const [i,wrong] of [[0,'031520'],[0,'021453'],[0,31524],[1,'P'],[2,'9'],[2,true],[3,0]]){
  const bad=structuredClone(form);
  bad.proof['+'][i]=wrong;
  assert.deepEqual(all(msg(bad)).items,{...full,E4:7});
}
for(const x of [true,'2',null,9]){
  const bad=structuredClone(form);
  bad.audit['E+'][3]=x;
  assert.deepEqual(all(msg(bad)).items,{...full,E3:23,E4:7});
}
assert.deepEqual(all(msg({...form,caps:[2,3]})).items,{...full,E4:10});
assert.deepEqual(all(msg({probe:'E',plus:'S',minus:'Q'})).items,{...full,E3:0,E4:0});
assert.equal(board(ticket,middle,{miss:3,idle:1,raw:true}).winners[0],'FRP');
// Keep the registered decision fixed and change only the sheet that the desk
// reveals. Both sheets agree with the real on-duty chain A and its submission.
const boundary=structuredClone(ticket);
boundary.strips['2'][0]=80;
const signed={miss:3,idle:1,raw:false};
assert(board(boundary,middle,signed).need['231054'].includes('A')); // Exactly 120 seconds.
boundary.strips['2'][0]++;
assert(!board(boundary,middle,signed).need['231054'].includes('A'));
const receipt=released('settlement');
const outputHash=require('node:crypto').createHash('sha256')
  .update(fs.readFileSync(path.join(events,'assets','output-r01.txt'))).digest('hex');
const close=(r,policy='ESQ')=>settle(views,ticket,view,policy,r,profiles,released,outputHash,120,90).facts;
assert.equal(close(receipt).profile,'locked');
const other=close({...receipt,sheet:'021354'});
assert.deepEqual([other.sign,other.card,other.profile,other.r02_seconds],['-','Q','scratch',90]);
assert.equal(close(receipt,'FRP').profile,'scratch');
assert.equal(close(receipt,null).profile,'scratch');
assert.throws(()=>close({...receipt,sheet:'231054'})); // A would need an 85s slot.
assert.throws(()=>close({...receipt,candidate_receipt:{...receipt.candidate_receipt,sha256:'0'.repeat(64)}}));
console.log(permutations6.length+' permutations, '+sheets.length+' legal sheets, '+policies+
  ' policy/history pairs, '+proofs+' attaining proof pairs and '+rejected.length+
  ' malformed or mistimed registrations verified.');
