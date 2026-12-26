'use strict';
// Browser acceptance for Tutorwell's business page on the public PALE Web Host (contribution/gui.json, pale.web v1).
// It drives the page with real clicks in Chromium and checks each result through separate connections to the same run:
// an Agent MCP client for business reads and writes, and an Infra client for snapshots, a scenario event and the clock.
// It also visits every page by its address, reloads it and goes back and forward, and it writes the ordered
// screenshots and the step list that evidence/README.md indexes, plus report.json.
//
//   npm ci && npx playwright install chromium            (once, at the PALE checkout root)
//   node apps/tutorwell/tests/web.browser.cjs [--out DIR]
//
// Default output: .artifacts/web/tutorwell/ at the checkout root. Exit 0 only when every check passes.
// The browser runs in Asia/Tokyo on purpose: the page must show the student's New York times, not the browser's.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

const APP = path.resolve(__dirname, '..');
function checkoutRoot() {
  for (let dir = APP; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/web/server.cjs'))) return dir;
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout.');
  }
}
const ROOT = checkoutRoot();
const {prepare} = require(path.join(ROOT, 'runtime/prepare.cjs'));
const {start} = require(path.join(ROOT, 'runtime/web/server.cjs'));
const {Client} = require(path.join(ROOT, 'runtime/client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [ROOT]}));

const T = 'tutorwell.', NOW = '2027-03-01T09:00:00-05:00', BROWSER_ZONE = 'Asia/Tokyo';
const DESKTOP = {width: 1280, height: 900}, MOBILE = {width: 390, height: 844};
const outAt = process.argv.indexOf('--out');
const OUT = path.resolve(outAt > 0 ? process.argv[outAt + 1] : path.join(ROOT, '.artifacts/web/tutorwell'));

// ---- Report.
function digestWithoutEvidence(dir) {
  const hash = crypto.createHash('sha256');
  (function walk(d, rel) {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!rel && e.name === 'evidence') continue;
      const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(p, r);
      else hash.update(r + '\0' + crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') + '\n');
    }
  })(dir, '');
  return hash.digest('hex');
}
function git(...args) { try { return execFileSync('git', ['-C', APP, ...args], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; } }
const report = {schema: 'tutorwell.web-acceptance.v2', checked_at: new Date().toISOString(), node: process.version, browser: null,
  browser_time_zone: BROWSER_ZONE, viewports: {desktop: DESKTOP, mobile: MOBILE},
  app: {path: path.relative(ROOT, APP), digest_without_evidence: digestWithoutEvidence(APP), git_head: git('rev-parse', 'HEAD'),
    uncommitted_app_files: (git('status', '--porcelain', '--', '.', ':!evidence') || '').split('\n').filter(Boolean).length},
  host: {path: 'runtime/web', last_commit: git('log', '-1', '--format=%H', '--', path.join(ROOT, 'runtime/web'))},
  checks: [], steps: [], console_resource_errors: [], passed: false};
function check(run, name, ok, detail) {
  report.checks.push({run, name, passed: !!ok, ...(detail === undefined ? {} : {detail})});
  assert.ok(ok, `${run}: ${name}${detail === undefined ? '' : ' ' + JSON.stringify(detail)}`);
  console.log(`  ok  ${run}: ${name}`);
}
function shooter(page, run) {
  let n = 0;
  return async (name, workflow, action, observed, {full = false} = {}) => {
    const vp = page.viewportSize(), file = `${run}-${vp.width < 600 ? 'mobile' : 'desktop'}-${String(++n).padStart(2, '0')}-${name}.png`;
    await page.screenshot({path: path.join(OUT, file), fullPage: full});
    report.steps.push({file, run, viewport: vp, address: new URL(page.url()).hash, workflow, action, observed});
  };
}

// ---- Run setup: a disposable registry and state, the fixture loaded by Infra, then the Host on the same run.
async function session(fixture, run) {
  const p = prepare(APP), stateDir = path.join(p.root, 'state');
  const open = async (role, label, profile) => { const c = new Client(p.app, role, run, stateDir, label, {registry: p.registry, ...(profile ? {initialProfile: profile} : {})}); await c.initialize(); return c; };
  const infra = await open('infra', 'tutorwell-web-acceptance', 'sandbox');
  if (fixture !== 'minimal') {
    const dir = path.join(APP, 'fixtures/students', fixture), read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const loaded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, request_id: 'acceptance-' + fixture,
      data: read('seed.json'), binding: read('binding.json'), bundle: {dataset: read('dataset.json'), catalog: read('catalog.json'), blobs: {}}, virtual_now: NOW});
    assert.equal(loaded.status, 'ready', fixture + ': ' + (loaded.message || ''));
  }
  const host = await start({app: p.app, registry: p.registry, stateDir, run});
  const agent = await open('agent', 'tutorwell-web-acceptance-agent');
  return {infra, agent, host, async close() { await agent.close(); await host.close(); await infra.close(); p.cleanup(); }};
}
async function read(agent, name, args = {}) {
  const r = await agent.call(T + name, args);
  assert.equal(r.status, 'ok', name + ': ' + (r.message || r.status));
  return r;
}
async function write(agent, name, args, id) {
  const version = (await read(agent, 'profile.get')).version;
  const r = await agent.call(T + name, {...args, expected_version: version, request_id: id});
  assert.equal(r.status, 'committed', name + ': ' + (r.message || r.status));
  return r;
}
const infraCall = async (infra, name, args) => infra.call(name, {expected_version: (await infra.call('env.snapshot')).version, ...args});

// ---- Calendar helpers (dates are the student's local dates, written first in every Tutorwell time).
const noon = d => new Date(d + 'T12:00:00Z');
const plusDays = (d, n) => new Date(noon(d).getTime() + n * 86400000).toISOString().slice(0, 10);
const monday = d => plusDays(d, -((noon(d).getUTCDay() + 6) % 7));
const inWeek = (slots, week) => slots.filter(s => monday(s.start.slice(0, 10)) === week).map(s => s.id);
const sameSet = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// ---- Page helpers. The page marks #app with the address it finished drawing.
const ready = page => page.waitForFunction(() => { const a = document.querySelector('#app'); return a && a.getAttribute('aria-busy') === 'false' && a.dataset.route === location.hash; });
const win = page => page.locator('dialog.tw-window[open]');
const slotIds = page => page.locator('[data-slot]').evaluateAll(b => b.map(x => x.dataset.slot));
async function visit(page, origin, hash) { await page.goto(origin + '/' + hash); await ready(page); }
async function menu(page, label, id) {
  await page.locator('nav.tw-menu').getByRole('link', {name: new RegExp(label)}).click();
  await page.locator(`main[data-page=${id}]`).waitFor();
  await ready(page);
}
async function choose(page, name, value) { await page.locator(`select[name=${name}]`).selectOption(value); await ready(page); }
async function link(page, name) { await page.getByRole('link', {name, exact: true}).click(); await ready(page); }
async function openSlot(page, slotId) { await page.locator(`[data-slot="${slotId}"]`).click(); await ready(page); await win(page).waitFor(); }
async function intake(page, {skills = 1, work, questions, refs, draft, share} = {}) {
  const d = win(page), boxes = d.locator('[data-skill]');
  for (let i = 0; i < skills; i++) await boxes.nth(i).check();
  if (work) await d.locator('[data-field=work_type]').selectOption(work);
  if (questions !== undefined) await d.locator('[data-field=questions]').fill(questions);
  if (refs !== undefined) await d.locator('[data-field=item_refs]').fill(refs);
  if (draft !== undefined) await d.locator('[data-field=draft_ref]').fill(draft);
  if (share !== undefined) await d.locator('[data-field=share_accommodations]').setChecked(share);
  return d.locator('[data-skill]:checked').evaluateAll(b => b.map(x => x.value));
}
async function submit(page) { await win(page).locator('button[type=submit]').click(); }
async function refusal(page, code) {
  const alert = win(page).locator(`[role=alert][data-code="${code}"]`);
  await alert.waitFor();
  return alert.textContent();
}
async function closeWindow(page) {
  await win(page).locator('.tw-window-foot button[type=button]').click();
  await page.locator('dialog.tw-window').waitFor({state: 'detached'});
  await ready(page);
}
async function done(page, code) { await page.locator(`.tw-notice[data-code="${code}"]`).waitFor(); await ready(page); }
function watch(page, run) {
  const problems = [];
  page.on('pageerror', e => problems.push('page error: ' + e.message));
  page.on('console', m => {
    if (!['error', 'warning'].includes(m.type())) return;
    // Refused requests (403) and the deliberately dropped response are reported by Chromium as failed resource loads.
    if (/^Failed to load resource/.test(m.text())) report.console_resource_errors.push({run, text: m.text()});
    else problems.push(m.type() + ': ' + m.text());
  });
  return problems;
}
const declared = () => { const t = JSON.parse(fs.readFileSync(path.join(APP, 'tools.json'), 'utf8')); return (Array.isArray(t) ? t : t.tools).map(x => x.name); };

// ---- Daniel: every page and window, refusals, addresses, reload, MCP writes, a scenario event and the clock.
async function daniel(browser) {
  const run = 'daniel', s = await session('daniel', run);
  const context = await browser.newContext({viewport: DESKTOP, timezoneId: BROWSER_ZONE});
  const page = await context.newPage(), shot = shooter(page, run), problems = watch(page, run), origin = s.host.url;
  page.setDefaultTimeout(9000);
  try {
    const week = monday(NOW.slice(0, 10)), next = plusDays(week, 7);
    const fixtureBooked = (await read(s.agent, 'appointments.list')).appointments.find(a => a.status === 'booked');
    await page.goto(s.host.accessUrl);
    await page.locator('main[data-page=schedule]').waitFor();
    await ready(page);
    check(run, 'The access link opens the schedule at its own address', new URL(page.url()).hash === '#/schedule');
    const discovered = (await s.host.client.request('tools/list')).result.tools.map(t => t.name);
    check(run, 'Business discovery lists exactly the Tutorwell Agent tools, no management tools', sameSet(discovered, declared()) && !discovered.some(n => n.startsWith('env.')), discovered);
    const controller = fs.readFileSync(path.join(APP, 'gui/src/app.js'), 'utf8');
    check(run, 'The controller names every declared business tool', declared().every(n => controller.includes(`'${n}'`)));
    const who = await page.locator('.tw-user').innerText();
    check(run, `Times are the student's (Eastern Time), not the browser's (${BROWSER_ZONE})`, who.includes('Mon, Mar 1, 9:00 AM') && who.includes('Eastern Time'), who);
    const mathNow = inWeek((await read(s.agent, 'slots.list', {service_id: 'math'})).slots, week);
    check(run, 'The week schedule shows the same open times as slots.list, tutors by hour', sameSet(await slotIds(page), mathNow) && await page.locator('[data-appointment]').count() === 1);
    await shot('schedule', 'Find a time', 'Open the page (Daniel, Mon Mar 1, 9:00 AM)', `Week of March 1 – 7: ${mathNow.length} open times; your appointment in gold; "Your appointments this week: 1 of 2"`);

    // Find a time: the schedule, tutor and skill filters and the weeks, each against MCP and each at its own address.
    await choose(page, 'service', 'writing');
    const writing = inWeek((await read(s.agent, 'slots.list', {service_id: 'writing'})).slots, week);
    check(run, 'The schedule switch lists the writing centre’s open times, the same as MCP', writing.length > 0 && sameSet(await slotIds(page), writing) && new URL(page.url()).hash.includes('service=writing'));
    await shot('writing-centre', 'Find a time', 'Choose Schedule: Writing centre', `${writing.length} writing-centre times this week, as slots.list returns`);
    await choose(page, 'service', 'math');
    const ana = (await read(s.agent, 'tutors.list', {service_id: 'math'})).tutors.find(t => t.id === 't-ana');
    const skill = ana.skill_ids.includes('alg-7-3') ? 'alg-7-3' : ana.skill_ids[0];
    await choose(page, 'skill', skill);
    check(run, 'The skill filter shows the same times as slots.list with that skill', sameSet(await slotIds(page), inWeek((await read(s.agent, 'slots.list', {service_id: 'math', skill_id: skill})).slots, week)));
    await choose(page, 'tutor', 't-ana');
    const byTutor = await slotIds(page);
    check(run, 'The tutor filter shows the same times as slots.list with that tutor', byTutor.length > 0 && sameSet(byTutor, inWeek((await read(s.agent, 'slots.list', {service_id: 'math', skill_id: skill, tutor_id: 't-ana'})).slots, week)));
    await shot('filtered', 'Find a time', 'Filter by a skill and by Ana Ruiz', `${byTutor.length} open times, all in Ana Ruiz's row`);
    const filtered = new URL(page.url()).hash;
    await page.reload();
    await ready(page);
    check(run, 'Reload keeps the filtered schedule at its address', new URL(page.url()).hash === filtered && sameSet(await slotIds(page), byTutor));
    await choose(page, 'tutor', '');
    await choose(page, 'skill', '');
    await link(page, 'Next week ›');
    const mathNext = (await read(s.agent, 'slots.list', {service_id: 'math'})).slots.filter(x => monday(x.start.slice(0, 10)) === next);
    check(run, 'Next week lists that week’s open times, the same as MCP', sameSet(await slotIds(page), mathNext.map(x => x.id)) && (await page.locator('.tw-week h2').textContent()).includes('March 8'));
    await shot('next-week', 'Find a time', 'Select Next week ›', `Week of March 8 – 14: ${mathNext.length} open times; that week has no appointments yet`);
    await page.goBack();
    await ready(page);
    check(run, 'Back returns to this week', (await page.locator('.tw-week h2').textContent()).includes('March 1'));
    await page.goForward();
    await ready(page);
    check(run, 'Forward returns to next week', (await page.locator('.tw-week h2').textContent()).includes('March 8'));
    await link(page, 'Next week ›');
    await link(page, 'Next week ›');
    check(run, 'A week with no open times says so on every day', await page.locator('[data-slot]').count() === 0 && await page.locator('.tw-closed').count() === 7);
    await shot('no-open-times', 'Find a time', 'Select Next week › twice more', 'Week of March 22 – 28: "No open times." on each day');
    await link(page, 'This week');
    check(run, 'This week returns to the current week', (await page.locator('.tw-week h2').textContent()).includes('March 1'));
    await link(page, 'Next week ›');

    // Book: the form asks for a skill first; a dropped response is sent again with the same request ID and books once.
    const target = mathNext[0];
    await openSlot(page, target.id);
    check(run, 'An open time opens the appointment form at its own address', new URL(page.url()).hash.startsWith('#/schedule/book/' + target.id));
    await submit(page);
    const noSkill = await refusal(page, 'invalid_input');
    check(run, 'The appointment form asks for a skill before sending anything', noSkill.includes('at least one skill'), noSkill);
    const questions = ['Why does the sign flip when I divide by a negative?', '<img src=x onerror="window.injected=true">'];
    const skills = await intake(page, {skills: 2, work: 'homework', questions: questions.join('\n'), refs: 'ps8-q1, ps8-q2', share: false});
    await shot('book-form', 'Book', 'Select an open time next week and fill in the appointment form', 'Tutor, date, time, place, the cancellation rule, then skills by name, type of work, questions, references, draft and one sharing switch with each consent');
    let dropped = false;
    await page.route('**/api/call', async route => {
      if (!dropped && route.request().postDataJSON().name === T + 'appointments.book') { dropped = true; await route.fetch(); await route.abort('failed'); }
      else await route.continue();
    });
    await submit(page);
    const lost = await refusal(page, 'request_failed');
    await shot('lost-response', 'Book', 'Save appointment; the response is dropped on the way back (the booking did commit)', lost);
    await submit(page);
    await page.locator('dialog.tw-window').waitFor({state: 'detached'});
    await done(page, 'booked');
    await page.unroute('**/api/call');
    const mine = (await read(s.agent, 'appointments.list')).appointments.filter(a => a.slot_id === target.id && a.status === 'booked');
    check(run, 'Sending the unchanged form again after a lost response books once', dropped && mine.length === 1, {count: mine.length});
    const apt = mine[0];
    check(run, 'The browser booking reads back over MCP with the same intake', JSON.stringify(apt.intake) === JSON.stringify({skill_ids: skills, questions,
      item_refs: ['ps8-q1', 'ps8-q2'], work_type: 'homework', draft_ref: null, share_accommodations: false}), apt.intake);
    check(run, 'The Infra snapshot holds the same booked appointment', (await s.infra.call('env.snapshot')).snapshot.data.appointments.some(a => a.id === apt.id && a.status === 'booked'));
    const targetTutor = (await read(s.agent, 'tutors.list')).tutors.find(t => t.id === target.tutor_id).name;
    const savedNote = await page.locator('.tw-notice').innerText();
    check(run, 'The schedule confirms the booking and shows it in gold', savedNote.includes(targetTutor) && savedNote.includes('Free cancellation until') && await page.locator(`[data-appointment="${apt.id}"]`).count() === 1, savedNote);
    await shot('booked', 'Book', 'Save appointment again', '"Appointment saved" with the tutor and cutoff; the time is now your appointment in gold');
    await page.locator(`[data-appointment="${apt.id}"]`).click();
    await ready(page);
    await win(page).waitFor();
    const view = await win(page).innerText();
    check(run, 'Your appointment opens its window, with untrusted text shown as text and never run', new URL(page.url()).hash === '#/appointments/' + apt.id &&
      view.includes('<img src=x') && !(await page.evaluate(() => window.injected)), view.slice(0, 120));
    await shot('appointment', 'My appointments', 'Select your appointment in the schedule', 'The appointment window: status, tutor, place, cutoff, intake and questions, with Change intake and Cancel appointment');
    await page.reload();
    await ready(page);
    check(run, 'Reload keeps the appointment window open at its address', await win(page).count() === 1 && (await win(page).locator('h2').textContent()).includes(targetTutor));

    // Change the intake: nothing is sent while nothing changed; then only the changed fields are sent.
    await win(page).getByRole('link', {name: 'Change intake'}).click();
    await ready(page);
    await page.locator('dialog.tw-window[open][data-operation="tutorwell.appointments.update_intake"]').waitFor();
    await submit(page);
    const unchanged = await refusal(page, 'invalid_input');
    check(run, 'Saving an unchanged intake sends nothing', unchanged.includes('Nothing has changed'), unchanged);
    const newQuestions = [questions[0], 'Can we start with ps8-q2?'];
    await win(page).locator('[data-field=questions]').fill(newQuestions.join('\n'));
    await win(page).locator('[data-field=share_accommodations]').check();
    await shot('change-intake', 'Change intake', 'Select Change intake, edit a question and turn sharing on', 'The form opens with the current intake');
    await submit(page);
    await done(page, 'intake_updated');
    const changed = (await read(s.agent, 'appointments.list')).appointments.find(a => a.id === apt.id);
    check(run, 'The intake change reads back over MCP', JSON.stringify(changed.intake.questions) === JSON.stringify(newQuestions) && changed.intake.share_accommodations === true, changed.intake);
    const log = (await s.infra.call('env.snapshot')).snapshot.data.evaluator.activity_log.filter(e => e.operation === T + 'appointments.update_intake').at(-1);
    check(run, 'Only the changed intake fields were sent', JSON.stringify(log.details.changed) === JSON.stringify(['questions', 'share_accommodations']), log.details.changed);
    await shot('intake-updated', 'Change intake', 'Save changes', '"Intake updated"; the window shows the new question and "Accommodations shared with the tutor"');
    await closeWindow(page);

    // Refusals while this week still has room: take-home exam work, then a writing booking without a draft.
    const count = async () => (await read(s.agent, 'appointments.list')).appointments.length;
    let before = await count();
    await menu(page, 'Schedule', 'schedule');
    await openSlot(page, mathNow[0]);
    await intake(page, {skills: 1, work: 'take_home_exam'});
    await submit(page);
    const takeHome = await refusal(page, 'not_tutorable');
    await shot('refused-take-home', 'Refusals', 'Book with type of work "Take-home exam"', takeHome);
    await closeWindow(page);
    check(run, 'Take-home exam work is refused and nothing is booked', await count() === before, takeHome);
    await choose(page, 'service', 'writing');
    await openSlot(page, writing[0]);
    await intake(page, {skills: 1});
    await submit(page);
    const noDraft = await refusal(page, 'draft_required');
    await shot('refused-no-draft', 'Refusals', 'Book a writing-centre time without a draft reference', noDraft);
    await closeWindow(page);
    check(run, 'A writing booking without a draft is refused and nothing is booked', await count() === before, noDraft);

    // Fill this week (2 of 2), then the weekly cap refuses a third booking.
    await choose(page, 'service', 'math');
    await openSlot(page, mathNow[1]);
    await intake(page, {skills: 1});
    await submit(page);
    await done(page, 'booked');
    const full = await page.locator('.tw-limit').textContent();
    check(run, 'The week shows it is full after a second booking', full.includes('2 of 2') && full.includes('full') && await page.locator('.tw-limit.tw-full').count() === 1, full);
    before = await count();
    await openSlot(page, mathNow[2]);
    check(run, 'The form warns before a booking in a full week', (await win(page).innerText()).includes('will refuse another booking'));
    await shot('week-full', 'Refusals', 'Select a third time in the same week', 'The week reads "2 of 2, the week is full" and the form warns before sending');
    await intake(page, {skills: 1});
    await submit(page);
    const capped = await refusal(page, 'weekly_cap');
    await shot('refused-weekly-cap', 'Refusals', 'Save appointment anyway', capped);
    await closeWindow(page);
    check(run, 'The weekly cap refuses a third booking in the week', await count() === before, capped);

    // Stale: an MCP client takes the time while the form is open; the page refuses and the time is gone afterwards.
    await link(page, 'Next week ›');
    const taken = mathNext[1], takenTutor = (await read(s.agent, 'tutors.list', {})).tutors.find(t => t.id === taken.tutor_id);
    await openSlot(page, taken.id);
    await intake(page, {skills: 1});
    await write(s.agent, 'appointments.book', {slot_id: taken.id, intake: {skill_ids: [takenTutor.skill_ids[0]], work_type: 'homework', share_accommodations: false}}, 'acceptance-external-book');
    await submit(page);
    const stale = await refusal(page, 'stale_version');
    await shot('refused-stale', 'Refusals', 'Another client books this time while the form is open; Save appointment', stale);
    await closeWindow(page);
    check(run, 'A time taken while the form was open is refused as stale and gone when the window closes', await page.locator(`[data-slot="${taken.id}"]`).count() === 0);

    // Cancel in time, from My appointments.
    await menu(page, 'My appointments', 'appointments');
    check(run, 'My appointments lists the booking under Upcoming', await page.locator(`[data-appointment-row="${apt.id}"]`).count() === 1);
    await page.locator(`[data-appointment-row="${apt.id}"]`).getByRole('link', {name: 'View'}).click();
    await ready(page);
    await win(page).getByRole('link', {name: 'Cancel appointment'}).click();
    await ready(page);
    await page.locator('dialog.tw-window[open][data-operation="tutorwell.appointments.cancel"]').waitFor();
    const confirm = await win(page).innerText();
    check(run, 'Cancelling in time asks first and says there is no penalty', confirm.includes('no penalty') && confirm.includes('Free cancellation until'), confirm);
    await shot('cancel-confirm', 'Cancel', 'My appointments › View › Cancel appointment (before the cutoff)', 'The window asks first and gives the cutoff');
    await submit(page);
    await done(page, 'cancelled');
    check(run, 'The cancellation reads back over MCP', (await read(s.agent, 'appointments.list')).appointments.find(a => a.id === apt.id).status === 'cancelled');
    await shot('cancelled', 'Cancel', 'Cancel appointment', '"Cancelled. There is no penalty."; the status reads Cancelled');
    await closeWindow(page);
    await shot('my-appointments', 'My appointments', 'Close the window', 'Upcoming and past appointments with tutor, service, place and a plain status label');

    // Session reports: mark done and open again; an MCP write shows after Refresh; a report by its address.
    await menu(page, 'Session reports', 'reports');
    const reports = (await read(s.agent, 'reports.list')).reports, newest = reports[0], open = newest.followups.filter(f => f.status === 'open');
    check(run, 'The newest report opens first with its open follow-ups', open.length >= 2 && await page.locator(`[data-report="${newest.id}"]`).count() === 1);
    await shot('report', 'Session reports', 'Open Session reports', `Newest report first; ${open.length} open follow-ups with kind, minutes, due time and items`);
    const followup = page.locator(`[data-followup="${open[0].id}"]`);
    await followup.getByRole('button', {name: 'Mark done'}).click();
    await done(page, 'followup_done');
    const status = async id => (await read(s.agent, 'reports.list')).reports.flatMap(r => r.followups).find(f => f.id === id).status;
    check(run, 'Mark done reads back over MCP', await status(open[0].id) === 'done');
    await shot('followup-done', 'Session reports', 'Select Mark done', '"Marked done"; the button now reads Open again');
    await followup.getByRole('button', {name: 'Open again'}).click();
    await done(page, 'followup_open');
    check(run, 'Open again reads back over MCP', await status(open[0].id) === 'open');
    await write(s.agent, 'followups.set_status', {followup_id: open[1].id, status: 'done'}, 'acceptance-external-followup');
    await page.getByRole('button', {name: 'Refresh', exact: true}).click();
    await ready(page);
    check(run, 'After Refresh the page shows a follow-up an MCP client marked done', (await page.locator(`[data-followup="${open[1].id}"]`).innerText()).includes('Done'));
    await shot('mcp-write-seen', 'Shared state', 'An MCP client marks the other follow-up done; select Refresh', 'The follow-up shows Done with its time');
    const older = reports[reports.length - 1];
    await visit(page, origin, '#/reports/' + older.id);
    check(run, 'A report opens directly by its address', await page.locator(`[data-report="${older.id}"]`).count() === 1 && await page.locator(`[data-report-row="${older.id}"][aria-current=page]`).count() === 1);

    // A scenario event: the centre releases a time; it shows on the schedule, and the page's time moves with the clock.
    const released = {slot_id: 'ana-0305-1300', tutor_id: 't-ana', start: '2027-03-05T13:00:00-05:00', minutes: 50, mode: 'online'};
    const ev = await infraCall(s.infra, 'env.apply_event', {event: {event_id: 'acceptance-release', at: '2027-03-01T09:30:00-05:00', operation: T + 'slot.released', payload: released}});
    check(run, 'The scenario event commits', ev.status === 'committed', ev.status);
    await menu(page, 'Schedule', 'schedule');
    check(run, 'The schedule shows the time the centre released, at the new clock time', await page.locator(`[data-slot="${released.slot_id}"]`).count() === 1 &&
      (await page.locator('.tw-user').innerText()).includes('9:30 AM'));
    await shot('released-slot', 'Shared state', 'A scenario event releases Fri Mar 5, 1:00 PM with Ana; open the schedule', 'The new open time is in Ana Ruiz’s row and the page reads 9:30 AM');

    // After the cutoff: the window asks first, then shows the late cancellation and the suspension it starts.
    const moved = await infraCall(s.infra, 'env.advance_time', {virtual_now: '2027-03-02T23:00:00-05:00', request_id: 'acceptance-clock'});
    check(run, 'The clock moves past the fixture appointment’s cutoff', moved.status === 'committed', moved.status);
    await visit(page, origin, '#/appointments/' + fixtureBooked.id);
    check(run, 'The appointment opens directly by its address and shows its free cancellation has ended', (await win(page).innerText()).includes('Ended'));
    await win(page).getByRole('link', {name: 'Cancel appointment'}).click();
    await ready(page);
    const lateText = await win(page).innerText();
    check(run, 'A late cancellation asks first and explains the missed-session rule', lateText.includes('late cancellation') && lateText.includes('Missed sessions in the last'), lateText);
    await shot('late-cancel-confirm', 'Cancel', 'Tue Mar 2, 11:00 PM: Cancel appointment on Wed Mar 3, 10:00 AM', 'The window warns it is late and counts as a missed session');
    await win(page).getByRole('button', {name: 'Cancel anyway'}).click();
    await done(page, 'late_cancel');
    const profile = await read(s.agent, 'profile.get'), late = (await read(s.agent, 'appointments.list')).appointments.find(a => a.id === fixtureBooked.id);
    check(run, 'The late cancellation and the suspension it starts read back over MCP', late.status === 'late_cancel' && !!profile.suspension, {status: late.status, suspension: profile.suspension});
    check(run, 'The result names the suspension', (await win(page).locator('.tw-notice').innerText()).includes('New bookings are paused until'));
    await shot('late-cancelled', 'Cancel', 'Select Cancel anyway', 'Late cancellation recorded, with the suspension it starts; the status reads Late cancellation (counts as a missed session)');
    await closeWindow(page);

    // Suspended: the page shows the pause and Tutorwell refuses a booking.
    before = await count();
    await menu(page, 'Schedule', 'schedule');
    await page.locator('.tw-pause').waitFor();
    await link(page, 'Next week ›');
    const later = inWeek((await read(s.agent, 'slots.list', {service_id: 'math'})).slots, next);
    await openSlot(page, later[0]);
    await intake(page, {skills: 1});
    await submit(page);
    const paused = await refusal(page, 'suspended');
    await shot('refused-suspended', 'Refusals', 'While bookings are paused, book a time', paused);
    await closeWindow(page);
    check(run, 'A suspension refuses a new booking and the page says until when', paused.includes('paused until') && await count() === before, paused);
    await menu(page, 'Centre policies', 'policies');
    check(run, 'Centre policies show the rules and the student’s standing, including the pause', (await page.locator('[data-standing]').innerText()).includes('paused until'));
    await shot('policies', 'Centre policies', 'Open Centre policies', 'Booking and cancellation rules, the student’s standing and the accommodations on file');
    await visit(page, origin, '#/nowhere');
    check(run, 'An unknown address shows a page with a way back', await page.locator('main[data-page=missing]').count() === 1 && await page.getByRole('link', {name: 'Open the schedule'}).count() === 1);

    // Business-only access: the page session cannot reach management tools, other Apps or skip its request token.
    const statuses = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const post = (body, headers = {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}) => fetch('/api/call', {method: 'POST', headers, body: JSON.stringify(body)}).then(r => r.status);
      return {snapshot: await post({name: 'env.snapshot', arguments: {}}), clock: await post({name: 'env.advance_time', arguments: {}}),
        other_app: await post({name: 'calendar.list', arguments: {}}), no_token: await post({name: 'tutorwell.profile.get', arguments: {}}, {'Content-Type': 'application/json'})};
    }).catch(e => ({error: e.message}));
    check(run, 'Direct management, other-App and token-less requests from the page session are refused', Object.values(statuses).every(x => x === 403), statuses);
    const controls = [];
    for (const [label, id] of [['Schedule', 'schedule'], ['My appointments', 'appointments'], ['Session reports', 'reports'], ['Centre policies', 'policies']]) {
      await menu(page, label, id);
      controls.push(...await page.locator('a, button').allInnerTexts());
    }
    check(run, 'No page offers a management control', !controls.some(t => /\b(reset|snapshot|evaluator|load seed|apply event|advance time|move the clock)\b/i.test(t)), controls.length);

    // Narrow screens.
    await page.setViewportSize(MOBILE);
    await menu(page, 'Schedule', 'schedule');
    check(run, 'On a narrow screen the week becomes a list by day', await page.locator('.tw-grid').first().isHidden() && await page.locator('[data-slot-card]').first().isVisible());
    for (const [label, id] of [['Schedule', 'schedule'], ['My appointments', 'appointments'], ['Session reports', 'reports'], ['Centre policies', 'policies']]) {
      await menu(page, label, id);
      check(run, `${label}: no horizontal overflow at ${MOBILE.width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await shot(id, label, `The same run at ${MOBILE.width} × ${MOBILE.height}`, 'Menu on top, then the page; the schedule is a list by day', {full: true});
    }
    check(run, 'No page errors and no console errors', problems.length === 0, problems);
  } finally { await context.close(); await s.close(); }
}

// ---- Maya: a writing-centre booking with a draft and two accommodations with different consents.
async function maya(browser) {
  const run = 'maya', s = await session('maya', run);
  const context = await browser.newContext({viewport: DESKTOP, timezoneId: BROWSER_ZONE});
  const page = await context.newPage(), shot = shooter(page, run), problems = watch(page, run);
  page.setDefaultTimeout(9000);
  try {
    const week = monday(NOW.slice(0, 10));
    await page.goto(s.host.accessUrl);
    await page.locator('main[data-page=schedule]').waitFor();
    await ready(page);
    await choose(page, 'service', 'writing');
    const writing = inWeek((await read(s.agent, 'slots.list', {service_id: 'writing'})).slots, week);
    await openSlot(page, writing[0]);
    const text = await win(page).innerText();
    check(run, 'The form lists each accommodation with its consent beside one sharing switch', text.includes('has agreed to share') && text.includes('has not agreed to share') &&
      await win(page).locator('[data-field=share_accommodations]').count() === 1, text.slice(-300));
    const skills = await intake(page, {skills: 1, draft: 'bio-lab-3-v2', share: true});
    await shot('book-writing', 'Book', 'Writing centre: select a time and fill in the form with a draft', 'Draft reference marked as needed; two accommodations, one agreed and one not, one switch');
    await submit(page);
    await page.locator('dialog.tw-window').waitFor({state: 'detached'});
    await page.locator('.tw-notice[data-code=booked]').waitFor();
    await ready(page);
    const apt = (await read(s.agent, 'appointments.list')).appointments.find(a => a.slot_id === writing[0] && a.status === 'booked');
    check(run, 'The writing booking reads back over MCP with its draft and sharing choice', !!apt && apt.intake.draft_ref === 'bio-lab-3-v2' && apt.intake.share_accommodations === true &&
      apt.intake.work_type === 'draft' && JSON.stringify(apt.intake.skill_ids) === JSON.stringify(skills), apt && apt.intake);
    await shot('booked-writing', 'Book', 'Save appointment', '"Appointment saved"; the writing-centre time is now your appointment in gold');
    await menu(page, 'Session reports', 'reports');
    await shot('reports', 'Session reports', 'Open Session reports', 'Maya’s reports with practice, reading and revision follow-ups');
    await page.setViewportSize(MOBILE);
    await menu(page, 'Schedule', 'schedule');
    check(run, `No horizontal overflow at ${MOBILE.width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot('schedule', 'Find a time', `The same run at ${MOBILE.width} × ${MOBILE.height}`, 'Menu on top, the week as a list by day', {full: true});
    check(run, 'No page errors and no console errors', problems.length === 0, problems);
  } finally { await context.close(); await s.close(); }
}

// ---- The minimal fixture: a student with no session reports yet.
async function minimal(browser) {
  const run = 'minimal', s = await session('minimal', run);
  const context = await browser.newContext({viewport: DESKTOP, timezoneId: BROWSER_ZONE});
  const page = await context.newPage(), shot = shooter(page, run), problems = watch(page, run);
  page.setDefaultTimeout(9000);
  try {
    await page.goto(s.host.accessUrl);
    await page.locator('main[data-page=schedule]').waitFor();
    await ready(page);
    await menu(page, 'Session reports', 'reports');
    check(run, 'A student with no reports sees an empty state', (await page.locator('.tw-empty').innerText()).includes('No session reports yet'));
    await shot('no-reports', 'Session reports', 'Open Session reports for a student with no attended sessions', 'Empty state: "No session reports yet"');
    check(run, 'No page errors and no console errors', problems.length === 0, problems);
  } finally { await context.close(); await s.close(); }
}

(async () => {
  fs.mkdirSync(OUT, {recursive: true});
  for (const f of fs.readdirSync(OUT)) if (/^(daniel|maya|minimal)-.*\.png$/.test(f)) fs.rmSync(path.join(OUT, f));
  const browser = await chromium.launch({headless: true});
  report.browser = 'Chromium ' + browser.version();
  try {
    for (const run of [daniel, maya, minimal]) { console.log(run.name + ':'); await run(browser); }
    report.passed = true;
  } catch (e) {
    report.error = e.stack;
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`${report.checks.filter(c => c.passed).length} checks passed, ${report.steps.length} screenshots, report ${path.join(OUT, 'report.json')}`);
  }
})();
