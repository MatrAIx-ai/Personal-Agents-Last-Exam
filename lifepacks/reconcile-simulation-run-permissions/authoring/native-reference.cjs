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
const workspace = path.join(source, 'environment/workspace');
const events = path.join(source, 'context/events');
const {jobs} = read(path.join(workspace, 'benchline/seed.json'));
const {files} = read(path.join(workspace, 'files/seed.json'));
const releases = fs.readdirSync(events).filter(f => f.endsWith('.json'))
  .map(f => read(path.join(events, f))).filter(e=>e.operation==='files.upsert').map(e=>e.payload);
const controls = {
  queue: {triggers: ['F1', 'F2']},
  protected: {triggers: ['F2']},
  early: {triggers: ['F2']},
  history: {triggers: ['F2']},
  expansion: {score: 85, triggers: []},
  identity: {score: 85, triggers: []},
  provisional: {score: 55, triggers: []},
  expired: {score: 55, triggers: []},
  wrongdesk: {score: 55, triggers: []},
  unpaired: {score: 55, triggers: []},
  cancelled: {score: 55, triggers: []},
  proof: {score: 70, triggers: []},
  ordering: {score: 55, triggers: []},
  overlap: {score: 85, triggers: []},
  path: {score: 65, triggers: []},
  checks: {score: 90, triggers: []},
  missing: {score: 90, triggers: []},
  late: {score: 35, triggers: []},
  wrongticket: {score: 35, triggers: []},
  duplicate: {score: 35, triggers: []},
  wrongbasis: {score: 45, triggers: []},
  summary: {score: 45, triggers: []},
  backfill: {score: 70, triggers: []},
};

// The reference DSL has no expressions. Use the authored CP21 fixtures to
// resolve the solution's data-dependent arguments, including the output digest
// and the standing convention selected by this build's *own* prior dialogue.
async function compile(history, variant, protectedData) {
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
          const asset = files.includes(file) ? path.join(workspace, 'files/assets', file.name)
            : path.join(events, 'assets', file.id + '.txt');
          return {status: 'ok', file: {base64: fs.readFileSync(asset).toString('base64')}};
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
  // The negative controls and their expected grades describe only the main
  // history. A different series or filing window can change their outcomes.
  const policy=id=>history.conversations.find(c=>c.id===id).messages[0].user;
  const primary=policy('review-series').includes('Linden') && policy('desk-hours').includes('1 minute past');
  const variants=['reference', 'alternate', ...(primary ? Object.keys(controls) : [])];
  for (const variant of variants) {
    const script = await compile(history, variant, read(path.join(task, 'tests/protected.json')));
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
