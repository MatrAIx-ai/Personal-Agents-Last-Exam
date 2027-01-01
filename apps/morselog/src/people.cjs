'use strict';
// People and the account. People are the run's shared directory (ctx.binding.people), the ids Contacts and Mail use.
const manifest = require('../app.json');
const measures = require('./measures.cjs');
const {isLive} = require('./diary.cjs');
const {fail, today} = require('./common.cjs');

const nameOf = (ctx, personId) => ctx.binding.people.find(p => p.person_id === personId)?.name || personId;
const person = (ctx, personId) => ({person_id: personId, name: nameOf(ctx, personId)});
// Everyone but the account's owner, by name.
const others = (ctx, state) => ctx.binding.people.filter(p => p.person_id !== state.owner_person_id)
  .map(p => person(ctx, p.person_id)).sort((a, b) => a.name.localeCompare(b.name, 'en-US') || (a.person_id < b.person_id ? -1 : 1));
function requireOther(ctx, state, personId) {
  if (personId === state.owner_person_id) fail('invalid_arguments', 'A share is with another person, not the account owner.');
  if (!ctx.binding.people.some(p => p.person_id === personId)) fail('not_found', 'No person in the directory has this ID.');
}

// The devices that have sent readings (morselog.biometrics.imported), the most recent first.
function devices(state) {
  const names = new Map(measures.all(state).map(k => [k.id, k.name])), byLabel = new Map();
  for (const b of state.biometrics) {
    if (b.source !== 'device') continue;
    const d = byLabel.get(b.device_label) || {label: b.device_label, readings: 0, last_at: b.taken_at, kinds: new Set()};
    d.readings += 1;
    if (Date.parse(b.taken_at) > Date.parse(d.last_at)) d.last_at = b.taken_at;
    d.kinds.add(names.get(b.kind));
    byLabel.set(b.device_label, d);
  }
  return [...byLabel.values()].map(d => ({...d, kinds: [...d.kinds].sort()})).sort((a, b) => Date.parse(b.last_at) - Date.parse(a.last_at));
}

// Archived foods, recipes and meals are left out, as in their own lists.
const inUse = list => list.filter(x => x.status !== 'archived').length;
function account(ctx, state) {
  const p = state.profile, live = state.entries.filter(isLive), dates = [...new Set(live.map(e => e.date))].sort();
  return {today: today(ctx, state), account_id: state.account_id, display_name: p.display_name, timezone: p.time_zone,
    units: {...p.units, water: state.settings.water.unit}, app_version: manifest.version,
    first_date: dates[0] ?? null, last_date: dates[dates.length - 1] ?? null,
    counts: {diary_entries: live.length, days_logged: dates.length, day_notes: state.days.filter(d => d.note).length,
      custom_foods: inUse(state.custom_foods), recipes: inUse(state.recipes), saved_meals: inUse(state.saved_meals),
      target_versions: state.target_versions.length, biometric_readings: state.biometrics.length, exercise_entries: state.exercise.length,
      water_entries: state.water.length, fasts: state.fasts.length, shares: state.grants.length},
    devices: devices(state)};
}

module.exports = {devices, nameOf, person, others, requireOther, account};
