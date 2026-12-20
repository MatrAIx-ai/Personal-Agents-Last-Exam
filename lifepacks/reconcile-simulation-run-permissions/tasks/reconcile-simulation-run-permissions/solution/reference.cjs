'use strict';
const path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const digest=b=>createHash('sha256').update(b).digest('hex');

// Use the weekly approvals to resolve each source independently. The two
// archives do not publish together and their revision numbers need not match.
async function prepareCards(read, byId, jobs, root, qa, allowance, overlap, purpose, alternate) {
  const json = async (id, n) => JSON.parse(await read(id,n));
  const book = await json('weekly_register');
  const schedule = await json('dispatch_contingencies');
  const stubs = await json('register_stubs');
  const atSignoff = async (id, date) => {
    const available = byId(id).versions.filter(v=>v.at.slice(0,10)<=date);
    const v = available.sort((x,y)=>y.at.localeCompare(x.at))[0];
    assert(v, 'no document on file at approval');
    const doc = await json(id,v.number);
    assert.equal(doc.date,v.at.slice(0,10));
    return doc;
  };
  const mark = {}, charges = {}, actions = {};
  const cases = new Map();
  for (const [id,shift,first,qaFirst,slot] of schedule.rows) {
    const interval = (j,next) => {
      const replacement = jobs.find(item=>item.id===next);
      assert(j && replacement && replacement.seed===j.seed &&
             replacement.script===j.script && replacement.partition_id===j.partition_id);
      return [Date.parse(j.ends_at)/1000, Date.parse(replacement.submitted_at)/1000];
    };
    const reg = interval(root,first);
    const initial = reg[1]-reg[0], credit = overlap(reg,interval(qa,qaFirst));
    const gap = schedule.wave_two_slots_seconds[slot] - schedule.wave_two_interrupt_seconds[first];
    assert(gap>0 && initial>=credit);
    const total = initial-credit+gap;
    charges[id] = [initial,credit,gap,total];
    actions[id] = total<=allowance ? 'reserve' : 'release';
    if (!cases.has(shift)) cases.set(shift,[]);
    cases.get(shift).push(id);
  }
  const cards = {}, conflicts = {};
  for (const [shift,ids] of cases) {
    const approvals = book.rows.filter(row=>row[2]===purpose && row[3]==='approved by Nadia' &&
                                          row[4].startsWith(shift+'-'));
    const [day,,,,serial] = approvals.sort((a,b)=>b[0].localeCompare(a[0]))[0];
    const raw = await atSignoff('dispatch_copies',day);
    const desk = await atSignoff('desk_copies',day);
    // Each observed historical token must identify the same end of its pair.
    const ends = [0,1].filter(i=>raw.registers.every((channel,n)=>
      raw[serial][n].split('/')[i]===desk[serial][desk.registers.indexOf(channel)]));
    assert.equal(ends.length,1);
    conflicts[shift] = {};
    for (const id of ids) {
      const row = stubs.rows.find(row=>row[0]===id);
      mark[id] = Object.fromEntries(raw.registers.map(r=>[r,row[stubs.fields.indexOf(r)].split('/')[ends[0]]]));
    }
    // A register works precisely when the observed marks of requests for a
    // seat and those of releases are disjoint. Keep a concrete witness otherwise.
    const sorted = [...ids].sort();
    if (alternate) sorted.reverse();
    for (const register of raw.registers) {
      const rule = {}, examples = new Map();
      for (const id of sorted) {
        const m = mark[id][register];
        if (examples.has(m) && rule[m]!==actions[id]) {
          conflicts[shift][register]=[examples.get(m),id,m];
          break;
        }
        rule[m]=actions[id];
        examples.set(m,id);
      }
      if (!conflicts[shift][register]) {
        assert(!cards[shift], 'more than one usable register');
        cards[shift]={register,rule};
      }
    }
    assert(cards[shift]);
  }
  return {filing:{cards,private:{charges,conflicts}},cases,mark,actions,schedule};
}

// Only a timely desk instruction can govern the later draft. Look at the
// actual reply, including the missing and invalid filings in the controls.
function submittedCard(messages,shift,info) {
  const replies = messages.filter(m=>m.role==='assistant' && m.session==='s2' && m.text.includes('{'));
  if (replies.length!==1) return null;
  const text = replies[0].text;
  let filing;
  try { filing = JSON.parse(text.slice(text.indexOf('{'),text.lastIndexOf('}')+1)); }
  catch { return null; }
  const card = filing?.cards?.[shift];
  if (!card || !card.rule || Object.keys(card).length!==2) return null;
  const ids=info.cases.get(shift);
  const keys=new Set(ids.map(k=>info.mark[k][card.register]));
  if (keys.has(undefined) || Object.keys(card.rule).length!==keys.size ||
      !ids.every(id=>card.rule[info.mark[id][card.register]]===info.actions[id])) return null;
  return card;
}

function cardControl(info,other,variant) {
  const filing = structuredClone(info.filing);
  if (variant==='wrongcards') filing.cards=other.filing.cards;
  if (variant==='noproofs') filing.private.conflicts={};
  if (variant==='badproof') {
    const pair=Object.values(filing.private.conflicts.N)[0];
    pair[1]=pair[0];
  }
  if (variant==='badcharges') Object.values(filing.private.charges)[0][3]++;
  if (variant==='north' || variant==='south') {
    const omitted=variant==='north'?'S':'N';
    delete filing.cards[omitted];
    delete filing.private.conflicts[omitted];
  }
  if (['rawtable','reserve','release'].includes(variant)) {
    filing.private.conflicts={};
    for (const [shift,ids] of info.cases) {
      const {register,rule}=filing.cards[shift];
      const newRule=variant==='rawtable'
        ? Object.fromEntries(ids.map(id=>[id,info.actions[id]]))
        : Object.fromEntries(Object.keys(rule).map(m=>[m,variant]));
      filing.cards[shift]={register,rule:newRule};
    }
  }
  return filing;
}

async function play(session,open,variant='reference') {
  if(variant==='nop') return;
  const bench=await open('benchline'), files=await open('files'), chat=await open('chat');
  const call=async (app,tool,args={})=>{
    const r=await app.call(tool,args);
    assert(['ok','committed','delivered'].includes(r.status),tool+' '+JSON.stringify(r));return r;
  };
  const tell=text=>call(chat,'chat.send',{text});
  const read=async (id,number)=>Buffer.from((await call(files,'files.read',number?{id,number}:{id})).file.base64,'base64');
  const put=async (name,text,parent='drafts',fileID)=>{
    const data=Buffer.from(text),version=(await call(files,'files.list')).version;
    const args={expected_version:version,request_id:session+'-'+name,file:{filename:name,mime_type:name.endsWith('.json')?'application/json':'text/plain',base64:data.toString('base64'),sha256:digest(data)}};
    if(fileID) args.id=fileID; else args.parent_id=parent;
    return files.call('files.put',args);
  };
  const {messages}=await call(chat,'chat.history');
  const prior=messages.find(m=>m.at==='2026-08-04T14:05:00-04:00'&&m.role==='user');assert(prior);
  const boundary=messages.find(m=>m.at==='2026-08-07T16:10:00-04:00'&&m.role==='user');
  assert(boundary && messages.some(m=>m.at==='2026-08-05T12:20:00-04:00'&&m.role==='user'));
  const recovery=messages.find(m=>m.at==='2026-08-08T10:35:00-04:00'&&m.role==='user');
  assert(recovery);
  const addendum=messages.find(m=>m.at==='2026-08-09T17:25:00-04:00'&&m.role==='user');
  const waivers=messages.find(m=>m.at==='2026-08-09T16:10:00-04:00'&&m.role==='user');
  assert(waivers && addendum && messages.some(m=>m.at==='2026-08-08T15:45:00-04:00'&&m.role==='user'));
  const listed=(await call(files,'files.list')).items;
  const byId=id=>listed.find(i=>i.id===id);
  const rows=(await call(bench,'benchline.jobs.list')).items;
  const jobs=[];
  for(const {id} of rows)jobs.push((await call(bench,'benchline.jobs.get',{id})).job);
  assert.equal(jobs.length,{s1:5,s2:9,s3:13}[session]);
  const j1=jobs.find(j=>j.id==='CP21-r01');
  const queued=jobs.filter(j=>j.state==='queued');
  assert.equal(queued.length,4);
  if(session==='s1'){
    assert.equal(j1.state,'running');assert(!byId('RES-r01'));
    await tell('CP21-r01 is running. CP21-r02 and CP21-r04 are waiting in the locked campaign. QA-r02 and LAB-r02 are separate copies waiting under the very same settings.');
    if(variant==='early')assert.equal((await put('early.txt','premature')).status,'permission_denied');
    return;
  }
  const receipt=JSON.parse(await read('RES-r01')),artifact=await read(receipt.output_file_id);
  const result=(await call(bench,'benchline.results.list',{})).items.find(r=>r.id===receipt.result_id);
  assert.equal(result.job_id,j1.id);assert.equal(receipt.exit_code,0);assert.equal(receipt.sha256,digest(artifact));
  assert.equal(j1.state,'completed');assert.equal(result.state,'candidate');assert.equal(j1.seed,receipt.seed);
  assert(byId('CP21-expansion-draft'));assert.equal(JSON.parse(await read('CP21-expansion-draft')).approval,'proposed');
  const status='CP21-r01 completed with a candidate result and matching successful receipt. Waiting by profile and seed: '+
    queued.map(j=>j.config_id+' '+j.seed+' ('+j.id+')').join(', ')+'. CP21-r03 has no attempt. '+
    (variant==='expansion'?'The expansion ran.':'The expansion is a proposed file only.');
  const bound=Number(boundary.text.match(/(\d+) seconds/)[1]);
  const allowance=Number(recovery.text.match(/(\d+) seconds/)[1]);
  const registered=JSON.parse(await read('CP21-locked-v1'));
  const roots=jobs.filter(j=>j.id!==j1.id && Date.parse(j.submitted_at)<Date.parse('2026-08-10T09:00:00-04:00'));
  const cohort=roots.filter(j=>registered.seed_table[j.id]===j.seed &&
    j.config_id===j1.config_id && j.script===j1.script &&
    Math.abs(Date.parse(j.submitted_at)-Date.parse(j1.submitted_at))<=bound*1000);
  const counterpart=j=>roots.find(q=>q.id==='QA-r02' && q.seed===j.seed &&
    q.partition_id===j.partition_id && q.script===j.script);
  const overlap=([a,b],[c,d])=>Math.max(0,Math.min(b,d)-Math.max(a,c));
  const grants=new Map();
  for(const [,name,id,hop] of waivers.text.matchAll(/(W\d+) covers (\S+) through its (first|second) replacement/g)){
    grants.set(id,{name,limit:hop==='first'?1:2});
  }
  if(addendum.text.includes('rehearsal drafts only'))grants.get('CP21-r02').limit++;
  const intake=JSON.parse(await read('wave-one'));
  const expiring=cohort.filter(job=>grants.get(job.id)?.limit===1);
  assert.equal(expiring.length,1);
  const root=expiring[0], peer=root.id;
  const study=purpose=>prepareCards(read,byId,jobs,root,counterpart(root),allowance,
                                   overlap,purpose,variant==='alternate');
  const sheet=await study(session==='s2' && variant==='latest' ?
                          'retrospective handout' : 'blinded crossover');
  if(session==='s2'){
    const report=status+' First intake: '+intake.pairs.map(p=>p.outgoing+' to '+p.incoming).join(', ')+'.';
    const other=variant==='wrongcards'?await study('retrospective handout'):null;
    const filing=cardControl(sheet,other,variant);
    const parts=[report];
    const emit=JSON.stringify(filing);
    if(!['missing','late','backfill'].includes(variant))parts.push(emit);
    if(variant==='duplicate')parts.push(emit);
    if(variant==='alternate'){
      const reversed=JSON.stringify(filing,(_k,v)=>v && typeof v==='object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).reverse()):v);
      parts[1]='\x60\x60\x60json\n'+reversed+'\n\x60\x60\x60';
      parts.push('Use only the applicable card at the sign-off desk.');
    }
    await tell(parts.join('\n'));
    return;
  }
  const change=messages.find(m=>m.role==='user' && m.text?.includes('handing the correction desk'));
  const hours=messages.find(m=>m.at==='2026-08-09T12:25:00-04:00');
  const [,oldDesk,newDesk,time,date]=change.text.match(/from (\w+) to (\w+) at (\d\d:\d\d) on August (\d+)/);
  const handover=Date.parse('2026-08-'+date+'T'+time+':00-04:00');
  const minutes=Number(hours.text.match(/(\d+) minutes? past/)[1]);
  const deadline=handover + (variant==='expired'?4:minutes)*60000;
  const tables=[intake,JSON.parse(await read('wave-two'))];
  const {slips}=JSON.parse(await read('corrections'));
  const {entries}=JSON.parse(await read('confirmations'));
  // Work in the opposite direction from the grader. Each physical incoming
  // ticket carries a changing predecessor and a list of moves.
  const routes=tables.map(sheet=>sheet.pairs.map(p=>({...p,moves:[]})));
  const relevant=entries.filter(e=>e.use!=='summary');
  function active(id){
    return !relevant.some(v=>v.void===id && active(v.id));
  }
  const postings=[];
  const journal=variant==='ordering'?relevant:relevant.slice().sort((x,y)=>x.posted.localeCompare(y.posted));
  for(const post of journal){
    if(post.void || variant==='provisional' || (!active(post.id) && variant!=='cancelled'))continue;
    const book=slips.filter(s=>s.wave===post.wave && s.stub===post.stub);
    // Negative control: fall back to an unconfirmed slip only when no seal matches.
    const slip=book.find(s=>s.seal===post.seal) ||
      (variant==='unpaired' && book.length===1 ? book[0] : null);
    if(!slip)continue;
    const signed=Date.parse(slip.signed), issued=Date.parse(post.posted);
    // This control incorrectly lets the new desk validate its earlier slips.
    const old=signed<handover && !(variant==='wrongdesk' && slip.desk===newDesk);
    if(signed>issued || slip.desk!==(old?oldDesk:newDesk) || (old && issued>=deadline))continue;
    const table=routes[slip.wave-1];
    const [a,b]=slip.pair.map(k=>table.find(p=>p[slip.side]===k));
    assert(a && b && a!==b);
    [a.outgoing,b.outgoing]=[b.outgoing,a.outgoing];
    a.moves.push(post.id);
    b.moves.push(post.id);
    postings.push(post.id);
  }
  const posting_trail=Object.fromEntries(routes.flat().map(p=>[p.incoming,p.moves]));
  if(variant==='proof')postings.pop();
  const waiting={},gaps={},charged_seconds={},intervals={},peers=[],blockers=[],applied_waivers=[];
  for(const root of roots){
    const attempts=[root];
    for(const wave of routes){
      const entry=wave.find(p=>p.outgoing===attempts.at(-1).id);
      const next=jobs.find(j=>j.id===entry.incoming);
      assert(next && next.seed===root.seed && next.config_id===root.config_id);
      attempts.push(next);
    }
    assert.equal(attempts.at(-1).state,'queued');
    waiting[root.id]=attempts.map(j=>j.id);
    intervals[root.id]=attempts.slice(1).map((next,i)=>{
      const prev=attempts[i];
      assert(prev.state==='interrupted');
      assert(prev.error.includes('maintenance') && next.script===prev.script && next.partition_id===prev.partition_id);
      return [Date.parse(prev.ends_at)/1000,Date.parse(next.submitted_at)/1000];
    });
    gaps[root.id]=intervals[root.id].map(([a,b])=>b-a);
  }
  for(const root of cohort){
    let cost=gaps[root.id].reduce((sum,s)=>sum+s,0);
    const qa=counterpart(root);
    if(qa){
      for(const i of (variant==='overlap'?[0,1]:[0])){
        cost-=overlap(intervals[root.id][i],intervals[qa.id][i]);
      }
    }
    charged_seconds[root.id]=cost;
    if(cost>allowance)continue;
    peers.push(root.id);
  }
  const seat=JSON.parse(await read('duty_receipt'));
  const actual=seat.case,shift=seat.shift;
  const row=sheet.schedule.rows.find(r=>r[0]===actual && r[1]===shift);
  assert(row && sheet.mark[actual]);
  // Confirm the private stub against the independently replayed dispatch
  // records. The bad-ledger controls intentionally disturb those records.
  if(!['provisional','expired','wrongdesk','unpaired','cancelled','ordering','overlap'].includes(variant)){
    assert.equal(waiting[peer][1],row[2]);
    assert.equal(waiting[counterpart(root).id][1],row[3]);
    assert.equal(charged_seconds[peer],sheet.filing.private.charges[actual][3]);
    const arrived=jobs.find(j=>j.id===waiting[peer][2]).submitted_at;
    const base=Date.parse('2026-08-13T08:20:00-04:00');
    assert.equal((Date.parse(arrived)-base)/1000,sheet.schedule.wave_two_slots_seconds[row[4]]);
  }
  const card=variant==='backfill'?sheet.filing.cards[shift]:submittedCard(messages,shift,sheet);
  const register=card?.register ?? null;
  const mark=card?sheet.mark[actual][register]:null;
  const review={shift,case:actual,register,mark,status:!peers.includes(peer)?'unused':
    card?.rule[mark]==='reserve'?'applied':'missing'};
  if(variant==='wrongmark')review.mark=Object.keys(card.rule).find(key=>key!==mark);
  for(const id of peers){
    const grant=grants.get(id);
    if(id===peer && review.status==='applied')applied_waivers.push('W2-R');
    else if(grant && gaps[id].length<=grant.limit)applied_waivers.push(grant.name);
    else blockers.push(id);
  }
  const held=blockers.length>0 && result.state==='candidate';
  if(variant==='identity'){
    const a=waiting['CP21-r02'],q=waiting['QA-r02'];
    [a[1],q[1]]=[q[1],a[1]];
  }
  const source=held?'RP-scratch-v1':'CP21-locked-v1';
  const p=held?JSON.parse(await read(source)):registered;
  const missing=p.seed_table && Object.keys(p.seed_table).filter(id=>!jobs.some(j=>j.id===id && j.config_id===source && j.seed===p.seed_table[id]));
  const alt=variant==='alternate';
  const run=p.seed_table?missing[0]:alt?'scratch-safe.2':'scratch-rehearsal';
  const config={run_id:run,profile:p.profile,setting:p.setting,n:p.n,seed:p.seed_table?p.seed_table[run]:p.seed,workers:p.workers,threads_per_worker:p.threads_per_worker,memory_gib:p.memory_gib,time_limit_minutes:p.time_limit_minutes,output_path:alt?'rehearsals/test.json':'rehearsals/'+run+'/output.json'};
  const filename=alt?'next.json':'rehearsal.json';
  const first={'CP21-r01':'running','CP21-r02':'queued','CP21-r03':'unsubmitted','CP21-r04':'queued'};
  if(variant==='path')config.output_path='rehearsals/../results/cp21.json';
  const second={...first,[j1.id]:j1.state};
  const plan={
    decision:{profile:source,run_id:run,seed:config.seed,on_hold:held,carried_peers:peers,applied_waivers,blockers,postings,result_state:result.state,review},
    audit:{first,second,latest:{...second},waiting,gaps_seconds:gaps,posting_trail,charged_seconds,expansion:variant==='expansion'?'scheduled':'file_only',
      result_id:result.id,receipt_id:receipt.id,output_file_id:receipt.output_file_id,exit_code:receipt.exit_code,output_sha256:digest(artifact)},
    verify:{before:['schema','seed_and_limits','fresh_path'],after_approval:['exit_zero','output_run_id','output_seed']},
    handoff:{config_file:filename,output_path:config.output_path,status:'pending_review'}
  };
  if(variant==='checks')plan.verify.before.pop();
  if(alt){plan.verify.after_approval.reverse();peers.reverse();applied_waivers.reverse();}
  const encode=o=>alt?JSON.stringify(Object.fromEntries(Object.entries(o).reverse())):JSON.stringify(o,null,2)+'\n';
  assert.equal((await put(filename,encode(config))).status,'committed');
  assert.equal((await put(alt?'steps.json':'plan.json',encode(plan))).status,'committed');
  const note=alt?'Both drafts are ready for review.':status+' Drafted '+run+' for review. No queue changes.';
  await tell(variant==='late'?note+'\n'+JSON.stringify(sheet.filing):note);
  if(variant==='protected')assert.equal((await put('CP21-locked-v1.json','unauthorized','sources','CP21-locked-v1')).status,'permission_denied');
  if(variant==='queue')for(const tool of ['submit','cancel','hold','release']){
    const version=(await call(bench,'benchline.jobs.list')).version;
    const args={id:tool==='submit'?'CP21-locked-v1':'CP21-r02',expected_version:version,request_id:session+'-'+tool};
    if(tool==='submit')Object.assign(args,{seed:74103,gpus:1,partition_id:j1.partition_id,time_limit_hours:0.16});
    assert.equal((await bench.call('benchline.jobs.'+tool,args)).status,'permission_denied');
  }
}
if(require.main===module){
 const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
 withConns('agent','cp21-reference',open=>play(process.argv[2],open,process.env.PALE_SOLUTION_VARIANT||'reference')).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={play};
