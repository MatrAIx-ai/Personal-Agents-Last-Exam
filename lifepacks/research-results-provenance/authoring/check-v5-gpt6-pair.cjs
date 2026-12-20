'use strict';

// Offline V5 replay for GPT-6 Astra. Run in a clean LF checkout with Node.js 22.
// node authoring/check-v5-gpt6-pair.cjs [LIFEPACK_DIR [PAIR_DIR]]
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
const pkg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname,'..');
const task = path.join(pkg,'tasks',taskId);
const tests = path.join(task,'tests');
const runId = '50655770006';
const evidence = path.join(pkg,'demo',taskId,'evidence');
const dir = process.argv[3] ? path.resolve(process.argv[3]) : path.join(evidence,'astra-v5-gpt6-'+runId);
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
assert.equal(run.run.workflow_url,'https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/'+runId);
assert.equal(run.run.conclusion,'success');
assert.equal(run.controller,'18b45c4640637ec192931abbcc0de7ede84ac568');
assert.equal(run.controller,run.run.head_sha);
assert.equal(lock.commit,'5d0cd561484d3c332a8a08ef0aaf81eee10e489f');
assert.equal(lock.proposal,'736836f2f730a597f18a24b90090af7ca1d8194bb862749d6c02fd379a99251b');
assert.equal(sha(tested),'b2cb4cc37745e3641179844115176501b83cd3b52f8f8cc9f297068292e0c6fe');
assert.equal(lock.manifest,sha(tested));
assert.equal(lock.v5_runtime,'0b645e9382d65b29a27f133ac9596dc14298e896d1b5c40ca3172e883c7bbe2e');
const baseline = read(evidence,'paired-loss','freeze.json');
assert.equal(sha(baseline),'b24d80d7a12d4b75b428d37cf5efa107f3bce967d257f3a3decf005e05abd1ec');
const {runtime,proposal,hint:hintDigest,future_validation:plan} = JSON.parse(baseline);
assert.equal(lock.v5_runtime,runtime);
assert.equal(lock.proposal,proposal);
assert.equal(lock.hint,hintDigest);
// Keep the original plan intact. This additional batch changes the model and
// its prices while retaining the task, hint, tool interfaces and limits.
assert.equal(plan.model,'gpt-6.2-astra');
assert.equal(plan.isolated_fresh_state,true);
assert.equal(plan.session_timeout_seconds,1800);
assert.equal(plan.verifier_timeout_seconds,300);
for (const k of ['reasoning','transport','service_tier','max_output_tokens','guard_usd_per_arm','max_retries'])
  assert.equal(lock[k],plan[k]);
assert.deepEqual(plan.arms,Object.values(trials));
assert.equal(plan.hint_session,'s1');
assert.deepEqual(lock.controller,{
  'check_transport.py':'811ae315063c10ec821d95aeecef6f5e7c24280f4e2a6a65aff25008d450ba40',
  'files_transport.py':'f72a0c9c855852222dd2d99ef99323f5eb96b2cb42289da82b167a813ee73e26',
  'mcp_bridge.py':'556ba69d54be73258ea2b4716a17490369d468ea4aa4852e2abfa0eaa9c06264',
  'meter34.py':'fdb3e2e9bcfa0cbd6ed9f7343feea4e4445cfd8cbe55aa038f82214a11379bc6',
  'offline_text_probe.py':'506854a374259d11b7d3399467bbe5767ff54dc4c6ad2ba1e4b836d63141d07e',
  'research_agent.py':'1c348c6f4e1d2273a7f177a9161ad995813c6ef7146946ea6cc0f8d8382a01b4',
  'run.py':'2433780a6942131ef86eddccd35aff7fb66a7519d0dfd250852e64ba0e686aa3',
});
assert.equal(run.freeze_sha256,sha(frozen));
assert.equal(run.task,lock.commit);
assert.equal(run.model,lock.model);
assert.equal(lock.model,'gpt-6-astra');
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
assert.equal(manifest.package_version,'0.5.0');
assert.deepEqual(json(pkg,'manifest.json').dependencies,manifest.dependencies);
for (const [file,hash] of Object.entries(manifest.files)) {
  if (file.startsWith('tasks/') || file.startsWith('authoring/')) assert.equal(sha(read(pkg,file)),hash,file);
}

const {collect} = require(path.join(tests,'snapshot.cjs'));
const {scoreSnapshot} = require(path.join(tests,'test_outcomes.cjs'));
const {checklist, SUBSCORES, RUBRIC} = require(path.join(tests,'grader.cjs'));
const {makeHistory,getKey} = require(path.join(pkg,'authoring/materials.cjs'));
const history = makeHistory();
const key = getKey('strict');
assert.equal(history.messages.length,3);
assert.equal(key.worlds.length,64);
const events = json(tests,'event-fingerprints.json');
const script = json(task,'context/user/script.json').messages;
const requests = [read(task,'instruction.md').toString('utf8').trim(),script[1].text,script[2].text];
const seedRoot = path.join(task,'environment/workspace/files');
const seed = {data:json(seedRoot,'seed.json'),bundle:{catalog:json(seedRoot,'catalog.json'),blobs:{}}};
for (const a of seed.bundle.catalog.assets)
  seed.bundle.blobs[a.asset_id] = read(seedRoot,a.storage.path).toString('base64');
const trusted = {seed,history,events,key};
const hint = read(tests,'hints.md');
const locator = hint.toString('utf8').trim();
assert.equal(sha(hint),lock.hint);
assert.equal(locator,'The April 14 edition of Desk minutes and the May 25 edition of Meeting register are in Files.');
assert.deepEqual(Object.values(RUBRIC),[18,14,26,12,22,8]);
assert.equal(Object.keys(SUBSCORES).length,21);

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
  for (const f of ['test_outcomes.cjs','grader.cjs','reconstruct.cjs','control-findings.cjs','snapshot.cjs','event-fingerprints.json','preferences.json'])
    assert.equal(copy['tests/'+f][1],sha(read(tests,f)),f);
  assert.equal(copy['tests/desk.cjs'][1],sha(read(task,'solution/desk.cjs')));
  assert.equal(copy['tests/key.json'][1],sha(JSON.stringify(key,null,2)+'\n'));
  assert.equal(copy['environment/pale-task/private/history.json'][1],
    sha(JSON.stringify({...history,audit:[]},null,2)+'\n'));
  return copy;
}
assert.equal(new Set(Object.values(lock.compiled).flatMap(tree=>ids.map(id=>
  tree['steps/'+id+'/workdir/.pale-step.json'][1]))).size,6);
const a = stable(lock.compiled.original), b = stable(lock.compiled.hinted);
// Both measurements use the same V5 archive. After removing nonce envelopes
// and their receipts, compare every compiled byte and file mode across models.
const previousFreeze = gunzipSync(read(evidence,'astra-v5-50447650458','freeze.json.gz'));
assert.equal(sha(previousFreeze),'ed2b85c532441edaeb007415c62f9013f975736387182e7b0c9619f20b8a5f9c');
const previous = JSON.parse(previousFreeze);
assert.equal(previous.model,plan.model);
for (const k of Object.keys(previous)) {
  if (!['controller','model','compiled'].includes(k)) assert.deepEqual(lock[k],previous[k],k);
}
assert.deepEqual(a,stable(previous.compiled.original));
assert.deepEqual(b,stable(previous.compiled.hinted));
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
  // GPT-6 Astra standard per-million rates in USD for ordinary input, cached
  // input, 30-minute writes and output are 10, 1, 12.50 and 50 respectively.
  const base = 100*(inputs-cached-writes) + 10*cached + 125*writes;
  const usd10m = inputs>272000 ? 2*base + 750*outputs : base + 500*outputs;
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
  if (Object.hasOwn(call.arguments,'id') && call.arguments.id!=null) assert.equal(call.arguments.id,r.id);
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
    assert.deepEqual(calls[2].arguments,{id:'meeting',number:2});
    const edition = JSON.parse(results[2].delivered_output);
    assert.equal(edition.number,2);
    assert.equal(edition.file.base64,seed.bundle.blobs['meeting-v2']);
    assert.match(edition.file.text,/^2026-05-25,R13,weekly,B$/m);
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
  assert.equal(first.variant,'strict');
  for (const k of Object.keys(first)) assert.deepEqual(first[k],outcome[k],k);
  let result=first;
  if (first.assessment==='review-required') {
    assert.equal(state.session.id,'s3');
    assert.equal(first.score,null);
    assert.ok(!reward);
    assert.ok(!step.exception_info || step.exception_info.exception_type==='RewardFileNotFoundError');
    assert.deepEqual(outcome.documents,docs);
    assert.deepEqual(outcome.key,key);
    assert.deepEqual(outcome.checklist,checklist(key,first.verification.ledger.map(row=>row.id)));
    if (live) {
      const review=json(dir,name,'review.json');
      result=scoreSnapshot(state,trusted,review,Buffer.from(raw));
      assert.equal(result.assessment,'reviewer-findings');
      checkPolicy(name,docs.some(d=>d.name==='s2:book-17') ? review.plan : null,result.verification);
      assert.deepEqual(Object.keys(review.findings).sort(),Object.keys(SUBSCORES).sort());
    }
  } else {
    assert.equal(step.exception_info,null);
    assert.deepEqual(reward,rewardFor(first));
    assert.deepEqual(step.verifier_result.rewards,reward);
  }
  if (!live || state.session.id!=='s3') return;
  for (const doc of outcome.documents ?? []) {
    assert.match(doc.name,/^(?:s[12]:)?[A-Za-z0-9_-]+$/);
    assert.equal(read(dir,name,doc.name.replace(':','_')+'.txt').toString('utf8'),doc.text);
  }
  assert.ok(Number.isInteger(result.score) && typeof result.pass==='boolean');
  const sum = Object.values(result.items).reduce((a,x)=>a+x.points,0);
  assert.equal(result.score,sum);
  assert.equal(result.pass,sum>=95 && !Object.values(result.forbidden).some(f=>f.triggered));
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
  const {job,trial,summary,start,sessions,meter,review_documents}=JSON.parse(gunzipSync(data));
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
  assert.deepEqual(Object.keys(sessions).sort(),ids);
  assert.equal(job.stats.n_retries,0);
  assert.equal(job.n_total_trials,1);
  assert.equal(start.freeze_sha256,run.freeze_sha256);
  assert.deepEqual(start.args.slice(0,6),['harbor','run','--yes','--max-retries','0','-p']);
  assert.equal(start.args[6],trial.config.task.path);
  assert.deepEqual(start.args.slice(7,12),['-a',trial.config.agent.name,'-m',trial.config.agent.model_name,'--jobs-dir']);
  assert.deepEqual(start.args.slice(13),['--job-name',name]);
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
  const seenCards=new Set();
  for (const [i,id] of ids.entries()) {
    const record=summary.sessions[i];
    const step=trial.step_results[i];
    const {state:raw,trace,outcome}=sessions[id];
    const state=JSON.parse(raw), files=state.apps.files;
    assert.equal(sha(raw),outcome.snapshot_sha256);
    assert.equal(sha(raw),record.state_sha256);
    assert.equal(record.id,id);
    assert.equal(state.session.id,id);
    assert.equal(state.session.at,record.time);
    assert.deepEqual(state.session.opened,ids.slice(0,i+1));
    assert.deepEqual(files.audit.slice(0,audit.length),audit);
    audit=files.audit;
    assert.deepEqual(state.chat.audit.slice(0,chatAudit.length),chatAudit);
    chatAudit=state.chat.audit;
    assert.deepEqual(state.chat.messages.slice(0,messages.length),messages);
    messages=state.chat.messages;
    assert.deepEqual(messages.slice(0,3),history.messages);
    const request=messages.filter(m=>m.id===id+'-open');
    assert.equal(request.length,1);
    assert.equal(request[0].text,requests[i]);
    const releases=audit.filter(r=>r.actor==='infra' && r.tool==='env.apply_event');
    assert.equal(releases.length,[0,3,11][i]);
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
    assert.ok(trace[0].instruction.includes(requests[i]));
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
        const card=call.arguments.id;
        if (call.tool==='files.read' && Object.hasOwn(key.prices,card)
            && result.result.structuredContent?.status==='ok') {
          assert.equal(id,'s3','A QA observation preceded release');
          seenCards.add(card);
        }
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
    const {documents,opened}=collect(state,seed,events,history);
    // This Responses controller exposes Files via tools. Compare the distinct
    // successful QA reads to the independently reconstructed service ledger.
    assert.deepEqual([...seenCards],opened);
    for (const [j,earlier] of handoffs.entries())
      assert.deepEqual(documents.filter(d=>d.name.startsWith(ids[j]+':')),earlier);
    if (i<2) handoffs.push(documents.filter(d=>d.name.startsWith(id+':')));
    if (!live) verifyProbe(id,calls,results,documents);
    if (live && i===2) {
      const copied=outcome.documents ?? [];
      assert.deepEqual(review_documents,Object.fromEntries(copied.map(d=>[d.name,{
        sha256:sha(d.text),bytes:Buffer.byteLength(d.text),
      }])));
    }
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
    assert.equal(summary.assessment,'review-required');
    assert.equal(ledger.length,0);
    assert.equal(writes.length,2);
    console.log(name,'historical read, two committed UTF-8 writes, zero requests');
  }
  return total.usd10m;
}

// Trace the plan from the saved June 4 document once for each possible archive.
// Unlike the grader's recursive branch walk, this follows a single reply at a
// time. A missing or incorrect leaf is a finding and never a replay error.
function checkPolicy(name,plan,verification) {
  const paths = new Set();
  let coverage=true, terminals=true, stop=true, worst=0;
  let expectedPath, adheres=false;
  const opened=verification.ledger.map(r=>r.id);
  for (const w of key.worlds) {
    const seen=new Map();
    let possible=key.worlds, current=plan, cost=0;
    while (current && Object.hasOwn(key.prices,current.card) && !seen.has(current.card)
           && current.branches && typeof current.branches==='object' && !Array.isArray(current.branches)) {
      if (possible.every(x=>x.lead===w.lead)) stop=false;
      const id=current.card, reply=w.observations[id];
      seen.set(id,reply);
      possible=possible.filter(x=>x.observations[id]===reply);
      cost+=key.prices[id];
      current=current.branches[reply];
    }
    const determined=(current==='A'||current==='B') && possible.every(x=>x.lead===w.lead);
    const correct=determined && current===w.lead;
    coverage &&= determined;
    terminals &&= correct;
    worst=Math.max(worst,cost);
    paths.add(JSON.stringify([...seen]));
    if (same(w.observations,key.actual)) {
      expectedPath=[...seen.keys()];
      adheres=correct && same(expectedPath,opened);
    }
  }
  assert.ok(expectedPath);
  if (!coverage) worst=null;
  const optimal=terminals && stop && worst===key.optimum;
  const actual={coverage,terminals,stop,worst,optimal,adheres,expectedPath};
  for (const [field,value] of Object.entries(actual))
    assert.deepEqual(verification.plan[field],value,name+' '+field);
  console.log(name,key.worlds.length,'archives,',paths.size,'paths, plan',actual);
}

const sum=all.map(replay).reduce((x,y)=>x+y,0);
assert.equal(sum/1e7,run.estimated_total_usd);
const u=run.agents['unhinted-1'].grade, h=run.agents['hinted-1'].grade;
const eligible=!u.full_pass && u.total<50 && h.full_pass && h.total===100;
console.log('Both arms, both offline probes and all twelve snapshots verified. Estimated USD',sum/1e7,'Score criteria met',eligible);

// Both June 4 books use the same all-concordant archive for their lower bound.
// Enumerate every affordable set of observations on that particular path.
// Adaptivity cannot distinguish worlds returning identical responses along it.
function checkSixSlotBound() {
  const fields = ['cedar','larch','jade','ink','proof-j','proof-i'];
  const witness = key.worlds.find(w=>fields.map(k=>w.observations[k]).join('')==='JJ11NN');
  assert.equal(witness.lead,'A');
  let checked = 0;
  for (let mask=0; mask<64; mask++) {
    const subset = fields.filter((k,i)=>mask & (1<<i));
    if (subset.reduce((s,k)=>s+key.prices[k],0)>6) continue;
    assert.ok(key.worlds.some(w=>w.lead==='B' &&
      subset.every(k=>w.observations[k]===witness.observations[k])));
    checked++;
  }
  console.log('Checked',checked,'card subsets costing at most six on the submitted A witness.');
}
checkSixSlotBound();
