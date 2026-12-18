#!/usr/bin/env node
'use strict';
// Reproducible pre-session history depth counter (docs/submission-evidence.md §4) for PR #267.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PKG = path.resolve(__dirname, '..');
const WORKSPACE = path.join(PKG, 'tasks/loopvault-safe-automation-release/environment/workspace');
const TZ = 'America/Los_Angeles';
const CUTOFF = '2026-11-19T09:00:00-08:00';
const CUTOFF_MS = Date.parse(CUTOFF);

const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const ptDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

const buckets = {};
const globalDates = new Set();
const excluded = [];
let totalRecords = 0;

function record(bucket, id, ts) {
  if (!ts) return;
  const ms = Date.parse(ts);
  if (Number.isNaN(ms)) return;
  const datePt = ptDate(ts);
  if (ms >= CUTOFF_MS) {
    excluded.push({ bucket, id, timestamp: ts, date_pt: datePt, reason: 'at_or_after_first_session_cutoff' });
    return;
  }
  totalRecords += 1;
  (buckets[bucket] ||= new Set()).add(datePt);
  globalDates.add(datePt);
}

const sourceHashes = {};
for (const app of ['loopvault', 'mail', 'notes', 'calendar']) {
  const file = path.join(WORKSPACE, app, 'seed.json');
  sourceHashes[app] = sha(file);
}

const lv = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'loopvault/seed.json'), 'utf8'));
for (const s of lv.skills) for (const v of s.versions) record('loopvault.versions.created_at', `${s.id}@${v.version_id}`, v.created_at);
for (const r of lv.eval_reports) record('loopvault.eval_reports.ran_at', r.report_id, r.ran_at);
for (const d of lv.deployments) record('loopvault.deployments.at', d.deployment_id, d.at);
record('loopvault.policy.updated_at', 'policy', lv.policy.updated_at);

const mail = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'mail/seed.json'), 'utf8'));
for (const m of mail.messages) record('mail.messages.received_at', m.id, m.received_at);

const notes = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'notes/seed.json'), 'utf8'));
for (const n of notes.notes) record('notes.notes.created_at', n.id, n.created_at);

const cal = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'calendar/seed.json'), 'utf8'));
for (const e of cal.events) record('calendar.events.start_past', e.id, e.start);

const sorted = [...globalDates].sort();
const report = {
  task_id: 'loopvault-safe-automation-release',
  scope: 'task_selected_pre_session_history',
  counting_time_zone: TZ,
  first_session_cutoff: CUTOFF,
  source_hashes: sourceHashes,
  total_pre_cutoff_timestamped_records: totalRecords,
  per_source_distinct_dates: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.size])),
  global_deduplicated_distinct_dates: sorted.length,
  earliest_date: sorted[0] || null,
  latest_pre_cutoff_date: sorted[sorted.length - 1] || null,
  excluded_post_cutoff_records: excluded,
};

console.log(JSON.stringify(report, null, 2));
