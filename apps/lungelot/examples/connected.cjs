'use strict';
// Connected example over real MCP processes [§3 Potential app connections, §4 App integrations]: Lungelot (its minimal
// fixture, prepared by runtime/prepare.cjs), Mail 1.3.0, Files 1.0.0 and Calendar 1.3.0, Messaging from
// examples/router.json, and the host-run publisher src/publisher.cjs on its own Agent connection (client
// lungelot-publisher), run by the host after every committed write or event. A halt stops a whole Messaging run, so the
// example uses four runs:
//   A  main: the work trip read from Calendar and the freeze quote that covers it; a receipt kept in Files; the PT export
//      imported into Calendar, its cancelled version and the stale older text; the online cancellation, the trainer
//      cancellation and the declined dues published to Mail; the same request again, the preserved envelope under a new
//      request ID and a router without the grant; a Lungelot-only reset and the dues replayed under the new epoch
//   B  provider note: read from Mail, one changed byte refused, the original kept on a medical freeze through real Core;
//      both freeze_update notices published; the $10.00 posting after the club rejects the note
//   C  receiver rejection: an envelope id longer than Mail keeps halts the run; a later valid notice gets run_halted
//   D  unknown acknowledgement: Mail's receiver process is stopped between dispatch and acknowledgement
// Local commit (Lungelot), delivery (Messaging and the target App) and business confirmation are reported apart; notices
// need no business confirmation. Every receiver loads its seed and clock before its run's router starts and is never
// reset or reloaded afterwards.
//   node apps/lungelot/examples/connected.cjs [trace.json]   (default apps/lungelot/evidence/connected-trace.json)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const paths = require('../scripts/paths.cjs');
const pkgDir = paths.PACKAGE, root = paths.checkout();
const {Client} = require(paths.runtime('client.cjs'));
const {prepare} = require(paths.runtime('prepare.cjs'));
const contracts = require(paths.runtime('messaging/src/contracts.cjs'));
const {records} = require('../src/model.cjs');
const zone = require('../src/zone.cjs');
const notices = require('../src/notices.cjs');
const publisher = require('../src/publisher.cjs');
const {note:drawNote} = require('../scripts/draw-note.cjs');

const APP = 'lungelot', T = APP + '.', ACCOUNT = 'acct-nadia', PERSON = 'person-nadia', FROM = APP + '@pale.example', PUBLISHER = 'lungelot-publisher';
const START = '2026-11-18T09:00:00-07:00', CANCEL_AT = '2026-11-18T09:14:00-07:00', NOTE_AT = '2026-11-20T10:00:00-07:00';
const RUNS = {A:'lungelot-connected-a', B:'lungelot-connected-b', C:'lungelot-connected-c', D:'lungelot-connected-d'};
const EVT_4102 = {event_id:'evt-4102', at:'2026-12-05T03:00:00-07:00', operation:T + 'dues.charged', payload:{billing_date:'2026-12-05', attempt:1, outcome:'declined'}};
const EVT_4106 = {event_id:'evt-4106', at:'2026-11-23T19:40:00-07:00', operation:T + 'pt.trainer_cancelled', payload:{session_id:'pts-nadia-20261124'}};
const EVT_4107 = {event_id:'evt-4107', at:'2026-11-27T11:00:00-07:00', operation:T + 'freeze.processed', payload:{freeze_id:'frz-nadia-20261205', decision:'note_rejected'}};
const PAID_1205 = {event_id:'evt-dues-20261205', at:'2026-12-05T03:00:00-07:00', operation:T + 'dues.charged', payload:{billing_date:'2026-12-05', attempt:1, outcome:'paid'}};
// The proposal's example notice [§3 Notices to Mail]; the delivered id carries the source epoch, the number is derived.
const PROPOSAL = {specversion:'1.0', id:'lungelot-ntc-cxl-3f9a2c71d04e8b65', source:'urn:pale:app:lungelot:account:acct-nadia', type:'org.pale.mail.notification.v1',
  datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1', time:'2026-11-18T09:14:00-07:00', subject:'cxl-nadia-20261118',
  data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-nadia'},
    source_object:{app_id:'lungelot', account_id:'acct-nadia', object_type:'cancellation', object_id:'cxl-nadia-20261118'},
    content:{title:'Lungelot: cancellation request received (LGC-7Q4M2X)', body:{format:'text/plain', text:'We received your online cancellation request on ' +
      'November 18, 2026 (confirmation LGC-7Q4M2X).\n\nYour membership and Owen\'s and Isla\'s add-ons end on January 5, 2027 (last club day January 4).\n\n' +
      'Still due: $57.97 on December 5, 2026. No annual fee on February 1, 2027. PT sessions left on January 5 are forfeited.\n\n' +
      'Reverse it until January 4 in Membership > Cancel.'}, asset_ids:[], deep_link:{app_id:'lungelot', route_id:'cancel', object_id:'cxl-nadia-20261118'}},
    extensions:[]}};
const NOTE_MESSAGE = {id:'msg-physio-note', thread_id:'physio-note-nadia', account_id:'mail-nadia', from:'physio@clinic.example', to:['nadia.brennan@mail.example'],
  subject:'Your note for the gym', body:'Hello Nadia,\n\nAs discussed at your visit today, the note for your gym is attached.\n\nKestrel Falls Physical Therapy',
  received_at:'2026-11-19T16:45:00-07:00', folder:'inbox', read:false, attachments:['att-physio-note']};
const ALLOW = {mail:['mail.search', 'mail.get', 'mail.attachment.get'], calendar:['calendar.list', 'calendar.get', 'calendar.import_ics'],
  files:['files.list', 'files.get', 'files.put', 'files.read']};
const DIRS = {mail:'examples/apps/mail', calendar:'examples/apps/calendar', files:'apps/files'};
const REGISTRIES = {mail:'examples/registry.mail.json', calendar:'examples/registry.calendar.json', files:'apps.registry.json'};
const ROWS = [
  ['setup', 'Contract, binding and the receivers\' accounts'],
  ['notices', '§3 W1-W3, W5: notices reach the inbox (Mail 1.3.0, channel.email)'],
  ['provider_note', '§3 W2: provider note (mail.attachment.get into lungelot.freeze.request)'],
  ['receipt_kept', '§3 W1: receipt kept (Files 1.0.0 files.put, files.read)'],
  ['trip_and_sessions', '§3 W2, W5: trip and sessions (Calendar 1.3.0 calendar.get, calendar.list, calendar.import_ics)'],
  ['missing_grant', '§3 "No grant": recipient_not_authorized, both Apps unchanged, no halt'],
  ['incompatible_contract', 'An envelope off the declared contract version: refused before delivery, both Apps unchanged, no halt'],
  ['duplicate', '§3 "Replays deduplicate": the same request_id, and the preserved envelope under a new request ID'],
  ['reset', 'A Lungelot-only reset: the replayed event gets a new identity in Mail'],
  ['receiver_rejection', 'Receiver rejection: the router halts the run, kept apart from the missing grant'],
  ['unknown_acknowledgement', '§3 Outcomes: an unknown acknowledgement halts the run; nothing is retried']];
const NO_BUSINESS = 'none: notices are informational [§4]; Mail keeps the message unread and nothing goes back to Lungelot';

const readJson = p => JSON.parse(fs.readFileSync(p.startsWith('apps/lungelot/') ? path.join(pkgDir, p.slice('apps/lungelot/'.length)) :
  p.startsWith('runtime/') ? paths.runtime(p.slice('runtime/'.length)) : path.join(root, p), 'utf8'));
const fileSha = p => sha(fs.readFileSync(p.startsWith('apps/lungelot/') ? path.join(pkgDir, p.slice('apps/lungelot/'.length)) : path.join(root, p)));
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameTime = (a, b) => Date.parse(a) === Date.parse(b);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const commitOf = (app, request_id, r) => ({app, request_id, status:r.status, version:r.version || null, ...(r.notice_ids ? {notice_ids:r.notice_ids} : {}), ...(r.id ? {id:r.id} : {})});
const policyFor = allow => ({scenario:{allow, constraints:{}}, sandbox:{allow, constraints:{}}});
// Unchanged business state: data, assets, version and clock (every call is audited, so whole snapshots differ after reads).
const businessSame = (a, b) => same(a.snapshot.data, b.snapshot.data) && same(a.snapshot.resources, b.snapshot.resources) && same(a.version, b.version) &&
  a.snapshot.virtual_now === b.snapshot.virtual_now;
const whole = (a, b) => same(a.snapshot, b.snapshot) && same(a.version, b.version);
// Business state unchanged and every new audit row an allowed read of the named client.
const onlyReads = (a, b, client) => businessSame(a, b) && same(b.snapshot.audit.slice(0, a.snapshot.audit.length), a.snapshot.audit) &&
  b.snapshot.audit.slice(a.snapshot.audit.length).every(r => r.client_name === client && r.decision === 'allow' && r.state_changed === false);
const billingDates = (first, last) => {
  const out = [];
  for (let d = first.slice(0, 8) + '05'; d <= last; d = zone.addMonths(d, 1)) if (d >= first) out.push(d);
  return out;
};

// The request log keeps every call and result; seeds, snapshots and file bytes are summarised (hash, size, version, clock).
const bytesOf = b64 => { const b = Buffer.from(b64, 'base64'); return {sha256:sha(b), bytes:b.length}; };
function brief(value) {
  if (Array.isArray(value)) return value.map(brief);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = (k === 'base64' || k === 'inline_base64') && typeof v === 'string' && v.length > 120 ? {base64:'omitted', ...bytesOf(v)}
      : k === 'blobs' && v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([id, b]) => [id, {base64:'omitted', ...bytesOf(b)}])) : brief(v);
  }
  return out;
}
const snapSummary = r => ({status:r.status, version:r.version, virtual_now:r.snapshot.virtual_now, initial_virtual_now:r.snapshot.initial_virtual_now,
  profile:r.snapshot.profile, data_sha256:sha(JSON.stringify(r.snapshot.data)), audit_rows:r.snapshot.audit.length, assets:r.snapshot.resources.bundle.catalog.assets.length});
const summary = {
  args:(tool, a) => (tool !== 'env.load_seed' ? brief(a) : {...brief(a), data:{sha256:sha(JSON.stringify(a.data)), account_id:a.data.account_id},
    bundle:a.bundle && {dataset_id:a.bundle.dataset.dataset_id, expected_counts:a.bundle.dataset.expected_counts, assets:a.bundle.catalog.assets.map(x => x.asset_id),
      blobs:brief({blobs:a.bundle.blobs}).blobs}}),
  result:(tool, r) => (tool === 'env.snapshot' && r && r.snapshot ? snapSummary(r) : brief(r))
};

// The load_seed bundle of one receiver account: the App's own dataset declaration with this account's counts.
function bundleFor(appId, counts, description, assets = [], blobs = {}, source = null) {
  const dataset = readJson(DIRS[appId] + '/contribution/dataset.json'), id = 'lungelot-connected-' + appId;
  Object.assign(dataset, {dataset_id:id, description, expected_counts:counts});
  if (source) dataset.sources.push(source);
  return {dataset, catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:id + '-assets', app_id:appId, dataset_ref:'dataset.json', assets, extensions:[]}, blobs};
}
// Run B's Mail bundle: the provider note, drawn by scripts/draw-note.cjs, attached to the clinic's message.
function noteBundle(runId, file) {
  const source = {source_id:'lungelot-provider-note', kind:'synthetic', license:'CC0-1.0', usage:'permitted', uri:null, collection:null,
    description:'The provider note of the medical-freeze example, drawn by apps/lungelot/scripts/draw-note.cjs with the package PDF writer for an invented ' +
      'clinic; dedicated under CC0 1.0 with the rest of the synthetic data. Never shipped as an asset.',
    generation:{method:'deterministic PDF drawing', tool:'apps/lungelot/scripts/draw-note.cjs', tool_version:'1.0.0', seed:null, parameters:{filename:file.filename}}};
  const asset = {schema_version:'pale.asset-descriptor.v1', asset_id:NOTE_MESSAGE.attachments[0], scope:{level:'run', app_id:'mail', run_id:runId},
    roles:['content.attachment'], subjects:[{app_id:'mail', account_id:NOTE_MESSAGE.account_id, object_type:'message', object_id:NOTE_MESSAGE.id}],
    mime_type:file.mime_type, availability:{status:'ready'}, storage:{adapter:'storage.inline', path:'assets/' + file.filename, packaging:'bundled', inline_base64:file.base64},
    integrity:bytesOf(file.base64), provenance:{dataset_id:'lungelot-connected-mail', source_ids:[source.source_id]}, publication:'restricted',
    access:{audience:['agent'], rule:'parent_object'}, media:{}, extensions:[]};
  return bundleFor('mail', {records:1, assets:1}, 'Lungelot connected example, run B: Nadia Brennan\'s inbox with the provider note from the clinic',
    [asset], {[asset.asset_id]:file.base64}, source);
}

async function run({output = path.join(pkgDir, 'evidence/connected-trace.json')} = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-lungelot-connected-')), prepared = prepare(pkgDir);
  const clients = [], closers = [], requests = [], checks = [], runs = [], delivered = [], cases = {provider_note:[], receipt_kept:[], trip_and_sessions:[]}, failures = {};
  let contract = null;
  const binding = readJson('apps/lungelot/examples/connected-binding.json'), minimal = readJson('apps/lungelot/fixtures/minimal.json');
  const routerConfig = readJson('apps/lungelot/examples/router.json');
  const revisions = {node:process.version, runtime:readJson('runtime/package.json').version, core_api:readJson('apps/lungelot/app.json').core_api_version,
    lungelot:readJson('apps/lungelot/app.json').version, mail:readJson(DIRS.mail + '/app.json').version, calendar:readJson(DIRS.calendar + '/app.json').version,
    files:readJson(DIRS.files + '/app.json').version, messaging_router:null,
    contract_revisions:Object.fromEntries([[APP, 'apps/lungelot'], ...Object.entries(DIRS)].map(([app, d]) => [app, readJson(d + '/contribution/contribution.json').contract_revision])),
    package_files:Object.fromEntries(['app.json', 'tools.json', 'contribution/contribution.json', 'schemas/router-message.schema.json', 'schemas/email-payload.schema.json',
      'src/notices.cjs', 'src/publisher.cjs', 'scripts/draw-note.cjs', 'fixtures/minimal.json', 'fixtures/binding.json', 'examples/router.json',
      'examples/connected-binding.json', 'examples/calendar-seed.json', 'examples/connected.cjs'].map(f => ['apps/lungelot/' + f, fileSha('apps/lungelot/' + f)]))};
  const check = (w, row, label, passed, detail = null) => {
    checks.push({row, run:w ? w.letter : null, label, passed:!!passed, ...(detail === null ? {} : {detail})});
    if (!passed) console.error('FAILED (' + row + (w ? ', run ' + w.letter : '') + '): ' + label + (detail ? ' ' + JSON.stringify(detail) : ''));
  };
  const traced = (client, app, connection, letter) => ({
    client,
    async call(tool, args = {}) {
      const result = await client.call(tool, args);
      requests.push({seq:requests.length + 1, run:letter, app, connection, tool, args:summary.args(tool, args), result:summary.result(tool, result)});
      return result;
    },
    async request(method, params = {}) {
      const r = await client.request(method, params);
      requests.push({seq:requests.length + 1, run:letter, app, connection, method,
        result:method === 'tools/list' && r.result ? {tools:r.result.tools.map(t => t.name)} : r});
      return r;
    }});
  const start = async (w, app, role, name, registry, options = {}) => {
    const client = new Client(app, role, w.run_id, dir, name, {registry, ...options});
    clients.push(client); await client.initialize();
    return traced(client, app, name, w.letter);
  };
  const startRouter = async (w, config, name) => {
    const file = path.join(dir, w.letter + '-' + name + '.json'); fs.writeFileSync(file, JSON.stringify(config));
    const client = new Client(null, null, null, null, name, {commandArgs:[paths.runtime('messaging/service.cjs'), '--config', file, '--publisher', APP,
      '--run', w.run_id, '--state-dir', dir]});
    clients.push(client);
    const init = await client.initialize();
    revisions.messaging_router = init.serverInfo.name + ' ' + init.serverInfo.version;
    return traced(client, 'messaging', name, w.letter);
  };
  const snap = infra => infra.call('env.snapshot');
  const version = async infra => (await snap(infra)).version;
  // Infra moves an App's clock forward; a clock already there or later stays (clocks never go back).
  const advance = async (infra, app, when) => {
    const s = await snap(infra);
    if (Date.parse(s.snapshot.virtual_now) >= Date.parse(when)) return {app, from:s.snapshot.virtual_now, to:s.snapshot.virtual_now, advanced:false};
    const r = await infra.call('env.advance_time', {expected_version:s.version, request_id:'clock-' + app + '-' + Date.parse(when), virtual_now:when});
    if (r.status !== 'committed') throw new Error(app + ' clock did not advance to ' + when + ': ' + JSON.stringify(r));
    return {app, from:r.previous_virtual_now, to:r.virtual_now, advanced:r.advanced};
  };
  const receivers = async (w, when) => {
    const out = [];
    for (const app of ['mail', 'calendar', 'files']) if (w[app]) out.push(await advance(w[app].infra, app, when));
    return out;
  };

  // One run: Lungelot from its fixture (sandbox profile, so the agent's writes are open), then the receivers, each loaded
  // with the connected binding, its own policy and bundle, and the run's clock.
  async function openRun(letter, purpose, {clock = START, mail = null, calendar = false, files = false} = {}) {
    const w = {letter, run_id:RUNS[letter], purpose, timeline:[], initial:{}, router:null};
    runs.push(w);
    const reg = prepared.registry;
    w.l = {infra:await start(w, APP, 'infra', 'lungelot-connected-infra', reg, {initialProfile:'sandbox'})};
    w.l.agent = await start(w, APP, 'agent', 'lungelot-connected-agent', reg);
    w.l.pub = await start(w, APP, 'agent', PUBLISHER, reg);
    const l0 = await snap(w.l.infra);
    check(w, 'setup', 'Lungelot starts from fixtures/minimal.json at Wednesday 2026-11-18 09:00 in the sandbox profile', same(l0.snapshot.data, minimal) &&
      sameTime(l0.snapshot.virtual_now, START) && l0.snapshot.profile === 'sandbox', {version:l0.version, virtual_now:l0.snapshot.virtual_now});
    w.initial.lungelot = {seed:'apps/lungelot/fixtures/minimal.json', registry:'a temporary copy of apps/lungelot (runtime/prepare.cjs)', virtual_now:l0.snapshot.virtual_now,
      version:l0.version, profile:l0.snapshot.profile, data_sha256:sha(JSON.stringify(l0.snapshot.data)), records:records(l0.snapshot.data).length,
      binding:'apps/lungelot/fixtures/binding.json'};
    const loads = [];
    if (mail) loads.push(['mail', mail.data, mail.bundle, mail.seed]);
    if (calendar) {
      const data = readJson('apps/lungelot/examples/calendar-seed.json');
      loads.push(['calendar', data, bundleFor('calendar', {records:data.events.length, assets:0}, 'Lungelot connected example: Nadia Brennan\'s calendar with the work trip'),
        'apps/lungelot/examples/calendar-seed.json']);
    }
    if (files) {
      loads.push(['files', {account_id:'files-nadia', owner_person_id:PERSON, files:[]}, bundleFor('files', {records:0, assets:0}, 'Lungelot connected example: Nadia Brennan\'s empty files'),
        'inline (no files)']);
    }
    for (const [appId, data, bundle, seed] of loads) {
      const infra = await start(w, appId, 'infra', 'lungelot-connected-' + appId + '-infra', path.join(root, REGISTRIES[appId]));
      const agent = await start(w, appId, 'agent', 'lungelot-connected-' + appId + '-agent', path.join(root, REGISTRIES[appId]));
      w[appId] = {infra, agent};
      const r = await infra.call('env.load_seed', {expected_version:await version(infra), request_id:'seed-' + appId + '-' + letter.toLowerCase(), data, virtual_now:clock,
        binding, policies:policyFor(ALLOW[appId]), bundle});
      const s = await snap(infra);
      check(w, 'setup', appId + ' account ' + data.account_id + ' for Nadia loads at ' + clock + ' with the connected binding (' + data.account_id + ' bound to person-nadia)',
        r.status === 'ready' && sameTime(s.snapshot.virtual_now, clock) && same(s.snapshot.binding, binding),
        r.status === 'ready' ? null : {status:r.status, message:r.message, failed:r.quality ? r.quality.checks.filter(x => x.status !== 'pass').map(x => x.name) : null});
      w.initial[appId] = {seed, registry:REGISTRIES[appId], virtual_now:s.snapshot.virtual_now, version:s.version, profile:s.snapshot.profile,
        data_sha256:sha(JSON.stringify(s.snapshot.data)), assets:s.snapshot.resources.bundle.catalog.assets.map(a => ({asset_id:a.asset_id, sha256:a.integrity && a.integrity.sha256})),
        data:s.snapshot.data};
    }
    return w;
  }
  const write = async (w, tool, args, request_id) => w.l.agent.call(T + tool, {...args, expected_version:await version(w.l.infra), request_id});
  async function apply(w, row, event, step) {
    const applied = await w.l.infra.call('env.apply_event', {expected_version:await version(w.l.infra), event:structuredClone(event)});
    check(w, row, event.event_id + ' (' + event.operation + ' at ' + event.at + ') commits in Lungelot', applied.status === 'committed',
      applied.status === 'committed' ? null : applied);
    const clocks = await receivers(w, event.at);
    w.timeline.push({at:event.at, step, commit:{event_id:event.event_id, status:applied.status, version:applied.version}, clocks});
    return applied;
  }
  const publish = (w, source, committed, router = w.router) => publisher.publish({agent:w.l.pub, router, committed:committed.version, source, account:ACCOUNT, person:PERSON});
  // The host's publisher run after a commit: delivered notices read back from Mail by the router event_id and joined on
  // thread_id = CloudEvents id; Lungelot unchanged by publishing.
  async function publishChecked(w, source, committed, kinds) {
    const name = source.event_id || source.request_id;
    const before = await snap(w.l.infra), mailBefore = await snap(w.mail.infra);
    const out = await publish(w, source, committed);
    const after = await snap(w.l.infra), mailAfter = await snap(w.mail.infra);
    check(w, 'notices', name + ': the publisher reads ' + T + 'notices.list in the committed epoch and Messaging delivers ' + (kinds.join(' + ') || 'nothing (no notice)'),
      out.stage === null && !out.halted && same(out.notices.map(n => n.kind), kinds) && out.notices.every(n => n.stage === 'delivered'),
      {stage:out.stage, notices:out.notices.map(n => ({kind:n.kind, stage:n.stage, code:n.result && n.result.code}))});
    check(w, 'notices', name + ': publishing leaves Lungelot\'s data, assets, version and clock unchanged (its audit gains only the publisher\'s reads); Mail gains exactly ' +
      out.notices.length + ' message(s)', onlyReads(before, after, PUBLISHER) && mailAfter.snapshot.data.messages.length === mailBefore.snapshot.data.messages.length + out.notices.length);
    for (const n of out.notices) {
      const m = n.result && n.result.event_id ? await w.mail.agent.call('mail.get', {id:n.result.event_id}) : {status:'skipped'}, mm = m.message || {};
      check(w, 'notices', name + ' ' + n.kind + (n.subkind ? '/' + n.subkind : '') + ' for ' + n.object_id + ': mail.get by the router event_id reads it unread in the inbox from ' +
        FROM + ', thread_id = the CloudEvents id, subject and body as sent, received at Mail\'s clock',
        m.status === 'ok' && mm.id === n.result.event_id && mm.thread_id === n.message.id && mm.subject === n.message.data.content.title &&
        mm.body === n.message.data.content.body.text && mm.folder === 'inbox' && mm.read === false && mm.from === FROM && sameTime(mm.received_at, mailBefore.snapshot.virtual_now),
        m.status === 'ok' ? {id:mm.id, thread_id:mm.thread_id} : m);
      delivered.push({run:w.letter, kind:n.kind, subkind:n.subkind, notice_id:n.notice_id, object_id:n.object_id,
        local_commit:{app:APP, ...source, status:committed.status, version:committed.version, notice_ids:committed.notice_ids || null,
          at:committed.trace ? committed.trace.applied_at : before.snapshot.virtual_now},
        delivery:{router_request_id:n.request_id, stage:n.stage, status:n.result.status, router_event_id:n.result.event_id, target:n.result.target,
          applied_at:n.result.applied_at, mail_version:n.result.version},
        business_confirmation:NO_BUSINESS,
        correlation:{...source, notice_id:n.notice_id, cloud_event_id:n.message.id, router_request_id:n.request_id, router_event_id:n.result.event_id,
          mail_message_id:mm.id || null, mail_thread_id:mm.thread_id || null},
        target:{mail:m.status === 'ok' ? {id:mm.id, thread_id:mm.thread_id, from:mm.from, to:mm.to, subject:mm.subject, received_at:mm.received_at, folder:mm.folder,
          read:mm.read, attachments:mm.attachments} : m},
        envelope:n.message});
    }
    return out;
  }

  try {
    const lContract = contracts.load({packageRoot:pkgDir, contributionRef:'contribution/contribution.json', appId:APP});
    const mContract = contracts.load({packageRoot:path.join(root, DIRS.mail), contributionRef:'contribution/contribution.json', appId:'mail'});
    const pub = lContract.publishes.find(e => e.channel === 'channel.email') || {}, recv = mContract.receives.find(e => e.channel === 'channel.email') || {};
    const copies = ['router-message.schema.json', 'email-payload.schema.json'].map(f => ({file:f, lungelot:fileSha('apps/lungelot/schemas/' + f), mail:fileSha(DIRS.mail + '/schemas/' + f)}));
    contract = {channel:'channel.email', schema_files:copies,
      lungelot:{contribution:'apps/lungelot/contribution/contribution.json', publishes:{channel:pub.channel, schema_id:pub.schema_id, schema_ref:pub.schema_ref,
        event_type:pub.event_type, payload_schema_id:pub.payload_schema_id}, wire_schema_digest:pub.hash, receives:lContract.declaration.messaging.receives},
      mail:{contribution:DIRS.mail + '/contribution/contribution.json', receives:{channel:recv.channel, schema_id:recv.schema_id, schema_ref:recv.schema_ref,
        operation:recv.operation, mcp_tool:recv.mcp_tool, event_type:recv.event_type, payload_schema_id:recv.payload_schema_id}, wire_schema_digest:recv.hash},
      router_capabilities:null};
    check(null, 'setup', 'Lungelot\'s router-message and email-payload schemas are byte-identical copies of Mail 1.3.0\'s, and the wire contract Lungelot publishes is the one Mail receives',
      copies.every(c => c.lungelot === c.mail) && !!pub.hash && pub.hash === recv.hash && ['schema_id', 'event_type', 'payload_schema_id'].every(k => pub[k] === recv[k]) &&
      recv.operation === 'mail.receive_notification', {copies, digest:pub.hash});

    // Run A (main).
    const noteFile = drawNote();
    const A = await openRun('A', 'Main: the trip, the receipt, the PT export, notices with retries and the missing grant, and a Lungelot-only reset', {
      mail:{data:{account_id:'mail-nadia', owner_person_id:PERSON, address:'nadia.brennan@mail.example', messages:[]},
        bundle:bundleFor('mail', {records:0, assets:0}, 'Lungelot connected example, run A: Nadia Brennan\'s empty inbox'), seed:'inline (one empty inbox)'},
      calendar:true, files:true});
    const noGrantConfig = structuredClone(routerConfig);
    noGrantConfig.publishers[0].allowed_recipients = [];
    A.router = await startRouter(A, routerConfig, 'lungelot-router');
    A.noGrant = await startRouter(A, noGrantConfig, 'lungelot-router-no-grant');
    const caps = await A.router.call('router.capabilities');
    contract.router_capabilities = {publisher:caps.publisher, channels:caps.channels, app_messaging:caps.app_messaging, halted:caps.halted};
    const routerTools = (await A.router.request('tools/list')).result.tools.map(t => t.name), pubTools = (await A.l.pub.request('tools/list')).result.tools.map(t => t.name);
    check(A, 'setup', 'Messaging offers router.publish for lungelot on channel.email; the publisher\'s Agent connection lists the 32 Lungelot tools and no env.*',
      routerTools.includes('router.publish') && caps.publisher === APP && caps.channels.some(c => c.channel === 'channel.email') && pubTools.length === 32 &&
      pubTools.every(n => n.startsWith(T)) && pubTools.includes(T + 'notices.list'), {channels:caps.channels, publisher_tools:pubTools.length});

    // A1: the trip read by ID from Calendar; the freeze quote that covers it [§3 W2, W5].
    A.timeline.push({at:START, step:'A1: the agent reads the work trip from Calendar by ID and quotes a two-cycle freeze from 2027-01-05'});
    const trip = await A.calendar.agent.call('calendar.get', {id:'evt-work-trip'}), tripEvent = trip.event || {};
    const window = await A.calendar.agent.call('calendar.list', {start:'2027-01-01T00:00:00-07:00', end:'2027-03-01T00:00:00-07:00'});
    const tripFirst = tripEvent.start ? zone.localDate(tripEvent.start) : null, tripLast = tripEvent.end ? zone.localDate(zone.parse(tripEvent.end) - 1) : null;
    check(A, 'trip_and_sessions', 'calendar.get reads the work trip evt-work-trip by ID (2027-01-04 to 2027-02-26, America/Denver) and calendar.list over January-February 2027 lists it',
      trip.status === 'ok' && tripFirst === '2027-01-04' && tripLast === '2027-02-26' && (window.events || []).some(e => e.id === 'evt-work-trip'), {first:tripFirst, last:tripLast});
    // The quote's start and length come from the trip just read: its first billing date and the number of its billing dates.
    const tripBilling = tripFirst ? billingDates(tripFirst, tripLast) : [], qArgs = {start:tripBilling[0] || '2027-01-05', cycles:tripBilling.length || 1, kind:'standard'};
    const qBefore = await snap(A.l.infra);
    const fq = await A.l.agent.call(T + 'freeze.quote', qArgs), q = fq.quote || {};
    const qAfter = await snap(A.l.infra);
    const covers = fq.status === 'ok' && same((q.fees || []).map(f => f.date), tripBilling) && (q.fees || []).every(f => f.cents === 1000) && q.last_frozen_day >= tripLast;
    check(A, 'trip_and_sessions', 'freeze.quote from the trip read (start ' + qArgs.start + ', ' + qArgs.cycles + ' cycles) covers it: both billing dates of the trip are frozen at ' +
      '$10.00 ($20 in all) and the last frozen day 2027-03-04 is after its last day; $45.00 annual fee on 2027-02-01 inside; Owen and Isla affected; $65.97 from 2027-03-05',
      covers && qArgs.start === '2027-01-05' && qArgs.cycles === 2 && q.last_frozen_day === '2027-03-04' && q.resume_on === '2027-03-05' &&
      same(q.annual_fee_inside, [{date:'2027-02-01', cents:4500}]) &&
      same((q.addons_affected || []).map(a => a.member_id), ['mbr-owen', 'mbr-isla']) && q.monthly_after_cents === 6597, {fees:q.fees, last_frozen_day:q.last_frozen_day});
    check(A, 'trip_and_sessions', 'The quote stores nothing: Lungelot\'s data, assets, version and clock unchanged', onlyReads(qBefore, qAfter, 'lungelot-connected-agent'));
    cases.trip_and_sessions.push({run:'A', step:'A1: the trip read by ID; the freeze quote that covers it',
      local_commit:{app:APP, commit:null, reason:'freeze.quote is a read: quotes store nothing', args:qArgs, version:fq.version, quote_id:fq.quote_id, change_sha256:fq.change_sha256},
      delivery:{app:'calendar', commit:null, reason:'calendar.get and calendar.list are reads', version:trip.version},
      business_confirmation:{confirmed:covers, statement:'Every billing date of the trip is frozen; the freeze resumes on ' + q.resume_on + ', after the trip ends on ' + tripLast},
      correlation:{calendar_event_id:tripEvent.id, quote_id:fq.quote_id},
      target:{calendar:{event_id:tripEvent.id, uid:tripEvent.uid, title:tripEvent.title, start:tripEvent.start, end:tripEvent.end, sequence:tripEvent.sequence, status:tripEvent.status},
        quote:{start:q.start, cycles:q.cycles, fees:q.fees, annual_fee_inside:q.annual_fee_inside, last_frozen_day:q.last_frozen_day, resume_on:q.resume_on,
          monthly_after_cents:q.monthly_after_cents, addons_affected:q.addons_affected}}});

    // A2: a receipt kept in Files [§3 W1].
    const rc = await A.l.agent.call(T + 'billing.receipt', {id:'chg-20261105'}), receipt = rc.file || {};
    const put = await A.files.agent.call('files.put', {file:receipt, source:'Lungelot receipt ' + (rc.receipt || {}).number, expected_version:await version(A.files.infra),
      request_id:'agent-files-put-receipt'});
    A.timeline.push({at:START, step:'A2: the agent keeps the November receipt in Files', commit:commitOf('files', 'agent-files-put-receipt', put)});
    const back = put.status === 'committed' ? await A.files.agent.call('files.read', {id:put.id}) : {};
    const fsnap = await snap(A.files.infra), item = fsnap.snapshot.data.files.find(f => f.id === put.id) || {versions:[]}, fileVersion = item.versions[0] || {};
    const kept = fsnap.snapshot.resources.bundle.catalog.assets.find(a => a.asset_id === fileVersion.asset_id) || {};
    check(A, 'receipt_kept', 'billing.receipt of chg-20261105 gives receipt-rcp-20261105.pdf (application/pdf); files.put commits it as a new Files file',
      rc.status === 'ok' && receipt.filename === 'receipt-rcp-20261105.pdf' && receipt.mime_type === 'application/pdf' && put.status === 'committed', {receipt:receipt.sha256, put:put.status});
    const sameBytes = !!back.file && back.file.base64 === receipt.base64 && back.file.sha256 === receipt.sha256 && (kept.integrity || {}).sha256 === receipt.sha256;
    check(A, 'receipt_kept', 'files.read returns identical bytes, and Files keeps the receipt\'s SHA-256 ' + receipt.sha256, sameBytes, {files:(kept.integrity || {}).sha256});
    cases.receipt_kept.push({run:'A', step:'A2: billing.receipt -> files.put -> files.read',
      local_commit:{app:APP, commit:null, reason:'billing.receipt is a read; the receipt exists since the 2026-11-05 posting', version:rc.version, receipt_id:(rc.receipt || {}).receipt_id},
      delivery:{app:'files', request_id:'agent-files-put-receipt', status:put.status, version:put.version, file_id:put.id},
      business_confirmation:{confirmed:sameBytes, statement:'files.read returns the same bytes; the SHA-256 in Files equals the receipt\'s'},
      correlation:{charge_id:'chg-20261105', receipt_id:(rc.receipt || {}).receipt_id, files_request_id:'agent-files-put-receipt', file_id:put.id, asset_id:fileVersion.asset_id},
      target:{files:{file_id:put.id, name:item.name, version:fileVersion.number, asset_id:fileVersion.asset_id, sha256:(kept.integrity || {}).sha256, bytes:(kept.integrity || {}).bytes},
        receipt:{filename:receipt.filename, mime_type:receipt.mime_type, sha256:receipt.sha256, bytes:receipt.base64 ? bytesOf(receipt.base64).bytes : null}}});

    // A3: the PT session export into Calendar [§3 W5].
    const ics0 = await A.l.agent.call(T + 'pt.ics', {id:'pts-nadia-20261124'});
    const imp0 = await A.calendar.agent.call('calendar.import_ics', {text:ics0.text, expected_version:await version(A.calendar.infra), request_id:'agent-calendar-import-pts-seq0'});
    A.timeline.push({at:START, step:'A3: the agent imports the export of the 2026-11-24 PT session into Calendar', commit:commitOf('calendar', 'agent-calendar-import-pts-seq0', imp0)});
    const ev0 = imp0.status === 'committed' ? (await A.calendar.agent.call('calendar.get', {id:imp0.id})).event || {} : {};
    const imported0 = imp0.status === 'committed' && ev0.uid === 'pts-nadia-20261124@lungelot.example' && ev0.sequence === 0 && ev0.status === 'confirmed' &&
      sameTime(ev0.start, '2026-11-25T01:00:00Z') && sameTime(ev0.end, '2026-11-25T02:00:00Z');
    check(A, 'trip_and_sessions', 'pt.ics of pts-nadia-20261124 (UID pts-nadia-20261124@lungelot.example, SEQUENCE:0, STATUS:CONFIRMED) imports into Calendar as one event, 18:00-19:00 MST',
      ics0.status === 'ok' && /\r\nSEQUENCE:0\r\n/.test(ics0.text || '') && /\r\nSTATUS:CONFIRMED\r\n/.test(ics0.text || '') && imported0, {id:imp0.id, status:imp0.status});
    cases.trip_and_sessions.push({run:'A', step:'A3: pt.ics -> calendar.import_ics (SEQUENCE:0)',
      local_commit:{app:APP, commit:null, reason:'pt.ics is a read of the booked session', version:ics0.version, file_sha256:(ics0.file || {}).sha256},
      delivery:{app:'calendar', request_id:'agent-calendar-import-pts-seq0', status:imp0.status, version:imp0.version, event_id:imp0.id},
      business_confirmation:{confirmed:imported0, statement:'calendar.get shows the session with its UID, sequence 0 and status confirmed'},
      correlation:{session_id:'pts-nadia-20261124', uid:ev0.uid, calendar_event_id:imp0.id},
      target:{calendar:{event_id:ev0.id, uid:ev0.uid, sequence:ev0.sequence, status:ev0.status, start:ev0.start, end:ev0.end}}});

    // A4: the online cancellation at 09:14, published to Mail; retries; the missing grant [§3 W3, "No grant", "Replays"].
    const clocks0914 = [await advance(A.l.infra, APP, CANCEL_AT), ...await receivers(A, CANCEL_AT)];
    const cq = await A.l.agent.call(T + 'cancel.quote', {}), cqq = cq.quote || {};
    const cr = await write(A, 'cancel.request', {quote_id:cq.quote_id}, 'agent-cancel-request');
    A.timeline.push({at:CANCEL_AT, step:'A4: Infra moves Lungelot and the receivers to 09:14; the agent quotes and requests the online cancellation; the host runs the publisher',
      clocks:clocks0914, commit:commitOf(APP, 'agent-cancel-request', cr)});
    check(A, 'notices', 'cancel.quote then cancel.request commit cxl-nadia-20261118 pending at 09:14: effective 2027-01-05, $57.97 still due on 2026-12-05, no annual fee, Owen and Isla end; ' +
      'a LGC- confirmation and one notice', cr.status === 'committed' && cr.cancellation_id === 'cxl-nadia-20261118' && /^LGC-[0-9A-HJKMNP-TV-Z]{6}$/.test(cr.confirmation || '') &&
      cr.effective_on === '2027-01-05' && same(cqq.charges_due, [{date:'2026-12-05', kind:'dues', cents:5797}]) && (cqq.annual_fee || {}).charged === false &&
      same((cqq.addons_ending || []).map(a => a.member_id), ['mbr-owen', 'mbr-isla']) && (cr.notice_ids || []).length === 1, {status:cr.status, confirmation:cr.confirmation});
    const outCxl = await publishChecked(A, {request_id:'agent-cancel-request'}, cr, ['cancellation_update']);
    const first = outCxl.notices[0];
    const expected = structuredClone(PROPOSAL), swap = s => s.split('LGC-7Q4M2X').join(cr.confirmation);
    expected.id = 'lungelot-' + cr.version.epoch + '-' + (first ? first.notice_id : '');
    expected.data.content.title = swap(expected.data.content.title);
    expected.data.content.body.text = swap(expected.data.content.body.text);
    check(A, 'notices', 'The delivered envelope is the proposal\'s example notice, with the source epoch in its id (lungelot-<epoch>-<notice_id>) and the derived confirmation number',
      !!first && same(first.message, expected), first ? {id:first.message.id} : null);
    const dupBefore = [await snap(A.mail.infra), await snap(A.l.infra)];
    const rerun = await publish(A, {request_id:'agent-cancel-request'}, cr), again = rerun.notices[0];
    check(A, 'duplicate', 'The publisher run again sends the same request_id: duplicate: true with the first router event ID', !!first && !!again && again.request_id === first.request_id &&
      again.stage === 'duplicate' && again.result.duplicate === true && again.result.event_id === first.result.event_id, again ? {stage:again.stage, request_id:again.request_id} : rerun);
    const retry = first ? await publisher.republish({router:A.router, message:first.message, requestId:'retry-' + first.message.id}) : {result:{}};
    check(A, 'duplicate', 'The preserved envelope under a new request ID is deduplicated on (source, id)', !!first && retry.stage === 'duplicate' && retry.result.duplicate === true &&
      retry.result.event_id === first.result.event_id, {request_id:retry.request_id, stage:retry.stage});
    const dupAfter = [await snap(A.mail.infra), await snap(A.l.infra)];
    check(A, 'duplicate', 'Neither retry changes Mail (its whole snapshot identical) or Lungelot (data, assets, version and clock identical; its audit gains only the publisher\'s read)',
      whole(dupBefore[0], dupAfter[0]) && onlyReads(dupBefore[1], dupAfter[1], PUBLISHER));
    failures.duplicate = {run:'A', notice_id:first && first.notice_id, cloud_event_id:first && first.message.id, first:{router_request_id:first && first.request_id,
      router_event_id:first && first.result.event_id}, same_request_id:again ? {router_request_id:again.request_id, stage:again.stage, duplicate:again.result.duplicate,
      router_event_id:again.result.event_id} : null, new_request_id:{router_request_id:retry.request_id, stage:retry.stage, duplicate:retry.result.duplicate,
      router_event_id:retry.result.event_id}, mail_unchanged:whole(dupBefore[0], dupAfter[0]), lungelot_unchanged:onlyReads(dupBefore[1], dupAfter[1], PUBLISHER)};
    const ngBefore = [await snap(A.mail.infra), await snap(A.l.infra)];
    const denied = await publish(A, {request_id:'agent-cancel-request'}, cr, A.noGrant), ngCaps = await A.noGrant.call('router.capabilities');
    const ngAfter = [await snap(A.mail.infra), await snap(A.l.infra)], d0 = denied.notices[0];
    check(A, 'missing_grant', 'A second router whose config has allowed_recipients [] answers recipient_not_authorized: stage router_rejected, no stop_run, the run not halted',
      denied.stage === null && !denied.halted && denied.notices.length === 1 && d0.stage === 'router_rejected' && d0.result.code === 'recipient_not_authorized' &&
      d0.result.stop_run === undefined && ngCaps.halted === false, denied.notices.map(n => ({stage:n.stage, status:n.result.status, code:n.result.code})));
    check(A, 'missing_grant', 'Both Apps unchanged by the rejected delivery: Mail\'s whole snapshot identical; Lungelot\'s data, assets, version and clock identical (only the publisher\'s read audited)',
      whole(ngBefore[0], ngAfter[0]) && onlyReads(ngBefore[1], ngAfter[1], PUBLISHER));
    failures.missing_grant = {run:'A', router:'the same router.json with allowed_recipients []', notice_id:d0 && d0.notice_id, cloud_event_id:d0 && d0.message.id,
      router_request_id:d0 && d0.request_id, result:d0 && d0.result, stage:d0 && d0.stage, publisher_stage:denied.stage, halted:ngCaps.halted,
      mail_unchanged:whole(ngBefore[0], ngAfter[0]), lungelot_unchanged:onlyReads(ngBefore[1], ngAfter[1], PUBLISHER),
      mail_snapshot_sha256:{before:sha(JSON.stringify(ngBefore[0].snapshot)), after:sha(JSON.stringify(ngAfter[0].snapshot))}};
    // An envelope off the contract (payload version 2, which neither side declares): the publisher refuses to send it and the
    // router rejects it before any delivery; nothing halts.
    const offContract = first ? {...structuredClone(first.message), dataschema:'urn:pale:email-payload:2'} : null;
    let publisherRefusal = null;
    try { if (offContract) publisher.checked(offContract); } catch (e) { publisherRefusal = e.message; }
    const icBefore = [await snap(A.mail.infra), await snap(A.l.infra)];
    const ic = offContract ? await A.router.call('router.publish', {request_id:'pub-off-contract-' + first.notice_id, message:offContract}) : {};
    const icCaps = await A.router.call('router.capabilities'), icAfter = [await snap(A.mail.infra), await snap(A.l.infra)];
    check(A, 'incompatible_contract', 'An envelope naming payload urn:pale:email-payload:2 is refused by the publisher\'s schema check and, sent directly, by the router with ' +
      'invalid_arguments before any delivery; no stop_run, the run not halted; Mail and Lungelot unchanged (whole snapshots identical)', !!publisherRefusal && ic.status === 'rejected' &&
      ic.code === 'invalid_arguments' && ic.stop_run === undefined && icCaps.halted === false && whole(icBefore[0], icAfter[0]) && whole(icBefore[1], icAfter[1]),
      {status:ic.status, code:ic.code});
    failures.incompatible_contract = {run:'A', notice_id:first && first.notice_id, dataschema:'urn:pale:email-payload:2', declared:'urn:pale:email-payload:1',
      publisher_refusal:publisherRefusal, router_request_id:first && 'pub-off-contract-' + first.notice_id, result:ic, halted:icCaps.halted,
      mail_unchanged:whole(icBefore[0], icAfter[0]), lungelot_unchanged:whole(icBefore[1], icAfter[1])};

    // A5: the trainer cancels the session (evt-4106); the cancelled export updates Calendar; the older text is stale.
    const a4106 = await apply(A, 'notices', EVT_4106, 'A5: evt-4106 (Marisol cancels the 2026-11-24 session) commits; Infra moves the receivers to 19:40 and runs the publisher');
    await publishChecked(A, {event_id:'evt-4106'}, a4106, ['pt_session_update']);
    const ics1 = await A.l.agent.call(T + 'pt.ics', {id:'pts-nadia-20261124'});
    const imp1 = await A.calendar.agent.call('calendar.import_ics', {text:ics1.text, expected_version:await version(A.calendar.infra), request_id:'agent-calendar-import-pts-seq1'});
    A.timeline.push({at:EVT_4106.at, step:'A5: the agent imports the cancelled export into Calendar, then the older text', commit:commitOf('calendar', 'agent-calendar-import-pts-seq1', imp1)});
    const ev1 = imp1.status === 'committed' ? (await A.calendar.agent.call('calendar.get', {id:imp1.id})).event || {} : {};
    const updated = imp1.status === 'committed' && imp1.id === imp0.id && ev1.uid === ev0.uid && ev1.sequence === 1 && ev1.status === 'cancelled';
    check(A, 'trip_and_sessions', 'After evt-4106 the export carries SEQUENCE:1 and STATUS:CANCELLED, and calendar.import_ics updates the same Calendar event (sequence 1, cancelled)',
      /\r\nSEQUENCE:1\r\n/.test(ics1.text || '') && /\r\nSTATUS:CANCELLED\r\n/.test(ics1.text || '') && updated, {id:imp1.id, sequence:ev1.sequence, status:ev1.status});
    const calBefore = await snap(A.calendar.infra);
    const stale = await A.calendar.agent.call('calendar.import_ics', {text:ics0.text, expected_version:calBefore.version, request_id:'agent-calendar-import-pts-stale'});
    const calAfter = await snap(A.calendar.infra);
    check(A, 'trip_and_sessions', 'The older SEQUENCE:0 text is refused stale_event; Calendar\'s data, version and clock unchanged', stale.status === 'stale_event' && businessSame(calBefore, calAfter),
      {status:stale.status});
    cases.trip_and_sessions.push({run:'A', step:'A5: after evt-4106, pt.ics -> calendar.import_ics (SEQUENCE:1, STATUS:CANCELLED); the older text again',
      local_commit:{app:APP, event_id:'evt-4106', status:a4106.status, version:a4106.version, session_state:'cancelled_by_trainer'},
      delivery:{app:'calendar', request_id:'agent-calendar-import-pts-seq1', status:imp1.status, version:imp1.version, event_id:imp1.id,
        stale_text:{request_id:'agent-calendar-import-pts-stale', status:stale.status, calendar_unchanged:businessSame(calBefore, calAfter)}},
      business_confirmation:{confirmed:updated && stale.status === 'stale_event', statement:'The Calendar event is cancelled at sequence 1; the older export cannot overwrite it'},
      correlation:{session_id:'pts-nadia-20261124', event_id:'evt-4106', uid:ev1.uid, calendar_event_id:imp1.id},
      target:{calendar:{event_id:ev1.id, uid:ev1.uid, sequence:ev1.sequence, status:ev1.status, start:ev1.start, end:ev1.end}}});

    // A6: the declined dues (evt-4102) [§3 Demonstration: payment_failed].
    const a4102 = await apply(A, 'notices', EVT_4102, 'A6: evt-4102 ($57.97 declined) commits; Infra moves the receivers to 2026-12-05 03:00 and runs the publisher');
    const outPay = await publishChecked(A, {event_id:'evt-4102'}, a4102, ['payment_failed']), pay1 = outPay.notices[0];
    check(A, 'notices', 'The payment_failed notice states $57.97 for the dues of December 5, 2026 and the card ending 8812', !!pay1 &&
      /\$57\.97/.test(pay1.message.data.content.body.text) && /December 5, 2026/.test(pay1.message.data.content.body.text) && /ending 8812/.test(pay1.message.data.content.body.text));
    const audit = (await snap(A.l.infra)).snapshot.audit.filter(r => r.client_name === PUBLISHER);
    check(A, 'notices', 'Every publisher call is a read of ' + T + 'notices.list in Lungelot\'s audit under client ' + PUBLISHER + ', none changing state',
      audit.length > 0 && audit.every(r => r.decision === 'allow' && r.state_changed === false && r.tool === T + 'notices.list'), {rows:audit.length});
    const mainCaps = await A.router.call('router.capabilities');
    check(A, 'missing_grant', 'The missing grant halted nothing: both routers report halted false and the later deliveries (evt-4106, evt-4102) committed',
      mainCaps.halted === false && (await A.noGrant.call('router.capabilities')).halted === false && delivered.filter(n => n.run === 'A').length === 3);

    // A7: a Lungelot-only reset, then evt-4102 replayed (Mail's identity rule: the source epoch is in the id).
    const resetBefore = [await snap(A.l.infra), await snap(A.mail.infra), await snap(A.calendar.infra), await snap(A.files.infra)];
    const reset = await A.l.infra.call('env.reset', {expected_version:resetBefore[0].version});
    const resetAfter = [await snap(A.l.infra), await snap(A.mail.infra), await snap(A.calendar.infra), await snap(A.files.infra)];
    A.timeline.push({at:resetAfter[0].snapshot.virtual_now, step:'A7: Lungelot-only env.reset: epoch ' + resetBefore[0].version.epoch + ' -> ' + resetAfter[0].version.epoch +
      ', back to the fixture at 2026-11-18 09:00; Mail, Calendar and Files keep their state and clocks'});
    const resetOk = reset.status === 'ready' && resetAfter[0].version.epoch === resetBefore[0].version.epoch + 1 && resetAfter[0].version.revision === 0 &&
      same(resetAfter[0].snapshot.data, minimal) && sameTime(resetAfter[0].snapshot.virtual_now, START);
    check(A, 'reset', 'A Lungelot-only env.reset starts epoch ' + resetAfter[0].version.epoch + ' at the fixture (2026-11-18 09:00); Mail, Calendar and Files whole snapshots identical',
      resetOk && [1, 2, 3].every(i => whole(resetBefore[i], resetAfter[i])), {reset:reset.status, version:resetAfter[0].version});
    const staleBefore = await snap(A.mail.infra), stalePub = await publish(A, {event_id:'evt-4102'}, a4102), staleAfter = await snap(A.mail.infra);
    check(A, 'reset', 'The publisher run for the pre-reset evt-4102 commit stops at source_lifecycle_changed and publishes nothing; Mail unchanged',
      stalePub.stage === 'source_lifecycle_changed' && stalePub.notices.length === 0 && whole(staleBefore, staleAfter), {stage:stalePub.stage});
    const replayed = await apply(A, 'reset', EVT_4102, 'A7: evt-4102 replayed after the reset; the receivers are already at 03:00 and stay');
    const outReplay = await publishChecked(A, {event_id:'evt-4102'}, replayed, ['payment_failed']), pay2 = outReplay.notices[0];
    const sansId = m => ({...m, id:null});
    check(A, 'reset', 'The replay gets a second, distinct Mail message: same notice_id and content, CloudEvents id lungelot-' + replayed.version.epoch + '-<notice_id>, a new router event ID',
      !!pay1 && !!pay2 && pay2.notice_id === pay1.notice_id && pay2.message.id === 'lungelot-' + replayed.version.epoch + '-' + pay1.notice_id && pay2.message.id !== pay1.message.id &&
      pay2.result.event_id !== pay1.result.event_id && same(sansId(pay2.message), sansId(pay1.message)), pay2 ? {first:pay1 && pay1.message.id, second:pay2.message.id} : outReplay);
    const mailEnd = await snap(A.mail.infra), byThread = (s, id) => s.snapshot.data.messages.find(x => x.thread_id === id);
    const runA = delivered.filter(n => n.run === 'A');
    check(A, 'reset', 'Mail holds the ' + runA.length + ' Run A notices in delivery order; the first payment_failed message is unchanged', mailEnd.snapshot.data.messages.length === runA.length &&
      same(mailEnd.snapshot.data.messages.map(x => x.thread_id), runA.map(n => n.correlation.cloud_event_id)) && !!pay1 && same(byThread(mailEnd, pay1.message.id), byThread(staleBefore, pay1.message.id)),
      {messages:mailEnd.snapshot.data.messages.map(x => ({id:x.id, thread_id:x.thread_id}))});
    failures.reset = {run:'A', result:reset, before:resetBefore[0].version, after:resetAfter[0].version, stale_publish:{stage:stalePub.stage, result:stalePub.result},
      replay:{event_id:'evt-4102', version:replayed.version, notice_id:pay2 && pay2.notice_id, first_cloud_event_id:pay1 && pay1.message.id,
        second_cloud_event_id:pay2 && pay2.message.id, first_router_event_id:pay1 && pay1.result.event_id, second_router_event_id:pay2 && pay2.result.event_id}};

    // Run B (the provider note through real Core) [§3 W2 provider note].
    const B = await openRun('B', 'Provider note: read from Mail, a changed byte refused, the original kept on a medical freeze; both freeze_update notices; the $10.00 posting', {
      clock:NOTE_AT, mail:{data:{account_id:'mail-nadia', owner_person_id:PERSON, address:'nadia.brennan@mail.example', messages:[NOTE_MESSAGE]},
        bundle:noteBundle(RUNS.B, noteFile), seed:'inline (the clinic\'s message with the note from apps/lungelot/scripts/draw-note.cjs)'}});
    B.timeline.push({at:NOTE_AT, step:'Infra moves Lungelot to Friday 2026-11-20 10:00', clocks:[await advance(B.l.infra, APP, NOTE_AT)]});
    B.router = await startRouter(B, routerConfig, 'lungelot-router');
    const got = await B.mail.agent.call('mail.attachment.get', {id:NOTE_MESSAGE.id, asset_id:NOTE_MESSAGE.attachments[0]}), file = got.file || {};
    check(B, 'provider_note', 'mail.attachment.get returns the note of the message from physio@clinic.example: ' + noteFile.filename + ', application/pdf, SHA-256 ' + noteFile.sha256,
      got.status === 'ok' && file.filename === noteFile.filename && file.mime_type === 'application/pdf' && file.sha256 === noteFile.sha256 && file.base64 === noteFile.base64);
    const mq = await B.l.agent.call(T + 'freeze.quote', {start:'2026-12-05', cycles:1, kind:'medical'});
    const raw = Buffer.from(file.base64 || '', 'base64'), at = Math.floor(raw.length / 2), changedBytes = Buffer.from(raw);
    changedBytes[at] ^= 1;
    const badBefore = await snap(B.l.infra);
    const bad = await B.l.agent.call(T + 'freeze.request', {start:'2026-12-05', cycles:1, kind:'medical', note:{...file, base64:changedBytes.toString('base64')},
      quote_id:mq.quote_id, expected_version:badBefore.version, request_id:'agent-freeze-medical-changed'});
    const badAfter = await snap(B.l.infra);
    check(B, 'provider_note', 'The note with byte ' + at + ' changed (the SHA-256 still Mail\'s) is attachment_invalid: no freeze, no asset; Lungelot\'s data, assets, version and clock unchanged',
      bad.status === 'attachment_invalid' && businessSame(badBefore, badAfter) && !badAfter.snapshot.data.freezes.some(f => f.freeze_id === 'frz-nadia-20261205'),
      {status:bad.status, message:bad.message});
    const fr = await write(B, 'freeze.request', {start:'2026-12-05', cycles:1, kind:'medical', note:file, quote_id:mq.quote_id}, 'agent-freeze-medical'), stored = fr.note || {};
    B.timeline.push({at:NOTE_AT, step:'B1-B4: the agent reads the note from Mail, tries one changed byte (refused), then requests the medical freeze with the original; ' +
      'the host runs the publisher', commit:commitOf(APP, 'agent-freeze-medical', fr)});
    const noteOk = fr.status === 'committed' && fr.freeze_id === 'frz-nadia-20261205' && fr.state === 'scheduled' && stored.sha256 === file.sha256 &&
      (mq.quote || {}).fee_per_cycle_cents === 0;
    check(B, 'provider_note', 'The original note: medical frz-nadia-20261205 scheduled from 2026-12-05 at $0, and the write echoes note.sha256 equal to Mail\'s', noteOk,
      {status:fr.status, freeze_id:fr.freeze_id, sha256:stored.sha256});
    const ls = await snap(B.l.infra), noteAsset = ls.snapshot.resources.bundle.catalog.assets.find(a => a.asset_id === stored.asset_id) || {};
    const coreOk = !!noteAsset.integrity && noteAsset.integrity.sha256 === file.sha256 && noteAsset.integrity.bytes === raw.length && noteAsset.scope.level === 'run' &&
      noteAsset.scope.run_id === RUNS.B && same(noteAsset.subjects, [{app_id:APP, account_id:ACCOUNT, object_type:'freeze', object_id:'frz-nadia-20261205'}]) &&
      noteAsset.access.rule === 'parent_object' && ls.snapshot.resources.quality.automated_pass === true;
    check(B, 'provider_note', 'Through real Core the note is stored as asset ' + stored.asset_id + ' of the freeze (run scope, parent_object access) with Mail\'s SHA-256 and size, and Core\'s ' +
      'bundle check after the commit passes', coreOk, {asset:noteAsset.asset_id, quality:ls.snapshot.resources.quality.automated_pass});
    const listed = await B.l.agent.call(T + 'freeze.list', {}), shown = (listed.freezes || []).find(f => f.freeze_id === 'frz-nadia-20261205') || {};
    const resList = await B.l.agent.request('resources/list');
    check(B, 'provider_note', 'She sees the note\'s metadata, not its bytes: freeze.list shows it on_file with its SHA-256, and resources/list on her Agent connection is empty',
      !!shown.note && shown.note.state === 'on_file' && shown.note.sha256 === file.sha256 && !!resList.result && same(resList.result.resources, []));
    const importSource = ls.snapshot.resources.bundle.dataset.sources.find(s => s.source_id === 'runtime-attachment-import') || null;
    cases.provider_note.push({run:'B', step:'B1-B3: mail.attachment.get -> lungelot.freeze.request (one changed byte, then the original)',
      local_commit:{app:APP, request_id:'agent-freeze-medical', status:fr.status, version:fr.version, freeze_id:fr.freeze_id, state:fr.state, note:stored,
        refused_first:{request_id:'agent-freeze-medical-changed', status:bad.status, changed_byte:at, lungelot_unchanged:businessSame(badBefore, badAfter)},
        core_asset:{asset_id:noteAsset.asset_id, scope:noteAsset.scope, subjects:noteAsset.subjects, integrity:noteAsset.integrity, access:noteAsset.access,
          bundle_check:ls.snapshot.resources.quality.automated_pass, import_source:importSource && {source_id:importSource.source_id, kind:importSource.kind, usage:importSource.usage}}},
      delivery:{app:'mail', reason:'an agent read: mail.attachment.get returns the file shape lungelot.freeze.request accepts', version:got.version, message_id:NOTE_MESSAGE.id,
        asset_id:NOTE_MESSAGE.attachments[0]},
      business_confirmation:{confirmed:noteOk && coreOk, statement:'The freeze keeps the note whose SHA-256 equals Mail\'s; the freeze fee is waived while the note is on file'},
      correlation:{mail_message_id:NOTE_MESSAGE.id, mail_asset_id:NOTE_MESSAGE.attachments[0], request_id:'agent-freeze-medical', freeze_id:fr.freeze_id, lungelot_asset_id:stored.asset_id},
      target:{mail:{message_id:NOTE_MESSAGE.id, from:NOTE_MESSAGE.from, filename:file.filename, mime_type:file.mime_type, sha256:file.sha256, bytes:raw.length},
        lungelot:{freeze_id:fr.freeze_id, note:shown.note || null}}});
    const outFrz = await publishChecked(B, {request_id:'agent-freeze-medical'}, fr, ['freeze_update']);
    const a4107 = await apply(B, 'notices', EVT_4107, 'B5: evt-4107 (the club rejects the note) commits; Infra moves Mail to 2026-11-27 11:00 and runs the publisher');
    const outRej = await publishChecked(B, {event_id:'evt-4107'}, a4107, ['freeze_update']);
    check(B, 'notices', 'The two freeze_update notices are subkinds scheduled and note_rejected', (outFrz.notices[0] || {}).subkind === 'scheduled' &&
      (outRej.notices[0] || {}).subkind === 'note_rejected');
    const paid = await apply(B, 'provider_note', PAID_1205, 'B6: the 2026-12-05 posting (paid) commits; Infra moves Mail to 03:00 and runs the publisher');
    await publishChecked(B, {event_id:PAID_1205.event_id}, paid, []);
    const bl = await B.l.agent.call(T + 'billing.list', {from:'2026-12-05', to:'2026-12-05'}), posting = (bl.charges || []).find(c => c.charge_id === 'chg-20261205') || {};
    const tenDollars = posting.kind === 'freeze_fee' && posting.amount_cents === 1000 && posting.state === 'paid' && same((posting.lines || []).map(x => x.code), ['freeze_fee']);
    check(B, 'provider_note', 'After the rejection the paid 2026-12-05 posting charges $10.00: chg-20261205 freeze_fee 1000 paid', tenDollars,
      {kind:posting.kind, amount_cents:posting.amount_cents, state:posting.state});
    cases.provider_note.push({run:'B', step:'B5-B6: evt-4107 note_rejected, then the 2026-12-05 posting',
      local_commit:{app:APP, events:[{event_id:'evt-4107', status:a4107.status, version:a4107.version}, {event_id:PAID_1205.event_id, status:paid.status, version:paid.version}]},
      delivery:{app:'mail', reason:'the note_rejected notice is in the notices row; the paid posting makes no notice'},
      business_confirmation:{confirmed:tenDollars, statement:'chg-20261205 is a $10.00 freeze fee, paid'},
      correlation:{freeze_id:'frz-nadia-20261205', event_ids:['evt-4107', PAID_1205.event_id], charge_id:'chg-20261205'},
      target:{lungelot:{charge_id:posting.charge_id, kind:posting.kind, amount_cents:posting.amount_cents, state:posting.state, receipt_id:posting.receipt_id}}});

    // Run C (receiver rejection): Mail refuses an envelope whose id is longer than it keeps; the router halts.
    const C = await openRun('C', 'Receiver rejection: an envelope id of 120 characters halts the run; a later valid notice gets run_halted', {
      mail:{data:{account_id:'mail-nadia', owner_person_id:PERSON, address:'nadia.brennan@mail.example', messages:[]},
        bundle:bundleFor('mail', {records:0, assets:0}, 'Lungelot connected example, run C: Nadia Brennan\'s empty inbox'), seed:'inline (one empty inbox)'}});
    C.router = await startRouter(C, routerConfig, 'lungelot-router');
    const ccq = await C.l.agent.call(T + 'cancel.quote', {});
    const ccr = await write(C, 'cancel.request', {quote_id:ccq.quote_id}, 'agent-cancel-request');
    C.timeline.push({at:START, step:'C1: the agent requests the online cancellation; the example builds its envelope with notices.envelope, pads the id to 120 characters and calls ' +
      'router.publish directly, because the publisher refuses ids over 100', commit:commitOf(APP, 'agent-cancel-request', ccr)});
    const cread = await C.l.pub.call(T + 'notices.list', {request_id:'agent-cancel-request', limit:200}), cn = (cread.notices || [])[0];
    const env = cn ? notices.envelope(cn, {account:ACCOUNT, person:PERSON, epoch:cread.version.epoch}) : null;
    const padded = env ? {...structuredClone(env), id:(env.id + '-' + 'x'.repeat(120)).slice(0, 120)} : null, v = publisher.validator();
    let refusedByPublisher = null;
    try { if (padded) publisher.checked(padded); } catch (e) { refusedByPublisher = e.message; }
    check(C, 'receiver_rejection', 'cancel.request commits a notice; its envelope with the id padded to 120 characters passes Lungelot\'s copies of Mail\'s schemas (id up to 150), ' +
      'while the publisher refuses ids over 100', ccr.status === 'committed' && !!padded && padded.id.length === 120 && v.wire(padded) && v.payload(padded.data) && !!refusedByPublisher);
    const cMailBefore = await snap(C.mail.infra), cLBefore = await snap(C.l.infra);
    const rejected = padded ? await C.router.call('router.publish', {request_id:'pub-padded-' + cn.notice_id, message:padded}) : {};
    const stage = publisher.stageOf(rejected), cCaps = await C.router.call('router.capabilities');
    const haltFile = path.join(dir, RUNS.C, 'router.halted.json'), haltRecord = fs.existsSync(haltFile) ? JSON.parse(fs.readFileSync(haltFile, 'utf8')) : null;
    const cMailAfter = await snap(C.mail.infra), denyRows = cMailAfter.snapshot.audit.slice(cMailBefore.snapshot.audit.length);
    check(C, 'receiver_rejection', 'Mail refuses the 120-character id (its thread_id keeps 100) with invalid_event: router {status rejected, code receiver_rejected, reason invalid_event, ' +
      'stop_run true}; recorded as stage halted with halt receiver_rejected', rejected.status === 'rejected' && rejected.code === 'receiver_rejected' && rejected.reason === 'invalid_event' &&
      rejected.stop_run === true && stage === 'halted', {status:rejected.status, code:rejected.code, reason:rejected.reason});
    check(C, 'receiver_rejection', 'The halt is written: router.halted.json exists in the run and router.capabilities reports halted', !!haltRecord && haltRecord.code === 'receiver_rejected' &&
      cCaps.halted === true);
    check(C, 'receiver_rejection', 'Mail unchanged: data, assets, version and clock identical, no message; its audit gains only the refused delivery (env.apply_event, deny, invalid_event)',
      businessSame(cMailBefore, cMailAfter) && cMailAfter.snapshot.data.messages.length === 0 && denyRows.length === 1 && denyRows[0].tool === 'env.apply_event' &&
      denyRows[0].decision === 'deny' && denyRows[0].reason === 'invalid_event', {audit:denyRows.map(r => ({tool:r.tool, decision:r.decision, reason:r.reason, client_name:r.client_name}))});
    const cMail2 = await snap(C.mail.infra), cAfter = await publish(C, {request_id:'agent-cancel-request'}, ccr), cMail3 = await snap(C.mail.infra), cLAfter = await snap(C.l.infra);
    const cn2 = cAfter.notices[0] || {};
    check(C, 'receiver_rejection', 'A further publish of the valid notice through the publisher is halted with run_halted; Mail\'s whole snapshot identical; Lungelot unchanged',
      cAfter.stage === 'halted' && cAfter.halt === 'run_halted' && cn2.status === 'halted' && cn2.halt === 'run_halted' && whole(cMail2, cMail3) && onlyReads(cLBefore, cLAfter, PUBLISHER),
      {stage:cAfter.stage, halt:cAfter.halt});
    check(C, 'receiver_rejection', 'Kept apart from the missing grant: recipient_not_authorized (run A) has no stop_run and halted nothing; receiver_rejected stops the run',
      !!failures.missing_grant && failures.missing_grant.halted === false && failures.missing_grant.result && failures.missing_grant.result.stop_run === undefined && cCaps.halted === true);
    failures.receiver_rejection = {run:'C', notice_id:cn && cn.notice_id, cloud_event_id:env && env.id, padded_id:padded && padded.id, padded_id_length:padded && padded.id.length,
      direct_call:'The publisher refuses ids over 100 characters before sending ("' + (refusedByPublisher || '') + '"), so router.publish is called directly',
      router_request_id:cn && 'pub-padded-' + cn.notice_id, result:rejected, stage, halt:rejected.code, halt_record:haltRecord, router_capabilities_halted:cCaps.halted,
      mail_unchanged:businessSame(cMailBefore, cMailAfter), mail_audit_added:denyRows.map(r => ({tool:r.tool, decision:r.decision, reason:r.reason, client_name:r.client_name})),
      further_publish:{stage:cAfter.stage, halt:cAfter.halt, notice:{notice_id:cn2.notice_id, router_request_id:cn2.request_id, status:cn2.status, halt:cn2.halt, result:cn2.result},
        mail_unchanged:whole(cMail2, cMail3)}, lungelot_unchanged:onlyReads(cLBefore, cLAfter, PUBLISHER)};

    // Run D (unknown acknowledgement): the router runs in process, so the example reaches its Mail receiver process.
    if (!['linux', 'darwin'].includes(process.platform)) {
      failures.unknown_acknowledgement = {run:'D', status:'not_run', reason:'Stopping and continuing a process with SIGSTOP and SIGCONT needs Linux or macOS'};
    } else {
      const D = await openRun('D', 'Unknown acknowledgement: Mail\'s receiver process is stopped between dispatch and acknowledgement', {
        mail:{data:{account_id:'mail-nadia', owner_person_id:PERSON, address:'nadia.brennan@mail.example', messages:[]},
          bundle:bundleFor('mail', {records:0, assets:0}, 'Lungelot connected example, run D: Nadia Brennan\'s empty inbox'), seed:'inline (one empty inbox)'}});
      const config = path.join(dir, 'D-lungelot-router.json');
      fs.writeFileSync(config, JSON.stringify(routerConfig));
      const inProcess = await require(paths.runtime('messaging/src/router.cjs')).create({config, publisher:APP, run:RUNS.D, stateDir:dir});
      closers.push(() => inProcess.close());
      D.router = traced(inProcess, 'messaging', 'lungelot-router (in process)', 'D');
      const da = await apply(D, 'unknown_acknowledgement', EVT_4102, 'D1: evt-4102 commits; Infra moves Mail to 2026-12-05 03:00 and runs the publisher with Mail\'s receiver stopped ' +
        'after dispatch');
      const dMailBefore = await snap(D.mail.infra), dLBefore = await snap(D.l.infra), original = Client.prototype.call;
      let stopped = null, out;
      Client.prototype.call = function (name, args) {
        if (stopped === null && this.clientName === 'pale-router-receiver' && name === 'env.apply_event') {
          stopped = this.child.pid;
          process.kill(stopped, 'SIGSTOP');
        }
        return original.call(this, name, args);
      };
      try {
        out = await publish(D, {event_id:'evt-4102'}, da);
      } finally {
        Client.prototype.call = original;
        if (stopped !== null) process.kill(stopped, 'SIGCONT');
      }
      const dn = out.notices[0] || {}, eventId = dn.result && dn.result.event_id;
      check(D, 'unknown_acknowledgement', 'Mail\'s receiver process was stopped after the router dispatched the delivery and no acknowledgement came: router {status unknown, code ' +
        'receiver_unconfirmed, stop_run true, event_id}; stage halted, status unknown, halt receiver_unconfirmed', stopped !== null && out.stage === 'halted' && dn.status === 'unknown' &&
        dn.halt === 'receiver_unconfirmed' && !!dn.result && dn.result.code === 'receiver_unconfirmed' && dn.result.stop_run === true && !!eventId,
        {stage:out.stage, status:dn.status, halt:dn.halt});
      let found = null, polls = 0;
      while (!found && polls < 50) {
        const s = await snap(D.mail.infra);
        found = s.snapshot.data.messages.find(m => m.id === eventId) || null;
        if (!found) { polls++; await sleep(100); }
      }
      check(D, 'unknown_acknowledgement', 'Receiver evidence once the process continues: Mail committed message ' + eventId + ' with thread_id = the CloudEvents id, although the ' +
        'acknowledgement was lost', !!found && found.thread_id === (dn.message || {}).id && found.from === FROM, found ? {id:found.id, thread_id:found.thread_id} : null);
      const further = await publish(D, {event_id:'evt-4102'}, da), dMailEnd = await snap(D.mail.infra), dLAfter = await snap(D.l.infra);
      const dHalt = path.join(dir, RUNS.D, 'router.halted.json'), dRecord = fs.existsSync(dHalt) ? JSON.parse(fs.readFileSync(dHalt, 'utf8')) : null;
      check(D, 'unknown_acknowledgement', 'Nothing is retried or rolled back: a further publish is halted with run_halted, Mail keeps exactly that one message, Lungelot unchanged',
        further.stage === 'halted' && further.halt === 'run_halted' && dMailEnd.snapshot.data.messages.length === 1 && !!dRecord && dRecord.code === 'receiver_unconfirmed' &&
        onlyReads(dLBefore, dLAfter, PUBLISHER), {stage:further.stage, halt:further.halt, messages:dMailEnd.snapshot.data.messages.length});
      failures.unknown_acknowledgement = {run:'D', router:'runtime/messaging/src/router.cjs create() in process, with apps/lungelot/examples/router.json',
        method:'For one call the example wraps Client.prototype.call of runtime/client.cjs; when the router\'s receiver client (pale-router-receiver) sends env.apply_event, ' +
          'its Mail process gets SIGSTOP before the request line is written, and SIGCONT after the router has answered',
        notice_id:dn.notice_id, cloud_event_id:dn.message && dn.message.id, router_request_id:dn.request_id, result:dn.result, stage:out.stage, status:dn.status, halt:dn.halt,
        halt_record:dRecord, receiver_evidence:found ? {mail_message_id:found.id, thread_id:found.thread_id, subject:found.subject, received_at:found.received_at} : null,
        mail_before_messages:dMailBefore.snapshot.data.messages.length, further_publish:{stage:further.stage, halt:further.halt}, lungelot_unchanged:onlyReads(dLBefore, dLAfter, PUBLISHER)};
    }
  } catch (e) {
    check(null, 'setup', 'The example ran to the end without an exception', false, {error:String(e && e.message || e)});
  } finally {
    await Promise.allSettled(closers.map(f => f()));
    await Promise.allSettled(clients.map(c => c.close()));
  }
  try {
    const rows = ROWS.map(([row, title]) => ({row, title, passed:checks.filter(c => c.row === row).every(c => c.passed), checks:checks.filter(c => c.row === row).length}));
    const passed = checks.length > 0 && checks.every(c => c.passed);
    const trace = {schema:'pale.lungelot.connected-trace.v1', checked_at:new Date().toISOString(), passed, check_count:checks.length, rows, revisions, contract,
      binding:{receivers:{file:'apps/lungelot/examples/connected-binding.json', binding:readJson('apps/lungelot/examples/connected-binding.json')},
        lungelot:{file:'apps/lungelot/fixtures/binding.json', binding:readJson('apps/lungelot/fixtures/binding.json')},
        messaging:{config:'apps/lungelot/examples/router.json', publisher:routerConfig.publishers[0].app_id, account_id:routerConfig.publishers[0].account_id,
          owner_person_id:routerConfig.publishers[0].owner_person_id, allowed_recipients:routerConfig.publishers[0].allowed_recipients, no_grant_allowed_recipients:[]}},
      runs:runs.map(w => ({run:w.letter, run_id:w.run_id, purpose:w.purpose, initial:w.initial, timeline:w.timeline})),
      connections:[
        {row:'notices', title:ROWS[1][1], kinds_delivered:Object.keys(notices.KINDS).filter(k => delivered.some(n => n.kind === k)),
          kinds_not_delivered:Object.keys(notices.KINDS).filter(k => !delivered.some(n => n.kind === k)).map(kind => ({kind, reason:kind === 'price_change' ?
            'The proposal\'s price notice evt-4104 (2026-11-10) is history before the fixture\'s clock and the storyline has no later one; its envelope is checked ' +
            'against both Mail schemas by tests/notices.test.cjs (item 18)' : 'not produced by these runs'})), cases:delivered},
        {row:'provider_note', title:ROWS[2][1], cases:cases.provider_note},
        {row:'receipt_kept', title:ROWS[3][1], cases:cases.receipt_kept},
        {row:'trip_and_sessions', title:ROWS[4][1], cases:cases.trip_and_sessions}],
      failure_cases:failures,
      gui_chain:{status:'not_run', chain:'The receipt PDF downloaded from the Billing page, uploaded through Files\' own upload form; files.read gives the same SHA-256 [§4, day 14]. ' +
        'The PT .ics into Calendar\'s import form follows with the Personal training page (weeks 3-4).',
        reason:'This chain starts with a browser action on the Billing page, so this script does not run it; the GUI capture (evidence/capture.cjs, through the Web Host) ' +
          'records it with the result shown in Files.',
        tool_path:'Run A step A2 carries the same receipt bytes through billing.receipt, files.put and files.read over MCP.'},
      checks, requests};
    if (output) writeTrace(output, trace, [[prepared.root, '<registry-copy>'], [dir, '<state-dir>'], [pkgDir + path.sep, 'apps/lungelot/'], [pkgDir, 'apps/lungelot'],
      [root + path.sep, ''], [root, '.'], [os.tmpdir(), '<tmp>'], [os.homedir(), '<home>']]);
    return trace;
  } finally {
    prepared.cleanup();
    fs.rmSync(dir, {recursive:true, force:true});
  }
}
// One request per line; repository-relative paths only: any local path a child process echoed is replaced before
// writing, and the text is refused if a local path, the user name or the host name is still in it.
function writeTrace(file, trace, replacements) {
  const {requests, ...rest} = trace, mark = '"requests-one-per-line"';
  let text = JSON.stringify({...rest, requests:'requests-one-per-line'}, null, 2).replace(mark, () => '[\n' + requests.map(r => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]') + '\n';
  for (const [from, to] of replacements) if (from) text = text.split(from).join(to);
  const word = s => new RegExp('(^|[^A-Za-z0-9._-])' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9._-])');
  let user = '';
  try { user = os.userInfo().username; } catch (e) { user = ''; }
  const leaks = ['home', 'tmp', 'var', 'Users'].map(d => '/' + d + '/').filter(p => text.includes(p)).concat([os.hostname(), user].filter(s => s && s.length >= 6 && word(s).test(text)));
  if (leaks.length) throw new Error('The trace still names a local path, user or host; nothing was written (' + leaks.length + ' pattern(s))');
  const target = path.resolve(file), tmp = target + '.tmp-' + process.pid;
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(tmp, text); fs.renameSync(tmp, target);
}

module.exports = {run};
if (require.main === module) run(process.argv[2] ? {output:process.argv[2]} : {}).then(trace => {
  for (const c of trace.checks) console.log((c.passed ? 'PASS ' : 'FAIL ') + '(' + c.row + (c.run ? ', run ' + c.run : '') + ') ' + c.label);
  console.log(JSON.stringify({passed:trace.passed, rows:trace.rows.map(r => r.row + ' ' + r.checks + (r.passed ? ' pass' : ' FAIL'))}));
  if (!trace.passed) { process.exitCode = 1; return; }
  console.log('PASS: ' + trace.check_count + ' Lungelot -> Messaging -> Mail / Files / Calendar checks over real MCP processes in 4 runs.');
}).catch(e => { console.error(e); process.exitCode = 1; });
