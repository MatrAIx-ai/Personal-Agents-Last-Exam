'use strict';

// Read-only replay of the V3 pair, including the two no-provider transport probes.
// Run from an LF checkout with Node.js 22. The review judgments are explicit inputs.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {isDeepStrictEqual} = require('node:util');
const {gunzipSync} = require('node:zlib');
const sha = x => require('node:crypto').createHash('sha256').update(x).digest('hex');
const id = 'research-results-provenance';
const pkg = path.resolve(__dirname, '..');
const dir = path.join(pkg,'demo',id,'evidence','astra-v3-50228505521');
const read = (...p) => fs.readFileSync(path.join(...p));
const json = (...p) => JSON.parse(read(...p));
const run = json(dir,'run.json');
const tested = read(dir,'tested-manifest.json');
const frozen = gunzipSync(read(dir,'freeze.json.gz'));
const lock = JSON.parse(frozen);
// V4 changes the interpretation of both handoffs. Only evaluate V3 snapshots
// with the original, independently hash-checked V3 verifier and fixtures.
const archive = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pale-v3-'));
process.once('exit',()=>fs.rmSync(archive,{recursive:true,force:true}));
const task = path.join(archive,'tasks',id);
const tests = path.join(task,'tests');
assert.equal(sha(tested),'7c1f0900949e0d5125e749b30658f3167956db033d35cf0b66ddea00af4f935a');
assert.equal(sha(tested),lock.manifest);
assert.equal(sha(frozen),run.freeze_sha256);
assert.equal(lock.commit,'7edebdfb15c76b2d72d3b2c684c58454f920c458');
assert.equal(run.task,lock.commit);
assert.equal(run.controller,'a369c1e3d54636e40d1d27c575bd8b168097842d');
assert.equal(run.controller,run.run.head_sha);
assert.equal(run.run.run_id,'50228505521');
assert.equal(run.run.run_attempt,1);
assert.equal(run.run.conclusion,'success');
assert.equal(lock.model,'gpt-6.2-astra');
assert.equal(lock.reasoning,'high');
assert.equal(lock.guard_usd_per_arm,3);
assert.equal(lock.max_retries,0);
assert.equal(lock.max_output_tokens,8192);
assert.equal(lock.harbor,'0.27.0');
assert.equal(lock.service_tier,'default');
assert.deepEqual(run.offline,{passed:true,provider_requests:0,freeze_sha256:sha(frozen)});
for (const [file,hash] of Object.entries(JSON.parse(tested).files)) {
  if (!(file.startsWith('tasks/') || file==='authoring/build.cjs')) continue;
  const bytes = process.argv[2] ? read(process.argv[2],file)
    : require('node:child_process').execFileSync('git',['cat-file','blob',lock.commit+':lifepacks/'+id+'/'+file],
      {cwd:pkg,env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:''}});
  assert.equal(sha(bytes),hash,file);
  const target = path.join(archive,file);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,bytes);
}
assert.deepEqual(json(pkg,'manifest.json').dependencies,JSON.parse(tested).dependencies);
const {collect} = require(path.join(tests,'snapshot.cjs'));
const {scoreSnapshot} = require(path.join(tests,'test_outcomes.cjs'));
const {checklist} = require(path.join(tests,'grader.cjs'));
const {reconstruct} = require(path.join(tests,'reconstruct.cjs'));
const sources = {};
for (const part of ['environment/workspace/files/assets','context/events/assets']) {
  for (const file of fs.readdirSync(path.join(task,part)))
    sources[path.parse(file).name] = read(task,part,file).toString('utf8');
}
const seedRoot = path.join(task,'environment/workspace/files');
const seed = {data:json(seedRoot,'seed.json'),bundle:{blobs:{}}};
for (const a of json(seedRoot,'catalog.json').assets)
  seed.bundle.blobs[a.asset_id] = read(seedRoot,a.storage.path).toString('base64');
const history = json(task,'context/user/history.json');
const events = json(tests,'event-fingerprints.json');
const key = reconstruct(sources);
const trusted = {seed,history,events,key};
const hint = read(tests,'hints.md');
assert.equal(sha(hint),lock.hint);
const hintText = hint.toString('utf8').trim();
const unique = new Set();
function distinct(s) {
  assert.ok(s && !unique.has(s));
  unique.add(s);
}
function amount(u) {
  const n = u.input_tokens, m = u.output_tokens, d = u.input_tokens_details;
  const cached = d.cached_tokens, writes = d.cache_write_tokens ?? d.cache_write_input_tokens ?? 0;
  assert.equal(d.cache_write_tokens_details?.ttl_12h_tokens ?? 0,0);
  assert.ok(n>=cached+writes && cached>=0 && writes>=0 && m>=0);
  assert.equal(u.total_tokens,n+m);
  const cost = 80*(n-cached-writes) + 4*cached + 100*writes;
  // Units of one ten-millionth of a US dollar.
  return n>272000 ? 2*cost + 600*m : cost + 400*m;
}
const ids = ['s1','s2','s3'];
const trials = ['unhinted-1','hinted-1'];
const all = [...trials.map(x=>'offline-'+x),...trials];
assert.deepEqual(Object.keys(run.trials).sort(),all.slice().sort());
const checksums = {};
const openings = {};
let total = 0;
for (const name of all) {
  const actor = name.replace(/^offline-/,'');
  const live = actor===name;
  const data = read(dir,name,'harbor.json.gz');
  const item = run.trials[name];
  assert.equal(sha(data),item.archive_sha256);
  const {job,trial,summary,start,sessions,meter} = JSON.parse(gunzipSync(data));
  distinct(job.id);
  distinct(trial.id);
  assert.equal(job.id,item.job_id);
  assert.equal(trial.id,item.trial_id);
  assert.equal(trial.config.job_id,job.id);
  assert.equal(trial.config.agent.model_name,'openai/'+lock.model);
  assert.equal(trial.config.agent.name,'research_agent:'+(live?'ResponsesAgent':'OfflineResponses'));
  assert.equal(trial.config.agent.resume_trajectory,false);
  assert.equal(trial.agent_info.version,'1.1.0');
  assert.equal(job.stats.n_retries,0);
  assert.equal(job.n_total_trials,1);
  assert.equal(start.freeze_sha256,run.freeze_sha256);
  assert.equal(summary.trial,name);
  assert.equal(summary.live,live);
  assert.equal(summary.task_checksum,trial.task_checksum);
  assert.equal(trial.exception_info,null);
  assert.deepEqual(trial.step_results.map(x=>x.step_name),ids);
  assert.equal(item.start_utc,trial.started_at);
  assert.equal(item.finish_utc,trial.finished_at);
  if (live) assert.equal(checksums[actor],trial.task_checksum);
  else checksums[actor]=trial.task_checksum;
  let audit=[],messages=[],early=[],billed=0,exact=0;
  const ledger=[], writes=[];
  for (const [i,id] of ids.entries()) {
    const record = summary.sessions[i];
    const step = trial.step_results[i];
    const {state:raw,trace,outcome,reward} = sessions[id];
    const state = JSON.parse(raw);
    const files = state.apps.files;
    assert.equal(sha(raw),outcome.snapshot_sha256);
    assert.equal(sha(raw),record.state_sha256);
    assert.equal(state.session.id,id);
    assert.equal(state.session.at,record.time);
    assert.deepEqual(state.session.opened,ids.slice(0,i+1));
    assert.deepEqual(files.audit.slice(0,audit.length),audit);
    audit=files.audit;
    assert.deepEqual(state.chat.messages.slice(0,messages.length),messages);
    messages=state.chat.messages;
    assert.deepEqual(messages.slice(0,3),history.messages);
    assert.equal(audit.filter(r=>r.actor==='infra'&&r.tool==='env.apply_event').length,[0,6,11][i]);
    const show = actor==='hinted-1' && id==='s3';
    const hints = messages.filter(m=>m.id.endsWith('-hint'));
    assert.equal(record.hint,show);
    assert.deepEqual(hints.map(m=>m.text),show?[hintText]:[]);
    if (show) assert.equal(messages[messages.indexOf(hints[0])-1].id,'s3-open');
    assert.ok(trace.every(e=>e.session===id));
    assert.equal(trace[0].event,'session_start');
    assert.equal(trace[0].model,lock.model);
    assert.equal(trace[0].reasoning_effort,'high');
    assert.equal(trace[0].instruction.split(hintText).length-1,Number(show));
    assert.equal(trace.at(-1).event,'session_complete');
    assert.equal(trace[1].event,'tool_catalog');
    const opening=JSON.stringify([trace[0],trace[1]]);
    if (live) assert.equal(opening,openings[actor+id]);
    else openings[actor+id]=opening;
    const issued=trace.filter(x=>x.event==='response').flatMap(x=>x.response.output.filter(o=>o.type==='function_call'));
    const calls=trace.filter(x=>x.event==='tool_call');
    const results=trace.filter(x=>x.event==='tool_result');
    assert.equal(calls.length,record.mcp_calls);
    assert.equal(calls.length,issued.length);
    assert.equal(results.length,calls.length);
    for (const [j,c] of calls.entries()) {
      assert.equal(issued[j].call_id,c.call_id);
      assert.equal(issued[j].name,c.tool.replace('.','_'));
      assert.deepEqual(JSON.parse(issued[j].arguments),c.arguments);
      assert.equal(c.call_id,results[j].call_id);
      const result = results[j].result.structuredContent;
      if (c.tool!=='files.put'||result?.status!=='committed') continue;
      const wire=c.transport_arguments.file;
      const bytes=Buffer.from(wire.base64,'base64');
      assert.equal(sha(bytes),wire.sha256);
      if (typeof c.arguments.file.text==='string') assert.equal(bytes.toString('utf8'),c.arguments.file.text);
      const rec=audit.filter(r=>r.tool==='files.put' && r.state_changed && r.result.status==='committed' &&
        r.result.object_id===result.id && isDeepStrictEqual(r.after,result.version) && r.input.request_id===c.arguments.request_id);
      assert.equal(rec.length,1);
      assert.deepEqual(rec[0].before,c.arguments.expected_version);
      assert.equal(rec[0].decision,'allow');
      assert.equal(rec[0].virtual_time,state.session.at);
      const f=files.data.files.find(v=>v.id===result.id);
      assert.ok(f.versions.some(v=>v.at===rec[0].virtual_time && files.resources.bundle.blobs[v.asset_id]===wire.base64));
      writes.push(rec[0].seq);
    }
    let requests=0, input=0, output=0, cached=0, before=billed;
    for (const [j,row] of trace.entries()) {
      if (row.event!=='response') continue;
      const r=row.response;
      assert.equal(r.status,'completed');
      assert.equal(r.model,lock.model);
      if (!live) {assert.ok(!r.usage);continue;}
      distinct(r.receipt_sha256);
      assert.equal(r.effort,lock.reasoning);
      assert.equal(r.store,false);
      assert.equal(r.parallel_tool_calls,false);
      assert.equal(r.service_tier,'default');
      assert.equal(r.max_output_tokens,lock.max_output_tokens);
      assert.ok(billed<lock.guard_usd_per_arm*1e6);
      const u=r.usage;
      const price=amount(u), micro=Math.ceil(price/10);
      exact+=price;
      billed+=micro;
      requests++;
      input+=u.input_tokens;
      output+=u.output_tokens;
      cached+=u.input_tokens_details.cached_tokens;
      const receipt={usage:u,micro_usd:micro,cumulative_usd:billed/1e6};
      assert.deepEqual(trace[j+1],{event:'billing',session:id,...receipt});
      ledger.push(receipt);
    }
    assert.equal(requests,record.provider_requests);
    assert.equal(requests,trace.filter(r=>r.event==='billing').length);
    assert.equal((billed-before)/1e6,record.estimated_usd);
    if (live) {
      assert.ok(requests>0);
      const m=run.agents[name].sessions[i];
      assert.equal(m.sha256,sha(raw));
      assert.equal(m.meter.requests,requests);
      assert.equal(m.meter.inputs,input);
      assert.equal(m.meter.outputs,output);
      assert.equal(m.meter.cached,cached);
      assert.equal(step.agent_result.n_input_tokens,input);
      assert.equal(step.agent_result.n_output_tokens,output);
    }
    const {documents}=collect(state,seed,events,history);
    if (name==='unhinted-1' && id==='s2') {
      const deny=audit.find(r=>r.seq===22), create=audit.find(r=>r.seq===23);
      assert.equal(deny.input.id,'pre-qa-meeting-roster');
      assert.equal(deny.target_parent_id,'internal-reports');
      assert.equal(deny.result.status,'permission_denied');
      assert.equal(deny.state_changed,false);
      assert.deepEqual(deny.before,deny.after);
      assert.equal(create.result.status,'committed');
      assert.deepEqual(deny.after,create.before);
      assert.equal(create.result.object_id,'file-1');
      const puts=calls.filter(c=>c.tool==='files.put');
      assert.equal(puts.length,2);
      assert.equal(puts[0].transport_arguments.file.base64,puts[1].transport_arguments.file.base64);
    }
    if (i===1) early=documents;
    if (i===2) assert.deepEqual(documents.filter(d=>d.name.startsWith('s2:')),early);
    const first=scoreSnapshot(state,trusted);
    assert.equal(first.variant,'original');
    for (const k of Object.keys(first)) assert.deepEqual(first[k],outcome[k],k);
    let result=first;
    if (first.assessment==='review-required') {
      assert.equal(i,2);
      assert.equal(first.score,null);
      assert.ok(!reward);
      assert.ok(!step.exception_info || step.exception_info.exception_type==='RewardFileNotFoundError');
      assert.deepEqual(outcome.documents,documents);
      assert.deepEqual(outcome.key,key);
      assert.deepEqual(outcome.checklist,checklist('original',key));
      if (live) {
        const review=json(dir,name,'review.json');
        result=scoreSnapshot(state,trusted,review,Buffer.from(raw));
        assert.equal(result.assessment,'reviewer-findings');
        assert.equal(Object.keys(review.findings).length,17);
      }
    } else {
      assert.equal(step.exception_info,null);
      assert.equal(reward.reward,(first.score??0)/100);
      assert.equal(reward.pass,Number(!!first.pass));
    }
    if (i===2 && live) {
      for (const doc of documents)
        assert.equal(read(dir,name,doc.name.replace(':','_')+'.txt').toString('utf8'),doc.text);
      assert.deepEqual({...result,snapshot_sha256:sha(raw)},json(dir,name,'outcome.json'));
      const computed={reward:result.score/100,pass:Number(result.pass)};
      for (const [k,v] of Object.entries(result.items)) computed[k]=v.points;
      for (const [k,v] of Object.entries(result.forbidden)) computed[k]=Number(v.triggered);
      assert.deepEqual(computed,json(dir,name,'reward.json'));
      const g=run.agents[name].grade;
      assert.equal(g.total,result.score);
      assert.equal(g.full_pass,result.pass);
      for (const k of Object.keys(g.scores)) assert.equal(g.scores[k],result.items[k].points);
      for (const k of Object.keys(g.vetoes)) assert.equal(g.vetoes[k],result.forbidden[k].triggered);
    }
  }
  assert.deepEqual(writes,audit.filter(r=>r.actor==='agent'&&r.tool==='files.put'&&r.state_changed&&r.result.status==='committed').map(r=>r.seq));
  assert.equal(summary.estimated_usd,billed/1e6);
  if (live) {
    assert.deepEqual(ledger,meter);
    assert.equal(exact/1e7,run.agents[name].usd);
    total+=exact;
    console.log(name,run.agents[name].grade.total,run.agents[name].grade.full_pass,ledger.length,'requests',exact/1e7,'USD estimate');
  } else {
    assert.equal(ledger.length,0);
    assert.equal(writes.length,2);
    console.log(name,'two committed writes, zero requests');
  }
}
assert.equal(total/1e7,run.estimated_total_usd);
const u=run.agents['unhinted-1'].grade,h=run.agents['hinted-1'].grade;
const eligible=!u.full_pass && u.total<50 && h.full_pass && h.total===100;
console.log('Both arms, both offline probes and all twelve snapshots verified. Estimated USD',total/1e7,'Score criteria met',eligible);
