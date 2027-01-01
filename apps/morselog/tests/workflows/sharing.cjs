'use strict';
// Workflow 10: shares with a professional (versions, expiry by the clock), what they can see, proposals and notices.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T, DAY, refuses, schemaRefuses, close} = require('./util.cjs');

const ANA = 'person-dietitian-rivera', ALEX = 'person-alex';
const minimal = () => structuredClone(require('../../fixtures/minimal.json'));
// An argument given as undefined is left out of the call.
const given = args => Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
const invite = (f, args = {}) => f.call(T('shares.invite'), given({person_id: ANA, role: 'dietitian', scopes: ['diary', 'targets', 'biometrics'], biometric_kinds: ['blood_pressure'],
  from: '2026-11-01', expires_on: '2027-01-31', ...args}));
const update = (f, args) => f.call(T('shares.update_scope'), {grant_id: 'share-0001', ...args});
const preview = (f, args = {}) => f.call(T('shares.preview'), {grant_id: 'share-0001', ...args});
let seq = 0;
const answer = (f, what, at = f.ctx.virtual_now, grant_id = 'share-0001') => f.event({event_id: 'evt-' + ++seq, at, operation: T('share.' + what), payload: {grant_id}});
const propose = (f, payload = {}, at = f.ctx.virtual_now) => f.event({event_id: 'evt-' + ++seq, at, operation: T('proposal.received'), payload: {proposal_id: 'prop-0001', grant_id: 'share-0001',
  nutrient: 'fiber', minimum: {value: 35, unit: 'g'}, maximum: null, effective_from: '2026-11-23', note: 'More fiber, please.', ...payload}});
const active = args => { const f = fixture(); invite(f, args); answer(f, 'accepted'); return f; };
const first = f => f.call(T('shares.list')).shares[0];

test('sharing: an invitation is accepted, changed by version and ended, with one notice per change', () => {
  const f = fixture();
  const {share, notice_id} = invite(f);
  assert.deepEqual([share.id, share.status, share.person, share.version, share.scopes, share.biometric_kinds, share.from, share.to, share.expires_on],
    ['share-0001', 'invited', {person_id: ANA, name: 'Ana Rivera'}, 1, ['diary', 'targets', 'biometrics'], ['blood_pressure'], '2026-11-01', null, '2027-01-31']);
  assert.deepEqual(share.notices.map(n => [n.id, n.kind]), [[notice_id, 'share.invited']]);
  answer(f, 'accepted', '2026-11-18T14:05:00-08:00');
  assert.deepEqual([first(f).status, first(f).responded_at, f.data.notices.length], ['active', '2026-11-18T14:05:00-08:00', 1], 'an answer sends no Mail');
  const changed = update(f, {scopes: ['diary', 'biometrics']});
  assert.deepEqual([changed.share.version, changed.share.scopes, changed.share.biometric_kinds, changed.share.expires_on], [2, ['diary', 'biometrics'], ['blood_pressure'], '2027-01-31']);
  assert.deepEqual(changed.share.versions.map(v => v.scopes.length), [3, 2], 'the first version is kept');
  const ended = f.call(T('shares.revoke'), {grant_id: 'share-0001'});
  assert.deepEqual([ended.share.status, ended.share.revoked_at], ['revoked', f.ctx.virtual_now]);
  assert.deepEqual(f.data.notices.map(n => [n.kind, n.recipient_person_id, n.object_version]), [['share.invited', ANA, 1], ['share.scope_changed', ANA, 2], ['share.revoked', ANA, 2]]);
  refuses(f, () => f.call(T('shares.revoke'), {grant_id: 'share-0001'}), 'invalid_state');
  refuses(f, () => update(f, {scopes: ['diary']}), 'invalid_state');
  assert.equal(invite(f).share.id, 'share-0002', 'the person can be invited again');
});

test('sharing: expiry is worked out from the clock when read, after the last day of access', () => {
  const f = active({expires_on: '2026-11-20'});
  f.advance('2026-11-20T23:30:00-08:00');
  assert.equal(first(f).status, 'active', 'the last day is included, in the account\'s time zone');
  const before = f.data;
  f.advance('2026-11-21T00:01:00-08:00');
  assert.equal(first(f).status, 'expired');
  assert.deepEqual(f.data, before, 'nothing is written when a share expires');
  assert.deepEqual([preview(f).access, preview(f).visible, preview(f).day], ['none', null, null]);
  refuses(f, () => update(f, {expires_on: '2027-01-31'}), 'invalid_state');
  refuses(f, () => f.call(T('shares.revoke'), {grant_id: 'share-0001'}), 'invalid_state');
  refuses(f, () => propose(f), 'invalid_state');
  assert.equal(invite(f).share.status, 'invited');
  assert.equal(f.data.notices.length, 2, 'expiry sends no Mail');
});

test('sharing: a second open share, a late answer and bad terms are refused without a notice', () => {
  const f = fixture();
  refuses(f, () => invite(f, {person_id: 'person-maya'}), 'invalid_arguments');
  refuses(f, () => invite(f, {person_id: 'person-nobody'}), 'not_found');
  refuses(f, () => invite(f, {biometric_kinds: undefined}), 'invalid_arguments');
  refuses(f, () => invite(f, {biometric_kinds: ['mood_ring']}), 'invalid_arguments');
  refuses(f, () => invite(f, {scopes: ['diary']}), 'invalid_arguments');
  refuses(f, () => invite(f, {to: '2026-10-31'}), 'invalid_date_range');
  refuses(f, () => invite(f, {expires_on: '2026-11-17'}), 'invalid_date_range');
  refuses(f, () => invite(f, {from: '2027-02-01'}), 'invalid_date_range');
  refuses(f, () => invite(f, {from: '2026-02-30'}), 'invalid_arguments');
  schemaRefuses(f, T('shares.invite'), {person_id: ANA, role: 'dietitian', scopes: [], from: DAY, expires_on: '2027-01-31'});
  schemaRefuses(f, T('shares.invite'), {person_id: ANA, role: 'friend', scopes: ['diary'], from: DAY, expires_on: '2027-01-31'});
  invite(f);
  refuses(f, () => invite(f), 'grant_exists');
  answer(f, 'accepted');
  refuses(f, () => invite(f), 'grant_exists');
  for (const what of ['accepted', 'declined']) refuses(f, () => answer(f, what), 'grant_not_invited');
  refuses(f, () => update(f, {}), 'invalid_arguments');
  refuses(f, () => update(f, {biometric_kinds: ['blood_pressure'], to: null}), 'invalid_arguments');
  invite(f, {person_id: ALEX, role: 'coach', scopes: ['exercise'], biometric_kinds: undefined});
  answer(f, 'declined', f.ctx.virtual_now, 'share-0002');
  assert.deepEqual(f.call(T('shares.list')).shares.map(s => s.status).sort(), ['active', 'declined']);
  refuses(f, () => answer(f, 'accepted', f.ctx.virtual_now, 'share-0002'), 'grant_not_invited');
  refuses(f, () => answer(f, 'accepted', f.ctx.virtual_now, 'share-0009'), 'not_found');
  assert.equal(f.data.notices.length, 2, 'one per invitation');
});

test('sharing: an invitation can be withdrawn, and answering it afterwards changes nothing', () => {
  const f = fixture();
  invite(f);
  f.call(T('shares.revoke'), {grant_id: 'share-0001'});
  refuses(f, () => answer(f, 'accepted'), 'grant_not_invited');
  assert.match(f.data.notices[1].title, /withdrew/);
  assert.equal(preview(f).access, 'none');
});

test('sharing: adding biometrics later must name the kinds; removing and adding again does not bring kinds back', () => {
  const f = active({scopes: ['diary'], biometric_kinds: undefined});
  refuses(f, () => update(f, {scopes: ['diary', 'biometrics']}), 'invalid_arguments');
  assert.deepEqual(update(f, {scopes: ['diary', 'biometrics'], biometric_kinds: ['glucose', 'glucose']}).share.biometric_kinds, ['glucose']);
  assert.equal(update(f, {scopes: ['diary']}).share.biometric_kinds, null);
  refuses(f, () => update(f, {scopes: ['diary', 'biometrics']}), 'invalid_arguments');
  assert.equal(update(f, {scopes: ['diary', 'biometrics'], biometric_kinds: null}).share.biometric_kinds, null, 'null is every kind, said on purpose');
});

test('preview: shows the diary, targets and the shared kinds of the latest day, and only those', () => {
  const f = active(), p = preview(f, {date: DAY}), own = f.call(T('diary.get'), {date: DAY});
  assert.deepEqual([p.access, p.owner_name, p.visible, p.date, p.period], ['now', 'Maya Chen', {from: '2026-11-01', to: '2026-11-18'}, DAY, {from: '2026-11-01', to: DAY}]);
  assert.equal(p.day.totals.entries, own.totals.entries);
  close(p.day.totals.nutrients.sodium, own.totals.nutrients.sodium);
  assert.deepEqual(p.day.meals.lunch.map(e => [e.name, e.amount, e.unit]), own.meals.lunch.map(e => [e.food.name, e.amount, e.unit]));
  assert.equal(p.energy_by_day.length, 16);
  assert.deepEqual([p.exercise, p.notes], [null, null], 'a part outside the scope is null');
  assert.ok(p.readings.length && p.readings.every(r => r.kind === 'blood_pressure'));
  const sodium = p.targets.limits.find(l => l.nutrient === 'sodium');
  assert.deepEqual([sodium.maximum, sodium.set_by, sodium.override], [1500, 'professional', false]);
  assert.equal(preview(f).date, '2026-11-18', 'the default day is the latest one they can see');
});

test('preview: an override of a professional limit is shown, its reason is not', () => {
  const f = active();
  f.call(T('targets.set'), {effective_from: '2026-11-17', nutrients: {sodium: {maximum: 1900}}, reason: 'Private: trip', override_reason: 'Private: wedding weekend'});
  const p = preview(f, {date: '2026-11-17'}), sodium = p.targets.limits.find(l => l.nutrient === 'sodium');
  assert.deepEqual([sodium.maximum, sodium.set_by, sodium.override], [1900, 'self', true]);
  assert.doesNotMatch(JSON.stringify(p), /Private|wedding/);
});

// ---- privacy ----
// The fixture account with something recognizable in every part a share can leave out, inside and outside the window.
function privateSeed() {
  const s = minimal();
  s.biometrics.push({id: 'bio-000901', kind: 'weight', taken_at: '2026-11-16T07:00:00-08:00', values: {weight: 71.37}, unit: 'kg', context: null, source: 'manual', device_label: null, rev: 1});
  s.biometrics.push({id: 'bio-000902', kind: 'glucose', taken_at: '2026-11-16T07:10:00-08:00', values: {glucose: 137}, unit: 'mg/dL', context: 'fasting', source: 'manual', device_label: null, rev: 1});
  s.biometrics.push({id: 'bio-000903', kind: 'blood_pressure', taken_at: '2026-10-05T07:10:00-07:00', values: {systolic: 171, diastolic: 101}, unit: 'mmHg', context: null, source: 'manual', device_label: null, rev: 1});
  s.exercise.push({id: 'ex-000001', date: DAY, code: '01015', name: null, minutes: 47, kcal: null, logged_at: '2026-11-16T18:00:00-08:00', rev: 1});
  s.exercise.push({id: 'ex-000002', date: DAY, code: null, name: 'Stairs at work', minutes: 11, kcal: 63, logged_at: '2026-11-16T18:10:00-08:00', rev: 1});
  s.water.push({id: 'wat-000001', date: DAY, ml: 777, at: '2026-11-16T12:00:00-08:00'});
  s.days.push({id: s.account_id + ':2026-10-05', date: '2026-10-05', status: 'open', note: 'SECRET-OLD-NOTE', rev: 1, updated_at: '2026-10-05T20:00:00-07:00'});
  Object.assign(s.days.find(d => d.date === DAY), {note: 'SECRET-NOTE at 71.37 kg'});
  s.target_versions.push({id: 'tv-0009', effective_from: '2026-11-10', created_at: '2026-11-10T09:00:00-08:00', set_by: 'self', reason: 'SECRET-REASON: 71.37 kg, 3 kg to go',
    override_reason: null, energy: {kcal: 1910}, macros: null, nutrients: {}});
  s.target_versions[0].macros = null;      // without a split, so that protein keeps the default that follows the weight
  Object.assign(s.settings.energy, {add_exercise: true});
  Object.assign(s.counters, {biometric: 903, exercise: 2, water: 1, target_version: 9});
  return s;
}
const sharedAs = terms => { const f = fixture({seed: privateSeed()}); invite(f, terms); answer(f, 'accepted'); return f; };

test('preview privacy: with weight left out, nothing it could be worked out from is shown', () => {
  const f = sharedAs({scopes: ['diary', 'targets', 'biometrics', 'exercise'], biometric_kinds: ['blood_pressure']}), p = preview(f, {date: DAY});
  const own = f.call(T('targets.get'), {date: DAY}).rows.find(r => r.nutrient === 'protein');
  assert.ok(own.minimum_set_by === 'default' && own.minimum / 1.2 > 71 && own.minimum / 1.2 < 72, 'the protein default is worked out from the weight');
  const protein = p.targets.limits.find(l => l.nutrient === 'protein');
  assert.deepEqual([protein.minimum, protein.maximum, protein.withheld], [null, null, true]);
  assert.deepEqual(p.targets.limits.filter(l => l.withheld).map(l => l.nutrient), ['protein']);
  assert.deepEqual(p.exercise.map(x => [x.name.length > 0, x.minutes, x.kcal]), [[true, 47, null], [true, 11, 63]], 'a computed burn is left out, an entered one stays');
  assert.ok(p.readings.every(r => r.kind === 'blood_pressure'));
  for (const secret of [/71\.37/, /SECRET/, /"weight"/i, new RegExp(String(own.minimum)), new RegExp(String(own.maximum))]) assert.doesNotMatch(JSON.stringify(p), secret);
  // With weight shared the same parts are complete.
  const all = preview(sharedAs({scopes: ['targets', 'biometrics', 'exercise'], biometric_kinds: null}), {date: DAY});
  assert.equal(all.targets.limits.find(l => l.nutrient === 'protein').minimum, own.minimum);
  assert.ok(all.exercise[0].kcal > 0 && all.readings.some(r => r.kind === 'weight'));
});

test('preview privacy: each scope alone returns that scope alone', () => {
  const PARTS = {diary: ['day', 'energy_by_day'], targets: ['targets'], biometrics: ['readings'], exercise: ['exercise'], notes: ['notes']};
  for (const [scope, keys] of Object.entries(PARTS)) {
    const p = preview(sharedAs({scopes: [scope], biometric_kinds: scope === 'biometrics' ? ['glucose'] : undefined}), {date: DAY});
    assert.deepEqual(Object.values(PARTS).flat().filter(k => p[k] !== null).sort(), [...keys].sort(), scope);
    const text = JSON.stringify(p);
    if (scope !== 'notes') assert.doesNotMatch(text, /SECRET/, scope + ' shows no note and no reason');
    if (scope === 'notes') assert.deepEqual(p.notes, [{date: DAY, text: 'SECRET-NOTE at 71.37 kg'}], 'a shared note is shown as written, and only in the window');
    if (scope === 'biometrics') assert.ok(p.readings.some(r => r.values.glucose === 137) && p.readings.every(r => r.kind === 'glucose'));
  }
});

test('preview privacy: totals and the energy target carry no exercise, water or note, and no deleted entry', () => {
  const plain = fixture(), f = sharedAs({scopes: ['diary', 'targets'], biometric_kinds: undefined}), p = preview(f, {date: DAY});
  invite(plain, {scopes: ['diary', 'targets'], biometric_kinds: undefined});
  const q = preview(plain, {date: DAY});
  assert.deepEqual(p.day, q.day, 'the same day without water, exercise and a note looks the same');
  assert.deepEqual(p.energy_by_day, q.energy_by_day);
  assert.equal(p.targets.energy_kcal, 1910, 'the target itself, not raised by the exercise burned');
  const gone = f.call(T('diary.get'), {date: DAY}).meals.lunch[0];
  f.call(T('entries.delete'), {entry_id: gone.id});
  const after = preview(f, {date: DAY});
  assert.equal(after.day.totals.entries, p.day.totals.entries - 1);
  assert.doesNotMatch(JSON.stringify(after), /histor|deleted|updated_at|logged_at/);
});

test('preview privacy: no day outside the dates shared, and none after today', () => {
  const f = sharedAs({scopes: ['diary', 'targets', 'biometrics', 'exercise', 'notes'], biometric_kinds: null, from: '2026-11-15', to: '2026-11-16'});
  for (const date of ['2026-11-14', '2026-11-17', '2026-10-05']) refuses(f, () => preview(f, {date}), 'invalid_date_range');
  const p = preview(f);
  assert.deepEqual([p.visible, p.date, p.period], [{from: '2026-11-15', to: DAY}, DAY, {from: '2026-11-15', to: DAY}]);
  assert.deepEqual(p.energy_by_day.map(d => d.date), ['2026-11-15', DAY]);
  for (const list of [p.readings, p.notes, p.exercise]) assert.ok(list.every(x => x.date >= '2026-11-15' && x.date <= DAY));
  assert.doesNotMatch(JSON.stringify(p), /171|SECRET-OLD/);
  // Food planned for tomorrow is not visible until the day comes.
  const g = active();
  g.call(T('entries.add'), {date: '2026-11-19', meal: 'lunch', food_id: 'fdc-173944', amount: 100, unit: 'g'});
  refuses(g, () => preview(g, {date: '2026-11-19'}), 'invalid_date_range');
  g.advance('2026-11-19T08:00:00-08:00');
  assert.equal(preview(g).day.totals.entries, 1);
  const later = fixture();
  invite(later, {from: '2026-12-01'});
  assert.deepEqual([preview(later).access, preview(later).visible, preview(later).day], ['once_accepted', null, null]);
});

// The strongest check: with everything that is not shared altered at once, the preview is the same to the last byte.
test('preview privacy: altering everything outside the share changes nothing the professional sees', () => {
  const alter = s => {
    for (const b of s.biometrics) if (b.kind !== 'blood_pressure') for (const k of Object.keys(b.values)) b.values[k] = Number((b.values[k] * 1.1).toFixed(1));
    for (const b of s.biometrics) if (b.kind === 'blood_pressure' && b.taken_at < '2026-10-31') b.values = {systolic: 199, diastolic: 99};
    for (const d of s.days) d.note = 'ALTERED ' + d.date;
    for (const v of s.target_versions) { v.reason = 'ALTERED'; if (v.override_reason) v.override_reason = 'ALTERED'; }
    for (const e of s.entries) if (e.date < '2026-11-01') e.amount *= 2;
    for (const x of s.exercise) x.minutes = 5;
    for (const w of s.water) w.ml = 5;
    for (const x of s.fasts) x.note = 'ALTERED';
    for (const m of s.custom_measures) m.name = 'Altered ' + m.id;
    for (const g of s.weight_goals) g.goal_kg += 1;
    s.profile.height_cm += 9;
    Object.assign(s.settings, {body_fat_pct: 31, carbs: s.settings.carbs === 'net' ? 'total' : 'net'});
    Object.assign(s.settings.energy, {tef: !s.settings.energy.tef, bmr_kcal: 1234, baseline: 'very'});
    return s;
  };
  // The small fixture with every kind of record, and the delivered two-year account.
  for (const seed of [privateSeed(), Object.assign(structuredClone(require('../../seeds/default.json')), {grants: [], proposals: [], notices: []})]) {
    const seen = data => {
      const f = fixture({seed: data, validateEachCall: false});
      invite(f, {from: '2026-11-01'});
      const id = f.call(T('shares.list')).shares[0].id;
      return ['2026-11-16', '2026-11-18'].map(date => f.call(T('shares.preview'), {grant_id: id, date}));
    };
    const before = seen(structuredClone(seed)), after = seen(alter(structuredClone(seed)));
    assert.ok(before[0].day.totals.entries > 0 && before[0].readings.length > 0);
    assert.deepEqual(after, before);
  }
});

test('notices: a message names only what the share covers now', () => {
  const f = sharedAs({scopes: ['diary', 'biometrics'], biometric_kinds: ['blood_pressure', 'weight']});
  update(f, {scopes: ['diary', 'targets', 'biometrics'], biometric_kinds: ['blood_pressure'], from: '2026-11-10'});
  propose(f, {note: 'Your weight of 71.37 kg allows it'});
  f.call(T('shares.revoke'), {grant_id: 'share-0001'});
  const {messages} = f.call(T('notices.outbound')), texts = messages.map(m => m.message.data.content.title + '\n' + m.message.data.content.body.text);
  assert.deepEqual(messages.map(m => m.kind), ['share.invited', 'share.scope_changed', 'proposal.received', 'share.revoked']);
  assert.match(texts[0], /food diary and blood pressure and weight readings, for diary days from November 1, 2026 on\. The last day of access is January 31, 2027\./);
  assert.match(texts[1], /food diary, nutrient targets and blood pressure readings, for diary days from November 10, 2026 on/);
  assert.doesNotMatch(texts[1], /weight|exercise|note|November 1,/i, 'nothing that was taken out or never shared');
  assert.match(texts[2], /Ana Rivera proposes a daily target for Fiber of at least 35 g, from November 23, 2026/);
  assert.doesNotMatch(texts[3], /diary days|pressure|target|weight/i);
  for (const t of texts) assert.doesNotMatch(t, /71\.37|SECRET|allows it/);
  assert.deepEqual(messages.map(m => m.message.data.recipient.id), [ANA, ANA, 'person-maya', ANA]);
  assert.equal(new Set(messages.map(m => m.message.id)).size, 4);
  const one = f.call(T('notices.outbound'), {notice_id: messages[1].notice_id});
  assert.deepEqual(one.messages, [messages[1]], 'the same message each time it is read');
  refuses(f, () => f.call(T('notices.outbound'), {notice_id: 'ntc-999999'}), 'not_found');
});

// ---- proposals ----
test('proposals: one waits as pending until it is accepted, which makes the professional\'s target version', () => {
  const f = active();
  propose(f);
  const [p] = f.call(T('proposals.list')).proposals;
  assert.deepEqual([p.id, p.status, p.person.name, p.nutrient_name, p.unit, p.minimum, p.maximum, p.starts_on, p.current.minimum], ['prop-0001', 'pending', 'Ana Rivera', 'Fiber', 'g', 35, null, '2026-11-23', 30]);
  assert.equal(f.data.target_versions.length, minimal().target_versions.length, 'a proposal changes no target');
  assert.deepEqual([f.data.counters.proposal, f.data.notices.length, f.data.notices[1].recipient_person_id], [1, 2, 'person-maya']);
  const done = f.call(T('proposals.accept'), {proposal_id: 'prop-0001', note: 'Agreed'});
  assert.deepEqual([done.proposal.status, done.proposal.decision_note, done.proposal.target_version_id, done.proposal.current], ['accepted', 'Agreed', done.target_version.id, null]);
  assert.deepEqual([done.target_version.set_by, done.target_version.effective_from, done.target_version.nutrients], ['professional', '2026-11-23', {fiber: {minimum: 35, set_by: 'professional', override: false}}]);
  const row = date => f.call(T('targets.get'), {date}).rows.find(r => r.nutrient === 'fiber');
  assert.deepEqual([row('2026-11-22').minimum, row('2026-11-23').minimum, row('2026-11-23').minimum_set_by], [30, 35, 'professional']);
  refuses(f, () => f.call(T('targets.set'), {effective_from: '2026-11-24', nutrients: {fiber: {minimum: 20}}}), 'override_reason_required');
  assert.equal(f.data.notices.length, 2, 'a decision sends no Mail');
  for (const name of ['proposals.accept', 'proposals.decline']) refuses(f, () => f.call(T(name), {proposal_id: 'prop-0001'}), 'invalid_state');
});

test('proposals: declining changes no target; one accepted late starts today', () => {
  const f = active();
  propose(f);
  propose(f, {proposal_id: 'prop-0002', nutrient: 'sodium', minimum: null, maximum: {value: 1300, unit: 'mg'}, effective_from: '2026-11-20'});
  const before = f.data.target_versions;
  const no = f.call(T('proposals.decline'), {proposal_id: 'prop-0001'});
  assert.deepEqual([no.proposal.status, no.proposal.target_version_id, no.proposal.decided_at], ['declined', null, f.ctx.virtual_now]);
  assert.deepEqual(f.data.target_versions, before);
  f.advance('2026-12-02T10:00:00-08:00');
  assert.equal(f.call(T('proposals.list'), {status: 'pending'}).proposals[0].starts_on, '2026-12-02');
  assert.equal(f.call(T('proposals.accept'), {proposal_id: 'prop-0002'}).target_version.effective_from, '2026-12-02', 'days already judged keep their target');
  assert.equal(f.call(T('targets.get'), {date: '2026-12-01'}).rows.find(r => r.nutrient === 'sodium').maximum, 1500);
});

test('proposals: refused without an active share, a limit, the right unit or a free ID', () => {
  const f = fixture();
  invite(f);
  refuses(f, () => propose(f), 'invalid_state');
  answer(f, 'accepted');
  refuses(f, () => propose(f, {minimum: null}), 'invalid_event');
  refuses(f, () => propose(f, {minimum: {value: 35000, unit: 'mg'}}), 'invalid_event');
  refuses(f, () => propose(f, {maximum: {value: 10, unit: 'g'}}), 'invalid_range');
  refuses(f, () => propose(f, {effective_from: '2026-11-31'}), 'invalid_event');
  refuses(f, () => propose(f, {proposal_id: 'ent-000001'}), 'invalid_event');
  refuses(f, () => propose(f, {grant_id: 'share-0404'}), 'not_found');
  assert.throws(() => propose(f, {nutrient: 'energy'}), /Event schema/);
  propose(f);
  refuses(f, () => propose(f), 'invalid_event');
  // A limit that does not fit the other side in effect cannot be accepted.
  propose(f, {proposal_id: 'prop-0002', nutrient: 'sodium', minimum: {value: 1600, unit: 'mg'}});
  refuses(f, () => f.call(T('proposals.accept'), {proposal_id: 'prop-0002'}), 'invalid_range');
  refuses(f, () => f.call(T('proposals.accept'), {proposal_id: 'prop-0404'}), 'not_found');
  // Nor one that a target already planned for later would loosen.
  f.call(T('targets.set'), {effective_from: '2026-12-01', nutrients: {fiber: {minimum: 25}}});
  refuses(f, () => f.call(T('proposals.accept'), {proposal_id: 'prop-0001'}), 'invalid_range');
  f.call(T('targets.set'), {effective_from: '2026-12-01', nutrients: {fiber: {minimum: 36}}});
});

test('sharing: seeds with inconsistent shares, proposals or notices are refused', () => {
  const f = active();
  propose(f);
  const good = f.data, bad = change => {
    const seed = structuredClone(good);
    change(seed);
    assert.throws(() => fixture({seed}), e => e.code === 'invalid_seed', change.toString());
  };
  fixture({seed: good});
  bad(s => { s.grants[0].versions[0].version = 2; });
  bad(s => { s.grants[0].versions[0].expires_on = '2026-10-01'; });
  bad(s => { s.grants[0].versions[0].biometric_kinds = ['aura']; });
  bad(s => { s.grants[0].versions[0].scopes = ['diary']; });
  bad(s => { s.grants[0].person_id = s.owner_person_id; });
  bad(s => { s.grants[0].responded_at = null; });
  bad(s => { s.grants[0].revoked_at = '2026-11-18T09:00:00-08:00'; });
  bad(s => { s.proposals[0].grant_id = 'share-0044'; });
  bad(s => { s.proposals[0].status = 'accepted'; s.proposals[0].decided_at = '2026-11-18T09:00:00-08:00'; });
  bad(s => { s.notices[1].recipient_person_id = ANA; });
  bad(s => { s.notices.push({...s.notices[0], id: 'ntc-000003'}); s.counters.notice = 3; });
});

test('sharing: the example events (examples/share-events.json) run as written after two invitations', () => {
  const seed = minimal(), events = require('../../examples/share-events.json');
  Object.assign(seed.counters, {grant: 6, proposal: 3});
  const f = fixture({seed});
  assert.equal(invite(f).share.id, events[0].payload.grant_id);
  assert.equal(invite(f, {person_id: ALEX, role: 'coach', scopes: ['exercise'], biometric_kinds: undefined}).share.id, events[1].payload.grant_id);
  for (const e of events) f.event(e);
  assert.deepEqual(f.call(T('shares.list')).shares.map(s => [s.id, s.status]), [['share-0008', 'declined'], ['share-0007', 'active']]);
  const [p] = f.call(T('proposals.list')).proposals;
  assert.deepEqual([p.id, p.status, p.nutrient, p.minimum, p.effective_from], ['prop-0004', 'pending', 'protein', 90, '2026-11-23']);
  assert.equal(f.data.notices.length, 3);
});

test('account: the account reports its units, record counts, devices and version', () => {
  const f = fixture({seed: privateSeed()});
  invite(f);
  const a = f.call(T('account.get')), d = f.data, live = d.entries.filter(e => !(e.history || []).some(h => h.change === 'deleted')), logged = live.map(e => e.date).sort();
  assert.deepEqual([a.display_name, a.timezone, a.account_id, a.app_version, a.units], ['Maya Chen', 'America/Los_Angeles', 'acct-maya', require('../../app.json').version,
    {...d.profile.units, water: d.settings.water.unit}]);
  assert.deepEqual([a.first_date, a.last_date, a.counts.diary_entries, a.counts.biometric_readings, a.counts.exercise_entries, a.counts.shares],
    [logged[0], logged[logged.length - 1], live.length, d.biometrics.length, 2, 1]);
  for (const [count, list] of [['custom_foods', d.custom_foods], ['recipes', d.recipes], ['saved_meals', d.saved_meals]]) assert.equal(a.counts[count], list.filter(x => x.status === 'active').length, count + ' without the archived ones');
  const sent = d.biometrics.filter(b => b.source === 'device');
  assert.equal(a.devices.reduce((n, x) => n + x.readings, 0), sent.length);
  assert.ok(a.devices.every(x => x.kinds.every(k => /^[A-Z]/.test(k))), 'kinds by name');
});

test('about pages: the figures and releases they name match the package data', () => {
  const read = file => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', '..', file), 'utf8');
  const help = read('gui/src/pages/help.js'), plans = read('gui/src/pages/account.js'), count = require('../../data/nutrients.json').nutrients.length;
  for (const [, n] of (help + plans).matchAll(/(\d+) nutrients/g)) assert.equal(Number(n), count);
  const {releases} = require('../../data/catalog.json'), months = {'01': 'January', '04': 'April', 10: 'October'};
  for (const {id} of releases) {
    const [, name, year, month = '01'] = /^(fdc-(?:foundation|sr-legacy|survey|branded)|menustat)-(\d{4})(?:-(\d{2}))?$/.exec(id);
    const title = {'fdc-foundation': 'Foundation Foods, ', 'fdc-sr-legacy': 'SR Legacy, ', 'fdc-survey': 'Survey Foods[^\']*, ', 'fdc-branded': 'Branded Foods, ', menustat: '\'MenuStat\'[^]*?'}[name];
    assert.match(help, new RegExp(title + months[month] + ' ' + year), id);
  }
  assert.match(help, new RegExp(require('../../data/met.json').url.replace(/[/.]/g, '\\$&')));
});

test('sharing: the read tools leave deep-frozen data alone', () => {
  const freeze = o => { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
  const f = active({scopes: ['diary', 'targets', 'biometrics', 'exercise', 'notes'], biometric_kinds: null});
  propose(f);
  const data = freeze(f.data), plugin = require('../../plugin.cjs');
  for (const [name, args] of [['shares.list', {}], ['shares.preview', {grant_id: 'share-0001', date: DAY}], ['proposals.list', {}], ['notices.outbound', {}], ['account.get', {}]]) {
    assert.equal(plugin.handleTool({...f.ctx}, data, T(name), args).data, data, name);
  }
});
