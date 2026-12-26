#!/usr/bin/env node
'use strict';
// Checks fixtures/minimal.json beyond what validateSeed enforces: the planned
// counts, statuses, version numbers, hashes, deadlines, synthetic identifiers,
// and that no two envelopes share document text. It also reports how the
// dated records fall across the Environment data window of
// docs/submission-evidence.md (2025-01-01 to 2026-12-31), month by month.
//   node scripts/check-fixture.cjs
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const { versionHash } = require('../src/hashing.cjs');
const { TYPES } = require('../src/fields.cjs');

const root = path.resolve(__dirname, '..');

// The window that docs/submission-evidence.md sets for Environment data, and the zone the dates are counted in.
const WINDOW = { from: '2025-01-01', to: '2026-12-31' };

// The calendar date of an instant in a time zone, as YYYY-MM-DD.
function dayIn(instant, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(instant)).map(p => [p.type, p.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}

// Every dated record, by source, with the field its date is taken from. A date
// is when the thing happened in Inkwell (received, signed, revised, noticed),
// never a deadline or an expiry, which lie ahead of the clock.
function datedRecords(data) {
  return [
    ...data.envelopes.map(e => ({ source: 'envelopes', field: 'created_at', id: e.envelope_id, at: e.created_at })),
    ...data.envelopes.flatMap(e => e.versions.map(v => ({ source: 'document_versions', field: 'created_at', id: e.envelope_id + ' v' + v.version, at: v.created_at }))),
    ...data.envelopes.flatMap(e => e.history.map((h, i) => ({ source: 'envelope_history', field: 'at', id: e.envelope_id + ' #' + (i + 1) + ' ' + h.action, at: h.at }))),
    ...data.envelopes.flatMap(e => e.signatures.map(s => ({ source: 'signatures', field: 'signed_at', id: s.signature_id, at: s.signed_at }))),
    ...data.permissions.flatMap(p => p.revisions.map(r => ({ source: 'permission_revisions', field: 'at', id: p.permission_id + ' r' + r.revision, at: r.at }))),
    ...data.notifications.map(n => ({ source: 'notifications', field: 'at', id: n.notification_id, at: n.at }))
  ];
}

// The coverage report: per source and in all, how many records and distinct
// dates fall inside the window, month by month, and which months have none.
// Every record in this fixture is synthetic, written for the package.
function coverage(data) {
  const zone = data.account.time_zone, records = datedRecords(data).map(r => ({ ...r, date: dayIn(r.at, zone) }));
  const inside = records.filter(r => r.date >= WINDOW.from && r.date <= WINDOW.to);
  const outside = records.filter(r => !inside.includes(r)).map(r => ({ source: r.source, id: r.id, date: r.date }));
  const months = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));
  const sources = [...new Set(records.map(r => r.source))];
  const monthOf = r => r.date.slice(0, 7);
  const monthly = months.map(month => {
    const rows = inside.filter(r => monthOf(r) === month), count = Object.fromEntries(sources.map(s => [s, rows.filter(r => r.source === s).length]));
    return { month, records: rows.length, distinct_dates: new Set(rows.map(r => r.date)).size, ...count };
  });
  const dates = [...new Set(inside.map(r => r.date))].sort();
  return {
    window: WINDOW, time_zone: zone, provenance: 'synthetic (every record written for this package; none real)',
    date_fields: Object.fromEntries(sources.map(s => [s, records.find(r => r.source === s).field])),
    total_records: records.length, records_in_window: inside.length, records_outside_window: outside,
    per_source: Object.fromEntries(sources.map(s => { const rows = inside.filter(r => r.source === s); return [s, { records: rows.length, distinct_dates: new Set(rows.map(r => r.date)).size }]; })),
    distinct_dates: dates.length, earliest: dates[0] || null, latest: dates.at(-1) || null,
    months_with_records: monthly.filter(m => m.records).length, months_without_records: monthly.filter(m => !m.records).map(m => m.month),
    monthly
  };
}

// The end of the window lies after the fixture clock. Nothing is recorded there (history never runs ahead of the
// clock); what reaches into it is the deadlines and expiries already set, and the events a task sends.
function windowEdges(data, clock) {
  const zone = data.account.time_zone, after = at => Date.parse(at) > Date.parse(clock);
  const examples = path.join(root, 'examples');
  const events = [require(path.join(examples, 'scenario.json')), ...fs.readdirSync(path.join(examples, 'events')).filter(f => f.endsWith('.json')).map(f => require(path.join(examples, 'events', f)))]
    .flat().filter(e => after(e.at)).map(e => ({ at: e.at, operation: e.operation })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const first = datedRecords(data).map(r => dayIn(r.at, zone)).sort()[0];
  return {
    clock,
    before_first_record: first > WINDOW.from ? { from: WINDOW.from, to: new Date(Date.parse(first + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10), records: 0 } : null,
    after_clock: {
      history_records: datedRecords(data).filter(r => after(r.at)).length,
      deadlines: data.envelopes.filter(e => after(e.expires_at)).map(e => ({ envelope_id: e.envelope_id, expires_at: e.expires_at })),
      permission_expiries: data.permissions.filter(p => p.expires_at && after(p.expires_at)).map(p => ({ permission_id: p.permission_id, expires_at: p.expires_at })),
      example_task_events: events
    }
  };
}

// Signs that times or wording were produced by a generator rather than by people: every time on a whole minute,
// the same second on two steps of one envelope, one gap between steps repeated over and over, repeated wording,
// or a UTC offset that the account's zone did not have on that day. Deadlines and expiries are set by people
// and are left out: they are often on the hour.
function traces(data) {
  const zone = data.account.time_zone;
  const steps = [
    ...data.envelopes.flatMap(e => e.history.map(h => ({ group: e.envelope_id, at: h.at }))),
    ...data.permissions.flatMap(p => p.revisions.map(r => ({ group: p.permission_id, at: r.at })))
  ];
  const instants = [...new Set(steps.map(x => x.at))].sort((a, b) => Date.parse(a) - Date.parse(b));
  const wholeMinute = instants.filter(at => at.slice(17, 19) === '00');
  const sameSecond = [];
  for (const group of new Set(steps.map(x => x.group))) {
    const seconds = [...new Set(steps.filter(x => x.group === group).map(x => x.at))].map(at => at.slice(17, 19));
    if (new Set(seconds).size !== seconds.length) sameSecond.push(group);
  }
  const gaps = {};
  for (let i = 1; i < instants.length; i++) {
    const gap = (Date.parse(instants[i]) - Date.parse(instants[i - 1])) / 1000;
    gaps[gap] = (gaps[gap] || 0) + 1;
  }
  const repeatedGaps = Object.entries(gaps).filter(([, n]) => n > 2).map(([gap, n]) => ({ seconds: Number(gap), times: n }));
  const offset = at => {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(new Date(at)).find(p => p.type === 'timeZoneName').value;
    return name === 'GMT' ? '+00:00' : name.slice(3);
  };
  const allTimes = [...instants, ...data.envelopes.map(e => e.expires_at), ...data.permissions.filter(p => p.expires_at).map(p => p.expires_at)];
  const wrongOffset = allTimes.filter(at => at.slice(19) !== offset(at));
  const notes = data.envelopes.flatMap(e => e.history.filter(h => h.note && !/^(set|cleared) /.test(h.note) && !/^from /.test(h.note)).map(h => h.note));
  const repeatedNotes = notes.filter((n, i) => notes.indexOf(n) !== i);
  const titles = data.envelopes.map(e => e.title);
  return {
    step_times: instants.length, on_whole_minute: wholeMinute.length, envelopes_with_a_repeated_second: sameSecond,
    gaps_repeated_more_than_twice: repeatedGaps, times_with_wrong_offset: wrongOffset,
    repeated_notes: [...new Set(repeatedNotes)], repeated_titles: titles.filter((t, i) => titles.indexOf(t) !== i)
  };
}

function check() {
  const file = path.join(root, 'fixtures/minimal.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const now = require('../fixtures/clock.json').initial_time;
  const problems = [];
  const expect = (ok, message) => { if (!ok) problems.push(message); };

  try {
    plugin.validateSeed({ app_id: 'inkwell', virtual_now: now, binding: require('../fixtures/binding.json') }, data);
  } catch (error) {
    problems.push('validateSeed: ' + error.message);
  }

  const versions = data.envelopes.flatMap(e => e.versions.map(v => ({ envelope: e, version: v })));
  const used = new Set(versions.flatMap(x => x.version.fields.map(f => f.type)));
  const expiredPermissions = data.permissions.filter(p => p.status === 'active' && p.expires_at && Date.parse(now) > Date.parse(p.expires_at));
  const counts = {
    accounts: 1,
    senders: data.senders.length,
    envelopes: data.envelopes.length,
    versions: versions.length,
    field_types: used.size,
    permissions: data.permissions.length,
    permissions_expired: expiredPermissions.length,
    permissions_revoked: data.permissions.filter(p => p.status === 'revoked').length,
    notifications: data.notifications.length
  };
  expect(TYPES.every(type => used.has(type)), 'every field type appears in the fixture');

  // Statuses, versions, hashes and deadlines.
  const shown = e => e.status === 'in_progress' && Date.parse(now) > Date.parse(e.expires_at) ? 'expired' : e.status;
  for (const status of ['in_progress', 'completed', 'declined', 'voided', 'expired']) {
    expect(data.envelopes.some(e => shown(e) === status), 'at least one envelope reads ' + status + ' at the fixture clock');
  }
  for (const envelope of data.envelopes) {
    const id = envelope.envelope_id;
    expect(Date.parse(envelope.expires_at) > Date.parse(envelope.created_at), id + ': deadline is after creation');
    expect(Date.parse(envelope.created_at) <= Date.parse(now), id + ': created before the fixture clock');
    envelope.versions.forEach((version, i) => {
      expect(version.version === i + 1, id + ': versions are numbered without a gap');
      expect(version.sha256 === versionHash(id, version), id + ' v' + version.version + ': sha256 matches the content');
    });
    expect(new Set(envelope.versions.map(v => v.sha256)).size === envelope.versions.length, id + ': each version has its own hash');
    expect(envelope.signatures.every(s => s.sha256 === envelope.versions.at(-1).sha256), id + ': signatures bind the final version');
    expect(envelope.history.every(h => Date.parse(h.at) <= Date.parse(now)), id + ': history is not in the future');
    if (envelope.closed_at) expect(Date.parse(envelope.closed_at) <= Date.parse(envelope.expires_at), id + ': closed before its deadline');
  }

  // No envelope reuses another envelope's document text.
  const owners = new Map();
  for (const { envelope, version } of versions) {
    for (const clause of version.clauses) {
      const other = owners.get(clause.text);
      if (other && other !== envelope.envelope_id) problems.push('clause text shared by ' + other + ' and ' + envelope.envelope_id + ': ' + clause.text);
      owners.set(clause.text, envelope.envelope_id);
    }
  }

  // Synthetic identifiers only.
  const text = JSON.stringify(data);
  for (const address of text.match(/[A-Za-z0-9._-]+@[A-Za-z0-9.-]+/g) || []) expect(address.endsWith('.example'), 'email uses a .example domain: ' + address);
  for (const ssn of text.match(/\b\d{3}-\d{2}-\d{4}\b/g) || []) expect(/^987-65-432\d$/.test(ssn), 'SSN-format value is in the never-issued block: ' + ssn);
  for (const { envelope } of versions) {
    const version = envelope.versions.at(-1);
    for (const values of Object.values(envelope.values)) {
      for (const field of version.fields.filter(f => f.type === 'routing_number' && values[f.field_id] !== undefined)) {
        expect(String(values[field.field_id]).startsWith('99'), envelope.envelope_id + ': routing number starts with 99');
      }
    }
  }
  expect(data.notifications.every(n => n.email === false), 'seeded notices are history and are not queued for Mail');

  const t = traces(data);
  expect(t.on_whole_minute <= Math.floor(t.step_times * 0.02), 'at most 2% of step times fall on a whole minute (' + t.on_whole_minute + ' of ' + t.step_times + ')');
  expect(t.envelopes_with_a_repeated_second.length === 0, 'no envelope or permission has two steps on the same second: ' + t.envelopes_with_a_repeated_second.join(', '));
  expect(t.gaps_repeated_more_than_twice.length === 0, 'no gap between steps repeats more than twice: ' + JSON.stringify(t.gaps_repeated_more_than_twice));
  expect(t.times_with_wrong_offset.length === 0, 'every time has the UTC offset of ' + data.account.time_zone + ' on its day: ' + t.times_with_wrong_offset.join(', '));
  expect(t.repeated_notes.length === 0, 'no note, reason or message is repeated: ' + t.repeated_notes.join(' | '));
  expect(t.repeated_titles.length === 0, 'no two envelopes share a title: ' + t.repeated_titles.join(' | '));

  return { problems, counts, bytes: fs.statSync(file).size, traces: t, coverage: { ...coverage(data), ...windowEdges(data, now) } };
}

module.exports = { check, coverage, datedRecords, traces, windowEdges };
if (require.main === module) {
  const report = check();
  console.log(JSON.stringify(report, null, 2));
  if (report.problems.length) process.exitCode = 1;
}
