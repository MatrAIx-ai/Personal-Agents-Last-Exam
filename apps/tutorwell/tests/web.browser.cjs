'use strict';
// Browser acceptance for Tutorwell's business page on the public PALE Web Host (contribution/gui.json, pale.web v1).
// It drives the page with real clicks in Chromium and checks each result through separate connections to the same run:
// an Agent MCP client for business reads and writes, and an Infra client for snapshots, a scenario event and the clock.
// It writes the ordered screenshots and the step list that evidence/README.md indexes, plus report.json.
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
const report = {schema: 'tutorwell.web-acceptance.v1', checked_at: new Date().toISOString(), node: process.version, browser: null,
  browser_time_zone: BROWSER_ZONE, viewports: {desktop: DESKTOP, mobile: MOBILE},
  app: {path: path.relative(ROOT, APP), digest_without_evidence: digestWithoutEvidence(APP), git_head: git('rev-parse', 'HEAD'),
    uncommitted_app_files: (git('status', '--porcelain', '--', '.') || '').split('\n').filter(Boolean).length},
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
    report.steps.push({file, run, viewport: vp, workflow, action, observed});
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

// ---- Page helpers.
const idle = page => page.locator('#app[aria-busy=false]').waitFor();
const dialog = page => page.locator('dialog.tw-dialog[open]');
const slotIds = page => page.locator('#records [data-slot]').evaluateAll(b => b.map(x => x.dataset.slot));
const SECTION = {'Find a time': '.tw-find', 'My appointments': '.tw-appointments', 'Reports and follow-ups': '.tw-reports'};
async function go(page, name) {
  await page.locator('nav').getByRole('button', {name: new RegExp(name)}).click();
  await page.locator('#records ' + SECTION[name]).waitFor();
  await idle(page);
}
async function refresh(page) { await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle(page); }
async function thisWeek(page) {
  while (await page.getByRole('button', {name: 'Previous week'}).isEnabled()) {
    await page.getByRole('button', {name: 'Previous week'}).click();
  }
  await page.locator('.tw-week h3', {hasText: 'This week'}).waitFor();
}
async function nextWeek(page) {
  await page.getByRole('button', {name: 'Next week'}).click();
  await page.locator('.tw-week h3', {hasText: 'Week of'}).waitFor();
}
async function service(page, title) {
  const button = page.locator('.tw-segment').getByRole('button', {name: title});
  if (await button.getAttribute('aria-pressed') !== 'true') { await button.click(); await idle(page); }
}
async function pick(page, slotId) {
  await page.locator(`[data-slot="${slotId}"]`).click();
  await page.locator('.detail').getByRole('button', {name: 'Book this time'}).waitFor();
}
async function openBooking(page, slotId) {
  await pick(page, slotId);
  await page.locator('.detail').getByRole('button', {name: 'Book this time'}).click();
  await dialog(page).waitFor();
}
async function intake(page, {skills = 1, work, questions, refs, draft, share} = {}) {
  const d = dialog(page), boxes = d.locator('[data-skill]');
  for (let i = 0; i < skills; i++) await boxes.nth(i).check();
  if (work) await d.locator('[data-field=work_type]').selectOption(work);
  if (questions !== undefined) await d.locator('[data-field=questions]').fill(questions);
  if (refs !== undefined) await d.locator('[data-field=item_refs]').fill(refs);
  if (draft !== undefined) await d.locator('[data-field=draft_ref]').fill(draft);
  if (share !== undefined) await d.locator('[data-field=share_accommodations]').setChecked(share);
  return d.locator('[data-skill]:checked').evaluateAll(b => b.map(x => x.value));
}
async function submit(page) { await dialog(page).locator('button[type=submit]').click(); }
async function refusal(page, code) {
  const alert = dialog(page).locator(`[role=alert][data-code="${code}"]`);
  await alert.waitFor();
  return alert.textContent();
}
async function closeDialog(page) {
  await dialog(page).locator('.form-actions button[type=button]').click();
  await page.locator('dialog.tw-dialog').waitFor({state: 'detached'});
}
async function sent(page, code) {
  await page.locator('dialog.tw-dialog').waitFor({state: 'detached'});
  await page.locator(`.tw-notice[data-code="${code}"]`).waitFor();
  await idle(page);
}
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

// ---- Daniel: every workflow, refusal, reload, MCP write, scenario event and the clock.
async function daniel(browser) {
  const run = 'daniel', s = await session('daniel', run);
  const context = await browser.newContext({viewport: DESKTOP, timezoneId: BROWSER_ZONE});
  const page = await context.newPage(), shot = shooter(page, run), problems = watch(page, run);
  page.setDefaultTimeout(8000);
  try {
    const week = monday(NOW.slice(0, 10)), next = plusDays(week, 7);
    const fixtureBooked = (await read(s.agent, 'appointments.list')).appointments.find(a => a.status === 'booked');
    await page.goto(s.host.accessUrl);
    await page.locator('#records .tw-find').waitFor();
    await idle(page);
    check(run, 'The public Host serves the Tutorwell page from its pale.web extension', true);
    const discovered = (await s.host.client.request('tools/list')).result.tools.map(t => t.name);
    check(run, 'Business discovery lists exactly the Tutorwell Agent tools, no management tools', sameSet(discovered, declared()) && !discovered.some(n => n.startsWith('env.')), discovered);
    const controller = fs.readFileSync(path.join(APP, 'gui/src/app.js'), 'utf8');
    check(run, 'The controller names every declared business tool', declared().every(n => controller.includes(`'${n}'`)));
    const asOf = await page.locator('.tw-asof').first().textContent();
    check(run, `Times are the student's (Eastern Time), not the browser's (${BROWSER_ZONE})`, asOf.includes('Mon, Mar 1, 9:00 AM') && asOf.includes('Eastern Time'), asOf);
    await shot('find-start', 'Find a time', 'Open the page (Daniel, Mon Mar 1, 9:00 AM)', `This week, math tutoring: ${(await slotIds(page)).length} open times; "${await page.locator('.tw-week-count').textContent()}"`);

    // Find a time: service, skill and tutor filters, week, search and the empty state, each against MCP.
    await service(page, 'Writing centre');
    const writing = await slotIds(page), wantWriting = inWeek((await read(s.agent, 'slots.list', {service_id: 'writing'})).slots, week);
    check(run, 'The service switch lists the writing centre’s open times, the same as MCP', writing.length > 0 && sameSet(writing, wantWriting), {page: writing, mcp: wantWriting});
    await shot('writing-centre', 'Find a time', 'Choose Writing centre', `${writing.length} writing-centre times this week, as slots.list returns`);
    await service(page, 'Math and statistics tutoring');
    const ana = (await read(s.agent, 'tutors.list', {service_id: 'math'})).tutors.find(t => t.id === 't-ana');
    const skill = ana.skill_ids.includes('alg-7-3') ? 'alg-7-3' : ana.skill_ids[0];
    await page.locator('select[aria-label=Skill]').selectOption(skill);
    await idle(page);
    const bySkill = await slotIds(page), wantSkill = inWeek((await read(s.agent, 'slots.list', {service_id: 'math', skill_id: skill})).slots, week);
    check(run, 'The skill filter shows the same times as slots.list with that skill', sameSet(bySkill, wantSkill), {page: bySkill, mcp: wantSkill});
    await page.locator('select[aria-label=Tutor]').selectOption('t-ana');
    await idle(page);
    const byTutor = await slotIds(page), wantTutor = inWeek((await read(s.agent, 'slots.list', {service_id: 'math', skill_id: skill, tutor_id: 't-ana'})).slots, week);
    check(run, 'The tutor filter shows the same times as slots.list with that tutor', byTutor.length > 0 && sameSet(byTutor, wantTutor), {page: byTutor, mcp: wantTutor});
    await shot('filtered', 'Find a time', 'Filter by a skill and by Ana Ruiz', `${byTutor.length} times, all with Ana Ruiz`);
    await page.locator('select[aria-label=Tutor]').selectOption('');
    await idle(page);
    await page.locator('select[aria-label=Skill]').selectOption('');
    await idle(page);
    await nextWeek(page);
    const mathNext = (await read(s.agent, 'slots.list', {service_id: 'math'})).slots.filter(x => monday(x.start.slice(0, 10)) === next);
    check(run, 'Next week lists that week’s open times, the same as MCP', sameSet(await slotIds(page), mathNext.map(x => x.id)));
    await shot('next-week', 'Find a time', 'Select › (next week)', `Week of Mar 8 – 14: ${mathNext.length} open math times; that week has no bookings yet`);
    const search = page.locator('.toolbar input[type=search]');
    await search.fill('Kofi');
    await idle(page);
    const subtitles = await page.locator('#records [data-slot] .record-subtitle').allTextContents();
    check(run, 'Search narrows the open times to the matching tutor', subtitles.length > 0 && subtitles.every(t => t.includes('Kofi Mensah')), subtitles);
    await search.fill('Nobody at all');
    await idle(page);
    await page.locator('#records .empty', {hasText: 'No open times this week'}).waitFor();
    check(run, 'A week with no matching open times says so', true);
    await shot('no-open-times', 'Find a time', 'Search for a tutor who does not exist', 'Empty state: "No open times this week"');
    await search.fill('');
    await idle(page);

    // Book: the form asks for a skill first; a dropped response is resent with the same request ID and books once.
    const target = mathNext[0];
    await pick(page, target.id);
    await shot('slot-selected', 'Book', 'Select an open time next week', 'Details: tutor, service, mode, that week’s count and the cancellation rule');
    await page.locator('.detail').getByRole('button', {name: 'Book this time'}).click();
    await dialog(page).waitFor();
    await submit(page);
    const noSkill = await refusal(page, 'invalid_input');
    check(run, 'The booking form asks for a skill before sending anything', noSkill.includes('at least one skill'), noSkill);
    const questions = ['Why does the sign flip when I divide by a negative?', '<img src=x onerror="window.injected=true">'];
    const skills = await intake(page, {skills: 2, work: 'homework', questions: questions.join('\n'), refs: 'ps8-q1, ps8-q2', share: false});
    await shot('book-form', 'Book', 'Select Book this time and fill in the intake', 'Skills by name, type of work, questions, references, draft, one accommodations switch with each consent');
    let dropped = false;
    await page.route('**/api/call', async route => {
      if (!dropped && route.request().postDataJSON().name === T + 'appointments.book') { dropped = true; await route.fetch(); await route.abort('failed'); }
      else await route.continue();
    });
    await submit(page);
    const lost = await refusal(page, 'request_failed');
    await shot('lost-response', 'Book', 'Submit; the response is dropped on the way back (the booking did commit)', lost);
    await submit(page);
    await sent(page, 'booked');
    await page.unroute('**/api/call');
    const mine = (await read(s.agent, 'appointments.list')).appointments.filter(a => a.slot_id === target.id && a.status === 'booked');
    check(run, 'Sending the unchanged form again after a lost response books once', dropped && mine.length === 1, {count: mine.length});
    const apt = mine[0];
    check(run, 'The browser booking reads back over MCP with the same intake', JSON.stringify(apt.intake) === JSON.stringify({skill_ids: skills, questions,
      item_refs: ['ps8-q1', 'ps8-q2'], work_type: 'homework', draft_ref: null, share_accommodations: false}), apt.intake);
    check(run, 'The Infra snapshot holds the same booked appointment', (await s.infra.call('env.snapshot')).snapshot.data.appointments.some(a => a.id === apt.id && a.status === 'booked'));
    const booked = await page.locator('.detail article').innerText(), targetTutor = (await read(s.agent, 'tutors.list')).tutors.find(t => t.id === target.tutor_id).name;
    check(run, 'The confirmation names the tutor and the cancellation cutoff', booked.includes('Booked') && booked.includes(targetTutor) && booked.includes('Free cancellation until'), booked.slice(0, 200));
    check(run, 'Untrusted intake text is shown as text and never runs', booked.includes('<img src=x') && !(await page.evaluate(() => window.injected)));
    await shot('booked', 'Book', 'Send again', 'Booked; My appointments opens on it with the cutoff; the HTML question shows as plain text');
    await page.reload();
    await page.locator('#records .tw-appointments').waitFor();
    await idle(page);
    check(run, 'After a reload the booking is still listed', await page.locator(`[data-appointment="${apt.id}"]`).count() === 1);

    // Change the intake: nothing is sent while nothing changed; then only the changed fields are sent.
    await page.locator(`[data-appointment="${apt.id}"]`).click();
    await page.locator(`.detail article[data-appointment="${apt.id}"]`).waitFor();
    await page.getByRole('button', {name: 'Change intake'}).click();
    await dialog(page).waitFor();
    await submit(page);
    const unchanged = await refusal(page, 'invalid_input');
    check(run, 'Saving an unchanged intake sends nothing', unchanged.includes('Nothing has changed'), unchanged);
    const newQuestions = [questions[0], 'Can we start with ps8-q2?'];
    await dialog(page).locator('[data-field=questions]').fill(newQuestions.join('\n'));
    await dialog(page).locator('[data-field=share_accommodations]').check();
    await shot('change-intake', 'Change intake', 'Select Change intake, edit a question and turn sharing on', 'The form opens with the current intake');
    await submit(page);
    await sent(page, 'intake_updated');
    const changed = (await read(s.agent, 'appointments.list')).appointments.find(a => a.id === apt.id);
    check(run, 'The intake change reads back over MCP', JSON.stringify(changed.intake.questions) === JSON.stringify(newQuestions) && changed.intake.share_accommodations === true, changed.intake);
    const log = (await s.infra.call('env.snapshot')).snapshot.data.evaluator.activity_log.filter(e => e.operation === T + 'appointments.update_intake').at(-1);
    check(run, 'Only the changed intake fields were sent', JSON.stringify(log.details.changed) === JSON.stringify(['questions', 'share_accommodations']), log.details.changed);
    await shot('intake-updated', 'Change intake', 'Save changes', '"Intake updated"; the new question and "Accommodations shared with the tutor" show');

    // Refusals while this week still has room: take-home exam work, then a writing booking without a draft.
    const count = async () => (await read(s.agent, 'appointments.list')).appointments.length;
    let before = await count();
    await go(page, 'Find a time');
    await thisWeek(page);
    const mathNow = inWeek((await read(s.agent, 'slots.list', {service_id: 'math'})).slots, week);
    await openBooking(page, mathNow[0]);
    await intake(page, {skills: 1, work: 'take_home_exam'});
    await submit(page);
    const takeHome = await refusal(page, 'not_tutorable');
    await shot('refused-take-home', 'Refusals', 'Book with type of work "Take-home exam"', takeHome);
    await closeDialog(page);
    check(run, 'Take-home exam work is refused and nothing is booked', await count() === before, takeHome);
    await service(page, 'Writing centre');
    const writingNow = inWeek((await read(s.agent, 'slots.list', {service_id: 'writing'})).slots, week);
    await openBooking(page, writingNow[0]);
    await intake(page, {skills: 1});
    await submit(page);
    const noDraft = await refusal(page, 'draft_required');
    await shot('refused-no-draft', 'Refusals', 'Book a writing-centre time without a draft reference', noDraft);
    await closeDialog(page);
    check(run, 'A writing booking without a draft is refused and nothing is booked', await count() === before, noDraft);

    // Fill this week (2 of 2), then the weekly cap refuses a third booking.
    await service(page, 'Math and statistics tutoring');
    await openBooking(page, mathNow[1]);
    await intake(page, {skills: 1});
    await submit(page);
    await sent(page, 'booked');
    await go(page, 'Find a time');
    await thisWeek(page);
    const full = await page.locator('.tw-week-count').textContent();
    check(run, 'The week shows it is full after a second booking', full.includes('2 of 2') && full.includes('full'), full);
    before = await count();
    await pick(page, mathNow[2]);
    await shot('week-full', 'Refusals', 'Select a third time in the same week', 'The week reads "2 of 2 ... the week is full" and the details warn before booking');
    await page.locator('.detail').getByRole('button', {name: 'Book this time'}).click();
    await dialog(page).waitFor();
    await intake(page, {skills: 1});
    await submit(page);
    const capped = await refusal(page, 'weekly_cap');
    await shot('refused-weekly-cap', 'Refusals', 'Book it anyway', capped);
    await closeDialog(page);
    check(run, 'The weekly cap refuses a third booking in the week', await count() === before, capped);

    // Stale: an MCP client takes the slot while the form is open; the page refuses and the slot is gone after Refresh.
    await nextWeek(page);
    const taken = mathNext[1], takenTutor = (await read(s.agent, 'tutors.list', {})).tutors.find(t => t.id === taken.tutor_id);
    await openBooking(page, taken.id);
    await intake(page, {skills: 1});
    await write(s.agent, 'appointments.book', {slot_id: taken.id, intake: {skill_ids: [takenTutor.skill_ids[0]], work_type: 'homework', share_accommodations: false}}, 'acceptance-external-book');
    await submit(page);
    const stale = await refusal(page, 'stale_version');
    await shot('refused-stale', 'Refusals', 'Another client books this time while the form is open; submit', stale);
    await closeDialog(page);
    await refresh(page);
    check(run, 'A time taken while the form was open is refused as stale and gone after Refresh', await page.locator(`[data-slot="${taken.id}"]`).count() === 0);

    // Cancel in time.
    await go(page, 'My appointments');
    await page.locator(`[data-appointment="${apt.id}"]`).click();
    await page.locator(`.detail article[data-appointment="${apt.id}"]`).waitFor();
    await page.getByRole('button', {name: 'Cancel appointment'}).click();
    await dialog(page).waitFor();
    const confirm = await dialog(page).innerText();
    check(run, 'Cancelling in time asks first and says there is no penalty', confirm.includes('no penalty') && confirm.includes('Free cancellation until'), confirm);
    await shot('cancel-confirm', 'Cancel', 'Select Cancel appointment (before the cutoff)', 'The page asks first and gives the cutoff');
    await submit(page);
    await sent(page, 'cancelled');
    check(run, 'The cancellation reads back over MCP', (await read(s.agent, 'appointments.list')).appointments.find(a => a.id === apt.id).status === 'cancelled');
    await shot('cancelled', 'Cancel', 'Confirm', '"Cancelled. There is no penalty."; the label reads Cancelled');

    // Reports and follow-ups: mark done and open again; then an MCP write shows after Refresh.
    await go(page, 'Reports and follow-ups');
    const reports = (await read(s.agent, 'reports.list')).reports, newest = reports[0], open = newest.followups.filter(f => f.status === 'open');
    check(run, 'The newest report opens first with its open follow-ups', open.length >= 2 && await page.locator(`.detail article[data-report="${newest.id}"]`).count() === 1);
    await shot('report', 'Reports and follow-ups', 'Open Reports and follow-ups', `Newest report first; ${open.length} open follow-ups with kind, minutes, due time and items`);
    const followup = page.locator(`[data-followup="${open[0].id}"]`);
    await followup.getByRole('button', {name: 'Mark done'}).click();
    await page.locator('.tw-notice[data-code=followup_done]').waitFor();
    await idle(page);
    const status = async id => (await read(s.agent, 'reports.list')).reports.flatMap(r => r.followups).find(f => f.id === id).status;
    check(run, 'Mark done reads back over MCP', await status(open[0].id) === 'done');
    await shot('followup-done', 'Reports and follow-ups', 'Select Mark done', '"Marked done"; the button now reads Open again');
    await followup.getByRole('button', {name: 'Open again'}).click();
    await page.locator('.tw-notice[data-code=followup_open]').waitFor();
    await idle(page);
    check(run, 'Open again reads back over MCP', await status(open[0].id) === 'open');
    await write(s.agent, 'followups.set_status', {followup_id: open[1].id, status: 'done'}, 'acceptance-external-followup');
    await refresh(page);
    check(run, 'After Refresh the page shows a follow-up an MCP client marked done', (await page.locator(`[data-followup="${open[1].id}"]`).innerText()).includes('Done'));
    await shot('mcp-write-seen', 'Shared state', 'An MCP client marks the other follow-up done; select Refresh', 'The follow-up shows Done with its time');

    // A scenario event: the centre releases a slot; it shows after Refresh, and the page's time moves with the clock.
    const released = {slot_id: 'ana-0305-1300', tutor_id: 't-ana', start: '2027-03-05T13:00:00-05:00', minutes: 50, mode: 'online'};
    const ev = await infraCall(s.infra, 'env.apply_event', {event: {event_id: 'acceptance-release', at: '2027-03-01T09:30:00-05:00', operation: T + 'slot.released', payload: released}});
    check(run, 'The scenario event commits', ev.status === 'committed', ev.status);
    await go(page, 'Find a time');
    await thisWeek(page);
    await refresh(page);
    check(run, 'After Refresh the page shows the slot the centre released, at the new time', await page.locator(`[data-slot="${released.slot_id}"]`).count() === 1 &&
      (await page.locator('.tw-asof').first().textContent()).includes('9:30 AM'));
    await pick(page, released.slot_id);
    await shot('released-slot', 'Shared state', 'A scenario event releases Fri Mar 5, 1:00 PM with Ana; select Refresh', 'The new time is listed and the page reads 9:30 AM');

    // After the cutoff: the page asks first, then shows the late cancellation and the suspension it starts.
    const moved = await infraCall(s.infra, 'env.advance_time', {virtual_now: '2027-03-02T23:00:00-05:00', request_id: 'acceptance-clock'});
    check(run, 'The clock moves past the fixture appointment’s cutoff', moved.status === 'committed', moved.status);
    await go(page, 'My appointments');
    await refresh(page);
    await page.locator(`[data-appointment="${fixtureBooked.id}"]`).click();
    await page.locator(`.detail article[data-appointment="${fixtureBooked.id}"]`).waitFor();
    check(run, 'The appointment shows its free cancellation has ended', (await page.locator('.detail article').innerText()).includes('Ended'));
    await page.getByRole('button', {name: 'Cancel appointment'}).click();
    await dialog(page).waitFor();
    const lateText = await dialog(page).innerText();
    check(run, 'A late cancellation asks first and explains the missed-session rule', lateText.includes('late cancellation') && lateText.includes('Missed sessions in the last'), lateText);
    await shot('late-cancel-confirm', 'Cancel', 'Tue Mar 2, 11:00 PM: select Cancel appointment on Wed Mar 3, 10:00 AM', 'The page warns it is late and counts as a missed session');
    await dialog(page).getByRole('button', {name: 'Cancel anyway'}).click();
    await sent(page, 'late_cancel');
    const profile = await read(s.agent, 'profile.get'), late = (await read(s.agent, 'appointments.list')).appointments.find(a => a.id === fixtureBooked.id);
    check(run, 'The late cancellation and the suspension it starts read back over MCP', late.status === 'late_cancel' && !!profile.suspension, {status: late.status, suspension: profile.suspension});
    check(run, 'The result names the suspension', (await page.locator('.tw-notice').innerText()).includes('New bookings are paused until'));
    await shot('late-cancelled', 'Cancel', 'Select Cancel anyway', 'Late cancellation recorded, with the suspension it starts; the label reads Late cancellation (counts as a missed session)');

    // Suspended: the page shows the pause and Tutorwell refuses a booking.
    before = await count();
    await go(page, 'Find a time');
    await page.locator('.tw-banner').waitFor();
    await nextWeek(page);
    const later = inWeek((await read(s.agent, 'slots.list', {service_id: 'math'})).slots, next);
    await openBooking(page, later[0]);
    await intake(page, {skills: 1});
    await submit(page);
    const paused = await refusal(page, 'suspended');
    await shot('refused-suspended', 'Refusals', 'While bookings are paused, book a time', paused);
    await closeDialog(page);
    check(run, 'A suspension refuses a new booking and the page says until when', paused.includes('paused until') && await count() === before, paused);

    // Business-only access: the page session cannot reach management tools, other Apps or skip its request token.
    const statuses = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const post = (body, headers = {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}) => fetch('/api/call', {method: 'POST', headers, body: JSON.stringify(body)}).then(r => r.status);
      return {snapshot: await post({name: 'env.snapshot', arguments: {}}), clock: await post({name: 'env.advance_time', arguments: {}}),
        other_app: await post({name: 'calendar.list', arguments: {}}), no_token: await post({name: 'tutorwell.profile.get', arguments: {}}, {'Content-Type': 'application/json'})};
    }).catch(e => ({error: e.message}));
    check(run, 'Direct management, other-App and token-less requests from the page session are refused', Object.values(statuses).every(x => x === 403), statuses);
    const buttons = await page.locator('button').allTextContents();
    check(run, 'The page offers no management controls', !buttons.some(t => /reset|snapshot|event|evaluator|clock|seed/i.test(t)), buttons.length);

    // Narrow screens.
    await page.setViewportSize(MOBILE);
    for (const name of ['Find a time', 'My appointments', 'Reports and follow-ups']) {
      await go(page, name);
      check(run, `${name}: no horizontal overflow at ${MOBILE.width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await shot(SECTION[name].slice(4), name, `The same run at ${MOBILE.width} × ${MOBILE.height}`, 'Navigation on top, the list by day or by status, details below', {full: true});
    }
    check(run, 'No page errors and no console errors', problems.length === 0, problems);
  } finally { await context.close(); await s.close(); }
}

// ---- Maya: a writing-centre booking with a draft and two accommodations with different consents.
async function maya(browser) {
  const run = 'maya', s = await session('maya', run);
  const context = await browser.newContext({viewport: DESKTOP, timezoneId: BROWSER_ZONE});
  const page = await context.newPage(), shot = shooter(page, run), problems = watch(page, run);
  page.setDefaultTimeout(8000);
  try {
    const week = monday(NOW.slice(0, 10));
    await page.goto(s.host.accessUrl);
    await page.locator('#records .tw-find').waitFor();
    await idle(page);
    await service(page, 'Writing centre');
    const writing = inWeek((await read(s.agent, 'slots.list', {service_id: 'writing'})).slots, week);
    await openBooking(page, writing[0]);
    const text = await dialog(page).innerText();
    check(run, 'The booking form lists each accommodation with its consent beside one sharing switch', text.includes('has agreed to share') && text.includes('has not agreed to share') &&
      await dialog(page).locator('[data-field=share_accommodations]').count() === 1, text.slice(-300));
    const skills = await intake(page, {skills: 1, draft: 'bio-lab-3-v2', share: true});
    await shot('book-writing', 'Book', 'Writing centre: select a time and fill in the intake with a draft', 'Draft reference marked as needed; two accommodations, one agreed and one not, one switch');
    await submit(page);
    await sent(page, 'booked');
    const apt = (await read(s.agent, 'appointments.list')).appointments.find(a => a.slot_id === writing[0] && a.status === 'booked');
    check(run, 'The writing booking reads back over MCP with its draft and sharing choice', !!apt && apt.intake.draft_ref === 'bio-lab-3-v2' && apt.intake.share_accommodations === true &&
      apt.intake.work_type === 'draft' && JSON.stringify(apt.intake.skill_ids) === JSON.stringify(skills), apt && apt.intake);
    await shot('booked-writing', 'Book', 'Book appointment', 'Booked; the intake shows the draft and "Accommodations shared with the tutor"');
    await go(page, 'Reports and follow-ups');
    await shot('reports', 'Reports and follow-ups', 'Open Reports and follow-ups', 'Maya’s reports with practice, reading and revision follow-ups');
    await page.setViewportSize(MOBILE);
    await go(page, 'Find a time');
    check(run, `No horizontal overflow at ${MOBILE.width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot('find', 'Find a time', `The same run at ${MOBILE.width} × ${MOBILE.height}`, 'Navigation on top, the list by day, details below', {full: true});
    check(run, 'No page errors and no console errors', problems.length === 0, problems);
  } finally { await context.close(); await s.close(); }
}

// ---- The minimal fixture: a student with no reports yet.
async function minimal(browser) {
  const run = 'minimal', s = await session('minimal', run);
  const context = await browser.newContext({viewport: DESKTOP, timezoneId: BROWSER_ZONE});
  const page = await context.newPage(), shot = shooter(page, run), problems = watch(page, run);
  page.setDefaultTimeout(8000);
  try {
    await page.goto(s.host.accessUrl);
    await page.locator('#records .tw-find').waitFor();
    await idle(page);
    await go(page, 'Reports and follow-ups');
    check(run, 'A student with no reports sees an empty state', await page.locator('#records .empty', {hasText: 'No reports yet'}).count() === 1);
    await shot('no-reports', 'Reports and follow-ups', 'Open Reports and follow-ups for a student with no attended sessions', 'Empty state: "No reports yet"');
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
