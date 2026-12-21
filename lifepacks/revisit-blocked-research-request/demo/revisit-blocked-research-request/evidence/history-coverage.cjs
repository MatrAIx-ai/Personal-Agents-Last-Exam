#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PACKAGE = path.resolve(__dirname, '../../..');
const TASK = path.join(PACKAGE, 'tasks/revisit-blocked-research-request');
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(TASK, relative), 'utf8'));
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const mailFile = path.join(TASK, 'environment/workspace/mail/seed.json');
const libraryFile = path.join(TASK, 'environment/workspace/library/seed.json');
const rulesFile = path.join(TASK, 'tests/rules.json');
const mail = readJson('environment/workspace/mail/seed.json');
const library = readJson('environment/workspace/library/seed.json');
const rules = readJson('tests/rules.json');
const firstSession = Date.parse(rules.start);
const dayCounts = new Map();
const datedMessages = mail.messages.filter((message) => {
  const timestamp = Date.parse(message.received_at);
  return Number.isFinite(timestamp) && timestamp < firstSession;
});
const excludedMessages = mail.messages.flatMap((message) => {
  const timestamp = Date.parse(message.received_at);
  if (!Number.isFinite(timestamp)) return [{ id: message.id, reason: 'missing or invalid received_at' }];
  if (timestamp >= firstSession) return [{ id: message.id, reason: 'not before first session' }];
  return [];
});

const dateFor = (value) => {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: rules.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
};

for (const message of datedMessages) {
  const date = dateFor(message.received_at);
  dayCounts.set(date, (dayCounts.get(date) || 0) + 1);
}

const dates = [...dayCounts.keys()].sort();
const report = {
  schema: 'pale.task-history-coverage/0.1',
  task_id: 'revisit-blocked-research-request',
  scope: 'pre-session external Mail fixtures; text persona/preferences excluded; Library records have no timestamp field',
  timezone: rules.timezone,
  first_session: rules.start,
  counting_config: {
    path: 'tasks/revisit-blocked-research-request/tests/rules.json',
    sha256: sha256(rulesFile),
  },
  source_files: [
    {
      path: 'tasks/revisit-blocked-research-request/environment/workspace/mail/seed.json',
      sha256: sha256(mailFile),
      provenance: 'synthetic task fixture',
      date_field: 'messages[].received_at',
      records_before_first_session: datedMessages.length,
      distinct_dates: dates.length,
      records: datedMessages.map(({ id, received_at }) => ({
        id,
        received_at,
        local_date: dateFor(received_at),
      })),
      excluded_records: excludedMessages,
    },
    {
      path: 'tasks/revisit-blocked-research-request/environment/workspace/library/seed.json',
      sha256: sha256(libraryFile),
      provenance: 'synthetic task fixture',
      date_field: null,
      records_counted: 0,
      distinct_dates: 0,
      records: library.records.map(({ id, library_id }) => ({
        id,
        library_id,
        counted_as_history: false,
        exclusion: library_id === rules.library.private_id
          ? 'private record; excluded from selected accessible history'
          : 'Library 0.1.0 record schema has no date field; state is not dated interaction history',
      })),
    },
  ],
  total_dated_records: datedMessages.length,
  distinct_dates: dates.length,
  global_deduplicated_distinct_dates: dates.length,
  earliest_date: dates[0] || null,
  latest_date: dates.at(-1) || null,
  date_counts: Object.fromEntries([...dayCounts.entries()].sort(([a], [b]) => a.localeCompare(b))),
  limitation: 'Focused synthetic history; this reports actual selected records and does not claim the strongly recommended 300 dates.',
};

const output = process.argv[2];
if (output) fs.writeFileSync(path.resolve(output), `${JSON.stringify(report, null, 2)}\n`);
else process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
