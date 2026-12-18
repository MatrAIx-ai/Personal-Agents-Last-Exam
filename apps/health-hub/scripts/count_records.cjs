'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');

const TIMEZONE = 'UTC';

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function summarize(label, filePath, data) {
  const recs = plugin.records(data);
  const gaps = (data.daily_summaries || []).filter((s) => s.status === 'no_data').length;
  const planned = (data.workouts || []).filter((w) => w.status === 'planned').length;
  const dates = (data.daily_summaries || []).map((s) => s.date).sort();

  const byMonth = {};
  const distinctDates = new Set();
  for (const s of data.daily_summaries || []) {
    const m = s.date.slice(0, 7);
    distinctDates.add(s.date);
    if (!byMonth[m]) byMonth[m] = { daily_summaries: 0, no_data_gaps: 0, workouts: 0 };
    byMonth[m].daily_summaries += 1;
    if (s.status === 'no_data') byMonth[m].no_data_gaps += 1;
  }
  for (const w of data.workouts || []) {
    const d = (w.scheduled_at || w.logged_at || '').slice(0, 10);
    if (d) {
      distinctDates.add(d);
      const m = d.slice(0, 7);
      if (!byMonth[m]) byMonth[m] = { daily_summaries: 0, no_data_gaps: 0, workouts: 0 };
      byMonth[m].workouts += 1;
    }
  }

  return {
    label,
    sha256: sha256File(filePath),
    timezone: TIMEZONE,
    provenance: 'synthetic',
    total_records: recs.length,
    global_distinct_dates: distinctDates.size,
    daily_summaries: (data.daily_summaries || []).length,
    no_data_gaps: gaps,
    workouts: (data.workouts || []).length,
    planned_workouts: planned,
    goals: (data.goals || []).length,
    routine_templates: (data.routine_templates || []).length,
    notifications: (data.notifications || []).length,
    date_range: dates.length ? `${dates[0]}..${dates[dates.length - 1]}` : 'empty',
    assets: 0,
    by_month: byMonth
  };
}

const seedPath = path.join(__dirname, '../fixtures/seed.json');
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
const personasDir = path.join(__dirname, '../fixtures/personas');
const personas = fs.readdirSync(personasDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => {
    const p = path.join(personasDir, f);
    return summarize(f, p, JSON.parse(fs.readFileSync(p, 'utf8')));
  });

console.log(JSON.stringify({
  timezone: TIMEZONE,
  virtual_now_baseline: '2026-01-01T08:00:00Z',
  default_seed: summarize('fixtures/seed.json', seedPath, seed),
  personas
}, null, 2));
