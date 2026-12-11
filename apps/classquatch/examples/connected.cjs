'use strict';
// Connected example over real MCP processes: Classquatch (from its fixture), Mail 1.3.0, Calendar 1.3.0 and Files 1.0.0
// in one run, Messaging from examples/router.json. One timeline (clocks only move forward) covers the proposal's four
// App-integration checks; the trace groups the results by check:
//   (1) Files bytes into submissions.create and extensions.create keep their SHA-256
//   (2) deadline groups imported into Calendar, re-imported after extension.decided; stale_event and calendar_overlap
//   (3) evt-4108 / evt-4109 notices published to Mail; no grant, rerun and Classquatch-unchanged checks
//   (4) a PNG for the PDF-only lab is refused with both Apps unchanged; a replayed request_id returns the first receipt
//   node apps/classquatch/examples/connected.cjs [trace.json]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), http = require('node:http');
const {Client, root, APP, T, PERSON, sha, same, readJson, writeJson, session, recorder, snapshotVersion, accountBundle, accountBinding, policyFor} = require('./lib.cjs');
const web = require(path.join(root, 'runtime/web/server.cjs'));
const publisher = require('../src/publisher.cjs');
const ACCOUNT = 'acct-noor';
const MST = (day, time) => day + 'T' + time + ':00-07:00';
const read = p => readJson(root, p);
const fileOf = (filename, mime_type, bytes) => ({filename, mime_type, base64:bytes.toString('base64'), sha256:sha(bytes)});
const pdfBytes = (title, size) => {
  const head = '%PDF-1.4\n% ' + title + '\n', tail = '\n%%EOF\n', line = '% ' + title + ' ';
  return Buffer.from(head + line.repeat(Math.ceil(size / line.length)).slice(0, Math.max(0, size - head.length - tail.length)) + tail);
};
const crc32 = buf => {let c = ~0; for (const b of buf) {c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;} return ~c >>> 0;};
const chunk = (type, body) => {const len = Buffer.alloc(4), crc = Buffer.alloc(4), tb = Buffer.concat([Buffer.from(type), body]); len.writeUInt32BE(body.length); crc.writeUInt32BE(crc32(tb)); return Buffer.concat([len, tb, crc]);};
const pngBytes = (w = 8, h = 8) => {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
  const rows = Buffer.concat(Array.from({length:h}, (_, y) => Buffer.from([0, ...Array.from({length:w}, (_, x) => (x + y) * 16 % 256)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', require('node:zlib').deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
};
const PROPOSAL_NOTICE = {specversion:'1.0', id:'classquatch-ntc-3bbea398711e88b3', source:'urn:pale:app:classquatch:account:acct-noor', type:'org.pale.mail.notification.v1',
  datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1', time:'2026-12-03T12:00:00-07:00',
  data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-noor'}, source_object:{app_id:'classquatch', account_id:'acct-noor', object_type:'assignment', object_id:'asg-envs310-lab6'},
    content:{title:'ENVS 310: Lab 6 report due date changed', body:{format:'text/plain', text:'The class due date for Lab 6 report moved to Monday, December 7, 2026, 11:59 PM MST.\n\nYour extended due date stays Sunday, December 6, 2026, 11:59 PM MST.'},
      asset_ids:[], deep_link:{app_id:'classquatch', route_id:'assignments', object_id:'asg-envs310-lab6'}}, extensions:[]}};

// The Calendar page's own request path: runtime/web/server.cjs session, then /api/call as the "Import calendar" form sends it.
function post(host, pathname, body, headers = {}) {
  const u = new URL(host.url), data = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request({host:u.hostname, port:u.port, path:pathname, method:'POST', headers:{'Content-Type':'application/json', Origin:host.url, 'Content-Length':Buffer.byteLength(data), ...headers}}, res => {
      let text = ''; res.setEncoding('utf8'); res.on('data', c => {text += c;}); res.on('end', () => resolve({code:res.statusCode, cookie:res.headers['set-cookie'], body:JSON.parse(text)}));
    });
    req.on('error', reject); req.end(data);
  });
}
async function pageCall(host, name, args) {
  const session = await post(host, '/session', {token:new URL(host.accessUrl).hash.replace('#access=', '')});
  const cookie = session.cookie[0].split(';')[0];
  return (await post(host, '/api/call', {name, arguments:args}, {Cookie:cookie, 'X-Pale-Csrf':session.body.csrf})).body;
}

async function run({output = null} = {}) {
  const run_id = 'classquatch-connected-' + crypto.randomUUID().slice(0, 12), S = session('pale-classquatch-connected-'), {dir} = S;
  let host = null;
  const make = (app, role, name, registry) => S.start(app, role, run_id, name, {registry});
  const routerClient = async (config, name) => {
    const file = path.join(dir, name + '.json'); fs.writeFileSync(file, JSON.stringify(config));
    return S.spawn(new Client(null, null, null, null, name, {commandArgs:[path.join(root, 'runtime/messaging/service.cjs'), '--config', file, '--publisher', APP, '--run', run_id, '--state-dir', dir]}));
  };
  const checks = [], timeline = [], check = recorder(checks, true);
  const refusal = r => r.code || r.status;
  try {
    const cqInfra = await make(APP, 'infra', 'classquatch-connected-infra', S.prepared.registry);
    const cqAgent = await make(APP, 'agent', 'classquatch-connected-agent', S.prepared.registry);
    const cqPublisher = await make(APP, 'agent', 'classquatch-notice-publisher', S.prepared.registry);
    const mailReg = path.join(root, 'examples/registry.mail.json'), calReg = path.join(root, 'examples/registry.calendar.json'), filesReg = path.join(root, 'apps.registry.json');
    const mailInfra = await make('mail', 'infra', 'classquatch-connected-mail-infra', mailReg), mailAgent = await make('mail', 'agent', 'classquatch-connected-mail-agent', mailReg);
    const calInfra = await make('calendar', 'infra', 'classquatch-connected-calendar-infra', calReg), calAgent = await make('calendar', 'agent', 'classquatch-connected-calendar-agent', calReg);
    const filesInfra = await make('files', 'infra', 'classquatch-connected-files-infra', filesReg), filesAgent = await make('files', 'agent', 'classquatch-connected-files-agent', filesReg);
    const snap = async c => c.call('env.snapshot'), version = snapshotVersion;
    const load = async (infra, appId, data, allow, datasetPath) => infra.call('env.load_seed', {expected_version:await version(infra), request_id:'seed-' + appId, data, binding:accountBinding(appId, data.account_id), policies:policyFor(allow),
      bundle:accountBundle(datasetPath, appId, 'classquatch-connected-' + appId, 'Classquatch connected example: one empty ' + appId + ' account for Noor')});
    const clock = async (infra, label, at) => {
      const r = await infra.call('env.advance_time', {expected_version:await version(infra), request_id:'clock-' + label + '-' + Date.parse(at), virtual_now:at});
      if (r.status !== 'committed') throw new Error(label + ' clock did not advance to ' + at + ': ' + JSON.stringify(r));
    };
    const at = async (when, step, labels) => {for (const [infra, label] of labels) await clock(infra, label, when); timeline.push({at:when, step});};

    // Setup: Mail, Calendar and Files accounts for Noor; Classquatch from its fixture (Mon Nov 30 08:00 MST).
    for (const [infra, appId, data, allow, ds] of [
      [mailInfra, 'mail', {account_id:'mail-noor', owner_person_id:PERSON, address:'noor.haddad@halvern.example', messages:[]}, ['mail.search', 'mail.get'], 'examples/apps/mail/contribution/dataset.json'],
      [calInfra, 'calendar', {account_id:'calendar-noor', owner_person_id:PERSON, calendar_id:'cal-noor', timezone:'America/Denver', events:[]}, ['calendar.list', 'calendar.get', 'calendar.import_ics'], 'examples/apps/calendar/contribution/dataset.json'],
      [filesInfra, 'files', {account_id:'files-noor', owner_person_id:PERSON, files:[]}, ['files.list', 'files.get', 'files.put', 'files.read'], 'apps/files/contribution/dataset.json']]) {
      const r = await load(infra, appId, data, allow, ds);
      check(0, appId + ' account for Noor loads', r.status === 'ready', r.status === 'ready' ? null : r);
    }
    const cq0 = await snap(cqInfra), start = MST('2026-11-30', '08:00');
    check(0, 'Classquatch starts from its fixture at Mon Nov 30 08:00 MST', cq0.snapshot.data.account_id === ACCOUNT && Date.parse(cq0.snapshot.virtual_now) === Date.parse(start));
    await at(start, 'Calendar imports the Friday and Sunday deadline groups', [[mailInfra, 'mail'], [calInfra, 'calendar'], [filesInfra, 'files']]);
    const routerConfig = read('apps/classquatch/examples/router.json');
    const router = await routerClient(routerConfig, 'classquatch-publisher');
    const denied = structuredClone(routerConfig); denied.publishers[0].allowed_recipients = [];
    const deniedRouter = await routerClient(denied, 'classquatch-publisher-no-grant');
    const caps = await router.call('router.capabilities');
    const routerTools = (await router.request('tools/list')).result.tools.map(t => t.name), agentTools = (await cqAgent.request('tools/list')).result.tools.map(t => t.name);
    check(3, 'Messaging exposes router.publish for channel.email and no connection exposes env.* tools', routerTools.includes('router.publish') && caps.channels.some(c => c.channel === 'channel.email') && ![...routerTools, ...agentTools].some(n => n.startsWith('env.')), {channels:caps.channels});

    // (2) Mon 08:00: the Friday group over MCP; the Sunday group's .ics file field posted to Calendar's web host as its Import calendar
    // form does (no browser here; the browser download from Classquatch's Calendar page into Calendar's Import calendar page is GUI capture steps 49-55).
    const groups = {fri:'due-20261205T0659Z', sun:'due-20261207T0659Z'}, ics = {};
    for (const k of Object.keys(groups)) ics[k + 1] = await cqAgent.call(T + 'calendar.ics', {id:groups[k]});
    const imported = {};
    imported.fri = await calAgent.call('calendar.import_ics', {text:ics.fri1.text, expected_version:await version(calInfra), request_id:'cal-import-fri-1'});
    host = await web.start({app:'calendar', registry:calReg, run:run_id, stateDir:dir, profile:'scenario'});
    const pageText = Buffer.from(ics.sun1.file.base64, 'base64').toString('utf8');
    imported.sun = await pageCall(host, 'calendar.import_ics', {text:pageText, expected_version:await version(calInfra), request_id:'cal-import-sun-1-page'});
    const calEvent = async id => (await calAgent.call('calendar.get', {id})).event;
    const cal1 = {fri:imported.fri.id && await calEvent(imported.fri.id), sun:imported.sun.id && await calEvent(imported.sun.id)};
    check(2, 'Both groups import into Calendar at sequence 1 (Friday over MCP; Sunday: the calendar.ics file field posted to Calendar\'s web host /api/call as its Import calendar form does, no browser)',
      imported.fri.status === 'committed' && imported.sun.status === 'committed' && pageText === ics.sun1.text && cal1.fri.uid === groups.fri + '@classquatch.example' && cal1.sun.uid === groups.sun + '@classquatch.example' && cal1.fri.sequence === 1 && cal1.sun.sequence === 1,
      {imported:{fri:imported.fri.status, sun:imported.sun.status}, fri:cal1.fri && cal1.fri.title, sun:cal1.sun && cal1.sun.title});

    // (1) Wed Dec 2 21:00: her files in Files; the extension request attaches the clinic note from files.read.
    const wed = MST('2026-12-02', '21:00');
    await at(wed, 'Files holds her lab report, clinic note and a photo; she requests the Lab 6 extension', [[cqInfra, 'classquatch'], [filesInfra, 'files'], [calInfra, 'calendar'], [mailInfra, 'mail']]);
    const put = {};
    for (const [key, f] of [['lab6', fileOf('lab6.pdf', 'application/pdf', pdfBytes('ENVS 310 Lab 6 flood-frequency analysis, Noor Haddad', 38 * 1024))],
      ['clinic', fileOf('clinic-note.pdf', 'application/pdf', pdfBytes('Halvern Student Health visit note, December 2, 2026', 6 * 1024))],
      ['photo', {...fileOf('lab6-photo.png', 'image/png', pngBytes(8, 8)), media:{image:{width:8, height:8}}}]]) {
      const r = await filesAgent.call('files.put', {file:f, expected_version:await version(filesInfra), request_id:'files-put-' + key});
      put[key] = r.id ? (await filesAgent.call('files.read', {id:r.id, number:1})).file : null;
      check(1, 'files.put and files.read return ' + f.filename + ' with its SHA-256', r.status === 'committed' && !!put[key] && put[key].sha256 === f.sha256, r.status === 'committed' ? null : r);
    }
    const ext = await cqAgent.call(T + 'extensions.create', {id:'asg-envs310-lab6', reason:'illness', requested_due_at:MST('2026-12-07', '23:59'),
      message:'I was ill from Tuesday and could not finish the discharge analysis; the clinic note is attached.', documents:[put.clinic], expected_version:await version(cqInfra), request_id:'ext-lab6-illness'});
    check(1, 'extensions.create keeps the clinic note SHA-256 from Files', ext.status === 'committed' && ext.extension_status === 'pending' && ext.documents.length === 1 && ext.documents[0].sha256 === put.clinic.sha256, ext.status === 'committed' ? null : ext);

    // (3) Thu Dec 3 10:30: evt-4108 approves Sunday; the publisher runs for that event_id.
    const notices = [];
    const event4108 = {event_id:'evt-4108', at:MST('2026-12-03', '10:30'), operation:'classquatch.extension.decided', payload:{extension_id:ext.id, decision:'approved', due_at:MST('2026-12-06', '23:59'), note:'Approved through Sunday.'}};
    const event4109 = {event_id:'evt-4109', at:MST('2026-12-03', '12:00'), operation:'classquatch.item.dates_changed', payload:{item_id:'asg-envs310-lab6', due_at:MST('2026-12-07', '23:59'), available_until:MST('2026-12-09', '23:59')}};
    const mailCount = async () => (await snap(mailInfra)).snapshot.data.messages.length;
    async function apply(event) {
      const applied = await cqInfra.call('env.apply_event', {expected_version:await version(cqInfra), event:structuredClone(event)});
      check(3, event.event_id + ' commits in Classquatch', applied.status === 'committed', applied.status === 'committed' ? null : applied);
      await at(event.at, event.event_id + ' committed; Infra advances Mail before the publisher runs', [[mailInfra, 'mail'], [calInfra, 'calendar'], [filesInfra, 'files']]);
      return applied;
    }
    async function publishChecked(event, applied, expected) {
      const local = (await cqAgent.call(T + 'notices.list', {})).notices.filter(n => n.event_id === event.event_id);
      check(3, event.event_id + ' commits ' + expected.join(' + ') + ' locally', same(local.map(n => n.kind).sort(), [...expected].sort()), local.map(n => n.kind));
      const before = await snap(cqInfra), mailBefore = await mailCount();
      const out = await publisher.publish({agent:cqPublisher, router, eventId:event.event_id, account:ACCOUNT, person:PERSON});
      const after = await snap(cqInfra);
      check(3, event.event_id + ': Messaging commits every notice', !out.halted && out.notices.length === local.length && out.notices.every(n => n.stage === 'delivered'), out.notices.map(n => ({kind:n.kind, stage:n.stage, code:n.result.code})));
      check(3, event.event_id + ': publishing leaves the Classquatch snapshot unchanged', same(after.snapshot.data, before.snapshot.data) && same(after.version, before.version));
      for (const n of out.notices) {
        const m = n.result.event_id ? await mailAgent.call('mail.get', {id:n.result.event_id}) : {status:'skipped'};
        const row = local.find(x => x.notice_id === n.notice_id);
        check(3, event.event_id + ' ' + n.kind + ': Mail commits it and mail.get reads it back', m.status === 'ok' && m.message.subject === row.title && m.message.body === row.body && m.message.folder === 'inbox' && m.message.read === false && m.message.from === 'classquatch@pale.example', m.status === 'ok' ? null : m);
        notices.push({local:{notice_id:row.notice_id, kind:row.kind, event_id:row.event_id, created_at:row.created_at, classquatch_version:applied.version},
          messaging:{request_id:n.request_id, stage:n.stage, status:n.result.status, event_id:n.result.event_id, target:n.result.target, received_at:n.result.received_at, applied_at:n.result.applied_at},
          mail:m.status === 'ok' ? {id:m.message.id, folder:m.message.folder, from:m.message.from, subject:m.message.subject, read:m.message.read, received_at:m.message.received_at} : m,
          envelope:n.message});
      }
      check(3, event.event_id + ': Mail gained exactly ' + out.notices.length + ' message(s)', (await mailCount()) === mailBefore + out.notices.length);
      return out;
    }
    const applied4108 = await apply(event4108);
    const mailBeforeDenied = await snap(mailInfra), cqBeforeDenied = await snap(cqInfra);
    const rejected = await publisher.publish({agent:cqPublisher, router:deniedRouter, eventId:'evt-4108', account:ACCOUNT, person:PERSON});
    const mailAfterDenied = await snap(mailInfra), cqAfterDenied = await snap(cqInfra);
    check(3, 'Without the grant every evt-4108 notice is recipient_not_authorized', rejected.notices.length > 0 && rejected.notices.every(n => n.stage === 'router_rejected' && n.result.code === 'recipient_not_authorized'), rejected.notices.map(n => ({kind:n.kind, stage:n.stage, code:n.result.code})));
    check(3, 'The rejected delivery leaves Mail and Classquatch unchanged', same(mailAfterDenied.snapshot.data, mailBeforeDenied.snapshot.data) && same(mailAfterDenied.version, mailBeforeDenied.version) && same(cqAfterDenied.snapshot.data, cqBeforeDenied.snapshot.data) && same(cqAfterDenied.version, cqBeforeDenied.version));
    const out4108 = await publishChecked(event4108, applied4108, ['extension_decided', 'due_date_changed']);
    const mailBeforeRerun = await mailCount(), cqBeforeRerun = await snap(cqInfra);
    const replayed = await publisher.publish({agent:cqPublisher, router, eventId:'evt-4108', account:ACCOUNT, person:PERSON});
    const rerun = await publisher.publish({agent:cqPublisher, router, eventId:'evt-4108', account:ACCOUNT, person:PERSON, tag:'rerun'});
    const cqAfterRerun = await snap(cqInfra);
    const firstIds = out4108.notices.map(n => n.result.event_id);
    check(3, 'A rerun is deduplicated (same request_id, and a new request_id on the same (source, id)); nothing new in Mail or Classquatch',
      [replayed, rerun].every(o => o.notices.every(n => n.stage === 'duplicate') && same(o.notices.map(n => n.result.event_id), firstIds)) && (await mailCount()) === mailBeforeRerun && same(cqAfterRerun.snapshot.data, cqBeforeRerun.snapshot.data),
      {replay:replayed.notices.map(n => n.stage), rerun:rerun.notices.map(n => n.stage)});

    // (2) after extension.decided: re-exports update the same Calendar events; older text is stale; a second event in the Sunday minute overlaps.
    for (const k of Object.keys(groups)) ics[k + 2] = await cqAgent.call(T + 'calendar.ics', {id:groups[k]});
    const reimport = {};
    for (const k of Object.keys(groups)) reimport[k] = await calAgent.call('calendar.import_ics', {text:ics[k + 2].text, expected_version:await version(calInfra), request_id:'cal-import-' + k + '-2'});
    const cal2 = {fri:await calEvent(cal1.fri.id), sun:await calEvent(cal1.sun.id)};
    check(2, 'After extension.decided both groups re-export at a higher sequence and update the same Calendar events',
      reimport.fri.id === cal1.fri.id && reimport.sun.id === cal1.sun.id && ics.fri2.sequence > ics.fri1.sequence && ics.sun2.sequence > ics.sun1.sequence && cal2.fri.sequence === ics.fri2.sequence && cal2.sun.sequence === ics.sun2.sequence && cal2.fri.status === 'cancelled' && /Lab 6 report/.test(cal2.sun.title),
      {fri:{sequence:cal2.fri.sequence, status:cal2.fri.status}, sun:{sequence:cal2.sun.sequence, title:cal2.sun.title}});
    const calBefore = await snap(calInfra);
    const stale = await calAgent.call('calendar.import_ics', {text:ics.sun1.text, expected_version:calBefore.version, request_id:'cal-import-sun-stale'});
    const perItem = ics.sun2.text.replace('UID:' + groups.sun + '@classquatch.example', 'UID:asg-envs310-lab6@classquatch.example').replace(/SEQUENCE:\d+/, 'SEQUENCE:0');
    const overlap = await calAgent.call('calendar.import_ics', {text:perItem, expected_version:calBefore.version, request_id:'cal-import-overlap'});
    const calAfter = await snap(calInfra);
    check(2, 'The older Sunday text is stale_event and a second event in that minute is calendar_overlap; Calendar unchanged',
      refusal(stale) === 'stale_event' && refusal(overlap) === 'calendar_overlap' && same(calAfter.snapshot.data, calBefore.snapshot.data), {stale:refusal(stale), overlap:refusal(overlap)});

    // (3) Thu 12:00: evt-4109, the class-wide move; her Sunday date stands.
    const out4109 = await publishChecked(event4109, await apply(event4109), ['due_date_changed']);
    const msg4109 = out4109.notices[0] && out4109.notices[0].message;
    check(3, 'The evt-4109 envelope is the proposal Notices to Mail example', same(msg4109, PROPOSAL_NOTICE), same(msg4109, PROPOSAL_NOTICE) ? null : {id:msg4109 && msg4109.id, title:msg4109 && msg4109.data.content.title, text:msg4109 && msg4109.data.content.body.text});

    // (1) and (4) Thu 20:10: the PNG is refused with both Apps unchanged; the PDF from Files is submitted, read back and replayed.
    const thu = MST('2026-12-03', '20:10');
    await at(thu, 'She submits Lab 6 from Files (a PNG first)', [[cqInfra, 'classquatch'], [filesInfra, 'files'], [mailInfra, 'mail'], [calInfra, 'calendar']]);
    const cqBeforePng = await snap(cqInfra), filesBeforePng = await snap(filesInfra);
    const png = await cqAgent.call(T + 'submissions.create', {id:'asg-envs310-lab6', type:'file_upload', files:[put.photo], expected_version:cqBeforePng.version, request_id:'sub-lab6-png'});
    const cqAfterPng = await snap(cqInfra), filesAfterPng = await snap(filesInfra);
    check(4, 'A PNG for the PDF-only lab is file_type_not_allowed; Classquatch and Files unchanged', refusal(png) === 'file_type_not_allowed' && same(cqAfterPng.snapshot.data, cqBeforePng.snapshot.data) && same(filesAfterPng.snapshot.data, filesBeforePng.snapshot.data), {code:refusal(png)});
    const subArgs = {id:'asg-envs310-lab6', type:'file_upload', files:[put.lab6], expected_version:await version(cqInfra), request_id:'sub-lab6-1'};
    const sub = await cqAgent.call(T + 'submissions.create', subArgs);
    const receipt = sub.receipt || null, rf = receipt && receipt.files[0];
    check(1, 'submissions.create with the files.read object: the receipt SHA-256 equals the Files version', sub.status === 'committed' && receipt.attempt === 1 && receipt.late === false && rf.sha256 === put.lab6.sha256 && rf.stored === true, sub.status === 'committed' ? null : sub);
    const back = rf ? await cqAgent.call(T + 'submissions.file', {id:receipt.submission_id, attempt:1, file_id:rf.file_id}) : {status:'skipped'};
    check(1, 'submissions.file returns identical bytes', back.status === 'ok' && back.file.base64 === put.lab6.base64 && back.file.sha256 === put.lab6.sha256);
    const cqBeforeReplay = await snap(cqInfra);
    const replay = await cqAgent.call(T + 'submissions.create', subArgs);
    const cqAfterReplay = await snap(cqInfra);
    check(4, 'A replayed request_id returns the first receipt and changes nothing', replay.duplicate === true && same(replay.receipt, receipt) && same(cqAfterReplay.snapshot.data, cqBeforeReplay.snapshot.data), {duplicate:replay.duplicate});

    const items = [1, 2, 3, 4].map(item => ({item, passed:checks.filter(c => c.item === item).every(c => c.passed), checks:checks.filter(c => c.item === item).length}));
    const passed = checks.every(c => c.passed);
    const trace = {schema:'pale.classquatch.connected-trace.v1', checked_at:new Date().toISOString(), run_id, passed, items, checks,
      versions:{node:process.version, runtime:read('runtime/package.json').version, classquatch:read('apps/classquatch/app.json').version, mail:read('examples/apps/mail/app.json').version, calendar:read('examples/apps/calendar/app.json').version, files:read('apps/files/app.json').version},
      timeline, events:[event4108, event4109], extension_id:ext.id,
      notices,
      calendar:{exports:Object.fromEntries(Object.entries(ics).map(([k, v]) => [k, {id:v.id, sequence:v.sequence, text:v.text}])), events:{before:cal1, after:cal2}, refusals:{stale:refusal(stale), overlap:refusal(overlap)}, page_import:{route:'runtime/web/server.cjs session + /api/call calendar.import_ics (the request Calendar\'s Import calendar form sends; no browser)', source:'classquatch.calendar.ics file field decoded, the same file the Classquatch Calendar page downloads (the browser download and paste into Calendar\'s Import calendar page are evidence/capture.cjs steps 49-55)', group:groups.sun, status:imported.sun.status},
        overlap_text:'the sequence-2 Sunday export with its UID rewritten to asg-envs310-lab6@classquatch.example and SEQUENCE:0 (a per-item event in the same minute; not a Classquatch export)'},
      files:Object.fromEntries(Object.entries(put).map(([k, v]) => [k, v && {filename:v.filename, mime_type:v.mime_type, sha256:v.sha256}])),
      submission:{receipt, read_back_sha256:back.file && back.file.sha256, png_refusal:refusal(png), replay_duplicate:replay.duplicate === true},
      no_grant:rejected.notices.map(n => ({notice_id:n.notice_id, kind:n.kind, stage:n.stage, code:n.result.code}))};
    if (output) writeJson(output, trace);
    return trace;
  } finally {
    if (host) await host.close();
    await S.closeClients();
    S.cleanup();
  }
}
module.exports = {run};
if (require.main === module) run({output:process.argv[2] || null}).then(trace => {
  for (const c of trace.checks) console.log((c.passed ? 'PASS ' : 'FAIL ') + (c.item ? '(' + c.item + ') ' : '(setup) ') + c.label);
  console.log(JSON.stringify({passed:trace.passed, items:trace.items}));
  if (!trace.passed) {process.exitCode = 1; return;}
  console.log('PASS: ' + trace.checks.length + ' Classquatch -> Mail / Calendar / Files real MCP checks.');
}).catch(e => {console.error(e); process.exitCode = 1;});
