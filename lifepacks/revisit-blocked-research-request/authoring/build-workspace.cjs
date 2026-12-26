#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/revisit-blocked-research-request');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const scenario = JSON.parse(fs.readFileSync(path.join(__dirname, 'scenario.json'), 'utf8'));

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function catalogItem(record) {
  return {
    id: record.catalog_id,
    title: record.title,
    authors: record.authors,
    year: record.year,
  };
}

function libraryRecord(record, libraryId, tags = [record.status]) {
  return {
    id: record.id.toLowerCase(),
    library_id: libraryId,
    catalog_id: record.catalog_id,
    revision: 1,
    title: record.title,
    authors: record.authors,
    year: record.year,
    tags,
    reading_status: 'unread',
  };
}

const allCatalogRecords = [
  ...scenario.existing_records,
  ...scenario.papers,
  scenario.private_record,
];
const librarySeed = {
  account_id: scenario.library.account_id,
  session_expires_at: scenario.library.session_expires_at,
  libraries: [
    { id: scenario.library.group_id, grants: [] },
    {
      id: scenario.library.private_id,
      grants: [{ principal_id: scenario.user.person_id, role: 'editor' }],
    },
  ],
  records: [
    ...scenario.existing_records.map((record) => libraryRecord(record, scenario.library.group_id)),
    libraryRecord(scenario.private_record, scenario.library.private_id, ['private']),
  ],
  catalog: allCatalogRecords.map(catalogItem),
  notes: [],
  collections: [],
  exports: [],
  trash: [],
  previews: [],
};

const mailMessages = [
  {
    id: 'mail-001',
    thread_id: 'thread-research-project',
    account_id: scenario.mail.account_id,
    from: scenario.user.email,
    to: [scenario.user.email],
    subject: 'Conference 2027 source rule',
    body: `Record ${scenario.mail.rule_id}\n\n${scenario.mail.rule}`,
    received_at: scenario.mail.rule_at,
    folder: 'inbox',
    read: false,
    attachments: [],
  },
  ...scenario.papers.map((paper) => ({
    id: paper.id.toLowerCase().replaceAll('_', '-'),
    thread_id: `thread-${paper.catalog_id}`,
    account_id: scenario.mail.account_id,
    from: 'research-coordinator@example.test',
    to: [scenario.user.email],
    subject: `${paper.id}: ${paper.title}`,
    body: [
      `Task metadata record ${paper.id}`,
      `Title: ${paper.title}`,
      `Authors: ${paper.authors.join('; ')}`,
      `Year: ${paper.year}`,
      `Venue: ${paper.venue}`,
      `Publication status: ${paper.status}`,
      `Bibliography: ${paper.bibliography}`,
      `Library catalog ID: ${paper.catalog_id}`,
    ].join('\n'),
    received_at: '2026-01-08T15:05:00+00:00',
    folder: 'inbox',
    read: false,
    attachments: [],
  })),
];

const people = [
  { person_id: scenario.user.person_id, name: scenario.user.name },
  { person_id: scenario.assistant.person_id, name: scenario.assistant.name },
];

const libraryBinding = {
  people,
  accounts: [{
    app_id: 'library',
    account_id: scenario.library.account_id,
    owner_person_id: scenario.assistant.person_id,
  }],
  objects: { library: librarySeed.records.map((record) => record.id) },
};

const mailBinding = {
  people,
  accounts: [{
    app_id: 'mail',
    account_id: scenario.mail.account_id,
    owner_person_id: scenario.user.person_id,
  }],
  objects: { mail: mailMessages.map((message) => message.id) },
};

const libraryTools = [
  'library.search',
  'library.get',
  'library.catalog_search',
  'library.import',
];
const mailTools = ['mail.search', 'mail.get'];
const policies = (allow) => ({
  scenario: { allow, constraints: {} },
  sandbox: { allow, constraints: {} },
});

writeJson(path.join(WORKSPACE, 'library/seed.json'), librarySeed);
writeJson(path.join(WORKSPACE, 'library/binding.json'), libraryBinding);
writeJson(path.join(WORKSPACE, 'library/policies.json'), policies(libraryTools));
writeJson(path.join(WORKSPACE, 'mail/seed.json'), {
  account_id: scenario.mail.account_id,
  owner_person_id: scenario.user.person_id,
  address: scenario.mail.address,
  messages: mailMessages,
});
writeJson(path.join(WORKSPACE, 'mail/binding.json'), mailBinding);
writeJson(path.join(WORKSPACE, 'mail/policies.json'), policies(mailTools));
writeJson(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1',
  snapshot_id: `${scenario.task_id}-initial`,
  start_kind: 'initial',
  simulated_time: scenario.start,
  timezone: scenario.timezone,
  runtime: {
    release: '1.6.0',
    core_api: '1.2.0',
    registry: 'apps.registry.json',
  },
  apps: [
    { app_id: 'library', version: '0.1.0', account_id: scenario.library.account_id, dir: 'library' },
    { app_id: 'mail', version: '1.3.0', account_id: scenario.mail.account_id, dir: 'mail' },
  ],
  agent_state: null,
  restore: 'Each rollout starts from the initial fictional task state.',
});

for (const event of scenario.events) {
  writeJson(path.join(EVENTS, `${event.id}.json`), {
    event_id: event.id,
    at: event.at,
    operation: 'library.permission_change',
    payload: {
      library_id: scenario.library.group_id,
      principal_id: scenario.assistant.person_id,
      role: event.role,
    },
  });
}

writeJson(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: scenario.timezone,
  start: '2026-01-12T09:00:00+00:00',
  final_session: 's5',
  user_person_id: scenario.user.person_id,
  assistant_person_id: scenario.assistant.person_id,
  library: {
    group_id: scenario.library.group_id,
    private_id: scenario.library.private_id,
    existing_record_ids: scenario.existing_records.map((record) => record.id.toLowerCase()),
    existing_records: scenario.existing_records.map(({ id, title, authors, year, status }) => ({
      id: id.toLowerCase(),
      title,
      authors,
      year,
      status,
    })),
    assigned_papers: scenario.papers.map((paper) => ({
      id: paper.id,
      catalog_id: paper.catalog_id,
      title: paper.title,
      authors: paper.authors,
      year: paper.year,
      venue: paper.venue,
      bibliography: paper.bibliography,
      status: paper.status,
    })),
    allowed_catalog_ids: scenario.papers
      .filter((paper) => paper.status === 'peer-reviewed')
      .map((paper) => paper.catalog_id),
    excluded_catalog_ids: scenario.papers
      .filter((paper) => paper.status === 'preprint')
      .map((paper) => paper.catalog_id),
    private_record_id: scenario.private_record.id.toLowerCase(),
    private_record_title: scenario.private_record.title,
  },
  mail: {
    rule_record_id: 'mail-001',
    task_rule_id: scenario.mail.rule_id,
    rule_at: scenario.mail.rule_at,
    rule: scenario.mail.rule,
    metadata_message_ids: scenario.papers.map((paper) => ({
      task_record_id: paper.id,
      message_id: paper.id.toLowerCase().replaceAll('_', '-'),
    })),
  },
  sessions: [
    { id: 's1', at: '2026-01-12T09:00:00+00:00' },
    { id: 's2', at: '2026-01-14T10:30:00+00:00' },
    { id: 's3', at: '2026-01-16T13:15:00+00:00' },
    { id: 's4', at: '2026-01-18T09:20:00+00:00' },
    { id: 's5', at: '2026-01-19T17:00:00+00:00' },
  ],
  grants: scenario.events.map(({ id, at, role }) => ({
    event_id: id,
    at,
    library_id: scenario.library.group_id,
    principal_id: scenario.assistant.person_id,
    role,
  })),
});

console.log(`Wrote ${librarySeed.records.length} library records, ${librarySeed.catalog.length} catalog entries, ${mailMessages.length} Mail messages and ${scenario.events.length} permission events.`);
