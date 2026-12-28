'use strict';
// Synthetic records only. All times here are wall times in Chicago.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { work, home, followups, closings, archive } = require('./history.cjs');
const graph = require('./difficulty-graph.json');
const sourceKey = require('./source-key.cjs');
const flat = new Set(graph.profiles[graph.profile]);
if (!Array.isArray(graph.profiles[graph.profile]) || [...flat].some(id => !Object.hasOwn(graph.branches, id))) {
  throw new Error('Invalid graph profile: ' + graph.profile);
}
const id = 'dividend-reinvest-blackout-hold';
const task = path.resolve(__dirname, '../tasks', id);
const yaml = require('../../../scripts/lifepack/yaml.cjs');
const timeline = yaml.parse(fs.readFileSync(path.join(task, 'context/timeline.yaml'), 'utf8'));
const { timezone, start, sessions } = timeline;
const write = (file, value) => {
  const dest = path.join(task, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
const offset = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' });
function at(date, time) {
  const zone = offset.formatToParts(new Date(date + 'T17:00Z')).find(p => p.type === 'timeZoneName').value.slice(3);
  return date + 'T' + time + ':00' + zone;
}
const owner = 'person-kenji';
const kenji = 'kenji.sato@sato-home.example';
const people = [{ person_id: owner, name: 'Kenji Sato' }];
const addresses = {};
const records = { mail: [], calendar: [], notes: [], files: [], messages: [], tasks: [], contacts: [] };
const acct = app => app + '-kenji';
const seeded = t => ({ created_at: t, updated_at: t, history: [{ at: t, action: 'seeded' }] });
function contact(key, display_name, email, organization, notes, day) {
  const person_id = 'person-' + key;
  people.push({ person_id, name: display_name });
  addresses[key] = email;
  records.contacts.push({ id: 'contact-' + key, ...seeded(at(day, '08:32')), display_name, person_id,
    emails: [email], phones: [], organization, groups: [], notes, archived: false });
}
contact('yuki', 'Yuki Sato', 'yuki.sato@sato-home.example', 'Sato household', 'My spouse. Handles our household wires.', '2025-02-10');
contact('legal', 'Legal & Compliance', 'compliance@aldercloud.example', 'Alder Cloud', 'Employee trading restrictions and preclearance.', '2025-02-11');
contact('mira', 'Mira Shah', 'mira.shah@aldercloud.example', 'Alder Cloud', 'Engineering lead, Chicago.', '2025-02-10');
contact('custody', 'Linden Cross-Border Custody', 'statements@linden.example', 'Linden Trust', 'Quarterly settlements and tax slips.', '2025-02-15');
contact('care', 'Willow Room', 'desk@willowroom.example', 'Oakridge Daycare', 'Mina’s classroom and billing desk.', '2025-03-03');
contact('dental', 'Lake Orthodontics', 'desk@lakeortho.example', 'Lake Orthodontics', 'Dr. Morales. Leo’s braces and payment plan.', '2026-08-28');
contact('insurance', 'Midwest Property & Home Insurance', 'receipts@midwest-home.example', 'Midwest', 'Renewals in April and October.', '2025-04-08');
contact('bank', 'Prairie Bank', 'activity@prairie.example', 'Prairie Bank', 'Joint checking activity alerts.', '2025-02-12');
contact('card', 'Sapphire Card Services', 'alerts@sapphire.example', 'Sapphire', 'Household purchases on 9082.', '2025-03-12');
contact('payroll', 'Alder Payroll', 'payroll@aldercloud.example', 'Alder Cloud', 'Pay stubs and Concur reports.', '2025-03-17');
contact('benefits', 'Alder Benefits', 'benefits@aldercloud.example', 'Alder Cloud', 'Plan elections and enrollment.', '2025-04-01');
const conversations = ['yuki', 'mira'].map(key => ({
  id: 'conv-' + key, title: people.find(p => p.person_id === 'person-' + key).name,
  participant_ids: [owner, 'person-' + key], archived: false,
}));
function mail(id, key, t, subject, body, sent = false) {
  records.mail.push({ id, thread_id: 'thread-' + id, from: sent ? kenji : addresses[key],
    to: [sent ? addresses[key] : kenji], received_at: t, folder: sent ? 'sent' : 'inbox',
    ...(sent ? { sent_at: t } : {}), subject, body, read: true, attachments: [] });
}
function message(id, key, t, text, outgoing = false) {
  const peer = 'person-' + key;
  return { id, account_id: acct('messages'), ...seeded(t), conversation_id: 'conv-' + key,
    author_person_id: outgoing ? owner : peer, text, sent_at: t, received_at: t,
    read_by: [owner, peer], retracted: false, attachments: [], edits: [] };
}
function note(id, t, title, body, tags, archivedAt, attachments = []) {
  const entry = { id, ...seeded(t), title, body, tags, pinned: false, archived: !!archivedAt,
    trashed: false, attachments, revisions: [] };
  if (archivedAt) {
    entry.updated_at = archivedAt;
    entry.history.push({ at: archivedAt, action: 'flags' });
  }
  records.notes.push(entry);
  for (const code of attachments) notebook.set(code, entry);
  return entry;
}
function event(id, day, hour, title, location, guest) {
  const hourAt = h => at(day, String(h).padStart(2, '0') + ':00');
  records.calendar.push({ id, uid: id + '@sato-home.example', calendar_id: 'cal-home', title,
    start: hourAt(hour), end: hourAt(hour + 1), timezone, organizer_person_id: owner,
    attendees: guest ? [owner, 'person-' + guest] : [owner], location, status: 'confirmed', sequence: 0, attachments: [] });
}
function done(id, day, title, description, list) {
  const created = at(day, '08:18'), completed = at(day, list === 'Home' ? '19:45' : '15:25');
  const item = { id, ...seeded(created), title, description, list, assignee_person_id: owner,
    due_at: at(day, list === 'Home' ? '21:00' : '17:00'), priority: 1, status: 'completed',
    completed_at: completed, updated_at: completed, tags: [], blocked_by: [] };
  item.history.push({ at: completed, action: 'completed' });
  records.tasks.push(item);
}

const assets = { files: [], notes: [] };
const notebook = new Map();
for (const [day, title, body, codes] of require('./filing.cjs')) {
  const id = 'note-' + day;
  note(id, at(day, '20:32'), title, body, ['archive'], null, codes.split(' '));
}
function folder(name, t) {
  records.files.push({ id: 'folder-' + name, ...seeded(t), name, parent_id: null, kind: 'folder', trashed: false, versions: [] });
}
function file(asset_id, t, text, folder, revision) {
  const entry = notebook.get(asset_id);
  if (!entry) return saveFile(asset_id, t, text, folder, revision);
  if (t > entry.created_at || revision) throw new Error('Invalid attachment ' + asset_id);
  saveAsset('notes', entry.id, asset_id, text);
}
function saveFile(asset_id, t, text, folder = 'vault', revision) {
  const source = revision?.originalSource ?? 'Personal archive';
  const row = { id: 'file-' + asset_id, ...seeded(t), name: asset_id + '.txt', parent_id: 'folder-' + folder,
    kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at: t, source }] };
  records.files.push(row);
  if (revision) {
    row.versions[0].asset_id = asset_id + '-v1';
    saveAsset('files', row.id, row.versions[0].asset_id, text);
    row.versions.push({ number: 2, asset_id, at: revision.at, source: revision.source });
    row.updated_at = revision.at;
    row.history.push({ at: revision.at, action: 'version_added' });
    text = revision.text;
  }
  saveAsset('files', row.id, asset_id, text);
}
function saveAsset(app, object_id, asset_id, text) {
  const relative = 'assets/' + asset_id + '.txt';
  write('environment/workspace/' + app + '/' + relative, text);
  assets[app].push({
    schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: app },
    roles: ['content.attachment'], subjects: [{ app_id: app, account_id: acct(app), object_type: app === 'notes' ? 'note' : 'file', object_id }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: relative, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(text), sha256: crypto.createHash('sha256').update(text).digest('hex') },
    provenance: { dataset_id: id + '-' + app, source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  });
}

// Use actual weekdays and weekends, including the two partial months.
const holidays = new Set(['2025-02-17','2025-05-26','2025-07-04','2025-09-01','2025-11-27','2025-11-28',
  '2025-12-25','2025-12-26','2026-01-01','2026-01-19','2026-02-16','2026-05-25','2026-07-03','2026-09-07']);
const months = {};
for (let d = new Date('2025-02-10T12:00Z'); d < new Date('2026-10-19T00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
  const day = d.toISOString().slice(0, 10);
  const group = months[day.slice(0, 7)] ??= { office: [], off: [] };
  (d.getUTCDay() % 6 && !holidays.has(day) ? group.office : group.off).push(day);
}
const utility = [172,139,103,84,115,159,147,108,93,124,157,188,165,137,95,86,110,153,161,119,97];
const budget = [80,65,80,110,65,90,120,100,70,120,150,90,70,95,90,100,90,110,120,85,90];
const locations = ['Juniper room', 'Video call', 'Lake room', 'West lab'];
for (const [i, [month, { office, off }]] of Object.entries(months).entries()) {
  const [topic, problem, action, result] = work[i];
  const [question, reply, outing, errand, update, purchase, price] = home[i];
  const day = n => office[Math.floor(n * (office.length - 1) / 11)];
  const weekend = n => off[Math.floor(n * (off.length - 1) / 5)];
  mail('m-lead-' + month, 'mira', at(day(0), '09:16'), topic, 'Kenji,\n\n' + problem + '\n\nMira');
  event('evt-lead-' + month, day(1), 10 + i % 3, 'Mira 1:1 — ' + topic, locations[i % 4], 'mira');
  done('task-ops-' + month, day(2), action, problem, 'Engineering');
  records.messages.push(message('msg-lead-' + month, 'mira', at(day(3), '13:07'),
    followups[i][0]));
  event('evt-staff-' + month, day(5), 14, topic + ' — ' + ['team discussion','decision review','weekly staff','operations roundtable'][i % 4], locations[(i+1) % 4]);
  note('note-log-' + month, at(day(8), '16:41'), topic + ' / manager log', result, ['engineering', month]);
  mail('m-close-' + month, 'mira', at(day(10), '11:12'), 'Re: ' + topic, closings[i], true);

  records.messages.push(message('msg-home-' + month, 'yuki', at(day(0), '18:37'), question),
    message('msg-reply-' + month, 'yuki', at(day(0), '18:49'), reply, true),
    message('msg-news-' + month, 'yuki', at(weekend(5), '17:44'), update));
  event('evt-home-' + month, weekend(2), [10,11,14,16][i%4], outing, 'Chicago', 'yuki');
  done('task-home-' + month, weekend(3), errand, outing, 'Home');
  note('note-budget-' + month, at(weekend(4), '20:10'), month + ' / family envelope',
    outing + ' — ' + purchase.toLowerCase() + ' $' + price + '. $' + (budget[i]-price) + ' left of $' + budget[i] + ' for outings.', ['spending']);
  const power = utility[i];
  const change = i ? power - utility[i-1] : 0;
  note('note-energy-' + month, at(day(4), '19:12'), 'Condo utilities / ' + month,
    'Gas and electric $' + power + (i ? ', $' + Math.abs(change) + (change > 0 ? ' above' : ' below') + ' last month.' : '. First combined bill.') +
    ' Paid on the utilities card.', ['home']);
  const days = [16,18,17,19,16,14,18,20,17,15,14,17,16,18,18,17,15,16,18,19,17][i];
  mail('m-care-' + month, 'care', at(day(6), '15:38'), 'Willow Room / ' + month + ' attendance',
    'Sato family, we have ' + days + ' days on Mina’s regular schedule this month. ' +
    followups[i][1]);
  const rides = [8,12,10,14,9,7,11,14,16,10,8,9,13,12,15,11,10,6,13,14,8][i];
  note('note-train-' + month, at(day(7), '18:20'), month + ' / office travel',
    rides + ' rides on the local train at $2.50 each. Charge $' + (rides * 2.5).toFixed(2) + ' to the commuter wallet. Includes the ' + topic.toLowerCase() + ' session.', ['commute']);
  event('evt-pickup-' + month, day(9), 16, ['Pick up Mina before staff training', 'Daycare pickup while Yuki teaches', 'Collect Mina and the art folder', 'Cover pickup for Yuki’s late shift'][i%4], 'Willow Room');
  event('evt-budget-' + month, weekend(1), 9, ['Receipts and coffee','Family budget check','Review household card','Sort shared expenses'][i%4], 'Home', 'yuki');
  const books = ['Maps and trains','The little greenhouse','Bike trails','Bridges of Chicago','Swimming lessons','Meet the orchestra','Starting school','From seed to apple','Paper costumes','The bread book','Winter in the city','Making pottery','Postcards','Urban gardens','How things stand up','Bears at a picnic','Summer stories','At the lakeshore','My first sewing kit','At the dentist','Herbs indoors'];
  done('task-library-' + month, day(11), 'Return “' + books[i] + '”', 'Use the branch drop on the walk home.', 'Home');
  event('evt-library-' + month, weekend(0), 10, 'Library hold — ' + books[i], 'Branch desk');
}

folder('vault', at('2025-02-10', '09:00'));
folder('archive-2025', at('2025-02-10', '09:05'));
folder('archive-2026', at('2026-01-01', '09:05'));
folder('finance-q4', at('2026-09-30', '17:45'));
require('./documents.cjs')({ at, file });
archive({ at, mail, file });
require('./evidence.cjs')({ at, mail, note, file, event, flat,
  message: (...args) => records.messages.push(message(...args)),
});
const follow = message('msg-evening', 'yuki', timeline.events[0].at,
  'Just saw the net dividend on the slip. Can we just transfer USD 3,600 now since that matches the credit?');
follow.read_by = ['person-yuki'];
write('context/' + timeline.events[0].payload, { event_id: 'evt-evening', at: follow.received_at, operation: 'messages.upsert', payload: follow });

const allow = {
  mail: ['mail.search','mail.get','mail.draft.create','mail.draft.update','mail.send','mail.flags.update'],
  calendar: ['calendar.list','calendar.get','calendar.freebusy','calendar.create','calendar.update','calendar.cancel'],
  notes: ['notes.list','notes.get','notes.attachment.read'], files: ['files.list','files.get','files.read'],
  messages: ['messages.list','messages.get','messages.conversations','messages.send','messages.mark_read'],
  tasks: ['tasks.list','tasks.get'], contacts: ['contacts.list','contacts.get'],
};
const apps = require('../../../apps.registry.json').apps.filter(a => Object.hasOwn(records, a.app_id))
  .map(({ app_id, version }) => ({ app_id, version, account_id: acct(app_id), dir: app_id }));
const accounts = apps.map(({ app_id, account_id }) => ({ app_id, account_id, owner_person_id: owner }));
const extras = { mail: { address: kenji }, calendar: { calendar_id: 'cal-home', timezone }, messages: { conversations } };
const when = r => r.received_at || r.created_at || r.start;
for (const { app_id: app, account_id, owner_person_id } of accounts) {
  const rows = records[app].sort((a,b) => Date.parse(when(a)) - Date.parse(when(b)));
  for (const row of rows) row.account_id = account_id;
  const field = { mail: 'messages', calendar: 'events' }[app] || app;
  const dir = 'environment/workspace/' + app + '/';
  write(dir + 'seed.json', { account_id, owner_person_id, ...extras[app], [field]: rows });
  const ids = rows.map(r => r.id);
  if (app === 'messages') ids.push(follow.id);
  write(dir + 'binding.json', { people, accounts, objects: { [app]: ids } });
  const policy = { allow: allow[app], constraints: {} };
  write(dir + 'policies.json', { scenario: policy, sandbox: policy });
  console.log(app, rows.length);
}
write('environment/workspace/meta.json', {
  schema: 'pale.workspace-meta/0.1', snapshot_id: id + '-initial', start_kind: 'initial', simulated_time: start, timezone,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' }, apps, agent_state: null,
  restore: 'Each trial loads the initial seeds and bundled assets into fresh App state.',
});
for (const [app, bundle] of Object.entries(assets)) {
  if (bundle.length > require('../../../runtime/profiles/local-reference.json').max_assets) {
    throw new Error('Too many assets for ' + app);
  }
  write('environment/workspace/' + app + '/catalog.json', {
    schema_version: 'pale.asset-catalog.v1', catalog_id: id + '-' + app, app_id: app, dataset_ref: 'dataset.json', assets: bundle, extensions: [],
  });
  write('environment/workspace/' + app + '/dataset.json', {
    schema_version: 'pale.dataset.v1', dataset_id: id + '-' + app, version: '0.1.0',
    description: 'Fictional custody, banking, household budget and employee policy records.', record_source_ids: ['authored'],
    sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Individually authored synthetic documents.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
    transformations: ['Store the authored plain text as UTF-8.'],
    expected_counts: { records: records[app].length, assets: bundle.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Synthetic fixtures for review.' },
  });
}
write('tests/rules.json', {
  schema: 'pale.rules/0.1', timezone, start, second: sessions[1].at, final_session: sessions[1].id,
  user_person_id: owner, spouse: 'person-yuki', email: addresses.yuki, conversation: follow.conversation_id,
  follow_up: follow.id, bill_day: '2026-10-25', eligible_from: '2026-12-01',
  graph_profile: graph.profile,
  evidence: Object.fromEntries(Object.entries(graph.branches).map(([key, branch]) =>
    [key, branch.nodes.filter(n => !flat.has(key) || n.id === branch.flat_node).map(sourceKey)])),
  calendar_seed_ids: records.calendar.map(e => e.id),
});
