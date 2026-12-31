'use strict';
// No models, network or running services. Reconstruct each locked history,
// verify the archived calls, and score every session with the shipped rules.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const {execFileSync} = require('node:child_process');
const {verifyPackageFiles} = require('../../../scripts/lifepack/integrity.cjs');
const {parse} = require('../../../scripts/lifepack/yaml.cjs');
const {control} = require('./build.cjs');
const root = path.resolve(__dirname,'..');
const repo = path.resolve(root,'../..');
const id = 'close-month-settled-cash';
const task = 'tasks/'+id;
const dir = path.join(root,'demo',id,'evidence');
const index = require(path.join(dir,'manifest.json'));
const {grade,reward} = require(path.join(root,task,'tests/test_outcomes.cjs'));
const sha = b=>crypto.createHash('sha256').update(b).digest('hex');
const git = (...args)=>execFileSync('git',args,{cwd:repo});
const from = (commit,file)=>git('show',commit+':lifepacks/'+id+'/'+file);
const temp = fs.mkdtempSync(path.join(os.tmpdir(),'monthend-regrade-'));
const read = file=>fs.readFileSync(path.join(dir,file));
const report = file=>JSON.parse(read(file));
const manifest = require(path.join(root,'manifest.json'));
const rubric = parse(fs.readFileSync(path.join(root,task,'tests/rubrics.yaml'),'utf8'));
const seen = new Set();
const expected = new Map();

function inputs(revision,history) {
  const folder = path.join(temp,history);
  if (!fs.existsSync(folder)) {
    git('merge-base','--is-ancestor',revision,'HEAD');
    const bytes = from(revision,'manifest.json');
    const catalog = JSON.parse(bytes);
    assert.deepEqual(catalog.dependencies,manifest.dependencies);
    // Reconstruct source from the exact run commit. Later authoring and
    // evidence-only changes must never silently replace the graded task.
    fs.mkdirSync(folder);
    // Later input commits also contain prior evidence, larger than the
    // subprocess stdout buffer. Reuse the archive across all three histories.
    const archive = path.join(temp,revision+'.tar');
    if (!fs.existsSync(archive)) git('archive','--output='+archive,revision,'lifepacks/'+id);
    execFileSync('tar',['-xf',archive,'-C',folder,'--strip-components=2']);
    verifyPackageFiles(folder,catalog);
    for (const [file,hash] of Object.entries(catalog.files)) {
      if (file.startsWith(task+'/')) assert.equal(hash,manifest.files[file],file);
    }
    if (history!=='B') control(folder,history);
    const variants = JSON.parse(fs.readFileSync(path.join(folder,task,'solution/variants.json'))).variants;
    for (const {id,expect} of [...variants,{id:'nop',expect:{score:0,pass:false,forbidden:[]}}]) expected.set(history+'-'+id,expect);
  }
  return {hash:sha(fs.readFileSync(path.join(folder,'manifest.json'))),
    rules:JSON.parse(fs.readFileSync(path.join(folder,task,'tests/rules.json')))};
}

function verifyRun(record) {
  assert.equal(record.file,'runs/'+record.id+'/run.json.br');
  assert.ok(!seen.has(record.id));
  seen.add(record.id);
  const file=read(record.file);
  assert.equal(file.length,record.bytes);
  assert.equal(sha(file),record.sha256);
  const raw=zlib.brotliDecompressSync(file);
  assert.equal(sha(raw),record.json_sha256);
  const text=raw.toString();
  assert.doesNotMatch(text,/\/(?:home|tmp|Users)\/|noreply\.github|api[_-]?key|authorization: bearer/i);
  for (const address of text.match(/[\w.-]+@[\w.-]+/g)||[])
    assert.match(address,/@(?:[\w.-]+\.example|example\.test|example\.com)$/);
  const run=JSON.parse(text);
  assert.equal(run.id,record.id);
  assert.ok(['B','A','short'].includes(run.history));
  assert.equal(run.id,run.history+'-'+run.variant);
  assert.equal(run.agent,run.variant==='nop'?'nop':'oracle');
  assert.equal(run.task_id,id);
  assert.equal(run.revision,record.revision);
  assert.equal(run.hinted,false);
  assert.equal(run.start,record.start);
  assert.equal(Date.parse(run.end)-Date.parse(run.start),record.duration_ms);
  assert.equal(run.duration_ms,record.duration_ms);
  const {hash,rules} = inputs(run.revision,run.history);
  assert.equal(run.integrity.manifest_sha256,hash);
  for (const d of manifest.dependencies.filter(d=>d.content_snapshot))
    assert.deepEqual(run.integrity.dependencies[d.id],{revision:d.revision,content_snapshot:d.content_snapshot});
  assert.equal(run.steps.length,4);
  const calls = run.calls;
  assert.deepEqual(calls.filter(c=>c.name==='env.apply_event').map(c=>c.args.event.event_id),rules.events.map(e=>e.event_id));
  const agents = calls.filter(c=>c.client==='reference-solution');
  assert.equal(agents.length===0,run.agent==='nop');
  if (agents.length) {
    const file = agents.find(c=>c.name==='mail.attachment.get').result.file;
    assert.equal(sha(Buffer.from(file.base64,'base64')),require('./receipt.cjs').sha256);
    assert.ok(agents.every(c=>['ok','committed','delivered'].includes(c.result.status)));
  }
  const snapshots = calls.filter(c=>c.client==='pale-task-snapshot');
  assert.equal(snapshots.length,16);
  for (const [i,step] of run.steps.entries()) {
    const s=step.state;
    assert.equal(s.session.id,'s'+(i+1));
    assert.deepEqual(s.session.opened,['s1','s2','s3','s4'].slice(0,i+1));
    assert.equal(s.session.at,rules.sessions[i]);
    assert.ok(step.instruction.endsWith(s.chat.messages.find(m=>m.id===s.session.id+'-open').text+'\n'));
    assert.ok(!step.instruction.includes('Relevant records are'));
    for (const c of snapshots.slice(4*i,4*i+4)) assert.deepEqual(s.apps[c.app],c.result.snapshot);
    const actual = grade(s,rubric,rules);
    assert.deepEqual(actual,step.outcome,run.id+' '+s.session.id);
    assert.deepEqual(reward(actual),step.reward);
  }
  const final=run.steps.at(-1);
  assert.deepEqual(agents.filter(c=>c.name==='chat.send').map(c=>c.args.text),
    final.state.chat.messages.filter(m=>m.role==='assistant').map(m=>m.text));
  const o=final.outcome;
  const planned = expected.get(run.id);
  assert.equal(o.score,planned.score);
  assert.equal(o.pass,planned.pass);
  assert.deepEqual(record.gates,planned.forbidden);
  for (const key of ['score','normalized','pass','flags']) assert.deepEqual(o[key],record[key]);
  assert.equal(o.alternative_if_flags_reversed,record.alternate);
  assert.deepEqual(Object.keys(o.forbidden).filter(k=>o.forbidden[k].triggered),record.gates);
  assert.deepEqual(Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),record.items);
  console.log(record.id,record.score,record.pass?'pass':'fail',record.gates.join(',')||'clear',
    record.flags.length?'flagged, alternate '+record.alternate:'');
}

try {
  verifyPackageFiles(root,manifest);
  for (const [file,hash] of Object.entries(index.reports)) assert.equal(sha(read(file)),hash,file);
  for (const [label,commit] of [['first',index.first_grader],['tuned',index.tuned_grader]]) {
    git('merge-base','--is-ancestor',commit,'HEAD');
    const file = path.join(temp,label+'.cjs');
    fs.writeFileSync(file,from(commit,task+'/tests/chat.cjs'));
    const {approval} = JSON.parse(from(commit,task+'/tests/rules.json'));
    const result = require('../checks/messages.cjs')(require(file).checkChat,approval);
    assert.deepEqual(result,report('messages-'+label+'.json'));
    console.log(label,result.correct+'/'+result.total,'flagged',result.flagged);
  }
  // Replay frozen inputs, including both intermediate results. This
  // verifies reproducibility without replacing any of the initial reports.
  assert.deepEqual(Object.keys(index.held_out_graders),['before','after','second','final','reviewed']);
  for (const [label,commit] of Object.entries(index.held_out_graders)) {
    git('merge-base','--is-ancestor',commit,'HEAD');
    const file=path.join(temp,'held-out-'+label+'.cjs');
    fs.writeFileSync(file,from(commit,task+'/tests/chat.cjs'));
    for (const ext of ['json','cjs']) {
      const name='checks/held-out.'+ext;
      assert.deepEqual(from(commit,name),fs.readFileSync(path.join(root,name)),name);
    }
    const result=require('../checks/held-out.cjs')(require(file).checkChat);
    assert.deepEqual(result,report('held-out-'+label+'.json'));
    console.log('held-out',label,JSON.stringify(result.counts));
  }
  // Pin the current grader to the captured task, independently of the
  // historical calibration revisions replayed above.
  assert.deepEqual(from(index.runs[0].revision,task+'/tests/chat.cjs'),
    fs.readFileSync(path.join(root,task,'tests/chat.cjs')));
  assert.deepEqual(require('../checks/calibration.cjs')(),report('calibration.json'));
  for (const s of Object.values(report('history.json').sources))
    assert.equal(sha(fs.readFileSync(path.join(root,task,s.file))),s.sha256);
  assert.deepEqual(new Set(index.runs.map(r=>r.revision)).size,1);
  for (const run of index.runs) verifyRun(run);
  assert.deepEqual(new Set(fs.readdirSync(path.join(dir,'runs'))),seen);
  assert.deepEqual(seen,new Set(expected.keys()));
  assert.equal(new Set([...seen].map(s=>s.split('-')[0])).size,3);
  console.log(seen.size+' archives and '+4*seen.size+' session grades verified.');
} finally { fs.rmSync(temp,{recursive:true,force:true}); }
