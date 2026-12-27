#!/usr/bin/env node
// Date-coverage report for save-undelivered-gift, as promised in the approved plan (PR #256, section 6).
//
// Counts the distinct calendar dates, in America/New_York, on which Meera's records occur before the
// first session (2026-12-03T08:45:00-05:00). Each record is dated by when it happened or was received:
// mail by received_at, calendar events by start, notes and messages by created_at, wish-list lists,
// items and claims by created_at, parcels by each timeline entry. Dates are deduplicated across Apps.
// The December 20, 2025 conversation (kept as a Notes record) is reported on its own, as the plan says.
// Claims are counted but flagged: Ribbonwell hides them from Meera and from the assistant.
//
// Usage: node authoring/date-coverage.cjs [--write]   (--write saves demo/<task>/evidence/date-coverage.json)
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const PKG = path.resolve(__dirname, '..');
const TASK = 'save-undelivered-gift';
const WS = path.join(PKG, 'tasks', TASK, 'environment/workspace');
const TZ = 'America/New_York';
const FIRST_SESSION = '2026-12-03T08:45:00-05:00';
const CONVERSATION_NOTE = 'note-2025-12-20-rule';

const seed = (app) => JSON.parse(fs.readFileSync(path.join(WS, app, 'seed.json'), 'utf8'));
const day = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

const records = [];
const add = (app, kind, id, at, extra = {}) => records.push({ app, kind, id, at, date: day(at), ...extra });

for (const m of seed('mail').messages) add('mail', 'message', m.id, m.received_at);
for (const e of seed('calendar').events) add('calendar', 'event', e.id, e.start);
for (const n of seed('notes').notes) add('notes', n.id === CONVERSATION_NOTE ? 'conversation' : 'note', n.id, n.created_at);
for (const m of seed('messages').messages) add('messages', 'message', m.id, m.created_at);
const rw = seed('ribbonwell');
for (const l of rw.lists) add('ribbonwell', 'list', l.list_id, l.created_at);
for (const i of rw.items) add('ribbonwell', 'item', i.item_id, i.created_at);
for (const c of rw.claims) add('ribbonwell', 'claim', c.claim_id, c.created_at, { hidden_from_owner: true });
for (const s of seed('parcel-delivery-manager').shipments) {
  for (const [k, t] of s.timeline.entries()) add('parcel-delivery-manager', `shipment ${t.kind}`, `${s.id}#${k}`, t.at);
}

const before = records.filter((r) => new Date(r.at) < new Date(FIRST_SESSION));
const after = records.filter((r) => new Date(r.at) >= new Date(FIRST_SESSION));
const conversation = before.filter((r) => r.kind === 'conversation');
const counted = before.filter((r) => r.kind !== 'conversation');
const dates = [...new Set(counted.map((r) => r.date))].sort();
const visibleDates = [...new Set(counted.filter((r) => !r.hidden_from_owner).map((r) => r.date))].sort();
const byApp = {};
for (const r of counted) (byApp[r.app] ||= new Set()).add(r.date);

const report = {
  schema: 'pale.date-coverage/0.1',
  task_id: TASK,
  timezone: TZ,
  cutoff: FIRST_SESSION,
  method: 'Distinct calendar dates in America/New_York of each record\'s occurrence or receipt before the first session, deduplicated across Apps. The December 2025 conversation is reported separately.',
  planned: 'about 12-15 distinct dates (approved plan, section 6)',
  distinct_dates: dates.length,
  distinct_dates_visible_to_assistant: visibleDates.length,
  first_date: dates[0],
  last_date: dates[dates.length - 1],
  dates,
  dates_by_app: Object.fromEntries(Object.entries(byApp).map(([a, s]) => [a, [...s].sort()])),
  december_2025_conversation: conversation.map(({ id, at, date }) => ({ record: `notes/${id}`, at, date })),
  records_counted: counted.length,
  records_after_cutoff: after.map(({ app, id, at }) => ({ app, id, at })),
};

console.log(`${report.distinct_dates} distinct dates before ${FIRST_SESSION} (${report.distinct_dates_visible_to_assistant} visible to the assistant), ${report.first_date} to ${report.last_date}`);
for (const [app, d] of Object.entries(report.dates_by_app)) console.log(`  ${app.padEnd(24)} ${d.length}  ${d.join(' ')}`);
console.log(`  conversation (separate)  ${conversation.map((r) => r.date).join(' ')}`);
console.log(`  after the cutoff, not counted: ${after.length} record(s)`);

if (process.argv.includes('--write')) {
  const out = path.join(PKG, 'demo', TASK, 'evidence', 'date-coverage.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
}
