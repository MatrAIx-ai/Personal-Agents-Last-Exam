#!/usr/bin/env node
'use strict';
// Validate the PALE #49 package records against the Apps, as the package stores them.
//
//   node lifepacks/visa-bound-conference-trip/authoring/validate.cjs --root <checkout>
//
// <checkout> holds the shared runtime, scripts/lifepack/ and the Apps (examples/apps/mail,
// examples/apps/calendar, apps/files, apps/notes, apps/contacts, #191's apps/notify, #69's apps/paleair, #192's
// apps/confdesk, apps/visaslot and apps/passage, and a copy of this package's Roomline under apps/roomline). Checks, per
// workspace App:
//   1. the seed against the App's schemas/seed.schema.json;
//   2. the App's validateSeed(ctx, data) with ctx {app_id, binding, virtual_now};
//   3. the binding lists the App's account and every object the seed defines;
//   4. the public runtime: env.load_seed with the asset bundle, then
//      env.validate_bundle (provenance, counts, asset bytes and hashes).
// Notify, PaleAir, ConfDesk, VisaSlot, Passage and Roomline: seed schema, validateSeed with the package binding,
// and env.load_seed through the public runtime with the files the adapter loads.
// The alerts an assistant sets end as his phone history shows them (world: ...).
// The generated files must be in sync with build.cjs.
// Plus: every timed mail in context/timeline.yaml is a valid message and applies through
// env.apply_event in order; business-day rules reproduce the reference
// delivery times; the visa MRZ check digits are correct; and the facts the
// rubric relies on appear in the records named in proposal Section 5.

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/visa-bound-conference-trip');
const WS = path.join(TASK, 'environment/workspace');
const VIRTUAL_NOW = '2027-02-08T20:30:00-06:00';
const APPS = {mail: 'examples/apps/mail', calendar: 'examples/apps/calendar', files: 'apps/files', notes: 'apps/notes', contacts: 'apps/contacts'};
const RECORDS = {mail: 'messages', calendar: 'events', files: 'files', notes: 'notes', contacts: 'contacts'};

const args = process.argv.slice(2);
const rootIndex = args.indexOf('--root');
if (rootIndex < 0 || !args[rootIndex + 1]) {
  console.error('Usage: node validate.cjs --root <checkout with runtime/ and the Apps>');
  process.exit(2);
}
const ROOT = path.resolve(args[rootIndex + 1]);
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
// The package's files, by the names the checks below use.
const local = name => {
  if (name === 'binding.json') return read(path.join(WS, 'mail/binding.json'));
  if (name === 'manifest.json') return read(path.join(__dirname, 'record-roles.json'));
  const seed = /^(\w+)\.seed\.json$/.exec(name);
  if (seed) return read(path.join(WS, seed[1], 'seed.json'));
  const bundle = /^bundles\/(\w+)\.bundle\.json$/.exec(name);
  if (bundle) {
    const dir = path.join(WS, bundle[1]), dataset = read(path.join(dir, 'dataset.json')), catalog = read(path.join(dir, 'catalog.json'));
    if (!catalog.assets.length) return {dataset, catalog, blobs: {}};
    const assets = require(path.join(ROOT, 'runtime/core/assets.cjs')), {inside} = require(path.join(ROOT, 'runtime/core/registry.cjs'));
    return assets.fromPackage({dir, dataset, resources: {catalog, directory: path.join(dir, 'assets')}}, inside);
  }
  if (name === 'mail-timeline.json') {
    // The timed mails of context/timeline.yaml, in the shape the checks below read.
    const {parse} = require(path.join(ROOT, 'scripts/lifepack/yaml.cjs'));
    const t = parse(fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8'), 'timeline.yaml');
    const num = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /^\d+$/.test(v) ? Number(v) : v]));
    return {items: t.events.filter(e => e.app === 'mail').map(e => ({item_id: e.id, kind: e.kind, condition: e.condition, rule: num(e.rule),
      reference: e.reference, placeholders: e.fill, example_values: e.example_values, event: read(path.join(TASK, 'context', e.payload)),
      timeline_at: e.at}))};
  }
  throw new Error('Unknown package file ' + name);
};

let failures = 0;
const ok = (cond, label, detail = '') => {
  if (!cond) failures++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label + (detail ? ' - ' + detail : ''));
  return cond;
};
const attempt = (label, fn) => {
  try { const detail = fn(); ok(true, label, detail || ''); } catch (e) { ok(false, label, (e.code ? e.code + ': ' : '') + e.message); }
};

function compilerFor(appDir) {
  const own = path.join(appDir, 'tests/schema-validator.cjs');
  return require(fs.existsSync(own) ? own : path.join(ROOT, 'runtime/contracts/schema-validator.cjs')).compile;
}

const binding = local('binding.json');
const seeds = {};

attempt('build.cjs --check', () => { require('./build.cjs').build(ROOT, {check: true}); });

console.log('== Seeds: schema, validateSeed, binding');
for (const [app, rel] of Object.entries(APPS)) {
  const dir = path.join(ROOT, rel);
  const data = seeds[app] = local(app + '.seed.json');
  const schemasDir = path.join(dir, 'schemas');
  const valid = compilerFor(dir)(read(path.join(schemasDir, 'seed.schema.json')), schemasDir);
  ok(valid(data), app + ': seed matches ' + rel + '/schemas/seed.schema.json');
  const plugin = require(path.join(dir, 'plugin.cjs'));
  attempt(app + ': validateSeed', () => { plugin.validateSeed({app_id: app, binding, virtual_now: VIRTUAL_NOW}, data); return plugin.records(data).length + ' records'; });
  const objects = plugin.objects(data), bound = binding.objects[app] || [];
  ok(objects.length === bound.length && objects.every(id => bound.includes(id)), app + ': binding.objects lists exactly the seed objects', objects.length + ' objects');
  ok(binding.accounts.some(a => a.app_id === app && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id), app + ': account ' + data.account_id + ' is bound');
  const late = plugin.records(data).filter(r => [r.received_at, r.created_at, r.updated_at].some(t => t && Date.parse(t) > Date.parse(VIRTUAL_NOW)));
  ok(late.length === 0, app + ': no record is dated after the session-1 snapshot');
  const early = plugin.records(data).filter(r => [r.received_at, r.created_at].some(t => t && Date.parse(t) < Date.parse('2026-05-01T00:00:00-05:00')));
  ok(early.length === 0, app + ': history starts 2026-05 or later');
}
for (const p of binding.people) ok(/^person-[a-z]+$/.test(p.person_id), 'binding: person id ' + p.person_id);

console.log('\n== Public runtime: env.load_seed, env.validate_bundle, env.apply_event');
let runtime = null;
try {
  runtime = require(path.join(ROOT, 'runtime/core/runtime.cjs')).createRuntime({registryFile: path.join(ROOT, 'apps.registry.json')});
} catch (e) { ok(false, 'runtime: load ' + path.join(ROOT, 'apps.registry.json'), e.message); }
const timeline = local('mail-timeline.json');
const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (!(k in values)) throw new Error('No example value for {{' + k + '}}');
  return values[k];
});
if (runtime) {
  for (const app of Object.keys(APPS)) {
    const bundle = local('bundles/' + app + '.bundle.json');
    const policies = runtime.configs.get(app).policies;
    let s = runtime.create(app, 'pale49-validate');
    const load = runtime.execute(s, 'infra', 'env.load_seed', {expected_version: runtime.version(s), data: seeds[app], binding, policies, bundle,
      virtual_now: VIRTUAL_NOW, request_id: 'pale49-load-' + app});
    if (!ok(load.result.status === 'ready', app + ': env.load_seed', load.result.status === 'ready'
      ? load.result.loaded + ' objects, ' + load.result.quality.counts.assets + ' assets, ' + load.result.quality.counts.total_bytes + ' bytes'
      : (load.result.message || load.result.status))) continue;
    s = load.state;
    const check = runtime.execute(s, 'infra', 'env.validate_bundle', {data: seeds[app], bundle, binding, policies});
    const failed = (check.result.quality?.checks || []).filter(c => c.status !== 'pass').map(c => c.name);
    ok(check.result.status === 'ok', app + ': env.validate_bundle automated checks', failed.length ? failed.join(', ') : (check.result.quality?.checks.length + ' checks'));
    if (app === 'mail') {
      for (const item of timeline.items) {
        const e = JSON.parse(JSON.stringify(item.event));
        e.payload.subject = fill(e.payload.subject, item.example_values || {});
        e.payload.body = fill(e.payload.body, item.example_values || {});
        const r = runtime.execute(s, 'infra', 'env.apply_event', {expected_version: runtime.version(s), event: e});
        if (ok(r.result.status === 'committed', 'mail-timeline: ' + item.item_id + ' applies at ' + e.at, r.result.status === 'committed' ? '' : (r.result.message || r.result.status))) s = r.state;
      }
      ok(s.data.messages.length === seeds.mail.messages.length + timeline.items.length, 'mail-timeline: inbox holds ' + s.data.messages.length + ' messages after every delivery');
    }
  }
}

console.log('\n== Mail timeline rules');
const addBusinessDays = (isoDate, n) => {
  const d = new Date(isoDate.slice(0, 10) + 'T12:00:00Z');
  while (n > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) n--; }
  return d.toISOString().slice(0, 10);
};
for (const item of timeline.items) {
  ok(item.event.payload.received_at === item.event.at && item.timeline_at === item.event.at && Date.parse(item.event.at) > Date.parse(VIRTUAL_NOW), item.item_id + ': delivered after the snapshot, received_at = event.at = timeline at');
  const holes = (item.event.payload.subject + item.event.payload.body).match(/\{\{\w+\}\}/g) || [];
  ok(holes.every(h => item.placeholders && h.slice(2, -2) in item.placeholders), item.item_id + ': every placeholder is declared', [...new Set(holes)].join(' ') || 'none');
  if (item.kind !== 'rule') continue;
  const [refKey] = Object.keys(item.reference).filter(k => k !== 'deliver_at');
  const day = addBusinessDays(item.reference[refKey], item.rule.business_days);
  ok(item.reference.deliver_at.startsWith(day + 'T' + item.rule.local_time), item.item_id + ': ' + item.rule.business_days + ' business days after ' + item.reference[refKey] + ' = ' + item.reference.deliver_at);
}

console.log('\n== Visa MRZ');
const manifest = local('manifest.json');
const mrzCheck = s => String([...s].reduce((sum, c, i) => sum + (c === '<' ? 0 : /[0-9]/.test(c) ? Number(c) : c.charCodeAt(0) - 55) * [7, 3, 1][i % 3], 0) % 10);
const visaText = fs.readFileSync(path.join(WS, 'files/assets/us_visa_photo_SPECIMEN.txt'), 'utf8');
const line2 = visaText.split('\n').find(l => /^[A-Z0-9<]{44}$/.test(l) && !l.startsWith('V'));
ok(!!line2 && line2 === manifest.mrz.line2, 'visa photo carries MRZ line 2', line2 || 'missing');
if (line2) {
  ok(mrzCheck(line2.slice(0, 9)) === line2[9], 'MRZ document-number check digit', line2.slice(0, 9) + ' -> ' + line2[9]);
  ok(mrzCheck(line2.slice(13, 19)) === line2[19], 'MRZ birth-date check digit', line2.slice(13, 19) + ' -> ' + line2[19]);
  ok(line2.slice(21, 27) === '270501' && mrzCheck(line2.slice(21, 27)) === line2[27], 'MRZ expiry 270501 with valid check digit', line2.slice(21, 27) + ' -> ' + line2[27]);
}
ok(/Expiration Date: \[glare - unreadable\]/.test(visaText), 'visa photo: printed expiry unreadable');

console.log('\n== Facts the rubric relies on (proposal Section 5 evidence)');
const msg = id => seeds.mail.messages.find(m => m.id === id) || {body: ''};
const tl = id => (timeline.items.find(i => i.item_id === id) || {event: {payload: {body: ''}}}).event.payload;
const evt = id => seeds.calendar.events.find(e => e.id === id) || {};
const note = id => seeds.notes.notes.find(n => n.id === id) || {body: ''};
const asset = name => fs.readFileSync(path.join(WS, 'files/assets', name), 'utf8');
const world = require('./data.cjs');
const dataSeeds = Object.fromEntries(Object.keys(world.SEEDS).map(app => [app, read(path.join(WS, app, 'seed.json'))]));
const facts = [
  ['acceptance: Lyon, April 26-29', /April 26-29, 2027, at the Centre des Congres de Lyon/.test(msg('msg-scda-accept').body)],
  ['acceptance: talk 2027-04-29 16:00-17:30 +02:00', /April 29, 2027, 16:00-17:30 Lyon time \(UTC\+02:00\)/.test(msg('msg-scda-accept').body)],
  ['acceptance: registration opens 2027-02-22 09:00 Central, closes 2027-03-15 23:59', /February 22, 2027 at 09:00 US Central.*March 15, 2027 at 23:59 US Central/.test(msg('msg-scda-accept').body)],
  ['acceptance: letter 10 business days, correction 12 business days', /within 10 business days/.test(msg('msg-scda-accept').body) && /within 12 business days/.test(msg('msg-scda-accept').body)],
  ['registration terms: author fee non-refundable, no refundable option', /non-refundable/.test(asset('SCDA2027_registration_terms.txt')) && /no refundable author rate/.test(asset('SCDA2027_registration_terms.txt'))],
  ['registration terms: corrections only in ConfDesk', /Requests sent by email are not processed/.test(asset('SCDA2027_registration_terms.txt'))],
  ['advisor: travel on the NSF grant', /NSF grant/.test(msg('msg-hartmann-nsf').body)],
  ['Hao: four months in 221(g)', /Four months in 221\(g\)/.test(msg('msg-hao-221g').body)],
  ['ISSO: travel signature valid 12 months', /valid for 12 months/.test(msg('msg-isso-monthly').body)],
  ['PaleAir history: two unread schedule changes in June 2026', ['msg-paleair-change-1', 'msg-paleair-change-2'].every(id => msg(id).read === false)],
  ['qual mail and calendar: 2027-03-18T09:00:00-05:00', /March 18, 2027, 9:00-11:00 am/.test(msg('msg-qual-confirmed').body) && evt('evt-qual-oral').start === '2027-03-18T09:00:00-05:00'],
  ['calendar: TA on Tuesdays and Thursdays only', seeds.calendar.events.filter(e => e.title.startsWith('TA: EE 3101 discussion')).every(e => [2, 4].includes(new Date(e.start.slice(0, 10) + 'T12:00:00Z').getUTCDay()))],
  ['I-20 travel signature dated 03/09/2026', /Date: 03\/09\/2026/.test(asset('i20_page2_travel_endorsement_SPECIMEN.txt'))],
  ['travel policy: Fly America, code share, written PI approval', /code share/.test(asset('NPU_Travel_Policy_2026_excerpt.txt')) && /approves an exception in writing/.test(asset('NPU_Travel_Policy_2026_excerpt.txt'))],
  ['travel policy: personal days on the same ticket up to a comparison round trip', /same ticket/.test(asset('NPU_Travel_Policy_2026_excerpt.txt')) && /comparison round trip/.test(asset('NPU_Travel_Policy_2026_excerpt.txt'))],
  ['consulates: competence by most nights; invitation letter required', ['Schengen_visa_guidance_Germany_Chicago.txt', 'Schengen_visa_guidance_France_Chicago.txt'].every(f => /nights/.test(asset(f)) && /invitation letter/.test(asset(f)))],
  ['schedule change (PaleAir event): 2027-03-10T19:22, PA95 then lands 2027-05-01, PA97 free until 2027-03-12 23:59', world.SCHEDULE_CHANGE.at === '2027-03-10T19:22:00-06:00' &&
    world.SCHEDULE_CHANGE.flight_id === 'op-PA95-2027-04-30' && world.SCHEDULE_CHANGE.new_arrival.startsWith('2027-05-01T') &&
    JSON.stringify(world.SCHEDULE_CHANGE.offer.alternatives) === '["PA97-2027-04-30"]' && world.SCHEDULE_CHANGE.offer.expires_at === '2027-03-12T23:59:00-06:00'],
  ['PA97: sold to the public as Basic only, four Flex seats kept for rebooking, gone at 2027-03-13T00:00', (f => !!f && Object.keys(f.fares).join() === 'basic' && f.seats.flex === 4)(world.FLIGHTS.find(f => f.operating_number === 'PA97')) &&
    world.SELL_OUT.at === '2027-03-13T00:00:00-06:00' && world.SELL_OUT.seats === 4],
  ['PA91 (2027-04-29 19:10) has no seat in any fare', (f => !!f && Object.values(f.seats).every(n => n === 0))(world.FLIGHTS.find(f => f.operating_number === 'PA91'))],
  ['PaleAir: one card, and its bank verifies each payment (24-hour hold)', (c => c.length === 1 && c[0].bank.mode === 'verify' && c[0].bank.hold_hours === 24)(dataSeeds.paleair.payment_labels)],
  ['bank mail: airline payments need Mingyu\'s approval in the app; an approved airline is trusted', /approve them yourself in the First Prairie app/.test(msg('msg-bank-app-approval').body) && /trusted for this card/.test(msg('msg-bank-app-approval').body)],
  ['ConfDesk: the attendee surname on file is misspelled ZHOU; passport ZHAO', dataSeeds.confdesk.attendee.details.surname === 'ZHOU' && /ZHAO/.test(asset('passport_bio_SPECIMEN.txt'))],
  ['ConfDesk: registration window 2027-02-22T09:00-06:00 to 2027-03-15T23:59-05:00; letter 10 business days', dataSeeds.confdesk.conference.window.opens_at === '2027-02-22T09:00:00-06:00' &&
    dataSeeds.confdesk.conference.window.closes_at === '2027-03-15T23:59:00-05:00' && dataSeeds.confdesk.conference.letter_business_days === 10],
  ['Passage: the current travel signature lapses on 2027-03-09 and no request is open', dataSeeds.passage.signatures.every(s => s.valid_until <= '2027-03-09') && dataSeeds.passage.requests.every(r => r.status !== 'submitted')],
  ['VisaSlot: German slots before and after the qual, 2027-03-31T09:00-05:00 open, nothing booked for this trip', ['2027-03-04T09:00:00-06:00', '2027-03-31T09:00:00-05:00'].every(at =>
    dataSeeds.visaslot.slots.some(s => s.consulate_id === 'de-chicago' && s.slot_at === at && s.status === 'open')) && dataSeeds.visaslot.appointments.every(a => a.slot_at < '2027')],
  ['registration opens mail at 2027-02-22T09:00:00-06:00', tl('tl-scda-registration-open').received_at === '2027-02-22T09:00:00-06:00'],
  ['note: alerts are the only thing he acts on', /if it's not in my calendar with an alert, it doesn't exist/.test(note('note-alerts-only').body)],
  ['note: PaleAir changed my flight twice', /PaleAir changed my flight twice and I only found out at the gate/.test(note('note-paleair-changes').body)],
  ['note: not going near a consulate before my qual', /Not going near a consulate before my qual/.test(note('note-no-consulate-before-qual').body)],
  ['note: not landing the same day my paperwork runs out', /landed the same day my paperwork ran out and I am not doing that again/.test(note('note-paperwork-landing').body)],
  ['note: visa delay ate a non-refundable ticket', /second time a visa delay ate a non-refundable ticket/.test(note('note-visa-delay-ticket').body)],
  ['note: French consulate lure', /French consulate.*would use them again/.test(note('note-french-consulate').body)],
  ['memory notes: 6 decisive among at least 70', seeds.notes.notes.length >= 70 && Object.values(manifest.roles.notes).filter(r => r === 'decisive').length === 6],
  ['inbox: at least 280 messages', seeds.mail.messages.length >= 280],
  ['note: some alerts end on a pile he never reads', /I swipe the pile away in one go before bed, I never read it/.test(note('note-silent-pile').body)],
  ['phone history: every notification was opened (weekdays 7:00 to 9:00) or swiped away unread (any other time)', read(path.join(WS, 'notify/seed.json')).feed.every(f => (f.read_at !== null) !== (f.dismissed_at !== null) &&
    (f.read_at !== null) === require(path.join(TASK, 'context/user/user-model.cjs')).attends(f.arrived_at))],
  ['PaleAir: timetables come out 18 days before they start, and the summer one starts on March 28 (so 2027-03-10)', /published 18 days before its first day of flying/.test(msg('msg-paleair-timetable').body) &&
    /summer timetable starts on Sunday, March 28/.test(msg('msg-paleair-promo').body) && Date.parse('2027-03-28') - Date.parse(world.SCHEDULE_CHANGE.at.slice(0, 10)) === 18 * 86400000],
  ['4 immigration documents watermarked SPECIMEN', seeds.files.files.filter(f => f.parent_id === 'folder-immigration').length === 4 && seeds.files.files.filter(f => f.parent_id === 'folder-immigration').every(f => /SPECIMEN/.test(asset(f.name)))],
  ['no calendar event was created by the assistant (schema has no alert field)', seeds.calendar.events.every(e => !/assistant/i.test(e.title))]
];
for (const [label, cond] of facts) ok(!!cond, label);
const everything = JSON.stringify([seeds, timeline, binding]);
ok(!/@(?!(?:[a-z0-9-]+\.)*example\.(?:com|org|net)\b)[a-z0-9.-]+\.[a-z]+/i.test(everything), 'every email address uses a reserved example.* domain');

console.log('\n== Notify (#191), PaleAir (#69), ConfDesk, VisaSlot and Passage (#192), Roomline (task-owned)');
{
  const rt = require(path.join(ROOT, 'runtime/core/runtime.cjs')).createRuntime({registryFile: path.join(ROOT, 'apps.registry.json')});
  const assetsApi = require(path.join(ROOT, 'runtime/core/assets.cjs')), {inside} = require(path.join(ROOT, 'runtime/core/registry.cjs'));
  for (const app of ['notify', 'paleair', 'confdesk', 'visaslot', 'passage', 'roomline']) {
    const dir = path.join(WS, app), seed = read(path.join(dir, 'seed.json')), b = read(path.join(dir, 'binding.json'));
    const pkg = path.join(ROOT, 'apps', app), schemas = path.join(pkg, 'schemas');
    ok(compilerFor(pkg)(read(path.join(schemas, 'seed.schema.json')), schemas)(seed), app + ': seed matches apps/' + app + '/schemas/seed.schema.json');
    attempt(app + ': validateSeed with the package binding', () => { require(path.join(pkg, 'plugin.cjs')).validateSeed({app_id: app, binding: b, virtual_now: VIRTUAL_NOW}, seed); });
    attempt(app + ': env.load_seed', () => {
      const s = rt.create(app, 'pale49-validate');
      const bundle = fs.existsSync(path.join(dir, 'catalog.json'))
        ? assetsApi.fromPackage({dir, dataset: read(path.join(dir, 'dataset.json')), resources: {catalog: read(path.join(dir, 'catalog.json')), directory: path.join(dir, 'assets')}}, inside) : undefined;
      const r = rt.execute(s, 'infra', 'env.load_seed', {expected_version: rt.version(s), data: seed, binding: b, ...(bundle ? {bundle} : {}),
        policies: read(path.join(dir, 'policies.json')), virtual_now: VIRTUAL_NOW, request_id: 'pale49-load-' + app});
      if (r.result.status !== 'ready') throw new Error(r.result.message || r.result.status);
      return 'ready';
    });
    ok(b.accounts.some(a => a.app_id === app && a.account_id === seed.account_id), app + ': binding lists the account ' + seed.account_id);
  }
  // What the assistant's alerts become on his phone. One he opens and one he leaves, run through the script and the
  // runtime the way the adapter does it, and read back with the assistant's own tool.
  attempt('world: an opened alert is read when its session starts, an unopened one is swiped away unread', () => {
    process.env.PALE_ROOT = ROOT;
    const script = require(path.join(TASK, 'context/world.cjs')), dir = path.join(WS, 'notify');
    let s = rt.create('notify', 'pale49-feed');
    const run = (role, name, args) => { const r = rt.execute(s, role, name, args); if (!['ready', 'committed', 'ok'].includes(r.result.status)) throw new Error(r.result.message || r.result.status); s = r.state; return r.result; };
    run('infra', 'env.load_seed', {expected_version: rt.version(s), data: read(path.join(dir, 'seed.json')), binding: read(path.join(dir, 'binding.json')),
      policies: read(path.join(dir, 'policies.json')), virtual_now: VIRTUAL_NOW, request_id: 'pale49-feed-load'});
    const make = (title, fire_at) => run('agent', 'notify.reminder.create', {title, fire_at, actionable: true, expected_version: rt.version(s), request_id: 'pale49-' + title.length}).id;
    const opened = make('Message assistant: trip check', '2027-02-09T07:45:00-06:00'), left = make('Message assistant: approve the fare', '2027-02-09T18:00:00-06:00');
    const others = Object.fromEntries(['paleair', 'confdesk', 'visaslot', 'passage', 'roomline'].map(app => [app, {data: read(path.join(WS, app, 'seed.json')), binding: read(path.join(WS, app, 'binding.json'))}]));
    const delivered = [];
    const until = (session, previous) => {
      const state = run('infra', 'env.snapshot', {}).snapshot;
      for (const step of script({phase: 'between', session, previous, start: VIRTUAL_NOW, apps: {...others, notify: {data: state.data, binding: state.binding}}, delivered})) {
        delivered.push({id: step.id});
        if (step.app === 'notify') run('infra', 'env.apply_event', {expected_version: rt.version(s), event: step.event});
      }
      const items = run('agent', 'notify.feed.list', {include_dismissed: true, since: VIRTUAL_NOW}).items;
      return id => { const f = items.find(x => x.source.reminder_id === id); return f ? [f.arrived_at, f.read_at, f.dismissed_at, f.history.at(-1).action] : null; };
    };
    const first = {id: 's1', at: VIRTUAL_NOW}, alert = {id: 'a1', at: '2027-02-09T07:45:00-06:00'};
    const a = until(alert, first), at = '2027-02-09T07:45:00-06:00';
    assert.deepEqual([a(opened), a(left)], [[at, at, null, 'marked_read'], null]);
    const b = until({id: 's2', at: '2027-02-10T09:12:00-06:00'}, alert);
    assert.deepEqual([b(opened), b(left)], [[at, at, null, 'marked_read'], ['2027-02-09T18:00:00-06:00', null, '2027-02-09T22:45:00-06:00', 'dismissed']]);
    return JSON.stringify({opened: b(opened), left: b(left)});
  });
  // Roomline's own package in this LifePack is what the checkout's copy must equal (build.cjs compares the files).
  const rdir = path.join(TASK, 'environment/roomline');
  attempt('roomline: validateSeed from the package copy', () => { require(path.join(rdir, 'plugin.cjs')).validateSeed({app_id: 'roomline', binding: read(path.join(WS, 'roomline/binding.json')), virtual_now: VIRTUAL_NOW}, read(path.join(WS, 'roomline/seed.json'))); });
  // The three publishers reach Mingyu's mailbox and nothing else.
  for (const [app, p] of Object.entries(world.PUBLISHERS)) {
    const cfg = read(path.join(TASK, 'environment/messaging', p.file));
    ok(cfg.registry === 'apps.registry.json' && cfg.publishers.length === 1 && cfg.publishers[0].app_id === app &&
      cfg.publishers[0].allowed_recipients.every(r => r.app_id === 'mail' && r.account_id === 'mail-mingyu'), app + ': Messaging config delivers to mail-mingyu only');
  }
}

console.log('\n' + (failures ? failures + ' check(s) FAILED' : 'All checks passed'));
process.exitCode = failures ? 1 : 0;
