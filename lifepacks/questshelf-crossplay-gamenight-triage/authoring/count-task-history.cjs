#!/usr/bin/env node
'use strict';
/**
 * Reproducible pre-cutoff history counter for questshelf-crossplay-gamenight-triage (PR #284).
 * Time zone: America/Los_Angeles. First-session cutoff: < 2026-11-19T18:00:00-08:00.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const WS_DIR = path.resolve(__dirname, '..', 'tasks', 'questshelf-crossplay-gamenight-triage', 'environment', 'workspace');
const TZ = 'America/Los_Angeles';
const CUTOFF_ISO = '2026-11-19T18:00:00-08:00';
const CUTOFF_MS = Date.parse(CUTOFF_ISO);

const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dayOf = (iso) => fmt.format(new Date(iso));
const sha256 = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');

const sources = {
  questshelf_user_activity: new Set(),
  questshelf_catalog_meta: new Set(),
  mail: new Set(),
  notes: new Set(),
  calendar: new Set(),
};
const excluded = [];

function record(src, iso, id) {
  if (!iso) return;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return;
  if (ms >= CUTOFF_MS) {
    excluded.push({ src, id, iso });
    return;
  }
  sources[src].add(dayOf(iso));
}

const qsPath = path.join(WS_DIR, 'questshelf', 'seed.json');
const mailPath = path.join(WS_DIR, 'mail', 'seed.json');
const notesPath = path.join(WS_DIR, 'notes', 'seed.json');
const calPath = path.join(WS_DIR, 'calendar', 'seed.json');

const qs = JSON.parse(fs.readFileSync(qsPath, 'utf8'));
for (const g of qs.games || []) record('questshelf_catalog_meta', g.updated_at, g.id);
for (const s of qs.shelves || []) {
  record('questshelf_user_activity', s.updated_at, s.game_id);
  for (const h of s.play_history || []) record('questshelf_user_activity', h.at, `${s.game_id}:hist`);
}
for (const f of qs.friends || []) {
  for (const og of f.owned_games || []) record('questshelf_user_activity', og.added_at, `${f.friend_id}:${og.game_id}`);
}
for (const p of qs.polls || []) {
  record('questshelf_user_activity', p.created_at, p.poll_id);
  record('questshelf_user_activity', p.closed_at, `${p.poll_id}:closed`);
  for (const v of p.votes || []) record('questshelf_user_activity', v.voted_at, `${p.poll_id}:${v.voter_id}`);
}
record('questshelf_user_activity', qs.preferences?.updated_at, 'preferences');

const mail = JSON.parse(fs.readFileSync(mailPath, 'utf8'));
for (const m of mail.messages || []) record('mail', m.received_at, m.id);

const notes = JSON.parse(fs.readFileSync(notesPath, 'utf8'));
for (const n of notes.notes || []) {
  record('notes', n.created_at, n.id);
  record('notes', n.updated_at, n.id);
}

const cal = JSON.parse(fs.readFileSync(calPath, 'utf8'));
for (const e of cal.events || []) record('calendar', e.start, e.id);

const userGlobal = new Set([
  ...sources.questshelf_user_activity,
  ...sources.mail,
  ...sources.notes,
  ...sources.calendar,
]);
const allGlobal = new Set([...userGlobal, ...sources.questshelf_catalog_meta]);
const sortedUser = [...userGlobal].sort();
const sortedAll = [...allGlobal].sort();

console.log(JSON.stringify({
  timezone: TZ,
  first_session_cutoff: CUTOFF_ISO,
  source_sha256: {
    'questshelf/seed.json': sha256(qsPath),
    'mail/seed.json': sha256(mailPath),
    'notes/seed.json': sha256(notesPath),
    'calendar/seed.json': sha256(calPath),
  },
  distinct_dates_by_source: Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, v.size])),
  global_user_activity_distinct_dates: sortedUser.length,
  global_including_catalog_distinct_dates: sortedAll.length,
  earliest_date: sortedAll[0] || null,
  latest_pre_cutoff_date: sortedAll[sortedAll.length - 1] || null,
  excluded_post_cutoff_records: excluded,
}, null, 2));
