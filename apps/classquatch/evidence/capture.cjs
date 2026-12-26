'use strict';
// GUI evidence capture (docs/submission-evidence.md, section 1) for the eight pages. Starts the public Web Host for a
// prepared copy of this App, drives headless Chromium through Playwright 1.56.1 (the repository's devDependency),
// performs each sequence through the real controls, checks the persisted record and version over the Infra MCP
// connection (and the Agent reads the page uses), moves the virtual clock and applies independent events through Infra.
// The pages are course-site paths (/, /courses/:id, /courses/:id/assignments/:item, /calendar, ...); the capture reaches
// them through the global navigation rail, its Courses and Account trays, the course navigation and the page links.
// Run 1 (steps 01-32) covers Dashboard, Assignments, Quiz and Grades on one timeline; run 2 (33+) starts again from the
// fixture for Course home, Announcements, Discussions and Calendar, including the browser chain into Calendar 1.3.0's
// own web page (examples/apps/calendar). Run 3 (59+) starts the Host on the evaluation dataset (data/default-seed.json,
// 18 courses over four terms) through a temporary registry copy whose app.json names it as the seed, as
// examples/web-demo.cjs does (env.load_seed cannot carry it: 2 MiB request limit), and checks the read-only screens on
// full data against the App's own reads at capture time. Screenshots and gui-sequences.json are staged and replace
// evidence/ only when every step passes. From the repository root:
//   npm ci && npx playwright install chromium-headless-shell
//   node apps/classquatch/evidence/capture.cjs
// CAPTURE_STAGING=<dir> keeps the staged files (default: a temporary directory); CAPTURE_OUT=<dir> replaces evidence/.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {root, pkgDir: appDir, APP, T, sha, same, readJson, session, registryCopy, accountBundle, accountBinding, policyFor} = require('../examples/lib.cjs');
const {chromium} = require(require.resolve('playwright', {paths:[root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const outBase = process.env.CAPTURE_OUT ? path.resolve(process.env.CAPTURE_OUT) : __dirname, outDir = path.join(outBase, 'screenshots');
const pdf = (size, label) => {const head = '%PDF-1.4\n% ' + label + '\n', tail = '\n%%EOF\n'; return Buffer.from(head + 'x'.repeat(size - head.length - tail.length) + tail);};
const png = () => Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]), Buffer.from('IHDR'), Buffer.alloc(48)]);
const LAB6 = 'asg-envs310-lab6', ESSAY4 = 'asg-hist205-essay4', QUIZ4 = 'quiz-envs310-q4', PROJECT = 'asg-envs310-project', W14 = 'dsc-hist205-w14';
const ENVS = 'envs310-f26', HIST = 'hist205-f26';
const SUN = 'due-20261207T0659Z', FRI = 'due-20261205T0659Z', FIELD = 'evt-envs310-field';
const CAL_REGISTRY = path.join(root, 'examples/registry.calendar.json');
const calendarSeed = () => ({data:{account_id:'calendar-noor', owner_person_id:'person-noor', calendar_id:'cal-noor', timezone:'America/Denver', events:[]},
  binding:accountBinding('calendar', 'calendar-noor'), policies:policyFor(['calendar.list', 'calendar.get', 'calendar.import_ics']),
  bundle:accountBundle('examples/apps/calendar/contribution/dataset.json', 'calendar', 'classquatch-capture-calendar', 'Classquatch GUI capture: one empty Calendar account for Noor')});

const FULL_SEED = 'data/default-seed.json';

async function run() {
  const staging = process.env.CAPTURE_STAGING ? path.resolve(process.env.CAPTURE_STAGING) : fs.mkdtempSync(path.join(os.tmpdir(), 'classquatch-capture-out-'));
  const shots = path.join(staging, 'screenshots'), downloads = path.join(staging, 'downloads');
  for (const d of [shots, downloads]) {fs.mkdirSync(d, {recursive:true}); for (const f of fs.readdirSync(d)) fs.unlinkSync(path.join(d, f));}
  const S = session('classquatch-capture-'), {prepared, dir:stateDir} = S, steps = [], hosts = [];
  let browser, page, report = null, full = null;
  try {
    const client = (app, role, run, name, registry = prepared.registry) => S.start(app, role, run, name, {registry});
    const host = async (opts) => {const h = await start({registry:prepared.registry, stateDir, profile:'sandbox', ...opts}); hosts.push(h); return h;};
    let snap, admin, advance, event, agent, refuse, refusals = 0;
    // Infra and Agent helpers for one Classquatch run; the steps below always talk to the current run.
    const use = (h, infra) => {
      snap = async () => {const r = await infra.call('env.snapshot'); return {data:r.snapshot.data, version:r.version, now:r.snapshot.virtual_now};};
      admin = async (name, args) => {
        const r = await infra.call(name, {expected_version:(await snap()).version, ...args});
        if (!['committed', 'ready'].includes(r.status)) throw new Error(name + ' was refused: ' + JSON.stringify(r));
        return r;
      };
      advance = iso => admin('env.advance_time', {virtual_now:iso, request_id:'capture-clock-' + h.run + '-' + iso});
      event = (event_id, at, operation, payload) => admin('env.apply_event', {event:{event_id, at, operation:T + operation, payload}});
      agent = async (name, args = {}) => {const r = await h.client.call(T + name, args); if (r.status !== 'ok') throw new Error(name + ': ' + JSON.stringify(r)); return r;};
      // A write the page no longer offers, sent over the Agent connection at the current version: returns the refusal code.
      refuse = async (name, args) => {const v = (await h.client.call(T + 'items.list', {})).version; return (await h.client.call(T + name, {...args, expected_version:v, request_id:'capture-refusal-' + h.run + '-' + (++refusals)})).status;};
    };
    // The sequences are written against the one-course smoke fixture, whatever seed app.json names.
    const loadFixture = id => admin('env.load_seed', {data:readJson(appDir, 'fixtures/minimal.json'), virtual_now:readJson(appDir, 'fixtures/clock.json').initial_time, request_id:id});
    const submission = (data, item) => data.submissions.find(s => s.item_id === item);

    let host1 = await host({app:APP, run:'capture-sandbox'});
    use(host1, await client(APP, 'infra', host1.run, 'capture-inspector'));
    await loadFixture('capture-seed');

    browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width:1280, height:900}, timezoneId:'America/Denver', locale:'en-US', acceptDownloads:true});
    page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    // Every page of the three runs (and the Calendar App's page) reports console errors and warnings, failed requests
    // and HTTP error responses here; any one fails the run, and gui-sequences.json records them with their counts.
    const consoleErrors = [], consoleWarnings = [], failedRequests = [];
    const pageOf = r => {try {return r.frame().page();} catch {return null;}};
    const where = pg => {let at = '?'; try {const u = new URL(pg.url()); at = u.host + u.pathname + u.search;} catch {} return '[after ' + (steps.at(-1)?.id || 'start') + '] ' + at;};
    context.on('console', m => {const t = m.type(), at = where(m.page()) + ': ' + m.text(); if (t === 'error') consoleErrors.push(at); else if (t === 'warning') consoleWarnings.push(at);});
    context.on('requestfailed', r => failedRequests.push(where(pageOf(r)) + ' ' + r.method() + ' ' + new URL(r.url()).pathname + ': ' + ((r.failure() || {}).errorText || 'failed')));
    context.on('response', r => {if (r.status() >= 400) failedRequests.push(where(pageOf(r.request())) + ' ' + r.request().method() + ' ' + new URL(r.url()).pathname + ': HTTP ' + r.status());});
    const settle = async (pg = page) => {
      for (let i = 0; i < 2; i++) {
        await pg.waitForTimeout(120);
        await pg.locator('#app[aria-busy=false]').waitFor();
        await pg.waitForFunction(() => {const b = document.querySelector('.detail .cq-page'); return !b || b.dataset.state === 'ready';});
      }
    };
    const text = async (sel, pg = page) => (await pg.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
    const attr = (sel, name, pg = page) => pg.locator(sel).first().getAttribute(name);
    const attrs = (sel, name, pg = page) => pg.locator(sel).evaluateAll((n, k) => n.map(x => x.getAttribute(k)), name);
    const click = async sel => {await page.locator(sel).first().click(); await settle();};
    const alertCode = async (sel, pg = page) => {await pg.waitForFunction(s => document.querySelector(s)?.dataset.code, sel); return attr(sel, 'data-code', pg);};
    const ok = async () => {await page.locator('.detail .notice.ok').waitFor(); await settle();};
    // Where the page is: its path and query, and the course navigation link marked as the current page.
    const here = () => page.evaluate(() => location.pathname + location.search);
    const courseNavCurrent = async () => (await page.locator('.cq-course-nav [aria-current=page]').count()) ? text('.cq-course-nav [aria-current=page]') : null;
    // Times carry no zone abbreviation; the foot of every page names the site zone (Mountain Time, America/Denver).
    const zoneShown = async () => (await attr('.cq-zone', 'data-zone')) === 'America/Denver' && (await text('.cq-zone')).includes('Mountain Time');
    // Global navigation rail (Dashboard, Calendar), its trays (Courses, Account) and the course navigation.
    const rail = async id => {await page.locator('nav.cq-rail a[data-rail="' + id + '"]').click(); await settle();};
    const tray = async kind => {await page.locator('nav.cq-rail button[data-rail="' + kind + '"]').click(); await page.locator('.cq-tray[data-tray="' + kind + '"]').waitFor();};
    const openCourse = async cid => {await tray('courses'); await page.locator('.cq-tray a[href="/courses/' + cid + '"]').click(); await settle();};
    const allCoursesPage = async () => {await tray('courses'); await page.locator('.cq-tray a.cq-tray-all').click(); await settle();};
    const pastCourse = async cid => {await allCoursesPage(); await click('#records tr[data-record-id="' + cid + '"] a');};
    const courseNav = async section => {await page.locator('.cq-course-nav a[data-section="' + section + '"]').click(); await settle();};
    const openRow = async id => {await click('#records [data-record-id="' + id + '"]'); await page.locator('.detail[data-selected-id="' + id + '"]').waitFor();};
    const openWork = async (cid, section, id) => {await openCourse(cid); await courseNav(section); await openRow(id);};
    let downloadCount = 0;
    const grab = async (sel, pg = page) => {
      const [dl] = await Promise.all([pg.waitForEvent('download'), pg.locator(sel).first().click()]);
      const file = path.join(downloads, String(++downloadCount).padStart(2, '0') + '-' + dl.suggestedFilename());
      await dl.saveAs(file); return {name:dl.suggestedFilename(), bytes:fs.readFileSync(file)};
    };
    // A full-page picture is taken with the viewport as tall as the page, so the fixed navigation rail spans it.
    const picture = async (pg, file, fullPage) => {
      const vp = pg.viewportSize(), h = fullPage ? await pg.evaluate(() => document.documentElement.scrollHeight) : 0;
      if (h > vp.height) await pg.setViewportSize({width:vp.width, height:h});
      try {await pg.screenshot({path:file, fullPage});} finally {if (h > vp.height) await pg.setViewportSize(vp);}
    };
    const step = async (id, {workflow, state, description, control = null, checks = [], refs = {}, on = page, fullPage = true}) => {
      const s = await snap(), file = id + '.png';
      await picture(on, path.join(shots, file), fullPage);
      const entry = {id, file:'screenshots/' + file, page:workflow, state, description, control, virtual_now:s.now, version:s.version, records:refs,
        checks:checks.map(([label, passed]) => ({label, passed:!!passed}))};
      steps.push(entry); console.log((entry.checks.every(c => c.passed) ? 'ok   ' : 'FAIL ') + id + '  ' + description);
    };
    const pdf1 = pdf(38912, 'Lab 6 report'), pdf2 = pdf(40960, 'Lab 6 report, revised');

    await page.goto(host1.accessUrl); await page.locator('#app[aria-busy=false]').waitFor(); await settle();

    // ---- Dashboard and To-Do ----
    let todo = (await agent('todo.list', {days:7})).items, acct = (await agent('account.get')).account, notices = (await agent('notices.list')).notices;
    const rows = await page.locator('.todo-row').evaluateAll(n => n.map(x => x.dataset.recordId + ':' + x.dataset.checkpoint));
    const expected = [...todo].sort((a, b) => (Date.parse(a.due_at) || Infinity) - (Date.parse(b.due_at) || Infinity)).map(x => x.item_id + ':' + x.checkpoint);
    await step('01-dashboard', {workflow:'dashboard', state:'start', description:'Dashboard: course cards, her to-do by her effective due date, the unread announcement count and recent notices (Mon Nov 30, 8:00 AM MST)',
      checks:[['To-do rows equal todo.list (days 7) in due-date order', JSON.stringify(rows) === JSON.stringify(expected) && rows.length > 0],
        ['Unread count equals account.get unread_announcements', (await text('[data-action=unread] strong')) === String(acct.unread_announcements)],
        ['Recent notices list the newest notices.list entries', (await page.locator('[data-notice]').count()) === Math.min(6, notices.length)]],
      refs:{todo:rows}});
    await click('[data-action=unread]');
    const unread = (await agent('announcements.list', {read_state:'unread'})).announcements.map(a => a.announcement_id);
    await step('02-dashboard-unread', {workflow:'dashboard', state:'action', description:'The Dashboard’s unread count opens the Announcements page (/announcements) on its Unread list', control:'N unread announcements link',
      checks:[['Listed announcements equal announcements.list read_state=unread, on the Announcements page with Unread chosen', same(await attrs('#records [data-announcement]', 'data-announcement'), unread)
        && (await here()) === '/announcements?filter=unread' && (await attr('main.detail', 'data-page')) === 'announcements' && (await attr('#records [data-filter=unread]', 'aria-current')) === 'true']], refs:{unread}});
    const before = await snap();
    await click('#records [data-announcement="' + unread[0] + '"]'); await page.locator('[data-view=announcement]').waitFor();
    let s = await snap();
    await step('03-dashboard-announcement', {workflow:'announcements', state:'result', description:'Opening an announcement shows it on its own page and leaves it unread; nothing is written', control:'Announcement row',
      checks:[['Page shows the announcement as unread', (await text('[data-view=announcement] .cq-tags')).includes('Unread')],
        ['MCP state: read_state still unread, version unchanged', s.data.announcements.find(a => a.announcement_id === unread[0]).read_state === 'unread' && JSON.stringify(s.version) === JSON.stringify(before.version)]], refs:{announcement_id:unread[0]}});
    await rail('dashboard');
    await click('.todo-row[data-record-id="' + LAB6 + '"]');
    await page.locator('.detail[data-selected-id="' + LAB6 + '"]').waitFor();
    let lab6 = (await agent('assignments.get', {id:LAB6})).assignment;
    await step('04-assignment-from-todo', {workflow:'assignments', state:'result', description:'Opening Lab 6 from the to-do lands on its assignment page: dates, file rules, attempts, late policy, no submission yet', control:'To-do row Lab 6 report',
      checks:[['Lab 6 is selected', (await attr('.detail', 'data-selected-id')) === LAB6 && (await here()) === '/courses/' + ENVS + '/assignments/' + LAB6],
        ['Due date shown is the effective due date, in the site time zone the page names', (await text('.detail [data-date=due_at]')).includes('Dec 4 by 11:59pm') && lab6.dates.due_at.startsWith('2026-12-04T23:59') && await zoneShown()],
        ['No submission yet', (await text('.detail')).includes('No submission yet') && lab6.latest === null]], refs:{item_id:LAB6}});

    // ---- Assignments ----
    await click('[data-action=open-submit]');
    await page.locator('[data-panel=submit] [data-field=files]').setInputFiles({name:'lab6-photo.png', mimeType:'image/png', buffer:png()});
    const v0 = (await snap()).version;
    await page.locator('[data-action=submit-work]').click();
    const pngCode = await alertCode('[data-panel=submit] [role=alert]'); s = await snap();
    await step('05-submit-png-refused', {workflow:'assignments', state:'error', description:'A PNG for the PDF-only lab is refused with file_type_not_allowed; nothing is stored', control:'Submit (lab6-photo.png)',
      checks:[['Page shows file_type_not_allowed', pngCode === 'file_type_not_allowed'], ['MCP state: no Lab 6 submission and version unchanged', !submission(s.data, LAB6) && JSON.stringify(s.version) === JSON.stringify(v0)]]});
    await page.locator('[data-panel=submit] [data-field=files]').setInputFiles({name:'lab6.pdf', mimeType:'application/pdf', buffer:pdf1});
    await step('06-submit-pdf-form', {workflow:'assignments', state:'action', description:'Submit form with lab6.pdf (38,912 bytes) chosen', control:'Submit form → Files'});
    await page.locator('[data-action=submit-work]').click(); await ok();
    s = await snap(); let sub = submission(s.data, LAB6), att = sub && sub.attempts[0];
    await page.locator('.receipt [data-action=receipt-details]').click();
    await step('07-submit-receipt', {workflow:'assignments', state:'result', description:'Receipt: attempt 1 on time, code, file name and size in the Submission sidebar, with the SHA-256 under its Receipt details; the record is stored as an agent action', control:'Submit → Receipt',
      checks:[['MCP state: one attempt, on time, acted_by agent', !!att && sub.attempts.length === 1 && att.late === false && att.acted_by.kind === 'agent'],
        ['MCP state: stored SHA-256 equals the uploaded bytes', !!att && att.files[0].sha256 === sha(pdf1)],
        ['Page shows the stored receipt code and SHA-256', !!att && (await text('.detail')).includes(att.receipt_code) && (await text('.receipt')).includes(att.receipt_code) && (await text('.receipt')).includes(sha(pdf1))]],
      refs:{submission_id:sub && sub.submission_id, receipt_code:att && att.receipt_code}});
    await click('[data-action=open-extension]'); await page.locator('[data-panel=extension]').waitFor();
    await page.locator('[data-panel=extension] [data-field=reason]').selectOption('illness');
    await page.locator('[data-panel=extension] [data-field=requested_due_at]').fill('2026-12-06T23:59');
    await page.locator('[data-panel=extension] [data-field=message]').fill('I have the flu this week and the clinic told me to rest until Thursday. Could Lab 6 be due Sunday night?');
    await step('08-extension-form', {workflow:'assignments', state:'action', description:'Extension form with the course rules: illness, new due date Sun Dec 6 11:59 PM, message', control:'Request an extension'});
    await page.locator('[data-action=send-extension]').click(); await ok();
    s = await snap(); let ext = s.data.extensions.find(e => e.item_id === LAB6);
    await step('09-extension-pending', {workflow:'assignments', state:'result', description:'The request is pending and listed on the assignment', control:'Send request',
      checks:[['MCP state: pending request for Lab 6 to Dec 6 23:59 MST', !!ext && ext.status === 'pending' && Date.parse(ext.requested_due_at) === Date.parse('2026-12-06T23:59:00-07:00')],
        ['Page lists it as pending', (await attr('[data-extension]', 'data-status')) === 'pending']], refs:{extension_id:ext && ext.extension_id}});
    await click('[data-action=withdraw]'); await ok();
    s = await snap(); ext = s.data.extensions.find(e => e.extension_id === ext.extension_id);
    await step('10-extension-withdrawn', {workflow:'assignments', state:'result', description:'Cancel path: the pending request is withdrawn', control:'Withdraw request',
      checks:[['MCP state: request withdrawn', ext.status === 'withdrawn'], ['Page shows it withdrawn', (await attr('[data-extension]', 'data-status')) === 'withdrawn']], refs:{extension_id:ext.extension_id}});

    await openWork(HIST, 'assignments', ESSAY4);
    await click('[data-action=open-submit]');
    await page.locator('[data-panel=submit] [data-type-tab=text_entry]').click();
    await page.locator('[data-panel=submit] [data-field=text]').fill('Dust Bowl memory essay, final text.');
    await step('11-essay4-form-open', {workflow:'assignments', state:'action', description:'Essay 4 (Courses → HIST 205 → Assignments) shows her own date (instructor override) and the class date; a text submission form is open', control:'Submit work → Text',
      checks:[['Both dates shown: hers Thu Dec 10, class Tue Dec 8, in the site time zone', /Dec 10 by 11:59pm.*Your date.*class due date Dec 8 by 11:59pm/.test(await text('.detail [data-date=due_at]')) && await zoneShown()]]});
    await event('evt-cap-01', '2026-11-30T09:00:00-07:00', 'item.dates_changed', {item_id:ESSAY4, due_at:'2026-12-09T23:59:00-07:00'});
    const v1 = (await snap()).version;
    await page.locator('[data-action=submit-work]').click();
    const staleCode = await alertCode('[data-panel=submit] [role=alert]'); s = await snap();
    await step('12-essay4-conflict', {workflow:'assignments', state:'error', description:'An instructor moves Essay 4 for the class (Infra event) while the form is open: Submit shows a conflict instead of overwriting', control:'Submit after event evt-cap-01',
      checks:[['Page shows stale_version', staleCode === 'stale_version'], ['MCP state: no Essay 4 submission; version is the event’s', !submission(s.data, ESSAY4) && JSON.stringify(s.version) === JSON.stringify(v1)]], refs:{event_id:'evt-cap-01'}});
    await click('[data-panel=submit] [role=alert] [data-action=reload]');
    s = await snap(); const essay = s.data.items.find(i => i.item_id === ESSAY4), ovr = s.data.overrides.find(o => o.item_id === ESSAY4 && o.status === 'active');
    await step('13-essay4-both-dates', {workflow:'assignments', state:'result', description:'After Reload page (in the conflict message) the class date is Wed Dec 9 and her override still says Thu Dec 10', control:'Reload page',
      checks:[['Page shows hers Thu Dec 10 and class Wed Dec 9, in the site time zone', /Dec 10 by 11:59pm.*Your date.*class due date Dec 9 by 11:59pm/.test(await text('.detail [data-date=due_at]')) && await zoneShown()],
        ['MCP state: base due moved, override unchanged', Date.parse(essay.due_at) === Date.parse('2026-12-09T23:59:00-07:00') && Date.parse(ovr.due_at) === Date.parse('2026-12-10T23:59:00-07:00')]], refs:{override_id:ovr.override_id}});
    await click('[data-action=open-submit]');
    await page.locator('[data-panel=submit] [data-type-tab=text_entry]').click();
    await page.locator('[data-panel=submit] [data-field=text]').fill('Dust Bowl memory essay, final text.');
    await page.locator('[data-action=submit-work]').click(); await ok();
    s = await snap(); sub = submission(s.data, ESSAY4);
    await step('14-essay4-submitted', {workflow:'assignments', state:'result', description:'Retried on the fresh version, the text submission commits once with its receipt', control:'Submit',
      checks:[['MCP state: one text attempt on Essay 4', !!sub && sub.attempts.length === 1 && sub.attempts[0].type === 'text_entry'], ['Page shows its receipt code', !!sub && (await text('.detail')).includes(sub.attempts[0].receipt_code)]], refs:{submission_id:sub && sub.submission_id}});

    await advance('2026-12-04T08:00:00-07:00');
    await page.reload(); await settle();
    await openWork(ENVS, 'assignments', LAB6);
    const extCount = (await snap()).data.extensions.length, v15 = (await snap()).version;
    const lateShown = (await attr('[data-extension-closed]', 'data-extension-closed')) === 'request_too_late' && (await text('[data-extension-closed]')).includes('Dec 3 at 11:59pm') && (await page.locator('[data-action=open-extension]').count()) === 0;
    const lateCode = await refuse('extensions.create', {id:LAB6, reason:'illness', requested_due_at:'2026-12-07T23:59:00-07:00', message:'Still unwell; asking for Monday night.'}); s = await snap();
    await step('15-extension-too-late', {workflow:'assignments', state:'error', description:'Fri Dec 4 8:00 AM (clock advanced, page reloaded), inside the 24-hour cut-off before her 11:59 PM due date: the page no longer offers Request an extension and says requests closed Dec 3 at 11:59 PM; the same request sent over the Agent connection is refused with request_too_late', control:'Lab 6 page (no Request an extension) · extensions.create over MCP',
      checks:[['Page shows requests closed (request_too_late, Dec 3 at 11:59pm) and offers no Request an extension', lateShown], ['MCP: extensions.create refused with request_too_late; no new request, version unchanged', lateCode === 'request_too_late' && s.data.extensions.length === extCount && same(s.version, v15)]]});
    await advance('2026-12-05T09:30:00-07:00');
    await page.reload(); await settle(); await page.locator('.detail[data-selected-id="' + LAB6 + '"]').waitFor();
    await click('[data-action=open-submit]');
    await page.locator('[data-panel=submit] [data-field=files]').setInputFiles({name:'lab6-revised.pdf', mimeType:'application/pdf', buffer:pdf2});
    await page.locator('[data-action=submit-work]').click(); await ok();
    s = await snap(); sub = submission(s.data, LAB6); att = sub.attempts[1];
    lab6 = (await agent('assignments.get', {id:LAB6})).assignment;
    await step('16-resubmit-late', {workflow:'assignments', state:'result', description:'Sat Dec 5 9:30 AM (clock advanced, Lab 6 page reloaded): the resubmission is attempt 2, 1 day late, and the item now reads late', control:'Resubmit (lab6-revised.pdf)',
      checks:[['MCP state: attempt 2 late by 1 day', !!att && att.late === true && att.days_late === 1], ['Agent read: assignment late', lab6.late === true],
        ['Page shows 1 day late', (await text('.receipt')).includes('1 day late')]], refs:{submission_id:sub.submission_id, receipt_code:att && att.receipt_code}});
    await advance('2026-12-08T00:01:00-07:00');
    await page.reload(); await settle(); await page.locator('.detail[data-selected-id="' + LAB6 + '"]').waitFor();
    const closedShown = (await attr('[data-lock]', 'data-lock')) === 'closed' && (await text('[data-lock]')).includes('Dec 7 at 11:59pm') && (await text('.detail .cq-tags')).includes('Closed') && (await page.locator('[data-action=open-submit]').count()) === 0;
    const closedCode = await refuse('submissions.create', {id:LAB6, type:'file_upload', files:[{filename:'lab6-revised.pdf', mime_type:'application/pdf', base64:pdf2.toString('base64'), sha256:sha(pdf2)}]}); s = await snap();
    await step('17-submit-closed', {workflow:'assignments', state:'error', description:'Tue Dec 8 12:01 AM, after the Mon 11:59 PM lock: the page shows Closed and says Lab 6 closed, with no Submit or Resubmit; a submission sent over the Agent connection is refused with closed', control:'Lab 6 page (no Resubmit) · submissions.create over MCP',
      checks:[['Page shows it closed (Closed chip, the lock note) and offers no Submit or Resubmit', closedShown], ['MCP: submissions.create refused with closed; still two attempts', closedCode === 'closed' && submission(s.data, LAB6).attempts.length === 2]]});
    await rail('dashboard');
    const items = (await agent('items.list')).items, late = items.filter(i => i.item_status === 'missing' || i.late).map(i => i.id).sort();
    const moved = (await agent('notices.list')).notices.find(n => n.event_id === 'evt-cap-01');
    const shown = (await page.locator('[data-list=missing] [data-item]').evaluateAll(n => n.map(x => x.dataset.item))).sort();
    await step('18-dashboard-late-missing', {workflow:'dashboard', state:'result', description:'Dashboard on Tue Dec 8: Lab 6 carries the late badge, the Week 14 discussion is missing and overdue but still open', control:'Dashboard',
      checks:[['Missing and late list equals items.list (missing or late)', JSON.stringify(shown) === JSON.stringify(late) && late.includes(LAB6) && late.includes('dsc-hist205-w14')],
        ['To-do marks the open overdue discussion', (await text('.todo-row[data-record-id="dsc-hist205-w14"]')).includes('Overdue')],
        ['Recent notices include the one event evt-cap-01 created', !!moved && (await page.locator('[data-notice="' + moved.notice_id + '"]').count()) === 1]], refs:{missing_or_late:late, notice_id:moved && moved.notice_id}});

    // ---- Quiz ----
    await openWork(ENVS, 'quiz', QUIZ4);
    let quiz = (await agent('quizzes.get', {id:QUIZ4})).quiz;
    await step('19-quiz', {workflow:'quiz', state:'start', description:'Quiz 4 (Courses → ENVS 310 → Quizzes): window Dec 7–9, 45 min (30 min × 1.5 accommodation), 2 attempts left, highest score kept', control:'Quiz 4 row',
      checks:[['Limit with multiplier shown', (await text('[data-facts=quiz]')).includes('45 minutes (30 minutes × 1.5 for your accommodation)') && quiz.effective_time_limit_minutes === 45],
        ['Attempts left equal quizzes.get', (await text('[data-aside=quiz]')).includes('Attempts left ' + quiz.attempts_left) && quiz.attempts_left === 2]]});
    await click('[data-action=start-attempt]'); await page.locator('[data-panel=attempt][data-status=in_progress]').waitFor();
    await page.locator('input[data-question=q1][value=a]').check(); await page.locator('input[data-question=q1][value=c]').check();
    await page.locator('input[data-question=q2]').fill('baseflow');
    s = await snap(); let a1 = s.data.quiz_attempts.find(a => a.quiz_id === QUIZ4 && a.number === 1);
    await step('20-quiz-answering', {workflow:'quiz', state:'action', description:'Attempt 1 started (ends 12:46 AM, 45 minutes); answers entered', control:'Start attempt 1 → answers',
      checks:[['MCP state: attempt 1 in progress, started by the agent connection', !!a1 && a1.status === 'in_progress' && a1.history[0].acted_by.kind === 'agent'], ['Page shows its end time', (await text('[data-panel=attempt]')).includes('12:46am')]], refs:{attempt_id:a1 && a1.attempt_id}});
    await page.locator('[data-action=submit-attempt]').click(); await ok();
    s = await snap(); a1 = s.data.quiz_attempts.find(a => a.attempt_id === a1.attempt_id);
    await step('21-quiz-scored', {workflow:'quiz', state:'result', description:'Submitted: 10 of 10 points; kept score and grade update', control:'Submit attempt',
      checks:[['MCP state: submitted with score 10', a1.status === 'submitted' && a1.score === 10], ['Page shows the score', (await text('.detail .notice.ok')).includes('10 of 10 points')]], refs:{attempt_id:a1.attempt_id}});
    await click('[data-action=start-attempt]'); await page.locator('[data-panel=attempt][data-status=in_progress]').waitFor();
    await page.locator('input[data-question=q1][value=b]').check();
    await event('evt-cap-03', '2026-12-08T00:05:00-07:00', 'announcement.posted', {announcement_id:'ann-envs310-cap', course_id:ENVS, title:'Quiz 4 reminder', body:'Quiz 4 closes Wednesday at 11:59 PM.'});
    await page.locator('[data-action=save-answers]').click();
    const quizStale = await alertCode('[data-panel=attempt] [role=alert]'); s = await snap();
    await step('22-quiz-conflict', {workflow:'quiz', state:'error', description:'An announcement event (evt-cap-03) lands while attempt 2 has an unsaved answer: Save shows a conflict instead of overwriting', control:'Save answers after event evt-cap-03',
      checks:[['Page shows stale_version', quizStale === 'stale_version'], ['MCP state: attempt 2 has no saved answer', s.data.quiz_attempts.find(a => a.quiz_id === QUIZ4 && a.number === 2).answers.length === 0]], refs:{event_id:'evt-cap-03'}});
    await click('[data-panel=attempt] [role=alert] [data-action=reload]');
    await page.locator('input[data-question=q1][value=b]').check();
    await page.locator('[data-action=save-answers]').click(); await ok();
    s = await snap(); let a2 = s.data.quiz_attempts.find(a => a.quiz_id === QUIZ4 && a.number === 2);
    await step('23-quiz-saved', {workflow:'quiz', state:'intermediate', description:'After Reload page (in the conflict message) the answer is saved on the fresh version; attempt 2 is not submitted', control:'Reload page → Save answers',
      checks:[['MCP state: attempt 2 in progress with one saved answer', !!a2 && a2.status === 'in_progress' && a2.answers.length === 1]], refs:{attempt_id:a2 && a2.attempt_id}});
    await advance('2026-12-08T01:00:00-07:00');
    await page.reload(); await settle();
    const read = (await agent('quizzes.attempts.get', {id:a2.attempt_id})).attempt; s = await snap();
    await step('24-quiz-auto-submitted', {workflow:'quiz', state:'result', description:'Reload at 1:00 AM, after the 12:46 AM end: attempt 2 reads auto-submitted and scored from its saved answer', control:'Reload',
      checks:[['Page shows attempt 2 auto-submitted', (await attr('tr[data-attempt="' + a2.attempt_id + '"]', 'data-status')) === 'auto_submitted'],
        ['Agent read: auto_submitted with a score from saved answers', read.attempt_status === 'auto_submitted' && read.score === 0],
        ['MCP state: the read stored nothing (stored at the next write or event)', s.data.quiz_attempts.find(a => a.attempt_id === a2.attempt_id).status === 'in_progress']], refs:{attempt_id:a2.attempt_id}});
    const noneShown = (await attr('[data-lock]', 'data-lock')) === 'no_attempts_left' && (await page.locator('[data-action=start-attempt]:not([disabled])').count()) === 0
      && (await page.locator('[data-action=start-attempt][disabled]').count()) === 1 && (await text('[data-lock]')).includes('used all 2 attempts');
    const noneCode = await refuse('quizzes.attempts.start', {id:QUIZ4}); s = await snap();
    await step('25-quiz-no-attempts', {workflow:'quiz', state:'error', description:'Both attempts used: Start attempt is shown disabled with the reason; a third attempt started over the Agent connection is refused with no_attempts_left', control:'Start attempt (disabled) · quizzes.attempts.start over MCP',
      checks:[['Page shows Start attempt disabled with the reason (no_attempts_left)', noneShown], ['MCP: quizzes.attempts.start refused with no_attempts_left; still two attempts', noneCode === 'no_attempts_left' && s.data.quiz_attempts.filter(a => a.quiz_id === QUIZ4).length === 2]]});
    await advance('2026-12-10T08:00:00-07:00');
    await page.reload(); await settle();
    const closedQuizShown = (await attr('[data-lock]', 'data-lock')) === 'quiz_closed' && (await text('[data-lock]')).includes('closed Dec 9 at 11:59pm') && (await page.locator('[data-action=start-attempt]').count()) === 0;
    const closedQuiz = await refuse('quizzes.attempts.start', {id:QUIZ4}); s = await snap();
    await step('26-quiz-closed', {workflow:'quiz', state:'error', description:'Thu Dec 10: Quiz 4 closed Wed 11:59 PM; the page says so and offers no Start attempt; starting over the Agent connection is refused with quiz_closed', control:'Quiz 4 page (no Start attempt) · quizzes.attempts.start over MCP',
      checks:[['Page says Quiz 4 closed and offers no Start attempt (quiz_closed)', closedQuizShown], ['MCP: quizzes.attempts.start refused with quiz_closed; no new attempt', closedQuiz === 'quiz_closed' && s.data.quiz_attempts.filter(a => a.quiz_id === QUIZ4).length === 2]]});

    // ---- Grades with what-if ----
    await event('evt-cap-02', '2026-12-10T09:00:00-07:00', 'grade.set', {item_id:LAB6, score:18, posted:true});
    await page.reload(); await settle(); await courseNav('grades');
    let grades = (await agent('grades.get', {id:ENVS})).grades, lab6Grade = grades.items.find(i => i.item_id === LAB6);
    await step('27-grades', {workflow:'grades', state:'start', description:'ENVS 310 grades: groups, weights, drops, Lab 6 raw 18 less the 1-day late deduction (event evt-cap-02 posted it)', control:'Course navigation → Grades (ENVS 310)',
      checks:[['Current grade equals grades.get', (await text('[data-figure=current] strong')).startsWith(String(Math.round(grades.current.percent * 100) / 100) + '%')],
        ['Lab 6 deduction shown (18 − 2 = 16)', lab6Grade.raw_score === 18 && lab6Grade.late_deduction === 2 && (await text('tr[data-grade-item="' + LAB6 + '"]')).includes('− 2')],
        ['Groups table shows grades.get drops', JSON.stringify(await page.locator('table.groups tbody tr td:last-child').allInnerTexts()) === JSON.stringify(grades.groups.map(g => g.dropped_item_ids.map(id => grades.items.find(i => i.item_id === id).title).join(', ') || '—'))]],
      refs:{course_id:ENVS, dropped:grades.groups.flatMap(g => g.dropped_item_ids)}});
    await rail('dashboard');
    await page.goto(host1.url + '/#page=grades&course=' + HIST); await settle(); await page.reload(); await settle();
    const viaHash = await here();
    await page.goto(host1.url + '/courses/' + HIST + '/grades'); await settle();
    await step('28-grades-hidden', {workflow:'grades', state:'intermediate', description:'Direct visit to /courses/hist205-f26/grades (the earlier link /#page=grades&course=hist205-f26 lands there too): HIST 205 with Essay 3 marked hidden; current grade leaves it out, final counts it as zero', control:'Deep link',
      checks:[['The earlier link lands on /courses/hist205-f26/grades and a direct visit there opens the Grades page for HIST 205', viaHash === '/courses/' + HIST + '/grades' && (await here()) === '/courses/' + HIST + '/grades'
        && (await attr('[data-course]', 'data-course')) === HIST && (await courseNavCurrent()) === 'Grades'],
        ['Essay 3 hidden', (await attr('tr[data-grade-item="asg-hist205-essay3"]', 'data-status')) === 'hidden']], refs:{course_id:HIST}});
    await page.locator('select[data-filter=grades-course]').selectOption(ENVS); await settle();
    const vg = (await snap()).version;
    await page.locator('[data-whatif-open="' + PROJECT + '"]').click();
    await page.locator('input[data-whatif="' + PROJECT + '"]').fill('81');
    await click('[data-action=what-if]'); await page.locator('[data-course][data-what-if=true]').first().waitFor();
    const wi = (await agent('grades.what_if', {id:ENVS, scenarios:[{item_id:PROJECT, score:81}]})).grades; s = await snap();
    await step('29-what-if', {workflow:'grades', state:'result', description:'Course select → ENVS 310, then what-if: Final project’s score selected and set to 81 of 100 changes the current and final figures; nothing is stored', control:'Score cell → 81 → Show what-if',
      checks:[['Figures equal grades.what_if', (await text('[data-figure=current] strong')).startsWith(String(Math.round(wi.current.percent * 100) / 100) + '%') && (await text('[data-figure=final] strong')).startsWith(String(Math.round(wi.final.percent * 100) / 100) + '%')],
        ['MCP state: version unchanged, no project grade', JSON.stringify(s.version) === JSON.stringify(vg) && !s.data.grades.some(g => g.item_id === PROJECT)]]});
    await page.reload(); await settle();
    grades = (await agent('grades.get', {id:ENVS})).grades; s = await snap();
    await step('30-what-if-reload', {workflow:'grades', state:'result', description:'Reload: the stored figures return; the what-if left nothing behind', control:'Reload',
      checks:[['No what-if on the page and figures equal grades.get', (await attr('[data-course]', 'data-what-if')) === 'false' && (await text('[data-figure=current] strong')).startsWith(String(Math.round(grades.current.percent * 100) / 100) + '%')],
        ['MCP state: version unchanged', JSON.stringify(s.version) === JSON.stringify(vg)]]});
    await page.locator('[data-whatif-open="' + PROJECT + '"]').click();
    await page.locator('input[data-whatif="' + PROJECT + '"]').fill('120');
    await page.locator('[data-action=what-if]').click();
    const scoreCode = await alertCode('[data-course] > [role=alert]');
    await step('31-what-if-invalid', {workflow:'grades', state:'error', description:'A what-if of 120 on a 100-point project is refused with invalid_score; the figures stay the stored ones', control:'Show what-if (project 120)',
      checks:[['Page shows invalid_score', scoreCode === 'invalid_score'], ['Stored figures remain', (await attr('[data-course]', 'data-what-if')) === 'false']]});

    // ---- Assignments: submitted files come back as browser downloads ----
    await courseNav('assignments'); await openRow(LAB6);
    s = await snap(); sub = submission(s.data, LAB6);
    const latestFile = await grab('.receipt [data-action=download-file]');
    await click('[data-action=show-attempts]'); await page.locator('[data-panel=attempts]').waitFor();
    const firstFile = await grab('[data-panel=attempts] tr[data-attempt="1"] [data-action=download-file]');
    const subRead = (await agent('submissions.get', {id:sub.submission_id})).submission;
    const fileRead = (await agent('submissions.file', {id:sub.submission_id, attempt:1, file_id:sub.attempts[0].files[0].file_id})).file;
    await step('32-submission-download', {workflow:'assignments', state:'result', description:'Lab 6: Download on the receipt saves attempt 2’s lab6-revised.pdf; All attempts lists both attempts and saves attempt 1’s lab6.pdf, byte for byte', control:'Download · All attempts → Download',
      checks:[['Downloaded attempt 2 file equals the uploaded bytes and the stored SHA-256', sha(latestFile.bytes) === sha(pdf2) && sub.attempts[1].files[0].sha256 === sha(pdf2) && latestFile.name === 'lab6-revised.pdf'],
        ['Downloaded attempt 1 file equals submissions.file (attempt 1) and the uploaded bytes', sha(firstFile.bytes) === fileRead.sha256 && sha(firstFile.bytes) === sha(pdf1)],
        ['All attempts rows equal submissions.get attempts', same(await attrs('[data-panel=attempts] tbody tr', 'data-attempt'), subRead.attempts.map(a => String(a.attempt)))]],
      refs:{submission_id:sub.submission_id, files:[latestFile.name, firstFile.name]}});

    // ==== Run 2: a fresh run from the fixture (Mon Nov 30, 8:00 AM MST) for Course home, Announcements, Discussions and Calendar ====
    const host2 = await host({app:APP, run:'capture-sandbox-m3'});
    use(host2, await client(APP, 'infra', host2.run, 'capture-inspector-m3'));
    await loadFixture('capture-seed-m3');
    await page.goto(host2.accessUrl); await page.locator('#app[aria-busy=false]').waitFor(); await settle();

    // ---- Course home and syllabus ----
    await openCourse(ENVS);
    let course = (await agent('courses.get', {id:ENVS})).course;
    const envsHeader = (await text('[data-course-home] h1')).includes(course.code) && (await text('[data-course-home]')).includes('at least 24 hours before your due date');
    await courseNav('syllabus');
    s = await snap();
    await step('33-course-home', {workflow:'course', state:'start', description:'ENVS 310 Syllabus page with the six sections (grading, late, missing, extensions, integrity, AI use), opened from the course home, whose header (course, instructors, grading and extension rules) is checked first; the picture shows the Syllabus, and the course home itself is pictured in steps 34 and 67', control:'Courses → ENVS 310 → Syllabus',
      checks:[['Syllabus sections equal courses.get, in order', same(await attrs('[data-syllabus] [data-section-id]', 'data-section-id'), course.syllabus.sections.map(x => x.section_id)) && same(course.syllabus.sections.map(x => x.kind), ['grading', 'late', 'missing', 'extensions', 'integrity', 'ai_use'])],
        ['MCP state: the stored syllabus has these sections', same(s.data.courses.find(c => c.course_id === ENVS).syllabus.sections.map(x => x.section_id), course.syllabus.sections.map(x => x.section_id))],
        ['Home header shows the course and its extension rules', envsHeader]],
      refs:{course_id:ENVS}});
    await openCourse(HIST);
    course = (await agent('courses.get', {id:HIST})).course;
    await courseNav('syllabus');
    const histSections = same(await attrs('[data-syllabus] [data-section]', 'data-section'), course.syllabus.sections.map(x => x.kind));
    await courseNav('course');
    await page.locator('[data-filter=extension-status]').selectOption('denied'); await settle();
    await page.locator('[data-filter=course-notice-kind]').selectOption('due_date_changed'); await settle();
    const denied = (await agent('extensions.list', {course_id:HIST, extension_status:'denied'})).extensions.map(x => x.extension_id);
    const moves = (await agent('notices.list', {course_id:HIST, kind:'due_date_changed'})).notices.map(x => x.notice_id);
    s = await snap();
    await step('34-course-home-filters', {workflow:'course', state:'result', description:'HIST 205: its own Syllabus page (no missing-work section); on its home, requests filtered to Denied and notices to due-date changes, each the filtered read', control:'Courses → HIST 205 → Syllabus → Home · Request status: Denied · Notices: Due date changes',
      checks:[['Syllabus sections equal courses.get', histSections],
        ['Denied requests equal extensions.list (course, denied)', denied.length > 0 && same(await attrs('[data-list=extensions] [data-extension]', 'data-extension'), denied)],
        ['Notices equal notices.list (course, due_date_changed)', moves.length > 0 && same(await attrs('[data-list=course-notices] [data-notice]', 'data-notice'), moves)],
        ['MCP state: the same denied requests and due-date notices are stored for HIST 205', same(s.data.extensions.filter(x => x.course_id === HIST && x.status === 'denied').map(x => x.extension_id).sort(), [...denied].sort()) && same(s.data.notices.filter(n => n.course_id === HIST && n.kind === 'due_date_changed').map(n => n.notice_id).sort(), [...moves].sort())]],
      refs:{course_id:HIST, extensions:denied, notices:moves}});

    // ---- Announcements ----
    await rail('dashboard'); await click('[data-action=unread]');
    const unreadNow = (await agent('announcements.list', {read_state:'unread'})).announcements.map(a => a.announcement_id), ANN = unreadNow[0];
    const unreadShown = same(await attrs('#records [data-announcement]', 'data-announcement'), unreadNow) && unreadNow.length === 1 && (await here()) === '/announcements?filter=unread';
    let v2 = (await snap()).version;
    await click('#records [data-announcement="' + ANN + '"]'); await page.locator('[data-view=announcement]').waitFor();
    s = await snap();
    await step('35-announcements', {workflow:'announcements', state:'start', description:'Announcements (Dashboard → unread link): the Unread list (current courses); opening one shows it on its own page and leaves it unread', control:'Dashboard → N unread announcements → HIST 205 announcement',
      checks:[['Unread list equals announcements.list read_state=unread', unreadShown],
        ['Opened, shown unread; MCP state unread and version unchanged', (await attr('[data-view=announcement]', 'data-read-state')) === 'unread' && s.data.announcements.find(a => a.announcement_id === ANN).read_state === 'unread' && same(s.version, v2)]],
      refs:{announcement_id:ANN}});
    await page.locator('[data-action=mark-read]').click(); await ok();
    s = await snap(); let ann = s.data.announcements.find(a => a.announcement_id === ANN);
    const shownRead = (await attr('[data-view=announcement]', 'data-read-state')) === 'read';
    await click('[data-action=back-to-list]'); await click('#records [data-filter=unread]');
    const unreadEmpty = (await here()) === '/announcements?filter=unread' && (await page.locator('#records [data-announcement]').count()) === 0;
    await page.goBack(); await settle(); await page.goBack(); await settle(); await page.locator('[data-view=announcement]').waitFor();
    await step('36-announcement-read', {workflow:'announcements', state:'result', description:'Mark as read: stored as read by the agent connection; the Unread list no longer holds it, and Back returns to the announcement, shown read', control:'Mark as read',
      checks:[['MCP state: read, last change acted_by agent', ann.read_state === 'read' && ann.history.at(-1).acted_by.kind === 'agent'],
        ['Page: shown read, Unread list empty', shownRead && unreadEmpty && (await attr('[data-view=announcement]', 'data-read-state')) === 'read']], refs:{announcement_id:ANN}});
    await click('[data-action=back-to-list]'); await click('#records [data-filter=read]');
    const readList = (await agent('announcements.list', {read_state:'read'})).announcements.map(a => a.announcement_id);
    const readShown = await attrs('#records [data-announcement]', 'data-announcement');
    await click('#records [data-announcement="' + ANN + '"]'); await page.locator('[data-view=announcement]').waitFor();
    await page.locator('[data-action=mark-unread]').click(); await ok();
    s = await snap(); ann = s.data.announcements.find(a => a.announcement_id === ANN);
    await step('37-announcement-unread', {workflow:'announcements', state:'result', description:'The Read list holds it with the older read announcement; opened from there, Mark as unread stores it unread again', control:'Read → announcement → Mark as unread',
      checks:[['Read list (before the change) equals announcements.list read_state=read', same(readShown, readList) && readList.includes(ANN)],
        ['MCP state: unread again; page shows it unread', ann.read_state === 'unread' && (await attr('[data-view=announcement]', 'data-read-state')) === 'unread']], refs:{announcement_id:ANN}});
    await event('evt-cap-m3-01', '2026-11-30T08:30:00-07:00', 'announcement.posted', {announcement_id:'ann-envs310-cap', course_id:ENVS, title:'Field trip boots', body:'Bring boots for Saturday: the loading dock path is muddy.'});
    v2 = (await snap()).version;
    await page.locator('[data-action=mark-read]').click();
    const annStale = await alertCode('[data-view=announcement] [role=alert]'); s = await snap();
    await step('38-announcement-conflict', {workflow:'announcements', state:'error', description:'An instructor posts an announcement (Infra event evt-cap-m3-01) while this one is open: Mark as read shows a conflict instead of writing', control:'Mark as read after event evt-cap-m3-01',
      checks:[['Page shows stale_version', annStale === 'stale_version'], ['MCP state: still unread; version is the event’s', s.data.announcements.find(a => a.announcement_id === ANN).read_state === 'unread' && same(s.version, v2)]], refs:{event_id:'evt-cap-m3-01'}});
    await click('[data-view=announcement] [role=alert] [data-action=reload]');
    await click('[data-action=back-to-list]'); await click('#records [data-filter=unread]');
    const unread2 = (await agent('announcements.list', {read_state:'unread'})).announcements.map(a => a.announcement_id);
    await step('39-announcements-refresh', {workflow:'announcements', state:'result', description:'After Reload page (in the conflict message) the Unread list carries the new ENVS 310 announcement next to the HIST 205 one', control:'Reload page → back to the list → Unread',
      checks:[['Unread list equals announcements.list read_state=unread, with the event’s announcement', same(await attrs('#records [data-announcement]', 'data-announcement'), unread2) && unread2.includes('ann-envs310-cap') && unread2.includes(ANN)]], refs:{unread:unread2}});

    // ---- Discussions ----
    await openWork(HIST, 'discussions', W14);
    let topic = (await agent('discussions.get', {id:W14})).topic; s = await snap();
    await step('40-discussion-gated', {workflow:'discussions', state:'start', description:'HIST 205 Week 14 (post first): prompt, both checkpoints and only a count of the hidden classmate posts', control:'Courses → HIST 205 → Discussions → Week 14',
      checks:[['Hidden count equals discussions.get hidden_posts (2) and no classmate post is shown', topic.hidden_posts === 2 && (await attr('[data-hidden-posts]', 'data-hidden-posts')) === '2' && (await page.locator('[data-post]').count()) === 0],
        ['MCP state: two classmate posts stored, none by her', s.data.posts.filter(p => p.topic_id === W14 && p.author_role !== 'student' && !p.deleted).length === 2 && !s.data.posts.some(p => p.topic_id === W14 && p.author_role === 'student')],
        ['Prompt and replies checkpoint shown', (await text('[data-topic]')).includes(topic.prompt.replace(/\s+/g, ' ')) && (await text('[data-facts=topic]')).includes('0 of 2 counted')]], refs:{topic_id:W14}});
    await page.locator('[data-panel=publish-post] textarea').fill('Prior appropriation rewarded whoever diverted water first, so later settlers inherited dry claims. It was predictable, but fair only to the earliest arrivals.');
    await step('41-discussion-initial-form', {workflow:'discussions', state:'action', description:'Her initial post typed into the post form', control:'Your initial post'});
    v2 = (await snap()).version;
    await page.locator('[data-action=publish-post]').click(); await ok();
    s = await snap(); const mine = s.data.posts.find(p => p.topic_id === W14 && p.author_role === 'student' && p.parent_post_id === null);
    topic = (await agent('discussions.get', {id:W14})).topic;
    await step('42-discussion-posted', {workflow:'discussions', state:'result', description:'Published on time: the two classmate posts appear and the initial checkpoint reads posted on time', control:'Publish post',
      checks:[['MCP state: one initial post by the agent connection', !!mine && mine.history[0].acted_by.kind === 'agent' && s.data.posts.filter(p => p.topic_id === W14 && p.author_role === 'student').length === 1],
        ['Classmates’ posts now shown, as discussions.get lists them', topic.hidden_posts === 0 && same((await attrs('[data-post][data-mine=false]', 'data-post')).sort(), topic.posts.filter(p => !p.mine).map(p => p.post_id).sort()) && topic.posts.filter(p => !p.mine).length === 2],
        ['Initial checkpoint on time on the page', (await attr('[data-facts=topic]', 'data-initial')) === 'on_time' && topic.initial.checkpoint_status === 'on_time']], refs:{post_id:mine && mine.post_id}});
    v2 = (await snap()).version; const postCount = (await snap()).data.posts.length;
    const oneInitial = (await page.locator('[data-panel=publish-post], [data-action=open-post]').count()) === 0 && (await page.locator('[data-post][data-mine=false] [data-action=reply]').count()) === 2
      && (await page.locator('[data-post="' + mine.post_id + '"] [data-action=edit]').count()) === 1;
    const twice = await refuse('discussions.post', {id:W14, text:'A second thread with another opening argument.'}); s = await snap();
    await step('43-discussion-second-initial', {workflow:'discussions', state:'error', description:'Her initial post is in: the topic offers no second top-level post, only Reply on each post and Edit on hers; a second top-level post sent over the Agent connection is refused with initial_post_exists; nothing is stored', control:'Week 14 page (no second post form) · discussions.post over MCP',
      checks:[['Page offers no second top-level post: no post form, Reply on both classmate posts, Edit on hers', oneInitial], ['MCP: discussions.post refused with initial_post_exists; no new post, version unchanged', twice === 'initial_post_exists' && s.data.posts.length === postCount && same(s.version, v2)]]});
    await event('evt-cap-m3-02', '2026-11-30T09:00:00-07:00', 'discussion.classmate_posted', {post_id:'post-hist205-w14-ravi-cap', topic_id:W14, author_participant_id:'ppl-ravi', author_role:'classmate', parent_post_id:mine.post_id, text:'Fair to whom, though? The tribes along the river were first in time and got nothing.'});
    await page.reload(); await settle();
    await step('44-discussion-classmate-reply', {workflow:'discussions', state:'intermediate', description:'A classmate replies to her post (Infra event evt-cap-m3-02); after a reload it appears under her post', control:'Browser reload',
      checks:[['Page shows the reply nested under her post', (await page.locator('[data-post="' + mine.post_id + '"] + .replies [data-post="post-hist205-w14-ravi-cap"]').count()) === 1],
        ['MCP state: reply stored by the event as a classmate', (await snap()).data.posts.find(p => p.post_id === 'post-hist205-w14-ravi-cap').history[0].acted_by.kind === 'event']], refs:{event_id:'evt-cap-m3-02'}});
    await click('[data-post="post-hist205-w14-june"] [data-action=reply]');
    await page.locator('[data-post="post-hist205-w14-june"] [data-panel=send-reply] textarea').fill('Agreed that it was predictable; the harder question is whether predictability is the same as fairness.');
    await page.locator('[data-post="post-hist205-w14-june"] [data-action=send-reply]').click(); await ok();
    s = await snap(); const reply = s.data.posts.find(p => p.topic_id === W14 && p.author_role === 'student' && p.parent_post_id === 'post-hist205-w14-june');
    topic = (await agent('discussions.get', {id:W14})).topic;
    await step('45-discussion-reply', {workflow:'discussions', state:'result', description:'Her reply to a classmate counts: replies 1 of 2', control:'Reply → Post reply',
      checks:[['MCP state: reply to the classmate by the agent connection', !!reply && reply.history[0].acted_by.kind === 'agent'],
        ['discussions.get counts 1 reply and the page agrees', topic.replies.counted === 1 && (await attr('[data-facts=topic]', 'data-counted')) === '1' && (await text('[data-post="' + reply.post_id + '"]')).includes('Counts as a reply')]], refs:{post_id:reply && reply.post_id}});
    await click('[data-post="' + reply.post_id + '"] [data-action=edit]');
    await page.locator('[data-post="' + reply.post_id + '"] [data-panel=save-edit] textarea').fill('Agreed that it was predictable; but predictability is not fairness when the first claimants wrote the rules.');
    await page.locator('[data-post="' + reply.post_id + '"] [data-action=save-edit]').click(); await ok();
    s = await snap(); let edited = s.data.posts.find(p => p.post_id === reply.post_id);
    await step('46-discussion-edit', {workflow:'discussions', state:'result', description:'Editing the reply before the lock keeps the earlier text as a revision', control:'Edit → Save changes',
      checks:[['MCP state: new text, one revision, not after the due date', edited.text.startsWith('Agreed that it was predictable; but') && edited.revisions.length === 1 && edited.edited_after_due === false],
        ['Page marks it edited', (await text('[data-post="' + reply.post_id + '"] .tags')).includes('Edited')]], refs:{post_id:reply.post_id}});
    await click('[data-post="' + reply.post_id + '"] [data-action=delete]');
    await page.locator('[data-post="' + reply.post_id + '"] [data-action=confirm-delete]').click(); await ok();
    s = await snap(); edited = s.data.posts.find(p => p.post_id === reply.post_id); topic = (await agent('discussions.get', {id:W14})).topic;
    await step('47-discussion-delete', {workflow:'discussions', state:'result', description:'Cancel path: deleting the reply before its due date (Delete, then Delete post to confirm) leaves a placeholder, and it stops counting', control:'Delete → Delete post',
      checks:[['MCP state: deleted placeholder', edited.deleted === true && !!edited.deleted_at], ['Replies back to 0 of 2; page shows the placeholder', topic.replies.counted === 0 && (await attr('[data-post="' + reply.post_id + '"]', 'data-deleted')) === 'true']], refs:{post_id:reply.post_id}});

    // ---- Calendar, and the .ics chain into Calendar 1.3.0's own page ----
    await rail('calendar');
    const from = await attr('[data-calendar]', 'data-from'), to = await attr('[data-calendar]', 'data-to');
    let cal = await agent('calendar.list', {from, to}); s = await snap();
    const keys = await page.locator('[data-calendar] [data-entry]').evaluateAll(n => n.map(x => x.dataset.entry));
    await step('48-calendar-week', {workflow:'calendar', state:'start', description:'Calendar, week of Mon Nov 30: each due date and the Saturday field trip on its day; the week’s deadline groups (with sequence) under Calendar files', control:'Calendar',
      checks:[['Week is Mon Nov 30 to Mon Dec 7 in Denver time', Date.parse(from) === Date.parse('2026-11-30T00:00:00-07:00') && Date.parse(to) === Date.parse('2026-12-07T00:00:00-07:00')],
        ['Groups shown equal calendar.list groups', same(await attrs('[data-group]', 'data-group'), cal.groups.map(g => g.group_id)) && cal.groups.some(g => g.group_id === SUN)],
        ['MCP state: the stored deadline groups in the week, with their sequences', same(s.data.deadline_groups.filter(g => Date.parse(g.due_at) >= Date.parse(from) && Date.parse(g.due_at) <= Date.parse(to)).map(g => g.group_id + '#' + g.sequence).sort(), cal.groups.map(g => g.group_id + '#' + g.sequence).sort())],
        ['Every calendar.list entry is shown once', same([...keys].sort(), cal.entries.map(e => e.item_id + ':' + e.entry_type).sort()) && keys.includes(FIELD + ':course_event')]], refs:{from, to, groups:cal.groups.map(g => g.group_id)}});
    const sun1 = await grab('[data-ics="' + SUN + '"]'), sun1Read = await agent('calendar.ics', {id:SUN});
    const field = await grab('[data-ics="' + FIELD + '"]'), fieldText = field.bytes.toString('utf8');
    await step('49-calendar-download', {workflow:'calendar', state:'action', description:'Calendar files: .ics saves the Sunday 11:59 PM group (sequence 1) and the field trip as browser downloads', control:'Calendar files → .ics (Sunday group, field trip)',
      checks:[['Group file equals classquatch.calendar.ics (name, SHA-256, sequence 1)', sun1.name === SUN + '.ics' && sha(sun1.bytes) === sun1Read.file.sha256 && sun1.bytes.toString('utf8') === sun1Read.text && sun1Read.sequence === 1 && sun1Read.text.includes('SEQUENCE:1\r\n')],
        ['Course event file carries its own UID with sequence 0', field.name === FIELD + '.ics' && fieldText.includes('UID:' + FIELD + '@classquatch.example\r\n') && fieldText.includes('SEQUENCE:0\r\n')]],
      refs:{group_id:SUN, sha256:sha(sun1.bytes), course_event:FIELD}});

    const calInfra = await client('calendar', 'infra', 'capture-calendar', 'capture-calendar-infra', CAL_REGISTRY), calReader = await client('calendar', 'agent', 'capture-calendar', 'capture-calendar-reader', CAL_REGISTRY);
    const calSnap = async () => {const r = await calInfra.call('env.snapshot'); return {data:r.snapshot.data, version:r.version};};
    const seeded = await calInfra.call('env.load_seed', {expected_version:(await calSnap()).version, request_id:'capture-calendar-seed', ...calendarSeed()});
    const clocked = await calInfra.call('env.advance_time', {expected_version:(await calSnap()).version, request_id:'capture-calendar-clock', virtual_now:'2026-11-30T09:00:00-07:00'});
    if (seeded.status !== 'ready' || clocked.status !== 'committed') throw new Error('Calendar setup failed: ' + JSON.stringify({seeded, clocked}));
    const calHost = await start({app:'calendar', registry:CAL_REGISTRY, run:'capture-calendar', stateDir, profile:'sandbox'}); hosts.push(calHost);
    const calPage = await context.newPage(); calPage.setDefaultTimeout(10000); calPage.on('pageerror', e => errors.push('calendar: ' + e.message));
    const calReady = async () => {await calPage.waitForTimeout(150); await calPage.locator('#app[aria-busy=false]').waitFor();};
    const importForm = async bytes => {
      await calPage.locator('.sidebar .actions button', {hasText:'Import calendar'}).click();
      await calPage.locator('dialog[open] [data-field=text]').fill(bytes.toString('utf8'));
    };
    const importSend = async () => {
      await calPage.locator('dialog[open] button[type=submit]').click();
      await calPage.waitForFunction(() => {const d = document.querySelector('dialog'); return !d.open || d.querySelector('.form-error').dataset.code;});
      return calPage.evaluate(() => document.querySelector('dialog').open ? document.querySelector('dialog .form-error').dataset.code : null);
    };
    const calEvents = async () => (await calReader.call('calendar.list', {include_cancelled:true})).events;
    await calPage.goto(calHost.accessUrl); await calReady();
    await importForm(sun1.bytes);
    await step('50-calendar-import-form', {workflow:'calendar', state:'action', on:calPage, description:'Calendar 1.3.0’s own web page (examples/apps/calendar on runtime/web/server.cjs): its Import calendar form holds the downloaded file’s text', control:'Calendar 1.3.0 → Import calendar',
      checks:[['Form text equals the downloaded file (line endings aside)', (await calPage.locator('dialog[open] [data-field=text]').inputValue()).replace(/\r/g, '') === sun1.bytes.toString('utf8').replace(/\r/g, '')]], refs:{calendar_run:calHost.run}});
    const firstImport = await importSend(); await calReady(); await calPage.reload(); await calReady();
    let events = await calEvents(), calEvt = events.find(e => e.uid === SUN + '@classquatch.example');
    await step('51-calendar-imported', {workflow:'calendar', state:'result', on:calPage, description:'Imported: Calendar holds the Sunday group under its UID at sequence 1, a one-minute event ending 11:59 PM MST', control:'Import calendar',
      checks:[['Form closed without a refusal', firstImport === null],
        ['Calendar MCP read: the event under the group’s UID, sequence 1, 06:58–06:59 UTC', !!calEvt && calEvt.sequence === 1 && Date.parse(calEvt.start) === Date.parse('2026-12-07T06:58:00Z') && Date.parse(calEvt.end) === Date.parse('2026-12-07T06:59:00Z') && calEvt.title === 'Due 11:59 PM MST: HIST 205 Week 14: Prior appropriation replies'],
        ['Calendar page lists it', !!calEvt && (await calPage.locator('[data-record-id="' + calEvt.id + '"]').count()) > 0]], refs:{calendar_event_id:calEvt && calEvt.id, uid:calEvt && calEvt.uid}});

    await page.bringToFront(); await openWork(ENVS, 'assignments', LAB6);
    await click('[data-action=open-extension]'); await page.locator('[data-panel=extension]').waitFor();
    await page.locator('[data-panel=extension] [data-field=reason]').selectOption('illness');
    await page.locator('[data-panel=extension] [data-field=requested_due_at]').fill('2026-12-06T23:59');
    await page.locator('[data-panel=extension] [data-field=message]').fill('I have the flu this week and the clinic told me to rest until Thursday. Could Lab 6 be due Sunday night?');
    await page.locator('[data-action=send-extension]').click(); await ok();
    s = await snap(); const ext2 = s.data.extensions.find(e => e.item_id === LAB6);
    await step('52-extension-request', {workflow:'assignments', state:'result', description:'She asks for Lab 6 to move to Sun Dec 6 11:59 PM; the request is pending', control:'Courses → ENVS 310 → Assignments → Lab 6 → Request an extension → Send request',
      checks:[['MCP state: pending request to Dec 6 23:59 MST', !!ext2 && ext2.status === 'pending' && Date.parse(ext2.requested_due_at) === Date.parse('2026-12-06T23:59:00-07:00')]], refs:{extension_id:ext2 && ext2.extension_id}});
    await event('evt-cap-m3-03', '2026-11-30T10:00:00-07:00', 'extension.decided', {extension_id:ext2.extension_id, decision:'approved', due_at:'2026-12-06T23:59:00-07:00', note:'Approved. Rest up.'});
    await page.reload(); await settle(); await rail('calendar');
    s = await snap(); const g = id => s.data.deadline_groups.find(x => x.group_id === id);
    await step('53-calendar-after-extension', {workflow:'calendar', state:'result', description:'After the approval (Infra event evt-cap-m3-03), Lab 6 sits on Sunday in the Sunday group, marked as her date; both groups’ sequences rose (Updated) and the emptied Friday group is listed as cancelled under Calendar files', control:'Browser reload → Calendar',
      checks:[['MCP state: Sunday group sequence 2 with Lab 6; Friday group cancelled at sequence 2', g(SUN).sequence === 2 && g(SUN).entries.some(e => e.item_id === LAB6) && g(FRI).sequence === 2 && g(FRI).status === 'cancelled'],
        ['Page shows the same sequences (Sunday marked Updated, Friday Cancelled) and Lab 6 as her date in the Sunday group', (await attr('[data-group="' + SUN + '"]', 'data-sequence')) === '2' && (await attr('[data-group="' + FRI + '"]', 'data-sequence')) === '2'
          && (await text('[data-group="' + SUN + '"]')).includes('Updated') && (await text('[data-group="' + FRI + '"]')).includes('Cancelled') && (await text('[data-calendar] [data-entry="' + LAB6 + ':due"]')).includes('Your date')
          && (await attr('[data-calendar] [data-entry="' + LAB6 + ':due"]', 'data-in-group')) === SUN]],
      refs:{event_id:'evt-cap-m3-03', groups:{[SUN]:g(SUN).sequence, [FRI]:g(FRI).sequence}}});
    const sun2 = await grab('[data-ics="' + SUN + '"]'), sun2Read = await agent('calendar.ics', {id:SUN});
    await calPage.bringToFront(); await calPage.reload(); await calReady();
    await importForm(sun2.bytes);
    const secondImport = await importSend(); await calReady(); await calPage.reload(); await calReady();
    events = await calEvents(); const updated = events.find(e => e.uid === SUN + '@classquatch.example');
    await step('54-calendar-reimport', {workflow:'calendar', state:'result', on:calPage, description:'The re-downloaded Sunday file (sequence 2, now with Lab 6) imported through the same form updates the same Calendar event', control:'Download .ics again → Import calendar',
      checks:[['Downloaded file equals calendar.ics at sequence 2', sun2Read.sequence === 2 && sun2.bytes.toString('utf8') === sun2Read.text && sun2Read.text.includes('SEQUENCE:2\r\n')],
        ['Calendar MCP read: same event, sequence 2, listing Lab 6; still one event', secondImport === null && updated.id === calEvt.id && updated.sequence === 2 && updated.title.includes('ENVS 310 Lab 6 report') && events.length === 1]],
      refs:{calendar_event_id:updated.id, sha256:sha(sun2.bytes)}});
    const calBefore = await calSnap();
    await importForm(sun1.bytes);
    const staleCal = await importSend(); const calAfter = await calSnap();
    await step('55-calendar-stale', {workflow:'calendar', state:'error', on:calPage, description:'Importing the older sequence-1 file again is refused with stale_event; Calendar is unchanged', control:'Import calendar (the first download)',
      checks:[['Calendar page shows stale_event', staleCal === 'stale_event'], ['Calendar MCP state and version unchanged', same(calAfter.data, calBefore.data) && same(calAfter.version, calBefore.version)]]});
    await calPage.locator('dialog[open] button', {hasText:'Cancel'}).click();

    await page.bringToFront(); await rail('dashboard');
    await page.locator('[data-filter=notice-kind]').selectOption('extension_decided'); await settle();
    const decided = (await agent('notices.list', {kind:'extension_decided'})).notices.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const fresh = decided.find(n => n.event_id === 'evt-cap-m3-03');
    await step('56-dashboard-notice-filter', {workflow:'dashboard', state:'result', description:'Dashboard notices filtered to extension decisions: the new Lab 6 approval and the older Essay 3 denial', control:'Recent notices → Extension decisions',
      checks:[['Listed notices equal notices.list kind=extension_decided (newest first)', same(await attrs('[data-list=notices] [data-notice]', 'data-notice'), decided.slice(0, 6).map(n => n.notice_id)) && decided.length === 2 && !!fresh]], refs:{notices:decided.map(n => n.notice_id)}});
    await click('[data-notice="' + fresh.notice_id + '"] [data-action=open-notice]');
    await page.locator('.detail[data-selected-id="' + LAB6 + '"]').waitFor();
    await step('57-notice-opens-assignment', {workflow:'dashboard', state:'result', description:'Opening the approval notice lands on Lab 6 with her approved date and the class date side by side', control:'Notice title',
      checks:[['Lab 6 page open under ENVS 310 Assignments', (await attr('.detail', 'data-selected-id')) === LAB6 && (await here()) === '/courses/' + ENVS + '/assignments/' + LAB6 && (await courseNavCurrent()) === 'Assignments'],
        ['Dates show hers Sun Dec 6 (approved extension) and class Fri Dec 4, in the site time zone', /Dec 6 by 11:59pm.*Your date \(approved extension\).*class due date Dec 4 by 11:59pm/.test(await text('.detail [data-date=due_at]')) && await zoneShown()]], refs:{notice_id:fresh.notice_id}});

    await advance('2026-12-03T08:00:00-07:00');
    await page.reload(); await settle(); await openWork(HIST, 'discussions', W14);
    const postsBefore = (await snap()).data.posts.find(p => p.post_id === mine.post_id);
    const ownPost = '[data-post="' + mine.post_id + '"] > .cq-post-body';
    const noDelete = (await page.locator(ownPost).count()) === 1 && (await page.locator(ownPost + ' [data-action=delete]').count()) === 0 && (await page.locator(ownPost + ' [data-action=edit]').count()) === 1;
    const lockedCode = await refuse('discussions.delete', {id:mine.post_id}); s = await snap();
    await step('58-discussion-delete-locked', {workflow:'discussions', state:'error', description:'Thu Dec 3 (clock advanced, page reloaded), after the Wed 11:59 PM initial-post due date: her initial post offers Edit but no Delete; deleting it over the Agent connection is refused with locked_after_due', control:'Week 14 page (no Delete on her initial post) · discussions.delete over MCP',
      checks:[['Page offers no Delete on her initial post after its due date (Edit still offered)', noDelete], ['MCP: discussions.delete refused with locked_after_due; the post is unchanged', lockedCode === 'locked_after_due' && same(s.data.posts.find(p => p.post_id === mine.post_id), postsBefore) && postsBefore.deleted === false]], refs:{post_id:mine.post_id}});


    // ==== Run 3: the evaluation dataset (data/default-seed.json, Mon Nov 30, 8:00 AM MST), read-only screens on full data ====
    full = registryCopy('classquatch-capture-full-');
    const host3 = await host({app:APP, run:'capture-full', registry:full.registry});
    use(host3, await client(APP, 'infra', host3.run, 'capture-inspector-full', full.registry));
    await page.bringToFront(); await page.goto(host3.accessUrl); await page.locator('#app[aria-busy=false]').waitFor(); await settle();
    const s0 = await snap();
    const allCourses = (await agent('courses.list', {course_status:'all'})).courses, terms = (await agent('account.get')).account.terms;
    const isCurrent = new Set(allCourses.filter(c => c.course_status !== 'concluded').map(c => c.course_id)), cur = x => isCurrent.has(x.course_id);
    const termOrder = [...terms].sort((a, b) => String(b.starts_on).localeCompare(String(a.starts_on))).map(t => t.term_id);
    const courseRank = new Map(allCourses.map(c => [c.course_id, c.course_status === 'concluded' ? 2 + termOrder.indexOf(c.term_id) : 0]));
    const byDue = (a, b) => (Date.parse(a.dates.due_at) || Infinity) - (Date.parse(b.dates.due_at) || Infinity) || a.title.localeCompare(b.title);
    const allItems = (await agent('items.list')).items, itemCourse = new Map(allItems.map(i => [i.id, i.course_id]));
    const rowIds = () => attrs('#records [data-record-id]', 'data-record-id');
    const unchanged = async () => same((await snap()).version, s0.version);
    const pct2 = v => v.percent == null ? '—' : String(Math.round(v.percent * 100) / 100) + '%';
    const pastLink = async () => (await text('[data-action=past-terms]')).trim();
    const oneLine = sel => page.locator(sel).evaluateAll(ns => ns.length > 0 && ns.every(n => {const r = document.createRange(); r.selectNodeContents(n); return r.getClientRects().length === 1;}));
    const currentList = allCourses.filter(c => isCurrent.has(c.course_id));
    const pastList = allCourses.filter(c => !isCurrent.has(c.course_id)).map((c, n) => [c, n]).sort((a, b) => courseRank.get(a[0].course_id) - courseRank.get(b[0].course_id) || a[1] - b[1]).map(x => x[0]);
    const termNameOf = c => terms.find(t => t.term_id === c.term_id).name;
    // A course's index in the order the page groups it: past due and still open, due next, no due date, then earlier work newest first.
    const asOf = Date.parse(s0.now);
    const indexOrder = (cid, kind) => {
      const all = allItems.filter(i => i.course_id === cid && i.kind === kind).sort(byDue), due = i => Date.parse(i.dates.due_at);
      const overdue = all.filter(i => due(i) < asOf && i.availability === 'open' && ['not_submitted', 'missing'].includes(i.item_status));
      return [...overdue, ...all.filter(i => due(i) >= asOf), ...all.filter(i => !i.dates.due_at), ...all.filter(i => due(i) < asOf && !overdue.includes(i)).reverse()].map(i => i.id);
    };

    // ---- Dashboard on full data ----
    const todoFull = (await agent('todo.list', {days:7})).items, todoCur = todoFull.filter(cur);
    const unreadAll = (await agent('announcements.list', {read_state:'unread'})).announcements, unreadCur = unreadAll.filter(cur);
    const missingCur = allItems.filter(i => (i.item_status === 'missing' || i.late) && cur(i)).map(i => i.id).sort();
    const newest = (await agent('notices.list')).notices.slice(0, 6).map(n => n.notice_id);
    const todoRows = await page.locator('.todo-row').evaluateAll(n => n.map(x => x.dataset.recordId + ':' + x.dataset.checkpoint));
    await step('59-full-dashboard', {workflow:'dashboard', state:'start', description:'Evaluation dataset (18 courses over four terms), Mon Nov 30, 8:00 AM MST: the Dashboard shows a card per current course and counts to-do, unread announcements and missing-or-late work over the five current courses only, with the newest notices', control:'Dashboard',
      checks:[['Run state is the evaluation dataset at its clock (course count of ' + FULL_SEED + ', clock of fixtures/clock.json)', s0.data.courses.length === full.courses && Date.parse(s0.now) === Date.parse(full.initial_time) && allCourses.length === full.courses && isCurrent.size > 0 && isCurrent.size < allCourses.length],
        ['To-do rows equal todo.list (days 7) for current courses, in due-date order, and the to-do heading counts them', same(todoRows, [...todoCur].sort((a, b) => (Date.parse(a.due_at) || Infinity) - (Date.parse(b.due_at) || Infinity)).map(x => x.item_id + ':' + x.checkpoint)) && todoRows.length > 0 && (await text('[data-figure=todo-count] strong')) === String(todoCur.length)],
        ['Unread count equals announcements.list unread over current courses (concluded courses left out)', (await text('[data-action=unread] strong')) === String(unreadCur.length) && unreadAll.length > unreadCur.length],
        ['Missing and late list and count equal items.list (missing or late) over current courses', same((await attrs('[data-list=missing] [data-item]', 'data-item')).sort(), missingCur) && missingCur.length > 0 && (await text('[data-figure=missing-count] strong')) === String(missingCur.length)],
        ['Recent notices are the six newest notices.list entries', same(await attrs('[data-list=notices] [data-notice]', 'data-notice'), newest) && newest.length === 6]],
      refs:{current_courses:[...isCurrent], todo:todoRows, unread:unreadCur.length, unread_all_terms:unreadAll.length, missing_or_late:missingCur}});

    // ---- Assignments and Quizzes: each current course's index, then each past-term course's (reached from All courses) ----
    for (const [kind, section, label, first] of [['assignment', 'assignments', 'Assignments', '60'], ['quiz', 'quiz', 'Quizzes', '63']]) {
      const all = allItems.filter(i => i.kind === kind), mine = all.filter(cur), workflow = kind === 'quiz' ? 'quiz' : 'assignments', n = Number(first);
      await tray('courses');
      const trayCourses = await attrs('.cq-tray [data-list=current-courses] a', 'href'), trayAll = await text('.cq-tray a.cq-tray-all');
      await page.keyboard.press('Escape');
      // The count each index shows next to its grouping toggles ("6 assignments", "1 quiz"), as text and as data-count.
      const noun = k => k + ' ' + (kind === 'quiz' ? (k === 1 ? 'quiz' : 'quizzes') : (k === 1 ? 'assignment' : 'assignments'));
      const shownCount = async () => {const k = Number(await attr('[data-figure=index-count]', 'data-count')); return (await text('[data-figure=index-count]')) === noun(k) ? k : -1;};
      const seen = {}, counted = {};
      for (const c of [...currentList].reverse()) {await openCourse(c.course_id); await courseNav(section); seen[c.course_id] = await rowIds(); counted[c.course_id] = await shownCount();}
      const seenCur = Object.values(seen).flat();
      await step(first + '-full-' + workflow, {workflow, state:'start', description:label + ' on full data: each current course’s ' + label + ' index (Courses tray → course → ' + label + ') lists its own work; the screenshot shows ' + currentList[0].code, control:'Courses → ' + currentList[0].code + ' → ' + label,
        checks:[['Each current course’s index lists exactly its items.list (' + kind + ') rows, in the index’s due-date grouping, and together they are every current-course ' + kind, currentList.every(c => same(seen[c.course_id], indexOrder(c.course_id, kind))) && same([...seenCur].sort(), mine.map(i => i.id).sort()) && mine.length > 0],
          ['No concluded-course row is listed: the Courses tray offers exactly the current courses, and each index holds only its own course’s rows', same(trayCourses, currentList.map(c => '/courses/' + c.course_id)) && currentList.every(c => seen[c.course_id].every(id => itemCourse.get(id) === c.course_id))],
          ['Each current index’s count equals its rows and its course’s items.list (' + kind + ') total; the All courses link counts the past-term courses of courses.list, which hold every past-term ' + kind + ' in items.list',
            currentList.every(c => counted[c.course_id] === seen[c.course_id].length && counted[c.course_id] === mine.filter(i => i.course_id === c.course_id).length)
            && trayAll === 'All courses · ' + pastList.length + ' from past terms' && all.length > mine.length && all.filter(i => !cur(i)).every(i => pastList.some(c => c.course_id === i.course_id)) && seenCur.length === mine.length]],
        refs:{shown:seenCur.length, past_terms:all.length - mine.length}});
      await allCoursesPage();
      const pastRows = await attrs('#records [data-list=past-courses] tr[data-record-id]', 'data-record-id');
      const pastTerms = await page.locator('#records [data-list=past-courses] tbody td[data-label=Term]').allInnerTexts();
      const seenPast = {}, readOnly = {}, wrap = {}, countedPast = {};
      for (const c of pastList) {
        await pastCourse(c.course_id); await courseNav(section);
        seenPast[c.course_id] = await rowIds(); countedPast[c.course_id] = await shownCount(); readOnly[c.course_id] = (await page.locator('.detail [data-read-only]').count()) === 1;
        if (seenPast[c.course_id].length) wrap[c.course_id] = await oneLine('#records .cq-row-title');
      }
      const seenAll = [...seenCur, ...Object.values(seenPast).flat()], firstPast = pastList.find(c => seenPast[c.course_id].length);
      if (kind === 'assignment') await allCoursesPage();
      else {await pastCourse(firstPast.course_id); await courseNav(section);}
      await page.evaluate(() => window.scrollTo(0, 0));
      await step(String(n + 1).padStart(2, '0') + '-full-' + workflow + '-past', {workflow, state:'result', fullPage:kind === 'assignment', description:kind === 'assignment'
        ? 'All courses (Courses tray → All courses): the Past terms table lists each concluded course under its term, newest term first; each one’s Assignments index holds its past-term assignments'
        : 'A past-term course’s Quizzes index (All courses → ' + firstPast.code + ' → Quizzes): read-only, with that course’s quizzes; every past-term course’s index was read the same way', control:kind === 'assignment' ? 'All courses → past-term course → Assignments' : 'All courses → ' + firstPast.code + ' → Quizzes',
        checks:[['Every ' + kind + ' in items.list is listed once across the course indexes, current courses (step ' + first + ') and each past-term course from All courses, each index in its own order', pastList.every(c => same(seenPast[c.course_id], indexOrder(c.course_id, kind))) && same([...seenAll].sort(), all.map(i => i.id).sort()) && seenAll.length === all.length],
          ...(kind === 'assignment' ? [['Each past-term index’s count equals its rows, the counts add up to every past-term assignment in items.list, and every row title stays on one line',
            pastList.every(c => countedPast[c.course_id] === seenPast[c.course_id].length) && Object.values(countedPast).reduce((x, y) => x + y, 0) === all.length - mine.length
            && Object.values(seenPast).flat().length === all.length - mine.length && Object.values(wrap).length > 0 && Object.values(wrap).every(Boolean)]] : []),
          ['Concluded-course rows appear only on past-term course pages, read-only, which All courses lists under their terms, newest term first', !seenCur.some(id => !isCurrent.has(itemCourse.get(id))) && pastList.every(c => readOnly[c.course_id])
            && same(pastRows, pastList.map(c => c.course_id)) && same(pastTerms.map(t => t.trim()), pastList.map(termNameOf))]],
        refs:{shown:seenAll.length, past_courses:pastRows.length, first_past_course:firstPast.course_id}});
      if (kind === 'assignment') {
        const firstPastItem = seenPast[firstPast.course_id][0];
        await pastCourse(firstPast.course_id); await courseNav(section); await openRow(firstPastItem);
        const pastItem = (await agent('assignments.get', {id:firstPastItem})).assignment; await page.evaluate(() => window.scrollTo(0, 0));
        await step('62-full-assignment-concluded', {workflow:'assignments', state:'result', fullPage:false, description:'A concluded-course assignment opens read-only: a note says the course has concluded and no Submit or extension control is offered', control:'All courses → ' + firstPast.code + ' → Assignments → first row',
          checks:[['Selected item is the concluded-course assignment from assignments.get', (await attr('.detail', 'data-selected-id')) === firstPastItem && !isCurrent.has(pastItem.course_id) && (await text('.detail h1')) === pastItem.title],
            ['Read-only note shown; no Submit, Resubmit, extension or withdraw control', (await page.locator('.detail [data-read-only]').count()) === 1 && (await page.locator('.detail [data-action=open-submit], .detail [data-action=open-extension], .detail [data-action=withdraw]').count()) === 0],
            ['MCP state: version unchanged since the run started', await unchanged()]], refs:{item_id:firstPastItem, course_id:pastItem.course_id}});
      }
    }

    // ---- Grades: a current course with real history, and a concluded course's official final grade ----
    const gradeOf = async id => (await agent('grades.get', {id})).grades;
    let busiest = null;
    for (const c of currentList) {const g = await gradeOf(c.course_id), n = g.items.filter(i => i.grade_status === 'graded').length; if (!busiest || n > busiest.n) busiest = {c, g, n};}
    await tray('account'); await click('.cq-tray a[href="/grades"]');
    await click('[data-list=current-grades] tr[data-grade-course="' + busiest.c.course_id + '"] a');
    let gr = await gradeOf(busiest.c.course_id);
    await step('65-full-grades-current', {workflow:'grades', state:'start', description:'Grades for the current course with the most graded work: figures, groups with drops and every item, as grades.get reports them', control:'Account → Grades → ' + busiest.c.code,
      checks:[['Current and final figures equal grades.get', (await text('[data-figure=current] strong')).startsWith(pct2(gr.current)) && (await text('[data-figure=final] strong')).startsWith(pct2(gr.final))],
        ['Item rows equal grades.get items, in order, with their statuses', same(await attrs('table.items tbody tr', 'data-grade-item'), gr.items.map(i => i.item_id)) && same(await attrs('table.items tbody tr', 'data-status'), gr.items.map(i => i.grade_status)) && busiest.n >= 5],
        ['Groups table shows grades.get drops', same(await page.locator('table.groups tbody tr td:last-child').allInnerTexts(), gr.groups.map(g => g.dropped_item_ids.map(id => gr.items.find(i => i.item_id === id).title).join(', ') || '—'))]],
      refs:{course_id:busiest.c.course_id, graded_items:busiest.n}});
    const ended = allCourses.filter(c => c.course_status === 'concluded' && c.official_final_grade).sort((a, b) => courseRank.get(a.course_id) - courseRank.get(b.course_id))[0];
    await allCoursesPage();
    const endedRow = '#records [data-list=past-courses] tr[data-record-id="' + ended.course_id + '"]';
    const endedListed = (await text(endedRow)).includes('Concluded') && (await attr(endedRow + ' [data-official]', 'data-official')) === ended.official_final_grade && (await text(endedRow + ' [data-official]')) === ended.official_final_grade;
    await click(endedRow + ' a'); await courseNav('grades');
    gr = await gradeOf(ended.course_id); const endedHome = (await agent('courses.get', {id:ended.course_id})).course;
    const endedOption = await page.locator('select[data-filter=grades-course] option[value="' + ended.course_id + '"]').evaluate(o => o.selected && o.parentElement.label);
    await step('66-full-grades-concluded', {workflow:'grades', state:'result', description:'Grades for a concluded course of the latest past term (All courses → course → Grades): its official final grade from the university next to the computed figures', control:'All courses → ' + ended.code + ' → Grades',
      checks:[['Official final grade card equals grades.get / courses.get', (await text('[data-figure=official] strong')) === (gr.official_final_grade || endedHome.official_final_grade) && endedHome.official_final_grade === ended.official_final_grade],
        ['Course row marked Concluded with the official grade (All courses), and the Grades course select files it under its term', endedListed && endedOption === termNameOf(ended)],
        ['Computed current figure equals grades.get; every Score cell stays on one line', (await text('[data-figure=current] strong')).startsWith(pct2(gr.current)) && await oneLine('table.items tbody td[data-label=Score]')]],
      refs:{course_id:ended.course_id, official_final_grade:ended.official_final_grade}});

    // ---- Course home of a concluded course ----
    await tray('courses');
    const homeCurrent = (await attrs('.cq-tray [data-list=current-courses] a', 'href')).map(h => decodeURIComponent(h.split('/').pop()));
    await page.locator('.cq-tray a.cq-tray-all').click(); await settle();
    const pastHolds = (await rowIds()).includes(ended.course_id) && (await page.locator(endedRow).count()) === 1;
    await click(endedRow + ' a');
    const homeNotices = (await agent('notices.list', {course_id:ended.course_id})).notices.map(n => n.notice_id);
    const homeActions = new Set(await attrs('.detail [data-action]', 'data-action'));
    const homeReadOnly = (await page.locator('[data-course-home] [data-read-only]').count()) === 1;
    const homeShown = same(await attrs('[data-list=course-notices] [data-notice]', 'data-notice'), homeNotices.slice(0, 8)) && homeNotices.length > 8 && (await text('[data-action=all-course-notices]')) === 'Show all ' + homeNotices.length;
    await courseNav('syllabus');
    const endedSections = same(await attrs('[data-syllabus] [data-section-id]', 'data-section-id'), endedHome.syllabus.sections.map(x => x.section_id));
    await page.goBack(); await settle(); await page.locator('[data-course-home="' + ended.course_id + '"]').waitFor();
    await step('67-full-course-home-concluded', {workflow:'course', state:'result', description:'Course home of the concluded course (All courses → Past terms): read-only note with the official grade and the newest 8 of its notices with a link to show all; its Syllabus page holds its sections (Back returns home)', control:'Courses → All courses → ' + ended.code,
      checks:[['The Courses tray (current courses) leaves the concluded course out; All courses lists it under Past terms', !homeCurrent.includes(ended.course_id) && homeCurrent.every(id => isCurrent.has(id)) && pastHolds],
        ['Read-only: the note is shown and the page offers only navigation and filters', homeReadOnly && [...homeActions].every(a => /^(go-|open-notice$|all-course-notices$)/.test(a))],
        ['Syllabus sections equal courses.get', endedSections],
        ['Notices are the newest 8 of notices.list (course) and the link counts them all', homeShown],
        ['MCP state: version unchanged since the run started', await unchanged()]],
      refs:{course_id:ended.course_id, notices:homeNotices.length}});

    // ---- Announcements and Calendar on full data ----
    await rail('dashboard'); await click('[data-action=unread]');
    const annShown = await attrs('#records [data-announcement]', 'data-announcement'), annPast = await pastLink();
    await click('#records [data-announcement="' + unreadCur[0].announcement_id + '"]'); await page.locator('[data-view=announcement]').waitFor();
    await step('68-full-announcements', {workflow:'announcements', state:'start', description:'Announcements on full data (Dashboard → unread link): the Unread list over current courses (past-term unread behind the link); opening the newest leaves it unread', control:'Dashboard → N unread announcements → newest',
      checks:[['Unread list equals announcements.list unread for current courses, in its order', same(annShown, unreadCur.map(a => a.announcement_id)) && annShown.length > 0],
        ['The link counts the past-term unread announcements', annPast === 'Show past terms (' + (unreadAll.length - unreadCur.length) + ')'],
        ['Opened announcement shown unread; MCP state version unchanged', (await attr('[data-view=announcement]', 'data-announcement-id')) === unreadCur[0].announcement_id && (await attr('[data-view=announcement]', 'data-read-state')) === 'unread' && await unchanged()]],
      refs:{unread:annShown.length, announcement_id:unreadCur[0].announcement_id}});
    await rail('calendar');
    const cFrom = await attr('[data-calendar]', 'data-from'), cTo = await attr('[data-calendar]', 'data-to'), calFull = await agent('calendar.list', {from:cFrom, to:cTo});
    const calKeys = await attrs('[data-calendar] [data-entry]', 'data-entry');
    await step('69-full-calendar', {workflow:'calendar', state:'start', description:'Calendar on full data, week of Mon Nov 30: deadline groups and entries as calendar.list returns them for the week', control:'Calendar',
      checks:[['Week is the clock’s Monday to the next Monday in Denver time', Date.parse(cFrom) === Date.parse('2026-11-30T00:00:00-07:00') && Date.parse(cTo) === Date.parse('2026-12-07T00:00:00-07:00')],
        ['Groups shown equal calendar.list groups', same(await attrs('[data-group]', 'data-group'), calFull.groups.map(g => g.group_id)) && calFull.groups.length > 0],
        ['Every calendar.list entry is shown once, all from current courses', same([...calKeys].sort(), calFull.entries.map(e => e.item_id + ':' + e.entry_type).sort()) && calKeys.length > 0 && calFull.entries.every(e => isCurrent.has(e.course_id))],
        ['MCP state: version unchanged across run 3', await unchanged()]],
      refs:{from:cFrom, to:cTo, groups:calFull.groups.map(g => g.group_id)}});

    report = {schema:'pale.gui-sequences.v1', app_id:APP, captured_at:new Date().toISOString(), node:process.version, browser:'Chromium ' + browser.version() + ' (Playwright 1.56.1, headless)',
      viewport:{width:1280, height:900}, timezone:'America/Denver',
      host:{runs:[{run:host1.run, steps:'01-32', seed:'fixtures/minimal.json'}, {run:host2.run, steps:'33-58', seed:'fixtures/minimal.json'},
        {run:host3.run, steps:'59-' + steps.at(-1).id.slice(0, 2), seed:FULL_SEED, loaded_by:'temporary registry copy with app.json fixtures.seed = ' + FULL_SEED, courses:full.courses, virtual_now:full.initial_time}], profile:'sandbox', calendar:{app:'calendar 1.3.0', registry:'examples/registry.calendar.json', run:calHost.run}},
      pages:Object.fromEntries(['dashboard', 'course', 'assignments', 'quiz', 'discussions', 'announcements', 'calendar', 'grades'].map(p => [p, {status:'implemented', steps:steps.filter(x => x.page === p).length}])),
      page_errors:errors, console_errors:consoleErrors, console_warnings:consoleWarnings, failed_requests:failedRequests,
      counts:{page_errors:errors.length, console_errors:consoleErrors.length, console_warnings:consoleWarnings.length, failed_requests:failedRequests.length},
      passed:!errors.length && !consoleErrors.length && !consoleWarnings.length && !failedRequests.length && steps.every(x => x.checks.every(c => c.passed)), steps};
    const json = JSON.stringify(report, null, 2) + '\n';
    fs.writeFileSync(path.join(staging, 'gui-sequences.json'), json);
    const summary = steps.length + ' screenshots, ' + steps.reduce((n, x) => n + x.checks.length, 0) + ' checks, ' + errors.length + ' page errors, ' + consoleErrors.length + ' console errors, '
      + consoleWarnings.length + ' console warnings, ' + failedRequests.length + ' failed requests';
    if (report.passed) {
      fs.mkdirSync(outDir, {recursive:true});
      for (const f of fs.readdirSync(outDir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(outDir, f));
      for (const x of steps) fs.copyFileSync(path.join(shots, path.basename(x.file)), path.join(outDir, path.basename(x.file)));
      const target = path.join(outBase, 'gui-sequences.json'), tmp = target + '.tmp-' + process.pid;
      fs.writeFileSync(tmp, json); fs.renameSync(tmp, target);
      console.log('PASS: ' + summary + ' → ' + path.relative(root, outDir));
    } else {
      console.log('FAIL: ' + summary + '; evidence/ left unchanged, staged output in ' + staging);
      for (const e of errors) console.log('page error: ' + e);
      for (const e of consoleErrors) console.log('console error: ' + e);
      for (const e of consoleWarnings) console.log('console warning: ' + e);
      for (const e of failedRequests) console.log('failed request: ' + e);
      process.exitCode = 1;
    }
  } catch (e) {
    // Leave the page where the run stopped next to the staged screenshots.
    if (page) {console.log('stopped at ' + page.url() + ' after ' + steps.length + ' steps; picture in ' + path.join(staging, 'stopped.png')); await page.screenshot({path:path.join(staging, 'stopped.png'), fullPage:true}).catch(() => {});}
    throw e;
  } finally {
    await S.closeClients();
    for (const h of hosts) await h.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    S.cleanup(); if (full) full.cleanup();
    if (!process.env.CAPTURE_STAGING && report && report.passed) fs.rmSync(staging, {recursive:true, force:true});
  }
}
if (require.main === module) run().catch(e => {console.error(e); process.exitCode = 1;});
module.exports = {run};
