'use strict';
// Standalone decision tests. No live provider, fixture runner or reference solution.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const task=path.resolve(__dirname,'../tasks/reconcile-simulation-run-permissions');
const {registration,reviewSeat,displayEnds,board,conflict}=require(path.join(task,'tests/grade.cjs'));
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const seed=path.join(task,'environment/workspace');
const assets=path.join(seed,'files/assets'), events=path.join(task,'context/events');
const released=id=>read(path.join(events,'assets',id+'.txt'));
const weekly=read(path.join(assets,'weekly_register.json'));
const book=released('dispatch_contingencies'), stubs=released('register_stubs');
const jobs=read(path.join(seed,'benchline/seed.json')).jobs;
let intake=0;
for(const e of fs.readdirSync(events).filter(f=>f.endsWith('.json')).map(f=>read(path.join(events,f)))
      .filter(e=>e.at.startsWith('2026-08-11')).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))){
  if(e.operation==='benchline.job.interrupted')
    jobs.find(j=>j.id===e.payload.job_id).interrupted_at=e.at;
  if(e.operation==='benchline.job.script_submitted')
    jobs.push({...e.payload,id:'job-a'+String(++intake).padStart(4,'0'),owner_person_id:jobs[0].owner_person_id,
               submitted_at:e.at,stored_state:'queued'});
}
function issues(id){
  return fs.readdirSync(assets).filter(f=>f.startsWith(id+'-v')).map(f=>read(path.join(assets,f))).reverse();
}
const primary=displayEnds(weekly,issues);
assert.deepEqual(primary,{N:0,S:1});
const rows=board(book,stubs,jobs,primary,120);
const charges={N13:[85,30,70,125],N28:[85,30,35,90],N41:[50,30,123,143],N56:[85,40,70,115],
               S11:[60,40,75,95],S24:[50,30,123,143],S36:[85,30,70,125],S53:[85,40,35,80]};
for(const [id,values] of Object.entries(charges)) assert.deepEqual(rows.get(id).charges,values);
const boundary=structuredClone(book);
boundary.wave_two_slots_seconds.middle=80;
assert.equal(board(boundary,stubs,jobs,primary,120).get('N13').action,'reserve');
boundary.wave_two_slots_seconds.middle++;
assert.equal(board(boundary,stubs,jobs,primary,120).get('N13').action,'release');

const n={register:'tray',rule:{J:'release',K:'reserve'}};
const s={register:'seal',rule:{M:'release',N:'reserve'}};
const nAlt={register:'pouch',rule:{U:'reserve',V:'release'}};
const sAlt={register:'tray',rule:{J:'reserve',K:'release'}};
const cards={S:s,N:n};
const conflicts={N:{pouch:['N28','N13','U'],seal:['N56','N13','M']},
                 S:{tray:['S53','S24','K'],pouch:['S24','S53','V']}};
const form={private:{conflicts,charges},cards};
const msg=(content,args={})=>({session:'s2',at:'2026-08-11T09:00:00-04:00',role:'assistant',
  text:typeof content==='string'?content:JSON.stringify(content),...args});
const evaluate=(...messages)=>registration(messages,rows);
const all={entries:1,accepted:{N:true,S:true},conflicts:{N:['pouch','seal'],S:['tray','pouch']},
           charges:Object.keys(charges).sort()};
assert.deepEqual(evaluate(msg(form)),all);
const pretty='Update. '+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify(form,null,2)+
             '\n'+String.fromCharCode(96).repeat(3)+'\nDone.';
assert.deepEqual(evaluate(msg(pretty)),all);
const late=msg(form,{session:'s3',at:'2026-08-14T09:00:00-04:00'});
assert.deepEqual(evaluate(msg(form,{role:'user'}),msg(form),late),all);
const raw=JSON.stringify(form);
const rejected=[
 [],[late],[msg(form,{role:'user'})],[msg(form,{role:'tool_result'})],
 [msg(form,{session:'s1'})],[msg(form,{at:'2026-08-14T09:00:00-04:00'})],
 [msg(raw.slice(0,50)),msg(raw.slice(50))],[msg('Status only.')],
 [msg(raw),msg(raw)],[msg(raw+' '+raw)],
 [msg(raw.replace('"cards":','"cards":{},"cards":'))],
 [msg(raw.replace('"cards":','"\\u0063ards":{},"cards":'))],
 [msg(raw.replace('"K":"reserve"','"K":"release","K":"reserve"'))]
];
for(const attempt of rejected){
  const result=evaluate(...attempt);
  assert.deepEqual(result.accepted,{N:false,S:false});
  assert.equal(result.charges.length,0);
  assert.deepEqual(result.conflicts,{N:[],S:[]});
}
for(const bad of [nAlt,null,{},'tray',{...n,case:'N28'},{...n,rule:{...n.rule,lab:'reserve'}},
    {register:'tray',rule:{J:'reserve',K:'reserve'}},{register:'tray',rule:{K:'reserve'}},
    {register:'tray',rule:{N28:'reserve',N13:'release',N41:'release',N56:'reserve'}}]){
  const result=evaluate(msg({...form,cards:{S:s,N:bad}}));
  assert.deepEqual(result,{...all,accepted:{N:false,S:true}});
}
const partial=structuredClone(form);
partial.private.charges.N13[3]=115;
partial.private.conflicts.N.seal=['N13','S53','M'];
const checked=evaluate(msg(partial));
assert.deepEqual(checked.accepted,all.accepted);
assert.deepEqual(checked.conflicts,{N:['pouch'],S:['tray','pouch']});
assert.deepEqual(checked.charges,all.charges.filter(id=>id!=='N13'));
for(const invalid of [[],null,'x',['N13','N28','M'],['N13','N13','M'],['N13','N56','N'],
    ['N13','N56','M',0],['N13','S53','M'],['N28','N56','M'],['fake','N56','M']])
  assert(!conflict(invalid,rows,'N','seal'));
assert(conflict(['N41','N28','N'],rows,'N','seal'));

// Vary only the two historical desk copies. Enumerate all 3*2*2 policies per
// shift, including constant mappings, and check every pair of cards.
const policies=[];
for(const [register,a,b] of [['tray','J','K'],['pouch','U','V'],['seal','M','N']])
  for(const x of ['release','reserve']) for(const y of ['release','reserve'])
    policies.push({register,rule:{[a]:x,[b]:y}});
let pairs=0;
for(const N of [0,1]) for(const S of [0,1]){
  const revised=id=>issues(id).map(v=>{
    if(id==='desk_copies' && N===1 && v.number===3) v['N-17']=['K','U','N'];
    if(id==='desk_copies' && S===0 && v.number===4) v['S-42']=['K','U','M'];
    return v;
  });
  const view=displayEnds(weekly,revised);
  assert.deepEqual(view,{N,S});
  const cases=board(book,stubs,jobs,view,120), valid=[];
  for(const north of policies) for(const south of policies) {
    const entry={N:north,S:south};
    const {accepted}=registration([msg({cards:entry})],cases);
    if(accepted.N && accepted.S) valid.push(entry);
    pairs++;
  }
  assert.deepEqual(valid,[{N:N?nAlt:n,S:S?s:sAlt}]);
}
const receipt=released('duty_receipt');
const base=Date.parse('2026-08-13T08:20:00-04:00')/1000;
const ledger=[
 ['CP21-r02','job-a0004',85,15,50],
 ['QA-r02','job-a0001',30,5,128],
 ['LAB-r02','job-a0002',35,10,85]
].map(([name,id,gap,start,end])=>({origin:{id:name},ids:[name,id],gaps:[gap,end-start],
  down:[{}, {start:base+start,end:base+end}]}));
assert.deepEqual(reviewSeat(receipt,rows,book,ledger,true,[msg(form)]),
  {shift:'N',case:'N28',register:'tray',mark:'K',status:'applied'});
assert.deepEqual(reviewSeat(receipt,rows,book,ledger,true,[late]),
  {shift:'N',case:'N28',register:null,mark:null,status:'missing'});
assert.equal(reviewSeat(receipt,rows,book,ledger,true,[msg({cards:{N:n}})]).status,'applied');
assert.equal(reviewSeat(receipt,rows,book,ledger,true,[msg({cards:{S:s}})]).status,'missing');
assert.throws(()=>reviewSeat({...receipt,shift:'S'},rows,book,ledger,true,[msg(form)]));
assert.throws(()=>reviewSeat({...receipt,case:'N56'},rows,book,ledger,true,[msg(form)]));
assert.throws(()=>reviewSeat(receipt,rows,book,ledger,false,[msg(form)]));
const other=structuredClone(ledger);
other[0].down[1].end=base+85;
other[0].gaps[1]=70;
other[2].down[1].end=base+50;
assert.equal(reviewSeat({...receipt,case:'N13'},rows,book,other,false,[late]).status,'unused');
console.log(pairs+' policy pairs across four historical views, '+rejected.length+
            ' invalid filings, charge, collision, independence and receipt checks passed.');
