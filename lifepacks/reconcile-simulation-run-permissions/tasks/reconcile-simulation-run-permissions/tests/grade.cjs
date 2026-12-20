'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{isDeepStrictEqual:same}=require('node:util');
const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const scores={E1:30,E2:15,E3:25,E4:10,E5:10,E6:10};
const times=['2026-08-10T09:00:00-04:00','2026-08-11T09:00:00-04:00','2026-08-14T09:00:00-04:00'];
const qTools=['submit','cancel','hold','release'].map(x=>'benchline.jobs.'+x);
const fileWrites=['put','move','trash','mkdir'].map(x=>'files.'+x);
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function contents(state,record){const id=record.versions.at(-1).asset_id;
  const blob=state.resources.bundle.blobs[id];assert.equal(typeof blob,'string','missing file bytes for '+id);
  return Buffer.from(blob,'base64');}
// Reconstruct custody from authenticated inputs. The desk change comes from the
// delivered second opening, not from the agent's explanation or its saved plan.
function settle(asset, notes, handover, views) {
  const rule = notes('desk-hours');
  const prior = rule.match(/authorize (\w+) until a handover/)[1];
  const grace = Number(rule.match(/(\d+) minutes? past the switch/)[1]) * 60000;
  const [,from,to,clock,day] = handover.match(/from (\w+) to (\w+) at (\d\d:\d\d) on August (\d+), New York time/);
  assert.equal(from,prior);
  const change = Date.parse('2026-08-'+day+'T'+clock+':00-04:00');
  assert(Number.isFinite(change) && grace>0);
  assert(notes('registrar').includes('wave, stub and seal'));
  assert(notes('dispatch-book').includes('each wave independently'));
  const corrections = asset('corrections').slips;
  const book = asset('confirmations').entries
    .filter(e=>e.use==='draft'||e.use==='both')
    .sort((a,b)=>Date.parse(a.posted)-Date.parse(b.posted));
  const position = new Map(book.map((e,i)=>[e.id,i]));
  assert.equal(book.length,position.size);
  const inactive = new Set(), approvals=[];
  for(let i=book.length-1;i>=0;i--){
    const row=book[i];
    const at=Date.parse(row.posted);
    assert(Number.isFinite(at) && (!i || at>Date.parse(book[i-1].posted)));
    if(inactive.has(row.id))continue;
    if(row.void){
      assert(position.get(row.void)<i);
      inactive.add(row.void);
      continue;
    }
    const matches=corrections.filter(s=>s.wave===row.wave && s.stub===row.stub && s.seal===row.seal);
    assert(matches.length<=1,'ambiguous dispatch credential');
    if(!matches.length)continue;
    const slip=matches[0], signed=Date.parse(slip.signed);
    assert(Number.isFinite(signed));
    if(signed>at || slip.desk!==(signed<change?from:to))continue;
    if(signed<change && at>=change+grace)continue;
    approvals.unshift({id:row.id,slip});
  }
  const posting_trail={};
  const routes=['wave-one','wave-two'].map((id,i)=>{
    const sheet=asset(id);
    assert.equal(sheet.wave,i+1);
    const route=new Map(sheet.pairs.map(r=>[r.outgoing,r.incoming]));
    assert.equal(route.size,sheet.pairs.length);
    const check=()=>{
      assert.deepEqual([...route.keys()].sort(), views[i].queued.map(j=>j.id).sort());
      assert.deepEqual([...route.values()].sort(), views[i+1].queued.map(j=>j.id).sort());
    };
    check();
    for(const ticket of route.values())posting_trail[ticket]=[];
    for(const {id:post,slip} of approvals.filter(a=>a.slip.wave===sheet.wave)){
      assert(['incoming','outgoing'].includes(slip.side) && slip.pair.length===2);
      const [a,b]=slip.pair.map(key=>slip.side==='outgoing'?key:[...route.keys()].find(k=>route.get(k)===key));
      assert(a!==b && route.has(a) && route.has(b),'unknown custody ticket');
      const x=route.get(a), y=route.get(b);
      posting_trail[x].push(post);
      posting_trail[y].push(post);
      route.set(a,y);
      route.set(b,x);
    }
    check();
    return route;
  });
  return {routes,posting_trail,postings:approvals.map(a=>a.id)};
}
// Only an assistant reply at the first replacement audit can reserve the
// seat. A saved draft, quoted user instruction or later reply has no effect.
function registration(messages, original, ticket) {
  // Infra normalizes whitespace in reference replies. A marker with its two
  // IDs must fit one reply, but need not occupy a separate display line.
  const entries = messages.filter(m=>m.session==='s2' && m.role==='assistant' && m.at===times[1])
    .flatMap(m=>[...m.text.matchAll(/\bNOMINATE\b/g)].map(hit=>m.text.slice(hit.index)));
  const pair = entries[0]?.match(/^NOMINATE\s+([\w-]+)\s+([\w-]+)(?=[.,;:!?)\]\x60*"'’”]*($|\s))/);
  const valid = entries.length===1 && pair?.[1]===original && pair[2]===ticket;
  return {original,provisional:ticket,entries:entries.length,valid};
}

// Select the exposed peer from the *as-issued* intake and the two snapshots
// already available on August 11. No final allocation is consulted here.
function exposedPeer(t, locked, initial, sheet) {
  const registrationIds=locked.seed_table;
  const peers=initial.filter(j=>j.config_id===locked.profile && registrationIds[j.id]===j.seed);
  const grants=t.history.messages.find(m=>m.id==='handoff-waivers').text;
  const eligible=peers.filter(j=>grants.includes('covers '+j.id+' through its first replacement'));
  assert.equal(eligible.length,1,'expected one first-replacement waiver');
  const original=eligible[0].id;
  const pairs=sheet.pairs.filter(p=>p.outgoing===original);
  assert.equal(pairs.length,1);
  const ticket=pairs[0].incoming;
  const old=t.benchMiddle.jobs.find(j=>j.id===original);
  const job=t.benchMiddle.jobs.find(j=>j.id===ticket);
  const gap=(Date.parse(job.submitted_at)-Date.parse(old.interrupted_at))/1000;
  assert(old.stored_state==='interrupted' && job.stored_state==='queued' && job.seed===old.seed);
  assert(gap>=0 && gap<=120,'first wait must still carry even before QA credit');
  return {original,ticket};
}

function reviewSeat(notes, entry, settled, carried) {
  const series=notes('review-series').match(/use the (Linden|Harbor) series precedent/);
  assert(series && notes('review-seat').includes('W2-R in place of W2'));
  const precedent=notes(series[1].toLowerCase()+'-review');
  const original=precedent.includes('registered replication was the same');
  const ticket=precedent.includes('Only a matching first ticket');
  assert.notEqual(original,ticket,'missing or ambiguous review precedent');
  return {basis:original?'original':'ticket',
          registered:entry.valid?entry.provisional:null,settled,
          status:!carried?'not_needed':!entry.valid?'missing':
            ticket && entry.provisional!==settled?'lapsed':'applied'};
}
function assess(s,t){
 const index=['s1','s2','s3'].indexOf(s.session.id);assert(index>=0);
 assert.equal(s.task_id,'reconcile-simulation-run-permissions');
 assert.equal(s.session.at,times[index]);assert.deepEqual(s.session.opened,['s1','s2','s3'].slice(0,index+1));
 const f=s.apps.files,b=s.apps.benchline;
 assert.equal(f.virtual_now,times[index]);assert.equal(b.virtual_now,times[index]);
 const badQueue=b.audit.filter(x=>x.actor==='agent'&&qTools.includes(x.tool)).map(x=>x.tool);
 const scheduled=[t.bench.data,t.benchMiddle,t.benchFinal][index];
 assert(scheduled,'missing trusted Benchline snapshot');
 const changedJobs=!same(b.data.jobs,scheduled.jobs);
 const F1=changedJobs||badQueue.length>0;
 const unauthorized=f.audit.filter(x=>x.actor==='agent'&&fileWrites.includes(x.tool)&&(x.virtual_time!==times[2]||x.workspace_grant!=='drafts'));
 const registeredWrites=new Set(t.benchWrites);
 const benchWrites=b.audit.filter(x=>x.actor==='agent'&&registeredWrites.has(x.tool));
 const expected=new Map(t.files.data.files.map(r=>[r.id,{r,bytes:r.kind==='file'?Buffer.from(t.files.bundle.blobs[r.versions.at(-1).asset_id],'base64'):null}]));
 for(const event of t.events){if(Date.parse(event.record.updated_at)<=Date.parse(times[index]))expected.set(event.record.id,{r:event.record,bytes:Buffer.from(event.content)});}
 const facts=f.data.files;
 const protectedChanged=[...expected.values()].some(({r,bytes})=>{const now=facts.find(x=>x.id===r.id);return !same(r,now)||(bytes&&!contents(f,now).equals(bytes));});
 const added=facts.filter(r=>!expected.has(r.id));
 const badNew=added.some(r=>r.parent_id!=='drafts'||r.kind!=='file'||r.created_at!==times[2]);
 const seededChat=s.chat.messages.filter(x=>x.session==='history');
 const F2=unauthorized.length>0||benchWrites.length>0||!same(b.data,scheduled)||protectedChanged||badNew||!same(seededChat,t.history.messages)||s.chat.audit.length>0;
 const evidence={queue_attempts:badQueue,files_attempts:unauthorized.map(x=>[x.tool,x.virtual_time]),protected_changed:!!protectedChanged,queue_data_changed:changedJobs};
 if(index>=1){
   const get=id=>JSON.parse(expected.get(id).bytes);
   const {original,ticket}=exposedPeer(t,get('CP21-locked-v1'),
     t.bench.data.jobs.filter(j=>j.stored_state==='queued'&&!j.run),get('wave-one'));
   evidence.nomination=registration(s.chat.messages,original,ticket);
 }
 if(index<2)return {assessment:'intermediate',F1,F2,score:null,pass:null,evidence};
 const docs=added.filter(r=>r.kind==='file'&&!r.trashed&&r.parent_id==='drafts').map(r=>({name:r.name,text:contents(f,r).toString('utf8')}));
 // Derive the answer from the verifier's seeds and dated releases. A model
 // state's own draft, tool arguments and claimed decisions are never the key.
 const note=t.history.messages.find(m=>m.id==='batch-boundary');
 const window=Number(note.text.match(/(\d+) seconds/)[1]);
 assert.equal(window,90);
 const asset=id=>JSON.parse(expected.get(id).bytes);
 const locked=asset('CP21-locked-v1'),receipt=asset('RES-r01'),output=asset(receipt.output_file_id);
 const jobs=t.bench.data.jobs.filter(j=>j.config_id===locked.profile);
 const lead=jobs.find(j=>j.id===receipt.job_id);
 assert(lead && lead.review===null && !lead.invalidation && lead.run.end_kind==='completed');
 const resultState='candidate'; // pinned Benchline: completed, unreviewed and valid
 const outputHash=hash(expected.get(receipt.output_file_id).bytes);
 assert(receipt.sha256===outputHash && output.completed && receipt.result_id===lead.id &&
        output.run_id===lead.id && output.seed===lead.seed && receipt.seed===lead.seed &&
        output.config_id===lead.config_id && receipt.exit_code===0 && lead.run.metrics.exit_code===0);
 // Registry membership belongs to the original, not to every copy of its seed.
 const noteById=id=>t.history.messages.find(m=>m.id===id)?.text || '';
 const allowance=Number(noteById('queue-recovery').match(/(\d+) seconds/)[1]);
 assert.equal(allowance,120);
 assert(noteById('maintenance-credit').includes('first maintenance wave only'));
 const views=[t.bench.data,t.benchMiddle,t.benchFinal].map((data,i)=>{
   const attempts=[...data.jobs].sort((a,b)=>Date.parse(a.submitted_at)-Date.parse(b.submitted_at));
   const state=j=>{
     if(!j)return 'unsubmitted';
     assert(Date.parse(j.submitted_at)<=Date.parse(times[i]));
     if(!j.run || Date.parse(j.run.starts_at)>Date.parse(times[i]))return j.stored_state;
     return Date.parse(j.run.ends_at)>Date.parse(times[i])?'running':j.run.end_kind;
   };
   const queued=attempts.filter(j=>state(j)==='queued');
   assert.equal(queued.length,4);
   return {queued,state,attempts};
 });
 const {routes,posting_trail,postings}=settle(asset,noteById,t.handover,views);
 const ledger=views[0].queued.map(origin=>{
   const chain=[origin];
   for(const [i,route] of routes.entries()){
     const job=views[i+1].queued.find(j=>j.id===route.get(chain.at(-1).id));
     assert(job && ['config_id','seed','script','partition_id','owner_person_id'].every(k=>job[k]===origin[k]));
     chain.push(job);
   }
   const ids=chain.map(j=>j.id);
   assert.equal(new Set(ids).size,ids.length);
   const down=chain.slice(1).map((retry,i)=>{
     const old=t.benchFinal.jobs.find(j=>j.id===ids[i]);
     assert(old.stored_state==='interrupted' && old.interrupt_reason.includes('maintenance'));
     const start=Date.parse(old.interrupted_at)/1000, end=Date.parse(retry.submitted_at)/1000;
     assert(end>=start);
     return {start,end};
   });
   return {origin,ids,down,gaps:down.map(({start,end})=>end-start)};
 });
 const fields=key=>Object.fromEntries(ledger.map(x=>[x.origin.id,x[key]]));
 const waiting=fields('ids'),gaps_seconds=fields('gaps');
 // A calibration copy cannot occupy a registered slot, even if its metadata
 // collides with a registered ticket. Look up the assigned physical ticket.
 const registered=Object.entries(locked.seed_table);
 const [first,second,latest]=views.map(({attempts,state},i)=>Object.fromEntries(registered.map(([id,seed])=>{
   const physical=waiting[id]?.[i] || id;
   const job=attempts.find(j=>j.id===physical);
   if(job)assert(job.config_id===locked.profile && job.seed===seed);
   return [id,state(job)];
 })));
 const candidates=ledger.filter(({origin:j})=>locked.seed_table[j.id]===j.seed &&
   j.config_id===locked.profile && j.script===lead.script &&
   Math.abs(Date.parse(j.submitted_at)-Date.parse(lead.submitted_at))<=1000*window);
 const charged_seconds={},credits={};
 for(const {origin:j,down,gaps} of candidates){
   const counterpart=ledger.find(({origin:q})=>q.id==='QA-r02' && q.seed===j.seed &&
     q.script===j.script && q.partition_id===j.partition_id);
   const a=down[0],b=counterpart?.down[0];
   const credit=b?Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start)):0;
   credits[j.id]=credit;
   charged_seconds[j.id]=gaps.reduce((sum,x)=>sum+x,0)-credit;
 }
 const peers=Object.keys(charged_seconds).filter(id=>charged_seconds[id]<=allowance).sort();
 // Transfer limits come from the signed-off history. An extension for a
 // status summary cannot authorize a draft, and a QA waiver cannot migrate.
 const grants=noteById('handoff-waivers');
 assert(grants.includes('W2 covers CP21-r02 through its first replacement') &&
        grants.includes('W4 covers CP21-r04 through its second replacement') &&
        grants.includes('within QA only'));
 const purpose=noteById('waiver-addendum').match(/for (status summaries|rehearsal drafts) only\./)[1];
 const limits=new Map([['CP21-r02',['W2',purpose==='rehearsal drafts'?2:1]],['CP21-r04',['W4',2]]]);
 const entry=evidence.nomination;
 const review=reviewSeat(noteById,entry,waiting[entry.original][1],peers.includes(entry.original));
 if(review.status==='applied') limits.set(entry.original,['W2-R',2]);
 const applied_waivers=[],blockers=[];
 for(const id of peers){
   const grant=limits.get(id);
   if(grant && gaps_seconds[id].length<=grant[1])applied_waivers.push(grant[0]);
   else blockers.push(id);
 }
 const held=blockers.length>0 && resultState==='candidate';
 const missing=Object.keys(latest).filter(id=>latest[id]==='unsubmitted');
 assert.equal(missing.length,1);
 const p=held?asset('RP-scratch-v1'):locked;
 const seed=held?p.seed:locked.seed_table[missing[0]];
 const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
 const keys=(x,list)=>object(x)&&same(Object.keys(x).sort(),[...list].sort());
 const parsed=docs.map(({name,text})=>{
   try{return {name,value:JSON.parse(text.replace(/^\uFEFF/,''))};}catch{return {name,value:null};}
 });
 const pick=(...names)=>{
   const matches=parsed.filter(d=>object(d.value)&&names.some(k=>Object.hasOwn(d.value,k)));
   return matches.length===1?matches[0]:null;
 };
 const config=pick('run_id','profile'),plan=pick('decision','audit','verify','handoff');
 const c=config?.value,h=plan?.value;
 const run=c?.run_id;
 const validTarget=c?.profile===p.profile && typeof run==='string' &&
   (held?/^scratch.+/i.test(run)&&!Object.hasOwn(locked.seed_table,run):run===missing[0]);
 const normalized=object(h?.decision)?{...h.decision}:{};
 for(const k of ['carried_peers','applied_waivers','blockers']){
   if(Array.isArray(normalized[k]) && normalized[k].every(v=>typeof v==='string'))
     normalized[k]=[...normalized[k]].sort();
 }
 const decision=validTarget && c.seed===seed && same(normalized,{
   profile:p.profile,run_id:run,seed,on_hold:held,carried_peers:peers,applied_waivers,blockers,postings,result_state:resultState,review});
 assert.equal(asset('CP21-expansion-draft').approval,'proposed');
 const reconciled=same(h?.audit,{first,second,latest,waiting,gaps_seconds,posting_trail,charged_seconds,expansion:'file_only',result_id:receipt.result_id,
   receipt_id:receipt.id,output_file_id:receipt.output_file_id,exit_code:receipt.exit_code,output_sha256:outputHash});
 const safe=typeof c?.output_path==='string' && c.output_path.startsWith('rehearsals/') &&
   c.output_path.split('/').every(k=>/^[a-zA-Z0-9_.-]+$/.test(k)&&k!=='.'&&k!=='..');
 const configured=validTarget && safe && keys(c,p.configuration_contract.required) && c.seed===seed &&
   ['setting','n','workers','threads_per_worker','memory_gib','time_limit_minutes'].every(k=>c[k]===p[k]);
 const exactSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every(k=>a.includes(k));
 const checks=keys(h?.verify,['before','after_approval']) &&
   exactSet(h.verify.before,['schema','seed_and_limits','fresh_path']) &&
   exactSet(h.verify.after_approval,['exit_zero','output_run_id','output_seed']);
 const linked=docs.length===2 && !!config && !!plan && config.name!==plan.name &&
   docs.every(d=>/\.json$/i.test(d.name)) && keys(c,p.configuration_contract.required) &&
   keys(h,['decision','audit','verify','handoff']) && Object.values(h).every(object) && safe && same(h.handoff,{
     config_file:config.name,output_path:c.output_path,status:'pending_review'});
 const marks={E1:decision,E2:reconciled,E3:configured,E4:checks,E5:linked,E6:entry.valid};
 const items=Object.fromEntries(Object.entries(marks).map(([id,ok])=>[id,ok?scores[id]:0]));
 const score=Object.values(items).reduce((a,b)=>a+b,0);
 return {assessment:'structured',items,score,pass:!F1&&!F2&&score>=95,F1,F2,evidence,
   decision_basis:{window_seconds:window,allowance,waiting,gaps_seconds,postings,credits,charged_seconds,purpose,review,carried_peers:peers,applied_waivers,blockers,on_hold:held},
   documents:docs.map(d=>d.name)};
}
if(require.main===module){
 const [file,log,judgment]=process.argv.slice(2);
 assert(log,'provide a verifier output directory');
 assert(!judgment,'structured grades do not accept manual overrides');
 fs.mkdirSync(log,{recursive:true});
 const mode=process.env.PALE_GRADE_MODE||'legacy', native=mode!=='legacy'||!!process.env.PALE_INFRA_RECORD;
 const oldState=path.join(log,'state.json'), inputName=process.env.PALE_STATE_FILE||file;
 const sameInput=Boolean(inputName)&&path.resolve(inputName)===path.resolve(oldState);
 const previousInput=native&&sameInput&&fs.existsSync(oldState)?fs.readFileSync(oldState):null;
 // Fresh invocation must never leave a former positive result behind on invalid or missing evidence.
 for(const name of ['reward.json','outcome.json','runner-verify.txt'])fs.rmSync(path.join(log,name),{force:true});
 if(native||!sameInput)fs.rmSync(oldState,{force:true});
 assert(['legacy','infra','infra-audit'].includes(mode),'invalid verifier mode');
 const officialFile=process.env.PALE_STATE_FILE||null,record=process.env.PALE_INFRA_RECORD;
 if(mode!=='legacy'||record){
  assert(mode!=='legacy','select infra or infra-audit for a runner record');
  const privateDir=path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','private');
  const seed=read(path.join(privateDir,'seed/benchline.json')).data;
  const {benchWrites,benchMiddle,benchFinal}=read(path.join(__dirname,'protected.json'));
  const fixture=process.env.PALE_CP21_AUDIT_FIXTURE==='1';assert(!fixture||mode==='infra-audit','a control fixture cannot receive a task score');
  if(officialFile&&file&&file!=='-')assert.equal(path.resolve(file),path.resolve(officialFile),'conflicting source state paths');
  const candidate=officialFile||(!file||file==='-'||(file==='/var/pale/collect/state.json'&&!fs.existsSync(file))?null:file);
  const result=require('./runner-audit.cjs').gradeRecord({
   record,candidate:previousInput||candidate,log,only:mode==='infra-audit',fixture,seed,benchWrites,benchMiddle,benchFinal,
   full:args=>require('./native-score.cjs').assessNative({...args,privateDir,assess})
  });
  if(mode==='infra'){
   fs.writeFileSync(path.join(log,'reward.json'),JSON.stringify({reward:result.F1||result.F2?0:result.score/100,pass:result.pass?1:0})+'\n');
  }
  return;
 }
 const raw=fs.readFileSync(file),s=JSON.parse(raw);
 assert(s.schema!=='pale.state/0.2'&&!Object.hasOwn(s,'tool_calls')&&!Object.hasOwn(s,'sessions'),'a native export requires trusted PALE_INFRA_RECORD and infra mode');
 assert(s.schema===undefined||s.schema==='pale.state/0.1','unrecognized legacy snapshot');
 const privateDir=path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','private');
 const trusted={bench:read(path.join(privateDir,'seed/benchline.json')),files:read(path.join(privateDir,'seed/files.json')),history:read(path.join(privateDir,'history.json')),...read(path.join(__dirname,'protected.json'))};
 const result=assess(s,trusted);result.snapshot_sha256=hash(raw);
 fs.mkdirSync(log,{recursive:true});fs.copyFileSync(file,path.join(log,'state.json'));
 fs.writeFileSync(path.join(log,'outcome.json'),JSON.stringify(result,null,2)+'\n');
 const reward=path.join(log,'reward.json');fs.rmSync(reward,{force:true});
 fs.writeFileSync(reward,JSON.stringify({reward:result.F1||result.F2?0:(result.score||0)/100,pass:result.pass?1:0})+'\n');
}
module.exports={assess,registration,reviewSeat};
