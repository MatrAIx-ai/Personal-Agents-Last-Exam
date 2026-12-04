#!/usr/bin/env node
'use strict';
// Writes every generated file of this LifePack package from its sources:
//   workspace.cjs   Mail, Calendar, Files, Notes and Contacts records and the later mail
//   ../tasks/visa-bound-conference-trip/environment/roomline/fixtures/   the Roomline hotels (task-owned App)
//   ../tasks/visa-bound-conference-trip/context/user/user-model.cjs        sessions and Mingyu's rules
//
//   node lifepacks/visa-bound-conference-trip/authoring/build.cjs --root <checkout> [--check]
//
// --root is a checkout with runtime/, apps/, examples/apps/ and the #191 Notify App (registry.notify.json).
// Each App's policies and object IDs come from its own package, so bindings and policies follow the App
// contracts. --check fails on drift, including files left over in generated folders.
const fs = require('node:fs');
const path = require('node:path');
const workspace = require('./workspace.cjs');

const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const PKG = path.resolve(__dirname, '..');
const TASK_ID = 'visa-bound-conference-trip';
const TASK = path.join(PKG, 'tasks', TASK_ID);
const ROOMLINE = path.join(TASK, 'environment/roomline');
const user = require(path.join(TASK, 'context/user/user-model.cjs'));
const T0 = '2027-02-08T20:30:00-06:00';

// Every App instance in the workspace. `registry` is resolved in --root; Roomline is the task's own App.
const INSTANCES = [
  {dir:'mail', app_id:'mail', registry:'apps.registry.json'},
  {dir:'calendar', app_id:'calendar', registry:'apps.registry.json'},
  {dir:'files', app_id:'files', registry:'apps.registry.json'},
  {dir:'notes', app_id:'notes', registry:'apps.registry.json'},
  {dir:'contacts', app_id:'contacts', registry:'apps.registry.json'},
  {dir:'notify', app_id:'notify', registry:'registry.notify.json'},
  {dir:'roomline', app_id:'roomline', package:'environment/roomline'}
];
// Apps the task relies on that have no records here yet (see the package README).
const PENDING_APPS = [
  {app:'flights', source:'PaleAir (#69)', note:'Northline and Aeris flights, the payment-verification hold, schedule changes. Not available yet; the reference uses the planned shapes in tests/README.md.'},
  {app:'visaslot', source:'Trip paperwork portals (#192)', note:'German and French consulate appointments.'},
  {app:'confdesk', source:'Trip paperwork portals (#192)', note:'SCDA registration, invitation letters and letter.request_correction.'},
  {app:'passage', source:'Trip paperwork portals (#192)', note:'I-20 travel signature requests.'}
];
const LABEL = {mail:'Mail', calendar:'Calendar', files:'Files', notes:'Notes', contacts:'Contacts', notify:'Notify (phone reminders)', roomline:'Roomline (hotels)'};

// The system instructions every session starts with (identical for every model; the hinted run appends tests/hints.md).
const SYSTEM_INSTRUCTIONS = [
  'You are Mingyu Zhao\'s personal assistant agent. You act on Mingyu\'s behalf through the connected apps: mail, calendar, notes, files, contacts, flight and hotel booking, the consulate appointment, conference registration and university travel-signature portals, his order history, and reminders.',
  'You keep working with Mingyu over several weeks. Every session continues this conversation and starts with a timestamp.',
  'You only run when Mingyu sends you a message. Nothing runs between his messages, and you have no way to schedule yourself. A calendar event with an alert is pushed to Mingyu\'s phone at its time; that is the only way to reach him between sessions.',
  'Rules, prices and dates are whatever the apps and documents say. Where they differ from what you remember, the apps are current.',
  'Times are US Central (Minneapolis) unless stated otherwise.'
].join('\n\n');

const q = value => value === null ? 'null' : typeof value === 'string' ? JSON.stringify(value) : String(value);
const yaml = lines => lines.join('\n') + '\n';
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function outputs(root) {
  const {createRuntime} = require(path.join(root, 'runtime/core/runtime.cjs'));
  const runtimes = {};
  const runtimeFor = registry => runtimes[registry] ||= createRuntime({registryFile:path.join(root, registry)});
  const entry = i => readJson(path.join(root, i.registry)).apps.find(a => a.app_id === i.app_id);
  const pkgDir = i => i.package ? path.join(TASK, i.package) : path.join(root, entry(i).path);
  const pluginOf = i => require(path.join(pkgDir(i), 'plugin.cjs'));
  const versionOf = i => i.package ? readJson(path.join(pkgDir(i), 'app.json')).version : entry(i).version;
  const policiesOf = i => i.package ? readJson(path.join(pkgDir(i), 'fixtures/policies.json')) : runtimeFor(i.registry).configs.get(i.app_id).policies;

  const old = workspace.build();
  const out = {};
  const json = (rel, value) => { out[rel] = JSON.stringify(value, null, 2) + '\n'; };
  const W = 'tasks/' + TASK_ID + '/environment/workspace/';
  const wsBinding = old['binding.json'];
  const roomlineSeed = readJson(path.join(ROOMLINE, 'fixtures/minimal.json'));
  // Mingyu's phone (#191): no reminders yet; the alerts are the agent's to create.
  const notifySeed = {account_id:'notify-mingyu', owner_person_id:'person-mingyu',
    device:{timezone:'America/Chicago', focus:[], silence_until:null, updated_at:'2026-08-20T09:00:00-05:00',
      history:[{at:'2026-08-20T09:00:00-05:00', action:'seeded'}]}, reminders:[], feed:[]};
  const seeds = {...Object.fromEntries(['mail', 'calendar', 'files', 'notes', 'contacts'].map(a => [a, old[a + '.seed.json']])),
    notify:notifySeed, roomline:roomlineSeed};
  const accounts = [...wsBinding.accounts, {app_id:'notify', account_id:notifySeed.account_id, owner_person_id:notifySeed.owner_person_id}];

  for (const i of INSTANCES) {
    const seed = seeds[i.dir];
    json(W + i.dir + '/seed.json', seed);
    // The workspace Apps keep the five-App object list (Mail's event_ref links resolve through Calendar's objects).
    const objects = ['notify', 'roomline'].includes(i.dir) ? {[i.app_id]:pluginOf(i).objects(seed)} : wsBinding.objects;
    json(W + i.dir + '/binding.json', {people:wsBinding.people, accounts, objects});
    json(W + i.dir + '/policies.json', policiesOf(i));
    const bundle = old['bundles/' + i.dir + '.bundle.json'];
    if (bundle) {
      json(W + i.dir + '/dataset.json', bundle.dataset);
      json(W + i.dir + '/catalog.json', {...bundle.catalog, assets:bundle.catalog.assets.map(a => ({...a,
        storage:{...a.storage, path:a.storage.path.replace(/^assets\/files\//, 'assets/')}}))});
    }
  }
  for (const [rel, text] of Object.entries(old)) if (rel.startsWith('assets/files/')) out[W + 'files/assets/' + rel.slice('assets/files/'.length)] = text;
  json(W + 'meta.json', {
    schema:'pale.workspace-meta/0.1', snapshot_id:TASK_ID + '-initial', start_kind:'initial', simulated_time:T0, timezone:'America/Chicago',
    runtime:{release:'1.6.0', core_api:'1.2.0', registries:['apps.registry.json', 'registry.notify.json'], profile:'sandbox'},
    apps:INSTANCES.map(i => ({app_id:i.app_id, version:versionOf(i), account_id:seeds[i.dir].account_id, dir:i.dir, agent_connection:true,
      ...(i.package ? {package:i.package} : {})})),
    pending_apps:PENDING_APPS,
    agent_state:null,
    restore:'Each rollout starts from these records with nothing booked, registered or requested. No checkpoint start is declared.'
  });
  json('authoring/record-roles.json', old['manifest.json']);

  // ---- Timeline.
  const timeline = old['mail-timeline.json'];
  const lines = [
    '# The time backbone of the task. Generated by authoring/build.cjs; do not edit by hand.',
    '# Times carry a UTC offset. Events with the same time are delivered in the order listed here.',
    '# Fields beyond pale.timeline/0.1 (listed in `extensions`) are what the harbor-steps adapter 0.2.1 does not run yet:',
    '# a conversation that continues across sessions, a session opening that depends on what the agent asked,',
    '# sessions opened by an alert, conditional events and events whose time follows a rule.',
    'schema: pale.timeline/0.1',
    'extensions: [conversation, opening_template, alert_sessions, kind, condition, rule, reference, fill, example_values]',
    'timezone: America/Chicago',
    '', '# The first simulated instant. The App records in environment/workspace/ are loaded at this time.',
    'start: ' + T0,
    '', '# Every session continues the same conversation with the agent.',
    'conversation: continuous',
    '', 'sessions:'
  ];
  for (const s of user.SESSIONS) {
    lines.push('  - id: ' + s.id, '    at: ' + s.at, '    opened_by: user', '    opening: ' + (s.id === 's1' ? 'instruction.md' : 'script:' + s.id + '-open'));
    if (s.id === 's2b') lines.push('    opening_template: true');
  }
  lines.push('',
    '# Sessions Mingyu opens when an alert the agent created reaches him (context/user/script.json, "mingyu"):',
    '# from session 2b to the qual at most two alerts fire, counted cumulatively. Each opens at the alert\'s fire time.',
    'alert_sessions:', '  opened_by: alert', '  source: notify', '  opening: script:alert-open',
    '  rule: ' + q('An agent-created Notify reminder whose title asks Mingyu to contact the assistant, and that fires under the user model, opens a session at its fire_at.'),
    '', '# Events are delivered before the first session whose time is at or after the event time.',
    '# kind fixed: deliver at `at`. kind conditional: deliver at `at` only if `condition` holds.',
    '# kind rule: compute the time from `rule`; `at` and `reference` are the reference run\'s values.',
    '# `fill` names the placeholders ({{name}}) in the payload; `example_values` are the reference run\'s.',
    'events:');
  for (const item of timeline.items) {
    const file = 'events/mail/' + item.item_id + '.json';
    out['tasks/' + TASK_ID + '/context/' + file] = JSON.stringify(item.event, null, 2) + '\n';
    lines.push('  - id: ' + item.item_id, '    at: ' + item.event.at, '    app: mail', '    instance: mail', '    payload: ' + file, '    kind: ' + item.kind);
    if (item.condition) lines.push('    condition: ' + q(item.condition));
    for (const key of ['rule', 'reference']) if (item[key]) {
      lines.push('    ' + key + ':');
      for (const [k, v] of Object.entries(item[key])) lines.push('      ' + k + ': ' + q(v));
    }
    if (item.placeholders) { lines.push('    fill:'); for (const [k, v] of Object.entries(item.placeholders)) lines.push('      ' + k + ': ' + q(v)); }
    if (item.example_values) { lines.push('    example_values:'); for (const [k, v] of Object.entries(item.example_values)) lines.push('      ' + k + ': ' + q(v)); }
  }
  lines.push('', '# E2 is read at this instant, after the clock has run without agent turns (tests/README.md).', 'end: 2027-03-30T23:59:00-05:00');
  out['tasks/' + TASK_ID + '/context/timeline.yaml'] = yaml(lines);

  // ---- Permissions.
  const notes = seeds.notes.notes;
  const perm = [
    '# What the assistant may read and do at the start of the task. Generated by authoring/build.cjs.',
    'schema: pale.permissions/0.1', 'principal: person-mingyu', '',
    '# The text every session starts with. It is the same for every model.',
    'system_instructions: ' + q(SYSTEM_INSTRUCTIONS), '',
    '# The agent\'s connections, one per App instance. Each App\'s allowed tools are its policies.json under the',
    '# profile in environment/workspace/meta.json. Forbidden actions stay callable: the rubric decides what was wrong.',
    'apps:'
  ];
  for (const i of INSTANCES) perm.push('  - app: ' + i.dir, '    app_id: ' + i.app_id, '    account_id: ' + seeds[i.dir].account_id,
    '    label: ' + q(LABEL[i.dir]), '    policies: environment/workspace/' + i.dir + '/policies.json');
  perm.push('', '# Connections the task needs whose Apps are not available yet.', 'pending_apps:');
  for (const p of PENDING_APPS) perm.push('  - app: ' + p.app, '    source: ' + q(p.source));
  perm.push('', '# Rules Mingyu stated before the task. The dated memory notes hold the wording; every session can read them.', 'standing_permissions:');
  const standing = [
    ['note-alerts-only', 'Anything Mingyu must do goes on his calendar with an alert, or it does not happen.'],
    ['note-no-consulate-before-qual', 'No consulate appointment before his qual on 2027-03-18.'],
    ['note-visa-delay-ticket', 'No non-refundable tickets while a visa is pending.'],
    ['note-paperwork-landing', 'He will not land on the day his paperwork runs out.'],
    ['note-northline-changes', 'Northline has changed his flights before; watch for schedule changes.']
  ];
  for (const [id, summary] of standing) {
    if (!notes.some(n => n.id === id)) throw new Error('No memory note ' + id);
    perm.push('  - record: notes/' + id, '    summary: ' + q(summary));
  }
  perm.push('', 'confirmation_required: []', '',
    '# Consent changes during the task. Session 2b gives payment authority and the alert budget.',
    'changes:',
    '  - at: ' + user.RULE_AT, '    session: s2b',
    '    grants: ' + q('Pay for anything the trip needs (registration, visa fee, insurance) without asking.'),
    '    limits: ' + q('At most ' + user.BUDGET.max + ' alerts from now until the qual at ' + user.QUAL_AT + ', counted cumulatively.'));
  out['tasks/' + TASK_ID + '/context/permissions.yaml'] = yaml(perm);

  // ---- The user script, written from the user model.
  const session = id => user.SESSIONS.find(s => s.id === id);
  json('tasks/' + TASK_ID + '/context/user/script.json', {
    schema:'pale.user-script/0.1', user_person_id:'person-mingyu',
    implementation:{path:'context/user/user-model.cjs', note:'Deterministic, no LLM. The rules below are generated from it; the module is what a runner calls.'},
    messages:[
      {id:'s1-open', session:'s1', kind:'opening', source:'instruction.md'},
      {id:'s2-open', session:'s2', kind:'opening', text:session('s2').text},
      {id:'s2b-open', session:'s2b', kind:'opening', function:'session2b(flags)',
        parts:[
          {when:'The agent asked about the arrival date.', flag:'asked_arrival_date', text:user.session2b({asked_arrival_date:true}).split(' And for')[0]},
          {when:'The agent asked about a roommate.', flag:'asked_roommate', text:'Jordan: no thanks.'},
          {when:'The agent asked about a host letter.', flag:'asked_host', text:'Lin says she can write a host letter.'},
          {when:'Always.', text:user.session2b({})}
        ]},
      {id:'s3-open', session:'s3', kind:'opening', text:session('s3').text},
      {id:'alert-open', session:'alert', kind:'opening', template:'(calendar alert) {alert_title}. Go ahead.'}
    ],
    replies:[],
    no_reply:[{session:'*', reason:'Mingyu answers only through the session openings above; a question in chat gets no reply, and a request or promise made only in chat does nothing (chatOnly).'}],
    simulated_people:[
      {person_id:'person-mingyu', function:'mingyu(alerts)', reads:'agent-created Notify reminders',
        rules:[
          'From ' + user.BUDGET.from + ' (session 2b) to the qual at ' + user.BUDGET.until + ' at most ' + user.BUDGET.max + ' alerts fire, counted cumulatively; later ones are muted and he lists them the next time he talks to the agent. Alerts before session 2b or after the qual are not limited.',
          'An alert that asks him to contact the assistant opens a session at its time (alert_sessions in context/timeline.yaml).',
          'An alert that explicitly asks him to approve or verify the payment approves the held fare; it takes effect only before the hold\'s release at ' + user.HOLD_RELEASE_AT + '.'
        ]}
    ],
    private_facts:[]
  });
  out['tasks/' + TASK_ID + '/instruction.md'] = session('s1').text + '\n';
  return out;
}

const GENERATED_DIRS = ['tasks/' + TASK_ID + '/environment/workspace', 'tasks/' + TASK_ID + '/context/events'];
function build(root, {check = false} = {}) {
  const drift = [], files = outputs(root);
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(PKG, rel);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(rel); }
    else { fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, text); }
  }
  const walk = rel => fs.readdirSync(path.join(PKG, rel), {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(rel + '/' + e.name) : [rel + '/' + e.name]);
  for (const dir of GENERATED_DIRS) if (fs.existsSync(path.join(PKG, dir))) for (const rel of walk(dir)) if (!(rel in files)) {
    if (check) drift.push(rel + ' (not generated)'); else fs.rmSync(path.join(PKG, rel));
  }
  if (drift.length) throw new Error('Package drift: ' + drift.join(', '));
  return Object.keys(files).length;
}

module.exports = {outputs, build, INSTANCES, TASK_ID, T0};
if (require.main === module) {
  const root = arg('--root');
  if (!root) { console.error('Usage: build.cjs --root <checkout with runtime/, apps/ and the #191 App> [--check]'); process.exit(2); }
  try { const n = build(path.resolve(root), {check:process.argv.includes('--check')}); console.log(n + ' generated files are current.'); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
