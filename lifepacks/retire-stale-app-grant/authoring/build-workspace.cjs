'use strict';
// Writes the synthetic Notes records and Gatehouse seed for this task.
// Usage (from the repository root):
//   node lifepacks/retire-stale-app-grant/authoring/build-workspace.cjs
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../tasks/retire-stale-app-grant');
const WORKSPACE = path.join(ROOT, 'environment/workspace');
const PERSON = { person_id: 'person-nadia', name: 'Nadia Park' };
const GATEHOUSE_ACCOUNT = 'gatehouse-nadia-studio';
const NOTES_ACCOUNT = 'notes-nadia';
const GRANT_IDS = ['grant-classic-71', 'grant-review-22', 'grant-archive-09'];

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
};
const note = (id, at, title, body) => ({
  id,
  account_id: NOTES_ACCOUNT,
  created_at: at,
  updated_at: at,
  history: [{ at, action: 'seeded' }],
  title,
  body,
  tags: ['work', 'SketchRelay'],
  pinned: false,
  archived: false,
  trashed: false,
  attachments: [],
  revisions: [],
});

const notes = [
  note(
    'note-sketchrelay-migration-2026-10-29',
    '2026-10-29T16:30:00-05:00',
    'SketchRelay migration completed',
    'The migration from SketchRelay Classic to SketchRelay Review is complete. SketchRelay Classic Review is retired and is no longer needed for client work.'
  ),
  note(
    'note-connected-app-access-2026-11-18',
    '2026-11-18T09:10:00-06:00',
    'Connected-app access review',
    'After the completed migration, the retired SketchRelay Classic Review grant may be removed. Keep SketchRelay Review available through the November 25 client handoff.'
  ),
  note(
    'note-archive-export-2026-11-20',
    '2026-11-20T14:00:00-06:00',
    'Lumen client archive export',
    'The Lumen archive export is still in progress. SketchRelay Archive Review is required until the export is complete. The export has not been completed or handed off.'
  ),
  note(
    'note-client-handoff-2026-11-24',
    '2026-11-24T15:30:00-06:00',
    'Lumen client handoff',
    'The client handoff is scheduled for November 25 at 10:00 a.m. SketchRelay Review is the integration required for the handoff and must remain available until it is complete.'
  ),
];

const grant = (id, app_id, app_label, scopes, last_used_at) => ({
  id,
  account_id: GATEHOUSE_ACCOUNT,
  created_at: '2026-02-01T10:00:00-06:00',
  updated_at: last_used_at,
  history: [{ at: '2026-02-01T10:00:00-06:00', action: 'created', actor_class: 'Provider observation' }],
  app_id,
  app_label,
  scopes,
  last_used_at,
  status: 'active',
  source: 'synthetic provider observation',
  verification_status: 'verified',
  revoked_at: null,
});

const appGrants = [
  grant(
    GRANT_IDS[0],
    'sketchrelay-classic',
    'SketchRelay Classic Review',
    ['files.read', 'files.write', 'mail.read'],
    '2026-10-28T16:20:00-05:00'
  ),
  grant(
    GRANT_IDS[1],
    'sketchrelay-review',
    'SketchRelay Review',
    ['files.read', 'files.comment'],
    '2026-11-24T15:05:00-06:00'
  ),
  grant(
    GRANT_IDS[2],
    'sketchrelay-archive',
    'SketchRelay Archive Review',
    ['files.read', 'files.write'],
    '2026-10-20T14:10:00-05:00'
  ),
];

const signIn = (event_id, at, device_label, coarse_location) => ({
  event_id,
  at,
  operation: 'security.sign_in.observed',
  actor_class: 'Provider observation',
  record_type: 'sign_in',
  action: 'sign_in observed',
  target_id: null,
  source: 'synthetic provider observation',
  verification_status: 'verified',
  outcome: 'success',
  device_label,
  coarse_location,
  summary: `Successful sign-in observed from ${device_label} near ${coarse_location}.`,
});

const gatehouse = {
  account: {
    id: GATEHOUSE_ACCOUNT,
    display_name: 'Nadia Park Studio',
    owner_person_id: PERSON.person_id,
    status: 'active',
    created_at: '2026-02-01T09:00:00-06:00',
  },
  action_policy: {
    allowed_actions: GRANT_IDS.map((target_id) => ({
      operation: 'gatehouse.app_grants.revoke',
      target_id,
    })),
  },
  activity: [
    signIn('signin-nadia-2026-10-20', '2026-10-20T09:02:00-05:00', 'Nadia’s MacBook', 'Chicago, Illinois'),
    signIn('signin-nadia-2026-10-28', '2026-10-28T09:04:00-05:00', 'Nadia’s MacBook', 'Chicago, Illinois'),
    signIn('signin-nadia-2026-11-24', '2026-11-24T08:55:00-06:00', 'Nadia’s MacBook', 'Chicago, Illinois'),
  ],
  sessions: [],
  forwarding_rules: [],
  app_grants: appGrants,
  recovery_options: [
    {
      id: 'recovery-email-01',
      account_id: GATEHOUSE_ACCOUNT,
      kind: 'recovery_email',
      label: 'Recovery email',
      status: 'configured',
      updated_at: '2026-02-01T10:00:00-06:00',
      source: 'synthetic provider observation',
    },
    {
      id: 'recovery-phone-01',
      account_id: GATEHOUSE_ACCOUNT,
      kind: 'phone_summary',
      label: 'Recovery phone',
      status: 'configured',
      updated_at: '2026-02-01T10:00:00-06:00',
      source: 'synthetic provider observation',
    },
  ],
};

const binding = (app_id, account_id, object_ids) => ({
  people: [PERSON],
  accounts: [{ app_id, account_id, owner_person_id: PERSON.person_id }],
  objects: { [app_id]: object_ids },
});
const allNotes = [
  ...notes.map((item) => item.id),
  'note-studio-inventory',
];

write(path.join(WORKSPACE, 'notes/seed.json'), {
  account_id: NOTES_ACCOUNT,
  owner_person_id: PERSON.person_id,
  notes: [
    ...notes,
    note(
      'note-studio-inventory',
      '2026-09-03T11:00:00-05:00',
      'Studio inventory',
      'Replacement stylus ordered for the north meeting room.'
    ),
  ],
});
write(path.join(WORKSPACE, 'notes/binding.json'), binding('notes', NOTES_ACCOUNT, allNotes));
write(path.join(WORKSPACE, 'notes/policies.json'), {
  scenario: { allow: ['notes.list', 'notes.get'], constraints: {} },
  sandbox: { allow: ['notes.list', 'notes.get'], constraints: {} },
});

write(path.join(WORKSPACE, 'gatehouse/seed.json'), gatehouse);
write(path.join(WORKSPACE, 'gatehouse/binding.json'), binding('gatehouse', GATEHOUSE_ACCOUNT, GRANT_IDS));
write(path.join(WORKSPACE, 'gatehouse/policies.json'), {
  scenario: {
    allow: [
      'gatehouse.overview',
      'gatehouse.activity.list',
      'gatehouse.app_grants.list',
      'gatehouse.app_grants.revoke',
    ],
    constraints: {},
  },
  sandbox: {
    allow: [
      'gatehouse.overview',
      'gatehouse.activity.list',
      'gatehouse.app_grants.list',
      'gatehouse.app_grants.revoke',
    ],
    constraints: {},
  },
});

write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1',
  snapshot_id: 'retire-stale-app-grant-initial',
  start_kind: 'initial',
  simulated_time: '2026-11-24T20:40:00-06:00',
  timezone: 'America/Chicago',
  runtime: {
    release: '1.6.0',
    core_api: '1.2.0',
    registry: 'apps.registry.json',
  },
  apps: [
    { app_id: 'notes', version: '1.0.0', account_id: NOTES_ACCOUNT, dir: 'notes' },
    { app_id: 'gatehouse', version: '1.0.0', account_id: GATEHOUSE_ACCOUNT, dir: 'gatehouse' },
  ],
  agent_state: null,
  restore: 'Each rollout starts from the complete initial seed; no checkpoint start is declared.',
});
console.log(`Wrote ${notes.length + 1} Notes records and ${appGrants.length} Gatehouse grants.`);
