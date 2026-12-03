'use strict';
// The default seed (data/default-seed.json) through real Core: Agent and Infra MCP servers started with --assembly,
// timings for start, reads, writes, env.snapshot and env.reset, the bookings-versus-activity rule on one December
// outcome of data/staged-schedule.json, then the whole schedule in at order. Also the env.load_seed route under
// 2 MiB: the three earlier slices from scripts/slice-seed.cjs loaded over MCP, each request line measured.
//   node apps/classquatch/examples/default-seed.cjs [evidence.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {performance} = require('node:perf_hooks');
const {Client, pkgDir, APP, T, sha, readJson, writeJson, session, recorder, snapshotVersion} = require('./lib.cjs');
const {records} = require('../src/model.cjs');
const S = require('../scripts/slice-seed.cjs');
const CLOCK = '2026-11-30T08:00:00-07:00', LINE_LIMIT = 2 * 1024 * 1024;
const SLICE_CLOCKS = ['2025-03-24T08:00:00-06:00', '2025-12-01T08:00:00-07:00', '2026-03-23T08:00:00-06:00'];
const OUTCOME = {course_id:'envs310-f26', item_id:'asg-envs310-lab5', grade_event:'evt-13059', feedback_event:'evt-13060'};
const BOOKING = 'dsc-hist205-w15';
const ms = t => Math.round(t * 10) / 10;
const median = xs => {const s = [...xs].sort((a, b) => a - b); return ms(s[Math.floor(s.length / 2)]);};

// Core's driver with a longer request timeout: every call re-reads and validates a state file of several MB.
class Driver extends Client {
  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (this.closed) return reject(new Error('MCP process is unavailable'));
      const id = ++this.seq, timer = setTimeout(() => {this.pending.delete(id); reject(new Error('MCP request timed out: ' + method));}, 120000);
      this.pending.set(id, {resolve, reject, timer});
      this.child.stdin.write(JSON.stringify({jsonrpc:'2.0', id, method, params}) + '\n', e => {if (e) {clearTimeout(timer); this.pending.delete(id); reject(e);}});
    });
  }
}
async function timed(fn) {const t = performance.now(), value = await fn(); return {value, ms:performance.now() - t};}

function bundleFor(data, description) {
  const dataset = readJson(pkgDir, 'contribution/dataset.json');
  dataset.description = description; dataset.expected_counts = {records:records(data).length, assets:0};
  return {dataset, catalog:readJson(pkgDir, 'contribution/assets.catalog.json'), blobs:{}};
}

async function run({output = null} = {}) {
  const X = session('pale-classquatch-default-seed-', Driver), {dir, prepared} = X;
  const checks = [], out = {generated_by:'apps/classquatch/examples/default-seed.cjs', node:process.version, checks}, check = recorder(checks);
  const start = async (role, run_id, name, extra = {}) => {
    const r = await timed(() => X.start(APP, role, run_id, name, extra));
    return {client:r.value, ms:r.ms};
  };
  try {
    const seedBytes = fs.readFileSync(path.join(pkgDir, 'data/default-seed.json')), seed = JSON.parse(seedBytes);
    const schedule = readJson(pkgDir, 'data/staged-schedule.json');
    fs.writeFileSync(path.join(prepared.root, 'default-seed.bundle.json'), JSON.stringify(bundleFor(seed, 'Classquatch default seed data/default-seed.json at 2026-11-30T08:00:00-07:00 (evaluation dataset, source evaluation-dataset)')));
    const ref = 'apps/' + APP + '/';
    const assembly = {schema_version:1, apps:[{app_id:APP, version:prepared.model.get(APP).manifest.version, seed:ref + 'data/default-seed.json',
      binding:ref + 'fixtures/binding.json', policies:ref + 'fixtures/policies.json', bundle:'default-seed.bundle.json'}]};
    const assemblyFile = path.join(prepared.root, 'assembly.json');
    fs.writeFileSync(assemblyFile, JSON.stringify(assembly, null, 1));
    out.assembly = {app_id:APP, version:assembly.apps[0].version, seed:'data/default-seed.json', binding:'fixtures/binding.json', policies:'fixtures/policies.json',
      bundle:'contribution/dataset.json with expected_counts.records set to the default seed (' + records(seed).length + ') and the package asset catalog (no assets)',
      registry_clock:CLOCK, transport:'mcp-server.cjs --assembly FILE (runtime/core/runtime.cjs createRuntime assemblyFile); paths resolved inside the temporary registry root'};
    out.default_seed = {path:'data/default-seed.json', bytes:seedBytes.length, sha256:sha(seedBytes), records:records(seed).length, clock:CLOCK,
      over_line_limit:seedBytes.length > LINE_LIMIT};

    // ---- start and load ----------------------------------------------------------------------------
    const RUN = 'cq-default-seed-' + crypto.randomUUID().slice(0, 8);
    const infra = await start('infra', RUN, 'classquatch-default-seed-infra', {assembly:assemblyFile});
    const agent = await start('agent', RUN, 'classquatch-default-seed-agent', {assembly:assemblyFile});
    const I = infra.client, A = agent.client;
    const stateBytes = fs.statSync(path.join(dir, RUN, APP + '.json')).size;
    out.start = {infra_start_ms:ms(infra.ms), agent_start_ms:ms(agent.ms), state_file_bytes:stateBytes,
      note:'Spawn to initialize reply. Infra start includes reading the registry and assembly, validating the seed and writing the initial state file; Agent start validates the same assembly.'};
    const snap0 = await timed(() => I.call('env.snapshot'));
    const loadedSha = sha(JSON.stringify(snap0.value.snapshot.data));
    check('Infra state holds the default seed as loaded from the assembly', loadedSha === sha(JSON.stringify(seed)) && snap0.value.snapshot.virtual_now === CLOCK,
      {virtual_now:snap0.value.snapshot.virtual_now, records:records(snap0.value.snapshot.data).length});
    check('dataset quality checks pass on the default seed bundle', snap0.value.snapshot.resources.quality.automated_pass === true,
      {failed:snap0.value.snapshot.resources.quality.checks.filter(x => x.status !== 'pass').map(x => x.name), warnings:snap0.value.snapshot.resources.quality.warnings});

    // ---- reads ---------------------------------------------------------------------------------------
    const group = seed.deadline_groups.filter(g => g.status === 'confirmed' && Date.parse(g.due_at) > Date.parse(CLOCK)).sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at))[0];
    const reads = [['courses.list', {}], ['grades.get', {id:OUTCOME.course_id}], ['todo.list', {days:14}], ['calendar.ics', {id:group.group_id}]];
    out.reads = [];
    for (const [name, args] of reads) {
      const times = [];let last;
      for (let i = 0; i < 3; i++) {const r = await timed(() => A.call(T + name, args)); times.push(r.ms); last = r.value;}
      out.reads.push({tool:T + name, args, status:last.status, response_bytes:Buffer.byteLength(JSON.stringify(last)), ms:times.map(ms), median_ms:median(times)});
      check(name + ' returns ok on the default seed', last.status === 'ok', last.status === 'ok' ? null : last);
    }
    const coursesNow = (await A.call(T + 'courses.list', {course_status:'all'})).courses;
    out.reads_summary = {courses:coursesNow.length, active:coursesNow.filter(x => x.course_status === 'active').length, calendar_group:group.group_id};

    // ---- writes --------------------------------------------------------------------------------------
    let version = await snapshotVersion(I);
    const unread = (await A.call(T + 'announcements.list', {read_state:'unread'})).announcements[0];
    const writes = [
      ['announcements.mark', {id:unread.announcement_id, read_state:'read'}],
      ['discussions.post', {id:BOOKING, text:'The irrigation ditches from the 1870s still decide who gets water first in a dry year on the Front Range.'}]];
    out.writes = [];
    for (const [name, args] of writes) {
      const r = await timed(() => A.call(T + name, {...args, expected_version:version, request_id:'default-seed-' + name.replace(/\./g, '-')}));
      out.writes.push({tool:T + name, id:args.id, status:r.value.status, ms:ms(r.ms), version_after:r.value.version});
      check(name + ' commits on the default seed', r.value.status === 'committed', r.value.status === 'committed' ? null : r.value);
      version = r.value.version || version;
    }

    // ---- snapshot and reset round trip -----------------------------------------------------------------
    const snap = await timed(() => I.call('env.snapshot'));
    out.snapshot = {ms:ms(snap.ms), first_snapshot_ms:ms(snap0.ms), bytes:Buffer.byteLength(JSON.stringify(snap.value)), version:snap.value.version, audit_rows:snap.value.snapshot.audit.length};
    const reset = await timed(() => I.call('env.reset', {expected_version:snap.value.version}));
    const after = await I.call('env.snapshot');
    const restored = sha(JSON.stringify(after.snapshot.data)) === sha(JSON.stringify(seed));
    out.reset = {ms:ms(reset.ms), status:reset.value.status, version_after:after.version, virtual_now:after.snapshot.virtual_now, data_equals_seed:restored, audit_rows:after.snapshot.audit.length};
    check('env.reset restores the default seed (data SHA-256), the clock, the next epoch and an audit holding only the reset', reset.value.status === 'ready' && restored &&
      after.snapshot.virtual_now === CLOCK && after.snapshot.audit.length === 1 && after.snapshot.audit[0].tool === 'env.reset' && after.version.epoch === snap.value.version.epoch + 1, out.reset);
    const unreadAgain = (await A.call(T + 'announcements.get', {id:unread.announcement_id}));
    check('the Agent read after reset shows the reset (announcement unread again)', JSON.stringify(unreadAgain).includes('"read_state":"unread"'));
    version = after.version;

    // ---- bookings versus activity on one December outcome ---------------------------------------------
    const outcomeRow = async () => {
      const g = await A.call(T + 'grades.get', {id:OUTCOME.course_id}), a = await A.call(T + 'assignments.get', {id:OUTCOME.item_id});
      const sub = await A.call(T + 'submissions.get', {id:a.assignment.submission_id}), row = g.grades.items.find(x => x.item_id === OUTCOME.item_id);
      return {as_of:g.as_of, grade_status:row.grade_status, score:row.score, posted:row.posted, item_status:a.assignment.item_status,
        feedback:[].concat(sub.feedback || []).map(f => ({feedback_id:f.feedback_id, posted_at:f.posted_at}))};
    };
    const todoBefore = await A.call(T + 'todo.list', {days:14});
    const booked = todoBefore.items.find(x => x.item_id === BOOKING);
    const demo = {outcome:OUTCOME, booking:{item_id:BOOKING, in_todo_before_replay:!!booked, due_at:booked?.due_at || null}};
    demo.before = await outcomeRow();
    const target = schedule.findIndex(e => e.event_id === OUTCOME.grade_event), fbIndex = schedule.findIndex(e => e.event_id === OUTCOME.feedback_event);
    const applied = [], apply = async e => {
      const r = await timed(() => I.call('env.apply_event', {expected_version:version, event:e}));
      applied.push({event_id:e.event_id, at:e.at, operation:e.operation.slice(T.length), status:r.value.status, ms:ms(r.ms), ...(r.value.status === 'committed' ? {} : {message:r.value.message})});
      if (r.value.status === 'committed') version = r.value.version;
      return r.value;
    };
    for (let i = 0; i < target; i++) await apply(schedule[i]);
    const adv = await I.call('env.advance_time', {expected_version:version, virtual_now:schedule[target].at, request_id:'default-seed-advance-to-outcome'});
    version = adv.version;
    demo.clock_at_outcome_without_event = {virtual_now:adv.virtual_now, ...(await outcomeRow())};
    await apply(schedule[target]);
    demo.after_grade_event = await outcomeRow();
    for (let i = target + 1; i <= fbIndex; i++) await apply(schedule[i]);
    demo.after_feedback_event = await outcomeRow();
    demo.events_applied_before_outcome = target;
    check('booking: a December due date (' + BOOKING + ') is in the seed before any event', !!booked && Date.parse(booked.due_at) > Date.parse(CLOCK));
    check('activity: the ' + OUTCOME.item_id + ' grade is absent at the seed clock and at its own instant without its event', demo.before.score === null && demo.clock_at_outcome_without_event.score === null && !demo.before.posted,
      {before:demo.before, at_instant:demo.clock_at_outcome_without_event});
    check('activity: the grade is present through the public read once ' + OUTCOME.grade_event + ' is applied', demo.after_grade_event.score === schedule[target].payload.score && demo.after_grade_event.posted === true, demo.after_grade_event);
    check('activity: the feedback is absent until ' + OUTCOME.feedback_event + ' is applied, then present', !demo.before.feedback.length && !demo.after_grade_event.feedback.length &&
      demo.after_feedback_event.feedback.some(f => f.feedback_id === schedule[fbIndex].payload.feedback_id), demo.after_feedback_event.feedback);
    out.bookings_versus_activity = demo;

    // ---- the whole schedule ------------------------------------------------------------------------------
    for (let i = fbIndex + 1; i < schedule.length; i++) await apply(schedule[i]);
    const rejected = applied.filter(x => x.status !== 'committed'), times = applied.map(x => x.ms);
    const final = (await A.call(T + 'courses.list', {course_status:'all'})).courses, endSnap = await I.call('env.snapshot');
    out.schedule = {path:'data/staged-schedule.json', events:schedule.length, applied:applied.length, committed:applied.length - rejected.length, rejected,
      first_at:schedule[0].at, last_at:schedule[schedule.length - 1].at, total_ms:ms(times.reduce((a, b) => a + b, 0)), median_ms:median(times), max_ms:ms(Math.max(...times)),
      virtual_now_after:endSnap.snapshot.virtual_now, courses_concluded:final.filter(x => x.course_status === 'concluded').length, courses:final.length,
      runtime_assets_after:endSnap.snapshot.resources.bundle.catalog.assets.length, applied_events:applied};
    check('all ' + schedule.length + ' staged events commit in at order with no rejection', applied.length === schedule.length && rejected.length === 0, rejected.length ? rejected : null);

    // ---- env.load_seed: the 2 MiB line limit and the slice route -------------------------------------------
    const RUN2 = 'cq-slice-' + crypto.randomUUID().slice(0, 8);
    const sInfra = await start('infra', RUN2, 'classquatch-slice-infra'), sAgent = await start('agent', RUN2, 'classquatch-slice-agent');
    let v2 = await snapshotVersion(sInfra.client);
    const bigLine = Buffer.byteLength(JSON.stringify({jsonrpc:'2.0', id:0, method:'tools/call', params:{name:'env.load_seed', arguments:{expected_version:v2, data:seed, virtual_now:CLOCK}}}));
    let refusal = null;
    try {await sInfra.client.call('env.load_seed', {expected_version:v2, data:seed, virtual_now:CLOCK});} catch (e) {refusal = e.message;}
    const sliceDir = path.join(dir, 'slice'), timeline = S.loadTimeline(path.join(pkgDir, 'data/timeline.json')), slices = [];
    fs.mkdirSync(sliceDir, {recursive:true});
    for (const clock of SLICE_CLOCKS) {
      const tag = clock.replace(/[^0-9T]/g, '').slice(0, 13), t0 = performance.now(), cut = S.slice(timeline, clock);
      const sliceFile = path.join(sliceDir, 'seed-' + tag + '.json');
      fs.writeFileSync(sliceFile, JSON.stringify(cut.seed) + '\n');
      const sliceMs = performance.now() - t0, sliceBytes = fs.statSync(sliceFile).size;
      const loadArgs = {expected_version:v2, data:cut.seed, virtual_now:clock, request_id:'default-seed-slice-' + tag.slice(0, 8),
        bundle:bundleFor(cut.seed, 'Classquatch slice of data/timeline.json at ' + clock + ' (scripts/slice-seed.cjs)')};
      const line = Buffer.byteLength(JSON.stringify({jsonrpc:'2.0', id:0, method:'tools/call', params:{name:'env.load_seed', arguments:loadArgs}}));
      const load = await timed(() => sInfra.client.call('env.load_seed', loadArgs));
      if (load.value.status === 'ready') v2 = load.value.version;
      const listed = load.value.status === 'ready' ? await sAgent.client.call(T + 'courses.list', {course_status:'all'}) : null;
      const row = {clock, seed_bytes:sliceBytes, records:records(cut.seed).length, scheduled_events:cut.schedule.length, dropped_steps:cut.dropped.length, slice_ms:ms(sliceMs),
        request_line_bytes:line, line_limit_bytes:LINE_LIMIT, headroom_bytes:LINE_LIMIT - line, under_limit:line < LINE_LIMIT,
        status:load.value.status, loaded:load.value.loaded ?? null, ms:ms(load.ms), version_after:load.value.version, ...(load.value.status === 'ready' ? {} : {message:load.value.message}),
        agent_courses_list:listed && {status:listed.status, as_of:listed.as_of, courses:listed.courses.length, terms:[...new Set(listed.courses.map(x => x.term_id))]}};
      slices.push(row);
      check('the ' + clock.slice(0, 10) + ' slice loads through MCP env.load_seed under 2 MiB and the Agent reads it at its clock', row.under_limit && row.status === 'ready' && listed?.status === 'ok' && listed.as_of === clock,
        {request_line_bytes:line, status:load.value.status, message:load.value.message, as_of:listed?.as_of});
    }
    out.load_seed = {
      line_limit_bytes:LINE_LIMIT,
      default_seed:{request_line_bytes:bigLine, refused:refusal,
        reading:'Platform limit: runtime/core/mcp.cjs refuses any MCP request line over 2 MiB before parsing it, so env.load_seed cannot carry the default seed; it is loaded through --assembly instead.'},
      slices_produced_by:'scripts/slice-seed.cjs (slice() with the replay check), written to a temporary directory; loaded one after another into one Infra connection, each with the version the previous load returned',
      slices};
    check('env.load_seed with the default seed is refused by the 2 MiB transport limit', bigLine > LINE_LIMIT && /Request too large/.test(refusal || ''), {request_line_bytes:bigLine, refused:refusal});

    out.passed = checks.every(x => x.passed);
    const json = JSON.stringify(out, null, 1) + '\n';
    if (/"\/(home|tmp|Users|var)\//.test(json)) throw new Error('Evidence would contain an absolute path');
    if (output) writeJson(output, out, 1);
    return out;
  } finally {
    await X.closeClients();
    X.cleanup();
  }
}

if (require.main === module) {
  run({output:process.argv[2] || null}).then(r => {
    const s = r.start, rd = Object.fromEntries(r.reads.map(x => [x.tool.slice(T.length), x.median_ms]));
    console.log((r.passed ? 'PASSED' : 'FAILED') + ': default seed ' + r.default_seed.bytes + ' B / ' + r.default_seed.records + ' records via --assembly; start infra ' + s.infra_start_ms + ' ms, agent ' + s.agent_start_ms +
      ' ms; reads ' + Object.entries(rd).map(([k, v]) => k + ' ' + v).join(', ') + ' ms; writes ' + r.writes.map(w => w.tool.slice(T.length) + ' ' + w.ms).join(', ') + ' ms; snapshot ' + r.snapshot.bytes + ' B ' + r.snapshot.ms +
      ' ms; reset ' + r.reset.ms + ' ms; ' + r.schedule.committed + '/' + r.schedule.events + ' events committed; slices ' + r.load_seed.slices.map(x => x.clock.slice(0, 10) + ' ' + x.seed_bytes + ' B line ' + x.request_line_bytes + ' B ' + x.status).join(', ') + '; ' + r.checks.filter(x => x.passed).length + '/' + r.checks.length + ' checks');
    process.exit(r.passed ? 0 : 1);
  }).catch(e => {console.error(e.stack || e); process.exit(1);});
}
module.exports = {run};
