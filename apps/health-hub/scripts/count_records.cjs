'use strict';
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');

function summarize(label, data) {
  const recs = plugin.records(data);
  const gaps = (data.daily_summaries || []).filter((s) => s.status === 'no_data').length;
  const planned = (data.workouts || []).filter((w) => w.status === 'planned').length;
  const dates = (data.daily_summaries || []).map((s) => s.date).sort();
  return {
    label,
    provenance: 'synthetic',
    total_records: recs.length,
    daily_summaries: (data.daily_summaries || []).length,
    no_data_gaps: gaps,
    workouts: (data.workouts || []).length,
    planned_workouts: planned,
    goals: (data.goals || []).length,
    routine_templates: (data.routine_templates || []).length,
    notifications: (data.notifications || []).length,
    date_range: dates.length ? `${dates[0]}..${dates[dates.length - 1]}` : 'empty',
    assets: 0
  };
}

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/seed.json'), 'utf8'));
const personasDir = path.join(__dirname, '../fixtures/personas');
const personas = fs.readdirSync(personasDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => summarize(f, JSON.parse(fs.readFileSync(path.join(personasDir, f), 'utf8'))));

console.log(JSON.stringify({
  default_seed: summarize('fixtures/seed.json', seed),
  personas
}, null, 2));
