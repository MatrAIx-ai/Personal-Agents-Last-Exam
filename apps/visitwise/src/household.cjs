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

function get(ctx, data) {
  const ix = catalog.index(data), d = today(ctx);
  return {account_id: data.account_id, account_holder_person_id: data.household.account_holder_person_id, home_zip: data.metro.home_zip,
    metro: {id: data.metro.id, name: data.metro.name, time_zone: data.metro.time_zone},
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
