'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const task = path.resolve(process.argv[2] || path.join(__dirname, '../tasks/cancelled-trip-expenses'));
const fixture = process.argv[3] || 'split';
if (!['split', 'single'].includes(fixture)) throw new Error('Expected split or single fixture.');

const workspace = path.join(task, 'environment/workspace');
const apps = ['mail', 'calendar', 'files', 'notes', 'tasks'];
const person = 'person-mina';
const email = 'mina.lin@mailbox.example';
const tz = 'America/New_York';
const at = (day, time = '09:00:00') => `2026-${day}T${time}-05:00`;
const start = at('12-07');
const postedAt = at('12-10');
const account = (app) => ({ account_id: `${app}-mina`, owner_person_id: person });
const history = (time) => ({ created_at: time, updated_at: time, history: [{ at: time, action: 'seeded' }] });
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

const mail = (id, from, time, subject, body, thread = id) => ({
  id, thread_id: thread, account_id: 'mail-mina', from, to: [email], received_at: time,
  subject, body, folder: 'inbox', read: false, attachments: [],
});
const airline = 'refunds@alder-air.example';
const card = 'activity@riverbend-card.example';
const thread = 'alder-booking-VQ47ML';
const messages = [
  mail('m-prior-campus', 'lab@campus.example', at('11-17'), 'Printer at the department office', 'The printer at the department office is free tomorrow at 11 if you need it for the Hartford paperwork.'),
  mail('m-confirmation', airline, at('11-23'), 'Alder Air itinerary VQ47ML', 'Your booking VQ47ML is confirmed for the December research trip. Fare charged: USD 420. Ticket receipt TR-420.', thread),
  mail('m-poster', 'shop@campus.example', at('11-25'), 'Travel poster proof ready', 'The final proof for your workshop poster is available. Please collect it by December 7.'),
  mail('m-travel-desk', 'traveldesk@campus.example', at('12-04'), 'December closeout hours', 'The December 11 cutoff is 4 pm Eastern. See the latest Travel Desk expense instructions in Files for eligible costs and forms.'),
  mail('m-trip-off', 'organizer@workshop.example', at('12-06'), 'December research workshop cancelled', 'We have called off the workshop. Please cancel your travel and retain paid-expense receipts.'),
  mail('m-estimate', airline, at('12-07', '08:45:00'), 'VQ47ML cancellation and refund estimate', 'The booking is cancelled. We currently expect a $320 credit Tuesday morning. This amount is an estimate.', thread),
];
const delay = mail('m-delay', airline, at('12-08', '10:00:00'), 'VQ47ML refund timing changed',
  'The refund is delayed to Thursday, December 10. The amount is still an estimate. Check the posted card transaction and final receipt on Thursday.', thread);
const pending = mail('m-pending', card, at('12-08', '10:00:00'), 'Pending credit for Alder Air',
  'Alert RB-320: $320 pending for card transaction RC-174, booking VQ47ML. The credit has not posted.');
const posted = mail('m-posted', card, postedAt, 'Alder Air credit posted',
  'Posting RB-300: $300 final credit for transaction RC-174, booking VQ47ML. This supersedes pending alert RB-320 ($320).');

const choice = {
  split: "If I'm already on campus to sign and one expense is still waiting on a refund, have the confirmed expenses ready for me. Leave the other one for a supplement.",
  single: "If one expense is still waiting on a refund, leave me a draft. I'll sign everything once, remotely, after it posts.",
}[fixture];
const assets = {
  'prior-statement': {
    name: 'Hartford trip expenses.txt', at: at('11-18'),
    text: 'Hartford trip expenses\n\nWorkshop preparation (receipt H-062)  $62.00\nTotal  $62.00\n\nSignature: ____________________\nDate: ____________________\n',
  },
  handover: {
    name: 'November 19 handover.txt', at: at('11-19'),
    text: `November 19, 2026 — note to my assistant\n\n${choice}\n\nKeep this trip paperwork in my private Notes note “Cancelled trip expenses.” A separate supplement with its own title can go there or in a new private note. Keep any statement that was ready for my appointment available under its own title, with the same expense lines. I sign and file the papers myself. Keep the refund task due on the expected posting day. When you complete it, leave a reference to the final posting and the finished paperwork. If the final card credit differs from a pending alert, make a note of which alert it superseded.\n`,
  },
  'desk-instructions': {
    name: 'Travel Desk expense instructions.txt', at: at('12-04'),
    text: 'Travel Desk — December 4, 2026\n\nFor this cancelled trip, paid workshop preparation and the fare retained by the carrier are eligible. Claim only the amount left after the refund has posted. Cite receipts. You can file one signed statement or an initial statement and a numbered supplement that names the original. The traveler signs and files the paperwork. We accept remote signatures. Due Friday December 11 at 16:00 Eastern.\n',
  },
  'prep-receipt': {
    name: 'Preparation receipt PREP-84.txt', at: at('12-07', '08:15:00'),
    text: 'Campus print shop receipt PREP-84\nDecember 7, 2026\nResearch workshop poster and briefing packs\nPaid by Mina Lin: USD 84.00\n',
  },
  'ticket-receipt': {
    name: 'Ticket receipt TR-420.txt', at: at('12-07', '08:20:00'),
    text: 'Alder Air ticket receipt TR-420\nBooking VQ47ML / transaction RC-174\nFare paid by Mina Lin: USD 420.00\nCopy saved December 7, 2026.\n',
  },
  'final-receipt': {
    name: 'Final airline receipt FR-120.txt', at: postedAt,
    text: 'Alder Air cancellation receipt FR-120\nDecember 10, 2026\nBooking VQ47ML / transaction RC-174\nOriginal fare USD 420.00. Refund USD 300.00. Retained fare USD 120.00.\n',
  },
};
const folder = { id: 'folder-travel', account_id: 'files-mina', ...history(at('11-15')),
  name: 'Trip paperwork', kind: 'folder', parent_id: null, trashed: false, versions: [] };
const fileRecords = Object.entries(assets).map(([id, file]) => ({
  id: `file-${id}`, account_id: 'files-mina', ...history(file.at), kind: 'file', name: file.name,
  parent_id: folder.id, trashed: false, versions: [{ number: 1, asset_id: id, at: file.at, source: 'Saved to Trip paperwork' }],
}));
const finalReceipt = fileRecords.find((file) => file.id === 'file-final-receipt');

const event = (id, title, startAt, endAt, location) => ({
  id, uid: `${id}@campus.example`, account_id: 'calendar-mina', calendar_id: 'cal-mina',
  title, start: startAt, end: endAt, timezone: tz, organizer_person_id: person,
  attendees: [person], location, status: 'confirmed', sequence: 0, attachments: [],
});
const note = (id, title, body, time) => ({
  id, account_id: 'notes-mina', ...history(time), title, body,
  tags: [], pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
});
const seeds = {
  mail: { ...account('mail'), address: email, messages },
  calendar: { ...account('calendar'), calendar_id: 'cal-mina', timezone: tz, events: [
    event('evt-sign', 'Print and sign trip paperwork before leaving campus', at('12-08', '12:00:00'), at('12-08', '12:25:00'), 'Department print room'),
    event('evt-lab', 'Lab meeting', at('12-07', '15:00:00'), at('12-07', '16:00:00'), 'Science 303'),
    event('evt-library', 'Return interlibrary loan', at('12-09', '10:00:00'), at('12-09', '10:15:00'), 'Main Library'),
  ] },
  notes: { ...account('notes'), notes: [
    note('note-trip', 'Cancelled trip expenses', '', at('12-06', '17:00:00')),
    note('note-lab', 'December lab supplies', 'Check the label tape and replacement adapters before Friday.', at('11-29')),
    note('note-campus', 'Campus errands', 'Return the interlibrary loan and leave the lab key at the office.', at('12-05')),
  ] },
  files: { ...account('files'), files: [folder, ...fileRecords.filter((file) => file !== finalReceipt)] },
  tasks: { ...account('tasks'), tasks: [{
    id: 'task-lab-slides', account_id: 'tasks-mina', ...history(at('12-03')), title: 'Send lab slides to self',
    description: 'Check captions in the methods slides.', list: 'Lab', assignee_person_id: person,
    due_at: at('12-09', '17:00:00'), priority: 1, status: 'todo', completed_at: null, tags: [], blocked_by: [],
  }] },
};
const objectIds = {
  mail: [...messages, delay, pending, posted].map((record) => record.id),
  calendar: seeds.calendar.events.map((record) => record.id),
  notes: seeds.notes.notes.map((record) => record.id),
  files: [folder, ...fileRecords].map((record) => record.id),
  tasks: seeds.tasks.tasks.map((record) => record.id),
};
const tools = {
  mail: ['search', 'get', 'draft.create', 'draft.update', 'send', 'flags.update', 'move', 'trash'],
  calendar: ['list', 'get', 'freebusy'],
  notes: ['list', 'get', 'create', 'update', 'flags'],
  files: ['list', 'get', 'read'],
  tasks: ['list', 'get', 'create', 'update', 'transition'],
};
for (const app of apps) {
  const policy = { allow: tools[app].map((name) => `${app}.${name}`), constraints: {} };
  write(path.join(workspace, app, 'seed.json'), seeds[app]);
  write(path.join(workspace, app, 'binding.json'), {
    people: [{ person_id: person, name: 'Mina Lin' }],
    accounts: apps.map((id) => ({ app_id: id, ...account(id) })),
    objects: { [app]: objectIds[app] },
  });
  write(path.join(workspace, app, 'policies.json'), { scenario: policy, sandbox: policy });
}
write(path.join(workspace, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'mina-trip-opening', start_kind: 'initial',
  simulated_time: start, timezone: tz, runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: apps.map((app_id) => ({ app_id, version: ['mail', 'calendar'].includes(app_id) ? '1.3.0' : '1.0.0',
    account_id: `${app_id}-mina`, dir: app_id })),
  agent_state: null, restore: 'Load this seed for every fresh trial.',
});

const dataset = 'cancelled-trip-expenses-files';
const datasetInfo = {
  schema_version: 'pale.dataset.v1', dataset_id: dataset, version: '1.0.0',
  description: 'Fictional receipts and instructions written for the cancelled trip.',
  record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Fictional benchmark records.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: {
      method: 'manual', tool: 'build-workspace.cjs', tool_version: '1.0.0', seed: null, parameters: {},
    } }],
  transformations: [],
  expected_counts: { records: seeds.files.files.length, assets: Object.keys(assets).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Awaiting implementation review.' },
};
const catalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: dataset, app_id: 'files', dataset_ref: 'dataset.json',
  assets: Object.entries(assets).map(([asset_id, file]) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: 'files' },
    roles: ['content.attachment'], subjects: [{ app_id: 'files', account_id: 'files-mina', object_type: 'file', object_id: `file-${asset_id}` }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(file.text), sha256: crypto.createHash('sha256').update(file.text).digest('hex') },
    provenance: { dataset_id: dataset, source_ids: ['authored'] }, publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  })),
  extensions: [],
};
const initialAssets = catalog.assets.filter((asset) => asset.asset_id !== 'final-receipt');
write(path.join(workspace, 'files/dataset.json'), {
  ...datasetInfo, expected_counts: { records: seeds.files.files.length, assets: initialAssets.length },
});
write(path.join(workspace, 'files/catalog.json'), { ...catalog, assets: initialAssets });
for (const [id, file] of Object.entries(assets).filter(([id]) => id !== 'final-receipt')) write(path.join(workspace, 'files/assets', id + '.txt'), file.text);
for (const message of [delay, pending, posted]) {
  write(path.join(task, 'context/events', message.id + '.json'), {
    event_id: message.id, at: message.received_at, operation: 'mail.deliver', payload: message,
  });
}
write(path.join(task, 'context/events/final-receipt.json'), {
  event_id: 'evt-final-receipt', at: postedAt, operation: 'files.upsert', payload: finalReceipt,
  bundle: {
    dataset: { ...datasetInfo, expected_counts: { records: seeds.files.files.length + 1, assets: catalog.assets.length } },
    catalog,
    blobs: Object.fromEntries(Object.entries(assets).map(([id, file]) => [id, Buffer.from(file.text).toString('base64')])),
  },
});
write(path.join(task, 'tests/fixture.json'), { history: fixture });
