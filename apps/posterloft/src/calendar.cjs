'use strict';
// The calendar export and the ledger behind it. agenda.export_ics is a read, so it cannot count how
// often an entry changed; every operation that can change the agenda calls track() around its work,
// and the ledger keeps, for each exported UID, a SEQUENCE that only ever rises.
const crypto = require('node:crypto');
const {GROUPINGS, MAX_SUMMARY, MAX_CALENDAR_ENTRIES} = require('./constants.cjs');
const {fail, at} = require('./util.cjs');
const {utc} = require('./time.cjs');
const P = require('./program.cjs');
const agenda = require('./agenda.cjs');
const ical = require('./ical.cjs');

const id = row => `${row.grouping}|${row.key}`;
function uid(data, grouping, key) {
  // Every character outside letters, digits, "_" and "-" is written as a dot and its code, so two keys never give one UID.
  const readable = `${key.replace(/[^A-Za-z0-9_-]/g, char => '.' + char.charCodeAt(0).toString(16))}.by-${grouping}.${data.account_id.replace(/[^A-Za-z0-9_.-]/g, '-')}@posterloft.example`;
  return readable.length <= 150 ? readable : `${crypto.createHash('sha256').update(`${grouping}|${key}|${data.account_id}`).digest('hex').slice(0, 40)}@posterloft.example`;
}
// Every event the account's agenda would export right now, over all editions and both groupings.
function snapshot(data) {
  const ix = P.index(data), rows = new Map();
  for (const ed of data.editions) for (const grouping of GROUPINGS) for (const row of agenda.calendar(data, ix, ed.id, grouping, MAX_SUMMARY)) rows.set(id(row), row);
  return {rows, ix};
}
const same = (a, b) => a.start === b.start && a.end === b.end && a.summary === b.summary && a.location === b.location;

// Compares the agenda before and after a change and moves the ledger on: a new entry starts at 0,
// a changed one and one that left go up by one. An entry that was never touched has no ledger row.
function reconcile(data, before, when) {
  const {rows: after, ix} = snapshot(data), ledger = new Map(data.calendar_entries.map(row => [id(row), row]));
  const stampAt = utc(when);
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const was = before.get(key), now = after.get(key);
    let row = ledger.get(key);
    if (was && now && same(was, now) && (!row || row.status === 'confirmed')) continue;
    if (!row) {
      const from = was || now;
      if (data.calendar_entries.length >= MAX_CALENDAR_ENTRIES) fail('too_many_calendar_entries', `The calendar export keeps at most ${MAX_CALENDAR_ENTRIES} entries.`);
      row = {grouping: from.grouping, key: from.key, uid: uid(data, from.grouping, from.key), edition_id: from.edition_id, status: 'confirmed', sequence: was ? 0 : -1,
        start: from.start, end: from.end, summary: from.summary, location: from.location, updated_at: stampAt, revision: 1, left_at: null};
      data.calendar_entries.push(row);
    }
    row.sequence += 1;
    row.updated_at = stampAt;
    row.revision = P.currentRevision(ix, row.edition_id);
    if (now) Object.assign(row, {status: 'confirmed', left_at: null, start: now.start, end: now.end, summary: now.summary, location: now.location});
    else Object.assign(row, {status: 'cancelled', left_at: stampAt});
  }
}
// Runs a change to the account and records what it did to the calendar export.
function track(data, when, change) {
  const before = snapshot(data).rows;
  const result = change();
  reconcile(data, before, when);
  return result;
}

function exportIcs(data, ix, args) {
  P.edition(ix, args.edition_id);
  const revision = P.currentRevision(ix, args.edition_id);
  const since = args.since_revision === undefined ? null : P.revisionRecord(ix, args.edition_id, args.since_revision).number;
  const base = utc(P.revisionRecord(ix, args.edition_id, 1).published_at);
  const ledger = new Map(data.calendar_entries.map(row => [id(row), row]));
  const view = (row, stored, items) => {
    const entry = {uid: stored ? stored.uid : uid(data, row.grouping, row.key), updated_at: stored ? stored.updated_at : base, start: row.start, end: row.end,
      summary: row.summary, location: row.location, sequence: stored ? stored.sequence : 0, status: stored ? stored.status : 'confirmed'};
    return {key: row.key, uid: entry.uid, sequence: entry.sequence, status: entry.status, changed: since === null ? true : !!stored && stored.revision >= since,
      start: row.start, end: row.end, summary: row.summary, location: row.location, text: ical.event(entry), items};
  };
  const calendars = agenda.calendar(data, ix, args.edition_id, args.grouping, MAX_SUMMARY).map(row => view(row, ledger.get(id(row)), row.items));
  if (since !== null) {
    for (const row of data.calendar_entries) {
      if (row.edition_id === args.edition_id && row.grouping === args.grouping && row.status === 'cancelled' && row.revision >= since) calendars.push(view(row, row, []));
    }
    calendars.sort((a, b) => at(a.start) - at(b.start) || (a.key < b.key ? -1 : 1));
  }
  return {edition_id: args.edition_id, revision, grouping: args.grouping, calendars};
}

module.exports = {snapshot, reconcile, track, exportIcs};
