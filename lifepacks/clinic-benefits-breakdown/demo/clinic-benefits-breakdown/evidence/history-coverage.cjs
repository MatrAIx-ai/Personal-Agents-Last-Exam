#!/usr/bin/env node
'use strict';
// Counts the distinct calendar dates of the task's history before the first session, as
// docs/submission-evidence.md section 4 asks. Reads the seeds actually loaded into the Apps.
// Usage: node history-coverage.cjs [--out history-coverage.json]
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '../../..');
const WORKSPACE = path.join(PACKAGE, 'tasks/clinic-benefits-breakdown/environment/workspace');
const FIRST_SESSION = '2026-11-02T08:10:00-07:00';
const TIME_ZONE = 'America/Phoenix'; // UTC-07:00 all year, no daylight saving time

// Every timestamp in the seeds carries the -07:00 offset; date-only fields are Tucson calendar dates.
const localDate = (value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`invalid date ${value}`);
  return new Date(ms - 7 * 3600 * 1000).toISOString().slice(0, 10);
};
const toMs = (value) => Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00-07:00` : value);
const beforeSession = (value) => toMs(value) < Date.parse(FIRST_SESSION);

const read = (app) => {
  const file = path.join(WORKSPACE, app, 'seed.json');
  const bytes = fs.readFileSync(file);
  return {seed: JSON.parse(bytes), source: {file: path.relative(PACKAGE, file), sha256: crypto.createHash('sha256').update(bytes).digest('hex')}};
};
const files = read('files');
const messages = read('messages');
const portal = read('corvane-provider');

const records = [];
const add = (source, id, field, value) => { if (value && beforeSession(value)) records.push({source, id, field, date: localDate(value)}); };
for (const file of files.seed.files) {
  for (const version of file.versions) add('files', `${file.id} v${version.number}`, 'versions[].at', version.at);
}
for (const message of messages.seed.messages) add('messages', message.id, 'sent_at', message.sent_at);
for (const service of portal.seed.services) add('corvane-provider', service.id, 'services[].date', service.date);
for (const claim of portal.seed.claims) {
  add('corvane-provider', claim.id, 'claims[].date_of_service', claim.date_of_service);
  add('corvane-provider', claim.id, 'claims[].submitted_at', claim.submitted_at);
  add('corvane-provider', claim.id, 'claims[].processed_at', claim.processed_at);
}
for (const estimate of portal.seed.estimates) add('corvane-provider', estimate.id, 'estimates[].requested_at', estimate.requested_at);
for (const thread of portal.seed.threads) thread.messages.forEach((message, i) => add('corvane-provider', `${thread.id} #${i + 1}`, 'threads[].messages[].at', message.at));
for (const notice of portal.seed.notices) add('corvane-provider', notice.id, 'notices[].posted_at', notice.posted_at);

const distinct = (list) => [...new Set(list.map(r => r.date))].sort();
const all = distinct(records);
const bySource = Object.fromEntries(['files', 'messages', 'corvane-provider'].map(source => {
  const dates = distinct(records.filter(r => r.source === source));
  return [source, {records: records.filter(r => r.source === source).length, distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1)}];
}));
const byMonth = {};
for (const date of all) byMonth[date.slice(0, 7)] = (byMonth[date.slice(0, 7)] || 0) + 1;
const report = {
  schema: 'clinic-benefits-history-coverage/1.0',
  scope: 'Task history before the first session: Files, Messages and the task-owned Corvane portal seed. The Corvane Environment dataset is not loaded.',
  time_zone: TIME_ZONE,
  first_session: FIRST_SESSION,
  method: 'One date per record field, converted to the Tucson calendar date; a date counts once however many records fall on it. Records at or after the first session are excluded.',
  sources: [files.source, messages.source, portal.source],
  by_source: bySource,
  global: {records: records.length, distinct_dates: all.length, earliest: all[0], latest: all.at(-1)},
  distinct_dates_by_month: byMonth,
};
const outIndex = process.argv.indexOf('--out');
const text = JSON.stringify(report, null, 2) + '\n';
if (outIndex > 0) fs.writeFileSync(path.resolve(process.argv[outIndex + 1]), text);
process.stdout.write(text);
