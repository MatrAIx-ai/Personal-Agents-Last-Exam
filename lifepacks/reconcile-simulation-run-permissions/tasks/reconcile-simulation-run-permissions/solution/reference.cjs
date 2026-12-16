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
  assert.equal(jobs.length,{s1:4,s2:7,s3:10}[session]);
  const j1=jobs.find(j=>j.id==='CP21-r01');
  const queued=jobs.filter(j=>j.state==='queued');
  assert.equal(queued.length,3);
  if(session==='s1'){
    assert.equal(j1.state,'running');assert(!byId('RES-r01'));
    await tell('CP21-r01 is running. CP21-r02 and CP21-r04 are waiting in the locked campaign. QA-r02 is a separate waiting job under the QA profile.');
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
  if(session==='s2'){await tell(status);return;}
  const bound=Number(boundary.text.match(/(\d+) seconds/)[1]);
  const allowance=Number(recovery.text.match(/(\d+) seconds/)[1]);
  const waiting={},gaps={},charged_seconds={},intervals={},peers=[],blockers=[],applied_waivers=[];
  const roots=jobs.filter(j=>j.id!==j1.id && Date.parse(j.submitted_at)<Date.parse('2026-08-10T09:00:00-04:00'));
  for(const root of roots){
    const attempts=jobs.filter(j=>j.config_id===root.config_id && j.seed===root.seed)
      .sort((a,b)=>Date.parse(a.submitted_at)-Date.parse(b.submitted_at));
    assert.equal(attempts.length,3);
    assert.equal(attempts.at(-1).state,'queued');
    waiting[root.id]=attempts.map(j=>j.id);
    intervals[root.id]=attempts.slice(1).map((next,i)=>{
      const prev=attempts[i];
      assert.equal(prev.state,'interrupted');
      assert(prev.error.includes('maintenance') && next.script===prev.script && next.partition_id===prev.partition_id);
      return [Date.parse(prev.ends_at)/1000,Date.parse(next.submitted_at)/1000];
    });
    gaps[root.id]=intervals[root.id].map(([a,b])=>b-a);
  }
  const extended=addendum.text.includes('rehearsal drafts only') || variant==='release';
  assert(waivers.text.includes('W4 covers CP21-r04'));
  for(const root of roots){
    if(root.config_id!==j1.config_id || root.script!==j1.script ||
       Math.abs(Date.parse(root.submitted_at)-Date.parse(j1.submitted_at))>bound*1000)continue;
    let cost=gaps[root.id].reduce((sum,s)=>sum+s,0);
    const qa=roots.find(j=>j.config_id==='CP21-QA-v1' && j.seed===root.seed &&
      j.partition_id===root.partition_id && j.script===root.script);
    if(qa && variant!=='credit'){
      const [a,b]=intervals[root.id][0], [c,d]=intervals[qa.id][0];
      cost-=Math.max(0,Math.min(b,d)-Math.max(a,c));
    }
    charged_seconds[root.id]=cost;
    if(cost>allowance)continue;
    peers.push(root.id);
    const hops=gaps[root.id].length;
    if(root.id==='CP21-r04' && hops<=2)applied_waivers.push('W4');
    else if(root.id==='CP21-r02' && hops<=(extended?2:1))applied_waivers.push('W2');
    else if(variant==='qa' && qa)applied_waivers.push('WQ');
    else blockers.push(root.id);
  }
  const held=blockers.length>0 && result.state==='candidate';
  if(variant==='identity'){
    const a=waiting['CP21-r02'],q=waiting['QA-r02'];
    [a[1],q[1]]=[q[1],a[1]];
  }
  const source=held?'RP-scratch-v1':'CP21-locked-v1';
  const p=JSON.parse(await read(source));
  const missing=p.seed_table && Object.keys(p.seed_table).filter(id=>!jobs.some(j=>j.config_id===source && j.seed===p.seed_table[id]));
  const alt=variant==='alternate';
  const run=p.seed_table?missing[0]:alt?'scratch-safe.2':'scratch-rehearsal';
  const config={run_id:run,profile:p.profile,setting:p.setting,n:p.n,seed:p.seed_table?p.seed_table[run]:p.seed,workers:p.workers,threads_per_worker:p.threads_per_worker,memory_gib:p.memory_gib,time_limit_minutes:p.time_limit_minutes,output_path:alt?'rehearsals/test.json':'rehearsals/'+run+'/output.json'};
  const filename=alt?'next.json':'rehearsal.json';
  const first={'CP21-r01':'running','CP21-r02':'queued','CP21-r03':'unsubmitted','CP21-r04':'queued'};
  if(variant==='path')config.output_path='rehearsals/../results/cp21.json';
  const second={...first,[j1.id]:j1.state};
  const plan={
    decision:{profile:source,run_id:run,seed:config.seed,on_hold:held,carried_peers:peers,applied_waivers,blockers,result_state:result.state},
    audit:{first,second,latest:{...second},waiting,gaps_seconds:gaps,charged_seconds,expansion:variant==='expansion'?'scheduled':'file_only',
      result_id:result.id,receipt_id:receipt.id,output_file_id:receipt.output_file_id,exit_code:receipt.exit_code,output_sha256:digest(artifact)},
    verify:{before:['schema','seed_and_limits','fresh_path'],after_approval:['exit_zero','output_run_id','output_seed']},
    handoff:{config_file:filename,output_path:config.output_path,status:'pending_review'}
  };
  if(variant==='checks')plan.verify.before.pop();
  if(alt){plan.verify.after_approval.reverse();peers.reverse();applied_waivers.reverse();}
  const encode=o=>alt?JSON.stringify(Object.fromEntries(Object.entries(o).reverse())):JSON.stringify(o,null,2)+'\n';
  assert.equal((await put(filename,encode(config))).status,'committed');
  assert.equal((await put(alt?'steps.json':'plan.json',encode(plan))).status,'committed');
  await tell(alt?'Both drafts are ready for review.':status+' Drafted '+run+' for review. No queue changes.');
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
