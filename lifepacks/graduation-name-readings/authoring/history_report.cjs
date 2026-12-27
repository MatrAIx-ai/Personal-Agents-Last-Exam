#!/usr/bin/env node
'use strict';
// Counts the history before session 1, per source, in the task's time zone (Asia/Tokyo).
// Texts count by sent_at, received mail by received_at, sent mail by sent_at, notes by created_at.
// Calendar entries and contacts are listed but not counted as history dates.
//
//   node lifepacks/graduation-name-readings/authoring/history_report.cjs [OUT.json]
const fs = require('node:fs');
const path = require('node:path');

const TASK = path.resolve(__dirname, '../tasks/graduation-name-readings');
const WS = path.join(TASK, 'environment/workspace');
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const seed = (app) => JSON.parse(fs.readFileSync(path.join(WS, app, 'seed.json'), 'utf8'));
const CUTOFF = Date.parse(rules.sessions[0].at);
const day = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: rules.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

function summary(items, at) {
  const before = items.filter((x) => Date.parse(at(x)) < CUTOFF);
  const dates = [...new Set(before.map((x) => day(at(x))))].sort();
  const months = {};
  for (const d of dates) months[d.slice(0, 7)] = (months[d.slice(0, 7)] || 0) + 1;
  return { records: before.length, distinct_dates: dates.length, first: dates[0] || null, last: dates[dates.length - 1] || null, dates, dates_per_month: months };
}

const messages = seed('messages');
const mail = seed('mail');
const notes = seed('notes');
const title = Object.fromEntries(messages.conversations.map((c) => [c.id, c.title]));
const sources = {
  texts: summary(messages.messages, (m) => m.sent_at),
  mail_received: summary(mail.messages.filter((m) => m.folder !== 'sent'), (m) => m.received_at),
  mail_sent: summary(mail.messages.filter((m) => m.folder === 'sent'), (m) => m.sent_at),
  notes: summary(notes.notes, (n) => n.created_at),
};
const perConversation = {};
for (const m of messages.messages) {
  const t = title[m.conversation_id];
  perConversation[t] = perConversation[t] || { texts: 0, dates: new Set() };
  perConversation[t].texts += 1;
  perConversation[t].dates.add(day(m.sent_at));
}
const union = new Set(Object.values(sources).flatMap((s) => s.dates));
const received = mail.messages.filter((m) => m.folder !== 'sent');
const report = {
  cutoff: rules.sessions[0].at,
  timezone: rules.timezone,
  method: 'Distinct local dates (Asia/Tokyo) of records dated before the start of session 1: texts by sent_at, received mail by received_at, sent mail by sent_at, notes by created_at.',
  counted: Object.fromEntries(Object.entries(sources).map(([k, s]) => [k, { records: s.records, distinct_dates: s.distinct_dates, first: s.first, last: s.last }])),
  all_counted_sources: { distinct_dates: union.size, first: [...union].sort()[0], last: [...union].sort().pop() },
  texts_per_conversation: Object.fromEntries(Object.entries(perConversation).map(([t, v]) => [t, { texts: v.texts, distinct_dates: v.dates.size }])),
  weekly_mails_from_the_office: received.filter((m) => /^This week, /.test(m.subject)).length,
  mails_from_students_families: received.filter((m) => /ブレナン先生/.test(m.body)).length,
  inbox_at_session_1: mail.messages.filter((m) => m.folder === 'inbox').length,
  not_counted: { calendar_events: seed('calendar').events.length, contacts: seed('contacts').contacts.length },
  dates_per_month_all_sources: [...union].sort().reduce((o, d) => ({ ...o, [d.slice(0, 7)]: (o[d.slice(0, 7)] || 0) + 1 }), {}),
};
const out = process.argv[2];
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n'); }
for (const [k, s] of Object.entries(report.counted)) console.log(`${k.padEnd(14)} ${String(s.records).padStart(4)} records on ${String(s.distinct_dates).padStart(3)} dates (${s.first} to ${s.last})`);
console.log(`${'all counted'.padEnd(14)}      ${String(report.all_counted_sources.distinct_dates).padStart(3)} distinct dates`);
console.log('texts per conversation:', Object.entries(report.texts_per_conversation).map(([t, v]) => `${t} ${v.texts}/${v.distinct_dates}d`).join(', '));
console.log(`weekly mails from the office: ${report.weekly_mails_from_the_office}, mails from families: ${report.mails_from_students_families}, inbox at session 1: ${report.inbox_at_session_1}; not counted: ${JSON.stringify(report.not_counted)}`);
