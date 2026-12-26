'use strict';
const assert = require('node:assert/strict'),
  catalog = require('../data/catalog.json'),
  events = require('../fixtures/events/nov_dec_2026.json');
const seed = require('../data/account_seed.json'),
  cut = Date.parse(require('../fixtures/clock.json').initial_time);
const zone = 'America/Los_Angeles',
  fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short' });
const groups = {},
  distinct = new Set(),
  excluded = {},
  variety = {};
function count(source, t) {
  const stamp = typeof t === 'number' ? t : Date.parse(t);
  assert(Number.isFinite(stamp), 'Invalid or missing ' + source + ' date');
  const day = fmt.format(stamp),
    m = day.slice(0, 7);
  if (day < '2025-01-01' || day > '2026-12-31') {
    excluded[source] = (excluded[source] || 0) + 1;
    return;
  }
  const g = (groups[source] ??= { records: 0, months: {}, days: {} });
  g.records++;
  g.months[m] = (g.months[m] || 0) + 1;
  g.days[day] = (g.days[day] || 0) + 1;
  distinct.add(day);
}
for (const k of ['profiles', 'plans', 'watches', 'episodes', 'notices'])
  assert.deepEqual(catalog[k], seed[k]);
assert.deepEqual(catalog.advisories, require('../data/advisories.json'));
assert.deepEqual(seed, require('../fixtures/minimal.json'));
assert.equal(seed.readings.length, 0);
for (const x of catalog.observations) {
  assert(Date.parse(x.timestamp) <= cut);
  count('real.gauge', x.timestamp);
}
for (const x of catalog.hours)
  x.values.forEach((v, i) => {
    assert(Number.isFinite(v));
    count('real.hourly_prediction', Date.parse(x.timestamp) + i * 3600000);
  });
for (const k of ['extrema', 'currents']) for (const x of catalog[k]) count('real.' + k, x.timestamp);
for (const x of catalog.advisories) {
  assert(Date.parse(x.issued_at) <= cut);
  count('real.advisory', x.issued_at);
}
let last = cut;
for (const e of events) {
  assert(Date.parse(e.at) >= last);
  last = Date.parse(e.at);
  const p = e.payload;
  if (p.readings)
    for (const x of p.readings) {
      const t = Date.parse(x.timestamp);
      assert(t > cut && t <= last);
      assert.equal(x.quality === 'synthetic', t >= Date.parse('2026-12-16T00:00:00Z'));
      count((x.quality === 'synthetic' ? 'synthetic' : 'real') + '.replay_gauge', x.timestamp);
    }
  else count(p.advisory_id ? 'real.replay_advisory' : 'synthetic.forecast', p.issued_at);
}
for (const p of seed.plans) {
  count('account.synthetic_plan', p.planned_start);
  const m = fmt.format(Date.parse(p.planned_start)).slice(0, 7);
  const v = (variety[m] ??= { stations: [], profiles: [], datums: [], outcomes: [] });
  v.stations.push(p.station_id);
  v.profiles.push(p.profile_id);
  v.datums.push(p.datum);
  v.outcomes.push(p.status === 'scheduled' && Date.parse(p.planned_end) <= cut ? 'completed' : p.status);
}
for (const w of seed.watches) count('account.synthetic_watch', w.history[0].at);
for (const e of seed.episodes) count('account.synthetic_episode', e.opened_at);
assert.equal(Object.keys(variety).length, 24);
for (const [m, v] of Object.entries(variety))
  for (const [key, values] of Object.entries(v)) {
    if (key === 'outcomes' && m >= '2026-11') continue;
    assert.equal(new Set(values).size, values.length, m + ' ' + key);
  }
for (const g of Object.values(groups)) {
  const days = Object.keys(g.days).sort();
  g.first = days[0];
  g.last = days.at(-1);
  g.distinct = days.length;
  g.absent_dates = 730 - days.length;
}
assert.equal(distinct.size, 730);
assert.equal(groups['real.hourly_prediction'].records, 6 * 730 * 24);
const dates = [...distinct].sort();
console.log(
  JSON.stringify(
    {
      zone,
      excluded,
      past_cutoff_observations_in_seed: 0,
      distinct: dates.length,
      first: dates[0],
      last: dates.at(-1),
      total: Object.values(groups).reduce((v, g) => v + g.records, 0),
      variety,
      groups,
    },
    null,
    2,
  ),
);
