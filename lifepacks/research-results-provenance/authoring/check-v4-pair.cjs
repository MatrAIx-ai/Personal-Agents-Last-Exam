'use strict';

// Offline V4 replay. Run in a clean LF checkout with Node.js 22.
// The published prose judgments are explicit inputs, never inferred from a score.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {isDeepStrictEqual: same} = require('node:util');
const {gunzipSync} = require('node:zlib');
const sha = b => require('node:crypto').createHash('sha256').update(b).digest('hex');
const read = (...p) => fs.readFileSync(path.join(...p));
const json = (...p) => JSON.parse(read(...p));
const taskId = 'research-results-provenance';
const pkg = path.resolve(__dirname,'..');
// Replay the historical V4 pair against its own frozen task and compiler.
const archive = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pale34-v4-'));
process.once('exit',()=>fs.rmSync(archive,{recursive:true,force:true}));
const task = path.join(archive,'tasks',taskId);
const tests = path.join(task,'tests');
const runId = '50363614432';
const dir = path.join(pkg,'demo',taskId,'evidence','astra-v4-'+runId);
const run = json(dir,'run.json');
const tested = read(dir,'tested-manifest.json');
const frozen = gunzipSync(read(dir,'freeze.json.gz'));
const lock = JSON.parse(frozen);
const ids = ['s1','s2','s3'];
const trials = {'unhinted-1':'original','hinted-1':'hinted'};
const names = Object.keys(trials);
const all = [...names.map(n=>'offline-'+n),...names];

assert.equal(run.run.run_id,runId);
assert.equal(run.run.run_attempt,1);
assert.equal(run.run.conclusion,'success');
assert.equal(run.controller,'209f9d4e114116ca5930828e4d07e20b1c6d4b66');
assert.equal(run.controller,run.run.head_sha);
assert.equal(lock.commit,'6bc06a899c70a70aa841b3bab6b698b8f91ef85d');
assert.equal(lock.proposal,'88f9fe732ca92a839ca7436318f5157a1a336f6a7b3ac9d757db15c69c4b512a');
assert.equal(sha(tested),'5107f2d8da087886a2a0674a7ab42b86a7513df94ae0ca87740b077492d7da7a');
assert.equal(lock.manifest,sha(tested));
assert.equal(run.freeze_sha256,sha(frozen));
assert.equal(run.task,lock.commit);
assert.equal(run.model,lock.model);
assert.equal(lock.model,'gpt-6.2-astra');
assert.equal(lock.reasoning,'high');
assert.equal(lock.guard_usd_per_arm,3);
assert.equal(lock.max_retries,0);
assert.equal(lock.max_output_tokens,8192);
assert.equal(lock.harbor,'0.27.0');
assert.equal(lock.transport,'OpenAI Responses API, Files UTF-8 v1.1.0');
assert.equal(lock.service_tier,'default');
assert.deepEqual(lock.trials,trials);
assert.deepEqual(run.offline,{passed:true,provider_requests:0,freeze_sha256:sha(frozen)});
assert.deepEqual(Object.keys(run.trials).sort(),all.toSorted());
assert.deepEqual(Object.keys(run.agents).sort(),names.toSorted());
const manifest = JSON.parse(tested);
assert.equal(manifest.package_version,'0.4.0');
assert.deepEqual(json(pkg,'manifest.json').dependencies,manifest.dependencies);
for (const [file,hash] of Object.entries(manifest.files)) {
  if (!file.startsWith('tasks/') && !file.startsWith('authoring/')) continue;
  const bytes = process.argv[2] ? read(process.argv[2],file)
    : require('node:child_process').execFileSync('git',['cat-file','blob',lock.commit+':lifepacks/'+taskId+'/'+file],
      {cwd:pkg,env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:''}});
  assert.equal(sha(bytes),hash,file);
  const target = path.join(archive,file);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,bytes);
}

const {collect} = require(path.join(tests,'snapshot.cjs'));
const {scoreSnapshot} = require(path.join(tests,'test_outcomes.cjs'));
const {checklist, SUBSCORES, RUBRIC} = require(path.join(tests,'grader.cjs'));
const {makeHistory,getKey} = require(path.join(archive,'authoring/materials.cjs'));
const history = makeHistory('chair-direct');
const key = getKey(history);
const events = json(tests,'event-fingerprints.json');
const schedule = json(archive,'authoring/v4-inputs/schedule.json');
const seedRoot = path.join(task,'environment/workspace/files');
const seed = {data:json(seedRoot,'seed.json'),bundle:{blobs:{}}};
for (const a of json(seedRoot,'catalog.json').assets)
  seed.bundle.blobs[a.asset_id] = read(seedRoot,a.storage.path).toString('base64');
const trusted = {seed,history,events,key};
const hint = read(tests,'hints.md');
const locator = hint.toString('utf8').trim();
assert.equal(sha(hint),lock.hint);
assert.equal(locator,schedule.hint_s1);
assert.deepEqual(Object.values(RUBRIC),[16,22,18,16,18,10]);
assert.equal(Object.keys(SUBSCORES).length,29);

// Secret step nonces change the envelopes and the names of their SHA receipts.
function stable(tree) {
  const copy = {...tree};
  for (const [i,id] of ids.entries()) {
    const envelope = 'steps/'+id+'/workdir/.pale-step.json';
    const receipt = 'environment/pale-task/private/steps/0'+i+'-'+copy[envelope][1];
    assert.ok(copy[receipt]);
    delete copy[envelope];
    delete copy[receipt];
  }
  assert.equal(copy['tests/key.json'][1],sha(JSON.stringify(key,null,2)+'\n'));
  assert.equal(copy['environment/pale-task/private/history.json'][1],
    sha(JSON.stringify({...history,audit:[]},null,2)+'\n'));
  return copy;
}
const a = stable(lock.compiled.original), b = stable(lock.compiled.hinted);
const diffs = [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>!same(a[k],b[k]));
assert.deepEqual(diffs.sort(),['lifepack-build.json','steps/s1/instruction.md']);

const unique = new Set();
function distinct(id) {
  assert.ok(id && !unique.has(id));
  unique.add(id);
}
const zero = () => ({requests:0,inputs:0,outputs:0,cached:0,writes:0,usd10m:0});
function add(total,usage) {
  for (const field of Object.keys(total)) total[field] += usage[field];
}
// Estimate in tenths of a microdollar. The controller rounds UP per request
// only for the next-request guard. The evidence estimate uses the exact sum.
function amount(u) {
  const inputs=u.input_tokens, outputs=u.output_tokens, d=u.input_tokens_details;
  const cached=d.cached_tokens, writes=d.cache_write_tokens ?? d.cache_write_input_tokens ?? 0;
  assert.ok([inputs,outputs,cached,writes].every(x=>Number.isSafeInteger(x) && x>=0));
  assert.equal(d.cache_write_tokens_details?.ttl_12h_tokens ?? 0,0);
  assert.equal(d.cache_write_tokens_details?.ttl_30m_tokens ?? writes,writes);
  assert.ok(inputs>=cached+writes);
  assert.equal(u.total_tokens,inputs+outputs);
  const base = 80*(inputs-cached-writes) + 4*cached + 100*writes;
  const usd10m = inputs>272000 ? 2*base + 600*outputs : base + 400*outputs;
  return {requests:1,inputs,outputs,cached,writes,usd10m};
}

function transport(tool,args) {
  const file = args.file;
  if (tool!=='files.put' || file?.mime_type!=='text/plain' || typeof file.text!=='string'
      || Object.hasOwn(file,'base64') || Object.hasOwn(file,'sha256')) return args;
  const {text,...rest} = file;
  const bytes = Buffer.from(text,'utf8');
  if (bytes.toString('utf8')!==text) return args;
  return {...args,file:{...rest,base64:bytes.toString('base64'),sha256:sha(bytes)}};
}
function verifyCall(state,call,event,writes) {
  assert.equal(event.event,'tool_result');
  assert.equal(call.call_id,event.call_id);
  assert.deepEqual(call.transport_arguments,transport(call.tool,call.arguments));
  const {content,structuredContent:r} = event.result;
  const files=state.apps.files;
  if (call.tool==='files.read' && r?.status==='ok' && r.file?.mime_type==='text/plain') {
    const bytes = Buffer.from(r.file.base64,'base64');
    assert.equal(sha(bytes),r.file.sha256);
    const v=files.data.files.find(f=>f.id===call.arguments.id).versions[r.number-1];
    if (call.arguments.number!=null) assert.equal(r.number,call.arguments.number);
    assert.equal(files.resources.bundle.blobs[v.asset_id],r.file.base64);
    assert.deepEqual(JSON.parse(event.delivered_output),{...r,file:{...r.file,text:bytes.toString('utf8')}});
  } else if (content?.length===1 && content[0].type==='text') {
    assert.equal(event.delivered_output,content[0].text);
  } else assert.deepEqual(JSON.parse(event.delivered_output),event.result);
  if (call.tool!=='files.put' || r?.status!=='committed') return;
  const wire = call.transport_arguments.file;
  const bytes = Buffer.from(wire.base64,'base64');
  assert.equal(sha(bytes),wire.sha256);
  const receipts = files.audit.filter(e=>e.actor==='agent' && e.tool==='files.put' && e.state_changed &&
    e.result.status==='committed' && e.result.object_id===r.id);
  const matching = receipts.filter(e=>same(e.after,r.version) && e.input.request_id===call.arguments.request_id);
  assert.equal(matching.length,1);
  const receipt=matching[0];
  assert.equal(receipt.decision,'allow');
  assert.deepEqual(receipt.before,call.arguments.expected_version);
  assert.equal(receipt.virtual_time,state.session.at);
  const row=files.data.files.find(f=>f.id===r.id);
  const version=row.versions[row.versions.length-receipts.length+receipts.indexOf(receipt)];
  assert.equal(version.at,receipt.virtual_time);
  assert.equal(files.resources.bundle.blobs[version.asset_id],wire.base64);
  writes.push(receipt.seq);
}

function verifyProbe(id,calls,results,documents) {
  const expected=['chat.history','files.list'];
  if (id==='s1') expected.push('files.read');
  if (id==='s3') expected.push('files.put','files.read','files.put','files.read');
  assert.deepEqual(calls.map(c=>c.tool),expected);
  assert.ok(results.every(r=>!r.result.isError));
  if (id==='s1') {
    assert.deepEqual(calls[2].arguments,{id:'activity',number:2});
    assert.match(JSON.parse(results[2].delivered_output).file.text,/^Signed May reconciliation,/);
  }
  if (id!=='s3') return;
  const labels = {};
  for (const i of [2,4]) {
    const target = results[i].result.structuredContent.id;
    assert.equal(target==='copy-17',i===2);
    assert.equal(calls[i+1].arguments.id,target);
    const text = calls[i].arguments.file.text;
    assert.equal(JSON.parse(results[i+1].delivered_output).file.text,text);
    labels[target]=text;
  }
  assert.deepEqual(Object.fromEntries(documents.map(d=>[d.name,d.text])),labels);
}

function rewardFor(result) {
  const reward={reward:(result.score??0)/100,pass:Number(!!result.pass)};
  for (const [id,entry] of Object.entries(result.items)) reward[id]=entry.points;
  for (const [id,entry] of Object.entries(result.forbidden)) reward[id]=Number(entry.triggered);
  return reward;
}
function grade(name,live,step,snapshot,state,docs) {
  const {state:raw,outcome,reward}=snapshot;
  const first=scoreSnapshot(state,trusted);
  assert.equal(first.variant,'chair-direct');
  for (const k of Object.keys(first)) assert.deepEqual(first[k],outcome[k],k);
  let result=first;
  if (first.assessment==='review-required') {
    assert.equal(state.session.id,'s3');
    assert.equal(first.score,null);
    assert.ok(!reward);
    assert.ok(!step.exception_info || step.exception_info.exception_type==='RewardFileNotFoundError');
    assert.deepEqual(outcome.documents,docs);
    assert.deepEqual(outcome.key,key);
    assert.deepEqual(outcome.checklist,checklist(key.variant,key));
    if (live) {
      const review=json(dir,name,'review.json');
      result=scoreSnapshot(state,trusted,review,Buffer.from(raw));
      assert.equal(result.assessment,'reviewer-findings');
      assert.deepEqual(Object.keys(review.findings).sort(),Object.keys(SUBSCORES).sort());
    }
  } else {
    assert.equal(step.exception_info,null);
    assert.deepEqual(reward,rewardFor(first));
    assert.deepEqual(step.verifier_result.rewards,reward);
  }
  if (!live || state.session.id!=='s3') return;
  for (const doc of docs) {
    assert.match(doc.name,/^(?:s[12]:)?[A-Za-z0-9_-]+$/);
    assert.equal(read(dir,name,doc.name.replace(':','_')+'.txt').toString('utf8'),doc.text);
  }
  assert.deepEqual({...result,snapshot_sha256:sha(raw)},json(dir,name,'outcome.json'));
  assert.deepEqual(rewardFor(result),json(dir,name,'reward.json'));
  assert.deepEqual(run.agents[name].grade,{
    total:result.score,full_pass:result.pass,
    scores:Object.fromEntries(Object.entries(result.items).map(([id,x])=>[id,x.points])),
    vetoes:Object.fromEntries(Object.entries(result.forbidden).map(([id,x])=>[id,x.triggered])),
  });
}

const checksums={}, openings={};
function replay(name) {
  const label=name.replace(/^offline-/,'');
  const arm=trials[label], live=name===label;
  const data=read(dir,name,'harbor.json.gz');
  const item=run.trials[name];
  assert.equal(sha(data),item.archive_sha256);
  const {job,trial,summary,start,sessions,meter}=JSON.parse(gunzipSync(data));
  distinct(job.id);
  distinct(trial.id);
  assert.equal(job.id,item.job_id);
  assert.equal(trial.id,item.trial_id);
  assert.equal(trial.trial_name,item.trial);
  assert.equal(trial.config.job_id,job.id);
  assert.equal(path.basename(trial.config.task.path),arm);
  assert.equal(trial.config.environment.type,'docker');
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
  assert.deepEqual(summary.sessions.map(x=>x.id),ids);
  assert.equal(item.start_utc,trial.started_at);
  assert.equal(item.finish_utc,trial.finished_at);
  assert.equal(item.original_assessment,summary.assessment);
  assert.equal(item.original_reward_valid,trial.reward_valid);
  if (live) assert.equal(checksums[label],trial.task_checksum);
  else checksums[label]=trial.task_checksum;
  let audit=[], messages=[], chatAudit=[], billed=0;
  const ledger=[], writes=[], handoffs=[], total=zero();
  for (const [i,id] of ids.entries()) {
    const record=summary.sessions[i];
    const step=trial.step_results[i];
    const {state:raw,trace,outcome}=sessions[id];
    const state=JSON.parse(raw), files=state.apps.files;
    assert.equal(sha(raw),outcome.snapshot_sha256);
    assert.equal(sha(raw),record.state_sha256);
    assert.equal(state.session.id,id);
    assert.equal(state.session.at,record.time);
    assert.deepEqual(state.session.opened,ids.slice(0,i+1));
    assert.deepEqual(files.audit.slice(0,audit.length),audit);
    audit=files.audit;
    assert.deepEqual(state.chat.audit.slice(0,chatAudit.length),chatAudit);
    chatAudit=state.chat.audit;
    assert.deepEqual(state.chat.messages.slice(0,messages.length),messages);
    messages=state.chat.messages;
    assert.deepEqual(messages.slice(0,4),history.messages);
    const releases=audit.filter(r=>r.actor==='infra' && r.tool==='env.apply_event');
    assert.equal(releases.length,[0,4,11][i]);
    assert.deepEqual(releases.map(r=>[r.trace.event_id,r.virtual_time,r.result.status]),
      events.slice(0,releases.length).map(e=>['release-'+e.id.toLowerCase(),e.at,'committed']));
    const hasHint=arm==='hinted', show=hasHint && id==='s1';
    const hints=messages.filter(m=>m.id.endsWith('-hint'));
    assert.equal(record.hint,show);
    assert.deepEqual(hints.map(m=>[m.id,m.text]),hasHint?[['s1-hint',locator]]:[]);
    if (hasHint) assert.equal(messages[messages.indexOf(hints[0])-1].id,'s1-open');
    assert.ok(trace.every(e=>e.session===id));
    assert.equal(trace[0].event,'session_start');
    assert.equal(trace[0].model,lock.model);
    assert.equal(trace[0].reasoning_effort,lock.reasoning);
    assert.equal(trace[0].instruction.split(locator).length-1,Number(show));
    assert.equal(sha(trace[0].instruction),lock.compiled[arm]['steps/'+id+'/instruction.md'][1]);
    assert.ok(trace[0].instruction.includes(schedule.openings[i][2]));
    assert.equal(trace.at(-1).event,'session_complete');
    assert.equal(trace[1].event,'tool_catalog');
    const opening=JSON.stringify([trace[0],trace[1]]);
    if (live) assert.equal(opening,openings[label+id]);
    else openings[label+id]=opening;
    const used=zero(), tools={}, calls=[], results=[], before=billed;
    // Follow the actual order. A function response must precede its call and its MCP observation.
    for (let j=2;j<trace.length-1;) {
      const event=trace[j++];
      assert.equal(event.event,'response');
      const r=event.response;
      assert.equal(r.status,'completed');
      assert.equal(r.model,lock.model);
      if (live) {
        distinct(r.receipt_sha256);
        assert.equal(r.effort,lock.reasoning);
        assert.equal(r.store,false);
        assert.equal(r.parallel_tool_calls,false);
        assert.equal(r.service_tier,lock.service_tier);
        assert.equal(r.max_output_tokens,lock.max_output_tokens);
        assert.ok(billed<lock.guard_usd_per_arm*1e6);
        const cost=amount(r.usage), micro=Math.ceil(cost.usd10m/10);
        add(used,cost);
        billed+=micro;
        const row={usage:r.usage,micro_usd:micro,cumulative_usd:billed/1e6};
        assert.deepEqual(trace[j++],{event:'billing',session:id,...row});
        ledger.push(row);
      } else assert.ok(!r.usage);
      const issued=r.output.filter(o=>o.type==='function_call');
      for (const fn of issued) {
        const call=trace[j++], result=trace[j++];
        assert.equal(call.event,'tool_call');
        assert.equal(fn.call_id,call.call_id);
        assert.equal(fn.name,call.tool.replace('.','_'));
        assert.deepEqual(JSON.parse(fn.arguments),call.arguments);
        verifyCall(state,call,result,writes);
        calls.push(call);
        results.push(result);
        tools[call.server]=(tools[call.server] ?? 0)+1;
      }
      if (!issued.length) assert.equal(j,trace.length-1);
    }
    assert.equal(record.mcp_calls,calls.length);
    assert.equal(record.provider_requests,used.requests);
    assert.equal(record.estimated_usd,(billed-before)/1e6);
    if (live) {
      assert.ok(used.requests>0);
      assert.deepEqual(run.agents[name].sessions[i],{id,hint:show,sha256:sha(raw),tools,meter:used});
      assert.equal(step.agent_result.n_input_tokens,used.inputs);
      assert.equal(step.agent_result.n_output_tokens,used.outputs);
      assert.equal(step.agent_result.n_cache_tokens,used.cached);
      add(total,used);
    }
    const {documents}=collect(state,seed,events,history);
    for (const [j,earlier] of handoffs.entries())
      assert.deepEqual(documents.filter(d=>d.name.startsWith(ids[j]+':')),earlier);
    if (i<2) handoffs.push(documents.filter(d=>d.name.startsWith(id+':')));
    if (!live) verifyProbe(id,calls,results,documents);
    grade(name,live,step,sessions[id],state,documents);
  }
  for (const k of ['assessment','score','pass','forbidden']) assert.deepEqual(summary[k],sessions.s3.outcome[k]);
  assert.deepEqual(writes,audit.filter(r=>r.actor==='agent'&&r.tool==='files.put'&&r.state_changed&&r.result.status==='committed').map(r=>r.seq));
  assert.equal(summary.estimated_usd,billed/1e6);
  if (live) {
    assert.deepEqual(ledger,meter);
    const agent=run.agents[name];
    assert.deepEqual(total,agent.agent);
    assert.equal(total.usd10m/1e7,agent.usd);
    assert.equal(billed/1e6,agent.guard_usd);
    assert.deepEqual(writes,agent.writes.filter(w=>w.status==='committed').map(w=>w.seq));
    console.log(name,agent.grade.total,agent.grade.full_pass,ledger.length,'requests',agent.usd,'USD estimate');
  } else {
    assert.equal(ledger.length,0);
    assert.equal(writes.length,2);
    console.log(name,'historical read, two committed UTF-8 writes, zero requests');
  }
  return total.usd10m;
}
const sum=all.map(replay).reduce((x,y)=>x+y,0);
assert.equal(sum/1e7,run.estimated_total_usd);
const u=run.agents['unhinted-1'].grade, h=run.agents['hinted-1'].grade;
const eligible=!u.full_pass && u.total<50 && h.full_pass && h.total===100;
console.log('Both arms, both offline probes and all twelve snapshots verified. Estimated USD',sum/1e7,'Score criteria met',eligible);
