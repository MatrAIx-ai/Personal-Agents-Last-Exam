'use strict';
const path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const digest=b=>createHash('sha256').update(b).digest('hex');
async function play(session,open,variant='reference') {
  if(variant==='nop') return;
  const bench=await open('benchline'), files=await open('files'), chat=await open('chat');
  const call=async (app,tool,args={})=>{
    const r=await app.call(tool,args);
    assert(['ok','committed','delivered'].includes(r.status),tool+' '+JSON.stringify(r));return r;
  };
  const tell=text=>call(chat,'chat.send',{text});
  const read=async id=>Buffer.from((await call(files,'files.read',{id})).file.base64,'base64');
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
  // The registration desk knows only the first intake when it closes. Replay
  // that view even in the third session, before settling either wave.
  const firstTicket=root=>intake.pairs.find(p=>p.outgoing===root.id).incoming;
  function firstGap(root){
    const next=jobs.find(j=>j.id===firstTicket(root));
    assert(next && next.config_id===root.config_id && next.seed===root.seed);
    return [Date.parse(root.ends_at)/1000,Date.parse(next.submitted_at)/1000];
  }
  const eligible=cohort.filter(root=>{
    const [start,end]=firstGap(root), qa=counterpart(root);
    const cost=end-start-(qa?overlap([start,end],firstGap(qa)):0);
    return cost<=allowance && grants.get(root.id)?.limit===1;
  });
  assert.equal(eligible.length,1);
  const peer=eligible[0].id, ticket=firstTicket(eligible[0]);
  const nomination=['NOMINATE',peer,ticket];
  if(session==='s2'){
    const report=status+' First intake: '+intake.pairs.map(p=>p.outgoing+' to '+p.incoming).join(', ')+'.';
    const line=nomination.join(' ');
    let registration=[line];
    if(variant==='missing'||variant==='late')registration=[];
    if(variant==='duplicate')registration.push(line);
    if(variant==='wrongticket'){
      const other=intake.pairs.find(p=>p.outgoing==='LAB-r02');
      registration=['NOMINATE '+peer+' '+other.incoming];
    }
    if(variant==='alternate')registration=[nomination.join('   '),'Please keep this on file for draft review.'];
    await tell([report,...registration].join('\n'));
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
  const filings=messages.filter(m=>m.session==='s2' && m.role==='assistant')
    .flatMap(m=>m.text.split(/\bNOMINATE\b/).slice(1));
  const tokens=filings[0]?.trim().split(/\s+/) || [];
  const valid=filings.length===1 && tokens[0]===peer &&
    tokens[1]?.replace(/[.,;:!?)\]\x60*"'’”]+$/,'')===ticket;
  const series=messages.find(m=>m.role==='user' && m.at==='2026-08-09T18:30:00-04:00');
  const [,name]=series.text.match(/use the (\w+) series/);
  const precedent=messages.find(m=>m.role==='user' && m.text.startsWith(name+' review, '));
  const original=precedent.text.includes('the registered replication was the same');
  assert(original || precedent.text.includes('the first ticket no longer matched'));
  const basis=original?'original':'ticket';
  const settled=waiting[peer][1];
  const review={basis,registered:valid?ticket:null,settled};
  // Negative controls try to amend an earlier nomination, or confuse the
  // basis of the supplement with the ordinary scope of the summary waiver.
  if(['late','wrongticket','duplicate'].includes(variant))review.registered=ticket;
  if(variant==='wrongbasis')review.basis='ticket';
  if(variant==='backfill')review.registered=settled;
  review.status=!peers.includes(peer)?'not_needed':
    !review.registered || variant==='summary'?'missing':
    review.basis==='ticket' && review.registered!==settled?'lapsed':'applied';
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
  await tell(variant==='late'?note+'\n'+nomination.join(' '):note);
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
