'use strict';
// How much the hundred people of seeds/index.json hold: records by city, user, month and kind (evidence/coverage/users.{json,md}).
// Reached from tools/coverage.cjs --users. The counts are made from the seed files; with `loadAll` every seed is also loaded
// through real Core with its own binding, and Core's `loaded` must be the number counted here.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {localDate} = require('../../src/common.cjs');
const {SEEDS} = require('./build.cjs');

const isLive = e => !e.history || e.history[e.history.length - 1].change !== 'deleted';
// Every record of a seed with its kind and its date in the user's own zone; a food or a recipe counts once, on the day it was made.
function dated(seed) {
  const zone = seed.profile.time_zone, local = at => localDate(at, zone), first = x => local(x.versions[0].created_at);
  return {entries: seed.entries.map(e => e.date), day_notes_and_status: seed.days.map(d => d.date), biometrics: seed.biometrics.map(b => local(b.taken_at)), exercise: seed.exercise.map(e => e.date), water: seed.water.map(w => w.date),
    fasts: seed.fasts.map(f => local(f.start_at)), custom_foods: seed.custom_foods.map(first), recipes: seed.recipes.map(first), target_versions: seed.target_versions.map(t => t.effective_from), weight_goals: seed.weight_goals.map(g => g.effective_from),
    macro_templates: seed.macro_templates.map(t => local(t.created_at)), macro_schedules: seed.macro_schedules.map(m => m.effective_from), day_targets: seed.day_targets.map(d => d.date), saved_meals: seed.saved_meals.map(m => local(m.created_at)),
    repeat_items: seed.repeat_items.map(r => r.from), favorites: seed.favorites.map(f => local(f.added_at)), custom_measures: seed.custom_measures.map(() => null), grants: seed.grants.map(g => local(g.versions[0].created_at)),
    proposals: seed.proposals.map(p => local(p.received_at)), notices: seed.notices.map(n => local(n.at)), periods: (seed.periods || []).map(p => p.start), catalog_corrections: seed.catalog_corrections.map(c => local(c.at))};
}
function countUser(seed) {
  const kinds = {}, months = {}, live = seed.entries.filter(isLive);
  for (const [kind, dates] of Object.entries(dated(seed))) {
    if (dates.length) kinds[kind] = dates.length;
    for (const d of dates) { const m = d ? d.slice(0, 7) : 'undated'; (months[m] ||= {})[kind] = (months[m]?.[kind] || 0) + 1; }
  }
  const logged = {};
  for (const d of new Set(live.map(e => e.date))) logged[d.slice(0, 7)] = (logged[d.slice(0, 7)] || 0) + 1;
  return {records: Object.values(kinds).reduce((s, n) => s + n, 0), kinds, months: Object.fromEntries(Object.entries(months).sort()), days_logged: logged,
    catalog_foods: new Set(live.map(e => e.food.id).filter(id => !/^(cf|rcp)-/.test(id))).size, restaurant_entries: live.filter(e => e.food.id.startsWith('rst-')).length};
}
async function loadAll(users, onEach) {
  const {load} = require('../load-seed.cjs'), registry = path.join(__dirname, '..', '..', '..', '..', 'morselog.registry.json'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'morselog-users-')), waiting = [...users];
  try {
    await Promise.all(Array.from({length: Math.max(4, Math.min(12, Math.floor(os.availableParallelism() / 4)))}, async () => {
      for (let u = waiting.shift(); u; u = waiting.shift()) {
        const dir = path.join(tmp, u.id);
        try { onEach(u, await load({user: u.id, run: 'user', state_dir: dir, registry, profile: null})); } catch (e) { onEach(u, {status: e.message}); }
        fs.rmSync(dir, {recursive: true, force: true});
      }
    }));
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
}
const fmt = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const median = l => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

function report(users, counts, loaded) {
  const rows = users.map(u => ({...u, ...counts.get(u.id), loaded: loaded.get(u.id)})), kinds = [...new Set(rows.flatMap(r => Object.keys(r.kinds)))], cities = [...new Set(users.map(u => u.city))], months = [...new Set(rows.flatMap(r => Object.keys(r.months)))].sort();
  const sum = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0), light = rows.filter(r => !r.full_diary);
  const json = {command: 'node tools/coverage.cjs --users', clock: require('../../fixtures/clock.json').initial_time, users: rows.length, records: sum(rows, r => r.records), core_loaded: sum(rows, r => r.loaded), bytes: sum(rows, r => r.bytes),
    days_logged: {smallest: Math.min(...rows.map(r => r.days_logged_total)), median: median(rows.map(r => r.days_logged_total)), largest: Math.max(...rows.map(r => r.days_logged_total))}, full_diaries: rows.length - light.length,
    by_city: Object.fromEntries(cities.map(c => { const l = rows.filter(r => r.city === c); return [c, {users: l.length, full_diaries: l.filter(r => r.full_diary).length, records: sum(l, r => r.records), entries: sum(l, r => r.kinds.entries), days_logged: sum(l, r => r.days_logged_total), kinds: Object.fromEntries(kinds.map(k => [k, sum(l, r => r.kinds[k])]))}]; })),
    by_month: Object.fromEntries(months.map(m => [m, {users: rows.filter(r => r.days_logged[m]).length, days_logged: sum(rows, r => r.days_logged[m]), kinds: Object.fromEntries(kinds.map(k => [k, sum(rows, r => r.months[m]?.[k])]).filter(([, n]) => n))}])),
    by_kind: Object.fromEntries(kinds.map(k => [k, {records: sum(rows, r => r.kinds[k]), users: rows.filter(r => r.kinds[k]).length}])),
    by_user: rows.map(r => ({id: r.id, name: r.name, city: r.city, full_diary: r.full_diary, days_logged: r.days_logged_total, records: r.records, core_loaded: r.loaded, bytes: r.bytes, kinds: r.kinds, days_logged_by_month: r.days_logged, records_by_month: Object.fromEntries(Object.entries(r.months).map(([m, x]) => [m, Object.values(x).reduce((s, n) => s + n, 0)]))}))};
  const L = ['# The hundred users', '', 'Written by `' + json.command + '`. Every number is counted from the files of `seeds/`; each of the ' + rows.length + ' seeds was also loaded through real Core with the binding of its own user, and Core reported the same number of records (' + fmt(json.core_loaded) + ' in all).', '',
    '- ' + rows.length + ' people in ' + cities.length + ' cities, ' + fmt(json.records) + ' records, ' + (json.bytes / 1e6).toFixed(1) + ' MB.', '- ' + json.full_diaries + ' full diaries, from January 2025 to the clock of 2026-11-18.', '- Days with food logged per person: ' + json.days_logged.smallest + ' at least, ' + json.days_logged.median + ' in the middle, ' + json.days_logged.largest + ' at most.', '- Every person and every record is synthetic. The foods are real catalog foods, or dishes the person entered.', ''];
  const row = c => L.push('| ' + c.join(' | ') + ' |');
  L.push('## By city', ''); row(['City', 'People', 'Full diaries', 'Days logged', 'Foods logged', 'Readings', 'Exercise', 'All records']); row([':---', '---:', '---:', '---:', '---:', '---:', '---:', '---:']);
  for (const [c, x] of Object.entries(json.by_city)) row([c, x.users, x.full_diaries, fmt(x.days_logged), fmt(x.entries), fmt(x.kinds.biometrics), fmt(x.kinds.exercise), fmt(x.records)]);
  L.push('', '## By kind of record', ''); row(['Kind', 'Records', 'People who have any']); row([':---', '---:', '---:']);
  for (const [k, x] of Object.entries(json.by_kind)) row([k.replace(/_/g, ' '), fmt(x.records), x.users]);
  L.push('', '## By month', ''); row(['Month', 'People logging', 'Days logged', 'Foods', 'Readings', 'Exercise', 'Water', 'Everything else']); row([':---', '---:', '---:', '---:', '---:', '---:', '---:', '---:']);
  for (const [m, x] of Object.entries(json.by_month)) { const main = ['entries', 'biometrics', 'exercise', 'water'], rest = sum(Object.entries(x.kinds), ([k, n]) => (main.includes(k) ? 0 : n)); row([m === 'undated' ? 'no date (own measures)' : m, x.users, fmt(x.days_logged), ...main.map(k => fmt(x.kinds[k] || 0)), fmt(rest)]); }
  L.push('', '## By person', ''); row(['Person', 'City', 'Diet', 'First day', 'Last day', 'Days logged', 'Records', 'KB']); row([':---', ':---', ':---', ':---', ':---', '---:', '---:', '---:']);
  for (const r of rows) row([r.name + (r.full_diary ? ' (full diary)' : ''), r.city, r.traits.diet, r.first_day, r.last_day, r.days_logged_total, fmt(r.records), Math.round(r.bytes / 1024)]);
  return {json: JSON.stringify(json, null, 1) + '\n', md: L.join('\n') + '\n'};
}

async function main(outDir, check) {
  const {users} = JSON.parse(fs.readFileSync(path.join(SEEDS, 'index.json'), 'utf8')), counts = new Map(), loaded = new Map(), fails = [];
  for (const u of users) { const c = countUser(JSON.parse(fs.readFileSync(path.join(SEEDS, u.file), 'utf8'))); counts.set(u.id, c); if (c.records !== u.records) fails.push(u.id + ': counted ' + c.records + ' records, the index says ' + u.records); }
  await loadAll(users, (u, r) => { loaded.set(u.id, r.loaded || 0); if (r.status !== 'ok' || r.loaded !== counts.get(u.id).records) fails.push(u.id + ': Core ' + r.status + ', loaded ' + r.loaded + ', counted ' + counts.get(u.id).records); });
  const out = report(users.map(({days_logged, ...u}) => ({...u, days_logged_total: days_logged})), counts, loaded), files = {json: path.join(outDir, 'users.json'), md: path.join(outDir, 'users.md')};
  for (const [k, f] of Object.entries(files)) if (check) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== out[k]) fails.push('stale: evidence/coverage/' + path.basename(f)); } else fs.writeFileSync(f, out[k]);
  console.log((check ? 'checked ' : 'wrote ') + 'evidence/coverage/users.{json,md}: ' + users.length + ' seeds loaded through Core, ' + [...loaded.values()].reduce((s, n) => s + n, 0) + ' records');
  if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exitCode = 1; }
}
module.exports = {main, countUser, loadAll};
