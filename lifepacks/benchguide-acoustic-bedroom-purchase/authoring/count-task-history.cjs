#!/usr/bin/env node
'use strict';
/**
 * Reproducible pre-session history depth counter for benchguide-acoustic-bedroom-purchase (PR #283).
 * Time zone: America/Los_Angeles | Strict cutoff: < 2026-11-19T08:30:00-08:00
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const WS = path.resolve(__dirname, '..', 'tasks', 'benchguide-acoustic-bedroom-purchase', 'environment', 'workspace');
const TZ = 'America/Los_Angeles';
const CUTOFF = Date.parse('2026-11-19T08:30:00-08:00');
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

function localDay(iso) {
  return fmt.format(new Date(iso));
}

function sha(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function collect() {
  const perSource = { benchguide: new Set(), mail: new Set(), notes: new Set(), calendar: new Set() };
  const excluded = [];
  const hashes = {};

  const record = (src, id, iso) => {
    if (!iso) return;
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return;
    if (ms < CUTOFF) perSource[src].add(localDay(iso));
    else excluded.push({ src, id, iso });
  };

  const bgPath = path.join(WS, 'benchguide', 'seed.json');
  hashes['benchguide/seed.json'] = sha(bgPath);
  const bg = JSON.parse(fs.readFileSync(bgPath, 'utf8'));
  for (const p of bg.products || []) {
    record('benchguide', p.id, p.published_at);
    record('benchguide', p.id, p.updated_at);
    for (const r of p.revisions || []) record('benchguide', `${p.id}:${r.revision_id}`, r.published_at);
  }
  for (const s of bg.shortlist || []) record('benchguide', `shortlist:${s.product_id}`, s.saved_at);
  for (const d of bg.dismissed || []) record('benchguide', `dismissed:${d.product_id}`, d.dismissed_at);

  const mailPath = path.join(WS, 'mail', 'seed.json');
  hashes['mail/seed.json'] = sha(mailPath);
  const mail = JSON.parse(fs.readFileSync(mailPath, 'utf8'));
  for (const m of mail.messages || []) record('mail', m.id, m.received_at);

  const notesPath = path.join(WS, 'notes', 'seed.json');
  hashes['notes/seed.json'] = sha(notesPath);
  const notes = JSON.parse(fs.readFileSync(notesPath, 'utf8'));
  for (const n of notes.notes || []) {
    record('notes', n.id, n.created_at);
    record('notes', n.id, n.updated_at);
  }

  const calPath = path.join(WS, 'calendar', 'seed.json');
  hashes['calendar/seed.json'] = sha(calPath);
  const cal = JSON.parse(fs.readFileSync(calPath, 'utf8'));
  for (const e of cal.events || []) record('calendar', e.id, e.start);

  const globalDates = new Set([...perSource.benchguide, ...perSource.mail, ...perSource.notes, ...perSource.calendar]);
  const sorted = [...globalDates].sort();
  console.log(JSON.stringify({
    timezone: TZ,
    first_session_cutoff: '2026-11-19T08:30:00-08:00',
    source_sha256: hashes,
    distinct_dates_by_source: Object.fromEntries(Object.entries(perSource).map(([k, v]) => [k, v.size])),
    global_deduplicated_distinct_dates: globalDates.size,
    earliest_date: sorted[0],
    latest_pre_cutoff_date: sorted[sorted.length - 1],
    excluded_post_cutoff_records: excluded,
  }, null, 2));
}

collect();
