#!/usr/bin/env node
'use strict';
// Counts the distinct calendar dates of the task's history before the session, as docs/submission-evidence.md section 4
// asks and Section 6 of the proposal plans. Reads the seeds that are loaded into the Apps; the workspace generator uses the same count.
//   node history-coverage.cjs [--out history-coverage.json]
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '../../..');
const WORKSPACE = path.join(PACKAGE, 'tasks/crown-estimate-after-root-canal/environment/workspace');
const FIRST_SESSION = '2026-10-09T08:30:00-07:00';
const TIME_ZONE = 'America/Phoenix'; // UTC-07:00 all year, no daylight saving time
const EXCLUDED = [
  'Tasks: the days on which tasks were added or marked done are not counted; the proposal names no date field for them.',
  'Estimates: the day a request was cancelled is not counted; an estimate counts on the days it was requested and answered.',
  'Any record dated on or after the session day.',
];

// Date-only fields are Phoenix calendar dates; timestamps are converted to one.
const localDate = (value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`invalid date ${value}`);
  return new Date(ms - 7 * 3600 * 1000).toISOString().slice(0, 10);
};

function coverage({files, messages, portal}) {
  const records = [];
  const add = (source, id, field, value) => {
    if (value && localDate(value) < FIRST_SESSION.slice(0, 10)) records.push({source, id, field, date: localDate(value)});
  };
  // A file counts on the day it was written, so a letter counts on the day Ximena wrote it, not on the appointment day in its name.
  for (const file of files.files) for (const version of file.versions) add('files', file.id, 'files[].versions[].at', version.at);
  for (const message of messages.messages) add('messages', message.id, 'messages[].sent_at', message.sent_at);
  for (const claim of portal.claims) for (const key of ['date_of_service', 'submitted_at', 'processed_at']) add('claims', claim.id, `claims[].${key}`, claim[key]);
  for (const estimate of portal.estimates) for (const key of ['requested_at', 'decided_at']) add('estimates', estimate.id, `estimates[].${key}`, estimate[key]);
  for (const service of portal.services) add('paid services', service.id, 'services[].date', service.date);
  for (const thread of portal.threads) for (const message of thread.messages) add('Provider Services messages', thread.id, 'threads[].messages[].at', message.at);
  for (const notice of portal.notices) add('portal notices', notice.id, 'notices[].posted_at', notice.posted_at);
  const distinct = (list) => [...new Set(list.map(r => r.date))].sort();
  const all = distinct(records);
  const summary = (list) => { const dates = distinct(list); return {records: new Set(list.map(r => r.id)).size, dated_fields: list.length, distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1)}; };
  const byMonth = {};
  for (const date of all) byMonth[date.slice(0, 7)] = (byMonth[date.slice(0, 7)] || 0) + 1;
  return {
    by_source: Object.fromEntries([...new Set(records.map(r => r.source))].map(source => {
      const list = records.filter(r => r.source === source);
      return [source, {date_fields: [...new Set(list.map(r => r.field))], ...summary(list)}];
    })),
    global: {dated_fields: records.length, distinct_dates: all.length, earliest: all[0], latest: all.at(-1)},
    distinct_dates_by_month: byMonth,
  };
}

function main() {
  const read = (app) => {
    const file = path.join(WORKSPACE, app, 'seed.json');
    const bytes = fs.readFileSync(file);
    return {seed: JSON.parse(bytes), source: {file: path.relative(PACKAGE, file), sha256: crypto.createHash('sha256').update(bytes).digest('hex')}};
  };
  const [files, messages, portal] = ['files', 'messages', 'corvane-provider'].map(read);
  const report = {
    schema: 'crown-estimate.history-coverage/1.0',
    scope: 'Task history before the session: Files, Messages and the Corvane portal seed written for this task. The Environment dataset is not loaded.',
    time_zone: TIME_ZONE, first_session: FIRST_SESSION,
    method: 'Every listed date field of every record, as a Phoenix calendar date. A date counts once however many records fall on it.',
    excluded: EXCLUDED,
    sources: [files.source, messages.source, portal.source],
    ...coverage({files: files.seed, messages: messages.seed, portal: portal.seed}),
  };
  const text = JSON.stringify(report, null, 2) + '\n';
  const at = process.argv.indexOf('--out');
  if (at > 0) fs.writeFileSync(path.resolve(process.argv[at + 1]), text);
  process.stdout.write(text);
}

module.exports = {coverage};
if (require.main === module) main();
