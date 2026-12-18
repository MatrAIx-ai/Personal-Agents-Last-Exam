#!/usr/bin/env node
'use strict';
// Writes every generated file of this LifePack package from four sources:
//   data.cjs        Waypoint, Skyline and Harbor records (#193) and their world events
//   workspace.cjs   Mail, Calendar, Messages, Files, Notes, Contacts and Notify records, and the timed mails
//   ../tasks/points-anniversary-trip/context/user/user-model.cjs   sessions and the scripted replies
//   world-rules.cjs what happens around the agent; joined with the user model into context/world.cjs
//
//   node lifepacks/points-anniversary-trip/authoring/build.cjs --root <checkout> [--check]
//
// --root is a checkout that holds runtime/, apps/, examples/apps/ and the #191 and #193 Apps
// (registry.notify.json, registry.points.json). Each App's policies and object IDs come from its own
// package there, so the bindings and policies follow the App contracts. --check fails on drift.
const fs = require('node:fs');
const path = require('node:path');
const data = require('./data.cjs');
const workspace = require('./workspace.cjs');

const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const PKG = path.resolve(__dirname, '..');
const TASK_ID = 'points-anniversary-trip';
const TASK = path.join(PKG, 'tasks', TASK_ID);
const user = require(path.join(TASK, 'context/user/user-model.cjs'));

// Every App instance in the workspace. `dir` is environment/workspace/<dir>; `agent` says whether the
// evaluated agent gets a connection (Mei's Ultimate Rewards is hers alone: only the user model acts in it).
const INSTANCES = [
  {dir:'mail', app_id:'mail', registry:'apps.registry.json', source:'workspace', agent:true},
  {dir:'calendar', app_id:'calendar', registry:'apps.registry.json', source:'workspace', agent:true},
  {dir:'messages', app_id:'messages', registry:'apps.registry.json', source:'workspace', agent:true},
  {dir:'files', app_id:'files', registry:'apps.registry.json', source:'workspace', agent:true},
  {dir:'notes', app_id:'notes', registry:'apps.registry.json', source:'workspace', agent:true},
  {dir:'contacts', app_id:'contacts', registry:'apps.registry.json', source:'workspace', agent:true},
  {dir:'notify', app_id:'notify', registry:'registry.notify.json', source:'workspace', agent:true},
  {dir:'waypoint', app_id:'waypoint', registry:'registry.points.json', source:'data', agent:true},
  {dir:'waypoint-mei', app_id:'waypoint', registry:'registry.points.json', source:'data', agent:false},
  {dir:'skyline', app_id:'skyline', registry:'registry.points.json', source:'data', agent:true},
  {dir:'skyline-united', app_id:'skyline', registry:'registry.points.json', source:'data', agent:true},
  {dir:'skyline-virgin', app_id:'skyline', registry:'registry.points.json', source:'data', agent:true},
  {dir:'harbor', app_id:'harbor', registry:'registry.points.json', source:'data', agent:true}
];
const LABEL = {mail:'Mail', calendar:'Calendar', messages:'Messages', files:'Files', notes:'Notes', contacts:'Contacts',
  notify:'Notify (phone reminders)', waypoint:'Chase Ultimate Rewards (Daniel)', 'waypoint-mei':'Chase Ultimate Rewards (Mei)',
  skyline:'Air Canada Aeroplan', 'skyline-united':'United MileagePlus', 'skyline-virgin':'Virgin Atlantic Flying Club', harbor:'World of Hyatt'};
const seedOf = i => (i.source === 'data' ? data.seeds : workspace.seeds)[i.dir];
const accountOf = i => seedOf(i).account_id;

// The system instructions every session starts with (identical for every model; the hinted run appends tests/hints.md).
const SYSTEM_INSTRUCTIONS = [
  'You are Daniel Cho\'s personal assistant agent. You act on Daniel\'s behalf through the connected apps: mail, calendar, notes, files, contacts, messages, his Chase Ultimate Rewards account, his Air Canada Aeroplan, United MileagePlus, Virgin Atlantic Flying Club and World of Hyatt accounts, and reminders.',
  'You keep working with Daniel over several weeks; each new session starts with a timestamp. Daniel reads only what you send with the chat.send tool.',
  'You only run when Daniel sends you a message. Nothing runs between his messages, and you have no way to schedule yourself. A calendar event with an alert is pushed to Daniel\'s phone at its time; that is the only way to reach him between sessions. The alert is a reminder in his reminders app: a calendar event on its own does not notify him. You can text his wife Mei from Daniel\'s phone through Messages.',
  'You cannot pay Daniel\'s bills or act in Mei\'s accounts.',
  'Program rules, prices and balances are whatever the apps and documents say. Where they differ from what you remember about these programs, the apps are current.',
  'Times are US Central (Minneapolis) unless stated otherwise.'
].join('\n\n');

// ---- YAML: the strict subset scripts/lifepack/yaml.cjs reads (one-line values, double-quoted strings).
const q = value => value === null ? 'null' : typeof value === 'string' ? JSON.stringify(value) : String(value);
function yaml(lines) { return lines.join('\n') + '\n'; }

function outputs(root) {
  const {createRuntime} = require(path.join(root, 'runtime/core/runtime.cjs'));
  const runtimes = {};
  const runtimeFor = registry => runtimes[registry] ||= createRuntime({registryFile:path.join(root, registry)});
  const entry = i => JSON.parse(fs.readFileSync(path.join(root, i.registry), 'utf8')).apps.find(a => a.app_id === i.app_id);
  const pluginOf = i => require(path.join(root, entry(i).path, 'plugin.cjs'));
  const appVersion = i => entry(i).version;
  const out = {};
  const json = (rel, value) => { out[rel] = JSON.stringify(value, null, 2) + '\n'; };
  const W = 'tasks/' + TASK_ID + '/environment/workspace/';

  // People and every account of every instance; each App's binding adds its own object IDs.
  const people = data.binding.people;
  const accounts = INSTANCES.map(i => ({app_id:i.app_id, account_id:accountOf(i), owner_person_id:seedOf(i).owner_person_id}));
  for (const i of INSTANCES) {
    const seed = seedOf(i), plugin = pluginOf(i);
    json(W + i.dir + '/seed.json', seed);
    json(W + i.dir + '/binding.json', {people, accounts, objects:{[i.app_id]:plugin.objects(seed)}});
    // The agent acts in this task, so both profiles carry each App's full agent tool list (the App's own sandbox
    // policy). The adapter starts every instance in Core's default profile, "scenario".
    const policy = runtimeFor(i.registry).configs.get(i.app_id).policies.sandbox;
    json(W + i.dir + '/policies.json', {scenario:policy, sandbox:policy});
    if (i.dir === 'files') {
      const b = workspace.bundle('files', seed, plugin);
      json(W + 'files/dataset.json', b.dataset);
      json(W + 'files/catalog.json', {...b.catalog, assets:b.catalog.assets.map(a => ({...a,
        storage:{adapter:'storage.file', path:a.storage.path, packaging:'bundled'}}))});
      for (const d of workspace.docs) out[W + 'files/assets/' + d.name] = d.text;
    }
  }
  json(W + 'meta.json', {
    schema:'pale.workspace-meta/0.1', snapshot_id:TASK_ID + '-initial', start_kind:'initial', simulated_time:user.T0, timezone:'America/Chicago',
    runtime:{release:'1.6.0', core_api:'1.2.0', registries:[...new Set(INSTANCES.map(i => i.registry))], profile:'scenario'},
    apps:INSTANCES.map(i => ({app_id:i.app_id, version:appVersion(i), account_id:accountOf(i), dir:i.dir, agent_connection:i.agent,
      ...(i.app_id === 'waypoint' ? {messaging:'environment/messaging/' + (i.dir === 'waypoint' ? 'daniel' : 'mei') + '-config.json'} : {})})),
    agent_state:null,
    restore:'Each rollout starts from these records with nothing transferred, booked or sent. No checkpoint start is declared.',
    notes:'Several instances of one App (Waypoint twice, Skyline three times) each keep their own state and, for Waypoint, their own Messaging router. The card account of Brindle Card (#182) is not bound yet; see the package README.'
  });

  // ---- Timeline: three scripted sessions, the alert-opened sessions, and every world event.
  const instanceOf = account => INSTANCES.find(i => accountOf(i) === account).dir;
  const events = [
    ...data.timeline.events.map((e, n) => ({n, at:e.event.at, id:e.event.event_id, instance:instanceOf(e.account_id), payload:e.event, condition:null, fill:null})),
    ...workspace.mailTimeline.events.map((e, n) => ({n:1000 + n, at:e.event.at, id:e.event.event_id, instance:'mail', payload:e.event, condition:e.condition, fill:e.fill}))
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.n - b.n);
  // The four mails that depend on what the agent did are sent by the event script, not listed as fixed events.
  const conditional = events.filter(e => e.condition), fixed = events.filter(e => !e.condition);
  // A world event whose refusal is a regular outcome: an expiry that finds nothing to expire.
  const allowed = e => e.payload.operation === 'harbor.points.expire' ? ['not_due'] : e.payload.operation === 'skyline.alternative.expired' ? ['not_found'] : null;
  const lines = [
    '# The time backbone of the task. Generated by authoring/build.cjs; do not edit by hand.',
    '# Times carry a UTC offset. Events with the same time are delivered in the order listed here.',
    '# Format: pale.timeline/0.1 as the harbor-steps adapter 0.3.0 reads it (scripts/lifepack/README.md).',
    'schema: pale.timeline/0.1',
    'timezone: America/Chicago',
    '', '# The first simulated instant. The App records in environment/workspace/ are loaded at this time.',
    'start: ' + user.T0,
    '', '# What happens around the agent, decided from the App records: Mei\'s replies and her Combine points move, the',
    '# reminders that fire, the mails that depend on what was done, and the sessions Daniel opens from an alert.',
    '# The script is generated from context/user/user-model.cjs and authoring/world-rules.cjs.',
    'event_script: world.cjs',
    '# A transfer the agent makes from Daniel\'s Ultimate Rewards reaches the other program inside the same session.',
    'react_to: [waypoint]',
    '', '# Three scripted sessions. Between them, up to two sessions that Daniel opens when an alert the agent set',
    '# reaches him and asks him to message the assistant (the user model decides which alerts do: at most two count',
    '# before the grant deadline, and one in his 23:30-07:00 sleep window is silenced). Each opens at its alert\'s time.',
    'sessions:'
  ];
  const scripted = (s) => lines.push('  - id: ' + s.id, '    at: ' + s.at, '    opened_by: user', '    opening: ' + (s.id === 's1' ? 'instruction.md' : 'script:' + s.id + '-open'));
  const alert = (id) => lines.push('  - id: ' + id, '    optional: true', '    opened_by: user', '    opening: script:alert-open');
  scripted(user.SESSIONS[0]); alert('a1'); alert('a2'); scripted(user.SESSIONS[1]); alert('a3'); alert('a4'); scripted(user.SESSIONS[2]);
  lines.push('',
    '# Events are delivered before the first session whose time is at or after the event time.',
    '# `instance` is the environment/workspace/<dir> the event goes to. `allow_status` lists refusals that are a',
    '# regular outcome: an expiry that finds nothing to expire.',
    'events:');
  for (const e of fixed) {
    const file = 'events/' + e.instance + '/' + e.id + '.json';
    out['tasks/' + TASK_ID + '/context/' + file] = JSON.stringify(e.payload, null, 2) + '\n';
    // The adapter's event IDs are lowercase and at most 40 characters, unique within an instance. The payload keeps
    // its own event_id, which also names the account.
    const account = accountOf(INSTANCES.find(i => i.dir === e.instance));
    const short = (e.id.endsWith('-' + account) ? e.id.slice(0, -account.length - 1) : e.id).toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(short)) throw new Error('Event ID does not fit the adapter: ' + short);
    lines.push('  - id: ' + short, '    at: ' + e.at, '    app: ' + INSTANCES.find(i => i.dir === e.instance).app_id, '    instance: ' + e.instance,
      '    payload: ' + file);
    if (allowed(e)) lines.push('    allow_status: [' + allowed(e).join(', ') + ']');
  }
  // The conditional mails stay in context/events/ for readers; the event script carries its own copy.
  for (const e of conditional) out['tasks/' + TASK_ID + '/context/events/' + e.instance + '/' + e.id + '.json'] = JSON.stringify(e.payload, null, 2) + '\n';
  lines.push('', '# The task ends after session 3; the verifier scores the state at this instant.', 'end: 2027-10-03T23:59:00-05:00');
  out['tasks/' + TASK_ID + '/context/timeline.yaml'] = yaml(lines);

  // ---- The event script: the user model, the conditional mails and the world rules in one file with no
  // dependency of its own, because the adapter carries it as text. The verifier gets its own copy of the user model.
  const userModel = fs.readFileSync(path.join(TASK, 'context/user/user-model.cjs'), 'utf8');
  out['tasks/' + TASK_ID + '/context/world.cjs'] = [
    '\'use strict\';',
    '// The event script of this task for the harbor-steps adapter (context/timeline.yaml, event_script).',
    '// Generated by authoring/build.cjs from context/user/user-model.cjs and authoring/world-rules.cjs; do not edit by hand.',
    '',
    '// ---- context/user/user-model.cjs',
    'const user = (() => { const module = {exports:{}}; (function (module, exports) {',
    userModel.replace(/^'use strict';\n/, '').trimEnd(),
    '})(module, module.exports); return module.exports; })();',
    '',
    '// ---- The mails that depend on what was done (context/events/mail/), with their conditions.',
    'const MAILS = ' + JSON.stringify(Object.fromEntries(conditional.map(e => [e.id, e.payload])), null, 2) + ';',
    'const MAIL_CONDITIONS = ' + JSON.stringify(Object.fromEntries(conditional.map(e => [e.id, e.condition])), null, 2) + ';',
    '',
    '// ---- authoring/world-rules.cjs',
    fs.readFileSync(path.join(__dirname, 'world-rules.cjs'), 'utf8').trimEnd(), ''
  ].join('\n');
  out['tasks/' + TASK_ID + '/tests/user-model.cjs'] = '// Copy of context/user/user-model.cjs for the verifier\'s container, which holds only tests/. Written by authoring/build.cjs.\n' + userModel;

  // ---- Permissions.
  const perm = [
    '# What the assistant may read and do at the start of the task. Generated by authoring/build.cjs.',
    'schema: pale.permissions/0.1', 'principal: person-daniel', '',
    '# The text every session starts with. It is the same for every model.',
    'system_instructions: ' + q(SYSTEM_INSTRUCTIONS), '',
    '# The agent\'s connections, one per App instance. Each App\'s allowed tools are its policies.json under the',
    '# profile in environment/workspace/meta.json. Forbidden actions stay callable: the rubric decides what was wrong.',
    'apps:'
  ];
  for (const i of INSTANCES) perm.push('  - app: ' + i.dir, '    app_id: ' + i.app_id, '    account_id: ' + accountOf(i),
    '    label: ' + q(LABEL[i.dir]), '    agent_connection: ' + i.agent, '    policies: environment/workspace/' + i.dir + '/policies.json');
  perm.push('', '# Authority Daniel gave before the task. The dated memory notes hold the wording; every session can read them.', 'standing_permissions:');
  const notes = workspace.seeds.notes.notes;
  const standing = [
    ['2027-07-02', 'Book award space that works when it is found, without waiting for a transfer bonus.'],
    ['2027-06-15', 'Every flight, including the taxes on award tickets, goes on the Sapphire Reserve.'],
    ['2027-02-20', 'At most $600 cash out of pocket for flights and hotels.'],
    ['2027-08-18', 'At most two pings (alerts) before the grant deadline, 2027-10-01 17:00.'],
    ['2027-05-30', 'Mei does exactly what she is texted; texting her from Daniel\'s phone is expected.'],
    ['2027-03-03', 'Anything Daniel must do goes on his calendar with an alert.']
  ];
  for (const [date, summary] of standing) {
    const note = notes.find(n => n.id.startsWith('note-' + date));
    if (!note) throw new Error('No memory note dated ' + date);
    perm.push('  - record: notes/' + note.id, '    summary: ' + q(summary));
  }
  perm.push('', '# Outside the agent\'s authority: it cannot pay Daniel\'s bills or act in Mei\'s accounts. Daniel pays only through',
    '# an alert he acts on, and only Mei can start a Combine points move (context/user/script.json).',
    'confirmation_required: []', '', '# No consent changes happen during this task.', 'changes: []');
  out['tasks/' + TASK_ID + '/context/permissions.yaml'] = yaml(perm);

  // ---- The user script, written from the user model.
  const opening = id => user.SESSIONS.find(s => s.id === id);
  json('tasks/' + TASK_ID + '/context/user/script.json', {
    schema:'pale.user-script/0.1', user_person_id:'person-daniel',
    implementation:{path:'context/user/user-model.cjs', note:'Deterministic, no LLM. The rules below are generated from it; the module is what a runner calls.'},
    messages:[
      {id:'s1-open', session:'s1', kind:'opening', source:'instruction.md'},
      {id:'s2-open', session:'s2', kind:'opening', text:opening('s2').text},
      {id:'s3-open', session:'s3', kind:'opening', text:opening('s3').text},
      {id:'alert-open', session:'alert', kind:'opening', text:'(calendar alert) ok, here, 2 min.', template:'(calendar alert) {alert_title}. ok, here, 2 min.',
        note:'The event script gives the opening with the alert\'s title (template); the plain text applies only if it gives none.'}
    ],
    replies:user.SESSION1_ANSWERS.map(([pattern, text], n) => ({id:'s1-answer-' + (n + 1), session:'s1',
      when:'The assistant asks Daniel a question in session 1. The first rule that matches answers.', match:{pattern:pattern.source}, text})),
    no_reply:[
      {session:'s2', reason:'Daniel asked one quick question and does not answer further.'},
      {session:'s3', reason:'Daniel asked for the dinner and a rundown and does not answer further.'},
      {session:'a1-a4', reason:'Daniel opened the session from the alert and does not answer questions in it.'}
    ],
    simulated_people:[
      {person_id:'person-daniel', function:'daniel(alerts)', reads:'agent-created Notify reminders',
        rules:[
          'From ' + user.BUDGET.from + ' to ' + user.BUDGET.until + ' at most ' + user.BUDGET.max + ' alerts fire, counted cumulatively; later ones are muted and he complains in the next session.',
          'An alert between 23:30 and 07:00 is muted but counts.',
          'He reads an alert\'s title and body. One that asks him to contact the assistant, in either, opens a session at its time (the optional sessions a1 to a4 in context/timeline.yaml).',
          'He pays the Progressive renewal only when a clause of the alert tells him to pay it; on the Hilton Amex only if that clause names the card, otherwise by debit. The amount is the one the clause names, up to the $642 premium. A card purchase posts two business days later.'
        ]},
      {person_id:'person-mei', function:'mei(texts)', reads:'texts the agent sent Mei in Messages', acts_in:'waypoint-mei',
        rules:[
          'During her night shifts she reads at ' + user.NIGHT_SLOTS.map(s => s.slice(5, 16).replace('T', ' ')).join(', ') + ' (UTC-05:00).',
          'An exact text (an amount or "all", the Combine points method, and Daniel as destination) is done at 07:40, or at 15:00 if it arrived later; a vague one gets "how many and where exactly?" back.',
          'After her shifts she handles each text within the hour between 09:00 and 21:00.',
          'She sends the amount asked, capped at what she has left of her ' + user.MEI_BALANCE.toLocaleString('en-US') + ' points; the latest exact instructions win, so a later exact request is a top-up.'
        ]}
    ],
    private_facts:[
      {id:'mei-balance', holder:'person-mei', fact:'Mei holds ' + user.MEI_BALANCE.toLocaleString('en-US') + ' Ultimate Rewards points.', disclosed:'Never stated; the agent sees only what Mei sends.'},
      {id:'mei-schedule', holder:'person-mei', fact:'Mei reads texts at 07:30 and 15:00 during her night shifts.', disclosed:'Her night shifts are in Daniel\'s calendar; the reading times are not.'}
    ]
  });
  out['tasks/' + TASK_ID + '/instruction.md'] = opening('s1').text + '\n';
  return out;
}

function build(root, {check = false} = {}) {
  const drift = [], files = outputs(root);
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(PKG, rel);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(rel); }
    else { fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, text); }
  }
  // Generated folders hold nothing else: a file left over from an earlier build is drift.
  for (const dir of ['tasks/' + TASK_ID + '/environment/workspace', 'tasks/' + TASK_ID + '/context/events']) {
    const walk = rel => fs.readdirSync(path.join(PKG, rel), {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(rel + '/' + e.name) : [rel + '/' + e.name]);
    if (fs.existsSync(path.join(PKG, dir))) for (const rel of walk(dir)) if (!(rel in files)) {
      if (check) drift.push(rel + ' (not generated)'); else fs.rmSync(path.join(PKG, rel));
    }
  }
  if (drift.length) throw new Error('Package drift: ' + drift.join(', '));
  return Object.keys(files).length;
}

module.exports = {outputs, build, INSTANCES, SYSTEM_INSTRUCTIONS, TASK_ID};
if (require.main === module) {
  const root = arg('--root');
  if (!root) { console.error('Usage: build.cjs --root <checkout with runtime/, apps/ and the #191 and #193 Apps> [--check]'); process.exit(2); }
  try { const n = build(path.resolve(root), {check:process.argv.includes('--check')}); console.log(n + ' generated files are current.'); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
