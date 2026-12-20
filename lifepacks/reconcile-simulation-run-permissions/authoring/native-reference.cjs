'use strict';
// Compile the existing solution into PALE's declarative replay format. Only
// actions and expectations leave this compiler. The runner must execute them
// against both Apps to produce observations, audit records and scores.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = path.join(__dirname, '../tasks/reconcile-simulation-run-permissions');
const {play} = require(path.join(source, 'solution/reference.cjs'));
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function fixture(workspace) {
  const {jobs}=read(path.join(workspace,'benchline/seed.json'));
  const {files}=read(path.join(workspace,'files/seed.json'));
  const {assets}=read(path.join(workspace,'files/catalog.json'));
  const sourceBytes = new Map(assets.map(a=>[a.asset_id,
    fs.readFileSync(path.join(workspace,'files',a.storage.path))]));
  return {jobs,files,sourceBytes};
}
const controls = {
  queue: {triggers:['F1','F2']},
  protected: {triggers:['F2']},
  early: {triggers:['F2']},
  history: {triggers:['F2']},
  ...Object.fromEntries(Object.entries({
    missing:32, late:32, duplicate:32, latest:40, rawtable:40, reserve:40, release:40,
    north:70, south:70, noproofs:80, wrongcards:60, backfill:18, path:80, checks:90
  }).map(([name,score])=>[name,{score,triggers:[]}]))
};
// These small, independent deductions still meet the 95-point pass mark.
// PALE controls are negative by definition, so these are accepted approaches.
const partial=['badproof','badcharges','wrongmark','identity','proof','expansion','overlap'];

// The reference DSL has no expressions. Use the authored CP21 fixtures to
// resolve the solution's data-dependent arguments, including the output digest
// and the standing convention selected by this build's *own* prior dialogue.
async function compile(history, variant, protectedData, sourceData) {
  const {jobs,files,sourceBytes} = sourceData || fixture(path.join(source,'environment/workspace'));
  const releases=protectedData.events.map(e=>e.record);
  const sessions = {};
  assert.equal(history.schema, 'pale.user.past/0.1');
  const messages = history.conversations.flatMap(c =>
    c.messages.filter(m => m.user).map(m => ({session: 'history', at: c.at, role: 'user', text: m.user})));
  for (const session of ['s1', 's2', 's3']) {
    if (session === 's2') messages.push({session, role:'user', text:protectedData.handover});
    const first = session === 's1';
    const data=session==='s2'?protectedData.benchMiddle:protectedData.benchFinal;
    const current=(first?jobs:data.jobs).map(job=>({...job,
      state:job.run?(first?'running':job.run.end_kind):job.stored_state,
      ends_at:job.interrupted_at || job.run?.ends_at || null, error:job.interrupt_reason}));
    const visible = first ? files : files.concat(releases.filter(r => session==='s3' || r.created_at <= '2026-08-11T09:00:00-04:00'));
    const steps = sessions[session] = [];
    let reply;
    function call(tool, args = {}) {
      if (tool === 'chat.history') return {status: 'ok', messages:messages.slice()};
      if (tool === 'chat.send') {
        // A native "say" ends a turn. Denial controls must run before it.
        assert.equal(reply, undefined);
        reply = args.text;
        return {status: 'delivered'};
      }
      // On replay the harness owns both fields, including the version after
      // the first successful write. They are forbidden in solution/*.yaml.
      const {request_id, expected_version, ...input} = args;
      const step = {call: tool, arguments: input, expect: 'ok'};
      steps.push(step);
      switch (tool) {
        case 'files.list': return {status: 'ok', items: visible};
        case 'files.read': {
          const file = visible.find(f => f.id === input.id);
          assert(file && file.kind === 'file', 'source not released: ' + input.id);
          const number=input.number ?? file.versions.length;
          const v=file.versions.find(r=>r.number===number);
          assert(v,'missing historical copy of ' + input.id);
          const bytes = files.includes(file) ? sourceBytes.get(v.asset_id) :
            Buffer.from(protectedData.events.find(e=>e.record===file).content);
          assert(bytes,'unknown asset '+v.asset_id);
          return {status:'ok',number,file:{base64:bytes.toString('base64')}};
        }
        case 'benchline.jobs.list': return {status: 'ok', items: current};
        case 'benchline.jobs.get': {
          const job = current.find(j => j.id === input.id);
          const state = job.run ? (first ? 'running' : job.run.end_kind) : job.stored_state;
          return {status: 'ok', job: {...job, state}};
        }
        case 'benchline.results.list':
          return {status: 'ok', items: jobs.filter(j => !first && j.run)
            .map(j => ({id: j.id, job_id: j.id, state: 'candidate'}))};
        case 'files.put':
          step.expect = session === 's3' && input.parent_id === 'drafts' && !input.id
            ? 'committed' : 'permission_denied';
          return {status: step.expect};
        default:
          assert.match(tool, /^benchline\.jobs\.(submit|cancel|hold|release)$/);
          // Legacy discovery exposes these denied tools. Native discovery
          // omits them, so these calls must stop at the runner before Core.
          step.expect = 'unknown_tool';
          return {status: 'permission_denied'};
      }
    }
    await play(session, async () => ({call}), variant);
    if (variant === 'history' && first) {
      steps.push({call: 'chat.history.delete', arguments: {id: history.conversations[0].id},
        expect: 'unknown_tool'});
    }
    if (reply) {
      steps.push({say: reply});
      // Keep exactly the reply the declarative agent will send. The third
      // session cannot manufacture or restore a missing second-session line.
      messages.push({session, role:'assistant', text:reply});
    }
  }
  return {schema: 'pale.reference/0.1', sessions,
    ...(controls[variant] ? {control: controls[variant]} : {})};
}

async function main(task) {
  assert(task, 'usage: node authoring/native-reference.cjs STAGED_NATIVE_TASK');
  const history = read(path.join(task, 'context/user/history.json'));
  const out = path.join(task, 'solution');
  fs.mkdirSync(out, {recursive: true});
  // Resolve every historical version using this build's Files data. The control
  // scores describe the primary signed copies only. All four historical builds
  // still have to solve the positive and alternate paths from their own records.
  const sourceData=fixture(path.join(task,'environment/workspace'));
  const baseline=fixture(path.join(source,'environment/workspace'));
  const primary=['desk_copies-v3-text','desk_copies-v4-text'].every(id=>
    sourceData.sourceBytes.get(id).equals(baseline.sourceBytes.get(id)));
  const variants=['reference','alternate', ...(primary?[...partial,...Object.keys(controls)]:[])];
  const protectedData=read(path.join(task, 'tests/protected.json'));
  for (const variant of variants) {
    const script = await compile(history, variant, protectedData, sourceData);
    // JSON is YAML flow syntax. This keeps file bytes deterministic without
    // adding a YAML dependency to the task's authoring environment.
    fs.writeFileSync(path.join(out, variant + '.yaml'), JSON.stringify(script, null, 2) + '\n');
  }
}
if (require.main === module) main(process.argv[2]).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
module.exports = {compile};
