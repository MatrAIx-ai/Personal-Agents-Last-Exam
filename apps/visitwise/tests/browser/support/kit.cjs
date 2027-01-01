'use strict';
// What every Visitwise browser test shares: one PALE Web Host on 127.0.0.1 (port VISITWISE_TEST_PORT, default 8860), one
// browser, and the helpers that pick records by asking the App (household.get, search, providers.get, availability), never
// by a fixed id. setup() fills `kit`; a test reads kit.page, kit.H (the household) and kit.TODAY. A separate Agent MCP
// connection (`ok`, `call`) reads back what the GUI wrote.
const assert = require('node:assert/strict');
const path = require('node:path');
const {startVisitwise, localInstant, setClockZone, ROOT} = require('./host.cjs');
const {launch, openPage, idle, visit, mark, callsSince, writesSince, VIEWPORT, vtext} = require('./browser.cjs');

const PORT = Number(process.env.VISITWISE_TEST_PORT) || 8860;
const MAIL_PORT = PORT + 1;
const PHONE = {width: 390, height: 844};
const kit = {host: null, browser: null, context: null, page: null, H: null, TODAY: '', PED: '', pages: []};

async function setup() {
  const host = kit.host = await startVisitwise({seed: process.env.VISITWISE_SEED || 'auto', port: PORT});
  process.env.VISITWISE_SEED_LABEL = path.relative(ROOT, host.seedFile);
  process.env.VISITWISE_CLOCK_LABEL = host.data.virtual_now;
  kit.browser = await launch();
  // Clipboard access as a person's browser grants it to the site, so Share copies the profile link at once (headless
  // Chromium otherwise leaves the clipboard request pending for a while before the page falls back to a dialog).
  kit.context = await kit.browser.newContext({viewport: VIEWPORT, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true});
  kit.page = await openPage(kit.context);
  kit.pages.push(kit.page);
  await kit.page.goto(host.accessUrl);
  await idle(kit.page);
  kit.H = await ok('household.get');
  kit.TODAY = kit.H.today;
  setClockZone(kit.H.metro.tz);
  const specs = (await ok('specialties.list')).specialties;
  kit.PED = (specs.find(s => s.id === 'pediatricians') || {}).id;
  assert.ok(kit.PED, 'the App lists a pediatric specialty');
}
async function teardown() {
  if (kit.browser) await kit.browser.close();
  if (kit.host) await kit.host.close();
}

// ---------- the App, read by a separate Agent connection ----------
const call = (name, args = {}) => kit.host.agent.call('visitwise.' + name, args);
async function ok(name, args = {}) {
  const r = await call(name, args);
  assert.equal(r.status, 'ok', name + ' ' + JSON.stringify(args) + ': ' + JSON.stringify(r).slice(0, 300));
  return r;
}
const plainArgs = a => { const x = {...a}; delete x.request_id; delete x.expected_version; return x; };
const clock = async () => (await kit.host.infra.call('env.snapshot')).snapshot.virtual_now;
const soon = async () => localInstant(new Date(Date.parse(await clock()) + 60000));
const event = async (operation, payload, id) => {
  const r = await kit.host.applyEvent({event_id: id || 'evt-gui-' + operation + '-' + Math.random().toString(36).slice(2, 9), at: await soon(), operation: 'visitwise.' + operation, payload});
  assert.equal(r.status, 'committed', operation + ': ' + JSON.stringify(r).slice(0, 300));
  return r;
};
// Reset the run to the loaded seed (Infra env.reset): the clock goes back and everything an earlier test wrote is gone.
async function fresh() {
  const s = await kit.host.infra.call('env.snapshot');
  const r = await kit.host.infra.call('env.reset', {expected_version: s.version});
  assert.equal(r.status, 'ready', JSON.stringify(r).slice(0, 300));
  kit.H = await ok('household.get');
  return r;
}

// ---------- words and dates ----------
const nOf = (n, word) => n.toLocaleString('en-US') + ' ' + word + (n === 1 ? '' : 's');
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const weekday = d => new Date(d + 'T00:00:00Z').getUTCDay();             // 0 Sunday .. 6 Saturday
const utcFmt = opts => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...opts});
const dayOf = (d, opts) => utcFmt(opts).format(new Date(d + 'T00:00:00Z'));
const dayLabel = d => dayOf(d, {weekday: 'short'}) + ' ' + dayOf(d, {month: 'short', day: 'numeric'});
// A visit's time is the office's own: the wall time as the App wrote it, whatever zone the machine is in.
const localDateOf = iso => iso.slice(0, 10);
function timeText(iso) {
  const [, hh, mm] = /T(\d{2}):(\d{2})/.exec(iso);
  return ((+hh % 12) || 12) + ':' + mm + ' ' + (+hh < 12 ? 'AM' : 'PM');
}
const timeRe = iso => new RegExp('^' + esc(timeText(iso)).replace(/\s/g, '\\s') + '$');
// "Thu, Nov 19 at 2:30 PM PT" for a slot id: the label the GUI gives an alternative time.
function slotText(slotId, tz) {
  const m = /:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slotId), date = m[1] + '-' + m[2] + '-' + m[3];
  return dayOf(date, {weekday: 'short', month: 'short', day: 'numeric'}) + ' at ' + timeText(date + 'T' + m[4] + ':' + m[5]) + (tz ? ' ' + tz : '');
}
// The alternatives at the end of a slot_unavailable message: `Alternatives: ["slot:…", …]`.
const alternativesIn = msg => { const m = /Alternatives:\s*(\[[^\]]*\])\s*$/.exec(String(msg || '')); return m ? JSON.parse(m[1]) : []; };

// ---------- the page ----------
async function act(p, locator) { await locator.click(); await idle(p); }
const go = (path_, p = kit.page) => visit(p, kit.host.url, path_);
async function newPage(p) { const pg = await openPage(kit.context); kit.pages.push(pg); if (p) await go(p, pg); return pg; }
const pathOf = (p = kit.page) => new URL(p.url()).pathname;
const paramsOf = (p = kit.page) => new URL(p.url()).searchParams;
const h1 = async (p = kit.page) => (await p.getByRole('heading', {level: 1}).innerText()).replace(/\s+/g, ' ').trim();
const main = (p = kit.page) => p.getByRole('main');
const textOf = async loc => (await loc.innerText()).replace(/\s+/g, ' ').trim();
const allErrors = () => kit.pages.flatMap(p => p.visitwise.errors);
const errorsMark = () => allErrors().length;
const noNewErrors = m => assert.deepEqual(allErrors().slice(m), [], 'no console errors in this test');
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
// A request no control can send: the test sends it through the page's own bridge (gui/src/bridge.js), as the page would,
// with the version the page last read. Returns {reply, since} with the App's real status and message.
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

// ---------- the booking card, the day grids and the booking page ----------
const bookCard = (p = kit.page) => p.getByRole('region', {name: 'Book a visit online'});
const bookBtn = (p = kit.page) => p.getByRole('button', {name: 'Book this visit'});
const alertFor = (p, code) => p.getByRole('alert').and(p.locator('[data-code="' + code + '"]'));
const conflictOf = p => p.getByRole('alert').filter({hasText: 'Changed elsewhere'});
const openCount = n => n ? n + ' open time' + (n === 1 ? '' : 's') : 'no open times';
// A day cell with openings, by its accessible name ("Thu Nov 19: 5 open times"): a link on rows, a toggle on the profile.
function dayCell(scope, date) {
  const name = new RegExp('^' + esc(dayLabel(date)) + ': ');
  return scope.getByRole('link', {name}).or(scope.getByRole('button', {name})).first();
}
// Every day of the first day grid in a scope, as "Thu Nov 19: 5 open times" (a day without openings has no control).
async function gridLabels(scope) {
  const items = await scope.locator('.day-grid').first().getByRole('listitem').evaluateAll(els => els.map(li => {
    const c = li.firstElementChild;
    return {label: (c && c.getAttribute('aria-label')) || '', text: li.innerText.replace(/\s+/g, ' ').trim()};
  }));
  return items.map(i => i.label || i.text.replace(/^(\w{3}) (\w{3} \d{1,2}) No appts$/, '$1 $2: no open times'));
}
const pinsOf = p => p.getByRole('complementary', {name: 'Map'}).getByRole('button', {name: /^\d+\. /})
  .evaluateAll(els => els.map(e => e.getAttribute('aria-label')).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)));
const rowNames = p => p.getByRole('region', {name: 'Providers'}).getByRole('article')
  .evaluateAll(els => els.map(e => { const a = [...e.querySelectorAll('a[href^="/doctor/"]')].find(x => x.textContent.trim()); return a ? a.textContent.trim() : ''; }));

// The household's people.
const mia = () => kit.H.patients.find(p => p.first_name === 'Mia') || kit.H.patients.find(p => p.is_dependent);
const holder = () => kit.H.patients.find(p => p.person_id === kit.H.account_holder_person_id) || kit.H.patients[0];
// A dated record (a coverage, an accepted plan) in force on a date; a null `from` or `to` is open.
const within = (a, date) => (!a.from || a.from <= date) && (!a.to || date < a.to);
const coverageOn = (patient, date) => (patient.coverages || []).find(c => within(c, date) && (c.kind || 'medical') === 'medical') || (patient.coverages || []).find(c => within(c, date));
const savedIds = () => (kit.H.saved_providers || []).map(p => p.id);

// Whether a patient may be booked for a visit reason on a date: reasons that name an age carry `ages` ({from, to}:
// {value, unit day|month}, the patient's age in [from, to)); the App refuses others with patient_not_eligible.
function fitsAge(reason, patient, date = kit.TODAY) {
  const a = reason && reason.ages;
  if (!a || !patient || !patient.birth_date) return true;
  const [by, bm, bd] = patient.birth_date.split('-').map(Number), [y, m, d] = date.split('-').map(Number);
  const months = (y - by) * 12 + (m - bm) - (d < bd ? 1 : 0), days = Math.round((Date.parse(date) - Date.parse(patient.birth_date)) / 86400000);
  const age = unit => (unit === 'day' ? days : months);
  return (!a.from || age(a.from.unit) >= a.from.value) && (!a.to || age(a.to.unit) < a.to.value);
}
const reasonFor = (g, patient, date) => g.visit_reasons.find(v => (g.patient_status !== 'new' || v.new_patient_ok) && fitsAge(v, patient, date));

// Open slots of a provider at one location over the 14 days from `from`, by day.
async function openDays(providerId, locationId, from = kit.TODAY) {
  const a = await ok('providers.availability', {provider_id: providerId, location_id: locationId, date_from: from, date_to: addDays(from, 13)});
  return a.days.map(d => ({date: d.date, open: d.slots.filter(s => s.state === 'open')}));
}
async function slotState(slotId) {
  const [, prv, loc, , ymd] = slotId.split(':'), date = ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8);
  const a = await ok('providers.availability', {provider_id: prv, location_id: loc, date_from: date, date_to: date});
  const s = a.days[0].slots.find(x => x.slot_id === slotId);
  return s ? s.state : 'not listed';
}
// Whether somebody of the household has a visit while this slot runs.
async function clashes(slotId) {
  const [, prv, loc, , ymd] = slotId.split(':'), date = ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8);
  const s = (await ok('providers.availability', {provider_id: prv, location_id: loc, date_from: date, date_to: date})).days[0].slots.find(x => x.slot_id === slotId);
  return (await ok('appointments.list', {when: 'upcoming'})).appointments.some(a => Date.parse(a.start) < Date.parse(s.end) && Date.parse(s.start) < Date.parse(a.end));
}
// The first open slot on the first day at least `after` days ahead with at least `min` open slots, at a time when nobody
// in the household has a visit (the App asks before it books someone in two places at once).
async function pickSlot(providerId, locationId, {after = 1, min = 1, visitType} = {}) {
  const busy = (await ok('appointments.list', {when: 'upcoming'})).appointments;
  for (const d of await openDays(providerId, locationId)) {
    const open = d.open.filter(s => (!visitType || s.visit_type === visitType) && !busy.some(a => Date.parse(a.start) < Date.parse(s.end) && Date.parse(s.start) < Date.parse(a.end)));
    if (d.date >= addDays(kit.TODAY, after) && open.length >= min) return {date: d.date, slot: open[0], open};
  }
  return null;
}
// A provider the account holder can book on their plan, with a slot, plus a visit reason that fits. `where` is a search
// place: near home by default.
async function bookable({after = 1, min = 1, skip = [], where = {zip: kit.H.home_zip}} = {}) {
  const me = holder(), cov = coverageOn(me, kit.TODAY);
  const found = await ok('search', {...where, patient_id: me.id, plan_id: cov.plan_id});
  for (const x of found.results) {
    if (skip.includes(x.provider.id) || (x.patient_status !== 'returning' && !x.accepting_new)) continue;
    const s = await pickSlot(x.provider.id, x.location.id, {after, min, visitType: 'in_person'});
    if (!s || !coverageOn(me, s.date)) continue;
    const g = await ok('providers.get', {provider_id: x.provider.id, patient_id: me.id});
    const reason = reasonFor(g, me, s.date);
    if (reason) return {me, cov, x, s, g, reason, tz: x.location.tz_label};
  }
  throw new Error('no bookable provider for the account holder in ' + JSON.stringify(where));
}
// Hold a time with real clicks on the profile: open /doctor/<id> with the patient, plan, reason and location in the
// query (as a result row links it), click the day cell, then the time. Returns the hold from the receipt.
async function holdOnProfile(p, {provider, location, patient, plan, selfPay = false, reason, slot}) {
  const q = new URLSearchParams();
  if (patient) q.set('patient', patient.id);
  if (selfPay) q.set('plan', 'self'); else if (plan) q.set('plan', plan);
  if (reason) q.set('reason', reason);
  if (location) q.set('loc', location);
  await go('/doctor/' + encodeURIComponent(provider) + '?' + q.toString(), p);
  await act(p, dayCell(bookCard(p), localDateOf(slot.start)));
  const m = mark(p);
  await act(p, bookCard(p).getByRole('button', {name: timeRe(slot.start)}).first());
  const w = committed(p, m, 'slots.hold');
  assert.equal(w.result.hold.slot_id, slot.slot_id, 'the clicked time is the slot held');
  assert.equal(pathOf(p), '/book/' + w.result.hold.hold_id);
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
  const region = p.getByRole('region', {name: 'Questions before the visit'}), given = {};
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
// Hold a bookable time and book it with clicks. Returns the appointment as the App has it.
async function bookOne(got, p = kit.page) {
  await holdOnProfile(p, {provider: got.x.provider.id, location: got.x.location.id, patient: got.me, plan: got.cov.plan_id, reason: got.reason.id, slot: got.s.slot});
  await answerIntake(p, await intakeFor(got.x.provider.id));
  const m = mark(p);
  await act(p, bookBtn(p));
  const w = committed(p, m, 'appointments.book');
  return (await ok('appointments.get', {appointment_id: w.result.appointment.id})).appointment;
}
// The hold as the App keeps it (visitwise.holds.get): status active, expired, released or booked, and its appointment.
const holdOf = async holdId => (await ok('holds.get', {hold_id: holdId})).hold;
const holdText = h => 'holds.get ' + h.hold_id + ': ' + h.status + (h.appointment_id ? ' (' + h.appointment_id + ')' : '') +
  (h.slot_unavailable_reason ? ', slot_unavailable_reason ' + h.slot_unavailable_reason : '');
const bookedOn = async slotId => (await ok('appointments.list', {when: 'upcoming'})).appointments.filter(a => a.slot_id === slotId && a.status === 'booked');
const appointment = async id => (await ok('appointments.get', {appointment_id: id})).appointment;

module.exports = {kit, setup, teardown, PORT, MAIL_PORT, PHONE, call, ok, plainArgs, clock, soon, event, fresh, nOf, esc, addDays, weekday, dayOf, dayLabel, localDateOf, timeText, timeRe, slotText, alternativesIn,
  act, go, newPage, pathOf, paramsOf, h1, main, textOf, allErrors, errorsMark, noNewErrors, lastCall, committed, viaBridge, bookCard, bookBtn, alertFor, conflictOf, openCount, dayCell, gridLabels, pinsOf, rowNames,
  mia, holder, within, coverageOn, savedIds, fitsAge, reasonFor, openDays, slotState, clashes, pickSlot, bookable, holdOnProfile, intakeFor, answerIntake, textOnly, bookOne, holdOf, holdText, bookedOn, appointment,
  mark, callsSince, writesSince, idle, visit, vtext};
