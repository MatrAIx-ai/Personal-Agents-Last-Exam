'use strict';
// The household: account holder, patients with guardians and plans on file, saved providers and active holds, with
// the virtual time and local date the read was made at.
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const holds = require('./holds.cjs');
const {fail, today, nowIso, ageOn, log} = require('./common.cjs');

function patientView(ix, p, d) {
  const current = network.coverageOn(p, d);
  return {id: p.id, person_id: p.person_id, first_name: p.first_name, last_name: p.last_name, birth_date: p.birth_date,
    age: ageOn(p.birth_date, d), sex: p.sex, relationship: p.relationship, guardian_person_id: p.guardian_person_id,
    is_dependent: p.guardian_person_id !== null, coverages: p.coverages.map(c => catalog.coverageView(ix, c, d)),
    current_coverage_id: current ? current.id : null};
}

// The region's cities (metro.cities, or the cities of metro.zips in v1 seeds) that have a provider office: how many
// providers have one there, and the city's ZIP with the most offices (ties: the lower ZIP) to search from.
function cities(data) {
  const names = data.metro.cities || [...new Set(data.metro.zips.map(z => z.city))];
  const byCity = new Map(names.map(name => [name, {providers: new Set(), zips: new Map()}]));
  const locations = new Map(data.locations.map(l => [l.id, l]));
  for (const p of data.providers) {
    for (const id of p.location_ids) {
      const l = locations.get(id), c = byCity.get(l.city);
      if (!c) continue;
      c.providers.add(p.id);
      c.zips.set(l.zip, (c.zips.get(l.zip) || 0) + 1);
    }
  }
  return [...byCity].filter(([, c]) => c.providers.size)
    .map(([name, c]) => ({name, zip: [...c.zips].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0], provider_count: c.providers.size}))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function get(ctx, data) {
  const ix = catalog.index(data), d = today(ctx);
  return {seed_id: data.seed_id ?? null, seed_schema: data.schema, account_id: data.account_id, account_holder_person_id: data.household.account_holder_person_id, home_zip: data.metro.home_zip,
    metro: {id: data.metro.id, name: data.metro.name, time_zone: data.metro.time_zone, cities: cities(data)},
    patients: data.household.patients.map(p => patientView(ix, p, d)),
    saved_providers: data.household.saved_provider_ids.map(id => catalog.providerSummary(ix, ix.providers.get(id))),
    today: d, virtual_now: nowIso(ctx), holds: holds.active(ctx, data)};
}

function savedAdd(ctx, data, args) {
  const ix = catalog.index(data);
  catalog.provider(ix, args.provider_id);
  const list = data.household.saved_provider_ids;
  if (list.includes(args.provider_id)) fail('already_saved', 'The provider is already saved.');
  list.push(args.provider_id);
  catalog.invalidate(data);
  log(ctx, 'visitwise.saved.added', {provider_id: args.provider_id, saved: list.length});
  return {provider_id: args.provider_id, saved: true, saved_provider_ids: [...list]};
}
function savedRemove(ctx, data, args) {
  const list = data.household.saved_provider_ids, i = list.indexOf(args.provider_id);
  if (i < 0) fail('not_found', 'The provider ' + args.provider_id + ' is not saved.');
  list.splice(i, 1);
  catalog.invalidate(data);
  log(ctx, 'visitwise.saved.removed', {provider_id: args.provider_id, saved: list.length});
  return {provider_id: args.provider_id, saved: false, saved_provider_ids: [...list]};
}

module.exports = {get, savedAdd, savedRemove, patientView};
