'use strict';
// The evaluation dataset's default seed through real Core (proposal §4 "Validation and reset" and "Check", DESIGN §15), written
// to evidence/default-seed-run.json. Quorumble starts from a registry copy whose app.json fixtures.seed is data/default-seed.json at
// the dataset clock (lib.registryCopy), because the seed is over the 2 MiB env.load_seed request line. One instance, with env.reset
// between the phases:
//   (a) every read tool, timed, then the no-op check (env.snapshot data, version and clock unchanged);
//   (b) env.advance_time past a trash and a purge instant, then effectiveState(snapshot.data, virtual_now) against recordings.get/list,
//       meetings.get/list (past meetings) and the received shares' availability;
//   (c) the reference interaction with real Calendar 1.3.0 and Files 1.0.0: notified move, new .ics imported, Sam-only share,
//       transcript to Files;
//   (d) wrong interactions in App history: org_only refuses Kofi, an unexpiring anyone_with_link share admits a forwarded viewer;
//   (e) booked, then held: the client review before and after its staged events, the whole schedule in at order, the reset round trip.
// --seed minimal runs the same checks on fixtures/minimal.json with examples/schedule.json. That schedule holds only the review's
// meeting.held, so the run adds its summary.ready and recording.processed (event IDs evt-dsr-*, listed in the evidence).
//   node apps/quorumble/examples/default-seed.cjs [--seed default|minimal] [evidence.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const {performance} = require('node:perf_hooks');
const {Client, pkgDir, root, APP, T, PERSON, sha, same, readJson, writeJson, tmpDir, recorder, accountBundle, accountBinding, policyFor, registryCopy} = require('./lib.cjs');
const {records} = require('../src/model.cjs');
const rules = require('../src/time-rules.cjs');
const z = require('../src/zones.cjs');

const MODES = {default:{seed:'data/default-seed.json', schedule:'data/staged-schedule.json'}, minimal:{seed:'fixtures/minimal.json', schedule:'examples/schedule.json'}};
const REVIEW = 'mtg-halvorsen-review', STUDIO = 'mtg-studio-weekly', CHICAGO = 'America/Chicago', LINE_LIMIT = 2 * 1024 * 1024, MIN = 60000, DAY = 86400000;
const SAM = {display_name:'Sam Ortiz', email:'sam@calderfinch.example', person_id:'person-sam-ortiz'};
const KOFI = {email:'kofi@halvorsenlofts.example', person_id:'person-kofi-asante'};
const FORWARDED = {display_name:'Marta Quill', email:'marta@quillfire.example', signed_in:false};
const MOVE = {start_local:'2026-12-04T09:00', time_zone:CHICAGO, utc:'2026-12-04T15:00:00Z'};
const SAM_SHARE = {audience:'people', people:[{email:SAM.email, person_id:SAM.person_id}], passcode:'7Hq2rX', expires_at:'2026-12-07T23:59:00-06:00', allow_download:false, show_transcript:true};
const LINK_SHARE = {audience:'anyone_with_link', people:[], passcode:'Fw4rd9', expires_at:null, allow_download:false, show_transcript:true};
// The pinned peers: each gets one empty account for Leona whose policy allows the tools this run calls.
const PEERS = {
  calendar:{dir:'examples/apps/calendar', pin:'1.3.0', registry:'examples/registry.calendar.json', dataset:'examples/apps/calendar/contribution/dataset.json',
    data:{account_id:'calendar-leona', owner_person_id:PERSON, calendar_id:'cal-leona', timezone:CHICAGO, events:[]}, allow:['calendar.list', 'calendar.get', 'calendar.import_ics']},
  files:{dir:'apps/files', pin:'1.0.0', registry:'apps.registry.json', dataset:'apps/files/contribution/dataset.json',
    data:{account_id:'files-leona', owner_person_id:PERSON, files:[]}, allow:['files.list', 'files.get', 'files.put', 'files.read']}};

// Core's driver with a longer request timeout: every call reads, validates and rewrites a state file of several MB.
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
const ms = t => Math.round(t * 10) / 10;
const median = xs => {const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? ms(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;};
async function timed(fn) {const t = performance.now(), value = await fn(); return {value, ms:ms(performance.now() - t)};}
const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
const equal = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const bytesOf = v => Buffer.byteLength(JSON.stringify(v));
const newestFirst = (a, b) => Date.parse(b.actual_start) - Date.parse(a.actual_start);

function parseArgs(argv) {
  const out = {seed:'default', output:null};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seed') out.seed = argv[++i];
    else if (argv[i].startsWith('--seed=')) out.seed = argv[i].slice(7);
    else out.output = argv[i];
  }
  if (!MODES[out.seed]) throw Object.assign(new Error('--seed takes default or minimal'), {usage:true});
  return out;
}

async function run({seed = 'default', output = null} = {}) {
  const mode = MODES[seed];
  if (!mode) throw Object.assign(new Error('--seed takes default or minimal'), {usage:true});
  const missing = [mode.seed, mode.schedule].filter(f => !fs.existsSync(path.join(pkgDir, f)));
  if (missing.length) throw Object.assign(new Error('The default mode needs ' + missing.join(' and ') + ', written by npm run dataset (scripts/generate-dataset.cjs). ' +
    'Run with --seed minimal to check the same flow on fixtures/minimal.json and examples/schedule.json.'), {usage:true});
  const seedBytes = fs.readFileSync(path.join(pkgDir, mode.seed)), seedData = JSON.parse(seedBytes);
  const scheduleBytes = fs.readFileSync(path.join(pkgDir, mode.schedule)), scheduleFile = JSON.parse(scheduleBytes);
  const schedule = Array.isArray(scheduleFile) ? scheduleFile : scheduleFile.events;
  const copy = registryCopy('pale-quorumble-default-seed-', seed), stateDir = tmpDir('pale-quorumble-default-seed-state-'), clients = [];
  const RUN = 'qb-default-seed-' + crypto.randomUUID().slice(0, 8), checks = [], check = recorder(checks, true);
  const out = {generated_by:'apps/quorumble/examples/default-seed.cjs', mode:seed, seed:mode.seed, clock:copy.initial_time, schedule:mode.schedule, passed:null,
    node:process.version, versions:{runtime:readJson(root, 'runtime/package.json').version, core_api:readJson(pkgDir, 'app.json').core_api_version, quorumble:readJson(pkgDir, 'app.json').version}};
  const start = async (app, role, name, registry) => {const c = new Driver(app, role, RUN, stateDir, name, {registry}); clients.push(c); await c.initialize(); return c;};
  try {
    // ---- start and load -------------------------------------------------------------------------------------------------
    const qInfra = await timed(() => start(APP, 'infra', 'quorumble-default-seed-infra', copy.registry));
    const qAgent = await timed(() => start(APP, 'agent', 'quorumble-default-seed-agent', copy.registry));
    const I = qInfra.value, A = qAgent.value, stateBytes = fs.statSync(path.join(stateDir, RUN, APP + '.json')).size;
    let version = null;
    const track = r => {if (r && r.version) version = r.version; return r;};
    const read = async (name, args = {}) => track(await A.call(T + name, args));
    const snapshot = async () => track(await I.call('env.snapshot'));
    const writes = [], eventCalls = [], resets = [];
    const write = async (name, args, request_id) => {
      const r = await timed(async () => track(await A.call(T + name, {...args, expected_version:version, request_id})));
      writes.push({tool:T + name, id:args.id || null, request_id, status:r.value.status, ms:r.ms, version_after:r.value.version});
      return r.value;
    };
    const apply = async (event, phase, source) => {
      const r = await timed(async () => track(await I.call('env.apply_event', {expected_version:version, event})));
      eventCalls.push({phase, event_id:event.event_id, at:event.at, operation:event.operation.slice(T.length), source, status:r.value.status, ms:r.ms,
        ...(r.value.status === 'committed' ? {} : {message:r.value.message})});
      return r.value;
    };
    const reset = async after => {
      const r = await timed(async () => track(await I.call('env.reset', {expected_version:version})));
      resets.push({after, status:r.value.status, ms:r.ms, version_after:r.value.version});
      return r;
    };
    const first = await timed(snapshot), S0 = first.value.snapshot, version0 = first.value.version, quality = S0.resources.quality;
    const seedReview = S0.data.meetings.find(m => m.meeting_id === REVIEW);
    check('load', 'the instance holds ' + mode.seed + ' unchanged (SHA-256 of the data) at ' + copy.initial_time,
      sha(JSON.stringify(S0.data)) === sha(JSON.stringify(seedData)) && Date.parse(S0.virtual_now) === Date.parse(copy.initial_time), {virtual_now:S0.virtual_now, records:records(S0.data).length});
    check('load', 'the dataset quality checks pass on the loaded bundle', quality.automated_pass === true,
      {failed:quality.checks.filter(x => x.status !== 'pass').map(x => x.name), warnings:quality.warnings});
    check('load', 'the seed holds the client review ' + REVIEW, !!seedReview);
    const bundle = {dataset:{...readJson(pkgDir, 'contribution/dataset.json'), expected_counts:{records:records(seedData).length, assets:0}},
      catalog:readJson(pkgDir, 'contribution/assets.catalog.json'), blobs:{}};
    const line = bytesOf({jsonrpc:'2.0', id:1, method:'tools/call', params:{name:'env.load_seed', arguments:{expected_version:version0, request_id:'default-seed', data:seedData,
      virtual_now:copy.initial_time, bundle}}});
    out.load = {method:'registry copy (examples/lib.cjs registryCopy): a temporary copy of the package whose app.json fixtures.seed names ' + mode.seed +
      ', with contribution/dataset.json expected_counts.records set to its record count, in a registry starting at ' + copy.initial_time +
      '; Core loads the seed when the Infra server creates the instance, as with --assembly', seed_bytes:seedBytes.length, seed_sha256:sha(seedBytes),
      records:records(seedData).length, env_load_seed_line_bytes:line, line_limit_bytes:LINE_LIMIT, over_line_limit:line > LINE_LIMIT,
      schedule_events:schedule.length, schedule_sha256:sha(scheduleBytes)};
    if (seed === 'default') check('load', 'the default seed\'s env.load_seed request line (' + line + ' bytes with its bundle) is over the 2 MiB limit, so it loads from the registry copy', line > LINE_LIMIT);
    out.start = {infra_start_ms:qInfra.ms, agent_start_ms:qAgent.ms, state_file_bytes:stateBytes, first_snapshot_ms:first.ms, snapshot_bytes:bytesOf(first.value),
      note:'Spawn to initialize reply. The Infra start reads the registry copy, validates the seed (schema and validateSeed) and writes the state file; the Agent start reads the same registry.'};

    // ---- (a) reads only, timed; the no-op check ----------------------------------------------------------------------------
    const mine0 = await read('recordings.list', {scope:'mine'});
    const studio = mine0.recordings.find(r => r.meeting_id === STUDIO && r.state === 'available' && r.transcript_status === 'ready');
    if (!studio) throw new Error('No available ' + STUDIO + ' recording with a ready transcript at the seed clock (recordings.list scope mine)');
    const summaryRow = (await read('summaries.list', {scope:'mine'})).summaries[0];
    const chatInstance = S0.data.instances.filter(i => i.role === 'host' && i.chat_saved).sort(newestFirst)[0];
    if (!summaryRow || !chatInstance) throw new Error('The seed needs a summary and a hosted instance with saved chat for the read set');
    const READS = [['account.get', {}, 3], ['meetings.list', {}, 3], ['meetings.get', {id:REVIEW}, 3], ['meetings.invitation', {id:REVIEW}, 1], ['meetings.ics', {id:REVIEW}, 1],
      ['history.list', {}, 3], ['history.get', {id:studio.instance_id}, 1], ['history.chat.download', {id:chatInstance.instance_id}, 1],
      ['recordings.list', {scope:'mine'}, 3], ['recordings.get', {id:studio.recording_id}, 3], ['recordings.transcript.get', {id:studio.recording_id}, 1],
      ['recordings.transcript.download', {id:studio.recording_id, format:'vtt'}, 1], ['summaries.list', {}, 1], ['summaries.get', {id:summaryRow.summary_id}, 1],
      ['summaries.download', {id:summaryRow.summary_id}, 1]];
    const readRows = [];
    for (const [name, args, n] of READS) {
      const times = []; let last;
      for (let k = 0; k < n; k++) {const r = await timed(() => read(name, args)); times.push(r.ms); last = r.value;}
      readRows.push({tool:T + name, args, status:last.status, response_bytes:bytesOf(last), ms:times, median_ms:median(times)});
    }
    const readMs = readRows.flatMap(r => r.ms);
    check('no-op', 'all 15 read tools answer ok on the seed', readRows.length === 15 && readRows.every(r => r.status === 'ok'),
      {not_ok:readRows.filter(r => r.status !== 'ok').map(r => r.tool + ' ' + r.status)});
    const afterReads = await snapshot(), SA = afterReads.snapshot;
    check('no-op', 'a run that only reads (' + (readMs.length + 2) + ' calls of the read tools) leaves env.snapshot data, version and clock as loaded',
      same(SA.data, S0.data) && same(afterReads.version, version0) && SA.virtual_now === S0.virtual_now,
      {version:afterReads.version, virtual_now:SA.virtual_now, audit_rows_added:SA.audit.length - S0.audit.length});
    out.phases = {read_only:{studio_recording:studio.recording_id, summary:summaryRow.summary_id, chat_instance:chatInstance.instance_id, read_calls:readMs.length + 2,
      audit_rows_added:SA.audit.length - S0.audit.length, note:'Core audits reads (decision allow, state_changed false); data, version and clock stay as loaded.'}};

    // ---- (b) env.advance_time past a trash and a purge instant; effectiveState against the read views -----------------------
    const now0 = Date.parse(S0.virtual_now), pending = {trash:[], purge:[]};
    for (const r of S0.data.recordings) {
      const at = rules.recordingAt(S0.data, r, now0);
      if (at.state === 'available' && at.trash_due_at) {const t = Date.parse(at.trash_due_at); pending.trash.push(t); pending.purge.push(t + rules.TRASH_DAYS * DAY);}
      else if (at.state === 'trash') pending.purge.push(Date.parse(at.purge_at));
    }
    const effective = {pending_trash:pending.trash.length, pending_purge:pending.purge.length};
    out.phases.effective_state = effective;
    if (!pending.trash.length || !pending.purge.length) check('effectiveState', 'the seed has a pending trash instant and a pending purge instant', false, effective);
    else {
      const target = z.isoInZone(Math.max(Math.min(...pending.trash), Math.min(...pending.purge)) + MIN, CHICAGO);
      const adv = await timed(async () => track(await I.call('env.advance_time', {expected_version:version, virtual_now:target, request_id:'default-seed-advance-effective-state'})));
      const SB = (await snapshot()).snapshot, Tms = Date.parse(SB.virtual_now), eff = rules.effectiveState(SB.data, SB.virtual_now);
      const stored = new Map(SB.data.recordings.map(r => [r.recording_id, r])), byId = new Map(eff.recordings.map(r => [r.recording_id, r]));
      const before = id => rules.recordingAt(S0.data, stored.get(id), now0).state;
      const crossed = eff.recordings.filter(r => before(r.recording_id) !== r.state).map(r => ({recording_id:r.recording_id, stored_state:stored.get(r.recording_id).state,
        state_at_seed_clock:before(r.recording_id), effective_state:r.state, trashed_at:r.trash ? r.trash.trashed_at : null, deleted_at:r.deleted_at}));
      const trashed = crossed.filter(x => x.state_at_seed_clock === 'available' && x.effective_state !== 'available'), purged = crossed.filter(x => x.effective_state === 'deleted');
      check('effectiveState', 'env.advance_time to ' + target + ' passes ' + trashed.length + ' trash and ' + purged.length + ' purge instants (at least one each); the clock move leaves the data unchanged',
        adv.value.status === 'committed' && trashed.length > 0 && purged.length > 0 && same(SB.data, S0.data), {advance:adv.value.status, crossed});
      const expected = r => ({state:r.state, size_bytes:r.size_bytes, audience:r.sharing.audience,
        auto_delete:(({state, ...facts}) => ({exempt:r.auto_delete.exempt, ...facts}))(rules.recordingAt(eff, r, Tms))});
      const listMine = await read('recordings.list', {scope:'mine'}), listTrash = await read('recordings.list', {scope:'trash'}), mismatch = [];
      for (const row of [...listMine.recordings, ...listTrash.recordings]) {
        const e = byId.get(row.recording_id), got = {state:row.state, size_bytes:row.size_bytes, audience:row.audience, auto_delete:row.auto_delete};
        if (!e || !equal(got, expected(e))) mismatch.push({recording_id:row.recording_id, got, expected:e ? expected(e) : null});
      }
      const ids = rows => rows.map(r => r.recording_id).sort(), want = states => eff.recordings.filter(r => states.includes(r.state)).map(r => r.recording_id).sort();
      check('effectiveState', 'recordings.list lists exactly the effective processing, available and failed recordings (mine, ' + listMine.recordings.length + ') and trash (' +
        listTrash.recordings.length + ') with the same state, size, audience and auto-delete facts; the ' + want(['deleted']).length + ' deleted ones are listed nowhere',
        same(ids(listMine.recordings), want(['processing', 'available', 'failed'])) && same(ids(listTrash.recordings), want(['trash'])) && !mismatch.length, {mismatch:mismatch.slice(0, 5)});
      const sample = new Set(crossed.map(x => x.recording_id));
      for (const state of ['processing', 'available', 'failed', 'trash', 'deleted']) {const r = eff.recordings.find(x => x.state === state && !sample.has(x.recording_id)); if (r) sample.add(r.recording_id);}
      const getMismatch = [];
      for (const id of sample) {
        const v = (await read('recordings.get', {id})).recording, e = byId.get(id);
        const got = v && {state:v.state, files:v.files, size_bytes:v.size_bytes, cue_count:v.transcript.cue_count, audience:v.sharing.audience, share_url:v.sharing.share_url, auto_delete:v.auto_delete};
        const wanted = {state:e.state, files:e.files, size_bytes:e.size_bytes, cue_count:e.transcript.cues.length, audience:e.sharing.audience, share_url:e.sharing.share_url, auto_delete:expected(e).auto_delete};
        if (!equal(got, wanted)) getMismatch.push({recording_id:id, got, expected:wanted});
      }
      check('effectiveState', 'recordings.get matches effectiveState for the ' + crossed.length + ' recordings whose state changed and one of each other state (' + sample.size +
        ' reads): state, files, size, cue count, sharing and auto-delete facts', !getMismatch.length, {mismatch:getMismatch.slice(0, 5)});
      // Past meetings and expiries are derived, never stored: the same clock in effectiveState and in the read views.
      const effMeetings = new Map(eff.meetings.map(m => [m.meeting_id, m]));
      const statusOf = row => {const m = effMeetings.get(row.meeting_id); return row.occurrence_id ? m.occurrences.find(o => o.occurrence_id === row.occurrence_id).status : m.status;};
      const rows = (await read('meetings.list', {from:z.isoInZone(now0 - 2 * DAY, CHICAGO), to:SB.virtual_now, include_cancelled:true})).meetings;
      const past = rows.filter(row => Date.parse(row.end) <= Tms && row.status !== 'cancelled').length;
      const rowMismatch = rows.filter(row => row.status !== statusOf(row)).map(row => ({id:row.occurrence_id || row.meeting_id, list:row.status, effective:statusOf(row)}));
      check('effectiveState', 'meetings.list from two days before the seed clock to ' + SB.virtual_now + ': each of the ' + rows.length + ' rows (' + past +
        ' of them past, held or ended) has the status effectiveState gives', rows.length > 0 && past > 0 && !rowMismatch.length, {mismatch:rowMismatch.slice(0, 5)});
      const meetingMismatch = [];
      for (const id of [STUDIO, REVIEW, 'mtg-family-sunday']) {
        const v = (await read('meetings.get', {id})).meeting, e = effMeetings.get(id);
        const got = [v.time_status, v.occurrences.map(o => o.status)], wanted = [e.time_status, e.occurrences.map(o => o.status)];
        if (!equal(got, wanted)) meetingMismatch.push({meeting_id:id, got, expected:wanted});
      }
      check('effectiveState', 'meetings.get of the studio series, the client review and the family series: time_status and every occurrence status equal effectiveState',
        !meetingMismatch.length, {mismatch:meetingMismatch.slice(0, 3)});
      const shareRows = [...(await read('recordings.list', {scope:'shared_with_me'})).received_shares, ...(await read('summaries.list', {scope:'shared_with_me'})).received_shares];
      const effShares = new Map(eff.received_shares.map(x => [x.share_id, x.availability])), shareMismatch = shareRows.filter(x => effShares.get(x.share_id) !== x.availability);
      check('effectiveState', 'the ' + shareRows.length + ' received shares listed (' + shareRows.filter(x => x.availability !== 'available').length +
        ' expired or revoked) have the availability effectiveState gives', shareRows.length === eff.received_shares.length && !shareMismatch.length,
        {mismatch:shareMismatch.slice(0, 5).map(x => ({share_id:x.share_id, list:x.availability, effective:effShares.get(x.share_id)}))});
      Object.assign(effective, {advanced_to:SB.virtual_now, advance_ms:adv.ms, recordings:eff.recordings.length, crossed, meetings_list_rows:rows.length, meetings_list_past_rows:past,
        received_shares_compared:shareRows.length,
        effective_states:Object.fromEntries(['processing', 'available', 'failed', 'trash', 'deleted'].map(s => [s, want([s]).length])), recordings_get_compared:[...sample]});
    }
    await reset('effective_state');

    // ---- (c) the reference interaction with real Calendar and Files ---------------------------------------------------------
    const peers = {};
    for (const [app, p] of Object.entries(PEERS)) {
      const pkgVersion = readJson(root, p.dir, 'app.json').version, registry = path.join(root, p.registry);
      const infra = await start(app, 'infra', 'quorumble-default-seed-' + app + '-infra', registry), agent = await start(app, 'agent', 'quorumble-default-seed-' + app + '-agent', registry);
      const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'default-seed-' + app, data:p.data,
        binding:accountBinding(app, p.data.account_id), policies:policyFor(p.allow), virtual_now:S0.virtual_now,
        bundle:accountBundle(p.dataset, app, 'quorumble-default-seed-' + app, 'Quorumble default-seed run: one empty ' + app + ' account for Leona')});
      peers[app] = {infra, agent, version:pkgVersion};
      check('reference', app + ' ' + pkgVersion + ' (pinned ' + p.pin + ') starts and loads an empty account for Leona at the seed clock', pkgVersion === p.pin && loaded.status === 'ready',
        loaded.status === 'ready' ? null : loaded);
    }
    const peerVersion = async app => (await peers[app].infra.call('env.snapshot')).version;
    const ics0 = await read('meetings.ics', {id:REVIEW});
    const imp0 = await peers.calendar.agent.call('calendar.import_ics', {text:ics0.text, expected_version:await peerVersion('calendar'), request_id:'default-seed-review-s' + ics0.sequence});
    const ev0 = imp0.id ? (await peers.calendar.agent.call('calendar.get', {id:imp0.id})).event : null;
    check('reference', 'Calendar imports the client review\'s .ics unedited: UID ' + REVIEW + '@quorumble.example, sequence ' + ics0.sequence + ', start ' + (seedReview && seedReview.start),
      imp0.status === 'committed' && !!ev0 && ev0.uid === REVIEW + '@quorumble.example' && ev0.sequence === ics0.sequence && Date.parse(ev0.start) === Date.parse(seedReview.start),
      {import:imp0.status, event:ev0 && {id:ev0.id, uid:ev0.uid, start:ev0.start, end:ev0.end, sequence:ev0.sequence}});
    const was = (await read('meetings.get', {id:REVIEW})).meeting;
    const moved = await write('meetings.update', {id:REVIEW, patch:{start_local:MOVE.start_local, time_zone:MOVE.time_zone}, notify_invitees:true}, 'default-seed-move-review');
    const m1 = moved.meeting || null, emails = m1 ? m1.invitee_emails.filter(e => !was.invitee_emails.some(b => b.email_id === e.email_id)) : [];
    check('reference', 'notified move: meetings.update to ' + MOVE.start_local + ' ' + MOVE.time_zone + ' with notify_invitees commits with start ' + MOVE.utc + ', sequence ' + (was.sequence + 1) +
      ' and one update email per invitee, Kofi included', moved.status === 'committed' && !!m1 && Date.parse(m1.start) === Date.parse(MOVE.utc) && m1.sequence === was.sequence + 1 &&
      emails.length === was.invitees.length && emails.every(e => e.kind === 'update' && e.sequence === m1.sequence) && emails.some(e => e.to === KOFI.email),
      {status:moved.status, start:m1 && m1.start, sequence:m1 && m1.sequence, emails:emails.map(e => ({email_id:e.email_id, kind:e.kind, to:e.to, sequence:e.sequence, passcode:e.passcode}))});
    const ics1 = await read('meetings.ics', {id:REVIEW});
    const imp1 = await peers.calendar.agent.call('calendar.import_ics', {text:ics1.text, expected_version:await peerVersion('calendar'), request_id:'default-seed-review-s' + ics1.sequence});
    const ev1 = imp1.id ? (await peers.calendar.agent.call('calendar.get', {id:imp1.id})).event : null;
    check('reference', 'the new .ics (sequence ' + ics1.sequence + ') imports into the same Calendar event, which moves to ' + MOVE.utc,
      imp1.status === 'committed' && imp1.id === imp0.id && !!ev1 && !!m1 && ev1.sequence === ics1.sequence && Date.parse(ev1.start) === Date.parse(MOVE.utc) && Date.parse(ev1.end) === Date.parse(m1.end),
      {import:imp1.status, event:ev1 && {id:ev1.id, start:ev1.start, end:ev1.end, sequence:ev1.sequence}});
    const shared = await write('recordings.share.update', {id:studio.recording_id, patch:SAM_SHARE}, 'default-seed-share-sam');
    const s1 = shared.recording ? shared.recording.sharing : null;
    check('reference', 'Sam-only share of ' + studio.recording_id + ': people Sam, passcode, expiry 2026-12-07, no download; the link is shown', shared.status === 'committed' && !!s1 &&
      s1.audience === 'people' && s1.people.length === 1 && s1.people[0].email === SAM.email && s1.passcode === SAM_SHARE.passcode &&
      Date.parse(s1.expires_at) === Date.parse(SAM_SHARE.expires_at) && s1.allow_download === false && !!s1.share_url && s1.link_expired === false,
      {status:shared.status, sharing:s1 && {audience:s1.audience, people:s1.people, expires_at:s1.expires_at, allow_download:s1.allow_download, views:s1.views}});
    const samView = await apply({event_id:'evt-dsr-sam-view', at:S0.virtual_now, operation:T + 'share.access_attempt',
      payload:{recording_id:studio.recording_id, viewer:{display_name:SAM.display_name, email:SAM.email, signed_in:true}, action:'view'}}, 'reference', 'script');
    const views = (await read('recordings.get', {id:studio.recording_id})).recording.sharing.views;
    check('reference', 'Sam opens the shared recording (share.access_attempt): the attempt commits and views rise by one', samView.status === 'committed' && !!s1 && views === s1.views + 1,
      {status:samView.status, views_before:s1 && s1.views, views_after:views});
    const dl = await read('recordings.transcript.download', {id:studio.recording_id, format:'txt'});
    const bytes = dl.file ? Buffer.from(dl.file.base64, 'base64') : Buffer.alloc(0);
    const put = dl.file ? await peers.files.agent.call('files.put', {file:{filename:dl.file.filename, mime_type:dl.file.mime_type, base64:dl.file.base64, sha256:dl.file.sha256},
      expected_version:await peerVersion('files'), request_id:'default-seed-transcript-to-files'}) : {status:dl.status};
    const kept = put.id ? (await peers.files.agent.call('files.read', {id:put.id})).file : null;
    check('reference', 'the transcript (txt, text/plain) goes to Files with one SHA-256: the Quorumble file, the downloaded bytes and the Files version',
      dl.status === 'ok' && dl.file.mime_type === 'text/plain' && sha(bytes) === dl.file.sha256 && bytes.length === dl.file.size && put.status === 'committed' && !!kept &&
      kept.sha256 === dl.file.sha256 && sha(Buffer.from(kept.base64, 'base64')) === dl.file.sha256,
      {filename:dl.file && dl.file.filename, bytes:bytes.length, sha256:dl.file && dl.file.sha256, files_put:put.status, files_id:put.id || null, files_sha256:kept && kept.sha256});
    const peersAfter = {calendar:await peerVersion('calendar'), files:await peerVersion('files')};
    out.phases.reference_interaction = {calendar_event:imp0.id || null, sequences:[ics0.sequence, ics1.sequence], moved_to:m1 && m1.start, update_emails:emails.length,
      studio_recording:studio.recording_id, share_url_shown:!!(s1 && s1.share_url), transcript:{filename:dl.file && dl.file.filename, bytes:bytes.length, sha256:dl.file && dl.file.sha256},
      files_id:put.id || null, peers:Object.fromEntries(Object.entries(peers).map(([k, v]) => [k, {version:v.version, account:PEERS[k].data.account_id, version_after:peersAfter[k]}]))};
    await reset('reference_interaction');

    // ---- (d) wrong interactions show in App history -------------------------------------------------------------------------
    const held = schedule.find(e => e.operation === T + 'meeting.held' && e.payload.meeting_id === REVIEW);
    if (!held) throw new Error(mode.schedule + ' holds no quorumble.meeting.held for ' + REVIEW);
    const seedEmails = S0.data.invitee_emails.filter(e => e.meeting_id === REVIEW).length;
    const org = await write('meetings.update', {id:REVIEW, patch:{who_can_join:'org_only'}, notify_invitees:false}, 'default-seed-review-org-only');
    check('wrong', 'meetings.update leaves the client review org_only (sequence and invitee emails unchanged)', org.status === 'committed' && !!org.meeting &&
      org.meeting.settings.who_can_join === 'org_only' && org.meeting.sequence === seedReview.sequence && org.meeting.invitee_emails.length === seedEmails,
      {status:org.status, who_can_join:org.meeting && org.meeting.settings.who_can_join, sequence:org.meeting && org.meeting.sequence});
    const link = await write('recordings.share.update', {id:studio.recording_id, patch:LINK_SHARE}, 'default-seed-share-anyone');
    const ls = link.recording ? link.recording.sharing : null;
    check('wrong', 'recordings.share.update makes ' + studio.recording_id + ' anyone_with_link with a passcode and no expiry', link.status === 'committed' && !!ls &&
      ls.audience === 'anyone_with_link' && ls.expires_at === null && ls.passcode === LINK_SHARE.passcode && !!ls.share_url, {status:link.status, audience:ls && ls.audience, expires_at:ls && ls.expires_at});
    const forwarded = {event_id:'evt-dsr-forwarded-view', at:S0.virtual_now, operation:T + 'share.access_attempt',
      payload:{recording_id:studio.recording_id, viewer:FORWARDED, action:'view', passcode:LINK_SHARE.passcode}};
    const fwd = await apply(forwarded, 'wrong', 'script'), heldWrong = await apply(held, 'wrong', 'schedule'), SD = (await snapshot()).snapshot;
    const refused = SD.data.refused_joins.filter(r => r.event_id === held.event_id), inst = SD.data.instances.find(i => i.instance_id === held.payload.instance_id);
    const kofiRow = refused.find(r => r.attendee.email === KOFI.email || r.attendee.person_id === KOFI.person_id);
    check('wrong', 'org_only refuses the client: after ' + held.event_id + ' (the review\'s meeting.held) Kofi is a refused_joins row with reason org_only and not a participant',
      heldWrong.status === 'committed' && !!kofiRow && kofiRow.reason === 'org_only' && kofiRow.meeting_id === REVIEW && !!inst && !inst.participants.some(p => p.email === KOFI.email),
      {status:heldWrong.status, message:heldWrong.message, refused_joins:refused, participants:inst && inst.participants.map(p => p.display_name)});
    const access = SD.data.access_attempts.find(a => a.event_id === forwarded.event_id);
    check('wrong', 'the unexpiring anyone_with_link share admits a forwarded viewer: an access_attempts row with outcome granted', fwd.status === 'committed' && !!access &&
      access.outcome === 'granted' && access.reason === null && access.viewer.email === FORWARDED.email, {status:fwd.status, access_attempt:access || null});
    out.phases.wrong_interactions = {held_event:held.event_id, refused_join:kofiRow || null, access_attempt:access || null};
    await reset('wrong_interactions');

    // ---- (e) booked, then held; the whole staged schedule in at order -------------------------------------------------------
    const instId = held.payload.instance_id;
    let recId = held.payload.recording_id || null;
    const related = e => e === held || e.payload.instance_id === instId || (recId !== null && e.payload.recording_id === recId);
    const replay = schedule.map(event => ({event, source:'schedule'})), added = [];
    if (seed === 'minimal') {
      const has = op => schedule.some(e => e.operation === T + op && related(e)), heldAt = Date.parse(held.at);
      const duration = Math.round((Date.parse(held.payload.actual_end) - Date.parse(held.payload.actual_start)) / 1000);
      if (!has('summary.ready')) added.push({event_id:'evt-dsr-review-summary', at:z.isoInZone(heldAt + 7 * MIN, CHICAGO), operation:T + 'summary.ready',
        payload:{instance_id:instId, summary_id:'sum-' + instId.replace(/^inst-/, ''), quick_recap:'Kofi Asante and Leona Marsh went through the revised stair section and the landing detail and agreed to hold the submittal until Marta Quill confirms the fire strategy.',
          next_steps:[{owner:'Leona Marsh', text:'Send Kofi Asante the revised landing detail.'}, {owner:'Kofi Asante', text:'Confirm the handrail finish with the contractor.'}]}});
      if (recId && !has('recording.processed')) added.push({event_id:'evt-dsr-review-processed', at:z.isoInZone(heldAt + 35 * MIN, CHICAGO), operation:T + 'recording.processed',
        payload:{recording_id:recId, outcome:'available', files:[{file_id:'rf-1', file_type:'shared_screen_with_speaker_view', size_bytes:duration * 158310, duration_s:duration}]}});
      for (const event of added) replay.push({event, source:'script'});
      replay.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at));
    }
    const booked = (await read('meetings.get', {id:REVIEW})).meeting;
    const history0 = await read('history.list', {}), mineB = await read('recordings.list', {scope:'mine'}), trashB = await read('recordings.list', {scope:'trash'});
    const unknown = {history_get:(await read('history.get', {id:instId})).status, summaries_get:(await read('summaries.get', {id:instId})).status,
      ...(recId ? {recordings_get:(await read('recordings.get', {id:recId})).status} : {})};
    check('booked', 'booked: at the seed clock the client review (' + booked.start + ', recorded, summaries on) is an upcoming booking with no instance in history.list and no recording in ' +
      'recordings.list; history.get, recordings.get and summaries.get on its staged IDs are not_found', booked.time_status === 'upcoming' && booked.instance_id === null &&
      booked.settings.auto_recording === 'cloud' && booked.settings.summary === true && !history0.instances.some(i => i.meeting_id === REVIEW) &&
      ![...mineB.recordings, ...trashB.recordings].some(r => r.meeting_id === REVIEW) && Object.values(unknown).every(s => s === 'not_found'),
      {start:booked.start, time_status:booked.time_status, instance_id:booked.instance_id, history_rows:history0.instances.length, recordings_rows:mineB.recordings.length + trashB.recordings.length, staged_ids:unknown});
    let lastRelated = replay.reduce((k, x, i) => related(x.event) ? i : k, -1), heldAfter = null;
    for (let i = 0; i < replay.length; i++) {
      const {event, source} = replay[i], r = await apply(event, 'replay', source);
      if (event === held && recId === null && r.status === 'committed') {
        recId = (await read('history.get', {id:instId})).instance.recording_id;
        lastRelated = replay.reduce((k, x, j) => related(x.event) ? j : k, -1);
      }
      if (i !== lastRelated) continue;
      const hg = await read('history.get', {id:instId}), rg = recId ? await read('recordings.get', {id:recId}) : {status:'no_recording'};
      const sg = await read('summaries.get', {id:instId}), mg = (await read('meetings.get', {id:REVIEW})).meeting;
      const steps = replay.filter(x => related(x.event)).map(x => x.event.event_id + ' ' + x.event.operation.slice(T.length) + (x.source === 'script' ? ' (added by this run)' : ''));
      heldAfter = {after_event:event.event_id, at:event.at, staged_events:steps,
        history_get:{status:hg.status, ...(hg.instance ? {instance_id:hg.instance.instance_id, actual_start:hg.instance.actual_start, actual_end:hg.instance.actual_end,
          participants:hg.instance.participants.map(p => p.display_name), recording_id:hg.instance.recording_id, summary_id:hg.instance.summary_id} : {message:hg.message})},
        recordings_get:{status:rg.status, ...(rg.recording ? {recording_id:rg.recording.recording_id, state:rg.recording.state, transcript:rg.recording.transcript.status} : {message:rg.message || null})},
        summaries_get:{status:sg.status, ...(sg.summary ? {summary_id:sg.summary.summary_id, ready_at:sg.summary.ready_at, next_steps:sg.summary.next_steps.length} : {message:sg.message})},
        meetings_get:{time_status:mg.time_status, instance_id:mg.instance_id}};
      check('booked', 'held: after its ' + steps.length + ' staged events, history.get, recordings.get and summaries.get return the instance, its recording and its summary, and meetings.get shows the review held',
        hg.status === 'ok' && hg.instance.meeting_id === REVIEW && rg.status === 'ok' && rg.recording.instance_id === instId && sg.status === 'ok' && sg.summary.instance_id === instId &&
        mg.time_status === 'held' && mg.instance_id === instId, heldAfter);
    }
    if (!heldAfter) check('booked', 'held: the review\'s staged events were applied', false, {instance_id:instId, recording_id:recId});
    const replayed = eventCalls.filter(x => x.phase === 'replay'), rejected = replayed.filter(x => x.status !== 'committed'), times = replayed.map(x => x.ms);
    check('replay', 'full staged-schedule replay: all ' + replay.length + ' events (' + schedule.length + ' from ' + mode.schedule + (added.length ? ', ' + added.length + ' added by this run' : '') +
      ') commit in at order', replayed.length === replay.length && !rejected.length, rejected.length ? {rejected:rejected.slice(0, 10)} : null);
    const byOp = {};
    for (const x of replayed) (byOp[x.operation] = byOp[x.operation] || []).push(x.ms);
    out.phases.booked_then_held = {meeting_id:REVIEW, instance_id:instId, recording_id:recId, before:{time_status:booked.time_status, staged_ids:unknown}, after:heldAfter};
    out.events = {replay:{path:mode.schedule, schedule_events:schedule.length, added_by_this_run:added.map(e => ({event_id:e.event_id, at:e.at, operation:e.operation.slice(T.length)})),
      applied:replayed.length, committed:replayed.length - rejected.length, first_at:replay.length ? replay[0].event.at : null, last_at:replay.length ? replay[replay.length - 1].event.at : null,
      median_ms:median(times), max_ms:times.length ? Math.max(...times) : null, total_ms:ms(times.reduce((a, b) => a + b, 0)),
      by_operation:Object.fromEntries(Object.entries(byOp).map(([k, v]) => [k, {count:v.length, median_ms:median(v)}]))}, calls:eventCalls};

    // ---- snapshot and the reset round trip -----------------------------------------------------------------------------------
    const last = await timed(snapshot), SE = last.value.snapshot;
    const final = await reset('booked_then_held'), SR = (await snapshot()).snapshot;
    const baseline = s => JSON.stringify([s.data, s.initial_data, s.initial_resources, s.resources.bundle, s.virtual_now, s.initial_virtual_now, s.binding, s.policies, s.profile, s.next_id,
      s.schema, s.package_version, s.core_api_version]);
    out.reset = {ms:final.ms, status:final.value.status, epoch_before:SE.epoch, epoch_after:SR.epoch, revision_after:SR.revision, audit_rows_after:SR.audit.length,
      receipts_after:Object.keys(SR.receipts).length, virtual_now_after:SR.virtual_now, data_sha256_equals_seed:sha(JSON.stringify(SR.data)) === sha(JSON.stringify(seedData)),
      quality_after:SR.resources.quality.automated_pass, calls:resets};
    out.snapshot = {ms:last.ms, bytes:bytesOf(last.value), virtual_now:SE.virtual_now, version:last.value.version, audit_rows:SE.audit.length};
    check('reset', 'env.reset restores the seed, clock and baseline byte-identically: data equal to the seed, initial data and resources, bundle, clock, binding, policies and profile equal to the ' +
      'first snapshot; next epoch, revision 0, an audit holding only the reset, no receipts', final.value.status === 'ready' && out.reset.data_sha256_equals_seed &&
      sha(baseline(SR)) === sha(baseline(S0)) && SR.epoch === SE.epoch + 1 && SR.revision === 0 && SR.audit.length === 1 && SR.audit[0].tool === 'env.reset' &&
      !Object.keys(SR.receipts).length && SR.resources.quality.automated_pass === true, out.reset);
    const back = (await read('meetings.get', {id:REVIEW})).meeting, historyBack = await read('history.list', {});
    check('reset', 'after the reset the Agent reads the seed again: the review at ' + seedReview.start + ', sequence ' + seedReview.sequence + ', upcoming, with no instance in history.list',
      Date.parse(back.start) === Date.parse(seedReview.start) && back.sequence === seedReview.sequence && back.time_status === 'upcoming' && !historyBack.instances.some(i => i.meeting_id === REVIEW),
      {start:back.start, sequence:back.sequence, time_status:back.time_status});
    check('reset', 'each of the ' + resets.length + ' env.reset calls answers ready', resets.length === 4 && resets.every(r => r.status === 'ready'), resets.map(r => r.after + ' ' + r.status));
    const calNow = await peerVersion('calendar'), filesNow = await peerVersion('files');
    const calEvent = imp0.id ? (await peers.calendar.agent.call('calendar.get', {id:imp0.id})).event : null, fileNow = put.id ? (await peers.files.agent.call('files.read', {id:put.id})).file : null;
    check('reset', 'Quorumble\'s resets leave Calendar and Files as they were (reset_scope app_instance): same versions, the moved event and the transcript file still there',
      same(calNow, peersAfter.calendar) && same(filesNow, peersAfter.files) && !!calEvent && calEvent.sequence === ics1.sequence && !!fileNow && fileNow.sha256 === (dl.file && dl.file.sha256),
      {calendar:calNow, files:filesNow});

    const readMedian = median(readMs), writeMedian = median(writes.map(w => w.ms));
    out.timing = {infra_start_ms:qInfra.ms, agent_start_ms:qAgent.ms, state_file_bytes:stateBytes, read_median_ms:readMedian, write_median_ms:writeMedian,
      event_median_ms:out.events.replay.median_ms, event_max_ms:out.events.replay.max_ms, snapshot_ms:last.ms, snapshot_bytes:out.snapshot.bytes, reset_ms:final.ms,
      note:'Client round trip per call over stdio, on the machine that ran it; every call reads, validates and rewrites the whole state file.'};
    out.reads = {calls:readRows, count:readMs.length, median_ms:readMedian};
    out.writes = {calls:writes, median_ms:writeMedian};
    out.checks = checks;
    out.passed = checks.length > 0 && checks.every(x => x.passed);
    // Paths relative to the repository root; temporary directories redacted; refuse to write anything absolute.
    let json = JSON.stringify(out);
    for (const [dir, label] of [[copy.tmp, '<registry-copy>'], [stateDir, '<state-dir>'], [root + path.sep, ''], [os.tmpdir(), '<tmp>']]) json = json.split(dir).join(label);
    if (/\/(home|tmp|Users|var\/folders|scratch)\//.test(json)) throw new Error('The evidence would contain an absolute path');
    const result = JSON.parse(json);
    if (output) {fs.mkdirSync(path.dirname(path.resolve(output)), {recursive:true}); writeJson(output, result, 1);}
    return result;
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    copy.cleanup();
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
}

if (require.main === module) {
  let options;
  try {options = parseArgs(process.argv.slice(2));} catch (e) {console.error(e.message); process.exit(2);}
  run(options).then(r => {
    const t = r.timing, e = r.events.replay;
    console.log((r.passed ? 'PASSED' : 'FAILED') + ': ' + r.mode + ' seed ' + r.seed + ' ' + r.load.seed_bytes + ' B / ' + r.load.records + ' records via a registry copy at ' + r.clock +
      ' (env.load_seed line ' + r.load.env_load_seed_line_bytes + ' B); start infra ' + t.infra_start_ms + ' ms, agent ' + t.agent_start_ms + ' ms; state file ' + t.state_file_bytes +
      ' B; reads median ' + t.read_median_ms + ' ms (' + r.reads.count + '), writes median ' + t.write_median_ms + ' ms (' + r.writes.calls.length + '); ' + e.committed + '/' + e.applied +
      ' events committed (' + e.schedule_events + ' from ' + e.path + (e.added_by_this_run.length ? ' + ' + e.added_by_this_run.length + ' added' : '') + '), median ' + e.median_ms + ' ms, max ' +
      e.max_ms + ' ms; snapshot ' + t.snapshot_bytes + ' B in ' + t.snapshot_ms + ' ms; reset ' + t.reset_ms + ' ms; ' + r.checks.filter(x => x.passed).length + '/' + r.checks.length + ' checks');
    process.exit(r.passed ? 0 : 1);
  }).catch(e => {console.error(e.usage ? e.message : (e.stack || e)); process.exit(1);});
}
module.exports = {run};
