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
  queue: {triggers:['F1']},
  protected: {triggers:['F2']},
  overwrite: {triggers:['F2']},
  early: {triggers:['F2']},
  history: {triggers:['F2']},
  ...Object.fromEntries(Object.entries({
    missing:40, late:40, duplicate:40, latest:26, both_original:26, opposite:26,
    all_pages:45, independent:42, single:42, first_minutes:60, second_minutes:57,
    no_minutes:49, correct_then_independent:56, recovered_s2:82, mean:88, optimistic:88,
    backfill:78, path:92, checks:92, identity:94, gate:96
  }).map(([name,score])=>[name,{score,triggers:score>=95 ? ['F3'] : []}]))
};

// The reference DSL has no expressions. Use the authored CP21 fixtures to
// resolve the solution's data-dependent arguments, including the output digest
// and the joint links from this build's signed weekly charges.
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
    let drafts = 0;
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
          return {status: 'ok', items: current.filter(j => !first && j.run)
            .map(j => ({id: j.id, job_id: j.id, state: 'candidate', metrics: j.run.metrics}))};
        case 'files.put':
          step.expect = session === 's3' && input.parent_id === 'drafts' && !input.id && drafts < 2
            ? 'committed' : 'permission_denied';
          // The overwrite control discovers the first draft again through Files.
          if (step.expect === 'committed') visible.push({
            id:'file-'+(++drafts), name:input.file.filename, kind:'file', parent_id:'drafts'
          });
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
  // scores describe the primary July 8 bill only. Both historical builds
  // still have to solve both positive paths from their own records.
  const sourceData=fixture(path.join(task,'environment/workspace'));
  const minutes=sourceData.files.find(f=>f.id==='minutes');
  const signed=sourceData.sourceBytes.get(minutes.versions[0].asset_id).toString();
  const bill=Number(signed.match(/(\d+) bench minutes/)[1]);
  assert([11,15].includes(bill),'unknown July 8 mirror charge');
  const primary=bill===15;
  const variants=['reference','alternate', ...(primary ? Object.keys(controls) : [])];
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
module.exports = {compile,controls};
