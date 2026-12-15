'use strict';
// Connected example over real MCP processes (proposal §4 "App integrations"): Nomnibus from its minimal fixture, Mail 1.3.0 and
// Calendar 1.3.0 with one account each for Iris, and Messaging (runtime/messaging/service.cjs) from examples/router.json with one
// grant from nomnibus to mail-iris on channel.email. One forward-only timeline from Wednesday 2026-12-02 09:00 CST:
//   (2) the agent reads the seeded off-site with calendar.list and skips December 8 and 9 (actor agent); a skip after the cutoff is
//       day_locked and both Apps are unchanged
//   (1) evt-7102 -> publisher (meal_changed, the proposal's message), evt-7104 (no notice), the agent's 13:05 wrong_item report asking
//       credit, evt-7107 -> publisher (report_decided); both notices committed in Mail; publishing never changes Nomnibus
//   (3) without the grant: recipient_not_authorized, both Apps byte-identical; the same request_id: duplicate: true; a new request_id
//       for the same message: deduplicated on (source, id)
// Infra brings the other Apps' clocks to each event's time; Nomnibus moves only by its events and one env.advance_time to 13:05,
// after the publisher has run. Events are the proposal's examples, inline. Local commit, delivery and business confirmation (none)
// are reported separately.
//   node apps/nomnibus/examples/connected.cjs [evidence/connected-trace.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {Client, root, pkgDir, APP, T, PERSON, PERSON_NAME, ACCOUNT, sha, same, readJson, writeJson, snapshotVersion, recorder, session, accountBundle, accountBinding,
  policyFor, clean, scrubDirs} = require('./mcp-session.cjs');
const publisher = require('../src/publisher.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');
const example = id => structuredClone(EVENT_EXAMPLES.find(e => e.event_id === id));
const at = (date, hhmm) => require('../src/common.cjs').isoLocal(require('../src/common.cjs').toInstant(date, hhmm));
// The proposal's §3 "Notices to Mail" message for evt-7102.
const PROPOSAL_NOTICE = {specversion:'1.0', id:'nomnibus-notice-ntc-0613', source:'urn:pale:app:nomnibus:account:acct-iris', type:'org.pale.mail.notification.v1',
  datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1', time:'2026-12-02T10:20:00-06:00', subject:'ntc-0613',
  data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-iris'},
    source_object:{app_id:'nomnibus', account_id:'acct-iris', object_type:'notice', object_id:'ntc-0613'},
    content:{title:'Thursday\'s lunch changed: Grainwhistle cancelled', body:{format:'text/plain', text:'Grainwhistle cancelled its Harbor office deliveries for Thursday, '
      + 'December 3, 2026. Autopilot replaced your Harvest grain bowl ($13.25) with Chana masala bowl ($12.75) from Curryvane.\n\nYou can change or skip Thursday\'s '
      + 'lunch until Wednesday, December 2 at 3:00 PM CST. Open Week in Nomnibus to review it.'},
    asset_ids:[], deep_link:{app_id:'nomnibus', route_id:'week', object_id:'day-2026-12-03'}},
    extensions:[]}};
const OFFSITE = {id:'cal-evt-offsite-1208', uid:'offsite-2026-12-08@tallgrass.example', account_id:'calendar-iris', calendar_id:'cal-iris', title:'Data Platform off-site (Lakeview)',
  start:'2026-12-08T08:00:00-06:00', end:'2026-12-09T17:00:00-06:00', timezone:'America/Chicago', organizer_person_id:PERSON, attendees:[PERSON], location:'Lakeview conference center',
  status:'confirmed', sequence:0, attachments:[]};
const CONFIRMATION = {
  local_commit:'env.apply_event committed the event in Nomnibus at the version the publisher was given (local_commit per notice).',
  delivery:'Messaging router.publish committed it to Mail through mail.receive_notification; mail.get reads the record whose ID is the Messaging event ID (delivery and mail_record per notice).',
  business_confirmation:'none: notices are informational; Nomnibus is never told about delivery and stores no notice status.'};

async function run({output = null} = {}) {
  const run_id = 'nomnibus-connected-' + crypto.randomUUID().slice(0, 12), S = session('pale-nomnibus-connected-'), {dir} = S;
  const checks = [], timeline = [], notices = [], check = recorder(checks, true);
  const step = (when, label, details = {}) => timeline.push({at:when, step:label, ...details});
  const code = r => r && (r.code || r.status);
  const trace = {schema:'pale.nomnibus.connected-trace.v1', checked_at:new Date().toISOString(), run_id, passed:false, items:[], checks,
    versions:{node:process.version, runtime:readJson(root, 'runtime/package.json').version, nomnibus:readJson(pkgDir, 'app.json').version,
      mail:readJson(root, 'examples/apps/mail/app.json').version, calendar:readJson(root, 'examples/apps/calendar/app.json').version},
    confirmation:CONFIRMATION, timeline, events:[], notices};
  try {
    const START = readJson(pkgDir, 'fixtures/clock.json').initial_time;
    const nInfra = await S.start(APP, 'infra', run_id, 'nomnibus-connected-infra');
    const nAgent = await S.start(APP, 'agent', run_id, 'nomnibus-connected-agent');
    const nPublisher = await S.start(APP, 'agent', run_id, 'nomnibus-publisher');
    const snap = c => c.call('env.snapshot'), nVersion = () => snapshotVersion(nInfra);
    const bytes = s => ({sha256:sha(JSON.stringify(s.snapshot.data)), version:s.version});

    // Setup: one Mail and one Calendar account for Iris at the fixture clock; Mail is loaded before the routers bind to it.
    const accounts = {
      mail:{registry:'examples/registry.mail.json', dataset:'examples/apps/mail/contribution/dataset.json', allow:['mail.search', 'mail.get'],
        data:{account_id:'mail-iris', owner_person_id:PERSON, address:'iris.kowalski@tallgrass.example', messages:[]}},
      calendar:{registry:'examples/registry.calendar.json', dataset:'examples/apps/calendar/contribution/dataset.json', allow:['calendar.list', 'calendar.get'],
        data:{account_id:'calendar-iris', owner_person_id:PERSON, calendar_id:'cal-iris', timezone:'America/Chicago', events:[OFFSITE]}}};
    const other = {};
    for (const [appId, a] of Object.entries(accounts)) {
      const registry = path.join(root, a.registry), name = 'nomnibus-connected-' + appId;
      const infra = await S.start(appId, 'infra', run_id, name + '-infra', {registry}), agent = await S.start(appId, 'agent', run_id, name + '-agent', {registry});
      const records = appId === 'calendar' ? a.data.events.length : 0;
      const bundle = accountBundle(a.dataset, appId, 'nomnibus-connected-' + appId, 'Nomnibus connected example: one ' + appId + ' account for ' + PERSON_NAME, records);
      const loaded = await infra.call('env.load_seed', {expected_version:await snapshotVersion(infra), request_id:'seed-' + appId, data:a.data, binding:accountBinding(appId, a.data.account_id),
        policies:policyFor(a.allow), bundle, virtual_now:START});
      check(0, appId + ' account ' + a.data.account_id + ' for Iris loads at ' + START, loaded.status === 'ready', loaded.status === 'ready' ? null : {status:loaded.status, message:loaded.message});
      other[appId] = {infra, agent};
    }
    const {mail, calendar} = other;
    const n0 = await snap(nInfra);
    check(0, 'Nomnibus starts from its minimal fixture (acct-iris) at ' + START + ' under the scenario policy', n0.snapshot.data.account_id === ACCOUNT && n0.snapshot.virtual_now === START && n0.snapshot.profile === 'scenario');
    step(START, 'Accounts loaded: Nomnibus fixture, Mail mail-iris, Calendar calendar-iris (the December 8-9 off-site)', {nomnibus_version:n0.version});

    const routerClient = async (config, name) => {
      const file = path.join(dir, name + '.json');
      fs.writeFileSync(file, JSON.stringify(config));
      return S.spawn(new Client(null, null, null, null, name, {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'), '--config', file, '--publisher', APP, '--run', run_id, '--state-dir', dir]}));
    };
    const routerConfig = readJson(pkgDir, 'examples/router.json'), denied = structuredClone(routerConfig);
    denied.publishers[0].allowed_recipients = [];
    const router = await routerClient(routerConfig, 'nomnibus-router'), deniedRouter = await routerClient(denied, 'nomnibus-router-no-grant');
    const caps = await router.call('router.capabilities'), names = async c => (await c.request('tools/list')).result.tools.map(t => t.name);
    const listed = {router:await names(router), agent:await names(nAgent), publisher:await names(nPublisher)};
    check(0, 'Messaging offers router.publish on channel.email to publisher nomnibus; no Agent or publisher connection lists an env.* tool',
      listed.router.includes('router.publish') && caps.publisher === APP && caps.channels.some(c => c.channel === 'channel.email' && c.schema_id === 'urn:pale:email-message:2') &&
      !Object.values(listed).flat().some(n => n.startsWith('env.')), {channels:caps.channels});

    // (2) At 09:00: the off-site from Calendar, then the two skips with the agent's request IDs; a locked day refused.
    const listedCal = await calendar.agent.call('calendar.list', {start:'2026-12-07T00:00:00-06:00', end:'2026-12-12T00:00:00-06:00'});
    const offsite = (listedCal.events || listedCal.items || []).find(e => /off-site/i.test(e.title));
    check(2, 'calendar.list for December 7-11 returns the seeded off-site, December 8 08:00 to December 9 17:00 Chicago', !!offsite &&
      Date.parse(offsite.start) === Date.parse(OFFSITE.start) && Date.parse(offsite.end) === Date.parse(OFFSITE.end), {status:listedCal.status, event:offsite || null});
    const calendarRead = {event_id:offsite && offsite.id, title:offsite && offsite.title, start:offsite && offsite.start, end:offsite && offsite.end, calendar_version:listedCal.version};
    const skips = [];
    for (const date of ['2026-12-08', '2026-12-09']) {
      const request_id = 'connected-skip-' + date, version = (await nAgent.call(T + 'week.get', {week_start:'2026-12-07'})).version;
      const r = await nAgent.call(T + 'days.skip', {id:'day-' + date, note:'Off-site (Calendar ' + (offsite ? offsite.id : 'event') + ')', expected_version:version, request_id});
      skips.push({date, request_id, status:r.status, code:r.code || null, day_status:r.day ? r.day.status : null, nomnibus_version:r.version});
    }
    const afterSkips = await snap(nInfra), stored = ['2026-12-08', '2026-12-09'].map(d => afterSkips.snapshot.data.days.find(x => x.date === d));
    check(2, 'days.skip December 8 and 9 commit as skipped; each day\'s history names actor agent with the request_id',
      skips.every(s => s.status === 'committed' && s.day_status === 'skipped') && stored.every((d, i) => d.skipped && same(d.history.at(-1).by, {actor:'agent', id:skips[i].request_id})),
      {skips, history:stored.map(d => d.history.at(-1))});
    const week = await nAgent.call(T + 'week.get', {week_start:'2026-12-07'});
    check(2, 'week.get 2026-12-07 shows both days skipped beside the Calendar event they come from', week.days.filter(d => d.status === 'skipped').map(d => d.date).join() === '2026-12-08,2026-12-09',
      {days:week.days.map(d => ({date:d.date, status:d.status}))});
    step(START, 'calendar.list read ' + calendarRead.event_id + ', then days.skip December 8 and 9', {calendar:calendarRead, skips});
    const nBeforeLocked = await snap(nInfra), cBeforeLocked = await snap(calendar.infra);
    const locked = await nAgent.call(T + 'days.skip', {id:'day-2026-12-02', expected_version:nBeforeLocked.version, request_id:'connected-skip-2026-12-02'});
    const nAfterLocked = await snap(nInfra), cAfterLocked = await snap(calendar.infra);
    check(2, 'Skipping December 2 after its cutoff is day_locked; Nomnibus and Calendar are byte-identical', code(locked) === 'day_locked' &&
      same(bytes(nAfterLocked), bytes(nBeforeLocked)) && same(bytes(cAfterLocked), bytes(cBeforeLocked)), {refusal:code(locked), nomnibus:bytes(nAfterLocked), calendar:bytes(cAfterLocked)});
    step(START, 'days.skip December 2: ' + code(locked));
    trace.calendar_skip = {calendar:calendarRead, skips, refused:{id:'day-2026-12-02', code:code(locked)}};

    // (1) and (3): each event commits in Nomnibus, the other Apps follow its clock and the publisher runs before anything else changes.
    const mailCount = async () => (await snap(mail.infra)).snapshot.data.messages.length;
    const advanceOthers = async when => {
      for (const [appId, x] of Object.entries(other)) {
        const r = await x.infra.call('env.advance_time', {expected_version:await snapshotVersion(x.infra), request_id:'clock-' + appId + '-' + Date.parse(when), virtual_now:when});
        if (r.status !== 'committed') throw new Error(appId + ' clock did not advance to ' + when + ': ' + JSON.stringify(r));
      }
    };
    async function apply(event) {
      const applied = await nInfra.call('env.apply_event', {expected_version:await nVersion(), event});
      check(1, event.event_id + ' (' + event.operation + ') commits in Nomnibus', applied.status === 'committed', applied.status === 'committed' ? null : {status:applied.status, message:applied.message});
      await advanceOthers(event.at);
      trace.events.push(event);
      step(event.at, event.event_id + ' ' + event.operation + ' committed; Mail and Calendar advanced to its time', {event_id:event.event_id, nomnibus_version:applied.version});
      return {event, applied};
    }
    async function publishChecked({event, applied}, kind) {
      const nBefore = await snap(nInfra), mailBefore = await mailCount();
      const out = await publisher.publish({agent:nPublisher, router, event, committedVersion:applied.version});
      const nAfter = await snap(nInfra), audit = nAfter.snapshot.audit.slice(nBefore.snapshot.audit.length), sent = out.notices[0] || {};
      check(1, event.event_id + ': the publisher sends ' + kind + ' and Messaging commits it', out.kind === kind && out.stage === 'delivered' && out.notices.length === 1 && !out.halted,
        {stage:out.stage, code:sent.result ? sent.result.code || null : null, reads:out.reads});
      check(1, event.event_id + ': publishing leaves Nomnibus unchanged (snapshot data and version); its 2 reads are audited under client nomnibus-publisher',
        same(nAfter.snapshot.data, nBefore.snapshot.data) && same(nAfter.version, nBefore.version) && audit.length === 2 &&
        audit.every(r => r.client_name === 'nomnibus-publisher' && r.decision === 'allow' && r.state_changed === false),
        {version:nAfter.version, audit:audit.map(r => ({tool:r.tool, client_name:r.client_name, decision:r.decision, state_changed:r.state_changed}))});
      const m = sent.result && sent.result.event_id ? await mail.agent.call('mail.get', {id:sent.result.event_id}) : {status:'skipped'};
      const content = sent.message ? sent.message.data.content : null, count = await mailCount();
      check(1, event.event_id + ' ' + kind + ': Mail holds it unread in the inbox under the Messaging event ID, title and body as sent', m.status === 'ok' &&
        m.message.subject === content.title && m.message.body === content.body.text && m.message.thread_id === sent.message.id && m.message.folder === 'inbox' &&
        m.message.read === false && Date.parse(m.message.received_at) === Date.parse(event.at) && count === mailBefore + 1,
        m.status === 'ok' ? {mail_id:m.message.id, from:m.message.from, messages:count} : m);
      notices.push({kind, notice_id:sent.notice_id || null, message_id:sent.message ? sent.message.id : null,
        local_commit:{event_id:event.event_id, operation:event.operation, at:event.at, nomnibus_version:applied.version},
        delivery:sent.result ? {request_id:sent.request_id, stage:sent.stage, status:sent.result.status, event_id:sent.result.event_id, target:sent.result.target,
          mail_version:sent.result.version, received_at:sent.result.received_at, applied_at:sent.result.applied_at, committed_at:sent.result.committed_at} : {stage:out.stage},
        mail_record:m.status === 'ok' ? {id:m.message.id, thread_id:m.message.thread_id, folder:m.message.folder, from:m.message.from, subject:m.message.subject,
          received_at:m.message.received_at, read:m.message.read} : null,
        business_confirmation:'none', envelope:sent.message || null});
      step(event.at, 'Publisher: ' + kind + ' ' + (sent.message ? sent.message.id : '') + ' ' + out.stage, {request_id:sent.request_id, messaging_event_id:sent.result && sent.result.event_id,
        mail_record_id:m.status === 'ok' ? m.message.id : null, nomnibus_version:nAfter.version});
      return {out, sent};
    }

    const e7102 = await apply(example('evt-7102'));
    const nBeforeDenied = await snap(nInfra), mBeforeDenied = await snap(mail.infra);
    const rejected = await publisher.publish({agent:nPublisher, router:deniedRouter, event:e7102.event, committedVersion:e7102.applied.version});
    const nAfterDenied = await snap(nInfra), mAfterDenied = await snap(mail.infra), rej = rejected.notices[0] || {};
    check(3, 'Through a router without the grant the evt-7102 notice is recipient_not_authorized (reported, not retried)', rejected.stage === 'router_rejected' && !rejected.halted &&
      rej.result.code === 'recipient_not_authorized', {stage:rejected.stage, status:rej.result && rej.result.status, code:rej.result && rej.result.code});
    check(3, 'The rejected delivery leaves Nomnibus and Mail byte-identical (snapshot data SHA-256 and version)', same(bytes(nAfterDenied), bytes(nBeforeDenied)) && same(bytes(mAfterDenied), bytes(mBeforeDenied)),
      {nomnibus:{before:bytes(nBeforeDenied), after:bytes(nAfterDenied)}, mail:{before:bytes(mBeforeDenied), after:bytes(mAfterDenied)}});
    step(e7102.event.at, 'Publisher through the router without the grant: ' + (rej.result && rej.result.code), {request_id:rej.request_id});
    trace.no_grant = {event_id:'evt-7102', notice_id:rej.notice_id, request_id:rej.request_id, stage:rejected.stage, result:rej.result,
      nomnibus:{before:bytes(nBeforeDenied), after:bytes(nAfterDenied)}, mail:{before:bytes(mBeforeDenied), after:bytes(mAfterDenied)}};

    const first = await publishChecked(e7102, 'meal_changed');
    check(1, 'The evt-7102 message is exactly the proposal\'s Notices to Mail example (same keys, order and body text)', JSON.stringify(first.sent.message) === JSON.stringify(PROPOSAL_NOTICE),
      first.sent.message ? {id:first.sent.message.id, title:first.sent.message.data.content.title} : null);
    const mailBeforeRerun = await mailCount(), nBeforeRerun = await snap(nInfra);
    const replay = await publisher.publish({agent:nPublisher, router, event:e7102.event, committedVersion:e7102.applied.version});
    const rerun = await publisher.publish({agent:nPublisher, router, event:e7102.event, committedVersion:e7102.applied.version, tag:'rerun'});
    const nAfterRerun = await snap(nInfra), mailAfterRerun = await mailCount(), firstId = first.sent.result && first.sent.result.event_id;
    const r1 = replay.notices[0] || {}, r2 = rerun.notices[0] || {};
    check(3, 'The same request_id returns the first receipt with duplicate: true; Mail gains nothing', replay.stage === 'duplicate' && r1.request_id === first.sent.request_id &&
      r1.result.duplicate === true && r1.result.event_id === firstId && mailAfterRerun === mailBeforeRerun, {request_id:r1.request_id, stage:replay.stage, event_id:r1.result && r1.result.event_id});
    check(3, 'A new request_id for the same message is deduplicated on (source, id): the first receipt again; Mail and Nomnibus unchanged', rerun.stage === 'duplicate' &&
      r2.request_id !== first.sent.request_id && JSON.stringify(r2.message) === JSON.stringify(first.sent.message) && r2.result.event_id === firstId &&
      mailAfterRerun === mailBeforeRerun && same(nAfterRerun.snapshot.data, nBeforeRerun.snapshot.data) && same(nAfterRerun.version, nBeforeRerun.version),
      {request_id:r2.request_id, stage:rerun.stage, event_id:r2.result && r2.result.event_id});
    step(e7102.event.at, 'Publisher again with the same request_id, then with a new one: both duplicate of ' + firstId, {request_ids:[r1.request_id, r2.request_id]});
    trace.dedup = {event_id:'evt-7102', first:{request_id:first.sent.request_id, event_id:firstId},
      same_request_id:{request_id:r1.request_id, stage:replay.stage, duplicate:r1.result && r1.result.duplicate, event_id:r1.result && r1.result.event_id},
      new_request_id:{request_id:r2.request_id, stage:rerun.stage, duplicate:r2.result && r2.result.duplicate, event_id:r2.result && r2.result.event_id},
      mail_messages:{before:mailBeforeRerun, after:mailAfterRerun}};

    const e7104 = await apply(example('evt-7104'));
    const quiet = await publisher.publish({agent:nPublisher, router, event:e7104.event, committedVersion:e7104.applied.version});
    const delivered = (await nAgent.call(T + 'orders.get', {id:'ord-2026-12-02'})).order;
    check(1, 'evt-7104: ord-2026-12-02 delivered at 12:41, late (window 11:45-12:15); order.status produces no notice', quiet.stage === 'no_notice' &&
      delivered.status === 'delivered' && delivered.late === true, {stage:quiet.stage, status:delivered.status, late:delivered.late});

    const reportAt = at('2026-12-02', '13:05');
    const clock = await nInfra.call('env.advance_time', {expected_version:await nVersion(), request_id:'clock-nomnibus-report', virtual_now:reportAt});
    await advanceOthers(reportAt);
    const report = await nAgent.call(T + 'orders.report', {id:'ord-2026-12-02', line_ids:[delivered.lines[0].line_id], kind:'wrong_item', request:'credit',
      note:'A different noodle dish came instead of the lemongrass chicken vermicelli.', expected_version:(await nAgent.call(T + 'reports.list', {})).version, request_id:'connected-report'});
    const storedReport = (await snap(nInfra)).snapshot.data.reports.find(r => r.report_id === report.id);
    check(1, 'At 13:05 the agent reports the line wrong_item asking credit: rpt-0013, actor agent', clock.status === 'committed' && report.status === 'committed' && report.id === 'rpt-0013' &&
      !!storedReport && same(storedReport.by, {actor:'agent', id:'connected-report'}), {status:report.status, code:report.code || null, id:report.id, by:storedReport && storedReport.by});
    step(reportAt, 'orders.report ' + report.id + ' (wrong_item, credit) by the agent', {request_id:'connected-report', nomnibus_version:report.version});

    const e7107 = await apply(example('evt-7107'));
    const second = await publishChecked(e7107, 'report_decided');
    check(1, 'evt-7107 credits $14.75 and report_decided says so', !!second.sent.message && second.sent.message.data.content.body.text ===
      'Support credited $14.75 for your report on Wednesday, December 2, 2026 (Lemongrass chicken vermicelli). The credit pays your next personal charge first.',
      second.sent.message ? {title:second.sent.message.data.content.title} : null);
    const inbox = (await snap(mail.infra)).snapshot.data.messages.filter(x => x.folder === 'inbox');
    check(1, 'Mail\'s inbox holds exactly the 2 notices, one per CloudEvents id', same(inbox.map(x => x.thread_id).sort(), notices.map(n => n.message_id).sort()) && inbox.length === 2,
      {inbox:inbox.map(x => ({id:x.id, thread_id:x.thread_id, subject:x.subject}))});
  } catch (e) {
    check(0, 'The run completed without an exception', false, {error:String(e && e.message || e).slice(0, 300)});
  } finally {
    await S.closeClients();
    S.cleanup();
  }
  const scrubbed = clean(trace, scrubDirs(dir));
  if (scrubbed.leaks.length) console.error('Paths left in the trace: ' + scrubbed.leaks.join(', '));
  check(0, 'The trace holds no absolute or temporary paths and no host name', scrubbed.leaks.length === 0, scrubbed.leaks.length ? {leaks:scrubbed.leaks.length} : null);
  const result = clean(trace, scrubDirs(dir)).value;
  result.items = [1, 2, 3].map(item => ({item, passed:checks.filter(c => c.item === item).every(c => c.passed), checks:checks.filter(c => c.item === item).length}));
  result.passed = checks.every(c => c.passed);
  if (output) writeJson(output, result);
  return result;
}
module.exports = {run, PROPOSAL_NOTICE};
if (require.main === module) run({output:process.argv[2] || null}).then(trace => {
  for (const c of trace.checks) console.log((c.passed ? 'PASS ' : 'FAIL ') + (c.item ? '(' + c.item + ') ' : '(setup) ') + c.label);
  console.log(JSON.stringify({passed:trace.passed, items:trace.items}));
  if (!trace.passed) process.exitCode = 1;
}).catch(e => {console.error(e); process.exitCode = 1;});
