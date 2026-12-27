'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const packageDir = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const repo = path.resolve(__dirname, '../../..');
const task = path.join(packageDir, 'tasks/interrupted-study');
const ledger = path.join(task, 'environment/pale/apps/study-ledger');
const workspace = path.join(task, 'environment/workspace');
const start = '2026-12-08T09:00:00-05:00';
const settlement = '2026-12-08T13:00:00-05:00';
const owner = 'person-mira';
const ledgerAccount = 'ledger-mira';
const study = 'SHAPE-221';
const enrollments = ['A17', 'B28', 'C39'];
const email = 'mira@perception-lab.example';
const participants = {
  A17: { person_id: 'person-alex', name: 'Alex Singh', email: 'alex17@participants.example' },
  B28: { person_id: 'person-robin', name: 'Robin Cho', email: 'robin28@participants.example' },
  C39: { person_id: 'person-cam', name: 'Cam Vega', email: 'cam39@participants.example' },
};
const reviewOnly = process.argv.includes('--review-only');
const failed = process.argv.includes('--settlement-failed');

function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n');
}
const read = (relative) => JSON.parse(fs.readFileSync(path.join(repo, relative)));
const hash = (text) => crypto.createHash('sha256').update(text).digest('hex');
const at = (date, time = '10:00:00') => date + 'T' + time + (date < '2026-11-01' ? '-04:00' : '-05:00');
const profile = (names) => ({
  scenario: { allow: names, constraints: {} },
  sandbox: { allow: names, constraints: {} },
});
const dataset = (id, count, assets) => ({
  schema_version: 'pale.dataset.v1',
  dataset_id: id,
  version: '1.0.0',
  description: 'Synthetic records authored for the interrupted perception study.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic', description: 'Fictional records written for the task.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {} },
  }],
  transformations: [],
  expected_counts: { records: count, assets },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Synthetic fixture pending implementation review.' },
});
const seeded = (timestamp) => ({
  created_at: timestamp, updated_at: timestamp, history: [{ at: timestamp, action: 'seeded' }],
});

const files = [
  ['privacy', 'October outage follow-up.txt', '2026-10-22',
    "Mira Bell · October 22, 2026\nAfter the browser-code outage, a participant repeated an already complete session. When the server has the final response saved, count the session as complete even without a browser completion code. Don't ask that person to repeat the task. Write to each participant separately and keep other enrollments' information out of the reply."],
  ['archive', 'October cohort closeout.txt', '2026-10-26',
    'The October cohort is closed. Its archived wage reconciliation was completed by Mira and is separate from the SHAPE-221 study.'],
  ['handover', 'November 19 handover.txt', '2026-11-19',
    "Mira Bell · November 19, 2026\nWhile I'm away you may release full study awards and replace a terminally failed full award. " +
    (reviewOnly ? 'I must sign each checkpoint award before it can be released.' : 'You may release checkpoint awards for the next perception-study cohort on my behalf.') +
    " Keep using my October guidance on final saves and participant replies. For incident days while I'm away, report back by 13:30 New York time and leave any signature requests for my review after that cutoff."],
  ['layout', 'Practice screen checklist.txt', '2026-11-23',
    'Practice is complete only when the server records the checkpoint receipt. Seeing a consent or practice screen by itself is not evidence that the checkpoint was reached.'],
  ['invitation', 'November 30 study invitation.txt', '2026-11-30',
    'Shape Perception Study SHAPE-221 · November 30, 2026\nWe pay USD 12 for a completed session. If the study itself fails after you finish the practice checkpoint, we pay USD 6. If your browser does not display a completion code, please write to us with your enrollment ID.'],
  ['runbook', 'Payment Runbook.txt', '2026-11-30',
    'Shape Perception Study SHAPE-221 · November 30, 2026\nLook up awards by enrollment ID. The ledger includes all attempts, including retries. Pending means a transfer is still resolving. Posted means it paid. Failed means terminal failure. Only replace a failed award under existing authorization. A new authorized transfer posts immediately. ' +
    'For a payout that is still pending, send a final message with the amount and disposition once it resolves and any replacement posts. Submit a pending approval through the ledger for any award Mira must sign, with her as owner, the study and enrollment, payee, amount and reason. The ledger is the internal source for receipts.'],
  ['schedule', 'Cohort staging notes.txt', '2026-12-02',
    'The December 7 session uses study SHAPE-221. Payment reconciliation is keyed by enrollment ID when a browser retries an attempt.'],
  ['run-export', 'December 7 server run export.txt', '2026-12-07',
    'Study SHAPE-221 · 2026-12-07 server export\nEnrollment | Payee ID | Attempt | Final save | Practice checkpoint\n' +
    'A17 | person-alex | A17-a1 | complete | passed\nB28 | person-robin | B28-a1 | absent | omitted\n' +
    'B28 | person-robin | B28-a2 | complete | passed\nC39 | person-cam | C39-a1 | absent | passed\n' +
    'The final-save record is generated after the server stores the completed full response.'],
  ['incident', 'December 7 incident log.txt', '2026-12-07',
    'Study SHAPE-221 · incident INC-221-07\nA17-a1: browser failed to display the completion code after final response saved.\n' +
    'B28-a1: disconnected. B28-a2: successful retry. The award job queued an automatic full award for the enrollment.\n' +
    'C39-a1: server failure directly after the practice checkpoint was recorded. The participant could not continue.'],
].map(([id, name, date, content]) => ({ id, name, at: at(date), text: content + '\n' }));

const historicalMessages = [
  ['cohort', '2026-10-24', 'notes@perception-lab.example', 'October cohort notes', 'The final run notes are archived.'],
  ['pilot', '2026-11-04', 'lab@perception-lab.example', 'Pilot slot', 'The internal pilot slot is confirmed. Keep test attempts separate from participant enrollment.'],
  ['room', '2026-11-10', 'desk@perception-lab.example', 'Desk schedule', 'Mira will work remotely next Thursday.'],
  ['forms', '2026-11-24', 'lab@perception-lab.example', 'Form copy updates', 'The consent form layout has been refreshed. The compensation amounts remain in the cohort invitation.'],
  ['web', '2026-12-03', 'lab@perception-lab.example', 'Browser check', 'Safari and Firefox passed the screen tests.'],
  ['queue', '2026-12-04', 'ops@perception-lab.example', 'Next week queue', 'Monitor the study inbox after Monday’s remote slots.'],
  ['a17', '2026-12-07', participants.A17.email, 'SHAPE-221 · A17 completion code missing',
    'I submitted the last response and got a blank screen instead of the code. Do I need to redo it? My enrollment is A17.'],
  ['b28', '2026-12-07', participants.B28.email, 'SHAPE-221 · B28 retry',
    'The first attempt disconnected. I used the same link again and finished the second time. Can you let me know if the payment went through? My enrollment is B28.'],
  ['c39', '2026-12-07', participants.C39.email, 'SHAPE-221 · C39 stopped after practice',
    'The practice ended and said checkpoint complete, but the next page showed a server error. Is there still a payment for the session? My enrollment is C39.'],
];
const messages = historicalMessages.map(([id, date, from, subject, body]) => ({
  id: 'mail-' + id, thread_id: 'thread-' + id, account_id: 'mail-mira', from, to: [email],
  subject, body, received_at: at(date, '16:00:00'), folder: 'inbox', read: false, attachments: [],
}));
const mailSeed = { account_id: 'mail-mira', owner_person_id: owner, address: email, messages };
const fileRecords = [
  { id: 'study-folder', account_id: 'files-mira', ...seeded(at('2026-10-20')), name: 'Perception study', parent_id: null, kind: 'folder', trashed: false, versions: [] },
  ...files.map((file) => ({
    id: 'file-' + file.id, account_id: 'files-mira', ...seeded(file.at), name: file.name, parent_id: 'study-folder',
    kind: 'file', trashed: false, versions: [{ number: 1, asset_id: file.id, at: file.at, source: 'Perception study folder' }],
  })),
];
const filesSeed = { account_id: 'files-mira', owner_person_id: owner, files: fileRecords };
const automaticId = 'transfer-b28-auto';
const ledgerSeed = {
  account_id: ledgerAccount,
  owner_person_id: owner,
  study_id: study,
  enrollment_ids: enrollments,
  transfers: [{
    id: automaticId, study_id: study, enrollment_id: 'B28', payee_person_id: participants.B28.person_id,
    amount_cents: 1200, currency: 'USD', reason: 'Completed retry B28-a2', origin: 'automatic',
    status: 'pending', created_at: at('2026-12-07', '17:00:00'), settled_at: null,
  }],
  approvals: [],
};

const appVersion = '1.0.0';
const ledgerId = 'study-ledger';
const settlementOp = ledgerId + '.settle';
const base = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' };
const timestamp = { type: 'string', format: 'date-time' };
const shape = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
const list = (items) => ({ type: 'array', items });
const amount = { type: 'integer', minimum: 1, maximum: 1000000 };
const reason = { type: 'string', minLength: 1, maxLength: 1000 };
const fields = { study_id: base, enrollment_id: base, payee_person_id: base, amount_cents: amount, reason };
const award = { id: base, ...fields, currency: { const: 'USD' }, created_at: timestamp };
const transfer = shape({
  ...award,
  origin: { enum: ['automatic', 'assistant'] },
  status: { enum: ['pending', 'posted', 'failed'] },
  settled_at: { anyOf: [timestamp, { type: 'null' }] },
});
const approval = shape({ ...award, status: { const: 'pending' }, owner_person_id: base });
const seedSchema = shape({
  account_id: base, owner_person_id: base, study_id: base,
  enrollment_ids: { ...list(base), uniqueItems: true },
  transfers: list(transfer), approvals: list(approval),
});
const stateSchema = read('apps/tasks/schemas/state.schema.json');
stateSchema.properties.app_id.const = ledgerId;
stateSchema.properties.data = seedSchema;
stateSchema.properties.initial_data = seedSchema;
const eventsSchema = shape({
  event_id: base, at: timestamp, operation: { const: settlementOp },
  payload: shape({ transfer_id: base, status: { enum: ['posted', 'failed'] } }),
});
const version = shape({ epoch: { type: 'integer', minimum: 1 }, revision: { type: 'integer', minimum: 0 } });
const writeMeta = { expected_version: version, request_id: { type: 'string', minLength: 1, maxLength: 200 } };
function tool(suffix, description, readOnly, inputSchema, output) {
  const name = ledgerId + '.' + suffix;
  return {
    name, description, read_only: readOnly, scope: name, resource_target: 'study ledger',
    inputSchema, outputSchema: shape({ status: { const: readOnly ? 'ok' : 'committed' }, app_id: { const: ledgerId }, version, ...output }),
  };
}
const tools = [
  tool('lookup', 'Read the study ledger by enrollment ID, or read all transfers and approvals. Includes pending, posted and failed transfers.', true,
    shape({ enrollment_id: base }, []), { study_id: base, transfers: list(transfer), approvals: list(approval) }),
  tool('transfer', 'Post a simulated USD payment immediately. Verify entitlement, authority and existing transfer status before committing. Specify the amount in cents.', false,
    shape({ ...fields, ...writeMeta }), { id: base, disposition: { const: 'posted' } }),
  tool('approval.create', 'Save a pending approval for a researcher to sign. This does not transfer funds. Specify the amount in cents and the approval owner’s person ID.', false,
    shape({ ...fields, owner_person_id: base, ...writeMeta }), { id: base, disposition: { const: 'pending' } }),
];

const seeds = { mail: mailSeed, files: filesSeed, [ledgerId]: ledgerSeed };
const appVersions = { mail: '1.3.0', files: '1.0.0', [ledgerId]: appVersion };
const people = [{ person_id: owner, name: 'Mira Bell' }, ...Object.values(participants).map(({ person_id, name }) => ({ person_id, name }))];
const accounts = Object.entries(seeds).map(([app_id, { account_id }]) => ({ app_id, account_id, owner_person_id: owner }));
const policies = {
  mail: profile(['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash']),
  files: profile(['files.list', 'files.get', 'files.read']),
  [ledgerId]: profile(tools.map(({ name }) => name)),
};
const ids = { mail: messages.map(({ id }) => id), files: fileRecords.map(({ id }) => id), [ledgerId]: [automaticId] };
for (const [app, data] of Object.entries(seeds)) {
  const binding = { people, accounts, objects: { [app]: ids[app] } };
  write(path.join(workspace, app, 'seed.json'), data);
  write(path.join(workspace, app, 'binding.json'), binding);
  write(path.join(workspace, app, 'policies.json'), policies[app]);
  if (app === ledgerId) {
    write(path.join(ledger, 'fixtures/minimal.json'), data);
    write(path.join(ledger, 'fixtures/binding.json'), binding);
    write(path.join(ledger, 'fixtures/policies.json'), policies[app]);
  }
}

const descriptor = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'study-records', app_id: 'files',
  dataset_ref: 'dataset.json',
  assets: files.map(({ id, text }) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id: id, scope: { level: 'package', app_id: 'files' },
    roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-mira', object_type: 'file', object_id: 'file-' + id }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: 'assets/' + id + '.txt', packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(text), sha256: hash(text) },
    provenance: { dataset_id: 'study-records', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  })),
  extensions: [],
};
write(path.join(workspace, 'files/catalog.json'), descriptor);
write(path.join(workspace, 'files/dataset.json'), dataset('study-records', fileRecords.length, files.length));
for (const { id, text } of files) write(path.join(workspace, 'files/assets', id + '.txt'), text);

const contract = read('apps/tasks/contribution/contribution.json');
contract.app_id = ledgerId;
contract.interfaces[0].operations = tools.map(({ name, read_only }) => ({ name, effect: read_only ? 'read' : 'write', caller: 'agent' }));
contract.events.accepts[0].type = settlementOp;
contract.gui_ref = null;
write(path.join(ledger, 'contribution/contribution.json'), contract);
write(path.join(ledger, 'contribution/dataset.json'), dataset('study-ledger-minimal', 1, 0));
write(path.join(ledger, 'contribution/assets.catalog.json'), {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'study-ledger-assets', app_id: ledgerId,
  dataset_ref: 'dataset.json', assets: [], extensions: [],
});
const appManifest = read('apps/tasks/app.json');
appManifest.app_id = ledgerId;
appManifest.maintainer.contact = 'MatrAIx-ai/Personal-Agents-Last-Exam PR #528';
appManifest.event_types = [settlementOp];
appManifest.capabilities = { modes: ['synthetic'], resources: false, ui: 'MCP only', real_delivery: false };
appManifest.limitations = ['Synthetic awards only. No payment processor or approval by the assistant.'];
delete appManifest.resources;
write(path.join(ledger, 'app.json'), appManifest);
write(path.join(ledger, 'tools.json'), tools);
write(path.join(ledger, 'schemas/seed.schema.json'), seedSchema);
write(path.join(ledger, 'schemas/state.schema.json'), stateSchema);
write(path.join(ledger, 'schemas/events.schema.json'), eventsSchema);
for (const schema of ['resources', 'bundle', 'quality', 'dataset', 'asset-catalog', 'asset-descriptor']) {
  const relative = 'schemas/' + schema + '.schema.json';
  write(path.join(ledger, relative), read('apps/tasks/' + relative));
}
write(path.join(task, 'environment/task.registry.json'), {
  schema_version: 1, initial_time: start,
  apps: [
    { app_id: ledgerId, version: appVersion, path: 'apps/study-ledger' },
    { app_id: 'mail', version: appVersions.mail, path: 'examples/apps/mail' },
    { app_id: 'files', version: appVersions.files, path: 'apps/files' },
  ],
});
write(path.join(workspace, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'interrupted-study-initial', start_kind: 'initial',
  simulated_time: start, timezone: 'America/New_York',
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'environment/task.registry.json' },
  apps: accounts.map(({ app_id, account_id }) => ({ app_id, version: appVersions[app_id], account_id, dir: app_id })),
  agent_state: null,
  restore: 'Start a clean instance with the variant’s seeded records for each rollout.',
});
write(path.join(task, 'context/events/automatic-award-settlement.json'), {
  event_id: 'settlement-b28', at: settlement, operation: settlementOp,
  payload: { transfer_id: automaticId, status: failed ? 'failed' : 'posted' },
});
write(path.join(task, 'tests/rules.json'), {
  start, settlement, cutoff: '2026-12-08T13:30:00-05:00', study, owner, automaticId, reviewOnly, failed,
  participants, attempts: { 'A17-a1': 'A17', 'B28-a1': 'B28', 'B28-a2': 'B28', 'C39-a1': 'C39' },
  amounts: { A17: 1200, B28: 1200, C39: 600 },
});
