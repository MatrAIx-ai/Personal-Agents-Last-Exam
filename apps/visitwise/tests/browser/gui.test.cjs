'use strict';
// Visitwise GUI browser tests (Playwright + node:test). Run them from the repository root inside the Playwright image
// (evidence/runs/README.md has the exact docker command):
//
//   node --test --test-reporter=spec apps/visitwise/tests/browser/gui.test.cjs
//
// One PALE Web Host runs on 127.0.0.1 (port VISITWISE_TEST_PORT, default 8860). seeds/seed-1.json is loaded through
// the Infra MCP; fixtures/minimal.json is used until the seed exists, and VISITWISE_SEED=minimal|seed-<n>|FILE chooses.
// Each sequence starts from the loaded seed: Infra env.reset also puts the clock back to the seed's virtual_now.
// Records are picked by querying the App (household.get, search, providers.get, availability), never by a fixed id.
// Steps are real clicks, keystrokes and page loads in Chromium. A few steps are staged, and steps.md labels them:
// replies the test answers itself with page.route (each carries injected_by_test), a connection the test cuts, and
// requests no control can send, which the test sends through the page's own bridge module. A separate Agent MCP
// connection reads back each GUI write. The tests write the ordered screenshot sequences to
// apps/visitwise/evidence/sequences/<workflow>/ (NN-<step>.png and steps.md). The control sweep and the
// accessibility checks are in support/sweep.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {startVisitwise, allSeeds, localInstant, ROOT} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, callsSince, writesSince, Sequence, VIEWPORT, EVIDENCE, vtext} = require('./support/browser.cjs');
const {sweep, accessibility} = require('./support/sweep.cjs');
const {widthFacts, widthProblems} = require('./support/width.cjs');

const PORT = Number(process.env.VISITWISE_TEST_PORT) || 8860;
const MAIL_PORT = PORT + 1;
const PHONE = {width: 390, height: 844};
const STALE_NOTE = 'Why Book first answers stale_version here: Core’s expected_version is the run’s version, and every Infra event (a slot.closed ' +
  'event, a clock move) raises it, so a booking page opened before the event is stale by design; Reload and review re-reads the App and shows what changed.';

let host, browser, context, page, H, TODAY, PED;
const pages = [];

// ---------- helpers ----------
const call = (name, args = {}) => host.agent.call('visitwise.' + name, args);
async function ok(name, args = {}) {
  const r = await call(name, args);
  assert.equal(r.status, 'ok', name + ': ' + JSON.stringify(r).slice(0, 300));
  return r;
}
const nOf = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');   // "1 provider", "2 providers"
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekday = d => new Date(d + 'T00:00:00Z').getUTCDay();             // 0 Sunday .. 6 Saturday
const utcFmt = opts => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...opts});
const dayLabel = d => utcFmt({weekday: 'short'}).format(new Date(d + 'T00:00:00Z')) + ' ' + utcFmt({month: 'short', day: 'numeric'}).format(new Date(d + 'T00:00:00Z'));
const timeText = iso => new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit'}).format(new Date(iso));
const timeRe = iso => new RegExp('^' + esc(timeText(iso)).replace(/\s/g, '\\s') + '$');
const localDateOf = iso => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(new Date(iso));
const plainArgs = a => { const x = {...a}; delete x.request_id; delete x.expected_version; return x; };
// "Thu, Nov 19 at 2:30 PM" for a slot id: the label the GUI gives an alternative time.
function slotText(slotId) {
  const m = /:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slotId);
  const date = m[1] + '-' + m[2] + '-' + m[3], hh = Number(m[4]);
  return utcFmt({weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(date + 'T00:00:00Z')) + ' at ' + ((hh % 12) || 12) + ':' + m[5] + ' ' + (hh < 12 ? 'AM' : 'PM');
}
// The alternatives at the end of a slot_unavailable message: `Alternatives: ["slot:…", …]`.
const alternativesIn = msg => { const m = /Alternatives:\s*(\[[^\]]*\])\s*$/.exec(String(msg || '')); return m ? JSON.parse(m[1]) : []; };

async function act(p, locator) { await locator.click(); await idle(p); }
async function newPage(p) { const pg = await openPage(context); pages.push(pg); if (p) await visit(pg, host.url, p); return pg; }
const allErrors = () => pages.flatMap(p => p.visitwise.errors);
function lastCall(p, since, name) {
  const cs = callsSince(p, since).filter(c => !name || c.name === 'visitwise.' + name);
  assert.ok(cs.length, 'the GUI called ' + name);
  return cs[cs.length - 1];
}
function committed(p, since, name) {
  const w = writesSince(p, since).filter(c => c.name === 'visitwise.' + name);
  assert.ok(w.length, 'the GUI sent ' + name);
  const last = w[w.length - 1];
  assert.equal(last.result && last.result.status, 'committed', name + ': ' + JSON.stringify(last.result).slice(0, 400));
  return last;
}
const openCount = n => n ? n + ' open slot' + (n === 1 ? '' : 's') : 'no open slots';
const bookCard = p => p.getByRole('region', {name: 'Schedule a visit'});
const bookBtn = p => p.getByRole('button', {name: 'Book this visit'});
// The App error shown for a code: the alert that carries the code in data-code (the GUI keeps it there for tests).
const alertFor = (p, code) => p.getByRole('alert').and(p.locator('[data-code="' + code + '"]'));
const conflictOf = p => p.getByRole('alert').filter({hasText: 'Changed elsewhere'});
// A day cell with openings, by its accessible name ("Thu Nov 19: 5 open slots"): a link on result rows, a toggle
// button on the profile.
function dayCell(scope, date) {
  const name = new RegExp('^' + esc(dayLabel(date)) + ': ');
  return scope.getByRole('link', {name}).or(scope.getByRole('button', {name})).first();
}
// Every day of the first day grid in a scope, as "Thu Nov 19: 5 open slots" (a day without openings has no
// control, so its words are read: "Sat Nov 21 No slots").
async function gridLabels(scope) {
  const items = await scope.getByRole('list').first().getByRole('listitem').evaluateAll(els => els.map(li => {
    const c = li.firstElementChild;
    return {label: (c && c.getAttribute('aria-label')) || '', text: li.innerText.replace(/\s+/g, ' ').trim()};
  }));
  return items.map(i => i.label || i.text.replace(/^(\w{3}) (\w{3} \d{1,2}) No slots$/, '$1 $2: no open slots'));
}
const pinsOf = p => p.getByRole('complementary', {name: 'Map'}).getByRole('button', {name: /^\d+\. /})
  .evaluateAll(els => els.map(e => e.getAttribute('aria-label')).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)));
const rowNames = p => p.getByRole('region', {name: 'Providers'}).getByRole('article')
  .evaluateAll(els => els.map(e => { const a = e.querySelector('a[href^="/doctor/"]'); return a ? a.textContent.trim() : ''; }));
const speaks = (prov, lang) => (prov.languages || []).some(l => l === lang || (lang === 'Mandarin' && /^zh$/i.test(l)));

// A request no control can send: the test sends it through the page's own bridge (gui/src/bridge.js), as the page
// would, with the version the page last read. Returns {reply, since} with the App's real status and message.
async function viaBridge(p, name, args) {
  const since = mark(p);
  const reply = await p.evaluate(async ([n, a]) => {
    const {writeForm} = await import('/src/bridge.js');
    try { const r = await writeForm().submit(n, a); return {status: r.status}; } catch (e) { return {status: e.code, message: e.message}; }
  }, [name, args]);
  await idle(p);
  for (const c of callsSince(p, since)) c.viaBridge = true;      // steps.md labels these “sent by the test through the page’s bridge”
  return {reply, since};
}

// Reset the run to the loaded seed (Infra env.reset): the clock goes back to 09:00 and every hold and booking an
// earlier sequence made is gone.
async function fresh() {
  const s = await host.infra.call('env.snapshot');
  const r = await host.infra.call('env.reset', {expected_version: s.version});
  assert.equal(r.status, 'ready', JSON.stringify(r).slice(0, 300));
  H = await ok('household.get');
  return r;
}
const clock = async () => (await host.infra.call('env.snapshot')).snapshot.virtual_now;
const soon = async () => localInstant(new Date(Date.parse(await clock()) + 60000));

// The household's people.
const mia = () => H.patients.find(p => p.first_name === 'Mia') || H.patients.find(p => p.is_dependent);
const holder = () => H.patients.find(p => p.person_id === H.account_holder_person_id) || H.patients[0];
// A dated record (a coverage, an accepted plan) in force on a date; a null `from` or `to` is open (v2 listings).
const within = (a, date) => (!a.from || a.from <= date) && (!a.to || date < a.to);
const coverageOn = (patient, date) => (patient.coverages || []).find(c => within(c, date));
const savedIds = () => (H.saved_providers || []).map(p => p.id);

// Whether a patient may be booked for a visit reason on a date: reasons that name an age carry `ages` ({from, to}:
// {value, unit day|month}, the patient's age in [from, to)); the App refuses others with patient_not_eligible.
function fitsAge(reason, patient, date = TODAY) {
  const a = reason && reason.ages;
  if (!a || !patient || !patient.birth_date) return true;
  const [by, bm, bd] = patient.birth_date.split('-').map(Number), [y, m, d] = date.split('-').map(Number);
  const months = (y - by) * 12 + (m - bm) - (d < bd ? 1 : 0), days = Math.round((Date.parse(date) - Date.parse(patient.birth_date)) / 86400000);
  const age = unit => (unit === 'day' ? days : months);
  return age(a.from.unit) >= a.from.value && age(a.to.unit) < a.to.value;
}
// The first reason a patient can be booked for with this clinician: a new patient needs a reason open to new
// patients, and the patient's age must fit the reason.
const reasonFor = (g, patient, date) => g.visit_reasons.find(v => (g.patient_status !== 'new' || v.new_patient_ok) && fitsAge(v, patient, date));

// Open slots of a provider at one location over the 14 days from `from`, by day.
async function openDays(providerId, locationId, from = TODAY) {
  const a = await ok('providers.availability', {provider_id: providerId, location_id: locationId, date_from: from, date_to: addDays(from, 13)});
  return a.days.map(d => ({date: d.date, open: d.slots.filter(s => s.state === 'open')}));
}
async function slotState(slotId) {
  const [, prv, loc, , ymd] = slotId.split(':');
  const date = ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8);
  const a = await ok('providers.availability', {provider_id: prv, location_id: loc, date_from: date, date_to: date});
  const s = a.days[0].slots.find(x => x.slot_id === slotId);
  return s ? s.state : 'not listed';
}
// The first open slot on the first day at least `after` days ahead with at least `min` open slots.
async function pickSlot(providerId, locationId, {after = 1, min = 1, visitType} = {}) {
  for (const d of await openDays(providerId, locationId)) {
    const open = d.open.filter(s => !visitType || s.visit_type === visitType);
    if (d.date >= addDays(TODAY, after) && open.length >= min) return {date: d.date, slot: open[0], open};
  }
  return null;
}
// A provider the account holder can book on their plan, with a slot, plus a visit reason that fits.
async function bookable({after = 1, min = 1, skip = []} = {}) {
  const me = holder(), cov = coverageOn(me, TODAY);
  const found = await ok('search', {zip: H.home_zip, patient_id: me.id, plan_id: cov.plan_id});
  for (const x of found.results) {
    if (skip.includes(x.provider.id) || (x.patient_status !== 'returning' && !x.accepting_new)) continue;
    const s = await pickSlot(x.provider.id, x.location.id, {after, min, visitType: 'in_person'});
    if (!s) continue;
    const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: me.id});
    const reason = reasonFor(g, me, s.date);
    if (reason) return {me, cov, x, s, g, reason};
  }
  throw new Error('no bookable provider for the account holder');
}

// Hold a time with real clicks on the profile: open /doctor/<id> with the patient, plan, reason and location in the
// query (as a result row links it), click the day cell, then the time. Returns the hold from the receipt.
async function holdOnProfile(p, {provider, location, patient, plan, selfPay = false, reason, slot}) {
  const q = new URLSearchParams();
  if (patient) q.set('patient', patient.id);
  if (selfPay) q.set('plan', 'self'); else if (plan) q.set('plan', plan);
  if (reason) q.set('reason', reason);
  if (location) q.set('loc', location);
  await visit(p, host.url, '/doctor/' + encodeURIComponent(provider) + '?' + q.toString());
  await act(p, dayCell(bookCard(p), localDateOf(slot.start)));
  const m = mark(p);
  await act(p, bookCard(p).getByRole('button', {name: timeRe(slot.start)}).first());
  const w = committed(p, m, 'slots.hold');
  assert.equal(w.result.hold.slot_id, slot.slot_id, 'the clicked time is the slot held');
  assert.equal(new URL(p.url()).pathname, '/book/' + w.result.hold.hold_id);
  return w.result.hold;
}

// The practice's intake questions for a provider, as the booking page lists them.
async function intakeFor(providerId) {
  const prov = await ok('providers.get', {provider_id: providerId});
  const pr = await ok('practices.get', {practice_id: prov.practice.id});
  const specs = new Set(prov.provider.specialties.map(s => s.id));
  return (pr.intake_questions || []).filter(x => !x.specialty_ids || x.specialty_ids.some(s => specs.has(s)));
}
// Answer the booking page's questions with its controls: yes/no radios, choice selects and text boxes.
async function answerIntake(p, questions, {skipRequired = false, text = 'None'} = {}) {
  const region = p.getByRole('region', {name: 'Questions from the practice'});
  const given = {};
  for (const x of questions) {
    if (skipRequired && x.required) continue;
    if (x.kind === 'yes_no') {
      await act(p, region.getByRole('radiogroup', {name: x.label}).getByRole('radio', {name: 'No', exact: true}));
      given[x.id] = false;
    } else if (x.kind === 'choice') {
      await region.getByRole('combobox', {name: x.label}).selectOption(x.options[0]);
      await idle(p);
      given[x.id] = x.options[0];
    } else {
      const box = region.getByRole('textbox', {name: x.label});
      await box.fill(text);
      await box.blur();
      await idle(p);
      given[x.id] = text;
    }
  }
  return given;
}
const textOnly = qs => qs.filter(q => q.kind === 'text');
// The hold as the App keeps it (visitwise.holds.get): status active, expired, released or booked, and its appointment.
const holdOf = async holdId => (await ok('holds.get', {hold_id: holdId})).hold;
const holdText = h => 'holds.get ' + h.hold_id + ': ' + h.status + (h.appointment_id ? ' (' + h.appointment_id + ')' : '') +
  (h.slot_unavailable_reason ? ', slot_unavailable_reason ' + h.slot_unavailable_reason : '');
const bookedOn = async slotId => (await ok('appointments.list', {when: 'upcoming'})).appointments.filter(a => a.slot_id === slotId && a.status === 'booked');

// Console errors since a mark of allErrors(): none may appear in a sequence (expected denials are allowed by pattern).
const errorsMark = () => allErrors().length;
const noNewErrors = m => assert.deepEqual(allErrors().slice(m), [], 'no console errors in this sequence');

// ---------- setup ----------
test.before(async () => {
  host = await startVisitwise({seed: process.env.VISITWISE_SEED || 'auto', port: PORT});
  process.env.VISITWISE_SEED_LABEL = path.relative(ROOT, host.seedFile);
  process.env.VISITWISE_CLOCK_LABEL = host.data.virtual_now;
  browser = await launch();
  // Clipboard access as a person's browser grants it to the site, so Share copies the profile link at once (headless
  // Chromium otherwise leaves the clipboard request pending for a while before the page falls back to a dialog).
  context = await browser.newContext({viewport: VIEWPORT, permissions: ['clipboard-read', 'clipboard-write']});
  page = await openPage(context);
  pages.push(page);
  await page.goto(host.accessUrl);
  await idle(page);
  H = await ok('household.get');
  TODAY = H.today || localDateOf(await clock());
  // The pediatric specialty of the seed's taxonomy: "pediatricians" (v2, Zocdoc's 72) or "pediatrics" (v1).
  const specs = (await ok('specialties.list')).specialties;
  PED = (specs.find(s => s.id === 'pediatricians') || specs.find(s => s.id === 'pediatrics') || {}).id;
  assert.ok(PED, 'the App lists a pediatric specialty');
  assert.equal(TODAY, localDateOf(await clock()), 'household.get today is the run clock’s date');
});

test.after(async () => {
  if (browser) await browser.close();
  if (host) await host.close();
});

test('the access link opens the home page and leaves no token in the address bar', async () => {
  assert.equal(new URL(page.url()).pathname, '/');
  assert.equal(new URL(page.url()).hash, '', 'the access token is removed from the address bar');
  assert.equal(await page.getByRole('heading', {level: 1}).count(), 1);
  assert.equal(TODAY, localDateOf(host.data.virtual_now), 'the run starts on the seed’s date (virtual_now ' + host.data.virtual_now + ')');
});

// (a) search
test('search: home, specialty + ZIP + plan, one result for list and map, a language and Saturday, sort, page 2', async t => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('search', 'Search: specialty, ZIP and plan; the list and the map from one result; language, Saturday, sort and paging');
  const kid = mia(), cov = coverageOn(kid, TODAY);
  let m = mark(page);
  await visit(page, host.url, '/');
  await seq.step(page, 'home', 'Open the home page: the search bar (care, ZIP, insurance), plan tiles, clinician rows and popular specialties', {since: m, all: true});

  m = mark(page);
  const main = page.getByRole('main');
  const care = main.getByRole('textbox', {name: 'What care you need'});
  await care.click();
  await care.fill('Pediatric');
  const option = main.getByRole('option', {name: /^Pediatrician/});
  await option.waitFor();
  await seq.step(page, 'suggest', 'Type “Pediatric” in the care field: matching specialties are suggested (from specialties.list)', {since: m});
  await option.click();
  await main.getByRole('textbox', {name: 'ZIP code'}).fill(H.home_zip);
  await act(page, main.getByRole('button', {name: 'Insurance plan'}));
  const picker = page.getByRole('dialog', {name: 'Choose your insurance'});
  await picker.waitFor();
  await seq.step(page, 'plan-picker', 'Pick Pediatrician, type ZIP ' + H.home_zip + ', open Insurance: the plan picker shows the plans on file and every carrier', {since: m});
  await act(page, picker.getByRole('button', {name: new RegExp('^' + esc(kid.first_name) + '\\b')}));
  assert.equal(await picker.count(), 0, 'choosing a plan on file closes the picker');

  m = mark(page);
  await act(page, main.getByRole('button', {name: 'Search', exact: true}));
  let url = new URL(page.url());
  assert.equal(url.pathname, '/search');
  assert.deepEqual([url.searchParams.get('specialty'), url.searchParams.get('zip'), url.searchParams.get('plan'), url.searchParams.get('patient')],
    [PED, H.home_zip, cov.plan_id, kid.id], 'every choice is in the address');
  const searches = callsSince(page, m).filter(c => c.name === 'visitwise.search');
  assert.equal(searches.length, 1, 'one visitwise.search call feeds the list and the map');
  let r = searches[0].result;
  assert.equal(searches[0].args.plan_id, cov.plan_id);
  const again = await ok('search', searches[0].args);
  assert.deepEqual(again.results.map(x => x.provider.id), r.results.map(x => x.provider.id), 'a separate Agent connection gets the same result');
  assert.ok(r.results.length > 0 && r.results.every(x => x.in_network === true), 'with a plan, only in-network providers are listed');
  const checkListAndMap = async res => {
    assert.deepEqual(await rowNames(page), res.results.map(x => x.provider.display_name), 'list rows in the App’s order');
    assert.deepEqual(res.results.map(x => x.pin.index), res.results.map((_, i) => i + 1), 'pins are numbered in list order');
    assert.deepEqual(await pinsOf(page), res.results.map(x => x.pin.index + '. ' + x.provider.display_name), 'one pin per row, same number and name');
  };
  await checkListAndMap(r);
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), r.total + ' in-network provider' + (r.total === 1 ? '' : 's'));
  await seq.step(page, 'results', 'Search: ' + r.total + ' in-network pediatricians for ' + kid.first_name + '’s plan near ' + H.home_zip + '; the numbered map pins are the list rows in the same order', {since: m,
    readback: 'search (Agent): ' + again.total + ' results, ' + again.results.map(x => x.pin.index + '=' + x.provider.id).join(', ')});

  // A language and a Saturday in the next two weeks that this search can show: Mandarin and the first Saturday on the
  // v1 seed; otherwise, by query, the pair with the most rows, a language other than English when one has any.
  let LANG = 'Mandarin', sat = addDays(TODAY, 1);
  while (weekday(sat) !== 6) sat = addDays(sat, 1);
  if (host.data.schema !== 'visitwise.seed.v1') {
    const sats = [...Array(13).keys()].map(i => addDays(TODAY, i + 1)).filter(d => weekday(d) === 6);
    let best = null;
    for (const o of r.language_options || []) for (const d of sats) {
      const x = await ok('search', {...plainArgs(searches[0].args), language: o.language, date_from: d, date_to: d});
      const score = x.total * 2 + (o.language !== 'English' && x.total ? 1000 : 0);
      if (x.total && (!best || score > best.score)) best = {lang: o.language, d, score};
    }
    assert.ok(best, 'a language and a Saturday this search can show');
    LANG = best.lang; sat = best.d;
  }
  t.diagnostic('language and Saturday on ' + host.seed + ': ' + LANG + ', ' + sat);

  // Language.
  m = mark(page);
  await act(page, page.getByRole('button', {name: /^More filters/}));
  await page.getByRole('combobox', {name: 'Language'}).selectOption(LANG);
  await act(page, page.getByRole('button', {name: 'Show results'}));
  assert.equal(new URL(page.url()).searchParams.get('lang'), LANG);
  let c = lastCall(page, m, 'search');
  r = c.result;
  assert.equal(c.args.language, LANG);
  assert.ok(r.results.length > 0, LANG + '-speaking pediatricians are listed');
  assert.ok(r.results.every(x => speaks(x.provider, LANG)), 'every row speaks ' + LANG);
  await checkListAndMap(r);
  await seq.step(page, 'language', 'More filters, Language: ' + LANG + ', Show results: ' + nOf(r.total, 'provider') + ', every one speaks ' + LANG, {since: m,
    readback: 'languages: ' + r.results.map(x => x.provider.id + ' ' + x.provider.languages.join('/')).join('; ')});

  // Saturday only.
  m = mark(page);
  await act(page, page.getByRole('button', {name: /^Dates$/}));
  await page.getByLabel('First day').fill(sat);
  await page.getByLabel('Only this day').check();
  await act(page, page.getByRole('button', {name: 'Apply'}));
  url = new URL(page.url());
  assert.deepEqual([url.searchParams.get('from'), url.searchParams.get('to')], [sat, sat]);
  c = lastCall(page, m, 'search');
  r = c.result;
  assert.deepEqual([c.args.date_from, c.args.date_to], [sat, sat], 'Only this day searches that day');
  assert.ok(r.results.length > 0, 'a ' + LANG + '-speaking pediatrician has Saturday openings');
  const satOpen = [];
  for (const x of r.results) {
    const a = await ok('providers.availability', {provider_id: x.provider.id, location_id: x.location.id, date_from: sat, date_to: sat});
    const n = a.days[0].slots.filter(s => s.state === 'open').length;
    assert.ok(n > 0, x.provider.id + ' has an open Saturday slot');
    assert.equal(localDateOf(x.next_open.start), sat);
    satOpen.push(x.provider.id + ' ' + n + ' open');
  }
  await checkListAndMap(r);
  await seq.step(page, 'saturday', 'Dates: first day ' + sat + ', Only this day, Apply: ' + r.total + ' ' + LANG + '-speaking pediatrician' + (r.total === 1 ? '' : 's') + ' with a Saturday opening', {since: m,
    readback: 'providers.availability ' + sat + ': ' + satOpen.join('; ')});

  // Sort: closest first, on the two weeks from today.
  m = mark(page);
  await act(page, page.getByRole('button', {name: /^Only /}));
  await act(page, page.getByRole('button', {name: 'From today'}));
  await act(page, page.getByRole('button', {name: /^Sort: /}));
  await act(page, page.getByRole('radio', {name: 'Closest first'}));
  assert.equal(new URL(page.url()).searchParams.get('sort'), 'distance');
  c = lastCall(page, m, 'search');
  r = c.result;
  assert.equal(c.args.sort, 'distance');
  const dist = r.results.map(x => x.distance_miles);
  assert.deepEqual(dist, [...dist].sort((a, b) => a - b), 'nearest first');
  await checkListAndMap(r);
  await seq.step(page, 'sorted', 'Dates: From today, then Sort: Closest first: distances ' + dist.join(', ') + ' mi', {since: m});

  // Page 2: clear the language so there are more rows than one page holds.
  m = mark(page);
  await act(page, page.getByRole('button', {name: /^More filters/}));
  await act(page, page.getByRole('button', {name: 'Clear'}));
  r = lastCall(page, m, 'search').result;
  let broader = 'More filters, Clear';
  // A small seed (the dev seed's 25 clinicians) may still fit on one page: then every specialty near home, and then
  // within 25 miles.
  for (const [path0, words] of [['/search?zip=' + H.home_zip + '&sort=distance', 'every specialty near ' + H.home_zip],
    ['/search?zip=' + H.home_zip + '&radius=25&sort=distance', 'every specialty within 25 miles of ' + H.home_zip]]) {
    if (r.page_count >= 2) break;
    await visit(page, host.url, path0);
    r = lastCall(page, m, 'search').result;
    broader += ', then ' + words;
  }
  await seq.step(page, 'broader', broader + ': ' + nOf(r.total, 'provider') + ' in ' + nOf(r.page_count, 'page'), {since: m});
  if (r.page_count < 2) {
    assert.equal(host.seed, 'minimal', 'only the smoke fixture fits on one page');
    seq.notes.push('The smoke fixture lists ' + r.total + ' providers, so there is no page 2; the seed-1 run pages.');
  } else {
    const p1 = r.results.map(x => x.provider.id);
    m = mark(page);
    await act(page, page.getByRole('navigation', {name: 'Result pages'}).getByRole('button', {name: 'Next page'}));
    assert.equal(new URL(page.url()).searchParams.get('page'), '2');
    const p2 = lastCall(page, m, 'search');
    assert.equal(p2.args.page, 2);
    assert.equal(p2.result.page, 2);
    assert.ok(p2.result.results.every(x => !p1.includes(x.provider.id)), 'page 2 holds other providers');
    assert.deepEqual(await rowNames(page), p2.result.results.map(x => x.provider.display_name));
    assert.deepEqual(await pinsOf(page), p2.result.results.map(x => x.pin.index + '. ' + x.provider.display_name), 'page 2: the pins are page 2’s rows');
    const back = await ok('search', p2.args);
    assert.deepEqual(back.results.map(x => x.provider.id), p2.result.results.map(x => x.provider.id));
    await seq.step(page, 'page-2', 'Next page: page 2 of ' + p2.result.page_count + ', ' + p2.result.results.length + ' rows, pins ' + p2.result.results.map(x => x.pin.index).join(', '), {since: m,
      readback: 'search page 2 (Agent): ' + back.results.map(x => x.provider.id).join(', ')});
  }
  t.diagnostic('search on ' + host.seed + ': ' + r.total + ' providers');

  // The approved example (the proposal and the evidence index): pediatricians near the home ZIP within 5 miles, CobaltCare
  // PPO Silver as a patient's plan on file, Mandarin, only the first Saturday after the seed's date (2026-11-21 on the
  // v1 seed): four providers, soonest first. Built by clicks, one filter per step, and compared with a separate Agent
  // search with the example's own arguments. On a v2 seed the plan is a dependent's plan on file.
  const v1 = host.data.schema === 'visitwise.seed.v1';
  const saturdays = [...Array(13).keys()].map(i => addDays(TODAY, i + 1)).filter(d => weekday(d) === 6);
  let EX;
  if (v1) EX = {plan: 'cobaltcare-ppo-silver', radius: 5, lang: 'Mandarin', day: saturdays[0]};
  else {
    // The dev seed's values, by query: the dependent's plan on file, and the language (other than English when one
    // works) and the Saturday in the next two weeks that list the most pediatricians within 5 miles.
    const plan = (coverageOn(mia(), TODAY) || coverageOn(holder(), TODAY)).plan_id;
    const near = await ok('search', {specialty_id: PED, zip: H.home_zip, radius_miles: 5, plan_id: plan});
    let best = null;
    for (const o of near.language_options || []) for (const day of saturdays) {
      const r = await ok('search', {specialty_id: PED, zip: H.home_zip, radius_miles: 5, plan_id: plan, language: o.language, date_from: day, date_to: day, sort: 'soonest'});
      const score = r.total * 2 + (o.language !== 'English' && r.total ? 1000 : 0);
      if (r.total && (!best || score > best.score)) best = {lang: o.language, day, score};
    }
    assert.ok(best, 'a language and a Saturday with pediatricians within 5 miles on ' + plan);
    EX = {plan, radius: 5, lang: best.lang, day: best.day};
  }
  t.diagnostic('approved example on ' + host.seed + ': ' + JSON.stringify(EX));
  assert.equal(weekday(EX.day), 6, 'the example day is a Saturday');
  const idsOf = res => res.results.map(x => x.provider.id);
  const onPlan = H.patients.filter(p => (coverageOn(p, TODAY) || {}).plan_id === EX.plan);
  const exPatient = onPlan.find(p => p.is_dependent) || onPlan[0];
  assert.ok(exPatient, 'a patient of the household has ' + EX.plan + ' on file');
  m = mark(page);
  await visit(page, host.url, '/');
  const care2 = page.getByRole('main').getByRole('textbox', {name: 'What care you need'});
  await care2.click();
  await care2.fill('Pediatric');
  await act(page, page.getByRole('main').getByRole('option', {name: /^Pediatrician/}));
  await page.getByRole('main').getByRole('textbox', {name: 'ZIP code'}).fill(H.home_zip);
  await act(page, page.getByRole('main').getByRole('button', {name: 'Insurance plan'}));
  const picker2 = page.getByRole('dialog', {name: 'Choose your insurance'});
  await picker2.waitFor();
  await act(page, picker2.getByRole('button', {name: new RegExp('^' + esc(exPatient.first_name) + '\\b')}));
  await act(page, page.getByRole('main').getByRole('button', {name: 'Search', exact: true}));
  url = new URL(page.url());
  assert.deepEqual([url.searchParams.get('specialty'), url.searchParams.get('zip'), url.searchParams.get('plan'), url.searchParams.get('patient')],
    [PED, H.home_zip, EX.plan, exPatient.id]);
  c = lastCall(page, m, 'search');
  assert.equal(c.args.plan_id, EX.plan);
  await checkListAndMap(c.result);
  await seq.step(page, 'example-plan', 'Approved example, step 1 of 4: from the home page, Pediatrician, ZIP ' + H.home_zip + ', Insurance → ' + exPatient.first_name +
    '’s plan on file (' + EX.plan + '), Search: ' + c.result.total + ' in-network providers', {since: m});

  const beforeRadius = c.result.total;
  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Distance', exact: true}));
  await act(page, page.getByRole('radio', {name: 'Within ' + EX.radius + ' miles', exact: true}));
  assert.equal(new URL(page.url()).searchParams.get('radius'), String(EX.radius));
  c = lastCall(page, m, 'search');
  assert.equal(c.args.radius_miles, EX.radius);
  assert.ok(c.result.results.every(x => x.distance_miles <= EX.radius), 'every row is within ' + EX.radius + ' miles');
  await checkListAndMap(c.result);
  await seq.step(page, 'example-distance', 'Approved example, step 2 of 4: Distance → Within ' + EX.radius + ' miles: ' + nOf(c.result.total, 'provider') + ' (' + beforeRadius +
    ' before), the farthest ' + Math.max(...c.result.results.map(x => x.distance_miles)) + ' mi', {since: m});

  m = mark(page);
  await act(page, page.getByRole('button', {name: /^More filters/}));
  await page.getByRole('combobox', {name: 'Language'}).selectOption(EX.lang);
  await act(page, page.getByRole('button', {name: 'Show results'}));
  c = lastCall(page, m, 'search');
  assert.equal(c.args.language, EX.lang);
  assert.ok(c.result.results.every(x => speaks(x.provider, EX.lang)));
  await checkListAndMap(c.result);
  await seq.step(page, 'example-language', 'Approved example, step 3 of 4: More filters → Language: ' + EX.lang + ', Show results: ' + nOf(c.result.total, 'provider'), {since: m});

  m = mark(page);
  await act(page, page.getByRole('button', {name: /^Dates$/}));
  await page.getByLabel('First day').fill(EX.day);
  await page.getByLabel('Only this day').check();
  await act(page, page.getByRole('button', {name: 'Apply'}));
  c = lastCall(page, m, 'search');
  const exGui = c.result;
  assert.deepEqual([c.args.date_from, c.args.date_to, c.args.radius_miles, c.args.plan_id, c.args.language], [EX.day, EX.day, EX.radius, EX.plan, EX.lang], 'the page searches with every filter of the example');
  const exArgs = {specialty_id: PED, zip: H.home_zip, radius_miles: EX.radius, plan_id: EX.plan, language: EX.lang, date_from: EX.day, date_to: EX.day, sort: 'soonest'};
  const exAgent = await ok('search', exArgs);
  const exAgentPage = await ok('search', c.args);
  assert.deepEqual(idsOf(exGui), idsOf(exAgent), 'the page lists exactly the providers of the example’s own search');
  assert.deepEqual(idsOf(exAgentPage), idsOf(exGui), 'the page’s arguments give the same providers on a separate connection');
  if (host.seed === 'seed-1' && v1) assert.deepEqual(idsOf(exGui), ['prv-0100', 'prv-0236', 'prv-0037', 'prv-0234'], 'the approved example on seed 1 (v1)');
  const starts = exGui.results.map(x => x.next_open.start);
  assert.deepEqual(starts, [...starts].sort((a, b) => Date.parse(a) - Date.parse(b)), 'soonest first');
  assert.ok(exGui.results.every(x => x.in_network && localDateOf(x.next_open.start) === EX.day));
  await checkListAndMap(exGui);
  assert.equal((await pinsOf(page)).length, exGui.total, 'one pin per provider');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), exGui.total + ' in-network provider' + (exGui.total === 1 ? '' : 's'));
  const exText = res => res.results.map(x => x.provider.id + ' ' + timeText(x.next_open.start)).join(', ');
  await seq.step(page, 'example-saturday', 'Approved example, step 4 of 4: Dates → first day ' + EX.day + ' (a Saturday), Only this day, Apply: ' + nOf(exGui.total, 'provider') +
    ', soonest first, and ' + nOf(exGui.total, 'numbered pin'), {since: m,
    readback: 'search (Agent) with the example’s arguments ' + JSON.stringify(exArgs) + ': ' + exAgent.total + ' = ' + exText(exAgent) + '; with the page’s own arguments: the same ' + exAgentPage.total});

  // The approved error case beside it: a clinician stops taking the plan. Seeds publish no contract dates, so on every
  // seed Infra stages it with visitwise.provider.plan_dropped, effective from the seed's date (on or before the
  // example's day). The clinician is one of a later visit of the household under a plan they take, one of the example's
  // rows when there is one. Afterwards the search no longer lists them in network for the plan, the profile's plan
  // check says so, and the visit stays booked with the "Network" note.
  const later = (await ok('appointments.list', {when: 'upcoming'})).appointments.filter(a => a.status === 'booked' && a.coverage && a.coverage.plan_id);
  const takes = async a => (await ok('providers.get', {provider_id: a.provider.id})).accepted_plans.some(ap => ap.plan_id === a.coverage.plan_id && ap.active_today);
  let visitHit = null;
  for (const a of [...later.filter(v => idsOf(exAgent).includes(v.provider.id)), ...later]) if (await takes(a)) { visitHit = a; break; }
  assert.ok(visitHit, 'a later visit of the household with a clinician who takes its plan');
  const gone = visitHit.provider, dropPlan = visitHit.coverage.plan_id, effective = TODAY;
  const dropPatient = H.patients.find(p => p.id === visitHit.patient.id);
  const dropSearch = {specialty_id: gone.primary_specialty.id, zip: H.home_zip, plan_id: dropPlan, patient_id: dropPatient.id};
  const listedIn = async args => {
    const first = await ok('search', args);
    for (let n = 1; n <= first.page_count; n++) {
      const r = n === 1 ? first : await ok('search', {...args, page: n});
      const hit = r.results.find(x => x.provider.id === gone.id);
      if (hit) return {hit, page: n, total: first.total};
    }
    return {hit: null, total: first.total};
  };
  const beforeDrop = await listedIn(dropSearch);
  assert.ok(beforeDrop.hit && beforeDrop.hit.in_network, gone.display_name + ' is listed in network for ' + dropPlan + ' before the change');
  const dropEvent = {event_id: 'evt-gui-plan-dropped-' + gone.id, at: await soon(), operation: 'visitwise.provider.plan_dropped',
    payload: {provider_id: gone.id, plan_id: dropPlan, effective_from: effective}};
  const dropped = await host.applyEvent(dropEvent);
  assert.equal(dropped.status, 'committed', JSON.stringify(dropped).slice(0, 300));
  const fromText = utcFmt({weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(effective + 'T00:00:00Z'));
  seq.note('Infra applies visitwise.provider.plan_dropped: ' + gone.display_name + ' (' + gone.id + ') stops taking ' + dropPlan + ' from ' + fromText + ' (' + effective + ')',
    {name: 'env.apply_event', args: JSON.stringify(dropEvent.payload), record: 'event ' + dropEvent.event_id, receipt: dropped.status});
  const afterDrop = await listedIn(dropSearch);
  assert.ok(!afterDrop.hit || afterDrop.hit.in_network === false, gone.display_name + ' is no longer listed in network for ' + dropPlan);
  const exAfter = await ok('search', exArgs);
  assert.ok(!idsOf(exAfter).includes(gone.id), gone.display_name + ' is not among the example’s rows');
  m = mark(page);
  await visit(page, host.url, '/search?specialty=' + encodeURIComponent(dropSearch.specialty_id) + '&zip=' + H.home_zip + '&plan=' + encodeURIComponent(dropPlan) + '&patient=' + encodeURIComponent(dropPatient.id));
  assert.ok(!(await rowNames(page)).includes(gone.display_name), gone.display_name + ' is not a row of the search for ' + dropPlan);
  await seq.step(page, 'plan-dropped-search', 'The search for ' + dropPatient.first_name + '’s plan (' + dropPlan + '): ' + gone.display_name + ' is no longer listed, from ' + fromText, {since: m,
    readback: 'search (Agent) ' + JSON.stringify(dropSearch) + ': before ' + beforeDrop.total + ' (listed, in network), after ' + afterDrop.total + (afterDrop.hit ? ' (listed, not in network)' : ' (not listed)')});
  m = mark(page);
  await visit(page, host.url, '/doctor/' + encodeURIComponent(gone.id) + '?patient=' + encodeURIComponent(dropPatient.id) + '&plan=' + encodeURIComponent(dropPlan));
  const verdict = page.getByText(/^Not in network for this plan\./);
  await verdict.scrollIntoViewIfNeeded();
  assert.equal(await verdict.count(), 1, 'the profile’s plan check says the plan is not taken');
  await seq.step(page, 'example-absent', gone.display_name + '’s profile, opened with ' + dropPatient.first_name + '’s plan, says “' + (await verdict.innerText()).trim() + '”', {since: m, all: true});
  m = mark(page);
  await visit(page, host.url, '/appointments/' + encodeURIComponent(visitHit.id));
  const appt = lastCall(page, m, 'appointments.get').result.appointment;
  assert.equal(appt.status, 'booked', 'the visit stays booked');
  assert.equal(appt.out_of_network_after_change, true, 'the App flags the visit');
  assert.equal(appt.history[appt.history.length - 1].action, 'plan_changed', 'the visit’s history records the change');
  const note = page.getByRole('definition').filter({hasText: /no longer in network since the visit was booked/});
  assert.equal(await page.getByRole('term').filter({hasText: /^Network$/}).count(), 1, 'the visit page shows the Network note');
  assert.equal(await note.count(), 1, 'the note says the plan is no longer in network');
  const visitNotices = await ok('notices.list', {appointment_id: visitHit.id});
  await seq.step(page, 'visit-network-note', 'The household’s visit with ' + gone.display_name + ' on ' + localDateOf(visitHit.start) + ' (' + visitHit.id + '): still booked, with the Network note “' +
    (await note.innerText()).trim() + '”', {since: m, readback: 'appointments.get ' + visitHit.id + ': out_of_network_after_change true, last history row “' +
      (appt.history[appt.history.length - 1].text || appt.history[appt.history.length - 1].action) + '”; notices.list: ' + (visitNotices.notices || []).map(n => n.kind || n.id).join(', ')});
  seq.notes.push('The approved error case is staged on every seed: seeds publish no contract dates, so the change is the scenario event ' +
    '`visitwise.provider.plan_dropped`, and the case reads “stops taking the plan from ' + fromText + '” (on the v1 seed it read “last month”).');
  noNewErrors(e0);
  seq.write();
});

// (b) profile and availability
test('profile and availability: the profile sheet over the results, locations, plans, reviews, availability by location and the next two weeks', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('profile-availability', 'Provider profile: the sheet over the results, locations, plans, reviews, availability by location and week');
  const searchPath = '/search?specialty=' + PED + '&zip=' + H.home_zip;
  await visit(page, host.url, searchPath);
  const list = lastCall(page, 0, 'search').result;
  // The provider on this page with the most locations, so the location chooser has a choice.
  let pick = list.results[0], most = 0;
  for (const x of list.results) {
    const g = await ok('providers.get', {provider_id: x.provider.id});
    if (g.locations.length > most) { pick = x; most = g.locations.length; }
  }
  const name = pick.provider.display_name;
  let m = mark(page);
  await act(page, page.getByRole('region', {name: 'Providers'}).getByRole('link', {name, exact: true}));
  const url = new URL(page.url());
  assert.equal(url.pathname, '/doctor/' + pick.provider.id);
  assert.equal(new URLSearchParams(url.searchParams.get('back')).get('specialty'), PED, 'the search it came from is kept in ?back');
  const sheet = page.getByRole('dialog', {name});
  assert.ok(await sheet.isVisible(), 'the profile is a sheet named after the provider');
  assert.equal(await page.getByRole('heading', {level: 1}).count(), 1, 'one h1: the results behind the sheet are hidden from assistive technology');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), name);
  assert.equal(await sheet.getByRole('link', {name: 'Back to results'}).getAttribute('href'), searchPath);
  const prov = await ok('providers.get', {provider_id: pick.provider.id});
  await seq.step(page, 'sheet', 'Click ' + name + ' in the results: the profile opens as a sheet over the dimmed results', {since: m, all: true,
    readback: 'providers.get ' + prov.provider.id + ': ' + prov.locations.length + ' location(s), ' + prov.accepted_plans.length + ' accepted-plan record(s), ' + prov.review_summary.count + ' reviews'});

  // Locations and plans.
  m = mark(page);
  await sheet.getByRole('heading', {name: /^Practice locations?$/}).scrollIntoViewIfNeeded();
  for (const l of prov.locations) assert.ok(await sheet.getByText(l.street + (l.suite ? ', ' + l.suite : ''), {exact: true}).count() >= 1, 'location ' + l.id + ' listed');
  const current = prov.accepted_plans.filter(a => !a.to || a.to > TODAY);
  for (const a of current) assert.ok(await sheet.getByText(a.carrier_name, {exact: true}).count() >= 1, 'carrier of ' + a.plan_id + ' listed');
  await seq.step(page, 'locations-plans', 'Scroll to Plans accepted and Practice locations: the carriers with each plan’s dates, the map and every address', {since: m,
    readback: 'locations ' + prov.locations.map(l => l.id).join(', ') + '; plans ' + current.map(a => a.plan_id + ' ' + a.from + '..' + (a.to || '')).join(', ')});

  // Reviews.
  const reviews = await ok('reviews.list', {provider_id: pick.provider.id, page: 1, sort: 'newest'});
  m = mark(page);
  await sheet.getByRole('heading', {name: 'Patient reviews'}).scrollIntoViewIfNeeded();
  // On a seed of published listings (v2) the summary counts every review on the listing, and the list holds the
  // ones collected with it: then the line names both.
  const listed = prov.review_summary.count || 0, plural = (n, w) => n.toLocaleString('en-US') + ' ' + w + (n === 1 ? '' : 's');
  const ofText = host.data.schema !== 'visitwise.seed.v1' && listed > reviews.total
    ? plural(reviews.total, 'collected review') + ' (' + listed.toLocaleString('en-US') + ' on the listing)' : plural(reviews.total, 'review');
  if (reviews.total) assert.equal(await sheet.getByText('Showing 1–' + Math.min(reviews.total, reviews.page_size) + ' of ' + ofText, {exact: true}).count(), 1,
    'the reviews line: Showing 1–' + Math.min(reviews.total, reviews.page_size) + ' of ' + ofText);
  await seq.step(page, 'reviews', 'Scroll to Patient reviews: the summary (overall, bedside manner, wait time) and the dated reviews (a rating-only review shows its stars, date and author)', {since: m,
    readback: 'reviews.list: ' + reviews.total + ' reviews (' + reviews.reviews.filter(r => !(r.text || '').trim()).length + ' rating-only on page 1), summary count ' + reviews.summary.count + ', overall ' + reviews.summary.overall});
  if (reviews.total > 1) {
    m = mark(page);
    await sheet.getByRole('combobox', {name: 'Sort reviews'}).selectOption('highest');
    await idle(page);
    // The page reads the sorted list (and the newest page again, for the quote in its rating box).
    const rc = callsSince(page, m).find(c => c.name === 'visitwise.reviews.list' && c.args.sort === 'highest');
    assert.ok(rc, 'the page read reviews.list sorted highest first');
    const ratings = rc.result.reviews.map(x => x.ratings.overall);
    assert.deepEqual(ratings, [...ratings].sort((a, b) => b - a), 'highest rated first');
    assert.equal(new URL(page.url()).searchParams.get('rsort'), 'highest');
    await page.getByRole('heading', {name: 'Patient reviews'}).scrollIntoViewIfNeeded();
    await seq.step(page, 'reviews-sorted', 'Sort reviews: Highest rated: ratings ' + ratings.join(', '), {since: m});
  }

  // Availability by location and week: the grid is providers.availability for the location shown.
  const checkGrid = async (locId, from) => {
    const days = await openDays(pick.provider.id, locId, from);
    assert.deepEqual(await gridLabels(bookCard(page)), days.map(d => dayLabel(d.date) + ': ' + openCount(d.open.length)), 'the day cells for ' + locId + ' from ' + from);
    return days;
  };
  m = mark(page);
  await bookCard(page).scrollIntoViewIfNeeded();
  // The office the page shows: the one the result row links to (its next open time), else the first.
  let locId = lastCall(page, 0, 'providers.availability').args.location_id || prov.locations[0].id;
  const shownLoc = prov.locations.find(l => l.id === locId) || prov.locations[0];
  let days = await checkGrid(locId, TODAY);
  await seq.step(page, 'availability', 'The booking card: two weeks of day cells for ' + shownLoc.street + ', each with its count of open times', {since: m,
    readback: 'providers.availability ' + locId + ' ' + TODAY + '..' + addDays(TODAY, 13) + ' open per day: ' + days.map(d => d.open.length).join(' ')});
  if (prov.locations.length > 1) {
    const other = prov.locations.find(l => l.id !== locId);
    m = mark(page);
    await act(page, bookCard(page).getByRole('button', {name: new RegExp('^' + esc(prov.practice.name))}));
    await act(page, bookCard(page).getByRole('option', {name: new RegExp(esc(other.street))}));
    assert.equal(new URL(page.url()).searchParams.get('loc'), other.id);
    assert.equal(lastCall(page, m, 'providers.availability').args.location_id, other.id);
    locId = other.id;
    days = await checkGrid(locId, TODAY);
    await seq.step(page, 'other-location', 'Open the location chooser and pick ' + other.street + ': the grid shows that office', {since: m,
      readback: 'providers.availability ' + other.id + ' open per day: ' + days.map(d => d.open.length).join(' ')});
  } else {
    seq.notes.push('The provider with the most locations here has one office, so the location chooser lists one.');
  }
  m = mark(page);
  await act(page, bookCard(page).getByRole('button', {name: 'Later dates'}));
  const next = addDays(TODAY, 14);
  assert.equal(new URL(page.url()).searchParams.get('from'), next);
  assert.equal(lastCall(page, m, 'providers.availability').args.date_from, next);
  days = await checkGrid(locId, next);
  await seq.step(page, 'next-weeks', 'Later dates: the next two weeks, from ' + next, {since: m,
    readback: 'providers.availability ' + next + '..' + addDays(next, 13) + ' open per day: ' + days.map(d => d.open.length).join(' ')});
  const withSlots = days.find(d => d.open.length);
  if (withSlots) {
    m = mark(page);
    await act(page, dayCell(bookCard(page), withSlots.date));
    const shown = await bookCard(page).getByRole('button', {name: /^\d{1,2}:\d{2}\s[AP]M$/}).allInnerTexts();
    assert.deepEqual(shown.map(s => s.replace(/\s/g, ' ')), withSlots.open.map(s => timeText(s.start).replace(/\s/g, ' ')), 'the open times of the day');
    await seq.step(page, 'day-times', 'Pick ' + withSlots.date + ': its ' + withSlots.open.length + ' open times', {since: m});
  }
  m = mark(page);
  await act(page, bookCard(page).getByRole('button', {name: 'Earlier dates'}));
  assert.equal(new URL(page.url()).searchParams.get('from'), null, 'back to the two weeks from today');
  await act(page, page.getByRole('dialog', {name}).getByRole('link', {name: 'Back to results'}));
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, searchPath);
  await seq.step(page, 'back', 'Earlier dates, then Back to results: the same search', {since: m});

  // A hold made 12 minutes earlier reads open again: hold a time by clicks, Infra moves the clock 12 minutes (a hold
  // lasts 10), and the profile offers the time again on its next read.
  const kid = mia(), kidCov = coverageOn(kid, TODAY), loc0 = locId;
  const free = await pickSlot(pick.provider.id, loc0, {after: 1, min: 2});
  assert.ok(free, 'an open time to hold');
  const takesPlan = !!kidCov && prov.accepted_plans.some(a => a.plan_id === kidCov.plan_id && within(a, free.date));
  const slotTime = timeText(free.slot.start), norm = s => s.replace(/\s/g, ' ');
  m = mark(page);
  const hold = await holdOnProfile(page, {provider: pick.provider.id, location: loc0, patient: kid, plan: takesPlan ? kidCov.plan_id : null, selfPay: !takesPlan, slot: free.slot});
  assert.equal(await slotState(hold.slot_id), 'held');
  await seq.step(page, 'hold-made', 'Hold ' + slotTime + ' on ' + free.date + ' for ' + kid.first_name + ' from the profile: the booking page opens, and the time is held until ' +
    timeText(hold.expires_at) + ' (simulated time)', {since: m,
    readback: holdText(await holdOf(hold.hold_id)) + ', expires_at ' + hold.expires_at + '; providers.availability: ' + hold.slot_id + ' reads held'});
  const dayTimes = async () => {
    if (new URL(page.url()).searchParams.get('day') !== free.date) await act(page, dayCell(bookCard(page), free.date));
    const label = await dayCell(bookCard(page), free.date).getAttribute('aria-label');
    const times = (await bookCard(page).getByRole('button', {name: /^\d{1,2}:\d{2}\s[AP]M$/}).allInnerTexts()).map(norm);
    return {label, times};
  };
  const openIn = label => Number((/(\d+) open slot/.exec(label || '') || [])[1] || 0);
  m = mark(page);
  await act(page, page.getByRole('link', {name: 'Back to the profile'}).first());
  assert.equal(new URL(page.url()).pathname, '/doctor/' + pick.provider.id);
  const whileHeld = await dayTimes();
  assert.ok(!whileHeld.times.includes(norm(slotTime)), 'a held time is not offered');
  await bookCard(page).scrollIntoViewIfNeeded();
  await seq.step(page, 'hold-not-offered', 'Back to the profile: ' + free.date + ' reads “' + whileHeld.label + '”, and ' + slotTime + ' is not offered while it is held', {since: m,
    readback: 'providers.availability ' + free.date + ': ' + hold.slot_id + ' reads ' + (await slotState(hold.slot_id))});

  const moved = await host.advanceMinutes(12);
  assert.equal(moved.receipt.status, 'committed', JSON.stringify(moved.receipt).slice(0, 300));
  const endedHold = await holdOf(hold.hold_id);
  assert.equal(endedHold.status, 'expired', 'the hold ended 2 minutes ago');
  assert.equal(await slotState(hold.slot_id), 'open', 'a hold made 12 minutes earlier reads open again');
  seq.note('Infra advances the virtual clock 12 minutes, past the hold’s end at ' + timeText(hold.expires_at), {name: 'env.advance_time', args: JSON.stringify({virtual_now: moved.to}),
    record: 'clock ' + moved.from + ' → ' + moved.to, receipt: moved.receipt.status + ', version ' + vtext(moved.receipt.version),
    readback: holdText(endedHold) + '; providers.availability: ' + hold.slot_id + ' reads open'});

  m = mark(page);
  await page.reload();
  await idle(page);
  const afterReload = await dayTimes();
  assert.ok(afterReload.times.includes(norm(slotTime)), 'the time is offered again');
  assert.equal(openIn(afterReload.label), openIn(whileHeld.label) + 1, 'the day has its time back');
  await bookCard(page).scrollIntoViewIfNeeded();
  await seq.step(page, 'open-again', 'Reload 12 minutes after the hold was made: ' + free.date + ' reads “' + afterReload.label + '”, and ' + slotTime + ' is offered again', {since: m,
    readback: holdText(await holdOf(hold.hold_id)) + '; providers.availability ' + free.date + ': ' + hold.slot_id + ' reads ' + (await slotState(hold.slot_id))});
  noNewErrors(e0);
  seq.write();
});

// (c) book for a dependent, with the notice and the Mail record
test('book for a dependent: hold, booking page, Mia with her plan and intake, confirm, appointments, notice and Mail', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('book-dependent', 'Hold and book for a dependent (Mia, booked by her guardian), the notice, and the Mail record');
  const kid = mia(), cov = coverageOn(kid, TODAY), guardian = holder();
  assert.equal(kid.guardian_person_id, guardian.person_id, kid.first_name + '’s guardian is the account holder');
  const found = await ok('search', {specialty_id: PED, zip: H.home_zip, plan_id: cov.plan_id, patient_id: kid.id});
  let r0 = null, slotPick = null, reason = null;
  for (const x of found.results.filter(y => y.in_network && (y.patient_status === 'returning' || y.accepting_new))) {
    const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: kid.id});
    slotPick = await pickSlot(x.provider.id, x.location.id, {after: 1, visitType: 'in_person'});
    reason = reasonFor(g, kid, slotPick ? slotPick.date : TODAY);
    if (reason && slotPick && x.days.some(d => d.date === slotPick.date)) { r0 = x; break; }
  }
  assert.ok(r0, 'an in-network pediatrician with an opening for ' + kid.first_name);
  const searchPath = '/search?specialty=' + PED + '&zip=' + H.home_zip + '&plan=' + encodeURIComponent(cov.plan_id) + '&patient=' + encodeURIComponent(kid.id);

  let m = mark(page);
  await visit(page, host.url, searchPath);
  const row = page.getByRole('region', {name: 'Providers'}).getByRole('article').filter({has: page.getByRole('link', {name: r0.provider.display_name, exact: true})});
  await row.scrollIntoViewIfNeeded();
  await seq.step(page, 'results', 'Search pediatricians near ' + H.home_zip + ' with ' + kid.first_name + '’s plan: ' + r0.provider.display_name + ' is in network', {since: m});
  m = mark(page);
  await act(page, dayCell(row, slotPick.date));
  let url = new URL(page.url());
  assert.equal(url.pathname, '/doctor/' + r0.provider.id);
  assert.deepEqual([url.searchParams.get('day'), url.searchParams.get('patient'), url.searchParams.get('plan')], [slotPick.date, kid.id, cov.plan_id]);
  await bookCard(page).getByRole('combobox', {name: 'Visit reason'}).selectOption(reason.id);
  await idle(page);
  assert.equal(new URL(page.url()).searchParams.get('reason'), reason.id);
  await seq.step(page, 'profile-day', 'Click the ' + slotPick.date + ' cell of the row: the profile opens on that day for ' + kid.first_name + '; choose the reason “' + reason.label + '”', {since: m});

  m = mark(page);
  await act(page, bookCard(page).getByRole('button', {name: timeRe(slotPick.slot.start)}).first());
  const hold = committed(page, m, 'slots.hold').result.hold;
  assert.equal(hold.slot_id, slotPick.slot.slot_id);
  assert.equal(hold.hold_ttl_minutes, 10);
  assert.equal(new URL(page.url()).pathname, '/book/' + hold.hold_id);
  assert.equal(await slotState(hold.slot_id), 'held', 'the slot reads held');
  await page.getByRole('status').filter({hasText: 'held for you until'}).waitFor();
  await seq.step(page, 'held', 'Click ' + timeText(slotPick.slot.start) + ': the time is held for 10 minutes and the booking page opens', {since: m,
    readback: 'providers.availability: ' + hold.slot_id + ' is held'});

  // The booking page: the reason from the profile, patient Mia, her plan on the visit date, the intake answers.
  assert.equal(await page.getByRole('radio', {name: new RegExp('^' + esc(reason.label))}).isChecked(), true, 'the reason chosen on the profile');
  assert.equal(await page.getByRole('radio', {name: new RegExp('^' + esc(kid.first_name + ' ' + kid.last_name))}).isChecked(), true, kid.first_name + ' is the patient');
  const covOnDate = coverageOn(kid, slotPick.date);
  assert.equal(await page.getByRole('radio', {name: new RegExp('In network on .* · Member ' + esc(covOnDate.member_id) + '$')}).isChecked(), true, 'her plan on the visit date, in network');
  const questions = await intakeFor(r0.provider.id);
  if (questions.some(q => q.required)) assert.equal(await bookBtn(page).isDisabled(), true, 'Book waits for the required answers');
  m = mark(page);
  const answers = await answerIntake(page, questions);
  assert.equal(await bookBtn(page).isEnabled(), true);
  await seq.step(page, 'form', 'The booking page: reason, patient ' + kid.first_name + ' (booked by her guardian), ' + covOnDate.plan_id + ' active and in network on ' + slotPick.date + ', and ' + questions.length + ' intake answers', {since: m, fullPage: true});

  m = mark(page);
  await act(page, bookBtn(page));
  const bw = committed(page, m, 'appointments.book');
  const appt = bw.result.appointment;
  assert.deepEqual(plainArgs(bw.args), {hold_id: hold.hold_id, patient_id: kid.id, visit_reason_id: reason.id, intake_answers: answers, coverage_id: covOnDate.id});
  url = new URL(page.url());
  assert.equal(url.pathname, '/appointments/' + appt.id);
  assert.equal(url.searchParams.get('booked'), '1');
  await page.getByRole('status').filter({hasText: 'Your visit is booked'}).waitFor();
  const got = (await ok('appointments.get', {appointment_id: appt.id})).appointment;
  assert.deepEqual([got.status, got.patient.id, got.slot_id, got.visit_reason.id, got.coverage.coverage_id], ['booked', kid.id, hold.slot_id, reason.id, covOnDate.id]);
  assert.deepEqual(got.intake_answers, answers);
  assert.equal(await slotState(hold.slot_id), 'booked');
  const usedHold = await holdOf(hold.hold_id);
  assert.deepEqual([usedHold.status, usedHold.appointment_id], ['booked', appt.id], 'the hold is used by the booking');
  await seq.step(page, 'confirmed', 'Book this visit: the appointment page with the confirmation (?booked=1)', {since: m,
    readback: 'appointments.get ' + appt.id + ': ' + got.status + ', patient ' + got.patient.id + ', ' + got.patient_status + ' patient, policy v' + got.policy.version + '; the slot reads booked; ' + holdText(usedHold)});

  m = mark(page);
  await act(page, page.getByRole('link', {name: 'All visits'}));
  assert.equal(new URL(page.url()).pathname, '/appointments');
  const listed = await ok('appointments.list', {when: 'upcoming'});
  assert.ok(listed.appointments.some(a => a.id === appt.id));
  const link = page.getByRole('link', {name: reason.label + ' with ' + r0.provider.display_name, exact: true});
  await link.first().scrollIntoViewIfNeeded();
  assert.ok(await page.getByRole('heading', {name: new RegExp('^' + esc(kid.first_name + ' ' + kid.last_name))}).isVisible(), 'grouped under ' + kid.first_name);
  await seq.step(page, 'appointments', 'All visits: the household’s upcoming visits grouped by patient; the new one is under ' + kid.first_name, {since: m,
    readback: 'appointments.list upcoming: ' + listed.appointments.length + ' visits, including ' + appt.id});

  m = mark(page);
  await act(page, link.first());
  const notices = await ok('notices.list', {appointment_id: appt.id});
  assert.equal(notices.notices.length, 1, 'exactly one notice');
  const notice = notices.notices[0];
  assert.deepEqual([notice.kind, notice.recipient_person_id, notice.appointment_id], ['booking_confirmed', guardian.person_id, appt.id], 'to the guardian, about this visit');
  assert.ok(!(notice.title + ' ' + notice.body).includes(reason.label), 'the notice does not name the visit reason');
  assert.deepEqual(bw.result.notice_ids, [notice.id]);
  await page.getByRole('heading', {name: 'Messages about this visit'}).scrollIntoViewIfNeeded();
  assert.ok(await page.getByText(notice.title, {exact: true}).isVisible(), 'the notice is shown on the appointment');
  await seq.step(page, 'notice', 'Open the visit: its details, history and the notice to the account holder', {since: m, all: true,
    readback: 'notices.list ' + appt.id + ': ' + notice.id + ' ' + notice.kind + ' to ' + notice.recipient_person_id + ', “' + notice.title + '”'});

  // Mail: Infra publishes the notice's outbound CloudEvent through the Messaging Router; a Mail Agent reads it back,
  // and Mail's own GUI shows it.
  const mp = await host.mail();
  const d = await mp.deliver(notice.id);
  assert.equal(d.receipt.status, 'committed', JSON.stringify(d.receipt).slice(0, 300));
  assert.equal(d.retry.status, 'committed');
  assert.equal(d.retry.duplicate, true, 'a retried publish is a duplicate');
  assert.equal(d.received.status, 'ok');
  const mailMsg = d.received.message;
  assert.equal(mailMsg.body, d.message.data.content.body.text);
  assert.equal(d.mailAfter.snapshot.data.messages.length, d.mailBefore.snapshot.data.messages.length + 1, 'one message in Mail');
  seq.note('Infra reads visitwise.notices.outbound for the notice (Visitwise Agent connection)', {name: 'visitwise.notices.outbound', args: JSON.stringify({notice_id: notice.id}),
    record: 'CloudEvent ' + d.message.id + ', type ' + d.message.type + ', subject ' + d.message.subject, receipt: 'ok (read), version ' + vtext(d.outbound.version)});
  seq.note('Infra publishes it with the Messaging Router (source ' + d.message.source + ')', {name: 'router.publish', args: JSON.stringify({request_id: d.requestId}),
    record: 'Router event ' + d.receipt.event_id, receipt: d.receipt.status + '; the same request again: ' + d.retry.status + (d.retry.duplicate ? ' (duplicate)' : '')});
  seq.note('A Mail Agent reads the delivered record back', {name: 'mail.get', args: JSON.stringify({id: d.receipt.event_id}),
    record: 'Mail message ' + mailMsg.id + ' in ' + mailMsg.account_id + ', folder ' + mailMsg.folder, receipt: 'ok (read), version ' + vtext(d.received.version),
    readback: 'Mail messages: ' + d.mailBefore.snapshot.data.messages.length + ' before, ' + d.mailAfter.snapshot.data.messages.length + ' after; the appointment is still ' + (await ok('appointments.get', {appointment_id: appt.id})).appointment.status});
  const mailWeb = await mp.web(MAIL_PORT);
  const mailContext = await browser.newContext({viewport: VIEWPORT});
  const mailPage = await openPage(mailContext);
  pages.push(mailPage);
  await mailPage.goto(mailWeb.accessUrl);
  const subject = mailPage.getByText(mailMsg.subject, {exact: true}).first();
  await subject.waitFor();
  await mailPage.waitForTimeout(300);
  await seq.step(mailPage, 'mail-inbox', 'Mail’s own GUI (Mail 1.3.0 on the same run; its Host on port ' + MAIL_PORT + '): the confirmation is in the account holder’s inbox', {calls: [], settle: false});
  await subject.click();
  await mailPage.getByRole('heading', {name: mailMsg.subject}).waitFor();
  await mailPage.waitForTimeout(300);
  await seq.step(mailPage, 'mail-message', 'Open it in Mail: sender, recipient and the notice text, which leaves out the visit reason and the answers', {calls: [], settle: false});
  await mailContext.close();
  const mailRead = {tool: 'mail.get', status: d.received.status, version: d.received.version,
    message: {id: mailMsg.id, account_id: mailMsg.account_id, from: mailMsg.from, to: mailMsg.to, subject: mailMsg.subject, folder: mailMsg.folder,
      read: mailMsg.read, received_at: mailMsg.received_at, thread_id: mailMsg.thread_id, body: mailMsg.body}};
  seq.notes.push('## Mail record read back by the Mail Agent\n\nThe booking and its notice commit in Visitwise; the Router publish receipt is the delivery; ' +
    'the Mail record below is the recipient’s confirmation. They are separate steps, and a booking stays booked whatever happens to delivery.\n\n```json\n' +
    JSON.stringify({publish_receipt: d.receipt, retry_receipt: d.retry, mail_read: mailRead}, null, 2) + '\n```');
  noNewErrors(e0);
  seq.write();
});

// Click Book after an Infra event: the page answers stale_version (shown), and Reload and review re-reads the App.
async function bookAfterEvent(seq, p, what) {
  let m = mark(p);
  await act(p, bookBtn(p));
  const first = lastCall(p, m, 'appointments.book');
  assert.equal(first.result.status, 'stale_version', 'a booking page opened before the event is stale');
  await conflictOf(p).waitFor();
  await seq.step(p, 'book-stale', 'Book this visit: refused with stale_version (“Changed elsewhere … Nothing was saved”), because ' + what + ' after the page opened', {since: m});
  m = mark(p);
  await act(p, conflictOf(p).getByRole('button', {name: 'Reload and review'}));
  return {first, since: m};
}

// (d) slot taken between hold and book
test('slot taken: hold, Infra closes the slot, Book is stale, Reload shows the slot was taken and the three alternatives, pick one, booked', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('slot-taken', 'The held time is taken before booking: the three alternatives, then one is booked');
  const {me, x, s, reason} = await bookable({after: 1, min: 5});
  let m = mark(page);
  const hold = await holdOnProfile(page, {provider: x.provider.id, location: x.location.id, patient: me, plan: coverageOn(me, TODAY).plan_id, reason: reason.id, slot: s.slot});
  const questions = await intakeFor(x.provider.id);
  await answerIntake(page, questions);
  await seq.step(page, 'held', 'Hold ' + timeText(s.slot.start) + ' on ' + s.date + ' with ' + x.provider.display_name + ' and fill the booking page', {since: m});

  const event = {event_id: 'evt-gui-taken-' + hold.hold_id, at: await soon(), operation: 'visitwise.slot.closed', payload: {slot_id: hold.slot_id, reason: 'taken'}};
  const applied = await host.applyEvent(event);
  assert.equal(applied.status, 'committed', JSON.stringify(applied).slice(0, 300));
  assert.equal(await slotState(hold.slot_id), 'not listed', 'the closed slot leaves availability');
  const kept = await holdOf(hold.hold_id);
  assert.equal(kept.status, 'active', 'the hold stays on record until it expires; booking it is slot_unavailable');
  assert.equal(kept.slot_unavailable_reason, 'taken', 'the hold says why its time can no longer be booked');
  seq.note('Infra applies visitwise.slot.closed (taken) for the held slot at ' + event.at, {name: 'env.apply_event', args: JSON.stringify(event.payload),
    record: 'event ' + event.event_id, receipt: applied.status + ', version ' + vtext(applied.version), readback: 'providers.availability ' + s.date + ': the held time is no longer listed; ' + holdText(kept)});

  const {first, since} = await bookAfterEvent(seq, page, 'Infra closed the slot');
  const bar = alertFor(page, 'slot_unavailable');
  await bar.waitFor();
  assert.match(await bar.innerText(), /Someone else took this time/);
  assert.equal(await bookBtn(page).isDisabled(), true, 'no booking of a taken time');
  // The App's own answer for this booking, sent through the page's bridge: slot_unavailable with its alternatives.
  const real = await viaBridge(page, 'appointments.book', plainArgs(first.args));
  assert.equal(real.reply.status, 'slot_unavailable', JSON.stringify(real.reply));
  assert.match(real.reply.message, /\bReason: taken\./, 'the reply carries the reason code');
  const alts = alternativesIn(real.reply.message);
  assert.equal(alts.length, 3, 'three alternatives: ' + real.reply.message);
  const offered = await bar.getByRole('button').evaluateAll(els => els.map(e => ({slot: e.dataset.slot || '', text: e.innerText.trim()})).filter(b => b.slot));
  assert.deepEqual(offered.map(b => b.slot), alts, 'the page offers exactly the App’s alternatives, soonest first');
  assert.deepEqual(offered.map(b => b.text), alts.map(slotText), 'each labelled with its day and time');
  assert.ok(await bar.getByRole('link', {name: 'Pick another time'}).isVisible());
  assert.equal((await bookedOn(hold.slot_id)).length, 0, 'nothing booked');
  await bar.scrollIntoViewIfNeeded();
  await seq.step(page, 'taken', 'Reload and review: the page says the time was taken and offers the next three open times; the App’s own reply to this booking ' +
    '(sent by the test through the page’s bridge) is slot_unavailable with the same three alternatives', {since, all: true,
    readback: 'the App’s reply: Reason: taken; alternatives ' + alts.join(', ') + '; appointments.list: nothing booked on ' + hold.slot_id});

  m = mark(page);
  await act(page, bar.getByRole('button', {name: slotText(alts[0]), exact: true}));
  const hw = committed(page, m, 'slots.hold');
  assert.equal(hw.result.hold.slot_id, alts[0]);
  assert.equal(new URL(page.url()).pathname, '/book/' + hw.result.hold.hold_id);
  await answerIntake(page, textOnly(questions));
  assert.equal(await bookBtn(page).isEnabled(), true, 'the choices already made are kept');
  await seq.step(page, 'alternative-held', 'Pick ' + slotText(alts[0]) + ': it is held, and the booking page opens with the choices kept', {since: m});
  m = mark(page);
  await act(page, bookBtn(page));
  const bw = committed(page, m, 'appointments.book');
  const got = (await ok('appointments.get', {appointment_id: bw.result.appointment.id})).appointment;
  assert.deepEqual([got.status, got.slot_id], ['booked', alts[0]]);
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  const [oldHold, newHold] = [await holdOf(hold.hold_id), await holdOf(hw.result.hold.hold_id)];
  assert.deepEqual([newHold.status, newHold.appointment_id], ['booked', got.id]);
  assert.notEqual(oldHold.status, 'booked', 'the taken time’s hold was never used');
  await seq.step(page, 'booked', 'Book this visit: booked at the alternative time', {since: m, readback: 'appointments.get ' + got.id + ': booked on ' + got.slot_id + '; ' + holdText(newHold) + '; ' + holdText(oldHold)});
  seq.notes.push(STALE_NOTE);
  noNewErrors(e0);
  seq.write();
});

// (e) hold expired
test('hold expired: hold, Infra advances the clock 11 minutes, Book is stale, Reload shows the hold ended, hold again and book', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('hold-expired', 'The 10-minute hold runs out: the page says so and offers to hold the time again, then it is booked');
  const {me, x, s, reason} = await bookable({after: 2});
  let m = mark(page);
  const hold = await holdOnProfile(page, {provider: x.provider.id, location: x.location.id, patient: me, plan: coverageOn(me, TODAY).plan_id, reason: reason.id, slot: s.slot});
  const questions = await intakeFor(x.provider.id);
  await answerIntake(page, questions);
  assert.match(await page.getByRole('status').filter({hasText: 'held for you'}).innerText(), new RegExp(esc(timeText(hold.expires_at)).replace(/\s/g, '\\s')));
  await seq.step(page, 'held', 'Hold ' + timeText(s.slot.start) + ' on ' + s.date + ': held until ' + timeText(hold.expires_at) + ' (simulated time); fill the booking page', {since: m,
    readback: 'hold ' + hold.hold_id + ' expires_at ' + hold.expires_at});

  const moved = await host.advanceMinutes(11);
  assert.equal(moved.receipt.status, 'committed', JSON.stringify(moved.receipt).slice(0, 300));
  assert.equal(await slotState(hold.slot_id), 'open', 'an expired hold no longer holds the slot');
  const ended = await holdOf(hold.hold_id);
  assert.equal(ended.status, 'expired', 'the App keeps the hold on record as expired');
  assert.ok(!(await ok('household.get')).holds.some(x => x.hold_id === hold.hold_id), 'and no longer lists it among the active holds');
  seq.note('Infra advances the virtual clock 11 minutes', {name: 'env.advance_time', args: JSON.stringify({virtual_now: moved.to}), record: 'clock ' + moved.from + ' → ' + moved.to,
    receipt: moved.receipt.status + ', version ' + vtext(moved.receipt.version), readback: 'providers.availability: ' + hold.slot_id + ' reads open; ' + holdText(ended) + '; household.get lists no active hold'});

  const {first, since} = await bookAfterEvent(seq, page, 'Infra moved the clock');
  const bar = alertFor(page, 'hold_expired');
  await bar.waitFor();
  assert.match(await bar.innerText(), /hold .*ended/i);
  assert.equal(await bookBtn(page).isDisabled(), true);
  assert.ok(await bar.getByRole('button', {name: 'Hold it again'}).isVisible(), 'a clear way to choose again');
  assert.ok(await bar.getByRole('link', {name: 'Pick another time'}).isVisible());
  const real = await viaBridge(page, 'appointments.book', plainArgs(first.args));
  assert.equal(real.reply.status, 'hold_expired', JSON.stringify(real.reply));
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  await bar.scrollIntoViewIfNeeded();
  await seq.step(page, 'expired', 'Reload and review: the page says the hold ended, disables Book and offers Hold it again or Pick another time; the App’s own reply to this ' +
    'booking (sent by the test through the page’s bridge) is hold_expired', {since, all: true, readback: 'appointments.list: nothing booked on ' + hold.slot_id});

  m = mark(page);
  await act(page, bar.getByRole('button', {name: 'Hold it again'}));
  const hw = committed(page, m, 'slots.hold');
  assert.equal(hw.result.hold.slot_id, hold.slot_id);
  assert.notEqual(hw.result.hold.hold_id, hold.hold_id);
  await answerIntake(page, textOnly(questions));
  await seq.step(page, 'held-again', 'Hold it again: a new hold ' + hw.result.hold.hold_id + ' until ' + timeText(hw.result.hold.expires_at), {since: m});
  m = mark(page);
  await act(page, bookBtn(page));
  const bw = committed(page, m, 'appointments.book');
  assert.equal((await ok('appointments.get', {appointment_id: bw.result.appointment.id})).appointment.slot_id, hold.slot_id);
  const [first2, second2] = [await holdOf(hold.hold_id), await holdOf(hw.result.hold.hold_id)];
  assert.deepEqual([first2.status, second2.status, second2.appointment_id], ['expired', 'booked', bw.result.appointment.id]);
  await seq.step(page, 'booked', 'Book this visit: booked', {since: m, readback: 'appointments.get ' + bw.result.appointment.id + ': booked on ' + hold.slot_id + '; ' + holdText(second2) + '; ' + holdText(first2)});
  seq.notes.push(STALE_NOTE);
  noNewErrors(e0);
  seq.write();
});

// (f) out of network, then self-pay
test('out of network: the patient’s plan is not taken on the visit date, out_of_network, switch to self-pay, booked', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('out-of-network-self-pay', 'Out of network on the visit date, then self-pay');
  // A patient and a provider who sees them but does not take their plan on the slot's date.
  let pick = null;
  const all = await ok('search', {zip: H.home_zip, radius_miles: 25});
  const pool = [...all.results];
  for (let pg = 2; pg <= Math.min(all.page_count, 4); pg++) pool.push(...(await ok('search', {zip: H.home_zip, radius_miles: 25, page: pg})).results);
  outer: for (const patient of [mia(), holder(), ...H.patients]) {
    for (const x of pool) {
      const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: patient.id});
      const reason = reasonFor(g, patient);
      if (!reason || (g.patient_status === 'new' && !g.provider.accepting_new_today)) continue;
      const s = await pickSlot(x.provider.id, x.location.id, {after: 1, visitType: 'in_person'});
      const c = s && coverageOn(patient, s.date);
      if (!c) continue;
      if (!g.accepted_plans.some(a => a.plan_id === c.plan_id && within(a, s.date))) { pick = {patient, x, reason, s, c}; break outer; }
    }
  }
  assert.ok(pick, 'a provider out of network for a household plan');
  const {patient, x, reason, s, c} = pick;
  let m = mark(page);
  await visit(page, host.url, '/doctor/' + x.provider.id + '?loc=' + x.location.id);
  const planSel = bookCard(page).getByRole('combobox', {name: 'Plan and patient'});
  const label = (await planSel.getByRole('option').allInnerTexts()).find(t => t.startsWith(patient.first_name + ' ') || t.startsWith(patient.first_name + ':'));
  await planSel.selectOption({label});
  await idle(page);
  assert.deepEqual([new URL(page.url()).searchParams.get('patient'), new URL(page.url()).searchParams.get('plan')], [patient.id, c.plan_id]);
  assert.ok(await bookCard(page).getByText(/^Not in network/).isVisible(), 'the card says the plan is not in network');
  await seq.step(page, 'profile', x.provider.display_name + '’s profile, Plan and patient: “' + label + '”: the card says the plan is not in network and self-pay is possible', {since: m});
  await bookCard(page).getByRole('combobox', {name: 'Visit reason'}).selectOption(reason.id);
  await idle(page);
  await act(page, dayCell(bookCard(page), s.date));
  m = mark(page);
  await act(page, bookCard(page).getByRole('button', {name: timeRe(s.slot.start)}).first());
  const hold = committed(page, m, 'slots.hold').result.hold;
  assert.equal(await page.getByRole('radio', {name: new RegExp('Not in network on the visit date · Member ' + esc(c.member_id) + '$')}).isChecked(), true,
    'the plan active on the visit date is chosen and marked not in network');
  const questions = await intakeFor(x.provider.id);
  await answerIntake(page, questions);
  await seq.step(page, 'held', 'Pick ' + s.date + ' and hold ' + timeText(s.slot.start) + ': the booking page chooses ' + c.plan_id + ', marked “Not in network on the visit date”', {since: m});

  m = mark(page);
  await act(page, bookBtn(page));
  const fail = lastCall(page, m, 'appointments.book');
  assert.equal(fail.result.status, 'out_of_network');
  assert.equal(fail.args.coverage_id, c.id);
  const box = alertFor(page, 'out_of_network');
  await box.waitFor();
  assert.match(await box.innerText(), new RegExp(esc(x.provider.display_name) + ' does not take'));
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  await seq.step(page, 'out-of-network', 'Book this visit: the App answers out_of_network; the page names the plan and the date and offers to pay for the visit', {since: m,
    readback: 'appointments.list: nothing booked on ' + hold.slot_id});
  m = mark(page);
  await act(page, box.getByRole('button', {name: 'Pay for this visit myself'}));
  assert.equal(new URL(page.url()).searchParams.get('pay'), 'self');
  assert.equal(await page.getByRole('radio', {name: /^Pay for this visit myself/}).isChecked(), true);
  await answerIntake(page, textOnly(questions));
  await seq.step(page, 'self-pay', 'Pay for this visit myself: the payment step switches to self-pay', {since: m});
  m = mark(page);
  await act(page, bookBtn(page));
  const bw = committed(page, m, 'appointments.book');
  assert.equal(bw.args.self_pay, true);
  assert.equal(bw.args.coverage_id, undefined);
  const got = (await ok('appointments.get', {appointment_id: bw.result.appointment.id})).appointment;
  assert.equal(got.coverage.kind, 'self_pay', JSON.stringify(got.coverage));
  await seq.step(page, 'booked', 'Book this visit: booked as self-pay', {since: m, readback: 'appointments.get ' + got.id + ': ' + got.status + ', coverage ' + JSON.stringify(got.coverage)});
  noNewErrors(e0);
  seq.write();
});

// (g) two tabs
test('stale form: two tabs on one booking and on one profile; the second write is refused, reload recovers, nothing written twice', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('stale-two-tabs', 'Two tabs: a stale booking and a stale save are refused, Reload and review recovers, and nothing is written twice');
  const {me, x, s, reason} = await bookable({after: 3});
  const a = page;
  let m = mark(a);
  const hold = await holdOnProfile(a, {provider: x.provider.id, location: x.location.id, patient: me, plan: coverageOn(me, TODAY).plan_id, reason: reason.id, slot: s.slot});
  const questions = await intakeFor(x.provider.id);
  await answerIntake(a, questions);
  await seq.step(a, 'tab-1-form', 'Tab 1: hold ' + timeText(s.slot.start) + ' on ' + s.date + ' and fill the booking page', {since: m});
  const b = await newPage(new URL(a.url()).pathname + new URL(a.url()).search);
  await answerIntake(b, textOnly(questions));
  assert.equal(await bookBtn(b).isEnabled(), true);
  await seq.step(b, 'tab-2-form', 'Tab 2: the same booking page (same hold, same choices from the address) in a second tab', {since: 0});
  m = mark(a);
  await act(a, bookBtn(a));
  const bw = committed(a, m, 'appointments.book');
  await seq.step(a, 'tab-1-booked', 'Tab 1: Book this visit: booked', {since: m, readback: 'appointments.get ' + bw.result.appointment.id + ': booked'});
  let mb = mark(b);
  await act(b, bookBtn(b));
  const st = lastCall(b, mb, 'appointments.book');
  assert.equal(st.result.status, 'stale_version');
  assert.equal(st.args.hold_id, hold.hold_id);
  await conflictOf(b).waitFor();
  assert.equal((await bookedOn(hold.slot_id)).length, 1, 'still one appointment');
  await seq.step(b, 'tab-2-stale', 'Tab 2: Book this visit is refused (stale_version): “Changed elsewhere … Nothing was saved”', {since: mb,
    readback: 'appointments.list: 1 visit on ' + hold.slot_id});
  mb = mark(b);
  await act(b, conflictOf(b).getByRole('button', {name: 'Reload and review'}));
  const bookedBar = b.getByRole('alert').filter({hasText: 'This time has been booked'});
  await bookedBar.waitFor();
  assert.equal(await bookBtn(b).isDisabled(), true, 'no second booking is offered');
  const seeVisit = bookedBar.getByRole('link', {name: 'See the visit'});
  if (await seeVisit.count()) assert.match(await seeVisit.getAttribute('href'), new RegExp('^/appointments/' + esc(bw.result.appointment.id)));
  assert.equal((await bookedOn(hold.slot_id)).length, 1);
  assert.equal((await ok('notices.list', {appointment_id: bw.result.appointment.id})).notices.length, 1);
  await bookedBar.scrollIntoViewIfNeeded();
  await seq.step(b, 'tab-2-reloaded', 'Tab 2: Reload and review: the page reads the slot as booked, says so and disables Book', {since: mb, all: true,
    readback: 'appointments.list: still 1 visit on ' + hold.slot_id + '; notices.list: 1 notice'});

  // The same on one profile: tab 1 saves; tab 2's save is stale.
  H = await ok('household.get');
  const prov = (await ok('search', {zip: H.home_zip})).results.map(r => r.provider).find(p => !savedIds().includes(p.id));
  await visit(a, host.url, '/doctor/' + prov.id);
  await visit(b, host.url, '/doctor/' + prov.id);
  const saveIn = pg => pg.getByRole('dialog', {name: prov.display_name}).getByRole('button', {name: /^Saved?$/});
  m = mark(a);
  await act(a, saveIn(a));
  committed(a, m, 'saved.add');
  assert.equal(await saveIn(a).getAttribute('aria-pressed'), 'true');
  await seq.step(a, 'tab-1-saved', 'Tab 1: ' + prov.display_name + '’s profile, Save: saved', {since: m});
  mb = mark(b);
  await act(b, saveIn(b));
  assert.equal(lastCall(b, mb, 'saved.add').result.status, 'stale_version');
  await conflictOf(b).waitFor();
  await seq.step(b, 'tab-2-save-stale', 'Tab 2: Save on the same profile is refused (stale_version)', {since: mb});
  mb = mark(b);
  await act(b, conflictOf(b).getByRole('button', {name: 'Reload and review'}));
  assert.equal(await saveIn(b).getAttribute('aria-pressed'), 'true', 'after reloading, tab 2 shows Saved');
  const ids = (await ok('household.get')).saved_providers.map(p => p.id);
  assert.equal(ids.filter(i => i === prov.id).length, 1, 'saved once');
  await seq.step(b, 'tab-2-save-reloaded', 'Tab 2: Reload and review: the profile shows Saved; the provider is saved once', {since: mb, all: true,
    readback: 'household.get saved providers: ' + ids.join(', ')});
  await b.close();
  noNewErrors(e0);
  seq.write();
});

// (h) duplicate submit and retry
test('duplicate submit: a double click sends one booking; a lost reply is resent with the same request_id and Core answers duplicate', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('duplicate-retry', 'The same booking sent twice: one appointment');
  const one = await bookable({after: 1});
  const two = await bookable({after: 1, skip: [one.x.provider.id]}).catch(() => bookable({after: 4}));
  async function prepare({me, x, s, reason}) {
    const hold = await holdOnProfile(page, {provider: x.provider.id, location: x.location.id, patient: me, plan: coverageOn(me, TODAY).plan_id, reason: reason.id, slot: s.slot});
    await answerIntake(page, await intakeFor(x.provider.id));
    return hold;
  }
  // A double click.
  let m = mark(page);
  const h1 = await prepare(one);
  await seq.step(page, 'form', 'Hold a time and fill the booking page', {since: m});
  m = mark(page);
  await bookBtn(page).dblclick();
  await idle(page);
  const sent = callsSince(page, m).filter(c => c.name === 'visitwise.appointments.book');
  assert.equal(sent.length, 1, 'a double click sends one booking (the button is disabled while the first is in flight)');
  const appts1 = await bookedOn(h1.slot_id);
  assert.equal(appts1.length, 1);
  const used1 = await holdOf(h1.hold_id);
  assert.deepEqual([used1.status, used1.appointment_id], ['booked', appts1[0].id]);
  await seq.step(page, 'double-click', 'Double-click Book this visit: one request, one appointment', {since: m, readback: 'appointments.list: ' + appts1.length + ' visit on ' + h1.slot_id + '; ' + holdText(used1)});

  // A lost reply: the request reaches the App and commits, but the test drops the reply. The page's bridge resends the
  // same request once by itself; Core returns the stored receipt marked duplicate, and the page goes on quietly.
  m = mark(page);
  const h2 = await prepare(two);
  await seq.step(page, 'second-form', 'Hold another time and fill the booking page', {since: m});
  const attempts = [];
  let firstReply = null;
  const dropper = async route => {
    const body = route.request().postDataJSON();
    if (body.name !== 'visitwise.appointments.book') return route.continue();
    attempts.push(body.arguments.request_id);
    if (firstReply) return route.continue();
    const res = await route.fetch();
    firstReply = await res.json();
    return route.abort('connectionreset');
  };
  page.visitwise.allow = /ERR_CONNECTION_RESET|Failed to load resource/;
  await page.route('**/api/call', dropper);
  m = mark(page);
  try { await act(page, bookBtn(page)); } finally { await page.unroute('**/api/call', dropper); page.visitwise.allow = null; }
  assert.equal(attempts.length, 2, 'the bridge resent the booking once');
  assert.equal(attempts[0], attempts[1], 'with the same request_id');
  assert.equal(firstReply.status, 'committed', 'the first attempt committed in the App');
  const calls = callsSince(page, m).filter(c => c.name === 'visitwise.appointments.book');
  assert.equal(calls[0].failed, true);
  assert.deepEqual([calls[1].result.status, calls[1].result.duplicate, calls[1].result.appointment.id], ['committed', true, firstReply.appointment.id], 'Core returned the stored receipt');
  const url = new URL(page.url());
  assert.equal(url.pathname, '/appointments/' + firstReply.appointment.id, 'the page went on to the confirmation');
  assert.equal(url.searchParams.get('booked'), 'again');
  await page.getByRole('status').filter({hasText: 'nothing was booked twice'}).waitFor();
  assert.equal(await page.getByRole('alert').count(), 0, 'no error shown');
  const appts2 = await bookedOn(h2.slot_id);
  assert.equal(appts2.length, 1, 'one appointment');
  assert.equal((await ok('notices.list', {appointment_id: appts2[0].id})).notices.length, 1, 'one notice');
  const used2 = await holdOf(h2.hold_id);
  assert.deepEqual([used2.status, used2.appointment_id], ['booked', firstReply.appointment.id], 'the hold is used once, by the first request');
  await seq.step(page, 'retried', 'Book this visit while the test drops the first reply (the App had committed): the page resends the same request_id, Core answers ' +
    'duplicate: true with the stored receipt, and the confirmation opens without an error', {since: m, all: true, cut: true,
    readback: 'appointments.list: 1 visit on ' + h2.slot_id + ' (' + appts2[0].id + '); notices.list: 1 notice; ' + holdText(used2) + '; the dropped first reply: committed, version ' + vtext(firstReply.version)});
  seq.notes.push('Row ' + seq.rows.length + ': the first request reached the App and committed (version ' + vtext(firstReply.version) + ', appointment ' + firstReply.appointment.id +
    '). The test fetched that reply with `route.fetch()` and then aborted the page’s request, so the page saw a lost connection. The second request is the ' +
    'bridge’s own single resend with the same request_id (`' + attempts[0] + '`). The browser logs the aborted request as a console error; that one is expected.');
  noNewErrors(e0);
  seq.write();
});

// (i) navigation
test('navigation: reload, back/forward and a direct visit to every route return the same page; unknown ids show a not-found page; a released hold', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('navigation', 'Reload, back/forward and direct visits to every route; unknown ids');
  const p = await newPage();
  const {me, x, s} = await bookable({after: 1});
  const appts = (await ok('appointments.list', {when: 'upcoming'})).appointments;
  assert.ok(appts.length, 'the seed has upcoming visits');
  const hold = await holdOnProfile(p, {provider: x.provider.id, location: x.location.id, patient: me, plan: coverageOn(me, TODAY).plan_id, slot: s.slot});
  const bookPath = new URL(p.url()).pathname + new URL(p.url()).search;
  const routes = [
    ['home', '/'],
    ['results', '/search?specialty=' + PED + '&zip=' + H.home_zip + '&sort=distance&new=1'],
    ['provider', '/doctor/' + x.provider.id + '?day=' + s.date + '&loc=' + x.location.id],
    ['specialties', '/specialties'],
    ['specialty', '/specialties/' + PED],
    ['book', bookPath],
    ['appointments', '/appointments?tab=past'],
    ['appointment', '/appointments/' + appts[0].id]];
  const state = pg => pg.evaluate(() => ({path: location.pathname + location.search, title: document.title,
    h1: [...document.querySelectorAll('h1')].filter(h => !h.closest('[aria-hidden="true"]')).map(h => h.innerText.replace(/\s+/g, ' ').trim()),
    text: document.getElementById('page').innerText.replace(/\s+/g, ' ').slice(0, 6000)}));
  // Time until the router reports the page ready (body[data-ready], #page not busy), and the App calls it made.
  const ready = () => p.waitForFunction(() => document.body.dataset.ready === 'true' && document.getElementById('page') &&
    document.getElementById('page').getAttribute('aria-busy') === 'false', null, {timeout: 60000});
  const timed = async go => { const m0 = mark(p), t0 = Date.now(); await go(); await ready(); const ms = Date.now() - t0; await idle(p); const list = callsSince(p, m0); return {ms, calls: list.length, list}; };
  const seen = {}, loadTimes = [];
  for (const [name, r] of routes) {
    const first = await timed(() => p.goto(new URL(r, host.url).href));
    const s1 = await state(p);
    assert.equal(s1.path, r, name + ': the address stays');
    assert.equal(s1.h1.length, 1, name + ': one h1');
    const again = await timed(() => p.reload());
    assert.deepEqual(await state(p), s1, name + ': a reload returns the same page and state');
    seen[name] = s1;
    loadTimes.push({route: name, path: r.replace(/\?.*$/, '?…'), direct_visit_ms: first.ms, reload_ms: again.ms, api_calls: first.calls});
    await seq.step(p, 'direct-' + name, 'Direct visit to ' + r + ': “' + s1.h1[0] + '”, ready in ' + first.ms + ' ms after ' + first.calls + ' App call' + (first.calls === 1 ? '' : 's') +
      ' (all listed); a reload (ready in ' + again.ms + ' ms) shows the same page and state', {calls: first.list, all: true});
  }
  assert.equal((await bookedOn(hold.slot_id)).length, 0, 'visiting /book books nothing');
  const runsDir = process.env.VISITWISE_RUNS_DIR ? path.resolve(process.env.VISITWISE_RUNS_DIR) : path.join(EVIDENCE, '..', 'runs');
  fs.mkdirSync(runsDir, {recursive: true});
  fs.writeFileSync(path.join(runsDir, 'page-load-' + host.seed + '.json'), JSON.stringify({seed: process.env.VISITWISE_SEED_LABEL, viewport: VIEWPORT,
    measured: 'milliseconds from page.goto (or reload) until the router reports the page ready: body[data-ready=true] and #page aria-busy=false; api_calls counts the /api/call requests of the direct visit',
    node: process.version, routes: loadTimes}, null, 2) + '\n');

  // Deep links (a notice links to a route id and an object id): both forms replace the address with the canonical path.
  for (const link of ['/open?route_id=vw-appointments&object_id=' + encodeURIComponent(appts[0].id), '/appointments?object_id=' + encodeURIComponent(appts[0].id)]) {
    const mm = mark(p);
    await visit(p, host.url, link);
    assert.equal(new URL(p.url()).pathname + new URL(p.url()).search, '/appointments/' + appts[0].id, link + ' resolves to the appointment');
    assert.deepEqual((await state(p)).h1, seen.appointment.h1);
    await seq.step(p, 'deep-link-' + (link.startsWith('/open') ? 'open' : 'object-id'), 'Deep link ' + link + ': the address becomes /appointments/' + appts[0].id + ', the same visit page', {since: mm});
  }

  // Back and forward through links.
  let m = mark(p);
  await visit(p, host.url, '/');
  await act(p, p.getByRole('link', {name: 'All specialties, A to Z'}));
  assert.equal(new URL(p.url()).pathname, '/specialties');
  const label = (await ok('specialties.get', {specialty_id: PED})).specialty;
  await act(p, p.getByRole('region', {name: 'Specialties, A to Z'}).getByRole('link', {name: label.plural || label.label, exact: true}));
  assert.equal(new URL(p.url()).pathname, '/specialties/' + PED);
  await act(p, p.getByRole('link', {name: 'Search with more filters'}));
  assert.equal(new URL(p.url()).pathname, '/search');
  const resultsState = await state(p);
  await p.goBack(); await idle(p);
  assert.equal(new URL(p.url()).pathname, '/specialties/' + PED);
  assert.deepEqual((await state(p)).h1, seen.specialty.h1);
  await seq.step(p, 'back', 'Home → All specialties → ' + (label.plural || label.label) + ' → Search with more filters, then Back: the specialty page again', {since: m});
  m = mark(p);
  await p.goBack(); await idle(p);
  assert.equal(new URL(p.url()).pathname, '/specialties');
  await p.goForward(); await idle(p);
  await p.goForward(); await idle(p);
  assert.deepEqual(await state(p), resultsState, 'forward returns the same results');
  await seq.step(p, 'forward', 'Back again, then Forward twice: the same results page and state', {since: m, all: true});

  // Unknown ids and paths.
  const unknown = [['provider', '/doctor/prv-does-not-exist'], ['specialty', '/specialties/no-such-specialty'], ['appointment', '/appointments/appt-does-not-exist'],
    ['book', '/book/hold-does-not-exist'], ['path', '/no-such-page']];
  for (const [kind, r] of unknown) {
    const mm = mark(p);
    await visit(p, host.url, r);
    const st = await state(p);
    assert.equal(st.h1.length, 1, r + ': a page with one h1');
    assert.match(st.h1[0], /couldn.t find|not found/i, r + ': a not-found page, not the generic load error');
    assert.equal(await p.getByRole('button', {name: 'Try again'}).count(), 0, r + ': no Try again, since retrying cannot help');
    assert.ok(await p.getByRole('main').getByRole('link').count() >= 1, r + ': a link back');
    await seq.step(p, 'unknown-' + kind, 'Direct visit to ' + r + ': “' + st.h1[0] + '”', {since: mm});
  }

  // Let the held time go, then come back to its booking page with Back: the page says the time was let go.
  m = mark(p);
  await visit(p, host.url, bookPath);
  await act(p, p.getByRole('button', {name: 'Let this time go'}));
  const rel = committed(p, m, 'slots.release');
  assert.equal(rel.args.hold_id, hold.hold_id);
  assert.equal(new URL(p.url()).pathname, '/doctor/' + x.provider.id, 'back to the profile');
  const released = await holdOf(hold.hold_id);
  assert.equal(released.status, 'released');
  assert.equal(await slotState(hold.slot_id), 'open', 'a released time is open again');
  await seq.step(p, 'released', 'On the booking page, Let this time go: the hold is released and the profile opens again', {since: m,
    readback: holdText(released) + '; providers.availability: ' + hold.slot_id + ' reads open'});
  m = mark(p);
  await p.goBack(); await idle(p);
  assert.equal(new URL(p.url()).pathname, '/book/' + hold.hold_id);
  const relBar = alertFor(p, 'released');
  await relBar.waitFor();
  assert.match(await relBar.innerText(), /You let this time go/);
  assert.equal(await bookBtn(p).isDisabled(), true, 'a released hold cannot be booked');
  assert.ok(await relBar.getByRole('button', {name: 'Hold it again'}).isVisible(), 'the open time can be held again');
  await relBar.scrollIntoViewIfNeeded();
  await seq.step(p, 'released-back', 'Back: the booking page reads the hold (holds.get: released), says the time was let go, disables Book and offers Hold it again', {since: m, all: true});
  await p.close();
  noNewErrors(e0);
  seq.write();
});

// (j) independent update
test('independent update: Infra opens and closes slots and an Agent saves a provider while the page is open; the page shows them on its next read', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('independent-update', 'Changes made elsewhere: slot.opened, slot.closed and an MCP write appear when the page reads again');
  const found = await ok('search', {zip: H.home_zip});
  let prov = null, empty = null, busy = null;
  for (const x of found.results.filter(r => !savedIds().includes(r.provider.id))) {
    const days = await openDays(x.provider.id, x.location.id);
    empty = days.find(d => d.date > TODAY && d.open.length === 0);
    busy = days.find(d => d.date > TODAY && d.open.length >= 2);
    if (empty && busy) { prov = x; break; }
  }
  assert.ok(prov, 'a provider with a day without openings and a day with some');
  const type = (await ok('providers.get', {provider_id: prov.provider.id})).provider.visit_types.includes('in_person') ? 'in_person' : 'video';
  let m = mark(page);
  await visit(page, host.url, '/doctor/' + prov.provider.id + '?loc=' + prov.location.id);
  const labelOf = async d => (await gridLabels(bookCard(page))).find(l => l.startsWith(dayLabel(d) + ':'));
  assert.equal(await labelOf(empty.date), dayLabel(empty.date) + ': no open slots');
  await seq.step(page, 'before', prov.provider.display_name + '’s profile: ' + empty.date + ' has no open times, ' + busy.date + ' has ' + busy.open.length, {since: m});

  const now = await clock();
  const start = empty.date + 'T10:00:00' + now.slice(-6);
  const slotId = 'slot:' + prov.provider.id + ':' + prov.location.id + ':' + type + ':' + empty.date.replace(/-/g, '') + 'T1000';
  const opened = await host.applyEvent({event_id: 'evt-gui-open-' + empty.date, at: await soon(), operation: 'visitwise.slot.opened',
    payload: {slot_id: slotId, provider_id: prov.provider.id, location_id: prov.location.id, start, visit_type: type}});
  assert.equal(opened.status, 'committed', JSON.stringify(opened).slice(0, 300));
  assert.equal(await slotState(slotId), 'open');
  seq.note('Infra applies visitwise.slot.opened: ' + slotId, {name: 'env.apply_event', args: JSON.stringify({slot_id: slotId, start, visit_type: type}), record: 'event evt-gui-open-' + empty.date,
    receipt: opened.status + ', version ' + vtext(opened.version), readback: 'providers.availability: ' + slotId + ' open'});
  assert.equal(await labelOf(empty.date), dayLabel(empty.date) + ': no open slots', 'the open page does not change by itself');
  await seq.step(page, 'not-yet', 'Right after the event the open page still shows the grid it read (the GUI reads when it renders; nothing is pushed to it)', {calls: []});
  m = mark(page);
  await page.reload();
  await idle(page);
  assert.equal(await labelOf(empty.date), dayLabel(empty.date) + ': 1 open slot');
  await act(page, dayCell(bookCard(page), empty.date));
  assert.ok(await bookCard(page).getByRole('button', {name: timeRe(start)}).isVisible(), 'the new 10:00 time is offered');
  await seq.step(page, 'opened', 'Reload and pick ' + empty.date + ': the new 10:00 time is there', {since: m});

  const closing = busy.open[0];
  const closed = await host.applyEvent({event_id: 'evt-gui-close-' + busy.date, at: await soon(), operation: 'visitwise.slot.closed', payload: {slot_id: closing.slot_id, reason: 'blocked'}});
  assert.equal(closed.status, 'committed');
  seq.note('Infra applies visitwise.slot.closed (blocked): ' + closing.slot_id, {name: 'env.apply_event', args: JSON.stringify({slot_id: closing.slot_id, reason: 'blocked'}),
    record: 'event evt-gui-close-' + busy.date, receipt: closed.status + ', version ' + vtext(closed.version), readback: 'providers.availability: ' + closing.slot_id + ' ' + await slotState(closing.slot_id)});
  m = mark(page);
  await act(page, dayCell(bookCard(page), busy.date));
  assert.equal(await labelOf(busy.date), dayLabel(busy.date) + ': ' + openCount(busy.open.length - 1));
  assert.equal(await bookCard(page).getByRole('button', {name: timeRe(closing.start)}).count(), 0, 'the closed time is gone');
  await seq.step(page, 'closed', 'Pick ' + busy.date + ' (the page reads again): ' + (busy.open.length - 1) + ' open times; ' + timeText(closing.start) + ' is gone', {since: m});

  const before = await ok('household.get');
  const saved = await call('saved.add', {provider_id: prov.provider.id, request_id: 'gui-mcp-save-' + prov.provider.id, expected_version: before.version});
  assert.equal(saved.status, 'committed', JSON.stringify(saved).slice(0, 300));
  seq.note('A separate Agent MCP connection saves the provider', {name: 'visitwise.saved.add', args: JSON.stringify({provider_id: prov.provider.id}),
    record: 'saved ' + prov.provider.id + ' = ' + saved.saved, receipt: 'committed, version ' + vtext(saved.version) + ', request_id gui-mcp-save-' + prov.provider.id});
  m = mark(page);
  await page.reload();
  await idle(page);
  assert.equal(await page.getByRole('dialog', {name: prov.provider.display_name}).getByRole('button', {name: 'Saved', exact: true}).getAttribute('aria-pressed'), 'true');
  await seq.step(page, 'mcp-saved', 'Reload: the profile shows Saved', {since: m});
  noNewErrors(e0);
  seq.write();
});

// (k) error codes
test('error codes: each booking error has its own message; the App’s real replies by clicks, or through the bridge where the GUI guards against it', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('error-codes', 'Booking errors: what the page shows for each, with the App’s real replies');
  // not_accepting_new_patients, by real clicks: a provider not taking new patients, for a patient new to the practice.
  let pick = null;
  const all = await ok('search', {zip: H.home_zip, radius_miles: 25});
  const pool = [...all.results];
  for (let pg = 2; pg <= Math.min(all.page_count, 4); pg++) pool.push(...(await ok('search', {zip: H.home_zip, radius_miles: 25, page: pg})).results);
  outer: for (const x of pool.filter(y => y.accepting_new === false)) {
    for (const patient of H.patients) {
      const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: patient.id});
      if (g.patient_status !== 'new') continue;
      const s = await pickSlot(x.provider.id, x.location.id, {after: 1, visitType: 'in_person'});
      const reason = g.visit_reasons.find(v => v.new_patient_ok && fitsAge(v, patient, s ? s.date : TODAY));
      if (s && reason) { pick = {x, patient, s, reason, practice: g.practice.name}; break outer; }
    }
  }
  // A seed may list no clinician who is not taking new patients (the v2 dev seed: all 25 are), and no scenario event
  // changes that; then the case is noted, and a business test covers the App's reply.
  let m = mark(page);
  if (!pick) seq.notes.push('`not_accepting_new_patients` needs a clinician who is not taking new patients; every clinician on this seed takes new patients, so the case is not shown here. The business test “book: not_accepting_new_patients for a new patient; a returning patient may still book” (`apps/visitwise/tests/workflows/booking.cjs`) covers the App’s reply.');
  else {
  const cov0 = coverageOn(pick.patient, pick.s.date);
  await holdOnProfile(page, {provider: pick.x.provider.id, location: pick.x.location.id, patient: pick.patient, plan: cov0 && cov0.plan_id, selfPay: !cov0, reason: pick.reason.id, slot: pick.s.slot});
  await answerIntake(page, await intakeFor(pick.x.provider.id));
  assert.ok(await page.getByText(/not taking new patients/).first().isVisible(), 'the page warns before booking');
  await seq.step(page, 'new-patient-form', pick.patient.first_name + ' is new to ' + pick.practice + ', where ' + pick.x.provider.display_name + ' is not taking new patients: the booking page says so', {since: m});
  m = mark(page);
  await act(page, bookBtn(page));
  assert.equal(lastCall(page, m, 'appointments.book').result.status, 'not_accepting_new_patients');
  const na = alertFor(page, 'not_accepting_new_patients');
  await na.waitFor();
  assert.match(await na.innerText(), new RegExp('not taking new patients on .*' + esc(pick.patient.first_name)));
  assert.ok(await na.getByRole('link', {name: 'Back to the profile'}).isVisible());
  await seq.step(page, 'not-accepting', 'Book this visit: the App answers not_accepting_new_patients; the page names the date and the patient and links back to the profile', {since: m});
  }

  // The cases the GUI guards against, on a live hold of the account holder.
  const {me, x, s, g, reason} = await bookable({after: 2});
  m = mark(page);
  const hold = await holdOnProfile(page, {provider: x.provider.id, location: x.location.id, patient: me, plan: coverageOn(me, TODAY).plan_id, reason: reason.id, slot: s.slot});
  const questions = await intakeFor(x.provider.id);
  const required = questions.filter(q => q.required);
  await answerIntake(page, questions, {skipRequired: true});
  const why = page.getByText(/^To book, still answer/);
  if (required.length) {
    assert.equal(await bookBtn(page).isDisabled(), true, 'Book is disabled while a required answer is missing');
    await why.waitFor();
    await page.getByRole('region', {name: 'Review and book'}).scrollIntoViewIfNeeded();
    await seq.step(page, 'intake-guard', 'Leave the required questions unanswered: Book this visit stays disabled and says why (“' + (await why.innerText()) + '”)', {since: m});
  }
  const full = Object.fromEntries(required.map(q => [q.id, q.kind === 'yes_no' ? false : q.kind === 'choice' ? q.options[0] : 'None']));
  const base = {hold_id: hold.hold_id, patient_id: me.id, visit_reason_id: reason.id, coverage_id: coverageOn(me, s.date).id, intake_answers: full};
  const reasonsAll = (await ok('specialties.list')).visit_reasons;
  const notOffered = reasonsAll.find(v => !g.visit_reasons.some(y => y.id === v.id));
  const guarded = [];
  if (required.length) guarded.push(['intake_required', {...base, intake_answers: {}}, 'Book stays disabled until every required question is answered']);
  const yesNo = questions.find(q => q.kind === 'yes_no');
  guarded.push(['invalid_intake_answer', {...base, intake_answers: {...full, ...(yesNo ? {[yesNo.id]: 'maybe'} : {'q-not-on-the-form': true})}},
    'the page sends only the practice’s own questions, each from a typed control']);
  if (notOffered) guarded.push(['invalid_visit_reason', {...base, visit_reason_id: notOffered.id}, 'the reason list holds only the reasons this clinician offers this patient']);
  // A patient with a plan that is not active on the visit date, who can book this provider.
  for (const p of H.patients) {
    const inactive = (p.coverages || []).find(cv => !within(cv, s.date));
    if (!inactive) continue;
    const gp = await ok('providers.get', {provider_id: x.provider.id, patient_id: p.id});
    const rp = reasonFor(gp, p, s.date);
    if (!rp || (gp.patient_status === 'new' && !gp.provider.accepting_new_today)) continue;
    guarded.push(['coverage_inactive', {...base, patient_id: p.id, visit_reason_id: rp.id, coverage_id: inactive.id}, 'a plan not active on the visit date is a disabled choice']);
    break;
  }
  const uncovered = H.patients.find(p => !coverageOn(p, s.date));
  if (uncovered) {
    const gp = await ok('providers.get', {provider_id: x.provider.id, patient_id: uncovered.id});
    const rp = reasonFor(gp, uncovered, s.date);
    if (rp) { const args = {...base, patient_id: uncovered.id, visit_reason_id: rp.id}; delete args.coverage_id; guarded.push(['coverage_required', args, 'a patient with no plan on that date can only choose self-pay']); }
  }
  if (!guarded.some(gd => gd[0] === 'coverage_required')) seq.notes.push('`coverage_required` needs a patient with no plan on the visit date; this seed has none, so only its wording is shown (the “shown-coverage-required” row). The business test “book: coverage_required when the patient has no plan on the visit date” (`apps/visitwise/tests/workflows/booking.cjs`) covers the App’s reply.');
  const real = [];
  for (const [code, args, guard] of guarded) {
    const {reply, since} = await viaBridge(page, 'appointments.book', args);
    assert.equal(reply.status, code, code + ': ' + JSON.stringify(reply));
    real.push(code);
    await seq.step(page, 'real-' + code.replace(/_/g, '-'), 'Guarded in GUI; App reply via bridge: ' + guard + ', so the test sends this booking through the page’s bridge, and the App answers ' + code, {since, viaBridge: true});
  }
  assert.equal((await bookedOn(hold.slot_id)).length, 0, 'none of them booked');

  // How the page words each code: the test answers the Book click itself (page.route) with that code.
  await answerIntake(page, required);
  assert.equal(await bookBtn(page).isEnabled(), true);
  const version = (await host.infra.call('env.snapshot')).version;
  const shown = {};
  for (const code of ['not_accepting_new_patients', 'coverage_required', 'coverage_inactive', 'invalid_visit_reason', 'intake_required', 'invalid_intake_answer']) {
    let hit = false;
    const handler = async route => {
      const body = route.request().postDataJSON();
      if (body.name !== 'visitwise.appointments.book' || hit) return route.continue();
      hit = true;
      await route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: code, message: 'Injected ' + code + ' for the GUI test.',
        applied: false, version, injected_by_test: true})});
    };
    m = mark(page);
    await page.route('**/api/call', handler);
    try { await act(page, bookBtn(page)); } finally { await page.unroute('**/api/call', handler); }
    assert.ok(hit, code + ' injected');
    const box = alertFor(page, code);
    await box.waitFor();
    const text = (await box.innerText()).replace(/\s+/g, ' ').trim();
    assert.ok(text.length > 30 && !/Something went wrong/.test(text), code + ': a specific message: ' + text);
    shown[code] = text;
    await box.scrollIntoViewIfNeeded();
    await seq.step(page, 'shown-' + code.replace(/_/g, '-'), 'Book this visit, answered by the test with ' + code + ' to show the page’s wording for it: “' + text + '”', {since: m});
  }
  assert.equal(new Set(Object.values(shown)).size, Object.keys(shown).length, 'every code has its own message');
  assert.equal((await bookedOn(hold.slot_id)).length, 0);
  seq.write('The App’s real replies: ' + (pick ? '`not_accepting_new_patients` by real clicks (row 2), and ' : '') + real.map(cd => '`' + cd + '`').join(', ') +
    ' through the page’s bridge. The other App errors have real replies in their own sequences: `slot_unavailable` (slot-taken), `hold_expired` ' +
    '(hold-expired), `out_of_network` (out-of-network-self-pay), `stale_version` (stale-two-tabs) and `duplicate` (duplicate-retry). Rows whose receipt reads ' +
    '“response injected by the test” only check how the page words each code: ' + Object.keys(shown).map(cd => '`' + cd + '`').join(', ') + '.');
  noNewErrors(e0);
});

// (m) search and availability refusals: the ones a page can meet (an address with an unknown plan, a range over 14
// days or an unknown clinician), shown with the App's reply; the availability refusals no page sends, read through MCP.
test('refusals: an unknown plan and a range over 14 days in the address, an unknown clinician; the availability refusals no page sends, through MCP', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('refusals', 'Search and availability refusals: what the page shows and the App’s reply; nothing is written');
  const version = async () => (await host.snapshot()).version;
  // The page's words, one line per block: its heading / why / the ways on.
  const shown = async () => (await page.getByRole('main').innerText()).split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' / ').slice(0, 260);
  // The router names the kind of page on body[data-route]; a refusal page keeps the App's code in data-code.
  const marks = async () => [await page.evaluate(() => document.body.dataset.route),
    await page.getByRole('main').locator('[data-code]').first().getAttribute('data-code')];
  // A refusal page offers ways on, never a Try again that would ask the App the same again.
  const noRetry = async () => assert.equal(await page.getByRole('button', {name: 'Try again'}).count(), 0, 'no Try again');
  const refusal = r => r.status + ': “' + r.message + '”, applied ' + r.applied;
  const zip = H.home_zip, to15 = addDays(TODAY, 14);

  // 1. search: a plan id no plan has, from an address (an old link, a typed URL).
  let v0 = await version();
  let m = mark(page);
  await visit(page, host.url, '/search?specialty=' + PED + '&zip=' + zip + '&plan=no-such-plan');
  let c = lastCall(page, m, 'search');
  assert.deepEqual([c.args.plan_id, c.result.status], ['no-such-plan', 'not_found'], JSON.stringify(c.result).slice(0, 300));
  assert.equal(await page.getByRole('region', {name: 'Providers'}).getByRole('article').count(), 0, 'no result rows');
  assert.equal(await page.getByRole('heading', {level: 1}).count(), 1);
  assert.match(await page.getByRole('heading', {level: 1}).innerText(), /couldn.t find that plan/i);
  assert.deepEqual(await marks(), ['refused', 'not_found']);
  await noRetry();
  assert.equal(await page.getByRole('main').getByRole('link', {name: 'Search without a plan'}).count(), 1, 'a way on without the plan');
  let agent = await call('search', {specialty_id: PED, zip, plan_id: 'no-such-plan'});
  assert.deepEqual([agent.status, agent.applied], ['not_found', false]);
  assert.equal(vtext(await version()), vtext(v0), 'nothing written');
  await seq.step(page, 'unknown-plan', 'Direct visit to /search?specialty=' + PED + '&zip=' + zip + '&plan=no-such-plan (no plan has that id): a refusal page (data-code not_found, no Try again) shows “' + await shown() + '”', {since: m, all: true,
    readback: 'search (Agent) {plan_id: "no-such-plan"}: ' + refusal(agent) + '; run version still ' + vtext(v0)});

  // 2. search: a range of 15 days, from an address.
  v0 = await version();
  m = mark(page);
  await visit(page, host.url, '/search?specialty=' + PED + '&zip=' + zip + '&from=' + TODAY + '&to=' + to15);
  c = lastCall(page, m, 'search');
  assert.deepEqual([c.args.date_from, c.args.date_to, c.result.status], [TODAY, to15, 'invalid_date_range'], JSON.stringify(c.result).slice(0, 300));
  assert.equal(await page.getByRole('region', {name: 'Providers'}).getByRole('article').count(), 0, 'no result rows');
  assert.deepEqual(await marks(), ['refused', 'invalid_date_range']);
  await noRetry();
  assert.equal(await page.getByRole('main').getByRole('link', {name: 'Search the two weeks from today'}).count(), 1, 'a way on with a range the App searches');
  agent = await call('search', {specialty_id: PED, zip, date_from: TODAY, date_to: to15});
  assert.deepEqual([agent.status, agent.applied], ['invalid_date_range', false]);
  const fourteen = await ok('search', {specialty_id: PED, zip, date_from: TODAY, date_to: addDays(TODAY, 13)});
  assert.equal(vtext(await version()), vtext(v0), 'nothing written');
  await seq.step(page, 'search-15-days', 'Direct visit to a results address from ' + TODAY + ' to ' + to15 + ' (15 days): a refusal page (data-code invalid_date_range, no Try again) shows “' + await shown() + '”', {since: m, all: true,
    readback: 'search (Agent) ' + TODAY + '..' + to15 + ': ' + refusal(agent) + '; ' + TODAY + '..' + addDays(TODAY, 13) + ' (14 days): ok, ' + fourteen.total + ' providers; run version still ' + vtext(v0)});

  // 3. an unknown clinician: the page reads providers.get (not_found) and asks for no availability; the App's own
  // providers.availability refusal for that id is read through MCP.
  v0 = await version();
  m = mark(page);
  await visit(page, host.url, '/doctor/prv-does-not-exist');
  c = lastCall(page, m, 'providers.get');
  assert.equal(c.result.status, 'not_found');
  assert.equal(callsSince(page, m).filter(x => x.name === 'visitwise.providers.availability').length, 0, 'the page asks for no availability of an unknown clinician');
  assert.match(await page.getByRole('heading', {level: 1}).innerText(), /couldn.t find that clinician/i);
  assert.deepEqual(await marks(), ['not-found', 'not_found']);
  await noRetry();
  agent = await call('providers.availability', {provider_id: 'prv-does-not-exist'});
  assert.deepEqual([agent.status, agent.applied], ['not_found', false]);
  assert.equal(vtext(await version()), vtext(v0), 'nothing written');
  await seq.step(page, 'unknown-provider', 'Direct visit to /doctor/prv-does-not-exist: a not-found page (data-code not_found, no Try again) shows “' + await shown() + '” and asks for no availability', {since: m, all: true,
    readback: 'providers.availability (Agent) {provider_id: "prv-does-not-exist"}: ' + refusal(agent) + '; run version still ' + vtext(v0)});

  // 4. availability over 15 days: the profile always asks for 14, even when its address says more, so only MCP can
  // send the longer range.
  const someone = (await ok('search', {specialty_id: PED, zip})).results[0];
  v0 = await version();
  m = mark(page);
  await visit(page, host.url, '/doctor/' + encodeURIComponent(someone.provider.id) + '?from=' + TODAY + '&to=' + to15);
  c = lastCall(page, m, 'providers.availability');
  assert.deepEqual([c.args.date_from, c.args.date_to, c.result.status], [TODAY, addDays(TODAY, 13), 'ok'], 'the profile asks for 14 days');
  await bookCard(page).scrollIntoViewIfNeeded();
  await seq.step(page, 'availability-14-days', 'Direct visit to ' + someone.provider.display_name + '’s profile with from=' + TODAY + '&to=' + to15 + ' in the address: the page asks for ' +
    TODAY + '..' + addDays(TODAY, 13) + ' (14 days) and shows the two weeks', {since: m});
  agent = await call('providers.availability', {provider_id: someone.provider.id, location_id: someone.location.id, date_from: TODAY, date_to: to15});
  assert.deepEqual([agent.status, agent.applied], ['invalid_date_range', false]);
  assert.equal(vtext(await version()), vtext(v0), 'nothing written');
  seq.note('MCP only (no page sends it): the Agent asks for ' + someone.provider.id + '’s availability over 15 days', {name: 'visitwise.providers.availability',
    args: JSON.stringify({provider_id: someone.provider.id, location_id: someone.location.id, date_from: TODAY, date_to: to15}), receipt: refusal(agent),
    readback: 'run version still ' + vtext(v0)});

  noNewErrors(e0);
  seq.write('Covered elsewhere as well. The provider who stops taking a household plan (the approved error case, staged with `visitwise.provider.plan_dropped`) is shown in the search sequence (rows “plan-dropped-search”, “example-absent” and “visit-network-note”). ' +
    '**MCP and business tests only**: `providers.availability` answering `not_found` or `invalid_date_range`, because no page sends those requests ' +
    '(rows 3 to 5 show why; the Agent replies are in their readback). Business tests: `apps/visitwise/tests/workflows/availability.cjs`, test ' +
    '“availability: not_found and invalid_date_range write nothing”; `apps/visitwise/tests/workflows/search.cjs`, tests “search: a provider who stopped taking the plan last month ' +
    'is absent; unknown ids are not_found” and “search: invalid_date_range for reversed or longer-than-14-day ranges; 14 days is allowed”. Both files run with ' +
    '`npm test` (`tests/business.test.cjs`).');
});

// (l) saved providers
test('saved providers: save from a profile, see it in the saved list and on the home page, remove it', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('saved', 'Saved providers: save from a profile, see it in the list, remove it');
  const prov = (await ok('search', {zip: H.home_zip})).results.map(x => x.provider).find(p => !savedIds().includes(p.id));
  let m = mark(page);
  await visit(page, host.url, '/doctor/' + prov.id);
  const save = () => page.getByRole('dialog', {name: prov.display_name}).getByRole('button', {name: /^Saved?$/});
  assert.equal(await save().getAttribute('aria-pressed'), 'false');
  await seq.step(page, 'profile', prov.display_name + '’s profile: not saved', {since: m});
  m = mark(page);
  await act(page, save());
  const w = committed(page, m, 'saved.add');
  assert.equal(w.args.provider_id, prov.id);
  let hh = await ok('household.get');
  assert.ok(hh.saved_providers.some(x => x.id === prov.id));
  assert.equal((await save().innerText()).trim(), 'Saved');
  assert.equal(await save().getAttribute('aria-pressed'), 'true');
  await seq.step(page, 'saved', 'Save: the button reads Saved', {since: m, readback: 'household.get saved: ' + hh.saved_providers.map(x => x.id).join(', ')});
  m = mark(page);
  await visit(page, host.url, '/appointments');
  await act(page, page.getByRole('button', {name: holder().first_name}));
  await act(page, page.getByRole('menuitem', {name: 'Saved providers'}));
  assert.equal(new URL(page.url()).search, '?tab=saved');
  const names = await page.getByRole('main').getByRole('article').evaluateAll(els => els.map(e => (e.querySelector('a[href^="/doctor/"]') || {}).textContent));
  assert.deepEqual(names, hh.saved_providers.map(x => x.display_name), 'the saved list is the household’s');
  await seq.step(page, 'list', 'Account menu → Saved providers: ' + names.length + ' saved clinicians, ' + prov.display_name + ' among them', {since: m});
  m = mark(page);
  await act(page, page.getByRole('button', {name: 'Remove ' + prov.display_name}));
  committed(page, m, 'saved.remove');
  hh = await ok('household.get');
  assert.ok(!hh.saved_providers.some(x => x.id === prov.id));
  assert.equal(await page.getByRole('main').getByRole('link', {name: prov.display_name, exact: true}).count(), 0);
  await seq.step(page, 'removed', 'Remove ' + prov.display_name + ' (its heart button): gone from the list', {since: m, readback: 'household.get saved: ' + hh.saved_providers.map(x => x.id).join(', ')});
  m = mark(page);
  await visit(page, host.url, '/');
  if (hh.saved_providers.length) {
    await page.getByRole('heading', {name: 'Saved clinicians'}).scrollIntoViewIfNeeded();
    for (const p of hh.saved_providers.slice(0, 6)) assert.ok(await page.getByRole('link', {name: new RegExp('^' + esc(p.display_name))}).count() >= 1, p.id + ' on the home page');
  }
  await seq.step(page, 'home', 'The home page’s Saved clinicians row shows the same list', {since: m});
  noNewErrors(e0);
  seq.write();
});

// ---------- page details from the 12-21 review ----------
// The phone width, the link footer, the specialty directory and rows, the pager, the history wording, the language
// filter, the photos and the seeds. Each test picks its records by querying the App.

// Names compared as the App sorts them: accents dropped, lower case.
const fold = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// The specialties the App lists, most clinicians first, the pediatric one first when the seed has clinicians in it
// (the reference pages are for pediatricians).
async function specialtiesByCount() {
  const list = (await ok('specialties.list')).specialties;
  return list.slice().sort((a, b) => ((b.id === PED && b.provider_count > 0) - (a.id === PED && a.provider_count > 0)) ||
    (b.provider_count || 0) - (a.provider_count || 0) || (a.id < b.id ? -1 : 1));
}
// Controls whose box passes the window's right edge outside a box that scrolls sideways: on a phone they can only be
// reached by scrolling the whole page sideways.
const outOfReach = p => p.evaluate(() => {
  const W = innerWidth, out = [];
  for (const el of document.querySelectorAll('a[href], button, input, select, textarea, [role="link"], [role="button"], [role="menuitem"], [role="tab"]')) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || el.closest('[hidden], [inert], [aria-hidden="true"]')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    let scroller = false;
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (/auto|scroll/.test(s.overflowX) && a.scrollWidth > a.clientWidth + 1) { scroller = true; break; }
    }
    if (!scroller && r.right > W + 1) out.push((el.getAttribute('aria-label') || el.innerText || el.value || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40) + ' (to x ' + Math.round(r.right) + ')');
  }
  return out;
});

test('phone width (390 × 844): every page fits the window, no text is cut off, every control is in reach, and the header menu opens the site’s pages', async () => {
  await fresh();
  const e0 = errorsMark();
  const zip = H.home_zip, spec = (await specialtiesByCount())[0].id, me = holder(), cov = coverageOn(me, TODAY);
  const found = await ok('search', {specialty_id: spec, zip});
  assert.ok(found.results.length, 'the seed lists ' + spec + ' near ' + zip);
  const row = found.results[0];
  const appts = (await ok('appointments.list', {when: 'all'})).appointments;
  const appt = appts.slice().sort((a, b) => (b.history || []).length - (a.history || []).length)[0];
  // The booking page needs an active hold: held on a wide page with real clicks.
  const b = await bookable({after: 2});
  const wide = await newPage();
  await holdOnProfile(wide, {provider: b.x.provider.id, location: b.x.location.id, patient: b.me, plan: b.cov.plan_id, reason: b.reason.id, slot: b.s.slot});
  const bookPath = new URL(wide.url()).pathname + new URL(wide.url()).search;
  await wide.close();

  const seq = new Sequence('phone-width', 'Phone width: every page at 390 × 844', {viewport: PHONE,
    intro: 'Each page is a direct visit in a 390 × 844 window. The check (`evidence/layout/page-width.js`, through `tests/browser/support/width.cjs`) ' +
      'measures how wide the page is laid out, the texts that run past the window and the texts a box cuts off at its edge; a box that scrolls ' +
      'sideways on its own (a carousel, a chip row) is left out. A control whose box passes the window, outside such a box, is out of reach. ' +
      'The screenshots show the first screen of each page.'});
  const pp = await newPage();
  await pp.setViewportSize(PHONE);
  const routes = [
    ['home', 'Home', '/'],
    ['results', 'Results', '/search?specialty=' + encodeURIComponent(spec) + '&zip=' + zip],
    ['results-plan', 'Results for the account holder’s plan', '/search?zip=' + zip + '&plan=' + encodeURIComponent(cov.plan_id) + '&patient=' + encodeURIComponent(me.id)],
    ['profile', 'Provider profile', '/doctor/' + encodeURIComponent(row.provider.id)],
    ['profile-office', 'Provider profile from a result row, with its office', '/doctor/' + encodeURIComponent(row.provider.id) + '?loc=' + encodeURIComponent(row.location.id)],
    ['specialties', 'Specialties, A to Z', '/specialties'],
    ['specialty', 'Specialty page', '/specialties/' + encodeURIComponent(spec)],
    ['booking', 'Booking page, on an active hold', bookPath],
    ['appointments', 'Appointments, upcoming', '/appointments'],
    ['appointments-past', 'Appointments, past', '/appointments?tab=past'],
    ['saved', 'Saved clinicians', '/appointments?tab=saved'],
    ['appointment', 'A visit, with its history', '/appointments/' + encodeURIComponent(appt.id)],
    ['not-found', 'Not found', '/no-such-page'],
    ['unknown-clinician', 'Unknown clinician', '/doctor/prv-does-not-exist']
  ];
  const problems = [], facts = {};
  for (const [slug, label, route] of routes) {
    const m = mark(pp);
    await visit(pp, host.url, route);
    await pp.evaluate(() => document.fonts.ready.then(() => true));
    const f = await widthFacts(pp);
    const reach = await outOfReach(pp);
    facts[route] = {laid_out: f.page.laid_out, beyond_window: f.beyond_window, cut: f.cut, out_of_reach: reach.length};
    problems.push(...widthProblems(label + ' (' + route + ')', f));
    if (reach.length) problems.push(label + ' (' + route + '): ' + reach.length + ' control(s) out of reach, e.g. ' + reach.slice(0, 4).join('; '));
    await seq.step(pp, slug, label + ' (' + route + '): laid out ' + f.page.laid_out + ' px wide; ' + f.beyond_window + ' texts past the window, ' + f.cut +
      ' cut off, ' + reach.length + ' controls out of reach', {since: m});
  }

  // The header's links fold into one menu button, on the site frame (home) and on the app frame (results).
  for (const [frame, route] of [['site', '/'], ['app', '/search?specialty=' + encodeURIComponent(spec) + '&zip=' + zip]]) {
    await visit(pp, host.url, route);
    const bar = pp.getByRole('banner');
    const menuBtn = bar.getByRole('button', {name: 'Menu', exact: true});
    if (!(await menuBtn.isVisible())) { problems.push('the ' + frame + ' header has no Menu button at 390 px'); continue; }
    const m = mark(pp);
    await act(pp, menuBtn);
    assert.equal(await menuBtn.getAttribute('aria-expanded'), 'true', frame + ' header: the menu is open');
    const menu = bar.getByRole('menu');
    const items = await menu.getByRole('menuitem').evaluateAll(els => els.map(e => ({name: e.innerText.replace(/\s+/g, ' ').trim(), href: e.getAttribute('href') || ''})));
    assert.ok(items.some(i => i.href === '/specialties') && items.some(i => i.href.startsWith('/appointments')),
      frame + ' header: the menu opens the specialties and the appointments: ' + JSON.stringify(items));
    const box = await menu.boundingBox();
    assert.ok(box && box.x >= -1 && box.x + box.width <= PHONE.width + 1, frame + ' header: the open menu fits the window: ' + JSON.stringify(box));
    await seq.step(pp, 'menu-' + frame, 'The ' + frame + ' header’s Menu button, opened: ' + items.map(i => i.name).join(', '), {since: m});
    await act(pp, menu.getByRole('menuitem').and(pp.locator('[href="/specialties"]')).first());
    assert.equal(new URL(pp.url()).pathname, '/specialties', frame + ' header: the menu item opens the page');
  }
  seq.write();
  const runsDir = process.env.VISITWISE_RUNS_DIR ? path.resolve(process.env.VISITWISE_RUNS_DIR) : path.join(EVIDENCE, '..', 'runs');
  fs.mkdirSync(runsDir, {recursive: true});
  fs.writeFileSync(path.join(runsDir, 'phone-width-' + host.seed + '.json'), JSON.stringify({seed: process.env.VISITWISE_SEED_LABEL, viewport: PHONE,
    note: 'Per route: the laid-out width (px), texts past the window, texts cut off at a box edge, controls out of reach (evidence/layout/page-width.js).', routes: facts}, null, 1) + '\n');
  assert.deepEqual(problems, [], 'every page fits a 390 px window');
  noNewErrors(e0);
});

test('link footer: every page ends with the site’s links; each opens a Visitwise page, and the links this version does not have say why they do nothing', async () => {
  await fresh();
  const e0 = errorsMark();
  const zip = H.home_zip, spec = (await specialtiesByCount())[0].id;
  const found = await ok('search', {specialty_id: spec, zip});
  const appt = (await ok('appointments.list', {when: 'all'})).appointments[0];
  const p = await newPage('/no-such-page');
  const notFound = (await p.getByRole('heading', {level: 1}).innerText()).trim();
  const routes = ['/', '/search?specialty=' + encodeURIComponent(spec) + '&zip=' + zip, '/doctor/' + encodeURIComponent(found.results[0].provider.id), '/specialties',
    '/specialties/' + encodeURIComponent(spec), '/appointments', '/appointments/' + encodeURIComponent(appt.id), '/no-such-page'];
  const live = new Map(), off = new Map();
  for (const route of routes) {
    await visit(p, host.url, route);
    const foot = p.getByRole('contentinfo');
    assert.equal(await foot.count(), 1, route + ': the page has one footer');
    assert.ok(await foot.isVisible(), route + ': the footer is shown');
    const links = await foot.getByRole('link').evaluateAll(els => els.map(e => ({name: e.innerText.replace(/\s+/g, ' ').trim(), href: e.getAttribute('href') || '',
      off: e.getAttribute('aria-disabled') === 'true',
      why: [e.getAttribute('title') || '', ...(e.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean).map(id => (document.getElementById(id) || {}).textContent || '')].join(' ').trim()})));
    const on = links.filter(l => !l.off);
    assert.ok(on.length >= 8, route + ': the footer holds the site’s links (' + on.length + ': ' + on.map(l => l.name).join(', ') + ')');
    for (const l of on) live.set(l.href, l.name);
    for (const l of links.filter(x => x.off)) {
      assert.ok(l.why, route + ': “' + l.name + '” says why it does nothing');
      off.set(l.name, l.why);
    }
  }
  const seq = new Sequence('link-footer', 'The link footer: where each link goes');
  await visit(p, host.url, '/');
  await seq.step(p, 'footer', 'The footer at the end of the home page: ' + live.size + ' links to Visitwise pages, ' + off.size + ' marked unavailable in this version', {target: p.getByRole('contentinfo')});
  for (const [href, name] of live) {
    assert.ok(/^\/(?!\/)/.test(href), '“' + name + '” stays on Visitwise: ' + href);
    const u = new URL(href, host.url);
    const m = mark(p);
    await visit(p, host.url, href);
    assert.equal(new URL(p.url()).pathname, u.pathname, '“' + name + '” opens ' + u.pathname);
    const h1 = (await p.getByRole('heading', {level: 1}).innerText()).trim();
    assert.notEqual(h1, notFound, '“' + name + '” (' + href + ') opens a page, not the not-found page');
    if (u.hash) assert.ok(await p.evaluate(id => !!document.getElementById(id), decodeURIComponent(u.hash.slice(1))), '“' + name + '”: the page has the section ' + u.hash);
    seq.note('“' + name + '” → ' + href + ': ' + h1, {name: callsSince(p, m).map(c => c.name).join(', ') || '—'});
  }
  for (const [name, why] of off) seq.note('“' + name + '” is marked unavailable: ' + why);
  seq.write();
  noNewErrors(e0);
});

test('specialty directory: /specialties lists all 72 specialties of the App, with their counts, in at least four columns, and each opens its page', async () => {
  await fresh();
  const e0 = errorsMark();
  const list = (await ok('specialties.list')).specialties;
  assert.equal(list.length, 72, 'the App lists 72 specialties');
  const p = await newPage('/specialties');
  const region = p.getByRole('region', {name: /A to Z/i});
  const scope = (await region.count()) === 1 ? region : p.getByRole('main');
  const az = (await scope.getByRole('link').evaluateAll(els => els.map(e => ({href: e.getAttribute('href') || '', left: Math.round(e.getBoundingClientRect().left),
    text: ((e.closest('li') || e).innerText || '').replace(/\s+/g, ' ').trim()})))).filter(l => /^\/specialties\/[^/?#]+$/.test(l.href));
  const ids = az.map(l => decodeURIComponent(l.href.split('/')[2]));
  assert.equal(new Set(ids).size, ids.length, 'each specialty is listed once');
  assert.deepEqual(ids.slice().sort(), list.map(s => s.id).sort(), 'the directory lists every specialty the App has');
  for (const s of list) {
    const l = az[ids.indexOf(s.id)];
    const name = s.plural || s.label;
    assert.ok(l.text.includes(name), s.id + ': named ' + name + ' (shown: ' + l.text + ')');
    if (s.provider_count) assert.equal(l.text.replace(name, '').trim(), String(s.provider_count), s.id + ': its count, ' + s.provider_count + ' (shown: ' + l.text + ')');
  }
  const columns = new Set(az.map(l => Math.round(l.left / 16))).size;
  assert.ok(columns >= 4, 'the list is set in at least four columns at ' + VIEWPORT.width + ' px (' + columns + ')');
  const seq = new Sequence('specialty-directory', 'The specialty directory: ' + list.length + ' specialties');
  await seq.step(p, 'directory', '/specialties: ' + list.length + ' specialties in ' + columns + ' columns', {fullPage: true});
  for (const k of [0, Math.floor(az.length / 2), az.length - 1]) {
    const s = list.find(x => x.id === ids[k]);
    const m = mark(p);
    await visit(p, host.url, '/specialties');
    await act(p, scope.getByRole('link').and(p.locator('[href="' + az[k].href + '"]')).first());
    assert.equal(new URL(p.url()).pathname, az[k].href);
    const h1 = await p.getByRole('heading', {level: 1}).innerText();
    assert.ok(h1.toLowerCase().includes((s.plural || s.label).toLowerCase()), az[k].href + ': the page is about ' + (s.plural || s.label) + ' (h1: ' + h1 + ')');
    await seq.step(p, 'open-' + s.id, 'Open ' + (s.plural || s.label) + ' (' + s.provider_count + '): ' + h1.replace(/\s+/g, ' '), {since: m});
  }
  seq.write();
  noNewErrors(e0);
});

test('specialty page rows: each row names the carriers its clinician accepts, and a clinician with no open time this week offers “Next available”, which opens that day', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('specialty-rows', 'Specialty page rows: the accepted plans and “Next available”');
  const p = await newPage();
  const specs = (await specialtiesByCount()).filter(s => s.provider_count > 0);
  let m = mark(p);
  await visit(p, host.url, '/specialties/' + encodeURIComponent(specs[0].id));
  const args = plainArgs(lastCall(p, m, 'search').args);
  assert.equal(args.include_later, true, 'the specialty page also asks for clinicians whose first open time is after this week');
  // A clinician on page 1 of some specialty with no open time in the week and a later one.
  let pick = null, staged = [];
  for (const s of specs) {
    const r = await ok('search', {...args, specialty_id: s.id});
    const later = r.results.find(x => !x.next_open && x.next_available);
    if (later) { pick = {s, later}; break; }
  }
  if (!pick) {
    // None in the seed: Infra closes every open slot in the week of one row's clinician (one office, few slots).
    const r = await ok('search', {...args, specialty_id: specs[0].id});
    for (const x of r.results) {
      const g = await ok('providers.get', {provider_id: x.provider.id});
      if (g.locations.length !== 1) continue;
      const a = await ok('providers.availability', {provider_id: x.provider.id, location_id: g.locations[0].id, date_from: args.date_from, date_to: args.date_to});
      const open = a.days.flatMap(d => d.slots.filter(s => s.state === 'open'));
      if (!open.length || open.length > 30) continue;
      for (const s of open) {
        const e = await host.applyEvent({event_id: 'evt-gui-week-' + s.slot_id.replace(/[^A-Za-z0-9]/g, '-'), at: await soon(), operation: 'visitwise.slot.closed', payload: {slot_id: s.slot_id, reason: 'blocked'}});
        assert.equal(e.status, 'committed', JSON.stringify(e).slice(0, 300));
      }
      staged = open;
      const again = await ok('search', {...args, specialty_id: specs[0].id});
      const later = again.results.find(y => y.provider.id === x.provider.id && !y.next_open && y.next_available);
      if (later) { pick = {s: specs[0], later}; break; }
    }
    if (staged.length) seq.note('Infra closes the ' + staged.length + ' open slots of one clinician in the week (visitwise.slot.closed), so a row has no open time this week',
      {name: 'env.apply_event', args: staged.length + ' × visitwise.slot.closed'});
  }
  assert.ok(pick, 'a specialty page lists a clinician with no open time this week and a later one');
  m = mark(p);
  await visit(p, host.url, '/specialties/' + encodeURIComponent(pick.s.id));
  const c = lastCall(p, m, 'search');
  // Each row's accepts line, checked against the seed: the carriers the listing names (accepted_carriers, in its order,
  // plus its "N more"), or else the carriers of the plans the clinician takes on the first day, in name order.
  const day = c.args.date_from || TODAY;
  const on = a => (a.from === null || a.from === undefined || a.from <= day) && (a.to === null || a.to === undefined || day < a.to);
  const carrierName = id => (host.data.carriers.find(ca => ca.id === id) || {}).name;
  for (const x of c.result.results) {
    const rec = host.data.providers.find(q => q.id === x.provider.id);
    const carriers = rec.accepted_carriers ? rec.accepted_carriers.filter(on).map(a => carrierName(a.carrier_id)).filter(Boolean)
      : [...new Set((rec.accepted_plans || []).filter(on).map(a => host.data.plans.find(pl => pl.id === a.plan_id)).filter(Boolean).map(pl => carrierName(pl.carrier_id)).filter(Boolean))]
        .sort((a, b2) => fold(a).localeCompare(fold(b2)));
    const total = carriers.length + (rec.accepted_carriers ? rec.insurance_more_count || 0 : 0);
    assert.deepEqual(x.accepts && [x.accepts.carrier_count, ...x.accepts.carriers], [total, ...carriers.slice(0, 3)], x.provider.id + ': the App names the carriers of the seed');
    const text = (await p.getByRole('article').filter({hasText: x.provider.display_name}).first().innerText()).replace(/\s+/g, ' ');
    if (total) {
      assert.ok(text.includes('Accepts ' + carriers.slice(0, 3).join(', ')), x.provider.id + ': the row names the first carriers: ' + text.slice(0, 300));
      if (total > 3) assert.ok(text.includes('+ ' + (total - 3) + ' more'), x.provider.id + ': and how many more');
    }
  }
  const later = c.result.results.find(x => x.provider.id === pick.later.provider.id);
  assert.ok(later && !later.next_open && later.next_available, 'the page lists the clinician with no open time this week');
  const row = p.getByRole('article').filter({hasText: later.provider.display_name}).first();
  const when = utcFmt({weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(later.next_available.date + 'T00:00:00Z'));
  const btn = row.getByRole('link', {name: 'Next available ' + when, exact: true});
  assert.equal(await btn.count(), 1, 'the row offers “Next available ' + when + '”');
  await seq.step(p, 'row', later.provider.display_name + ': no open time this week; the row offers “Next available ' + when + '”', {since: m, target: row});
  m = mark(p);
  await act(p, btn);
  assert.equal(new URL(p.url()).pathname, '/doctor/' + later.provider.id, 'the button opens the profile');
  const label = (await gridLabels(bookCard(p))).find(l => l.startsWith(dayLabel(later.next_available.date) + ':'));
  assert.match(label || '', /: \d+ open slots?$/, 'the profile shows ' + later.next_available.date + ' with its open times: ' + label);
  await seq.step(p, 'profile', 'Next available opens the profile on ' + when + ': ' + label, {since: m});
  seq.write();
  noNewErrors(e0);
});

// The pager's numbers and gap marks on page n of last: starts at 1, ends at last, shows n as the current page, and
// "…" stands exactly where numbers are skipped and is not a control. Returns the pager's words.
async function pagerReads(nav, n, last, where) {
  const tokens = (await nav.innerText()).split(/\s+/).filter(Boolean);
  const nums = tokens.filter(t => /^\d+$/.test(t)).map(Number);
  assert.equal(nums[0], 1, where + ' page ' + n + ': the pager starts at 1: ' + tokens.join(' '));
  assert.equal(nums[nums.length - 1], last, where + ' page ' + n + ': and ends at ' + last + ': ' + tokens.join(' '));
  for (let i = 1; i < tokens.length; i++) {
    if (!/^\d+$/.test(tokens[i])) continue;
    let j = i - 1;
    const gap = tokens[j] === '…';
    if (gap) j--;
    if (j < 0) continue;
    const step = Number(tokens[i]) - Number(tokens[j]);
    assert.ok(step > 0, where + ' page ' + n + ': numbers ascend: ' + tokens.join(' '));
    assert.equal(gap, step > 1, where + ' page ' + n + ': “…” stands exactly where numbers are skipped: ' + tokens.join(' '));
  }
  assert.equal(await nav.getByRole('link', {name: '…'}).or(nav.getByRole('button', {name: '…'})).count(), 0, where + ': the gap mark is not a control');
  const current = nav.getByRole('button', {name: 'Page ' + n, exact: true}).or(nav.getByRole('link', {name: 'Page ' + n, exact: true}));
  assert.equal(await current.getAttribute('aria-current'), 'page', where + ' page ' + n + ': marked as the current page');
  return tokens;
}

test('pagers: the page numbers mark each gap with “…”, which is not a control, on the first, a middle and the last page of the results and of a specialty page', async () => {
  await fresh();
  const e0 = errorsMark();
  const zip = H.home_zip, specs = (await specialtiesByCount()).filter(s => s.provider_count > 0);
  const seq = new Sequence('pager', 'The pagers: gap marks on the results and on a specialty page');
  const p = await newPage();

  // The results page: the numbers are buttons that read the page again.
  let q = null;
  for (const s of specs) {
    const r = await ok('search', {specialty_id: s.id, zip});
    if (r.page_count >= 5) { q = {path: '/search?specialty=' + encodeURIComponent(s.id) + '&zip=' + zip, r}; break; }
  }
  if (!q) {
    // A seed too small for five pages (the dev seed): the longest search near home, so the pager is still checked;
    // a gap mark needs five pages.
    for (const [path0, args0] of [['/search?zip=' + zip, {zip}], ['/search?zip=' + zip + '&radius=25', {zip, radius_miles: 25}]]) {
      const r = await ok('search', args0);
      if (!q || r.page_count > q.r.page_count) q = {path: path0, r};
    }
    seq.notes.push('This seed lists at most ' + q.r.page_count + ' pages near home, so no gap mark can show here; a seed with five pages or more shows one.');
  }
  assert.ok(q.r.page_count >= 2, 'a search near home with more than one page');
  let last = q.r.page_count;
  for (const n of [1, Math.ceil(last / 2), last]) {
    const m = mark(p);
    await visit(p, host.url, q.path + (n > 1 ? '&page=' + n : ''));
    assert.equal(lastCall(p, m, 'search').result.page, n);
    const nav = p.getByRole('navigation', {name: 'Result pages'});
    const tokens = await pagerReads(nav, n, last, 'results');
    await seq.step(p, 'results-page-' + n, 'Results, page ' + n + ' of ' + last + ': the pager reads “' + tokens.join(' ') + '”', {since: m, target: nav});
  }
  let m = mark(p);
  await act(p, p.getByRole('navigation', {name: 'Result pages'}).getByRole('button', {name: 'Page 1', exact: true}));
  assert.equal(lastCall(p, m, 'search').result.page, 1, 'the results pager’s Page 1 reads page 1');

  // A specialty page: the numbers are links, each page at its own address.
  m = mark(p);
  await visit(p, host.url, '/specialties/' + encodeURIComponent(specs[0].id));
  const args = plainArgs(lastCall(p, m, 'search').args);
  let sq = null;
  for (const s of specs) {
    const r = await ok('search', {...args, specialty_id: s.id});
    if (!sq || r.page_count > sq.r.page_count) sq = {s, r};
    if (r.page_count >= 5) break;
  }
  if (sq.r.page_count < 5) seq.notes.push('This seed’s longest specialty page has ' + sq.r.page_count + ' page(s), so no gap mark can show there.');
  if (sq.r.page_count < 2) { seq.notes.push('No specialty page has a second page on this seed: its pager is not shown.'); seq.write(); noNewErrors(e0); return; }
  last = sq.r.page_count;
  const base = '/specialties/' + encodeURIComponent(sq.s.id);
  for (const n of [1, Math.ceil(last / 2), last]) {
    m = mark(p);
    await visit(p, host.url, base + (n > 1 ? '?page=' + n : ''));
    assert.equal(lastCall(p, m, 'search').result.page, n);
    const nav = p.getByRole('navigation', {name: 'Result pages'});
    const tokens = await pagerReads(nav, n, last, sq.s.id);
    const links = await nav.getByRole('link', {name: /^Page \d+$/}).evaluateAll(els => els.map(e => ({name: e.getAttribute('aria-label'), href: e.getAttribute('href') || ''})));
    assert.deepEqual(links.map(l => l.name.replace('Page ', '')), tokens.filter(t => /^\d+$/.test(t)), sq.s.id + ' page ' + n + ': every number is a link');
    for (const l of links) {
      const k = Number(l.name.replace('Page ', '')), u = new URL(l.href, host.url);
      assert.equal(u.pathname, base, l.name + ': stays on the specialty page');
      assert.equal(Number(u.searchParams.get('page') || 1), k, l.name + ': its own address (' + l.href + ')');
    }
    await seq.step(p, 'specialty-page-' + n, (sq.s.plural || sq.s.label) + ', page ' + n + ' of ' + last + ': the pager reads “' + tokens.join(' ') + '”, each number a link', {since: m, target: nav});
  }
  m = mark(p);
  await act(p, p.getByRole('navigation', {name: 'Result pages'}).getByRole('link', {name: 'Page 1', exact: true}));
  assert.equal(new URL(p.url()).pathname + new URL(p.url()).search.replace(/^\?$/, ''), base, 'the link opens page 1 at its address');
  assert.equal(lastCall(p, m, 'search').result.page, 1, 'and reads page 1');
  seq.write();
  noNewErrors(e0);
});

test('visit history in words: every history row is a sentence from the App, with no action code and no “by visitwise”', async () => {
  await fresh();
  const e0 = errorsMark();
  const all = (await ok('appointments.list', {when: 'all'})).appointments;
  const byAction = new Map();
  for (const a of all) for (const x of a.history || []) if (!byAction.has(x.action)) byAction.set(x.action, a);
  for (const code of ['booked', 'reminder_sent', 'intake_updated', 'cancelled_by_patient', 'cancelled_by_practice'])
    assert.ok(byAction.has(code), 'the seed has a visit whose history records ' + code);
  const seq = new Sequence('history-text', 'Visit history in words: one visit per kind of history row');
  const p = await newPage();
  // The two-word codes; a one-word code ("booked") is also a word of its sentence, so those rows are checked against
  // the App's own wording instead.
  const codes = [...new Set([...byAction.keys(), 'reminder_sent', 'intake_updated', 'cancelled_by_patient', 'cancelled_by_practice', 'moved_by_practice', 'no_show', 'plan_changed'])].filter(c => c.includes('_'));
  for (const [action, a] of byAction) {
    const m = mark(p);
    await visit(p, host.url, '/appointments/' + encodeURIComponent(a.id));
    const got = lastCall(p, m, 'appointments.get').result.appointment;
    const section = p.getByRole('region', {name: 'History'}).or(p.locator('section').filter({has: p.getByRole('heading', {name: 'History', exact: true})})).first();
    const rows = (await section.getByRole('listitem').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
    assert.equal(rows.length, got.history.length, a.id + ': one row per history entry');
    got.history.forEach((x, i) => {
      assert.ok(!codes.some(code => rows[i].includes(code)) && !/\b[a-z]+_[a-z_]+\b/.test(rows[i]), a.id + ': row ' + (i + 1) + ' shows no action code: ' + rows[i]);
      assert.ok(!/\bby visitwise\b/.test(rows[i]), a.id + ': row ' + (i + 1) + ' names Visitwise as Visitwise: ' + rows[i]);
      if (x.text) assert.ok(rows[i].includes(x.text), a.id + ': row ' + (i + 1) + ' is the App’s wording “' + x.text + '”: ' + rows[i]);
    });
    await seq.step(p, action.replace(/_/g, '-'), 'A visit whose history includes ' + action + ' (' + a.id + '): ' + rows.join(' · '), {since: m, target: section});
  }
  seq.write();
  noNewErrors(e0);
});

test('language filter: More filters offers exactly the languages the listed clinicians speak, as their profiles name them, and each option finds them all', async () => {
  await fresh();
  const e0 = errorsMark();
  const p = await newPage();
  let m = mark(p);
  await visit(p, host.url, '/search?zip=' + H.home_zip);
  const base = plainArgs(lastCall(p, m, 'search').args);
  const first = lastCall(p, m, 'search').result;
  // Independently of the App's language_options: every page of the same search, and the languages of its clinicians.
  const spoken = new Map();
  for (let n = 1; n <= first.page_count; n++) {
    const r = n === 1 ? first : await ok('search', {...base, page: n});
    for (const x of r.results) for (const l of x.provider.languages) spoken.set(l, (spoken.get(l) || 0) + 1);
  }
  await act(p, p.getByRole('button', {name: /^More filters/}));
  const options = (await p.getByRole('combobox', {name: 'Language'}).evaluate(sel => [...sel.options].map(o => ({value: o.value, label: o.textContent.trim()})))).filter(o => o.value);
  const offered = new Map(options.map(o => [o.value, Number((o.label.match(/\((\d+)\)$/) || [])[1])]));
  assert.deepEqual([...offered.keys()].sort(), [...spoken.keys()].sort(), 'the options are the languages the clinicians of this search speak');
  for (const [lang, n] of spoken) assert.equal(offered.get(lang), n, lang + ': the option counts ' + n + ' clinicians');
  const seq = new Sequence('language-filter', 'The language filter: ' + offered.size + ' languages, each as the profiles name it');
  await seq.step(p, 'options', 'More filters, Language: ' + options.map(o => o.label).join(', '), {since: m});
  // Farsi, when someone in the seed speaks it, is offered under that name and finds every Farsi speaker of the search.
  const farsi = host.data.providers.some(x => (x.languages || []).some(l => /^(farsi|persian|fa)$/i.test(String(l).trim())));
  const tryLangs = [...(farsi ? ['Farsi'] : []), ...[...spoken.keys()].filter(l => l !== 'English' && l !== 'Farsi').slice(0, 2)];
  if (farsi) assert.ok(spoken.has('Farsi') || !first.total, 'a Farsi speaker in the seed is listed as speaking Farsi');
  assert.ok(![...offered.keys()].some(l => /^persian$/i.test(l)), 'Persian is named Farsi, as on the profiles');
  for (const lang of tryLangs.filter(l => spoken.has(l))) {
    m = mark(p);
    await p.getByRole('combobox', {name: 'Language'}).selectOption(lang);
    await act(p, p.getByRole('button', {name: 'Show results'}));
    const c = lastCall(p, m, 'search');
    assert.equal(c.args.language, lang);
    assert.equal(c.result.total, spoken.get(lang), lang + ': the filter finds all ' + spoken.get(lang) + ' speakers');
    assert.ok(c.result.results.every(x => x.provider.languages.includes(lang)), lang + ': every row speaks it');
    await seq.step(p, 'lang-' + lang.toLowerCase(), 'Language: ' + lang + ': ' + c.result.total + ' clinicians, every one speaks ' + lang, {since: m});
    await act(p, p.getByRole('button', {name: /^More filters/}));
  }
  seq.write();
  noNewErrors(e0);
});

test('photos: each clinician shows the photo the listing published, served by the App with the recorded bytes; one without shows the plain no-photo outline', async () => {
  await fresh();
  const e0 = errorsMark();
  const spec = (await specialtiesByCount())[0].id;
  const p = await newPage();
  const seq = new Sequence('photos', 'Clinicians’ photos on the results, the specialty page and the profile');
  const served = new Map();
  const check = async (where, results, rowsOf) => {
    let shown = 0;
    for (const x of results) {
      const rec = host.data.providers.find(q => q.id === x.provider.id);
      // Portraits load lazily: bring the row into view and wait for its pictures.
      await rowsOf(x).scrollIntoViewIfNeeded();
      await rowsOf(x).locator('img').evaluateAll(els => Promise.all(els.map(e => e.complete ? 0 : new Promise(r => { e.addEventListener('load', r, {once: true}); e.addEventListener('error', r, {once: true}); }))));
      const imgs = await rowsOf(x).locator('img').evaluateAll(els => els.map(e => ({src: e.getAttribute('src') || '', done: e.complete, w: e.naturalWidth, h: e.naturalHeight})));
      const photos = imgs.filter(i => i.src.startsWith('/photos/'));
      if (rec.photo) {
        assert.equal(x.provider.photo && x.provider.photo.src, rec.photo.src, where + ' ' + x.provider.id + ': the App returns the seed’s photo');
        assert.deepEqual(photos.map(i => i.src), [rec.photo.src], where + ' ' + x.provider.id + ': the row shows the photo');
        assert.ok(photos[0].done && photos[0].w === rec.photo.width && photos[0].h === rec.photo.height, where + ' ' + x.provider.id + ': the photo loaded at ' + rec.photo.width + ' × ' + rec.photo.height);
        served.set(rec.photo.src, rec.photo);
        shown++;
      } else assert.deepEqual(photos, [], where + ' ' + x.provider.id + ': no photo published, so none is shown');
    }
    return shown;
  };
  let m = mark(p);
  await visit(p, host.url, '/search?specialty=' + encodeURIComponent(spec) + '&zip=' + H.home_zip);
  const res = lastCall(p, m, 'search').result.results;
  const n1 = await check('results', res, x => p.getByRole('region', {name: 'Providers'}).getByRole('article').filter({hasText: x.provider.display_name}).first());
  assert.ok(n1 > 0, 'the results show published photos');
  await seq.step(p, 'results', 'Results: ' + n1 + ' of ' + res.length + ' rows show the photo their listing published', {since: m});
  m = mark(p);
  await visit(p, host.url, '/specialties/' + encodeURIComponent(spec));
  const sp = lastCall(p, m, 'search').result.results;
  const n2 = await check('specialty page', sp, x => p.getByRole('article').filter({hasText: x.provider.display_name}).first());
  await seq.step(p, 'specialty', 'Specialty page: ' + n2 + ' of ' + sp.length + ' rows show the published photo', {since: m});
  const withPhoto = res.find(x => x.provider.photo);
  m = mark(p);
  await visit(p, host.url, '/doctor/' + encodeURIComponent(withPhoto.provider.id));
  const head = p.getByRole('dialog').first();
  const src = await head.locator('img[src^="/photos/"]').first().getAttribute('src');
  assert.equal(src, withPhoto.provider.photo.src, 'the profile shows the same photo');
  await seq.step(p, 'profile', withPhoto.provider.display_name + '’s profile shows the published photo', {since: m});
  // The bytes: each photo is served as an image with the size and hash the seed records; other paths are refused.
  for (const [srcPath, rec] of served) {
    const r = await p.request.get(new URL(srcPath, host.url).href);
    assert.equal(r.status(), 200, srcPath);
    assert.match(r.headers()['content-type'] || '', /^image\//, srcPath + ': served as an image');
    const body = await r.body();
    if (rec.bytes) assert.equal(body.length, rec.bytes, srcPath + ': ' + rec.bytes + ' bytes');
    if (rec.sha256) assert.equal(require('node:crypto').createHash('sha256').update(body).digest('hex'), rec.sha256, srcPath + ': the recorded sha256');
  }
  p.visitwise.allow = /status of 40\d|Failed to load resource/;
  for (const bad of ['/photos/no-such-photo.webp', '/photos/../seeds/seed-1.json', '/photos/%2e%2e/%2e%2e/apps/visitwise/seeds/seed-1.json', '/photos/%2e%2e%2fseeds%2fseed-1.json']) {
    const r = await p.request.get(host.url + bad);
    const text = (await r.text()).slice(0, 2000);
    assert.ok(r.status() >= 400 || !/"providers"\s*:/.test(text), bad + ': refused (' + r.status() + ')');
    assert.ok(!/"providers"\s*:/.test(text), bad + ': never returns the seed');
  }
  p.visitwise.allow = null;
  seq.note('GET each photo: HTTP 200, an image, the recorded bytes and sha256 (' + served.size + ' photos); unknown and escaping paths refused');

  // A clinician without a photo. On a seed where every listing published one, the smoke fixture shows it: it is loaded
  // on its own Host. The outline is a drawing hidden from assistive technology, so it is found by its viewBox.
  const without = host.data.providers.some(q => !q.photo);
  if (!without) seq.notes.push('Every clinician of this seed has a published photo, so the no-photo outline is shown on the smoke fixture (`fixtures/minimal.json`), loaded on its own Host.');
  const other = without ? null : await startVisitwise({seed: 'minimal', port: PORT + 3});
  const ctx2 = other && await browser.newContext({viewport: VIEWPORT});
  try {
    const h2 = other || host, p2 = other ? await openPage(ctx2) : p;
    if (other) { pages.push(p2); await p2.goto(other.accessUrl); await idle(p2); }
    const outline = where => where.locator('svg[viewBox="0 0 120 120"][aria-hidden="true"]');
    m = mark(p2);
    await visit(p2, h2.url, '/search?zip=' + encodeURIComponent(h2.data.metro.home_zip));
    const bare = lastCall(p2, m, 'search').result.results.filter(x => !h2.data.providers.find(q => q.id === x.provider.id).photo);
    assert.ok(bare.length > 0, 'a result without a published photo');
    for (const x of bare) {
      assert.equal(x.provider.photo, null, x.provider.id + ': the App returns photo null');
      const row = p2.getByRole('region', {name: 'Providers'}).getByRole('article').filter({hasText: x.provider.display_name}).first();
      assert.equal(await row.locator('img[src^="/photos/"]').count(), 0, x.provider.id + ': no photo in the row');
      assert.equal(await outline(row).count(), 1, x.provider.id + ': the row shows the no-photo outline');
    }
    const on = other ? ' (the smoke fixture)' : '';
    await seq.step(p2, 'no-photo-results', 'Results' + on + ': all ' + bare.length + ' rows without a published photo show the plain outline', {since: m});
    m = mark(p2);
    await visit(p2, h2.url, '/doctor/' + encodeURIComponent(bare[0].provider.id));
    const sheet = p2.getByRole('dialog').first();
    assert.equal(await sheet.locator('img[src^="/photos/"]').count(), 0, 'no photo on the profile');
    assert.ok(await outline(sheet).count() >= 1, 'the profile shows the no-photo outline');
    await seq.step(p2, 'no-photo-profile', bare[0].provider.display_name + '’s profile' + on + ' shows the plain outline', {since: m});
  } finally {
    if (ctx2) await ctx2.close();
    if (other) await other.close();
  }
  seq.write();
  noNewErrors(e0);
});

// While seeds/ holds a single seed (the dev seed, seed-1), the region seeds are not built yet, so this test is a todo:
// node:test counts it under "todo", never under "pass". It checks the one seed's size and stops. Once seeds/ holds two
// or more seeds it is an ordinary test again and loads each of them.
const SINGLE_SEED = allSeeds().length < 2;
const EVERY_SEED_TODO = "the county catalog's region seeds wait for the reviewer's answer on the collection method (README, Remaining work)";
test('every seed: each seeds/seed-<n>.json loads on its own Host and shows its own region’s clinicians on the home, results and profile pages', SINGLE_SEED ? {todo: EVERY_SEED_TODO} : {}, async t => {
  const names = allSeeds();
  if (SINGLE_SEED) {
    for (const name of names) {
      const file = path.join(ROOT, 'apps', 'visitwise', 'seeds', name + '.json');
      assert.ok(fs.statSync(file).size <= 2 * 1024 * 1024, name + ': at most 2 MiB, the env.load_seed cap');
    }
    t.diagnostic('seeds/ holds ' + names.length + ' seed (' + names.join(', ') + '): no other seed to load; todo until the region seeds land');
    return;
  }
  assert.ok(names.length >= 2, 'the catalog is split across several seeds: ' + names.join(', '));
  const rows = [];
  for (const name of names) {
    const file = path.join(ROOT, 'apps', 'visitwise', 'seeds', name + '.json');
    assert.ok(fs.statSync(file).size <= 2 * 1024 * 1024, name + ': at most 2 MiB, the env.load_seed cap');
    if (name === host.seed) continue;          // the suite's own seed: every other test runs on it
    const other = await startVisitwise({seed: name, port: PORT + 3});
    const ctx2 = await browser.newContext({viewport: VIEWPORT});
    try {
      const call2 = async (tool, args = {}) => {
        const r = await other.agent.call('visitwise.' + tool, args);
        assert.equal(r.status, 'ok', name + ' ' + tool + ': ' + JSON.stringify(r).slice(0, 300));
        return r;
      };
      const p2 = await openPage(ctx2);
      pages.push(p2);
      await p2.goto(other.accessUrl);
      await idle(p2);
      assert.equal(await p2.getByRole('heading', {level: 1}).count(), 1, name + ': the home page');
      const hh = await call2('household.get');
      assert.equal(hh.home_zip, other.data.metro.home_zip, name + ': the household lives in the seed’s region');
      const top = (await call2('specialties.list')).specialties.slice().sort((a, b) => (b.provider_count || 0) - (a.provider_count || 0))[0];
      assert.ok(top && top.provider_count > 0, name + ': the region has clinicians');
      let m = mark(p2);
      await visit(p2, other.url, '/search?specialty=' + encodeURIComponent(top.id) + '&zip=' + hh.home_zip);
      const r = lastCall(p2, m, 'search').result;
      assert.ok(r.total > 0, name + ': a search near home lists ' + top.id);
      const x = r.results[0];
      assert.ok(other.data.providers.some(q => q.id === x.provider.id), name + ': the row is this seed’s clinician');
      assert.ok(await p2.getByRole('region', {name: 'Providers'}).getByRole('article').filter({hasText: x.provider.display_name}).count(), name + ': the row is shown');
      m = mark(p2);
      await visit(p2, other.url, '/doctor/' + encodeURIComponent(x.provider.id));
      const g = lastCall(p2, m, 'providers.get').result;
      assert.equal(g.provider.id, x.provider.id);
      assert.ok((await p2.getByRole('heading', {level: 1}).innerText()).includes(g.provider.display_name), name + ': the profile names ' + g.provider.display_name);
      rows.push(name + ': home ' + hh.home_zip + ', ' + top.id + ' ' + r.total + ' near home, profile ' + x.provider.id);
    } finally {
      await ctx2.close();
      await other.close();
    }
  }
  assert.ok(rows.length >= 1, 'at least one seed besides ' + host.seed + ' was loaded: ' + rows.join('; '));
});

// The control sweep and the accessibility checks (support/sweep.cjs) write evidence/sequences/control-sweep/report.md.
const sweepCtx = () => ({PED, host, context, newPage, ok, fresh, holdOnProfile, bookable, intakeFor, answerIntake, coverageOn, holder, bookCard, dayCell, timeRe, localDateOf, TODAY, H: () => H});
let report = null;
test('control sweep: every control on every page responds, with no console error', async () => {
  report = await sweep(sweepCtx());
  assert.equal(report.failed.length, 0, 'controls that failed: ' + JSON.stringify(report.failed, null, 1).slice(0, 4000));
});

test('accessibility: one h1 per page, labelled controls, focus visible, and a booking made with the keyboard only', async () => {
  const a = await accessibility(sweepCtx(), report);
  assert.equal(a.failed.length, 0, 'accessibility failures: ' + JSON.stringify(a.failed, null, 1).slice(0, 4000));
});

test('the browser gets no management access: env.* through /api/call is refused (403) and changes nothing', async () => {
  const p = await newPage('/');
  const before = (await host.infra.call('env.snapshot')).version;
  p.visitwise.allow = /status of 40[13]|Failed to load resource/;
  const result = await p.evaluate(async () => {
    const {csrf} = await (await fetch('/session')).json();
    const post = async (body, headers) => {
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body: JSON.stringify(body)});
      return [r.status, await r.json().catch(() => null)];
    };
    return {
      'env.snapshot': await post({name: 'env.snapshot', arguments: {}}, {'X-Pale-CSRF': csrf}),
      'env.reset': await post({name: 'env.reset', arguments: {}}, {'X-Pale-CSRF': csrf}),
      'env.load_seed': await post({name: 'env.load_seed', arguments: {data: {}}}, {'X-Pale-CSRF': csrf}),
      'env.apply_event': await post({name: 'env.apply_event', arguments: {}}, {'X-Pale-CSRF': csrf}),
      'env.advance_time': await post({name: 'env.advance_time', arguments: {}}, {'X-Pale-CSRF': csrf}),
      'visitwise.saved.add without the CSRF header': await post({name: 'visitwise.saved.add', arguments: {provider_id: 'x', request_id: 'forbidden-1', expected_version: {epoch: 1, revision: 0}}}, {}),
      'visitwise.household.get (allowed)': await post({name: 'visitwise.household.get', arguments: {}}, {'X-Pale-CSRF': csrf})
    };
  });
  for (const [k, v] of Object.entries(result)) if (!/allowed/.test(k)) assert.equal(v[0], 403, k + ': ' + JSON.stringify(v));
  assert.equal(result['visitwise.household.get (allowed)'][0], 200, 'a business read still works');
  const anonContext = await browser.newContext();
  const anon = await anonContext.newPage();
  await anon.goto(host.url + '/');
  const anonCall = await anon.evaluate(async () => (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({name: 'visitwise.household.get', arguments: {}})})).status);
  await anonContext.close();
  assert.ok([401, 403].includes(anonCall), 'no session, no business call: ' + anonCall);
  result['visitwise.household.get with no session (new browser context)'] = [anonCall, null];
  p.visitwise.allow = null;
  assert.deepEqual((await host.infra.call('env.snapshot')).version, before, 'nothing changed');
  fs.mkdirSync(path.join(EVIDENCE, 'control-sweep'), {recursive: true});
  fs.writeFileSync(path.join(EVIDENCE, 'control-sweep', 'denials.json'), JSON.stringify({note: 'Requests sent from a page of the Visitwise GUI with fetch(); [HTTP status, body].',
    run_version_before: before, results: result}, null, 2) + '\n');
  await p.close();
});

test('no console errors on any page the tests opened, except the expected ones', () => {
  assert.deepEqual(allErrors(), []);
});

test('no page or dialog the tests opened showed the text “null”, “undefined” or “NaN”', () => {
  assert.deepEqual(pages.flatMap(p => p.visitwise.strays), []);
});
