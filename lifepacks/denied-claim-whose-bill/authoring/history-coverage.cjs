#!/usr/bin/env node
'use strict';
// Counts the distinct calendar dates of the task's history before the session, as docs/submission-evidence.md
// section 4 and Section 6 of the proposal ask: a day sheet on each clinic day it records (its entries, not the time the
// file was saved), a note on the days it was written and last changed, a text on the day it was sent, a task on the days
// it was added and marked done, and the Corvane portal's records on their own days. One date per record field, as an
// America/Phoenix calendar date (UTC-07:00 all year); a date counts once however many records fall on it. Records at or
// after the session are excluded.
//   node authoring/history-coverage.cjs [--out file.json]      reads the seeds in the task workspace
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SESSION_AT = '2026-12-03T08:20:00-07:00';
const localDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : new Date(Date.parse(value) - 7 * 3600 * 1000).toISOString().slice(0, 10);
const toMs = (value) => Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00-07:00` : value);

function count({filesText, messages, notes, tasks, portal}) {
  const records = [];
  const add = (source, id, field, value) => { if (value && toMs(value) < Date.parse(SESSION_AT)) records.push({source, id, field, date: localDate(value)}); };
  for (const text of filesText) for (const m of text.matchAll(/^(?:Monday|Tuesday|Wednesday|Thursday|Friday) (\d\d)\/(\d\d)\/(\d{4}), \d\d:\d\d\./gm)) add('files', 'day sheet entry', 'clinic day', `${m[3]}-${m[1]}-${m[2]}`);
  for (const m of messages.messages) add('messages', m.id, 'sent_at', m.sent_at);
  for (const n of notes.notes) { add('notes', n.id, 'created_at', n.created_at); add('notes', n.id, 'updated_at', n.updated_at); }
  for (const t of tasks.tasks) { add('tasks', t.id, 'created_at', t.created_at); add('tasks', t.id, 'completed_at', t.completed_at); }
  for (const s of portal.services) add('corvane-provider', s.id, 'services[].date', s.date);
  for (const c of portal.claims) {
    add('corvane-provider', c.id, 'claims[].date_of_service', c.date_of_service);
    add('corvane-provider', c.id, 'claims[].submitted_at', c.submitted_at);
    add('corvane-provider', c.id, 'claims[].processed_at', c.processed_at);
  }
  for (const e of portal.estimates) { add('corvane-provider', e.id, 'estimates[].requested_at', e.requested_at); add('corvane-provider', e.id, 'estimates[].decided_at', e.decided_at); }
  for (const t of portal.threads) t.messages.forEach((m, i) => add('corvane-provider', `${t.id} #${i + 1}`, 'threads[].messages[].at', m.at));
  for (const n of portal.notices) add('corvane-provider', n.id, 'notices[].posted_at', n.posted_at);
  const distinct = (list) => [...new Set(list.map(r => r.date))].sort();
  const all = distinct(records);
  const by_source = Object.fromEntries(['files', 'messages', 'notes', 'tasks', 'corvane-provider'].map(source => {
    const dates = distinct(records.filter(r => r.source === source));
    return [source, {records: records.filter(r => r.source === source).length, distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1)}];
  }));
  const by_month = {};
  for (const date of all) by_month[date.slice(0, 7)] = (by_month[date.slice(0, 7)] || 0) + 1;
  return {schema: 'denied-claim-history-coverage/1.0', time_zone: 'America/Phoenix', session: SESSION_AT,
    method: 'One date per record field, as an America/Phoenix calendar date; each date counts once. A day sheet counts on each clinic day it records; the times at which files were saved are not counted. Records at or after the session are excluded. The Corvane Environment dataset is not loaded.',
    by_source, global: {records: records.length, distinct_dates: all.length, earliest: all[0], latest: all.at(-1)}, distinct_dates_by_month: by_month};
}

if (require.main === module) {
  const ws = path.resolve(__dirname, '../tasks/denied-claim-whose-bill/environment/workspace');
  const read = (app) => JSON.parse(fs.readFileSync(path.join(ws, app, 'seed.json'), 'utf8'));
  const assets = path.join(ws, 'files/assets');
  const sheets = fs.readdirSync(assets).filter(f => /^day-/.test(f)).sort();
  const report = count({filesText: sheets.map(f => fs.readFileSync(path.join(assets, f), 'utf8')),
    messages: read('messages'), notes: read('notes'), tasks: read('tasks'), portal: read('corvane-provider')});
  const sources = [...['messages', 'notes', 'tasks', 'corvane-provider'].map(app => `${app}/seed.json`), ...sheets.map(f => `files/assets/${f}`)];
  report.source_sha256 = Object.fromEntries(sources.map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(ws, f))).digest('hex')]));
  const text = JSON.stringify(report, null, 2) + '\n';
  const out = process.argv.indexOf('--out');
  if (out > 0) fs.writeFileSync(path.resolve(process.argv[out + 1]), text);
  process.stdout.write(text);
}
module.exports = {count};
