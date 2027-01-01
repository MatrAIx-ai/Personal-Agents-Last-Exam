#!/usr/bin/env node
'use strict';
// Prints accounts the way a person would read them, from the App's own views: node tools/users/show.cjs seeds/default.json [...]
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../../plugin.cjs');

function show(file, binding) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8')), ctx = {app_id: 'visitwise', role: 'agent', virtual_now: data.virtual_now, binding}, call = (n, a = {}) => plugin.handleTool(ctx, data, 'visitwise.' + n, a).result;
  const home = call('household.get'), acc = call('account.get').account, out = [];
  out.push('=== ' + data.seed_id + ' | ' + home.metro.name + ' ' + data.home_zip + ' | ' + acc.email + ' ' + acc.phone + ' | ' + acc.address.street + ', ' + acc.address.city + ' | ' + acc.preferred_language + ' | since ' + acc.created_at.slice(0, 16));
  for (const p of data.household.patients) out.push('  ' + p.id + ' ' + p.first_name + ' ' + p.last_name + ', ' + p.birth_date + ', ' + p.sex + ', ' + p.relationship + (p.guardian_person_id ? ', guardian ' + p.guardian_person_id : '') + (p.added_at ? ', added ' + p.added_at.slice(0, 10) : '') + (p.archived_at ? ', removed ' + p.archived_at.slice(0, 10) : '') +
    p.coverages.map(c => ' [' + c.plan_id + ' ' + c.member_id + ' ' + c.from + '..' + (c.to || '') + ']').join(''));
  const first = new Map(data.household.patients.map(p => [p.id, p.first_name]));
  for (const a of call('appointments.list', {when: 'all'}).appointments.reverse()) {
    out.push(a.start.slice(2, 16).replace('T', ' ') + ' ' + first.get(a.patient.id).padEnd(9) + ' ' + a.visit_reason.label + ' | ' + a.provider.display_name + ' (' + a.provider.primary_specialty.label + '), ' + a.practice.name + (a.visit_type === 'video' ? ' VIDEO' : '') + ' | ' + a.status.toUpperCase() + ' ' + a.patient_status + ' | ' +
      (a.coverage.kind === 'plan' ? a.coverage.plan_id : 'self-pay') + (a.coverage_check && !['ok', 'self_pay'].includes(a.coverage_check) ? ' !' + a.coverage_check : '') + ' | booked ' + a.booked_at.slice(2, 16).replace('T', ' ') + (a.replaces ? ' replaces ' + a.replaces : '') + (a.cancel_reason ? ' (' + a.cancel_reason.label + ')' : '') + (a.upcoming && a.cancellation.inside_window ? ' INSIDE WINDOW' : '') + (a.upcoming && a.intake.missing.length ? ' FORM OPEN ' + a.intake.missing : ''));
    out.push('      ' + JSON.stringify(a.intake_answers) + (a.note ? ' note: ' + a.note : '') + (a.fee ? ' FEE ' + a.fee.kind + ' ' + a.fee.amount_cents / 100 + ' ' + a.fee.status : ''));
  }
  for (const x of call('reviews.mine').reviews) out.push('review ' + x.submitted_at.slice(0, 16) + ' ' + x.provider_name + ' ' + Object.values(x.ratings).join('/') + ' "' + x.text + '"' + (x.updated_at ? ' (edited ' + x.updated_at.slice(0, 10) + ')' : ''));
  for (const s of data.saved) out.push('saved ' + s.saved_at.slice(0, 16) + ' ' + call('providers.get', {provider_id: s.provider_id}).provider.display_name);
  const kinds = {};
  for (const n of data.notices) kinds[n.kind] = (kinds[n.kind] || 0) + 1;
  out.push('notices ' + data.notices.length + ' (' + data.notices.filter(n => !n.read_at).length + ' unread) ' + JSON.stringify(kinds));
  return out.join('\n');
}
module.exports = {show};
if (require.main === module) {
  const {bindingOf, everyone} = require('./build.cjs'), binding = bindingOf(everyone());
  for (const f of process.argv.slice(2)) console.log(show(path.resolve(f), binding));
}
