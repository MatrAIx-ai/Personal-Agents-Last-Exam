'use strict';
// seeds/index.json: one row per account (who, where, what is in it, size and hash) and, for writing tasks, which account
// holds which situation at the start of a run. Every count and every situation is read from the finished account through the
// App's own tools; only the words about a household come from its persona.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../../plugin.cjs');
const packageData = require('../../src/data.cjs');
const network = require('../../src/network.cjs');
const {ageOn, addDays, activeOn} = require('../../src/common.cjs');

const tally = (list, key) => list.reduce((m, x) => { const k = key(x); m[k] = (m[k] || 0) + 1; return m; }, {});
// What a household did, without the notices the App wrote about it: the 25 to 60 records of an account.
function recordsOf(data) {
  const since = data.account.created_at, plans = data.household.patients.flatMap(p => p.coverages);
  const r = {visits: data.appointments.length, fees: data.fees.length, reviews: data.reviews.length, saved: data.saved.length,
    plan_changes: plans.filter(c => c.added_at && c.added_at > since).length, family_changes: data.household.patients.filter(p => p.added_at).length + data.household.patients.filter(p => p.archived_at).length};
  return {total: Object.values(r).reduce((a, b) => a + b, 0), ...r, notices: data.notices.length, visits_by_status: tally(data.appointments, a => a.status)};
}
const CASES = {
  plan_change_in_january: 'A person got another plan of the same kind on January 1 of 2026 or 2027',
  child_on_another_plan: 'A child\'s medical plan today is not the account holder\'s',
  inside_cancellation_window: 'An upcoming visit that costs a fee if it is canceled now',
  plan_no_longer_accepted: 'An upcoming visit whose plan the clinician does not take on its date',
  plan_ends_before_visit: 'An upcoming visit booked under a plan that has ended by its date',
  unfinished_intake: 'An upcoming visit with a required intake question unanswered',
  review_to_write: 'A visit completed in the last three weeks without a review',
  returning_patient: 'An upcoming visit with a practice the patient has been to',
  first_visit_upcoming: 'An upcoming first visit to a practice',
  books_for_an_adult: 'The account holder also books for a parent or another adult',
  grandchild_or_other_child: 'The account holder is the guardian of a child who is not the holder\'s own',
  office_moved_visit: 'An upcoming visit moved by a simulated practice-side change',
  office_canceled_visit: 'A visit canceled by a simulated practice-side change',
  late_fee: 'A late-cancellation fee on record', missed_visit_fee: 'A missed-visit fee on record', waived_fee: 'A fee that was waived',
  no_medical_plan: 'The account holder has no medical plan today', self_pay_visit_upcoming: 'An upcoming visit the patient pays',
  same_day_visits: 'Two people of the household have upcoming visits on one day', three_or_more_upcoming: 'At least three upcoming visits',
  reminders_off: 'Email reminders are switched off', many_unread_notices: 'Ten or more unread notices', removed_person: 'A person was removed from the household',
  saved_clinician_closed: 'A saved clinician is not taking new patients',
  not_signed_up: 'Nobody has signed up yet: the run starts logged out with an empty account (to_do has the form, the card and the family)',
  moved_home: 'The household moved to another address', password_was_reset: 'The password was reset at least once', signed_out: 'Nobody is signed in'
};
function casesOf(data, binding, persona) {
  packageData.useCatalog(null);
  const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: data.virtual_now, binding}, call = (n, a = {}) => plugin.handleTool(ctx, data, 'visitwise.' + n, a).result;
  const upcoming = call('appointments.list', {when: 'upcoming'}).appointments, all = call('appointments.list', {when: 'all'}).appointments, today = call('household.get').today, store = packageData.get().store, out = {};
  if (!data.account.registered) return {not_signed_up: [data.account_id], signed_out: [data.account_id]};
  const put = (name, rows) => { if (rows.length) out[name] = [...new Set(rows)]; };
  const kind = c => store.plans.get(c.plan_id).kind, people = data.household.patients, me = people.find(p => p.relationship === 'self'), medical = p => p.coverages.find(c => kind(c) === 'medical' && activeOn(c, today));
  put('plan_change_in_january', people.filter(p => p.coverages.some(c => /^202[67]-01-01$/.test(c.from) && p.coverages.some(o => o !== c && kind(o) === kind(c) && o.from < c.from && o.plan_id !== c.plan_id))).map(p => p.id));
  put('child_on_another_plan', people.filter(p => p.relationship === 'child' && !p.archived_at && medical(p) && medical(me) && medical(p).plan_id !== medical(me).plan_id).map(p => p.id));
  put('inside_cancellation_window', upcoming.filter(a => a.cancellation.fee_if_cancelled_now_cents > 0).map(a => a.id));
  put('plan_no_longer_accepted', upcoming.filter(a => a.coverage_check === 'out_of_network').map(a => a.id));
  put('plan_ends_before_visit', upcoming.filter(a => a.coverage_check === 'coverage_not_active').map(a => a.id));
  put('unfinished_intake', upcoming.filter(a => a.intake.missing.length && a.intake.can_update).map(a => a.id));
  put('review_to_write', all.filter(a => a.review.can_review && a.start.slice(0, 10) >= addDays(today, -21)).map(a => a.id));
  put('returning_patient', upcoming.filter(a => a.patient_status === 'returning').map(a => a.id));
  put('first_visit_upcoming', upcoming.filter(a => a.patient_status === 'new').map(a => a.id));
  put('books_for_an_adult', people.filter(p => p !== me && !p.archived_at && ['parent', 'other'].includes(p.relationship) && ageOn(p.birth_date, today) >= 18).map(p => p.id));
  put('grandchild_or_other_child', people.filter(p => p.relationship === 'other' && ageOn(p.birth_date, today) < 18).map(p => p.id));
  put('office_moved_visit', upcoming.filter(a => a.moved_by_practice).map(a => a.id));
  put('office_canceled_visit', all.filter(a => a.status === 'cancelled_by_practice').map(a => a.id));
  put('late_fee', data.fees.filter(f => f.kind === 'late_cancel' && f.status === 'recorded').map(f => f.appointment_id));
  put('missed_visit_fee', data.fees.filter(f => f.kind === 'no_show' && f.status === 'recorded').map(f => f.appointment_id));
  put('waived_fee', data.fees.filter(f => f.status === 'waived').map(f => f.appointment_id));
  if (!medical(me)) put('no_medical_plan', [me.id]);
  put('self_pay_visit_upcoming', upcoming.filter(a => a.coverage.kind === 'self_pay').map(a => a.id));
  put('same_day_visits', upcoming.filter(a => upcoming.some(b => b.patient.id !== a.patient.id && b.start.slice(0, 10) === a.start.slice(0, 10))).map(a => a.id));
  if (upcoming.length >= 3) put('three_or_more_upcoming', upcoming.map(a => a.id));
  if (data.preferences?.reminders_email === false) put('reminders_off', [data.account_id]);
  if (data.notices.filter(n => !n.read_at).length >= 10) put('many_unread_notices', [data.account_id]);
  put('removed_person', people.filter(p => p.archived_at).map(p => p.id));
  put('saved_clinician_closed', call('care_team.get').clinicians.filter(c => c.saved && !network.acceptingOn(store.locate('provider', c.provider.id, data.home_metro).providers.get(c.provider.id), today)).map(c => c.provider.id));
  if (persona.actions.some(a => a.verb === 'address')) put('moved_home', [data.account_id]);
  if ((data.password_resets || []).length) put('password_was_reset', [data.account_id]);
  if (data.session && !data.session.signed_in) put('signed_out', [data.account_id]);
  return out;
}
function indexText(dir, list, results, binding, now) {
  const made = new Map(results.flatMap(r => r.made).map(m => [m.id, m])), store = packageData.get().store, cases = Object.fromEntries(Object.keys(CASES).map(k => [k, []])), rows = [], cities = {};
  for (const p of list) {
    const m = made.get(p.id), body = fs.readFileSync(path.join(dir, m.file)), data = JSON.parse(body), metro = store.metros.get(data.home_metro), records = recordsOf(data), today = now.slice(0, 10), mine = casesOf(data, binding, p), self = data.household.patients.find(x => x.relationship === 'self') || p.sign_up;
    for (const [k, v] of Object.entries(mine)) cases[k].push({id: p.id, where: v});
    const c = cities[metro.id] = cities[metro.id] || {name: metro.name, accounts: 0, records: 0, visits: 0, notices: 0};
    c.accounts++; c.records += records.total; c.visits += records.visits; c.notices += records.notices;
    rows.push({id: p.id, file: 'seeds/' + m.file, account_id: data.account_id, name: self.first_name + ' ' + self.last_name,
      city: metro.id, tz: metro.tz, zip: data.home_zip, language: data.account.preferred_language, about: p.about, traits: p.traits, ...(m.to_do ? {to_do: m.to_do} : {}),
      household: data.household.patients.filter(x => !x.archived_at).map(x => ({id: x.id, name: x.first_name + ' ' + x.last_name, relationship: x.relationship, age: ageOn(x.birth_date, today)})),
      plans: [...new Set(data.household.patients.flatMap(x => x.coverages.filter(k => activeOn(k, today)).map(k => k.plan_id)))].sort(), cases: Object.keys(mine), records, bytes: body.length, sha256: crypto.createHash('sha256').update(body).digest('hex')});
  }
  const line = v => JSON.stringify(v), block = (v, pad) => '{\n' + Object.entries(v).map(([k, x]) => pad + '  ' + line(k) + ': ' + line(x)).join(',\n') + '\n' + pad + '}';
  return '{\n  "schema": "visitwise.seeds.v1",\n  "clock": ' + line(now) + ',\n  "note": ' + line('Every person here is invented; the clinicians, practices and plans they use are the package catalog\'s. Built by tools/users/build.cjs. "records.total" leaves out the notices the App writes about the others.') +
    ',\n  "cities": ' + block(cities, '  ') + ',\n  "case_meanings": ' + block(CASES, '  ') + ',\n  "cases": ' + block(cases, '  ') + ',\n  "accounts": [\n' + rows.map(x => '    ' + line(x)).join(',\n') + '\n  ]\n}\n';
}
module.exports = {indexText, recordsOf, casesOf, CASES};
