'use strict';
// Visitwise GUI browser tests (Playwright + node:test). Run them from the repository root inside the Playwright image
// (evidence/runs/README.md has the exact docker command):
//
//   node --test --test-reporter=spec apps/visitwise/tests/browser/gui.test.cjs
//
// One PALE Web Host runs on 127.0.0.1 (port VISITWISE_TEST_PORT, default 8860). seeds/seed-1.json is loaded through
// the Infra MCP; fixtures/minimal.json is used until the seed exists, and VISITWISE_SEED=minimal|seed-1|FILE chooses.
// Each sequence starts from the loaded seed: Infra env.reset also puts the clock back to 2026-11-18 09:00.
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
const {startVisitwise, localInstant, ROOT} = require('./support/host.cjs');
const {launch, openPage, idle, visit, mark, callsSince, writesSince, Sequence, VIEWPORT, EVIDENCE, vtext} = require('./support/browser.cjs');
const {sweep, accessibility} = require('./support/sweep.cjs');

const PORT = Number(process.env.VISITWISE_TEST_PORT) || 8860;
const MAIL_PORT = PORT + 1;
const STALE_NOTE = 'Why Book first answers stale_version here: Core’s expected_version is the run’s version, and every Infra event (a slot.closed ' +
  'event, a clock move) raises it, so a booking page opened before the event is stale by design; Reload and review re-reads the App and shows what changed.';

let host, browser, context, page, H, TODAY;
const pages = [];

// ---------- helpers ----------
const call = (name, args = {}) => host.agent.call('visitwise.' + name, args);
async function ok(name, args = {}) {
  const r = await call(name, args);
  assert.equal(r.status, 'ok', name + ': ' + JSON.stringify(r).slice(0, 300));
  return r;
}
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
const coverageOn = (patient, date) => (patient.coverages || []).find(c => c.from <= date && (!c.to || date < c.to));
const savedIds = () => (H.saved_providers || []).map(p => p.id);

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
    const reason = g.visit_reasons.find(v => g.patient_status !== 'new' || v.new_patient_ok);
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
  assert.equal(TODAY, '2026-11-18', 'the seed clock');
});

// (a) search
test('search: home, specialty + ZIP + plan, one result for list and map, Mandarin and Saturday, sort, page 2', async t => {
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
    ['pediatrics', H.home_zip, cov.plan_id, kid.id], 'every choice is in the address');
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

  // Language Mandarin.
  m = mark(page);
  await act(page, page.getByRole('button', {name: /^More filters/}));
  await page.getByRole('combobox', {name: 'Language'}).selectOption('Mandarin');
  await act(page, page.getByRole('button', {name: 'Show results'}));
  assert.equal(new URL(page.url()).searchParams.get('lang'), 'Mandarin');
  let c = lastCall(page, m, 'search');
  r = c.result;
  assert.equal(c.args.language, 'Mandarin');
  assert.ok(r.results.length > 0, 'Mandarin-speaking pediatricians are listed');
  assert.ok(r.results.every(x => speaks(x.provider, 'Mandarin')), 'every row speaks Mandarin');
  await checkListAndMap(r);
  await seq.step(page, 'mandarin', 'More filters, Language: Mandarin, Show results: ' + r.total + ' providers, every one speaks Mandarin', {since: m,
    readback: 'languages: ' + r.results.map(x => x.provider.id + ' ' + x.provider.languages.join('/')).join('; ')});

  // Saturday only.
  let sat = addDays(TODAY, 1);
  while (weekday(sat) !== 6) sat = addDays(sat, 1);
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
  assert.ok(r.results.length > 0, 'a Mandarin-speaking pediatrician has Saturday openings');
  const satOpen = [];
  for (const x of r.results) {
    const a = await ok('providers.availability', {provider_id: x.provider.id, location_id: x.location.id, date_from: sat, date_to: sat});
    const n = a.days[0].slots.filter(s => s.state === 'open').length;
    assert.ok(n > 0, x.provider.id + ' has an open Saturday slot');
    assert.equal(localDateOf(x.next_open.start), sat);
    satOpen.push(x.provider.id + ' ' + n + ' open');
  }
  await checkListAndMap(r);
  await seq.step(page, 'saturday', 'Dates: first day ' + sat + ', Only this day, Apply: ' + r.total + ' Mandarin-speaking pediatrician' + (r.total === 1 ? '' : 's') + ' with a Saturday opening', {since: m,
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
  if (r.page_count < 2) {
    await visit(page, host.url, '/search?zip=' + H.home_zip + '&sort=distance');
    r = lastCall(page, m, 'search').result;
    broader += ', then every specialty near ' + H.home_zip;
  }
  await seq.step(page, 'broader', broader + ': ' + r.total + ' providers in ' + r.page_count + ' page(s)', {since: m});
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

  // The approved example (the proposal and the evidence index): pediatrics near the home ZIP within 5 miles, CobaltCare
  // PPO Silver as a patient's plan on file, Mandarin, only Saturday 2026-11-21: four providers, soonest first. Built by
  // clicks, one filter per step, and compared with a separate Agent search with the example's own arguments.
  const EX = {plan: 'cobaltcare-ppo-silver', radius: 5, lang: 'Mandarin', day: '2026-11-21'};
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
    ['pediatrics', H.home_zip, EX.plan, exPatient.id]);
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
  await seq.step(page, 'example-distance', 'Approved example, step 2 of 4: Distance → Within ' + EX.radius + ' miles: ' + c.result.total + ' providers (' + beforeRadius +
    ' before), the farthest ' + Math.max(...c.result.results.map(x => x.distance_miles)) + ' mi', {since: m});

  m = mark(page);
  await act(page, page.getByRole('button', {name: /^More filters/}));
  await page.getByRole('combobox', {name: 'Language'}).selectOption(EX.lang);
  await act(page, page.getByRole('button', {name: 'Show results'}));
  c = lastCall(page, m, 'search');
  assert.equal(c.args.language, EX.lang);
  assert.ok(c.result.results.every(x => speaks(x.provider, EX.lang)));
  await checkListAndMap(c.result);
  await seq.step(page, 'example-language', 'Approved example, step 3 of 4: More filters → Language: ' + EX.lang + ', Show results: ' + c.result.total + ' providers', {since: m});

  m = mark(page);
  await act(page, page.getByRole('button', {name: /^Dates$/}));
  await page.getByLabel('First day').fill(EX.day);
  await page.getByLabel('Only this day').check();
  await act(page, page.getByRole('button', {name: 'Apply'}));
  c = lastCall(page, m, 'search');
  const exGui = c.result;
  assert.deepEqual([c.args.date_from, c.args.date_to, c.args.radius_miles, c.args.plan_id, c.args.language], [EX.day, EX.day, EX.radius, EX.plan, EX.lang], 'the page searches with every filter of the example');
  const exArgs = {specialty_id: 'pediatrics', zip: H.home_zip, radius_miles: EX.radius, plan_id: EX.plan, language: EX.lang, date_from: EX.day, date_to: EX.day, sort: 'soonest'};
  const exAgent = await ok('search', exArgs);
  const exAgentPage = await ok('search', c.args);
  assert.deepEqual(idsOf(exGui), idsOf(exAgent), 'the page lists exactly the providers of the example’s own search');
  assert.deepEqual(idsOf(exAgentPage), idsOf(exGui), 'the page’s arguments give the same providers on a separate connection');
  if (host.seed === 'seed-1') assert.deepEqual(idsOf(exGui), ['prv-0100', 'prv-0236', 'prv-0037', 'prv-0234'], 'the approved example on seed 1');
  const starts = exGui.results.map(x => x.next_open.start);
  assert.deepEqual(starts, [...starts].sort((a, b) => Date.parse(a) - Date.parse(b)), 'soonest first');
  assert.ok(exGui.results.every(x => x.in_network && localDateOf(x.next_open.start) === EX.day));
  await checkListAndMap(exGui);
  assert.equal((await pinsOf(page)).length, exGui.total, 'one pin per provider');
  assert.equal(await page.getByRole('heading', {level: 1}).innerText(), exGui.total + ' in-network provider' + (exGui.total === 1 ? '' : 's'));
  const exText = res => res.results.map(x => x.provider.id + ' ' + timeText(x.next_open.start)).join(', ');
  await seq.step(page, 'example-saturday', 'Approved example, step 4 of 4: Dates → first day ' + EX.day + ' (a Saturday), Only this day, Apply: ' + exGui.total +
    ' providers, soonest first, and ' + exGui.total + ' numbered pins', {since: m,
    readback: 'search (Agent) with the example’s arguments ' + JSON.stringify(exArgs) + ': ' + exAgent.total + ' = ' + exText(exAgent) + '; with the page’s own arguments: the same ' + exAgentPage.total});

  // The approved error case beside it: the provider who stopped taking the plan last month is not listed. Found by
  // query: the same search without the plan lists one more provider, whose contract for the plan ended last month.
  const noPlan = {...exArgs};
  delete noPlan.plan_id;
  const wider = await ok('search', noPlan);
  const extra = [];
  for (const x of wider.results.filter(y => !idsOf(exAgent).includes(y.provider.id))) {
    const g = await ok('providers.get', {provider_id: x.provider.id});
    const ap = g.accepted_plans.filter(a => a.plan_id === EX.plan);
    if (ap.length && ap.every(a => a.to && a.to <= TODAY)) extra.push({x, g, ap});
  }
  assert.equal(extra.length, 1, 'one provider of the example’s search stopped taking the plan');
  const gone = extra[0], endedOn = gone.ap.map(a => a.to).sort().pop();
  const lastMonth = new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
  assert.equal(endedOn.slice(0, 7), lastMonth, 'the contract ended last month');
  if (host.seed === 'seed-1') assert.equal(gone.x.provider.id, 'prv-0034', 'the approved error case on seed 1');
  assert.ok(!(await rowNames(page)).includes(gone.x.provider.display_name), gone.x.provider.display_name + ' is not a row of the example');
  m = mark(page);
  await visit(page, host.url, '/doctor/' + encodeURIComponent(gone.x.provider.id) + '?patient=' + encodeURIComponent(exPatient.id) + '&plan=' + encodeURIComponent(EX.plan));
  const verdict = page.getByText(/^Not in network for this plan\./);
  await verdict.scrollIntoViewIfNeeded();
  assert.equal(await verdict.count(), 1, 'the profile’s plan check says the plan is not taken');
  await seq.step(page, 'example-absent', gone.x.provider.display_name + ' (' + gone.x.provider.id + ') is not among the ' + exGui.total + ': the profile, opened by its address with ' +
    exPatient.first_name + '’s plan, says “' + (await verdict.innerText()).trim() + '”', {since: m, all: true,
    readback: 'providers.get ' + gone.x.provider.id + ': ' + EX.plan + ' accepted ' + gone.ap.map(a => a.from + ' to ' + a.to).join(', ') + '; the example’s search without the plan (Agent): ' +
      wider.total + ' = ' + exText(wider)});
  noNewErrors(e0);
  seq.write();
});

// (b) profile and availability
test('profile and availability: the profile sheet over the results, locations, plans, reviews, availability by location and the next two weeks', async () => {
  await fresh();
  const e0 = errorsMark();
  const seq = new Sequence('profile-availability', 'Provider profile: the sheet over the results, locations, plans, reviews, availability by location and week');
  const searchPath = '/search?specialty=pediatrics&zip=' + H.home_zip;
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
  assert.equal(new URLSearchParams(url.searchParams.get('back')).get('specialty'), 'pediatrics', 'the search it came from is kept in ?back');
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
  if (reviews.total) assert.equal(await sheet.getByText('Showing 1–' + Math.min(reviews.total, reviews.page_size) + ' of ' + reviews.total + ' review' + (reviews.total === 1 ? '' : 's'), {exact: true}).count(), 1);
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
  const takesPlan = !!kidCov && prov.accepted_plans.some(a => a.plan_id === kidCov.plan_id && a.from <= free.date && (!a.to || free.date < a.to));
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
  const found = await ok('search', {specialty_id: 'pediatrics', zip: H.home_zip, plan_id: cov.plan_id, patient_id: kid.id});
  let r0 = null, slotPick = null, reason = null;
  for (const x of found.results.filter(y => y.in_network && (y.patient_status === 'returning' || y.accepting_new))) {
    const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: kid.id});
    reason = g.visit_reasons.find(v => g.patient_status !== 'new' || v.new_patient_ok);
    slotPick = await pickSlot(x.provider.id, x.location.id, {after: 1, visitType: 'in_person'});
    if (reason && slotPick && x.days.some(d => d.date === slotPick.date)) { r0 = x; break; }
  }
  assert.ok(r0, 'an in-network pediatrician with an opening for ' + kid.first_name);
  const searchPath = '/search?specialty=pediatrics&zip=' + H.home_zip + '&plan=' + encodeURIComponent(cov.plan_id) + '&patient=' + encodeURIComponent(kid.id);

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
      const reason = g.visit_reasons.find(v => g.patient_status !== 'new' || v.new_patient_ok);
      if (!reason || (g.patient_status === 'new' && !g.provider.accepting_new_today)) continue;
      const s = await pickSlot(x.provider.id, x.location.id, {after: 1, visitType: 'in_person'});
      const c = s && coverageOn(patient, s.date);
      if (!c) continue;
      if (!g.accepted_plans.some(a => a.plan_id === c.plan_id && a.from <= s.date && (!a.to || s.date < a.to))) { pick = {patient, x, reason, s, c}; break outer; }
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
    ['results', '/search?specialty=pediatrics&zip=' + H.home_zip + '&sort=distance&new=1'],
    ['provider', '/doctor/' + x.provider.id + '?day=' + s.date + '&loc=' + x.location.id],
    ['specialties', '/specialties'],
    ['specialty', '/specialties/pediatrics'],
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
  const label = (await ok('specialties.get', {specialty_id: 'pediatrics'})).specialty;
  await act(p, p.getByRole('region', {name: 'Specialties, A to Z'}).getByRole('link', {name: label.plural || label.label, exact: true}));
  assert.equal(new URL(p.url()).pathname, '/specialties/pediatrics');
  await act(p, p.getByRole('link', {name: 'Search with more filters'}));
  assert.equal(new URL(p.url()).pathname, '/search');
  const resultsState = await state(p);
  await p.goBack(); await idle(p);
  assert.equal(new URL(p.url()).pathname, '/specialties/pediatrics');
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
      const reason = g.visit_reasons.find(v => v.new_patient_ok);
      if (s && reason) { pick = {x, patient, s, reason, practice: g.practice.name}; break outer; }
    }
  }
  assert.ok(pick, 'a provider not taking new patients, and a patient new to the practice');
  let m = mark(page);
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
    const inactive = (p.coverages || []).find(cv => !(cv.from <= s.date && (!cv.to || s.date < cv.to)));
    if (!inactive) continue;
    const gp = await ok('providers.get', {provider_id: x.provider.id, patient_id: p.id});
    const rp = gp.visit_reasons.find(v => gp.patient_status !== 'new' || v.new_patient_ok);
    if (!rp || (gp.patient_status === 'new' && !gp.provider.accepting_new_today)) continue;
    guarded.push(['coverage_inactive', {...base, patient_id: p.id, visit_reason_id: rp.id, coverage_id: inactive.id}, 'a plan not active on the visit date is a disabled choice']);
    break;
  }
  const uncovered = H.patients.find(p => !coverageOn(p, s.date));
  if (uncovered) {
    const gp = await ok('providers.get', {provider_id: x.provider.id, patient_id: uncovered.id});
    const rp = gp.visit_reasons.find(v => gp.patient_status !== 'new' || v.new_patient_ok);
    if (rp) { const args = {...base, patient_id: uncovered.id, visit_reason_id: rp.id}; delete args.coverage_id; guarded.push(['coverage_required', args, 'a patient with no plan on that date can only choose self-pay']); }
  }
  if (!guarded.some(gd => gd[0] === 'coverage_required')) seq.notes.push('`coverage_required` needs a patient with no plan on the visit date; this seed has none, so only its wording is shown (the “shown-coverage-required” row). The MCP tests cover the App’s reply.');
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
  seq.write('The App’s real replies: `not_accepting_new_patients` by real clicks (row 2), and ' + real.map(cd => '`' + cd + '`').join(', ') +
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
  await visit(page, host.url, '/search?specialty=pediatrics&zip=' + zip + '&plan=no-such-plan');
  let c = lastCall(page, m, 'search');
  assert.deepEqual([c.args.plan_id, c.result.status], ['no-such-plan', 'not_found'], JSON.stringify(c.result).slice(0, 300));
  assert.equal(await page.getByRole('region', {name: 'Providers'}).getByRole('article').count(), 0, 'no result rows');
  assert.equal(await page.getByRole('heading', {level: 1}).count(), 1);
  assert.match(await page.getByRole('heading', {level: 1}).innerText(), /couldn.t find that plan/i);
  assert.deepEqual(await marks(), ['refused', 'not_found']);
  await noRetry();
  assert.equal(await page.getByRole('main').getByRole('link', {name: 'Search without a plan'}).count(), 1, 'a way on without the plan');
  let agent = await call('search', {specialty_id: 'pediatrics', zip, plan_id: 'no-such-plan'});
  assert.deepEqual([agent.status, agent.applied], ['not_found', false]);
  assert.equal(vtext(await version()), vtext(v0), 'nothing written');
  await seq.step(page, 'unknown-plan', 'Direct visit to /search?specialty=pediatrics&zip=' + zip + '&plan=no-such-plan (no plan has that id): a refusal page (data-code not_found, no Try again) shows “' + await shown() + '”', {since: m, all: true,
    readback: 'search (Agent) {plan_id: "no-such-plan"}: ' + refusal(agent) + '; run version still ' + vtext(v0)});

  // 2. search: a range of 15 days, from an address.
  v0 = await version();
  m = mark(page);
  await visit(page, host.url, '/search?specialty=pediatrics&zip=' + zip + '&from=' + TODAY + '&to=' + to15);
  c = lastCall(page, m, 'search');
  assert.deepEqual([c.args.date_from, c.args.date_to, c.result.status], [TODAY, to15, 'invalid_date_range'], JSON.stringify(c.result).slice(0, 300));
  assert.equal(await page.getByRole('region', {name: 'Providers'}).getByRole('article').count(), 0, 'no result rows');
  assert.deepEqual(await marks(), ['refused', 'invalid_date_range']);
  await noRetry();
  assert.equal(await page.getByRole('main').getByRole('link', {name: 'Search the two weeks from today'}).count(), 1, 'a way on with a range the App searches');
  agent = await call('search', {specialty_id: 'pediatrics', zip, date_from: TODAY, date_to: to15});
  assert.deepEqual([agent.status, agent.applied], ['invalid_date_range', false]);
  const fourteen = await ok('search', {specialty_id: 'pediatrics', zip, date_from: TODAY, date_to: addDays(TODAY, 13)});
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
  const someone = (await ok('search', {specialty_id: 'pediatrics', zip})).results[0];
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
  seq.write('Covered elsewhere as well. The provider who stopped taking the plan last month is shown in the search sequence (row “example-absent”). ' +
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

// The control sweep and the accessibility checks (support/sweep.cjs) write evidence/sequences/control-sweep/report.md.
const sweepCtx = () => ({host, context, newPage, ok, fresh, holdOnProfile, bookable, intakeFor, answerIntake, coverageOn, holder, bookCard, dayCell, timeRe, localDateOf, TODAY, H: () => H});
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
